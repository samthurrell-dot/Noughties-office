# Listening test: the lead of "Seven Wrong Doors" (Riff and lead) as a simulated string (stringsim.c)
# against the recorded single notes used now, both through the same amp (Marshall JVM OD2), on their
# own and with the rhythm guitars. Same loudness, so they can be compared fairly.
#   gcc -O3 -march=native tools/studio/stringsim.c -lm -o /tmp/stringsim
#   python3 -m http.server 8614 &   python3 tools/studio/string_audition.py /tmp/stringsim
import asyncio, base64, json, os, subprocess, sys
import numpy as np, soundfile as sf
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); AMP = os.path.join(HERE, 'nam', 'Phillipe P JVM-OD2-RD-NoDrive-Cab-ESR0,006.nam'); T = '/tmp/string'
os.makedirs(T, exist_ok=True); SIM, PORT = sys.argv[1], os.environ.get('PORT', '8614')
JS = """async ([kinds, n]) => { const { m } = window.__pad; const mod = await import('./src/os/drums.js'); m.loadSong('Seven Wrong Doors');
  const x = m.state.song.find((y) => y.name === 'Riff and lead'); const steps = x.p.map((i) => m.state.slots[i].tracks.filter((t) => t.id.startsWith('R:')).map((t) => [t.id, t.steps])); m.state.song = [{ ...x, n }];
  for (const i of x.p) for (const t of m.state.slots[i].tracks) t.mute = !kinds.some((k) => t.id.startsWith(k));
  const buf = await m.render({ studio: { guitarDI: true } }); const u = new Uint8Array(await mod.toWav(buf).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return [btoa(s), buf.duration - 3, steps, m.state.tempo]; }"""
async def di():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = await b.new_page(); await pg.goto(f'http://localhost:{PORT}/drumpad.html'); await pg.wait_for_timeout(800)
        for k in ('R:', 'D:'):
            r = await pg.evaluate(JS, [[k], 2]); open(f'{T}/{k[0]}.wav', 'wb').write(base64.b64decode(r[0])); out[k] = r[1:]
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{T}/{k[0]}.wav', '-ar', '48000', '-c:a', 'pcm_f32le', f'{T}/{k[0]}48.wav'], check=True)
        await b.close()
    return out
R = asyncio.run(di()); dur, steps, tempo = R['R:']; six = 60 / tempo / 4
# ---- the part as a player would take it: which notes are picked, which are slurred, bends, vibrato
notes, rng = [], np.random.default_rng(3); t0 = 0.0
for rep in range(2):
    for bar, tr in enumerate(steps):
        ev = sorted((s, float(i[2:])) for i, st in tr for s, v in enumerate(st) if v)
        for j, (s, hz) in enumerate(ev): notes.append([t0 + s * six, hz, j, bar, rep])
        t0 += 15 * six
end = t0
lines = []
for i, (t, hz, j, bar, rep) in enumerate(notes):
    nxt = notes[i + 1][0] if i + 1 < len(notes) else end + 0.6; L = nxt - t; prev = notes[i - 1][1] if i else 0
    how, frm, bend, vib = 'p', 0, 0, 0
    if j == 0: frm, bend = hz / 2 ** (2 / 12), 0.085 + 0.02 * rng.random()          # the first note of each bar is bent up into
    elif prev > hz and j in (1, 3): how = 'u'                                        # falling: the finger pulls off
    elif prev and prev < hz and j in (3, 4): how = 'h'                               # rising: hammered on
    elif prev and abs(12 * np.log2(hz / prev)) > 3: how, frm, bend = 's', prev, 0.05 # a wide jump: slid
    if L > 0.24: vib = 22 + 14 * rng.random()
    v = (0.95 if j == 0 else 0.72) + 0.1 * rng.random() - 0.05
    lines.append(f'{max(0, t + 0.004 + rng.normal(0, 0.005)):.4f} {hz:.2f} {L:.3f} {how} {v:.2f} {frm:.2f} {bend:.3f} {vib:.1f}')
open(f'{T}/notes.txt', 'w').write('\n'.join(lines)); print('\n'.join(lines[:10]))
subprocess.run([SIM, f'{T}/notes.txt', f'{T}/sim.f32', '5'], check=True)
sim = np.fromfile(f'{T}/sim.f32', np.float32); old, _ = sf.read(f'{T}/R48.wav', dtype='float32', always_2d=True); old = old.mean(1); rhy, _ = sf.read(f'{T}/D48.wav', dtype='float32', always_2d=True)
def amp(x, name, peak=-8):
    x = x * 10 ** (peak / 20) / np.abs(x).max(); sf.write(f'{T}/{name}-in.wav', x, 48000, subtype='FLOAT')
    subprocess.run([sys.executable, os.path.join(HERE, 'namrun.py'), AMP, f'{T}/{name}-in.wav', f'{T}/{name}.wav', '0'], check=True); return sf.read(f'{T}/{name}.wav', dtype='float32', always_2d=True)[0]
a, b, d = amp(old, 'now')[:, 0], amp(sim, 'sim')[:, 0], amp(rhy, 'rhythm')
def room(x):   # a short echo and a little plate, the same for both
    y = np.copy(x); k = int(0.33 * 48000); y[k:] += 0.16 * x[:-k]; y[2 * k:] += 0.05 * x[:-2 * k]
    ir, sr = sf.read('sounds/ir/emt140.wav', dtype='float32', always_2d=True); ir = ir[:, 0]; ir = np.interp(np.arange(0, len(ir), sr / 48000), np.arange(len(ir)), ir); n = len(y) + len(ir)
    w = np.fft.irfft(np.fft.rfft(y, n) * np.fft.rfft(ir, n), n)[:len(y)]; return y + 0.12 * w * np.abs(y).max() / np.abs(w).max()
rms = lambda x: np.sqrt((x ** 2).mean())
def save(x, name):
    sf.write(f'{T}/o.wav', x, 48000, subtype='FLOAT'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{T}/o.wav', '-af', f'loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=out:st={end + 0.5:.2f}:d=0.9', '-ar', '44100', '-t', f'{end + 1.4:.2f}', '-b:a', '192k', f'share/audition/{name}.mp3'], check=True); print(name)
n = min(len(a), len(b), len(d)); a, b, d = room(a[:n]), room(b[:n]), d[:n]
save(a, 'string-1-now'); save(b, 'string-2-simulated')
for x, name in ((a, 'string-3-now-with-rhythm'), (b, 'string-4-simulated-with-rhythm')): m = d / rms(d) * 0.8; save((m + (x / rms(x))[:, None]) * 0.1, name)
