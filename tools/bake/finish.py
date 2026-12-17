#!/usr/bin/env python3
"""Step 3 of the light bake: smooth out the last of the noise, fill the gaps and write the pictures.

  python3 tools/bake/finish.py work/ bake/        (needs: pip install pyoidn numpy opencv-python-headless)

Denoising is Intel's Open Image Denoise. It is given each light pixel's normal, and a made-up colour
per chart, so it never mixes the light of two things that only happen to be neighbours in the atlas.
Light pixels buried inside other furniture are thrown away and filled from their neighbours, so no
dark lines creep out from behind the cupboards.
Writes one WebP per layer (2048 across, the sun's bounces 1024), a sharper -4k set for the four main
layers when the direct light was baked at --scale 2, verts.bin, and layout.json.
"""
import datetime, json, sys
from pathlib import Path
import cv2, numpy as np, pyoidn

W, OUT = Path(sys.argv[1]), Path(sys.argv[2])
meta = json.loads((W / 'scene.json').read_text()); N = meta['N']
LAYERS = ['lamps', 'sky', 'mon', 'lava', 'sun0', 'sun1', 'sun2', 'sun3']
rng = np.random.default_rng(5)

def chart_map(scale):
    m = np.full((N * scale, N * scale), -1, np.int32)
    for i, (x, y, w, h) in enumerate(meta['rects']): m[y * scale:(y + h) * scale, x * scale:(x + w) * scale] = i
    return m
def fill(img, good, rings=64):
    """Grow good pixels outwards into bad ones, each from the average of the good ones beside it."""
    img, g = img * good[..., None], good.astype(np.float32)
    for _ in range(rings):
        if g.all(): break
        s, c = cv2.blur(img, (3, 3), borderType=cv2.BORDER_CONSTANT), cv2.blur(g, (3, 3), borderType=cv2.BORDER_CONSTANT)
        new = (g == 0) & (c > 1e-6)
        if not new.any(): break
        img[new] = s[new] / c[new][:, None]; g[new] = 1
    return img
def fill_charts(img, ok, charts):
    """Buried pixels are filled from their own chart first; then everything grows into the gaps."""
    bad = np.unique(charts[(ok == 2) & (charts >= 0)])
    for i in bad:
        x, y, w, h = [v * (img.shape[0] // N) for v in meta['rects'][i]]
        sub, good = img[y:y + h, x:x + w], ok[y:y + h, x:x + w] == 1
        if good.any(): img[y:y + h, x:x + w] = fill(sub.copy(), good, 4096)
    return fill(img, charts >= 0, 8)
def denoise(img, nrm, tint):
    return np.maximum(0, pyoidn.denoise(np.ascontiguousarray(img, np.float32), albedo=tint, normal=nrm, hdr=True))

charts = chart_map(1); pal = np.vstack([rng.random((len(meta['rects']), 3)) * 0.8 + 0.1, [[0, 0, 0]]]).astype(np.float32)
tint = pal[charts]; nrm = np.fromfile(W / 'nrm.f32', np.float32).reshape(N, N, 3); ok = np.fromfile(W / 'ok.u8', np.uint8).reshape(N, N)
ind = np.memmap(W / 'ind.f32', np.float32, 'r').reshape(8, N, N, 3)
dok = np.fromfile(W / 'dirok.u8', np.uint8); D = int(round(dok.size ** .5)); dok = dok.reshape(D, D); S = D // N
dire = np.memmap(W / 'dir.f32', np.float32, 'r').reshape(4, D, D, 3)
dch = charts if S == 1 else chart_map(S); dtint = pal[dch]; dn = nrm if S == 1 else np.ascontiguousarray(nrm.repeat(S, 0).repeat(S, 1))
# vertices first: they need no smoothing, and share each layer's scale
V = np.fromfile(W / 'verts.f32', np.float32).reshape(8, -1, 3)
ranges, means, vb = {}, {}, []
def encode(img, name, size):
    r = ranges[name]; e = np.sqrt(np.clip(img / r, 0, 1)) * 255
    return np.clip(np.round(e), 0, 255).astype(np.uint8)[..., ::-1]
OUT.mkdir(exist_ok=True); sizes = {}
# quality 101 is lossless: smooth dim walls show the blocks of anything less (the page's film grain
# hides the steps between 8-bit levels)
def write(path, img, q):
    cv2.imwrite(str(path), img, [cv2.IMWRITE_WEBP_QUALITY, q]); sizes[path.name] = path.stat().st_size
for l, name in enumerate(LAYERS):
    b = denoise(fill_charts(np.array(ind[l]), ok, charts), nrm, tint)
    if l < 4:
        d = denoise(fill_charts(np.array(dire[l]), dok, dch), dn, dtint)
        bb = b if S == 1 else cv2.resize(fill(b, charts >= 0, 4), (D, D), interpolation=cv2.INTER_LINEAR)
        full = fill(d + bb, dch >= 0, 6)
    else: full = fill(b, charts >= 0, 6)
    ranges[name] = float(max(np.percentile(full[(dch if l < 4 else charts) >= 0], 99.95), np.percentile(V[l], 99.9)) * 1.02)
    means[name] = round(float((full[(dch if l < 4 else charts) >= 0] @ np.array([.3, .5, .2], np.float32)).mean()), 5)
    if l < 4:
        if S > 1:
            write(OUT / f'{name}-4k.webp', encode(full, name, D), 100)
            m = (dch >= 0).astype(np.float32); s = cv2.resize(full, (N, N), interpolation=cv2.INTER_AREA)
            full = fill(s, charts >= 0, 6)
        write(OUT / f'{name}.webp', encode(full, name, N), 101)
    else: write(OUT / f'{name}.webp', encode(cv2.resize(full, (N // 2, N // 2), interpolation=cv2.INTER_AREA), name, N // 2), 101)
    np.save(W / f'final_{name}.npy', cv2.resize(full, (N // 2, N // 2), interpolation=cv2.INTER_AREA).astype(np.float16))
    vb.append(np.clip(np.round(np.sqrt(np.clip(V[l] / ranges[name], 0, 1)) * 255), 0, 255).astype(np.uint8))
    print(name, 'range %.3f' % ranges[name], sizes.get(f'{name}.webp', 0) // 1024, 'KB', flush=True)
(OUT / 'verts.bin').write_bytes(np.stack(vb).tobytes())
log = (W / 'log.txt').read_text().strip().split('\n') if (W / 'log.txt').exists() else []
(OUT / 'layout.json').write_text(json.dumps({'hash': meta['hash'], 'ranges': ranges, 'means': means, 'texelsPerMetre': round(meta['floor']), 'sharp': S > 1, 'date': datetime.date.today().isoformat(), 'made': [x for x in log if ' in ' in x and '%' not in x]}, indent=1))
print('total', sum(sizes.values()) // 1024, 'KB')
