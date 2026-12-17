// src/main.js
// The noughties office: a room you walk round, where each thing opens a piece of Sam's work or a
// corner of his notes, as they were on the snapshot's date. Load the snapshot, build the room and
// its props, light it from the baked layers mixed for the hour and the weather, then walk.
//   ?snapshot=YYYY-MM-DD   visit an older snapshot        ?t=<seconds>  freeze time (stills)
//   ?view=<id>             start looking at a thing       ?flat=1      no baked light (layout checks)
//   ?bake=<samples>        bake the light here (tools/save-bake.js keeps it)
//   ?hour=<0..24>, ?weather=clear|cloud|rain|snow  (src/sky.js)
import { buildRoom, MONITOR, LAMP, ARCADE_SCREEN, LAVA } from './room.js';
import { buildGeometry, pickRay } from './geometry.js';
import { createRenderer } from './render.js';
import { bakeLightCPU, imageToDataURL, LAYERS, layoutHash, SKY_SCALE } from './bake.js';
import { perspective, lookAt, multiply, invert } from '../engine/mat4.js';
import { createOS } from './os/os.js';
import { createSound } from './sound.js';
import { createDrumMachine, createNowPlaying, KIT_COLOURS, kitOf, LETTERS } from './os/drums.js';
import { createLava } from './lava.js';
import { buildProps, setLand } from './props.js';
import { createWalker } from './walk.js';
import { createSky } from './sky.js';
import { createFeeder } from './feeder.js';
import { ROOM } from './room.js';
import { createPanels, OBJECTS, viewFor, titleFor } from './panels.js';

const q = new URLSearchParams(location.search);
const FIXED_T = q.has('t') ? parseFloat(q.get('t')) : null;
const BAKE = q.has('bake') ? parseInt(q.get('bake'), 10) || 16 : 0;
const canvas = document.getElementById('c');
const loadEl = document.getElementById('load');

// ---- the snapshot (the newest, unless one is asked for)
const index = await (await fetch('data/snapshots.json')).json();
const wanted = q.get('snapshot');
const snapDate = index.snapshots.some((s) => s.date === wanted) ? wanted : index.snapshots[0].date;
const snap = await (await fetch(`data/snapshot-${snapDate}.json`)).json();
try { setLand((await (await fetch('data/land.json')).json()).polys); } catch (e) { /* a plain map */ }
// this computer's visits (there is no server: the counter counts you)
let visits = 1;
try { visits = (+localStorage.getItem('room.visits') || 0) + (sessionStorage.getItem('room.here') ? 0 : 1); localStorage.setItem('room.visits', visits); sessionStorage.setItem('room.here', '1'); } catch (e) { /* private mode */ }

const room = buildRoom();   // fills BOOKSHELVES, BAR and GAMES, which the props stand on
const props = buildProps(snap, { today: new Date(), visits });
const geo = buildGeometry(room, 2048, props.fn);
const R = createRenderer(canvas, geo);
R.upload('decal', props.canvas, true);
canvas.addEventListener('webglcontextlost', () => { console.error('context lost at', performance.now().toFixed(0)); });
const sound = createSound();
// one drum machine for the page: the Studio OS window and the panel by the desk machine both show it
const drums = createDrumMachine(sound);
const os = createOS({ sound, drums, onLeave: () => leaveOS() });
const lava = createLava(R.gl);
const walker = createWalker();
const sky = createSky();
const feeder = createFeeder(snap);
const allPrims = geo.prims.concat(geo.propPrims);
window.__geo = { charts: geo.charts, used: geo.atlasUsedRows, prims: geo.prims.length, props: geo.propPrims.length, tris: geo.idx.length / 3, hash: layoutHash(geo) };

// ---- light: the baked layers, or bake them here
async function loadImage(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('missing ' + url);
  return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}
async function prepareLight() {
  if (q.has('flat')) { const g = new ImageData(1, 1); g.data.set([90, 90, 90, 255]); for (const k of LAYERS) R.upload(k, k === 'lamps' ? g : new ImageData(1, 1)); return; }
  if (BAKE) {
    loadEl.textContent = 'Baking the light…';
    const res = await bakeLightCPU(R.gl, geo, R.vao, { samples: BAKE, onProgress: (f) => { loadEl.textContent = `Baking the light… ${Math.round(f * 100)} %`; }, onStage: (t) => { loadEl.textContent = t + '…'; } });
    for (const k of LAYERS) R.upload(k, res[k]);
    window.__bake = { skyScale: SKY_SCALE, ms: res.ms, samples: res.samples, texels: res.texels, hash: res.hash, png: (k) => imageToDataURL(res[k]) };
    return;
  }
  let info = null;
  try { info = await (await fetch('bake/layout.json')).json(); } catch (e) { /* no bake yet */ }
  skyBaked = info && info.skyScale ? info.skyScale : 1;
  if (!info || info.hash !== window.__geo.hash) console.warn('The baked light was made for another layout: re-bake (see TECHNIQUES.md).', info && info.hash, window.__geo.hash);
  const imgs = await Promise.all(LAYERS.map((k) => loadImage('bake/' + k + '.png').catch(() => new ImageData(1, 1))));
  LAYERS.forEach((k, i) => R.upload(k, imgs[i]));
}
(async () => {
  try { R.upload('print', await createImageBitmap(await (await fetch('share/tree-print.jpg')).blob()), true); } catch (e) { /* the frame stays dark */ }
})();

// ---- the screens: the monitor (Studio OS), the laptop, the arcade's attract mode
const monCanvas = document.createElement('canvas');
monCanvas.width = 1024; monCanvas.height = Math.round(1024 * MONITOR.h / MONITOR.w * 1.06);
const lapCanvas = document.createElement('canvas'); lapCanvas.width = 512; lapCanvas.height = 320;
const arcCanvas = document.createElement('canvas'); arcCanvas.width = 320; arcCanvas.height = 248;
function drawLaptop(t) {
  if (drums.playing) { drawLaptopBeat(); return; }
  const g = lapCanvas.getContext('2d'), W = lapCanvas.width, H = lapCanvas.height;
  g.fillStyle = '#16181d'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#20232a'; g.fillRect(0, 0, W, 26);
  for (let k = 0; k < 3; k++) { g.fillStyle = ['#e0645a', '#e9b44c', '#5fbf77'][k]; g.beginPath(); g.arc(14 + k * 16, 13, 5, 0, 7); g.fill(); }
  const cols = ['#5aa6e0', '#e9b44c', '#9b7be0', '#5fbf77', '#e0645a'];
  for (let k = 0; k < 5; k++) {
    const y = 40 + k * 54;
    g.fillStyle = '#1d2027'; g.fillRect(70, y, W - 80, 46);
    g.fillStyle = '#2a2e37'; g.fillRect(8, y, 56, 46);
    g.strokeStyle = cols[k]; g.lineWidth = 1.2; g.beginPath();
    for (let x = 0; x < W - 84; x += 2) {
      const a = Math.abs(Math.sin(x * 0.05 + k * 2) * Math.sin(x * 0.013 + k)) * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.002 + k * 7)));
      g.moveTo(72 + x, y + 23 - a * 20); g.lineTo(72 + x, y + 23 + a * 20);
    }
    g.stroke();
  }
  g.fillStyle = '#ffffff'; g.fillRect(72 + ((t * 18) % (W - 84)), 32, 1.5, H - 40);
}
// while the drum machine plays, the laptop shows its pattern and the step it is on
function drawLaptopBeat() {
  const g = lapCanvas.getContext('2d'), W = lapCanvas.width, H = lapCanvas.height, st = drums.state, P = drums.playPat(), now = drums.nowSlot === drums.ps ? drums.now : -1, pos = drums.pos;
  g.fillStyle = '#1c1a21'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#26232c'; g.fillRect(0, 0, W, 26);
  for (let k = 0; k < 3; k++) { g.fillStyle = ['#e0645a', '#e9b44c', '#5fbf77'][k]; g.beginPath(); g.arc(14 + k * 16, 13, 5, 0, 7); g.fill(); }
  g.fillStyle = '#ece8f2'; g.font = '600 14px system-ui, sans-serif'; g.fillText(`${pos ? (st.song[pos.i]?.name || 'Part ' + (pos.i + 1)) + '  ·  ' : ''}Pattern ${LETTERS[drums.ps]}  ·  ${st.tempo} bpm`, 66, 18);
  const tr = P.tracks.slice(0, 9), x0 = 16, y0 = 40, cw = (W - x0 * 2) / (tr[0]?.steps.length || 16), rh = Math.min(30, (H - y0 - 12) / Math.max(4, tr.length));
  if (now >= 0) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x0 + now * cw, y0 - 4, cw, rh * Math.max(4, tr.length) + 4); }
  tr.forEach((t, r) => t.steps.forEach((v, k) => {
    g.globalAlpha = v ? (v === 2 ? 1 : 0.65) : 1;
    g.fillStyle = v ? KIT_COLOURS[kitOf(t.id)] : (k % 4 ? '#2e2b35' : '#38353f');
    if (v && k === now) g.fillStyle = '#ffffff';
    g.fillRect(x0 + k * cw + 2, y0 + r * rh + 2, cw - 4, rh - 5);
  }));
  g.globalAlpha = 1;
}
function drawArcade(t) {
  // attract mode: the title, a little row of invaders marching, a blinking INSERT COIN
  const g = arcCanvas.getContext('2d'), W = arcCanvas.width, H = arcCanvas.height;
  g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k++) { const x = (k * 97 + t * 20 * (1 + (k % 3))) % W, y = (k * 53) % H; g.fillStyle = '#334'; g.fillRect(x, y, 2, 2); }
  g.textAlign = 'center'; g.fillStyle = '#ffcc33'; g.font = 'bold 26px "Courier New", monospace'; g.fillText('SAM\'S ARCADE', W / 2, 46);
  g.fillStyle = '#ff5a8a'; g.font = 'bold 13px "Courier New", monospace'; g.fillText('HI-SCORE 0' + String(snap.builds.length * 1000).padStart(6, '0'), W / 2, 70);
  const step = Math.floor(t * 2) % 2, off = Math.sin(t * 0.6) * 40;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    const x = W / 2 - 100 + c * 40 + off, y = 96 + r * 26;
    g.fillStyle = ['#5af', '#5f8', '#f5a'][r];
    const px = [[0, 1, 0, 0, 0, 1, 0], [0, 0, 1, 1, 1, 0, 0], [0, 1, 1, 1, 1, 1, 0], [1, 1, 0, 1, 0, 1, 1], [1, 1, 1, 1, 1, 1, 1], step ? [1, 0, 1, 0, 1, 0, 1] : [0, 1, 0, 0, 0, 1, 0]];
    px.forEach((row, j) => row.forEach((on, i) => { if (on) g.fillRect(x + i * 3, y + j * 3, 3, 3); }));
  }
  if (Math.floor(t * 1.5) % 2) { g.fillStyle = '#fff'; g.font = 'bold 16px "Courier New", monospace'; g.fillText('INSERT COIN', W / 2, H - 26); }
}

// ---- the camera: the walker, or flown into the monitor
const cam = { eye: [0, 1.6, 2], at: [0, 1.4, 0], fov: 62, fly: 0, flyTarget: 0 };
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const ease = (t) => t * t * (3 - 2 * t);
function insidePose(aspect) {
  const fov = 40, th = Math.tan((fov * Math.PI) / 360);
  const dist = Math.min((MONITOR.h * 0.94 * 0.5) / th, (MONITOR.w * 0.5) / (th * aspect)) * 0.97;
  return { eye: [MONITOR.c[0], MONITOR.c[1], MONITOR.c[2] + dist], at: [MONITOR.c[0], MONITOR.c[1], MONITOR.c[2] - 1], fov };
}
function enterOS() {
  if (cam.flyTarget === 1) return;
  panels.close(true);
  walker.goTo(viewFor('desk', false), () => { cam.flyTarget = 1; sound.play('whoosh'); });
}
function leaveOS() {
  cam.flyTarget = 0;
  os.hide();
  canvas.style.visibility = 'visible';
  sound.play('whoosh');
}

// ---- what the room's light is doing
const light = { lamp: 1, lampTarget: 1 };
function toggleLamps() { light.lampTarget = light.lampTarget > 0.5 ? 0 : 1; sound.play('switch'); sound.play('click'); }

// ---- the panels (one for each thing)
const panels = createPanels({
  snap, index: props.index, snapshots: index.snapshots, snapDate, sound, lava, sky, feeder, visits,
  onClose: () => walker.back(),
  enterOS, drums,
  toggleSound: () => document.getElementById('sound').click(),
});
// the player in the corner while the beat plays on: from the room it walks to the drum machine,
// on the computer it opens the drum pad window
createNowPlaying(drums, { open: () => { if (cam.flyTarget === 1) os.open('drums'); else activate('drums'); } });

// ---- picking
function rayFrom(x, y) {
  const aspect = innerWidth / innerHeight;
  const proj = perspective((cam.fov * Math.PI) / 180, aspect, 0.03, 40), view = lookAt(cam.eye, cam.at, [0, 1, 0]);
  const inv = invert(multiply(proj, view));
  const nx = (x / innerWidth) * 2 - 1, ny = 1 - (y / innerHeight) * 2;
  const un = (v4) => [v4[0] / v4[3], v4[1] / v4[3], v4[2] / v4[3]];
  const mul = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
  const a = un(mul(inv, [nx, ny, -1, 1])), b = un(mul(inv, [nx, ny, 1, 1]));
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  return { ro: a, rd: d.map((v) => v / l) };
}
function whatIsAt(x, y) {
  const { ro, rd } = rayFrom(x, y);
  const h = pickRay(allPrims, ro, rd);
  if (!h) return null;
  // the monitor's screen sits in front of its shadow box
  if (h.prim.pick) return { id: h.prim.pick, p: h.p };
  // the floor: somewhere to walk to
  if (h.p[1] < 0.02 && rd[1] < 0) return { floor: true, p: h.p };
  return null;
}
function activate(id) {
  const o = OBJECTS[id.split(':')[0]] || OBJECTS[id];
  if (id === 'switch' || id === 'lamp') { toggleLamps(); return; }
  if (id === 'monitor') { enterOS(); return; }
  if (o && o.toggleOnly) return;
  const v = viewFor(id);
  if (!v) return;
  sound.play('whoosh');
  walker.goTo(v, () => panels.open(id));
  panels.close(true);
}

// ---- input: drag to look, click to visit or walk, keys to walk
const tip = document.getElementById('tip');
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (drag.moved > 4) { walker.look(dx, dy); canvas.style.cursor = 'grabbing'; tip.hidden = true; return; }
  }
  if (cam.flyTarget || e.pointerType !== 'mouse') return;
  const h = whatIsAt(e.clientX, e.clientY);
  const name = h && h.id ? titleFor(h.id, props.index, light) : null;
  canvas.style.cursor = name ? 'pointer' : h && h.floor ? 'crosshair' : 'grab';
  if (name) { tip.textContent = name; tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`; tip.hidden = false; } else tip.hidden = true;
});
canvas.addEventListener('pointerup', (e) => {
  const d = drag; drag = null; canvas.style.cursor = 'grab';
  if (!d || d.moved > 4 || cam.flyTarget) return;
  const h = whatIsAt(e.clientX, e.clientY);
  tip.hidden = true;
  if (h && h.id) activate(h.id);
  else if (h && h.floor) { if (walker.looking) { panels.close(); } else walker.walkTo(h.p[0], h.p[2]); }
});
canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
const TOUR = ['monitor', 'ledger', 'paper', 'calendar', 'drums', 'window', 'ideas', 'work:13', 'shelf', 'frames', 'books', 'bar', 'pinboard', 'sheet', 'plaque', 'door', 'guestbook', 'arcade', 'lava', 'games', 'map', 'chips', 'art'];
let tourAt = -1;
addEventListener('keydown', (e) => {
  // typing goes to the field, not the room; switches and sliders still let Esc and the walk keys through
  const tg = e.target;
  if (tg.closest && (tg.closest('textarea, #os') || (tg.matches('input') && !['checkbox', 'range', 'radio', 'button'].includes(tg.type)))) return;
  if (cam.flyTarget === 1) { if (e.key === 'Escape' && !os.busy()) leaveOS(); return; }
  if (e.key === 'Escape') { if (panels.isOpen() || walker.looking) panels.close(); else panels.list(false); return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    tourAt = (tourAt + (e.shiftKey ? -1 : 1) + TOUR.length) % TOUR.length;
    const id = TOUR[tourAt];
    if (id === 'monitor') { walker.goTo(viewFor('desk'), () => panels.open('desk')); panels.close(true); } else activate(id);
    return;
  }
  if (e.key === 'm' || e.key === 'M' || e.key === 'l' || e.key === 'L') { panels.list(); return; }
  if (e.key === 'f' || e.key === 'F') { toggleLamps(); return; }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
    if (walker.looking && !e.code.startsWith('Shift')) panels.close();
    walker.key(e.code, true); e.preventDefault();
  }
});
addEventListener('keyup', (e) => walker.key(e.code, false));
addEventListener('blur', () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].forEach((k) => walker.key(k, false)));
walker.onStep(() => sound.play('step'));
panels.onPick((id) => activate(id));
document.getElementById('sound').addEventListener('click', (e) => {
  const on = sound.toggle(); e.currentTarget.textContent = on ? 'Sound on' : 'Enable sound'; e.currentTarget.setAttribute('aria-pressed', on);
  os.setSound(on); drums.soundChanged(on);
});
os.onSound((on) => { const b = document.getElementById('sound'); b.textContent = on ? 'Sound on' : 'Enable sound'; b.setAttribute('aria-pressed', on); drums.soundChanged(on); });

// ---- the frame
let SCALE = 1, ema = 1 / 60, goodFor = 0, lastNow = 0;
function resize() { const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); }
addEventListener('resize', resize);
resize();
const T0 = performance.now() / 1000;
const MON_AT = 1.1;
// the baked sky layer comes out about ten times weaker, next to the baked sun, than daylight is
// (measured on the floor by the window and in the sun patch); scale it up here rather than re-bake
// daylight wants about 8 times the neutral sky of the first bakes; newer bakes store it that much
// stronger already (layout.json skyScale), so only the rest is made up here
let skyBaked = SKY_SCALE;
const skyGain = () => +(q.get('skygain') || 8) / skyBaked;
let shownAt = null, monFlickerSeed = 0, ready = false, lastLap = -1, lastArc = -1, skyState = sky.state(), skyAt = -10;
function monitorState(t) {
  const s = t - MON_AT;
  if (s < 0) return { on: 0, open: 0, light: 0 };
  const open = Math.min(1, s / 0.22);
  let on = 1;
  if (s < 0.9) { const k = Math.floor(s * 30); const h = Math.sin(k * 12.9898 + monFlickerSeed) * 43758.5453; const r = h - Math.floor(h); on = s < 0.08 ? 0.3 : r < 0.25 ? 0.35 : 1.15; }
  return { on, open, light: on * open };
}
function frame(ms) {
  const real = ms / 1000;
  const now = FIXED_T !== null ? FIXED_T : real - T0;
  const dt = FIXED_T !== null ? 1 / 60 : Math.min(0.1, real - lastNow || 1 / 60);
  lastNow = real;
  if (!ready) { requestAnimationFrame(frame); return; }
  if (shownAt === null) shownAt = now;
  const t = FIXED_T !== null ? FIXED_T : now - shownAt;
  // the flight into the monitor and out
  if (cam.fly !== cam.flyTarget && FIXED_T === null) {
    cam.fly = Math.max(0, Math.min(1, cam.fly + Math.sign(cam.flyTarget - cam.fly) * dt / 1.2));
    if (cam.fly >= 1 && cam.flyTarget === 1) os.show();
    if (cam.fly <= 0 && cam.flyTarget === 0 && walker.looking) walker.back();
  }
  if (cam.fly >= 1 && os.visible()) { canvas.style.visibility = 'hidden'; requestAnimationFrame(frame); return; }
  const aspect = innerWidth / innerHeight;
  let c = walker.update(FIXED_T !== null ? 0.25 : dt);   // stills: arrive at once
  if (cam.fly > 0) { const p = insidePose(aspect), f = ease(cam.fly); c = { eye: mix3(c.eye, p.eye, f), at: mix3(c.at, p.at, f), fov: mix(c.fov, p.fov, f) }; }
  cam.eye = c.eye; cam.at = c.at; cam.fov = c.fov;
  const proj = perspective((c.fov * Math.PI) / 180, aspect, 0.03, 40);
  const vp = multiply(proj, lookAt(c.eye, c.at, [0, 1, 0]));
  // the hour and the weather, every few seconds
  if (t - skyAt > 5) { skyState = sky.state(); skyAt = t; }
  const S = skyState;
  light.lamp += (light.lampTarget - light.lamp) * (1 - Math.exp(-dt * 14));
  lava.step(t, dt);
  feeder.step(dt, S.day);
  const ms_ = monitorState(t);
  if (ms_.on > 0 && !os.drawnOnce) { os.drawDesktop(monCanvas); R.upload('monitor', monCanvas, true); }
  if (os.dirty) { os.drawDesktop(monCanvas); R.upload('monitor', monCanvas, true); }
  const lapKey = drums.playing ? `beat${drums.ps}:${drums.now}` : Math.floor(t * 8);
  if (lapKey !== lastLap) { lastLap = lapKey; drawLaptop(t); R.upload('laptop', lapCanvas, true); }
  if (Math.floor(t * 12) !== lastArc) { lastArc = Math.floor(t * 12); drawArcade(t); R.upload('arcade', arcCanvas, true); }
  if (t >= MON_AT && !monFlickerSeed) { monFlickerSeed = 1.7; sound.play('monitor'); }
  const t0 = performance.now();
  R.draw({
    vp, eye: c.eye, time: t, scale: FIXED_T !== null ? 1 : SCALE, exposure: S.exposure, sky: 1 - 0.45 * S.day,   // the view outside, toned down by day so it keeps its colour
    lamp: light.lamp, lampC: [light.lamp, light.lamp, light.lamp], skyC: S.skyC.map((x) => x * skyGain()), sunC: S.sunC,
    lavaC: lava.light(t), drawLava: lava.draw,
    mon: ms_.light, monTint: [1, 1, 1], monOn: ms_.on, monOpen: ms_.open, monBright: 1.0, arcadeOn: 1,
    outside: { uSunDir: S.sunDir, uDay: S.day, uGolden: S.golden, uCloud: S.cloud, uRain: S.rain, uSnow: S.snow, uSkyTint: S.skyC, uFeedZ: ROOM.z0 - 0.095, ...feeder.uniforms() },
    glass: { uFrost: S.frost, uRain: S.rain, uDay: S.day },
    fade: Math.min(1, t / 0.6), px: canvas.height * 0.012,
  });
  window.__k.drawMs = performance.now() - t0;
  if (FIXED_T === null) {
    if (dt < 0.06) ema = ema * 0.94 + dt * 0.06;
    if (ema > 1 / 40 && SCALE > 0.5) { SCALE = Math.max(0.5, SCALE * 0.93); ema = 1 / 52; goodFor = 0; }
    else if (ema < 1 / 55) { goodFor += dt; if (goodFor > 1.5 && SCALE < 1) { SCALE = Math.min(1, SCALE * 1.05); goodFor = 0; } }
  }
  requestAnimationFrame(frame);
}
window.__k = { cam, geo, walker, lava, panels, sky, feeder, light, os, drums, activate, get scale() { return SCALE; }, set scale(v) { SCALE = v; } };
prepareLight().then(() => {
  ready = true; loadEl.remove();
  document.getElementById('hint').hidden = false;
  const v = q.get('view');
  if (v === 'os') { walker.goTo(viewFor('desk', false)); cam.fly = 1; cam.flyTarget = 1; os.show(true); }
  else if (v) activate(v);
}).catch((e) => { loadEl.textContent = 'Could not light the room: ' + e.message; console.error(e); });
requestAnimationFrame(frame);
void LAMP; void ARCADE_SCREEN; void LAVA;
