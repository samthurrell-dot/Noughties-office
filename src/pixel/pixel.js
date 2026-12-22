// src/pixel/pixel.js
// Shared bits for the pixel animations: a small canvas drawn in whole pixels, a fixed palette, a
// seeded random generator, and the drum pad's steps turned into "what just played" for a scene.

export const W = 192, H = 108;

// sixteen colours, chosen for night scenes with warm lights (made for these animations)
export const PAL = {
  ink: '#0b0a14', night: '#141530', deep: '#1d2150', dusk: '#2c3470', blue: '#3f5aa6', sky: '#6b8fd6',
  pale: '#c9d6f2', white: '#f4f1e8', amber: '#f2b04a', gold: '#ffd977', orange: '#e8743a', red: '#c8384a',
  pink: '#e86fa0', teal: '#3fa7a0', green: '#5fb36a', grey: '#5a5873', dark: '#2a2838', stone: '#8a87a0',
};

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// drawing in whole pixels
export function painter(ctx) {
  const P = {
    ctx, w: ctx.canvas.width, h: ctx.canvas.height,
    rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    px(x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); },
    // two colours mixed in a checker of pixels (the old way to show a shade between two colours)
    dither(x, y, w, h, a, b, amount) {
      P.rect(x, y, w, h, a);
      if (amount <= 0) return;
      ctx.fillStyle = b;
      const x0 = Math.round(x), y0 = Math.round(y);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][(y0 + j) & 3][(x0 + i) & 3] / 16;
        if (bayer < amount) ctx.fillRect(x0 + i, y0 + j, 1, 1);
      }
    },
    // a glow in whole pixels: dots of one colour, thinning out from the middle (no soft see-through)
    glow(cx, cy, r, c, amount = 1) {
      ctx.fillStyle = c;
      const x0 = Math.round(cx), y0 = Math.round(cy);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const d = Math.sqrt(i * i + j * j) / r; if (d > 1) continue;
        const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][(y0 + j) & 3][(x0 + i) & 3] / 16;
        if (bayer < amount * (1 - d) * 0.9) ctx.fillRect(x0 + i, y0 + j, 1, 1);
      }
    },
    // a music note, for tunes floating up out of things
    note(x, y, c, big = false) {
      x = Math.round(x); y = Math.round(y); ctx.fillStyle = c;
      if (big) { ctx.fillRect(x, y + 5, 4, 3); ctx.fillRect(x + 3, y, 1, 6); ctx.fillRect(x + 4, y + 1, 1, 2); ctx.fillRect(x + 5, y + 2, 1, 2); }
      else { ctx.fillRect(x, y + 4, 3, 2); ctx.fillRect(x + 2, y, 1, 5); ctx.fillRect(x + 3, y + 1, 1, 2); }
    },
    circle(cx, cy, r, c) { ctx.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8)); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } },
    line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) P.px(x0 + (x1 - x0) * i / (n || 1), y0 + (y1 - y0) * i / (n || 1), c); },
  };
  return P;
}

// what one step of the drum pad played, for a scene to react to
const midiOf = (f) => Math.round(69 + 12 * Math.log2(f / 440));
export function stepEvent(m, k, slot) {
  const st = m.state, P = st.slots[slot];
  if (!P) return null;
  const solo = P.tracks.some((t) => t.solo);
  const ev = { k, n: P.tracks[0]?.steps.length || 16, slot, pattern: P.name, section: '', part: -1, kick: 0, snare: 0, hat: 0, crash: 0, ride: 0, tom: 0, bass: null, lead: null, leadKind: null, chord: null, picks: [], notes: [] };
  if (m.pos && st.song[m.pos.i]) { ev.section = st.song[m.pos.i].name; ev.part = m.pos.i; }
  for (const t of P.tracks) {
    const v = t.steps[k];
    if (!v || t.mute || (solo && !t.solo)) continue;
    const id = t.id, lv = v === 2 ? 1 : 0.62;
    if (id.includes('/')) {
      if (/kick/.test(id)) ev.kick = Math.max(ev.kick, lv);
      else if (/snare|clap|side|rim/.test(id)) ev.snare = Math.max(ev.snare, lv);
      else if (/crash/.test(id)) ev.crash = Math.max(ev.crash, lv);
      else if (/ride/.test(id)) ev.ride = Math.max(ev.ride, lv);
      else if (/tom/.test(id)) ev.tom = Math.max(ev.tom, lv);
      else if (/hat|tamb|shak/.test(id)) ev.hat = Math.max(ev.hat, lv);
      continue;
    }
    const kind = id.slice(0, 2), ms = id.slice(2).split(',').map((f) => midiOf(+f) + (t.pitch || 0));
    ev.notes.push({ kind, ms, lv, pan: t.pan || 0 });
    if (kind === 'B:' || kind === 'b:') ev.bass = ms[0];
    else if (['M:', 'l:', 'R:', 'S:', 'N:'].includes(kind)) { if (ev.lead == null || ms[0] > ev.lead) { ev.lead = ms[0]; ev.leadKind = kind; } }
    else if (kind === 'g:' || kind === 'a:') ev.picks.push(...ms);
    else ev.chord = ms;
  }
  return ev;
}

// ---------------------------------------------------------------------------------------------
// Labels: a small pixel font (3 or 5 pixels wide, 5 high), a title card at the start, a tag with the
// section's name each time the song moves on, and an end card. Drawn on top of any scene.
const G5 = {
  A: '.#.|#.#|###|#.#|#.#', B: '##.|#.#|##.|#.#|##.', C: '.##|#..|#..|#..|.##', D: '##.|#.#|#.#|#.#|##.', E: '###|#..|##.|#..|###',
  F: '###|#..|##.|#..|#..', G: '.##|#..|#.#|#.#|.##', H: '#.#|#.#|###|#.#|#.#', I: '###|.#.|.#.|.#.|###', J: '..#|..#|..#|#.#|.#.',
  K: '#.#|#.#|##.|#.#|#.#', L: '#..|#..|#..|#..|###', M: '#...#|##.##|#.#.#|#...#|#...#', N: '#..#|##.#|#.##|#..#|#..#',
  O: '.#.|#.#|#.#|#.#|.#.', P: '##.|#.#|##.|#..|#..', Q: '.#.|#.#|#.#|##.|.##', R: '##.|#.#|##.|#.#|#.#', S: '.##|#..|.#.|..#|##.',
  T: '###|.#.|.#.|.#.|.#.', U: '#.#|#.#|#.#|#.#|###', V: '#.#|#.#|#.#|#.#|.#.', W: '#...#|#...#|#.#.#|##.##|#...#', X: '#.#|#.#|.#.|#.#|#.#',
  Y: '#.#|#.#|.#.|.#.|.#.', Z: '###|..#|.#.|#..|###',
  0: '###|#.#|#.#|#.#|###', 1: '.#.|##.|.#.|.#.|###', 2: '##.|..#|.#.|#..|###', 3: '##.|..#|.#.|..#|##.', 4: '#.#|#.#|###|..#|..#',
  5: '###|#..|##.|..#|##.', 6: '.##|#..|###|#.#|###', 7: '###|..#|.#.|.#.|.#.', 8: '###|#.#|###|#.#|###', 9: '###|#.#|###|..#|##.',
  ' ': '..|..|..|..|..', '-': '...|...|###|...|...', '.': '.|.|.|.|#', ',': '.|.|.|#|#', "'": '#|#|.|.|.', '/': '..#|..#|.#.|#..|#..',
  ':': '.|#|.|#|.', '·': '.|.|#|.|.', '&': '.#.|#.#|.#.|#.#|.##', '!': '#|#|#|.|#', '?': '##.|..#|.#.|...|.#.',
};
const glyph = (ch) => (G5[ch] || G5[ch.toUpperCase()] || G5['?']).split('|');
export function textWidth(s, scale = 1) { let w = 0; for (const ch of String(s)) w += (glyph(ch)[0].length + 1) * scale; return Math.max(0, w - scale); }
export function text(P, s, x, y, c, scale = 1, shadow = null) {
  if (shadow) text(P, s, x + scale, y + scale, shadow, scale);
  let cx = Math.round(x);
  P.ctx.fillStyle = c;
  for (const ch of String(s)) {
    const g = glyph(ch);
    for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === '#') P.ctx.fillRect(cx + i * scale, Math.round(y) + j * scale, scale, scale);
    cx += (g[0].length + 1) * scale;
  }
}
// a dark box with a coloured line under it and a checker shadow below that, as on old game screens
function plate(P, x, y, w, h, edge) {
  P.rect(x, y, w, h, PAL.ink); P.rect(x, y, w, 1, PAL.dark); P.rect(x, y + h - 1, w, 1, edge);
  P.ctx.fillStyle = PAL.ink;
  for (let i = 1; i < w + 1; i++) if ((x + i + y) % 2 === 0) P.ctx.fillRect(x + i, y + h, 1, 1);
}
// labels({ title, about, colour }): title card for the first seconds, a tag for each new section, an end card
export function labels({ title, about = '', colour = PAL.amber }) {
  let t = 0, tagName = '', tagT = 99, part = -1, endT = -1;
  const T = title.toUpperCase();
  return {
    onStep(ev) {
      if (ev.part >= 0 && ev.part !== part) { part = ev.part; if (t > 4.5 || part > 0) { tagName = ev.section.toUpperCase(); tagT = 0; } }
      if (ev.section === 'End' && endT < 0) endT = t;
    },
    draw(P, dt) {
      t += dt; tagT += dt;
      // on a bigger canvas (the detailed scenes) every size is multiplied, so labels look the same
      const k = Math.max(1, Math.round(P.w / W)), PW = P.w, PH = P.h;
      const plateK = (x, y, w, h) => { P.rect(x, y, w, h, PAL.ink); P.rect(x, y, w, k, PAL.dark); P.rect(x, y + h - k, w, k, colour); P.ctx.fillStyle = PAL.ink; for (let i = k; i < w + k; i += k) if ((i / k + y / k | 0) % 2 === 0) P.ctx.fillRect(x + i, y + h, k, k); };
      const inT = Math.min(1, t / 0.4), outT = Math.max(0, (t - 4.6) / 0.4);
      if (outT < 1) {
        const tw = textWidth(T, 2 * k), aw = textWidth(about, k), w = Math.max(tw, aw) + 14 * k, h = (about ? 26 : 18) * k;
        const x = Math.round((PW - w) / 2), y = Math.round(-h + (h + 34 * k) * (1 - (1 - inT) ** 2) - (h + 40 * k) * outT * outT);
        plateK(x, y, w, h);
        text(P, T, Math.round((PW - tw) / 2), y + 4 * k, PAL.white, 2 * k, PAL.dark);
        if (about) text(P, about, Math.round((PW - aw) / 2), y + 17 * k, colour, k);
      }
      if (tagT < 3 && tagName) {
        const w = textWidth(tagName, k) + 9 * k, s = tagT < 0.25 ? tagT / 0.25 : tagT > 2.6 ? 1 - (tagT - 2.6) / 0.4 : 1;
        const x = Math.round(-w + (w + 4 * k) * s), y = PH - 13 * k;
        plateK(x, y, w, 10 * k); P.rect(x + 2 * k, y + 3 * k, k, 3 * k, colour);
        text(P, tagName, x + 5 * k, y + 2 * k, PAL.white, k);
      }
      if (endT >= 0 && t - endT > 1.5) {
        const q = Math.min(1, (t - endT - 1.5) / 0.6), tw = textWidth(T, 2 * k), w = tw + 14 * k;
        const x = Math.round((PW - w) / 2), y = Math.round((10 + (1 - q) * 8) * k);
        if (q > 0.2) { plateK(x, y, w, 30 * k); text(P, T, x + 7 * k, y + 5 * k, PAL.white, 2 * k, PAL.dark); const m = 'MADE ON THE DRUM PAD'; text(P, m, Math.round((PW - textWidth(m, k)) / 2), y + 20 * k, colour, k); }
      }
    },
  };
}
