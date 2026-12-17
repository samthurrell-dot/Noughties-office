#!/usr/bin/env python3
"""Use the room as a visitor would: walk, click, open every thing, switch the lamps, sit at the
computer, try the light options. Says what fails.   python3 tools/checks/use.py [port]"""
import os, sys
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8614'; U = f'http://127.0.0.1:{port}/'
bad = []
def ok(name, v, note=''):
    print(('ok    ' if v else 'FAIL  ') + name, note, flush=True)
    if not v: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    cx = b.new_context(viewport={'width': 640, 'height': 360}, permissions=['clipboard-read', 'clipboard-write']); pg = cx.new_page(); errs, miss = [], []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('response', lambda r: miss.append(r.url) if r.status >= 400 else None)
    def load(q=''):
        pg.goto(U + 'index.html?desktop=1&weather=clear&hour=13' + q); pg.wait_for_function("window.__k && !document.getElementById('load') && __k.drawMs !== 0", timeout=400000); pg.wait_for_timeout(1500)
    load()
    eye = lambda: pg.evaluate("__k.cam.eye.slice()")
    a = eye(); pg.keyboard.down('KeyW'); pg.wait_for_timeout(2500); pg.keyboard.up('KeyW'); c = eye()
    ok('walk forwards', abs(a[0] - c[0]) + abs(a[2] - c[2]) > 0.2, f'{[round(x, 2) for x in a]} to {[round(x, 2) for x in c]}')
    v = pg.evaluate("__k.light.lampTarget"); pg.keyboard.press('f'); pg.wait_for_timeout(500); ok('F switches the lamps', pg.evaluate("__k.light.lampTarget") != v); pg.keyboard.press('f')
    pg.keyboard.press('p'); pg.wait_for_timeout(700)
    try: t = pg.evaluate("navigator.clipboard.readText()")
    except Exception as e: t = str(e)
    ok('P copies a link', 'at=' in t, t[:120])
    for i in ['ledger', 'paper', 'calendar', 'drums', 'window', 'ideas', 'work:13', 'shelf', 'frames', 'books', 'bar', 'pinboard', 'sheet', 'plaque', 'door', 'guestbook', 'arcade', 'lava', 'games', 'map', 'chips', 'art']:
        pg.evaluate("(i) => __k.activate(i)", i)
        try: pg.wait_for_function("__k.panels.isOpen()", timeout=12000); o = True
        except Exception: o = False
        ok('opens ' + i, o, (pg.evaluate("(document.querySelector('#panel') || document.querySelector('aside') || document.body).innerText").replace('\n', ' ')[:110] if i == 'window' else ''))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(900)
    pg.keyboard.press('m'); pg.wait_for_timeout(400); ok('M lists the things', pg.evaluate("[...document.querySelectorAll('[data-go]')].some((e) => e.offsetParent)")); pg.keyboard.press('m')
    load('&view=os'); pg.wait_for_timeout(2500); ok('sits at the computer', pg.evaluate("(() => { const o = document.getElementById('os'); return !!o && o.offsetParent !== null || getComputedStyle(o).display !== 'none'; })()"))
    for q in ['&light=sharp', '&flat=1', '&hour=21.5&weather=rain', '&hour=9&weather=snow', '&hour=3&lamps=0']:
        load(q); ok('loads with ' + q, not errs)
    for f in ['drumpad.html', 'phone.html', 'listen.html', 'pixel.html']:
        r = pg.goto(U + f); pg.wait_for_timeout(1500); ok('loads ' + f, r.ok)
    print('page errors:', errs or 'none'); print('missing files:', sorted(set(miss)) or 'none'); b.close()
sys.exit(bool(bad or errs))
