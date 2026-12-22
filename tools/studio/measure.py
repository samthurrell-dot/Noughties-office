# Measures a finished mix so our album-style mixes can be set from real records instead of guesses
# (22 Dec 2026). For each file: loudness (LUFS), loudness range (LRA), true peak, how far peaks stand above
# the average (crest), the tone (share of energy in each band, from the loudest half of the song so quiet
# intros don't skew it) and stereo width per band (side level against mid level).
# Low-bitrate MP3s cut above about 16 kHz, so the top band stops there.
# Usage: measure.py file.mp3 [...]  -> a table; --json for numbers only
import subprocess, sys, json, re
import numpy as np
BANDS = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
NAMES = ['sub', 'low', 'lowmid', 'mud', 'mid', 'upmid', 'pres', 'bite', 'air']
SR = 44100

def decode(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)

def loud(f):
    t = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    t = t[t.rfind('Summary:'):]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+)', t).group(1))
    return {'lufs': g('I'), 'lra': g('LRA'), 'peak': g('Peak')}

def spectra(x):
    # long-term power spectrum of mid and side over the loudest half of the song
    m, s = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2
    N = 8192; win = np.hanning(N).astype(np.float32); n = (len(x) - N) // N
    fm = np.lib.stride_tricks.sliding_window_view(m, N)[::N][:n]; fs = np.lib.stride_tricks.sliding_window_view(s, N)[::N][:n]
    lev = (fm ** 2).mean(1); keep = lev >= np.median(lev)
    M = (np.abs(np.fft.rfft(fm[keep] * win, axis=1)) ** 2).sum(0); S = (np.abs(np.fft.rfft(fs[keep] * win, axis=1)) ** 2).sum(0)
    return np.fft.rfftfreq(N, 1 / SR), M, S

def tone_width(x):
    fr, M, S = spectra(x)
    band = lambda P, lo, hi: P[(fr >= lo) & (fr < hi)].sum()
    tot = sum(band(M, lo, hi) for lo, hi in BANDS)
    tone = {k: round(float(10 * np.log10(band(M, lo, hi) / tot)), 1) for k, (lo, hi) in zip(NAMES, BANDS)}
    width = {k: round(float(10 * np.log10(band(S, lo, hi) / band(M, lo, hi) + 1e-12)), 1) for k, (lo, hi) in zip(NAMES, BANDS)}
    return tone, width

def measure(f):
    x = decode(f); r = loud(f)
    r['tone'], r['width'] = tone_width(x)
    rms = np.sqrt((x ** 2).mean()); r['crest'] = round(float(20 * np.log10(np.abs(x).max() / rms)), 1)
    return r

if __name__ == '__main__':
    fs = [a for a in sys.argv[1:] if not a.startswith('--')]; out = {f: measure(f) for f in fs}
    for a in sys.argv:
        if a.startswith('--json='): open(a[7:], 'w').write(json.dumps(out))
    print(f"{'file':34} LUFS  LRA  peak crest | tone dB (share of energy): " + ' '.join(f'{k:>6}' for k in NAMES) + ' | width (side vs mid, dB): ' + ' '.join(f'{k:>6}' for k in NAMES))
    for f, r in out.items():
        print(f"{f.split('/')[-1][:34]:34} {r['lufs']:5.1f} {r['lra']:4.1f} {r['peak']:5.1f} {r['crest']:5.1f} | " + ' '.join(f"{r['tone'][k]:6.1f}" for k in NAMES) + ' | ' + ' '.join(f"{r['width'][k]:6.1f}" for k in NAMES))
