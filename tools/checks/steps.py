#!/usr/bin/env python3
"""The tiny-step check, borrowed from how OpenAI's Afterlight demo was tested. Stand somewhere, take a
picture, move a tenth of a millimetre, take another: they should be all but identical. A bigger
change means something switches on or off at that spot, which shows as a flicker when you walk past.

  python3 -m http.server 8614 &  python3 tools/checks/steps.py [port]
"""
import io, os, sys
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8614'
PATH = [(x, z) for x, z in [(0.15, 2.05), (0.2, 1.6), (0.1, 1.2), (-0.4, 0.9), (-0.9, 0.6), (-1.2, 0.2), (0.5, 0.6), (0.9, 0.2), (1.2, -0.3), (1.3, -0.9)]]
LOOK = [(0, -1), (1, 0), (0, 1), (-1, 0)]
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = b.new_page(viewport={'width': 480, 'height': 270}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html?t=6&hour=10&weather=clear&at=0,1.6,1,0,0,-1'); pg.wait_for_function("window.__k && !document.getElementById('load')", timeout=400000)
    def shot(x, z, d):
        pg.evaluate("([x, z, a, c]) => __k.walker.hold({ eye: [x, 1.62, z], at: [x + a, 1.5, z + c], fov: 62 })", [x, z, *d]); pg.wait_for_timeout(700)
        import base64; return np.asarray(Image.open(io.BytesIO(base64.b64decode(pg.evaluate("document.getElementById('c').toDataURL('image/png')").split(',')[1]))).convert('RGB')).astype(int)
    for x, z in PATH:
        for d in LOOK:
            a, c = shot(x, z, d), shot(x + 1e-4, z + 1e-4, d); m = np.abs(a - c).mean()
            if m > 1.0: bad += 1; print(f'changed: at {x}, {z} looking {d}: {m:.2f} of 255')
    print(f'{len(PATH) * 4} places, {bad} with a jump; page errors: {errs or "none"}'); b.close()
sys.exit(bad > 0 or bool(errs))
