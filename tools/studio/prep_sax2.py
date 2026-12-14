import os, re, json, subprocess, numpy as np, soundfile as sf
L = '/home/claude/libs'; OUT = '/home/claude/noughties-office/sounds/studio'
N = {'c':0,'c#':1,'db':1,'d':2,'d#':3,'eb':3,'e':4,'f':5,'f#':6,'gb':6,'g':7,'g#':8,'ab':8,'a':9,'a#':10,'bb':10,'b':11}
def midi(name, shift=0):
    m = re.match(r'([a-g](?:b|#)?)(-?\d)$', name.lower()); return 12*(int(m.group(2))+1+shift) + N[m.group(1)]
jobs = []
for f in sorted(os.listdir(f'{L}/karoryfer.weresax/Samples/alto')):
    m = re.match(r'([a-g]b?\d)_(p|f)_rr(\d)_cnd\.wav', f)
    if m: jobs.append(('saxc', f'{midi(m.group(1), 1)}-{m.group(2)}-{m.group(3)}', f'{L}/karoryfer.weresax/Samples/alto/{f}', 3.6, 0.4))
T = f'{L}/VCSL/Aerophones/Reed Aerophones/Tenor Saxophone'
for f in sorted(os.listdir(f'{T}/Non-Vibrato')):
    m = re.match(r'BrettTenor_NV_Main_([A-G]#?\d)_vl(\d)_rr(\d)\.wav', f)
    if m and midi(m.group(1), 1) <= 80: jobs.append(('tenor', f"{midi(m.group(1), 1)}-{'p' if m.group(2) == '2' else 'f'}-{m.group(3)}", f'{T}/Non-Vibrato/{f}', 3.6, 0.4))
for f in sorted(os.listdir(f'{T}/Vibrato')):
    m = re.match(r'BrettTenor_Vib_Main_([A-G]#?\d)_var(\d)\.wav', f)
    if m and midi(m.group(1), 1) <= 80: jobs.append(('tenorv', f"{midi(m.group(1), 1)}-f-{m.group(2)}", f'{T}/Vibrato/{f}', 3.6, 0.4))
data = {}
for inst, key, src, maxlen, fade in jobs:
    x, sr = sf.read(src, always_2d=True); x = x.mean(1)
    pk = np.abs(x).max(); a = max(0, int(np.argmax(np.abs(x) > 0.02 * pk)) - int(0.002 * sr))
    x = x[a:a + int(maxlen * sr)]; n = int(fade * sr)
    if len(x) > n: x[-n:] *= np.linspace(1, 0, n) ** 2
    data[(inst, key)] = (x, sr)
peak = {}
for (inst, key), (x, sr) in data.items(): peak[inst] = max(peak.get(inst, 0), np.abs(x).max())
index = json.load(open(f'{OUT}/index.json'))
for k in ('saxc', 'tenor', 'tenorv'): index[k] = []
for (inst, key), (x, sr) in data.items():
    d = f'{OUT}/{inst}'; os.makedirs(d, exist_ok=True)
    sf.write('/tmp/s.wav', (x / peak[inst] * 0.89).astype(np.float32), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/s.wav', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '112k', '-ac', '1', f'{d}/{key}.mp3'], check=True)
    index[inst].append(key)
for k in ('saxc', 'tenor', 'tenorv'): index[k].sort(key=lambda s: (int(s.split('-')[0]), s))
json.dump(index, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
print({k: len(index[k]) for k in ('saxc', 'tenor', 'tenorv')}, sorted({int(x.split('-')[0]) for x in index['tenor']}))
