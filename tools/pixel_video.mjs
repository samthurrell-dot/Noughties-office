// tools/pixel_video.mjs: makes an MP4 of a pixel animation with the song's studio MP3.
// Run from the repo root with `python3 -m http.server 8765` running:
//   node tools/pixel_video.mjs paper-boats [out-folder] [--stills 10,40,90] [--audio file.mp3]
// A detailed scene is named with its folder: hd/harbour-lights (saved as hd-harbour-lights.mp4).
// Frames are drawn at 192x108 in a headless browser (src/pixel/film.js), scaled ten times with
// hard pixel edges to 1920x1080, and joined to share/songs/studio/<slug>.mp3 by ffmpeg.
// --stills only saves those seconds as PNGs, to look at before the full film.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');   // the copy installed for the whole machine

const slug = process.argv[2], base = slug.split('/').pop(), flat = slug.replace('/', '-');
const out = path.resolve(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'renders/pixel');
const ai = process.argv.indexOf('--audio'), audio = ai > 0 ? process.argv[ai + 1] : `share/songs/studio/${base}.mp3`;
const si = process.argv.indexOf('--stills'), stills = si > 0 ? process.argv[si + 1].split(',').map(Number) : null;
const FPS = 30, tmp = `/tmp/pixel-${flat}`;
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(out, { recursive: true });

const b = await chromium.launch();
const pg = await b.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await pg.goto('http://localhost:8765/pixel.html');
const info = await pg.evaluate(async ({ slug, base, FPS }) => {
  const { film } = await import('./src/pixel/film.js');
  const { ABOUT } = await import('./src/pixel/scenes.js');
  const mod = await import(`./src/pixel/${slug}.js`);
  window.__film = film(mod, ABOUT[base] || '', { fps: FPS });
  return { duration: window.__film.duration, frames: window.__film.frames, size: mod.SIZE || [192, 108] };
}, { slug, base, FPS });
console.log(slug, info);
const want = stills ? new Set(stills.map((s) => Math.round(s * FPS))) : null;
let f = 0;
while (f < info.frames) {
  const urls = await pg.evaluate((n) => window.__film.next(n), 300);
  for (const u of urls) {
    if (!want || want.has(f)) fs.writeFileSync(want ? `${tmp}/s${(f / FPS).toFixed(0)}.png` : `${tmp}/f${String(f).padStart(5, '0')}.png`, Buffer.from(u.split(',')[1], 'base64'));
    f++;
  }
  if (want && f > Math.max(...want)) break;
}
await b.close();
if (errs.length) console.log('ERRORS', errs.slice(0, 5));
if (stills) {
  for (const s of stills) { const p = `${tmp}/s${s}.png`; if (fs.existsSync(p)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', p, '-vf', info.size[0] > 200 ? 'scale=iw*2:ih*2:flags=neighbor' : 'scale=iw*3:ih*3:flags=neighbor', `${out}/${flat}-${s}s.png`]); }
  process.exit(0);
}
const mp3 = audio;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', `${tmp}/f%05d.png`, '-i', mp3,
  '-vf', 'scale=1920:1080:flags=neighbor', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-tune', 'animation', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${out}/${flat}.mp4`], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
console.log('saved', `${out}/${flat}.mp4`);
