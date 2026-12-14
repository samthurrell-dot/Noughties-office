import os, re, json, subprocess, numpy as np, soundfile as sf
L = '/home/claude/libs'; OUT = '/home/claude/noughties-office/sounds/studio'
N = {'c':0,'c#':1,'db':1,'d':2,'d#':3,'eb':3,'e':4,'f':5,'f#':6,'gb':6,'g':7,'g#':8,'ab':8,'a':9,'a#':10,'bb':10,'b':11}
def midi(name, shift=0):
    m = re.match(r'([a-g](?:b|#)?)(-?\d)$', name.lower()); return 12*(int(m.group(2))+1+shift) + N[m.group(1)]
jobs = []
G = f'{L}/karoryfer.growlybass'
# Growlybass names are written an octave above how a bass sounds
for f in sorted(os.listdir(f'{G}/sustain')):
    m = re.match(r'([a-g]b?\d)_(pp|p|f|ff)_rr([12])\.wav', f)
    if m: jobs.append(('bass', f'{midi(m.group(1), -1)}-{m.group(2)}-{m.group(3)}', f'{G}/sustain/{f}', 4.0, 0.5))
for f in sorted(os.listdir(f'{G}/staccato')):
    m = re.match(r'([a-g]b?\d)_staccato_rr([12])\.wav', f)
    if m: jobs.append(('bass', f'{midi(m.group(1), -1)}-st-{m.group(2)}', f'{G}/staccato/{f}', 0.8, 0.15))
for f in sorted(os.listdir(f'{G}/release')):
    m = re.match(r'([a-g]b?\d)_rel_rr([12])\.wav', f)
    if m: jobs.append(('bass', f'{midi(m.group(1), -1)}-rel-{m.group(2)}', f'{G}/release/{f}', 0.8, 0.2))
for f in sorted(os.listdir(f'{G}/scrape')):
    m = re.match(r'scrape_(\d)_rr(\d)\.wav', f)
    if m and m.group(2) == '1': jobs.append(('bass', f'scrape{m.group(1)}-{m.group(2)}', f'{G}/scrape/{f}', 1.5, 0.3))
# Meatbass pizzicato: named at their real pitch; four strengths, two takes; a few body knocks
M = f'{L}/karoryfer.meatbass/Samples/pizz'
for f in sorted(os.listdir(M)):
    m = re.match(r'([a-g]b?\d)_vl(\d)_rr([12])\.wav', f)
    if m: jobs.append(('upright', f'{midi(m.group(1))}-v{m.group(2)}-{m.group(3)}', f'{M}/{f}', 3.2, 0.5))
    m = re.match(r'perc(\d)_rr([12])\.wav', f)
    if m: jobs.append(('upright', f'perc{m.group(1)}-{m.group(2)}', f'{M}/{f}', 0.8, 0.2))
data = {}
for inst, key, src, maxlen, fade in jobs:
    x, sr = sf.read(src, always_2d=True); x = x.mean(1)
    pk = np.abs(x).max(); a = max(0, int(np.argmax(np.abs(x) > 0.02 * pk)) - int(0.002 * sr))
    x = x[a:a + int(maxlen * sr)]; n = int(fade * sr)
    if len(x) > n: x[-n:] *= np.linspace(1, 0, n) ** 2
    data[(inst, key)] = (x, sr)
peak = {}
for (inst, key), (x, sr) in data.items():
    if key[0].isdigit(): peak[inst] = max(peak.get(inst, 0), np.abs(x).max())
index = json.load(open(f'{OUT}/index.json'))
for k in ('bass', 'upright'): index[k] = []
for (inst, key), (x, sr) in data.items():
    d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True)
    sf.write('/tmp/s.wav', np.clip(x / peak[inst] * 0.89, -1, 1).astype(np.float32), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/s.wav', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', '-ac', '1', f'{d}/{key}.mp3'], check=True)
    index[inst].append(key)
for k in ('bass', 'upright'): index[k].sort()
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
for k in ('bass', 'upright'): print(k, len(index[k]), sorted({int(x.split('-')[0]) for x in index[k] if x[0].isdigit()}), sorted({x.split('-')[1] for x in index[k] if x[0].isdigit()}))
