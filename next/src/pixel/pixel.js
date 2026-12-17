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
    ctx,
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
  const ev = { k, n: P.tracks[0]?.steps.length || 16, slot, pattern: P.name, section: '', kick: 0, snare: 0, hat: 0, crash: 0, ride: 0, tom: 0, bass: null, lead: null, leadKind: null, chord: null, picks: [], notes: [] };
  if (m.pos && st.song[m.pos.i]) ev.section = st.song[m.pos.i].name;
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
    ev.notes.push({ kind, ms, lv });
    if (kind === 'B:' || kind === 'b:') ev.bass = ms[0];
    else if (['M:', 'l:', 'R:', 'S:', 'N:'].includes(kind)) { if (ev.lead == null || ms[0] > ev.lead) { ev.lead = ms[0]; ev.leadKind = kind; } }
    else if (kind === 'g:' || kind === 'a:') ev.picks.push(...ms);
    else ev.chord = ms;
  }
  return ev;
}
