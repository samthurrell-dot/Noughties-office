// src/pixel/film.js
// Films a pixel animation frame by frame against the song's studio MP3, for a video file.
// The drum pad's render starts the first step 0.05 s in; every later step is placed the same way
// the player places it (step length from the tempo, swing pushing every second sixteenth late),
// so the scene's events land on the recorded hits. Used by tools/pixel_video.mjs.
import { createSound } from '../sound.js';
import { createDrumMachine } from '../os/drums.js';
import { W, H, painter, stepEvent, labels } from './pixel.js';

export function film(mod, about, { fps = 30 } = {}) {
  const m = createDrumMachine(createSound(), { keep: false });
  const scene = mod.create();
  m.loadSong(scene.song);
  const st = m.state, steps = [];
  let t = 0.05;
  st.song.forEach((x, i) => {
    for (let rep = 0; rep < x.n; rep++) for (const slot of x.p) {
      const P = st.slots[slot], n = P.tracks[0]?.steps.length || 16, div = /swing/.test(P.sig) ? 3 : 4, sl = 60 / st.tempo / div;
      for (let k = 0; k < n; k++) steps.push({ at: t + k * sl + (k % 2 && div === 4 ? (st.swing / 100) * sl / 3 : 0), k, slot, i });
      t += n * sl;
    }
  });
  const duration = t + 3;
  const [cw, ch] = mod.SIZE || [W, H];   // the detailed scenes draw on a canvas twice the size
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d'), P = painter(ctx), L = labels({ title: scene.title, about });
  let f = 0, s = 0;
  const fake = { state: st, pos: { i: 0 } };
  return {
    duration, frames: Math.ceil(duration * fps),
    // the next n frames as PNG data URLs
    next(n) {
      const out = [];
      for (let c = 0; c < n && f < Math.ceil(duration * fps); c++, f++) {
        const now = f / fps;
        while (s < steps.length && steps[s].at <= now) {
          const x = steps[s++]; fake.pos.i = x.i;
          const ev = stepEvent(fake, x.k, x.slot);
          if (ev) { scene.onStep(ev); L.onStep(ev); }
        }
        scene.draw(P, 1 / fps); L.draw(P, 1 / fps);
        out.push(cv.toDataURL('image/png'));
      }
      return out;
    },
  };
}
