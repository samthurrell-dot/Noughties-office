# How far each orchestra recording (sounds/orch, VSCO 2 CE and VCSL harp) is out of tune, in cents, so the
# studio pass can put it right (round 20, 20 Dec 2026). Writes sounds/orch/tune.json: {"sounds/orch/<inst>/<note>.mp3": cents}.
# Also the studio brass, bass guitars and guitar: sounds/studio/tune.json, same form.
# Timpani are left out (their pitch is not clear enough to measure this way). Usage: orch_tune.py <repo>
import os, sys, glob, json
sys.path.insert(0, os.path.dirname(__file__)); from tuning import cents_off, dec
REPO = sys.argv[1]; S = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11}
out = {}
for f in sorted(glob.glob(f'{REPO}/sounds/orch/*/*.mp3')):
    inst, n = f.split('/')[-2], os.path.basename(f)[:-4]
    if inst.startswith('timp'): continue
    m = 12 * (int(n[-1]) + 1) + S[n[:-1]]; c = cents_off(dec(f), 440 * 2 ** ((m - 69) / 12))
    if c is not None and 2 <= abs(c) < 40: out[f'sounds/orch/{inst}/{n}.mp3'] = round(c, 1)
json.dump(out, open(f'{REPO}/sounds/orch/tune.json', 'w'), indent=0, sort_keys=True)
print(len(out), 'recordings retuned')
out = {}
idx = json.load(open(f'{REPO}/sounds/studio/index.json'))
for inst in ['trumpet', 'trombone', 'bass', 'upright', 'guitar']:   # bass, upright, guitar added 22 Dec (the bass's low E was 20-45 cents sharp)
    for k in idx[inst]:
        a = k.split('-')[0]
        if not a.isdigit() or k.split('-')[1] == 'rel': continue
        c = cents_off(dec(f'{REPO}/sounds/studio/{inst}/{k}.mp3'), 440 * 2 ** ((int(a) - 69) / 12))
        if c is not None and 2 <= abs(c) < 70: out[f'sounds/studio/{inst}/{k}.mp3'] = round(c, 1)
json.dump(out, open(f'{REPO}/sounds/studio/tune.json', 'w'), indent=0, sort_keys=True)
print(len(out), 'studio brass recordings retuned')
