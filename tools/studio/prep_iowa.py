# University of Iowa Electronic Music Studios instrument recordings (round 20, 20 Dec 2026), free to use
# "without restriction", so they may live in this public repo (theremin.music.uiowa.edu/MIS.html).
# Each Iowa file is one instrument playing a run of notes with silence between; this cuts it into notes,
# names each by its measured pitch, keeps three strengths (pp, mf, ff -> p, m, f) and makes every note a
# held one ('z', 5 s; a shorter take is extended as phil_sustain.py does). Every other semitone is kept
# (the drum pad retunes the rest by a semitone), which keeps the folder small.
# Out: sounds/iowa/<inst>/<midi>-<p|m|f>-z.mp3 and sounds/iowa/index.json (same form as sounds/private).
# Usage: prep_iowa.py <folder of unzipped iowa-*.zip> <repo>
import os, re, sys, json, glob, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__)); from tuning import cents_off
from phil_sustain import hold
SRC, REPO = sys.argv[1], sys.argv[2]; OUT = f'{REPO}/sounds/iowa'; SR = 44100; LONG = 5.0
INST = {'trumpet': ('iowa-trumpet', 'Trumpet.novib'), 'violin': ('iowa-violin', 'Violin.arco'), 'viola': ('iowa-viola', 'Viola.arco'),
        'tuba': ('iowa-tuba', 'Tuba'), 'horn': ('iowa-horn', 'Horn'), 'oboe': ('iowa-oboe', 'Oboe'), 'flute': ('iowa-flute', 'Flute.vib'),
        'clarinet': ('iowa-clarinet-Bb', 'BbClar'), 'trombone': ('iowa-tenor-trombone', 'TenorTrombone'), 'cello': ('iowa-cello', 'Cello.arco'),
        'bass': ('iowa-double-bass', 'Bass.arco')}
N = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
LEVEL = {'p': -13, 'm': -7, 'f': 0}; TIER = {'pp': 'p', 'mf': 'm', 'ff': 'f'}
def midi(n): m = re.match(r'([A-G]b?)(\d)', n); return 12 * (int(m.group(2)) + 1) + N[m.group(1)]
def load(p):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).astype(float)
def segments(x):
    w = 882; n = len(x) // w; e = np.sqrt((x[:n * w].reshape(n, w) ** 2).mean(1)); on = e > e.max() * 10 ** (-38 / 20)
    segs, s, gap = [], None, 0
    for i, v in enumerate(on):
        if v: s = i if s is None else s; gap = 0
        elif s is not None:
            gap += 1
            if gap > 10: segs.append((s * w, (i - gap) * w)); s = None
    if s is not None: segs.append((s * w, n * w))
    return [(a, b) for a, b in segs if b - a > 0.3 * SR]
def split(x, segs, n):
    """cut the playing into n notes at the n-1 deepest dips in its loudness"""
    a, b = segs[0][0], segs[-1][1]; w = 441; y = x[a:b]; m = len(y) // w
    e = np.convolve(np.sqrt((y[:m * w].reshape(m, w) ** 2).mean(1)), np.ones(5) / 5, 'same'); gap = int(0.5 * m / n)
    dips = [i for i in range(1, m - 1) if e[i] <= e[i - 1] and e[i] <= e[i + 1]]; cut = []
    for i in sorted(dips, key=lambda i: e[i]):
        if all(abs(i - c) > gap for c in cut) and gap < i < m - gap: cut.append(i)
        if len(cut) == n - 1: break
    if len(cut) < n - 1: return segs
    edges = [0] + sorted(cut) + [m]
    return [(a + edges[k] * w + int(0.03 * SR), a + edges[k + 1] * w) for k in range(n)]
def onset(seg):
    """from 10 ms before the note first reaches a quarter of its loudest"""
    w = 441; n = len(seg) // w; e = np.sqrt((seg[:n * w].reshape(n, w) ** 2).mean(1)); i = int(np.argmax(e > 0.25 * e.max()))
    return seg[max(0, i - 1) * w:]
def pitch(seg, lo, hi):   # the candidate note whose harmonics carry the most energy
    S = np.abs(np.fft.rfft(seg[:min(len(seg), SR)] * np.hanning(min(len(seg), SR)), 1 << 17)); fr = np.fft.rfftfreq(1 << 17, 1 / SR); best = None
    for m in range(lo - 1, hi + 2):
        f0 = 440 * 2 ** ((m - 69) / 12); sc = 0
        for h in range(1, 7):
            if h * f0 > 15000: break
            i = np.searchsorted(fr, h * f0); sc += np.log1p(S[max(0, i - 3):i + 4].max() / (S.mean() + 1e-9)) / h ** 0.3
        if best is None or sc > best[0]: best = (sc, m)
    return best[1]
index = {}
for inst, (folder, pre) in INST.items():
    got = {}   # (midi, tier) -> best (length, note audio)
    files = [f for f in glob.glob(f'{SRC}/{folder}/**/*.aif*', recursive=True) if os.path.basename(f).startswith(pre + '.') or (pre.count('.') == 0 and os.path.basename(f).split('.')[0] == pre)]
    for f in files:
        name = os.path.basename(f); parts = name.split('.')
        dyn = next((p for p in parts if p in TIER), None); rng = re.findall(r'[A-G]b?\d', parts[-2])
        if not dyn or not rng: continue
        lo, hi = midi(rng[0]), midi(rng[-1]); x = load(f); segs = segments(x)
        if len(segs) < hi - lo + 1: segs = split(x, segs, hi - lo + 1)   # notes played with barely a gap (the horn)
        seq = len(segs) == hi - lo + 1
        for k, (a, b) in enumerate(segs):
            seg = x[max(0, a - 220):b]; m = lo + k if seq else pitch(seg, lo, hi)
            if seq and pitch(seg, lo, hi) % 12 != m % 12: print('  skip', name, m, flush=True); continue   # the cut and the pitch disagree
            if m % 2: continue   # every other semitone
            seg = onset(seg)   # start at the note itself, not the quiet before it (Sam heard late low swells, 22 Dec)
            key = (m, TIER[dyn])
            if key not in got or len(seg) > got[key][0]: got[key] = (len(seg), seg)
    keys = []
    for (m, t), (_, seg) in sorted(got.items()):
        x = seg.copy(); x = x[:int(LONG * SR)] if len(x) >= LONG * SR else (hold(x) if hold(x) is not None else x)
        x = x[:int(LONG * SR)]; n = min(len(x) // 4, 8820); x[-n:] *= np.linspace(1, 0, n) ** 2
        body = x[:min(len(x), SR)]; x = x / (np.sqrt((body ** 2).mean()) + 1e-9) * 10 ** ((LEVEL[t] - 18) / 20)
        d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True); k = f'{m}-{t}-z'
        sf.write('/tmp/iw.wav', np.clip(x, -0.99, 0.99).astype(np.float32), SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/iw.wav', '-codec:a', 'libmp3lame', '-b:a', '64k', f'{d}/{k}.mp3'], check=True)
        keys.append(k)
    index[inst] = keys
    print(inst, len(files), 'files', len(keys), 'notes', sorted({int(k.split('-')[0]) for k in keys})[:1], sorted({int(k.split('-')[0]) for k in keys})[-1:], flush=True)
tune = {}
for inst, keys in index.items():
    for k in keys:
        x = load(f'{OUT}/{inst}/{k}.mp3'); c = cents_off(x, 440 * 2 ** ((int(k.split('-')[0]) - 69) / 12))
        if c is not None and abs(c) < 60: tune[f'{inst}/{k}'] = round(c, 1)
index['_tune'] = tune
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
# second check (needs librosa): drop any note whose pitch, measured two ways, is not clearly the note it is named
# (a cut in the wrong place, or the detector fooled by a bow change); a neighbour or the VSCO recording plays it instead
import librosa
drop = []
for inst, keys in list(index.items()):
    if inst.startswith('_'): continue
    for k in list(keys):
        m = int(k.split('-')[0]); x = load(f'{OUT}/{inst}/{k}.mp3')[int(0.3 * SR):int(2.3 * SR)].astype(np.float32)
        f0 = librosa.yin(x, fmin=max(25, librosa.midi_to_hz(m - 8)), fmax=librosa.midi_to_hz(m + 8), sr=SR, frame_length=4096)
        w = 2205; y = load(f'{OUT}/{inst}/{k}.mp3'); nn = len(y) // w; e = 20 * np.log10(np.sqrt((y[:nn * w].reshape(nn, w) ** 2).mean(1)) + 1e-9)
        late = e[8:40].max() - e[2:8].max()   # a note that only arrives after half a second
        if abs(np.median(librosa.hz_to_midi(f0)) - m) > 0.4 or abs(tune.get(f'{inst}/{k}', 99)) > 25 or late > 6:
            keys.remove(k); tune.pop(f'{inst}/{k}', None); os.remove(f'{OUT}/{inst}/{k}.mp3'); drop.append(f'{inst}/{k}')
print('dropped', len(drop), drop)
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
