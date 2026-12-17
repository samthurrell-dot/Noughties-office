#!/usr/bin/env python3
"""Step 1 of the light bake: ask the page for its shapes and lights, and write them for bake.cpp.

  python3 tools/bake/export.py work/            (serves the repo itself; needs playwright + Chrome)

Writes work/scene.bin (shapes, materials, the decal and print pictures) and work/scene.json (the
lights, and the fingerprints the page checks the finished bake against).
"""
import base64, functools, http.server, json, os, struct, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
out = Path(sys.argv[1] if len(sys.argv) > 1 else 'work'); out.mkdir(parents=True, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

JS = """async () => {
  const L = await import('/src/light.js'), g = __k.geo, b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const pix = async (src, n) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(src, 0, 0, n, n); return b64(x.getImageData(0, 0, n, n).data); };
  const print = await createImageBitmap(await (await fetch('/share/tree-print.jpg')).blob());
  const scr = ['monitor', 'laptop', 'arcade'].map((k) => ({ pos: g.screens[k].pos, idx: g.screens[k].idx }));
  return { verts: b64(g.verts), idx: b64(g.idx), chartOf: b64(new Int32Array(g.chartOf)), rects: g.chartRects, hostLit: g.hostLit, vertexStart: g.vertexStart,
    propStart: g.propStart, chartIndexCount: g.chartIndexCount, N: g.atlasSize, floor: g.texelsPerMetre, used: g.atlasUsedRows, screens: scr,
    prims: g.prims.filter((p) => p.exact && p.alpha === 1 && !p.glow).map((p) => [p.type, ...p.c, ...p.s.map((x) => x - (p.round || 0) * 0.6), ...p.R[0], ...p.R[1]]),
    decal: await pix(__k.props.canvas, 1024), print: await pix(print, 256), lights: L.lightSettings(), hash: L.layoutHash(g) };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = b.new_page(viewport={'width': 320, 'height': 180})
    pg.on('pageerror', lambda e: print('page error:', e))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?flat=1&t=6&weather=clear')
    pg.wait_for_function('window.__k && __k.props', timeout=60000)
    d = pg.evaluate(JS)
    b.close()
raw = lambda k: base64.b64decode(d[k])
verts, idx, ch = raw('verts'), raw('idx'), raw('chartOf')
nv, ni = len(verts) // 60, len(idx) // 4
extra = [(s['pos'], s['idx']) for s in d['screens']]
with open(out / 'scene.bin', 'wb') as f:
    f.write(struct.pack('<10i', 0x4C495445, nv, ni, d['N'], len(d['rects']), d['vertexStart'], d['propStart'], d['chartIndexCount'], len(d['prims']), len(d['hostLit'])))
    f.write(verts); f.write(idx); f.write(ch)
    for r in d['rects']: f.write(struct.pack('<4i', *r))
    for r in d['prims']: f.write(struct.pack('<13f', *r))
    for r in d['hostLit']: f.write(struct.pack('<2i', *r))
    f.write(raw('decal')); f.write(raw('print'))
    f.write(struct.pack('<i', len(extra)))
    for pos, ix in extra: f.write(struct.pack('<2i', len(pos) // 3, len(ix))); f.write(struct.pack(f'<{len(pos)}f', *pos)); f.write(struct.pack(f'<{len(ix)}i', *ix))
# the lights, as a plain list of numbers for the C++ side
L, n = d['lights'], []
n += [len(L['bulbs'])]; [n.extend([*x['c'], *x['I'], x['jitter']]) for x in L['bulbs']]
n += [len(L['shades'])]; [n.extend([*x['c'], x['r'], x['hh'], *x['Le']]) for x in L['shades']]
n += [len(L['leds'])]; [n.extend([*x['a'], *x['b'], *x['n'], *x['I']]) for x in L['leds']]
w = L['window']; n += [w['x0'], w['x1'], w['y0'], w['y1'], w['z'], L['ground']]
m = L['mon']; n += [*m['c'], m['w'], m['h'], m['bend'], *m['L']]
n += [len(L['panels'])]; [n.extend([*x['c'], x['w'], x['h'], x['tilt'], x['rot'], x['out'], *x['L']]) for x in L['panels']]
v = L['lava']; n += [*v['c'], v['r'], v['hh'], v['Le']]
n += [len(L['suns'])]; [n.extend(x) for x in L['suns']]
(out / 'lights.txt').write_text(' '.join(repr(float(x)) for x in n))
(out / 'scene.json').write_text(json.dumps({'hash': d['hash'], 'N': d['N'], 'floor': d['floor'], 'used': d['used'], 'rects': d['rects'], 'nv': nv, 'vertexStart': d['vertexStart'], 'propStart': d['propStart']}))
print(f"{nv} points, {ni // 3} triangles, {len(d['rects'])} light charts, {d['floor']:.0f} light pixels a metre at least, {d['used']}/{d['N']} rows used, fingerprint {d['hash']}")
