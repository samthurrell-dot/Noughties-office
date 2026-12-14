# Trim, level and encode the studio samples. Output: sounds/studio/<inst>/<midi>-<layer>-<take>.mp3 and index.json
import os, re, json, subprocess, numpy as np, soundfile as sf
L = '/home/claude/libs'; OUT = '/home/claude/noughties-office/sounds/studio'
N = {'c':0,'db':1,'c#':1,'d':2,'eb':3,'d#':3,'e':4,'f':5,'gb':6,'f#':6,'g':7,'ab':8,'g#':8,'a':9,'bb':10,'a#':10,'b':11}
def midi(name, shift=0):
    m = re.match(r'([a-g](?:b|#)?)(-?\d)$', name.lower()); return 12*(int(m.group(2))+1+shift) + N[m.group(1)]
def load(p):
    x, sr = sf.read(p, always_2d=True); assert sr == 44100, p
    return x.mean(1)
def onset(x, thr=0.02):
    pk = np.abs(x).max(); i = int(np.argmax(np.abs(x) > thr * pk)); return max(0, i - int(0.002 * 44100))
jobs = []   # (inst, key, src, maxlen, fade)
def add(inst, key, src, maxlen, fade): jobs.append((inst, key, src, maxlen, fade))
# guitar: Emilyguitar (direct), notes at 4 strengths x 2 takes, release noises, palm-mute noise
for f in sorted(os.listdir(f'{L}/karoryfer.emilyguitar/notes')):
    m = re.match(r'([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav', f)
    if m: add('guitar', f'{midi(m.group(1))}-{m.group(2)}-{m.group(3)}', f'{L}/karoryfer.emilyguitar/notes/{f}', 4.0, 0.5)
for f in sorted(os.listdir(f'{L}/karoryfer.emilyguitar/release')):
    m = re.match(r'([a-g]b?\d)_release_rr(\d)\.wav', f)
    if m: add('guitar', f'{midi(m.group(1))}-rel-{m.group(2)}', f'{L}/karoryfer.emilyguitar/release/{f}', 1.0, 0.2)
for f in sorted(os.listdir(f'{L}/karoryfer.emilyguitar/noises')):
    m = re.match(r'(muted1|pickrest1)_rr(\d)\.wav', f)
    if m and int(m.group(2)) <= 3: add('guitar', f'{m.group(1)}-{m.group(2)}', f'{L}/karoryfer.emilyguitar/noises/{f}', 0.8, 0.15)
# sax: Weresax alto, dynamic mic, piano and forte, 2 takes (names an octave low)
for f in sorted(os.listdir(f'{L}/karoryfer.weresax/Samples/alto')):
    m = re.match(r'([a-g]b?\d)_(p|f)_rr(\d)_dnm\.wav', f)
    if m: add('sax', f'{midi(m.group(1), 1)}-{m.group(2)}-{m.group(3)}', f'{L}/karoryfer.weresax/Samples/alto/{f}', 3.6, 0.4)
# brass: VSCO 2 trumpet and tenor trombone (names an octave low); short notes 3 strengths x 2 takes, held notes loud
V = f'{L}/VSCO-2-CE/Brass'
for sub, inst, pat, maxlen, fade in [('Trumpet/stac', 'trumpet', r'Sum_SHTrumpet_stac_([A-G]#?\d)_v(\d)_rr(\d)', 1.0, 0.2), ('Tenor Trombone/stac', 'trombone', r'tenortbn_stac_([A-G]#?\d)_v(\d)_rr(\d)', 1.0, 0.2),
                                     ('Trumpet/sus', 'trumpet', r'Sum_SHTrumpet_sus_([A-G]#?\d)_v(3)_rr(1)', 2.6, 0.4), ('Tenor Trombone/sus', 'trombone', r'tenortbn_sus_([A-G]#?\d)_v(\d)_(\d)', 2.6, 0.4)]:
    for f in sorted(os.listdir(f'{V}/{sub}')):
        m = re.match(pat + r'\.wav', f)
        if not m: continue
        kind = 'sus' if 'sus' in sub else 's'
        if kind == 'sus' and inst == 'trombone' and m.group(2) != '2': continue
        add(inst, f"{midi(m.group(1), 1)}-{kind if kind == 'sus' else 'v' + m.group(2)}-{m.group(3)}", f'{V}/{sub}/{f}', maxlen, fade)
# level per instrument: the loudest sample peaks at -1 dBFS, the rest keep their strength relative to it
data = {}
for inst, key, src, maxlen, fade in jobs:
    x = load(src); a = onset(x); x = x[a:a + int(maxlen * 44100)]
    n = int(fade * 44100)
    if len(x) > n: x[-n:] *= np.linspace(1, 0, n) ** 2
    data[(inst, key)] = x
peak = {}
for (inst, key), x in data.items(): peak[inst] = max(peak.get(inst, 0), np.abs(x).max())
index = {}
for (inst, key), x in data.items():
    d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True)
    y = (x / peak[inst] * 0.89).astype(np.float32)
    sf.write('/tmp/s.wav', y, 44100, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/s.wav', '-codec:a', 'libmp3lame', '-b:a', '112k', '-ac', '1', f'{d}/{key}.mp3'], check=True)
    index.setdefault(inst, []).append(key)
for k in index: index[k].sort(key=lambda s: (s.split('-')[0].isdigit() and int(s.split('-')[0]), s))
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in index.items()})
