# Held notes for the Philharmonia recordings (round 20, 20 Dec 2026), PRIVATE renders only like prep_phil.py.
# Sam heard the oboe "plucked": its longest recordings last about 1.5 s, so a long note was a short note
# fading away. For every note and strength this builds a held version ('z', 8 s): the recording's own start,
# its steady middle repeated with smooth joins (each join lined up on the waveform so nothing jumps), its own ending.
# It also measures how far each recording is out of tune (the horns were about 15 cents sharp, the clarinet
# 6 flat) so the drum pad can put each one back in tune: index.json gains "_tune": {"<inst>/<key>": cents}.
# Usage: phil_sustain.py <repo>
import os, sys, json, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__)); from tuning import cents_off, dec
REPO = sys.argv[1] if __name__ == "__main__" else "."; OUT = f'{REPO}/sounds/private'; SR = 44100; LONG = 8.0
def env_of(x, w=882):
    n = len(x) // w; return np.sqrt((x[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12), w
def hold(x):
    e, w = env_of(x); top = np.median(np.sort(e)[len(e) // 2:])
    a = int(np.argmax(e > 0.8 * top)) + 3; r = len(e) - 1 - int(np.argmax(e[::-1] > 0.6 * top)) - 2
    if (r - a) * w < 0.25 * SR: return None
    lo, hi = a * w, r * w; body = x[lo:hi].copy()
    be, _ = env_of(body, 441); sm = np.interp(np.arange(len(body)), np.arange(len(be)) * 441 + 220, np.convolve(be, np.ones(9) / 9, 'same'))
    body = body / np.maximum(sm, 1e-4) * np.median(be)   # steady level, no swells or dips from the take
    out = list(x[:lo] * 1.0); out = np.array(out); xf = int(0.08 * SR); rng = np.random.default_rng(len(x))
    cur = body[:]
    out = np.concatenate([out, cur])
    while len(out) < LONG * SR:
        tail = out[-xf:]; best, bi = -9, 0
        for s in rng.integers(0, max(1, len(body) - xf - int(0.15 * SR)), 12):   # where to join: the best waveform match
            seg = body[s:s + xf]; c = np.dot(tail, seg) / (np.linalg.norm(tail) * np.linalg.norm(seg) + 1e-9)
            if c > best: best, bi = c, s
        seg = body[bi:]; f = np.linspace(0, 1, xf)
        out = np.concatenate([out[:-xf], out[-xf:] * np.cos(f * np.pi / 2) + seg[:xf] * np.sin(f * np.pi / 2), seg[xf:]])
    out = out[:int(LONG * SR)]; rel = x[hi:]; k = min(xf, len(rel))
    if k > 10:
        f = np.linspace(0, 1, k); out[-k:] = out[-k:] * np.cos(f * np.pi / 2) + rel[:k] * np.sin(f * np.pi / 2); out = np.concatenate([out, rel[k:]])
    return out
if __name__ == '__main__':
    ix = json.load(open(f'{OUT}/index.json')); tune = {}
    for inst, keys in ix.items():
        if inst.startswith('_'): continue
        by = {}
        for k in keys:
            m, t, l = k.split('-'); by.setdefault((int(m), t), []).append(l)
            if l == 'z': continue
        made = 0
        for (m, t), ls in sorted(by.items()):
            ls = [l for l in ls if l != 'z']
            for l in ls:   # tuning of every recording
                c = cents_off(dec(f'{OUT}/{inst}/{m}-{t}-{l}.mp3'), 440 * 2 ** ((m - 69) / 12))
                if c is not None and abs(c) < 60: tune[f'{inst}/{m}-{t}-{l}'] = round(c, 1)
            src = max(ls); x = dec(f'{OUT}/{inst}/{m}-{t}-{src}.mp3'); y = hold(x)
            if y is None: continue
            c = tune.get(f'{inst}/{m}-{t}-{src}')
            if c is not None: tune[f'{inst}/{m}-{t}-z'] = c
            sf.write('/tmp/phz.wav', np.clip(y, -0.99, 0.99).astype(np.float32), SR, subtype='PCM_16')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/phz.wav', '-codec:a', 'libmp3lame', '-b:a', '96k', f'{OUT}/{inst}/{m}-{t}-z.mp3'], check=True)
            if f'{m}-{t}-z' not in keys: keys.append(f'{m}-{t}-z')
            made += 1
        print(inst, 'held notes', made, flush=True)
    ix['_tune'] = tune
    json.dump(ix, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
# Later (22 Dec): held notes whose recording only gets loud after half a second (a player's crescendo) were taken
# out of the index by hand with the same test as prep_iowa.py (Sam heard a late low swell in Aurelia).
