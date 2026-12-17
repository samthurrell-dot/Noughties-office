#!/usr/bin/env python3
"""Makes the sky's cloud pictures with Cloud Lab by Lovis Odin (MIT, github.com/lovisdotio/cloud-lab).

  git clone https://github.com/lovisdotio/cloud-lab /tmp/cloud-lab
  python3 tools/clouds/make.py /tmp/cloud-lab sky/

Cloud Lab draws clouds under one light. Here its clouds are lit by a pure red sun and a pure green
sky, with nothing behind them, so each picture holds three things apart: red = what the sun lights,
green = what the sky lights, blue = how solid the cloud is. The page then colours them for any hour.
Pictures are 110 degrees wide and from the horizon up to 35 degrees.
"""
import base64, functools, http.server, os, shutil, sys, tempfile, threading
from pathlib import Path
import cv2, numpy as np
from playwright.sync_api import sync_playwright
lab, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
tmp = Path(tempfile.mkdtemp()); shutil.copytree(lab / 'engine', tmp / 'engine')
def patch(f, pairs):
    p = tmp / 'engine' / f; s = p.read_text()
    for a, b in pairs: assert s.count(a) == 1, (f, a[:50]); s = s.replace(a, b)
    p.write_text(s)
patch('trace.glsl', [('vec3 bg=skyLight(rd,mu,air);', 'vec3 bg=skyLight(rd,mu,air);bg=vec3(0.);air=vec3(0.);'),
                     ('color=film(rad*(1.-.47*dot(edge,edge)));', 'color=sqrt(max(rad,vec3(0.))*.6);')])
patch('index.mjs', [('  let read;\n', '  let read;\n  function raw(){const w=canvas.width,h=canvas.height,d=new Uint8Array(w*h*4);gl.bindFramebuffer(F,targets[(sequence-1)%2].fb);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.bindFramebuffer(F,null);return d;}\n'),
                    ('return {draw,still,profile,', 'return {draw,still,raw,profile,')])
(tmp / 'index.html').write_text('<canvas id=c></canvas>')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Q.extensions_map = {**Q.extensions_map, '.mjs': 'text/javascript'}
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(tmp))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """async ([o, pos, w, h, n]) => {
  const m = await import('/engine/index.mjs'), lib = await import('/engine/library.mjs');
  if (!window.R) { Object.assign(lib.lighting.alpine, { zenith: [0,0,0], horizon: [0,0,0], below: [0,0,0], direct: [1,0,0], sky: [0,1,0], bounce: [0,.35,0], halo: 0 }); window.C = document.getElementById('c'); C.width = w; C.height = h; window.R = await m.createCloudRenderer(C); }
  if (C.width !== w || C.height !== h) { C.width = w; C.height = h; }
  R.still({ lighting: 'alpine', haze: 0, rays: 0, ...o }, { position: pos, yaw: 0, pitch: 0, fov: 2 * Math.atan(0.714) * 180 / Math.PI }, 0, n);
  const d = R.raw(); let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return btoa(s);
}"""
W, H = int(os.environ.get('CW', 2048)), int(os.environ.get('CW', 2048)) // 2
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = b.new_page(); pg.set_default_timeout(1200000); pg.on('console', lambda m: print(m.text[:200]) if m.type == 'error' else None); pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html')
    def shot(o, pos, n=4):
        d = np.frombuffer(base64.b64decode(pg.evaluate(JS, [o, pos, W, H, n])), np.uint8).reshape(H, W, 4).astype(np.float32) / 255
        return d[H // 2:, ::-1]          # row 0 is the horizon; Cloud Lab's x runs the other way
    def over(base, d):                   # lay a nearer cloud over further ones
        T = d[..., 3:4]; sun, sky = d[..., 0:1] ** 2, d[..., 1:2] ** 2
        return np.concatenate([base[..., :1] * T + sun, base[..., 1:2] * T + sky, base[..., 2:3] * T], 2)
    def save(name, c):
        a = np.stack([np.sqrt(np.clip(c[..., 0], 0, 1)), np.sqrt(np.clip(c[..., 1], 0, 1)), np.sqrt(np.clip(1 - c[..., 2], 0, 1))], 2)
        a = cv2.resize(a, (1536, 768 // 1), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(out / name), np.round(a * 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88]); print(name, (out / name).stat().st_size // 1024, 'KB', flush=True)
    clear = lambda: np.concatenate([np.zeros((H // 2, W, 2), np.float32), np.ones((H // 2, W, 1), np.float32)], 2)
    which = sys.argv[3:] or ['fair', 'broken']
    if 'fair' in which:
        c = clear()                      # furthest first: (seed, km across, km up from eye to its middle, km away)
        for seed, x, y, z in [(5, -24, 4.6, 34), (9, 10, 4.4, 31), (31, 33, 4.8, 30), (18, -8, 4.5, 21), (44, 19, 5.0, 19), (27, -21, 5.2, 17)]:
            c = over(c, shot({'cloud': 'cumulus', 'seed': seed, 'bearing': 28, 'elevation': 26, 'density': 0.8}, [-x, 2 - y, -z])); print('cloud', seed, flush=True)
        save('fair.webp', c)
    if 'broken' in which:
        save('broken.webp', over(clear(), shot({'cloud': 'stratocumulus', 'seed': 7, 'bearing': 20, 'elevation': 30, 'density': 0.55, 'erosion': 1.5}, [3, -1.9, 0], 6)))
    b.close()
