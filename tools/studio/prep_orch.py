# The orchestra for the drum pad (20 Dec 2026): trim, level and encode VSCO 2 CE and VCSL recordings (both CC0)
# into sounds/orch/<inst>/<Note>.mp3, one recording per note, and print the note lists for NOTES in drums.js.
# Percussion goes to sounds/orch/<name>.wav (drum sounds are WAV on the pad).
# Usage: prep_orch.py <VSCO-2-CE folder> <VCSL folder> <repo>
import os, re, sys, subprocess, numpy as np, soundfile as sf
V, VC, REPO = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = f'{REPO}/sounds/orch'
N = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
SR = 44100
def load(p):
    x, sr = sf.read(p, always_2d=True); x = x.mean(1)
    if sr != SR:
        sf.write('/tmp/rs_in.wav', x, sr); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/rs_in.wav', '-ar', str(SR), '/tmp/rs_out.wav'], check=True)
        x = sf.read('/tmp/rs_out.wav')[0]
    return x
def onset(x, thr=0.03):
    pk = np.abs(x).max(); i = int(np.argmax(np.abs(x) > thr * pk)); return max(0, i - int(0.003 * SR))
def octave_fix(x, m):
    # the named note can be an octave off (VSCO names sit an octave low): find which octave of the named
    # pitch class has the strongest fundamental in a steady stretch of the note
    seg = x[int(0.25 * SR):int(0.25 * SR) + 16384]
    if len(seg) < 8192: seg = x[:16384]
    sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 65536)); fr = np.fft.rfftfreq(65536, 1 / SR)
    def band(f): return sp[(fr > f * 0.97) & (fr < f * 1.03)].max() if f < SR / 2 else 0
    best = None
    for k in (-1, 0, 1, 2):
        f = 440 * 2 ** ((m + 12 * k - 69) / 12)
        if f < 28: continue
        # a real fundamental has energy itself and at its 2nd and 3rd harmonics
        s = band(f) * (band(2 * f) + band(3 * f) + 1e-9) ** 0.5
        if best is None or s > best[0] * 1.0: best = (s, k) if best is None or s > best[0] else best
    return best[1]
jobs = {}   # inst -> list of (midi_named, path)
def add(inst, folder, pat, prefer):
    d = f'{folder}'
    got = {}
    for f in sorted(os.listdir(d)):
        mm = re.match(pat, f)
        if not mm: continue
        m = 12 * (int(mm.group(2)) + 1) + N[mm.group(1)]
        lay = mm.group(3) if mm.lastindex >= 3 else ''
        rank = prefer.index(lay) if lay in prefer else 99
        if m not in got or rank < got[m][0]: got[m] = (rank, f'{d}/{f}')
    jobs[inst] = [(m, p) for m, (r, p) in sorted(got.items())]
S = f'{V}/Strings'; B = f'{V}/Brass'; W = f'{V}/Woodwinds'
# (inst, folder, filename pattern: note, octave[, layer], layers best first, longest kept (s))
SPEC = [
    ('vlns', f'{S}/Violin Section/susVib', r'VlnEns_susVib_([A-G]#?)(\d)_v(\d)\.wav', ['2', '1'], 5.0),
    ('vlnsS', f'{S}/Violin Section/Spic', r'VlnEns_Spic_([A-G]#?)(\d)_v(\d)_rr1\.wav', ['2', '1'], 0.8),
    ('vla', f'{S}/Viola Section/susvib', r'ViolaEns_susvib_([A-G]#?)(\d)_v(\d)_1\.wav', ['2', '1'], 5.0),
    ('cello', f'{S}/Cello Section/susvib', r'susvib_([A-G]#?)(\d)_v(\d)_1\.wav', ['3', '1'], 5.0),
    ('celloS', f'{S}/Cello Section/spic', r'spic_([A-G]#?)(\d)_v(\d)_RR1\.wav', ['2', '1'], 0.8),
    ('cbass', f'{S}/Solo Contrabass/SusVib', r'BKCtbss_SusVib_([A-G]#?)(\d)_v(\d)_rr1\.wav', ['3', '1'], 5.0),
    ('horn', f'{B}/F Horn/sus', r'MOHorn_sus_([A-G]#?)(\d)_v(\d)_1\.wav', ['2', '3', '1', '4'], 5.0),
    ('hornS', f'{B}/F Horn/stac', r'MOHorn_stac_([A-G]#?)(\d)_v(\d)_rr1\.wav', ['3', '2', '1'], 0.9),
    ('tuba', f'{B}/Tuba/sus', r'Tuba3_sus_([A-G]#?)(\d)_v(\d)_rr1_Mid\.wav', ['2', '3', '1'], 4.0),
    ('flute', f'{W}/Flute/susvib', r'LDFlute_susvib_([A-G]#?)(\d)_v(\d)_1\.wav', ['1'], 5.0),
    ('oboe', f'{W}/Oboe/Vib', r'Oboe_Vib_([A-G]#?)(\d)_v(\d)_Main\.wav', ['3', '1'], 5.0),
    ('clar', f'{W}/Clarinet/susLong', r'DCClar_susLong_([A-G]#?)(\d)_v(\d)_rr1_sum\.wav', ['2', '3', '1'], 5.0),
    # soft recordings of the held sounds (20 Dec, Sam: the orchestra sounded like old game music; quiet
    # passages now get a soft player's tone, not a loud one turned down)
    ('vlnsP', f'{S}/Violin Section/susVib', r'VlnEns_susVib_([A-G]#?)(\d)_v(\d)\.wav', ['1'], 5.0),
    ('vlaP', f'{S}/Viola Section/susvib', r'ViolaEns_susvib_([A-G]#?)(\d)_v(\d)_1\.wav', ['1'], 5.0),
    ('celloP', f'{S}/Cello Section/susvib', r'susvib_([A-G]#?)(\d)_v(\d)_1\.wav', ['1'], 5.0),
    ('cbassP', f'{S}/Solo Contrabass/SusVib', r'BKCtbss_SusVib_([A-G]#?)(\d)_v(\d)_rr1\.wav', ['1'], 5.0),
    ('hornP', f'{B}/F Horn/sus', r'MOHorn_sus_([A-G]#?)(\d)_v(\d)_1\.wav', ['1'], 5.0),
    ('tubaP', f'{B}/Tuba/sus', r'Tuba3_sus_([A-G]#?)(\d)_v(\d)_rr1_Mid\.wav', ['1'], 4.0),
    ('oboeP', f'{W}/Oboe/Vib', r'Oboe_Vib_([A-G]#?)(\d)_v(\d)_Main\.wav', ['1'], 5.0),
    ('clarP', f'{W}/Clarinet/susLong', r'DCClar_susLong_([A-G]#?)(\d)_v(\d)_rr1_sum\.wav', ['1'], 5.0),
    ('harp', f'{VC}/Chordophones/Composite Chordophones/Concert Harp', r'KSHarp_([A-G]#?)(\d)_(mf)1\.wav', ['mf'], 4.0),
    ('timp', f'{V}/Percussion/Timpani', r'Timpani(\d)_Hit_v(\d)_rr1_Sum\.wav', [], 3.5),
    ('timpR', f'{V}/Percussion/Timpani/Rolls', r'Timpani(\d)_Roll_v(\d)_rr1_Sum\.wav', [], 5.0),
]
MAXLEN = {}
# VSCO 2 names its notes an octave low (its violin section's lowest note is "G2", the open G3 string); VCSL does not
SHIFT = {inst: (0 if inst == 'harp' else 1) for inst, *_ in SPEC}
for inst, folder, pat, prefer, mx in SPEC:
    MAXLEN[inst] = mx
    if inst.startswith('timp'): continue
    add(inst, folder, pat, prefer)
def pitch_of(x, lo=70, hi=260):
    # the strongest low peak of a timpani's spectrum after the stick noise has died (its sounding note)
    seg = x[int(0.15 * SR):int(0.15 * SR) + 32768]
    sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 131072)); fr = np.fft.rfftfreq(131072, 1 / SR)
    ok = (fr > lo) & (fr < hi); f = fr[ok][np.argmax(sp[ok])]
    return 69 + 12 * np.log2(f / 440)
# timpani: five drums, each tuned to one note; that note is measured, not named
for inst, folder, pat, prefer, mx in SPEC:
    if not inst.startswith('timp'): continue
    got = {}
    for f in sorted(os.listdir(folder)):
        mm = re.match(pat, f)
        if not mm: continue
        drum, v = int(mm.group(1)), int(mm.group(2))
        if drum not in got or v > got[drum][0]: got[drum] = (v, f'{folder}/{f}')
    jobs[inst] = [(-d, p) for d, (v, p) in sorted(got.items())]   # -drum number: measured below
# a roll shows the drum's note clearly; a hit's spectrum is muddier, so it is looked for near its drum's roll note
ROLL_NOTE = {}
for d, p in [(-m, p) for m, p in jobs['timpR']]:
    x = load(p); ROLL_NOTE[d] = pitch_of(x[onset(x):])
jobs = {'timpR': jobs.pop('timpR'), 'timp': jobs.pop('timp'), **jobs}

notes = {}
data = {}
for inst, lst in jobs.items():
    shifts = []
    for m, p in lst:
        x = load(p); a = onset(x); x = x[a:a + int(MAXLEN[inst] * SR)]
        if m < 0:
            rn = ROLL_NOTE[-m]; f0 = 440 * 2 ** ((rn - 69) / 12)
            mf = rn if inst == 'timpR' else pitch_of(x, f0 * 0.89, f0 * 1.12); m2 = int(round(mf)); cents = (mf - m2) * 100
            # retune to the exact note, so every timpani recording starts in tune
            if abs(cents) > 3:
                r = 2 ** (cents / 1200); idx = np.arange(0, len(x) - 1, r); x = np.interp(idx, np.arange(len(x)), x)
        else:
            k = SHIFT[inst]; shifts.append(octave_fix(x, m)); m2 = m + 12 * k
        fade = min(0.5, MAXLEN[inst] * 0.3); n = int(fade * SR)
        if len(x) > n: x[-n:] *= np.linspace(1, 0, n) ** 2
        data[(inst, m2)] = x
    print(inst, 'octave measured (a rough check; the shift used is fixed)', sorted(set(shifts)) if shifts else 'timpani', flush=True)
# level: each instrument's notes at one loudness (RMS of the first second), so the pad's levels need no
# per-note fixing; the whole instrument then set so its loudest note peaks at -1 dBFS
lvl = {}
for (inst, m), x in data.items():
    r = np.sqrt((x[:SR] ** 2).mean()) + 1e-9; data[(inst, m)] = x / r
for (inst, m), x in data.items(): lvl[inst] = max(lvl.get(inst, 0), np.abs(x).max())
for (inst, m), x in sorted(data.items()):
    d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True)
    nm = NAMES[m % 12] + str(m // 12 - 1)
    y = (x / lvl[inst] * 0.89).astype(np.float32)
    sf.write('/tmp/o.wav', y, SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/o.wav', '-codec:a', 'libmp3lame', '-b:a', '96k', '-ac', '1', f'{d}/{nm}.mp3'], check=True)
    notes.setdefault(inst, []).append(nm)
for inst in notes: print(f"  {inst}: '{' '.join(notes[inst])}',")
# percussion, as drum sounds: name -> (file, longest kept)
P = f'{V}/Percussion'
PERC = {'bassdrum': ('BDrumNewhit_v6_rr1_Sum.wav', 2.5), 'bassdrum-soft': ('BDrumNewhit_v3_rr1_Sum.wav', 2.0),
        'cymbals': ('cymbal-crash1_ff_rr1.wav', 4.0), 'cymbals-soft': ('cymbal-crash1_mp_rr1.wav', 3.0),
        'swell': ('susCymb1-cresc-Median_v1.wav', 6.0), 'snare': ('Snare2-HitSN_v7_rr1_Sum.wav', 0.8),
        'snare-soft': ('Snare2-HitSN_v3_rr1_Sum.wav', 0.6), 'roll': ('Snare2-rollSN_v5_rr1_Sum.wav', 4.0), 'gong': ('gongHit_f.wav', 6.0)}
for name, (f, mx) in PERC.items():
    x = load(f'{P}/{f}'); a = onset(x, 0.01) if name != 'swell' else 0; x = x[a:a + int(mx * SR)]
    n = int(min(0.6, mx * 0.3) * SR); x[-n:] *= np.linspace(1, 0, n) ** 2
    x = x / np.abs(x).max() * 0.89
    sf.write(f'{OUT}/{name}.wav', x.astype(np.float32), SR, subtype='PCM_16')
    print('perc', name, round(len(x) / SR, 2), 's')
