// src/props.js
// The things that come from the snapshot (data/snapshot-*.json): books, bottles, game boxes, sill
// plants, postcards, sticky notes, paint chips, the map, and the printed faces of the calendar,
// the newspaper, the plaque and the counter. None of it is in the bake: each part names the host
// surface it stands on and takes that spot's baked light (geometry.js), so a new snapshot never
// needs a new bake. Anything with words or pictures on it is a quad into one decal canvas.
import { MAT, ROOM, WINDOW, BOOKSHELVES, BAR, GAMES, LAVA } from './room.js';
import { COLOURS, COMBOS, dailyQuestions, puzzleNumber, display } from './vendor/wada-game.js';

export const PMAT = { glass: 32, decal: 33, matte: 34, foliage: 35 };

// ---- a seeded random, so the filler books stand the same way every visit
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hexLin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const shade = (c, k) => c.map((x) => x * k);

// ---- tiny mesh builders: { pos, nrm, uv } in world space
// rot: a turn about y, or [turn, tilt]: tilted about its own x first (a leaf leaning out), its
// foot staying at c minus half its height
function boxMesh(c, s, rot = 0) {
  const m = { pos: [], nrm: [], uv: [], idx: [] }, h = s.map((x) => x / 2);
  const [yaw, tilt] = Array.isArray(rot) ? rot : [rot, 0], ca = Math.cos(yaw), sa = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  const Rn = (p) => { const q = [p[0], ct * p[1] - st * p[2], st * p[1] + ct * p[2]]; return [ca * q[0] + sa * q[2], q[1], -sa * q[0] + ca * q[2]]; };
  const foot = tilt ? Rn([0, -h[1], 0]) : [0, -h[1], 0];
  const R = (p) => { const q = Rn(p); return [c[0] + q[0] - foot[0] - 0, c[1] + q[1] - foot[1] - h[1], c[2] + q[2] - foot[2]]; };
  for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
    if (ax === 1 && sg < 0) continue;   // nobody sees the bottom
    const ua = (ax + 1) % 3, va = (ax + 2) % 3, b = m.pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[ua] = u * h[ua]; p[va] = v * h[va];
      const n = [0, 0, 0]; n[ax] = sg;
      m.pos.push(...R(p)); m.nrm.push(...Rn(n)); m.uv.push(-1, -1);
    }
    m.idx.push(...(sg > 0 ? [b, b + 1, b + 2, b + 1, b + 3, b + 2] : [b, b + 2, b + 1, b + 1, b + 2, b + 3]));
  }
  return m;
}
function latheMesh(c, prof, seg = 14) {
  const m = { pos: [], nrm: [], uv: [], idx: [] };
  for (let j = 0; j < prof.length; j++) {
    const j0 = Math.max(0, j - 1), j1 = Math.min(prof.length - 1, j + 1);
    const dr = prof[j1][0] - prof[j0][0], dy = prof[j1][1] - prof[j0][1], l = Math.hypot(dr, dy) || 1;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      m.pos.push(c[0] + ca * prof[j][0], c[1] + prof[j][1], c[2] + sa * prof[j][0]);
      m.nrm.push(ca * dy / l, -dr / l, sa * dy / l); m.uv.push(-1, -1);
    }
  }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; m.idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return m;
}
function sphereMesh(c, r, sy = 1) {
  const prof = []; for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k / 6) * Math.PI; prof.push([Math.cos(a) * r, Math.sin(a) * r * sy]); }
  return latheMesh(c, prof, 10);
}
// a quad from a centre, a right vector and an up vector (half sizes in them), facing their cross
function quadMesh(c, right, up, uvRect) {
  const n = norm(cross(right, up)), [u0, v0, u1, v1] = uvRect || [-1, -1, -1, -1];
  const P = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [c[0] + right[0] * a + up[0] * b, c[1] + right[1] * a + up[1] * b, c[2] + right[2] * a + up[2] * b]);
  return { pos: P.flat(), nrm: [n, n, n, n].flat(), uv: [u0, v1, u1, v1, u0, v0, u1, v0], idx: [0, 1, 2, 1, 3, 2] };
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
// in-plane turn of a quad on a wall: right and up rotated by a about their normal
const turn = (right, up, a) => { const c = Math.cos(a), s = Math.sin(a); return [right.map((x, i) => x * c + up[i] * s), up.map((x, i) => up[i] * c - right[i] * s)]; };

// ---- the decal canvas: a shelf packer handing out rectangles
export function createDecals(size = 2048) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  let x = 0, y = 0, rowH = 0;
  function rect(w, h, draw) {
    w = Math.ceil(w); h = Math.ceil(h);
    if (x + w + 2 > size) { x = 0; y += rowH + 2; rowH = 0; }
    if (y + h > size) { console.warn('decal canvas full'); return [0, 0, 0.001, 0.001]; }
    const r = [x, y, w, h]; x += w + 2; rowH = Math.max(rowH, h);
    g.save(); g.translate(r[0], r[1]); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
    return [r[0] / size, r[1] / size, (r[0] + w) / size, (r[1] + h) / size];
  }
  return { canvas: cv, rect };
}
// text that fits a width
function fitText(g, text, x, y, maxW, font, px) {
  let s = px; g.font = font.replace('#', s);
  while (g.measureText(text).width > maxW && s > 6) { s -= 1; g.font = font.replace('#', s); }
  g.fillText(text, x, y);
}
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  if (line) g.fillText(line, x, yy);
  return yy;
}

// Build every prop. snap: the snapshot; today: a Date; visits: a number for the counter.
// Returns a function for buildGeometry (hostUV -> { parts, prims }) and the decal canvas, and
// fills `index` with what each pick id means.
// where the drum machine sits (the close view in panels.js looks at it)
export const DRUM_MACHINE = { c: [-0.98, 0.74, -1.86], rot: 0.6 };

export function buildProps(snap, { today = new Date(), visits = 1 } = {}) {
  const D = createDecals(2048);
  const parts = [], prims = [], index = {};
  const add = (mesh, col, mat, host, hostN, extra = {}) => parts.push({ mesh, col, mat, host, hostN, ...extra });
  const pickBox = (pick, c, s, rot = 0) => prims.push({ pick, c, s: s.map((x) => x / 2), R: [[Math.cos(rot), 0, -Math.sin(rot)], [0, 1, 0], [Math.sin(rot), 0, Math.cos(rot)]], alpha: 1 });
  seed = 11;

  // ------------------------------------------------------------ the bookcase (spines face +x)
  const named = snap.books.slice();
  const shelves = BOOKSHELVES.slice(1);        // the plinth stays for the big books lying flat
  const feature = named.find((b) => b.feature);
  shelves.forEach((S, si) => {
    let z = S.z0 + 0.01;
    const mine = named.filter((b, i) => !b.feature && i % shelves.length === si);
    // a few named books spread along the shelf, filler books between them up to the end, and now
    // and then a short stack lying flat
    const queue = mine.slice(), gap = (S.z1 - S.z0) / (mine.length + 1);
    let next = (si === 2 && feature) ? 'feature' : null, lastNamed = S.z0 + gap * 0.4;
    for (let guard = 0; guard < 80; guard++) {
      if (z > S.z1 - 0.03) break;
      let b = null;
      if (next) { b = next; next = null; }
      else if (queue.length && z >= lastNamed) { b = queue.shift(); lastNamed = z + gap; }
      if (b && b !== 'feature' && z + b.w > S.z1 - 0.02) break;
      if (b === 'feature') {
        // Echoes Among the Stars, face out on a little stand
        const w = 0.17, h = 0.24, c = [S.x0 + 0.1, S.y + h / 2 + 0.004, z + w / 2];
        const cover = D.rect(170, 240, (g, W, H) => drawCover(g, W, H, feature));
        add(boxMesh(c, [0.025, h, w], 0), hexLin(feature.colour), PMAT.matte, S.host);
        add(quadMesh([c[0] + 0.0131, c[1], c[2]], [0, 0, -w / 2], [0, h / 2, 0], cover), [1, 1, 1], PMAT.decal, S.host);
        pickBox('book:' + snap.books.indexOf(feature), c, [0.06, h, w]);
        z += w + 0.02; continue;
      }
      if (!b && rnd() < 0.12) {
        // a short stack lying flat
        let y = S.y; const n = 2 + Math.floor(rnd() * 3), dd = 0.16 + rnd() * 0.05;
        for (let j = 0; j < n; j++) { const t = 0.025 + rnd() * 0.02, col = hexLin(fillerColour()); add(boxMesh([S.x0 + 0.02 + dd / 2, y + t / 2, z + 0.1], [dd, t, 0.2 + rnd() * 0.03], (rnd() - 0.5) * 0.15), col, PMAT.matte, S.host); y += t; }
        z += 0.24; continue;
      }
      const h = b ? b.h : 0.17 + rnd() * 0.12, w = b ? b.w + 0.012 : 0.018 + rnd() * 0.03, d = 0.14 + rnd() * 0.06;
      const lean = !b && rnd() < 0.06 ? 0.18 : 0;
      const col = b ? hexLin(b.colour) : hexLin(fillerColour());
      const c = [S.x0 + d / 2 + 0.005, S.y + h / 2 + 0.002, z + w / 2];
      add(boxMesh(c, [d, h, w], lean), col, PMAT.matte, S.host);
      if (b) {
        const spine = D.rect(48, 300, (g, W, H) => drawSpine(g, W, H, b));
        add(quadMesh([c[0] + d / 2 + 0.0008, c[1], c[2]], [0, 0, -w / 2], [0, h / 2, 0], spine), [1, 1, 1], PMAT.decal, S.host);
        const i = snap.books.indexOf(b);
        pickBox('book:' + i, c, [d, h, w]);
        index['book:' + i] = b;
      } else if (rnd() < 0.5) {
        // a gold band or two on a plain spine
        add(boxMesh([c[0] + d / 2 + 0.0005, c[1] + h * 0.32, c[2]], [0.002, 0.006, w * 0.9]), [0.6, 0.45, 0.18], PMAT.matte, S.host);
      }
      z += w + 0.001 + (rnd() < 0.1 ? 0.02 : 0);
    }
  });
  if (feature) index['book:' + snap.books.indexOf(feature)] = feature;

  // ------------------------------------------------------------ the bar: bottles, glasses, a shaker
  const bottles = snap.bar.bottles;
  const onShelf = bottles.filter((b) => ['liqueur', 'wine', 'bitters', 'orange'].includes(b.shape));
  const onTop = bottles.filter((b) => !onShelf.includes(b));
  const placeRow = (list, S, rows) => {
    list.forEach((b, k) => {
      const row = rows > 1 ? k % rows : 0, col = rows > 1 ? Math.floor(k / rows) : k, per = Math.ceil(list.length / rows);
      const z = S.z0 + 0.05 + (col + 0.5 * row) * ((S.z1 - S.z0 - 0.1) / per);
      const x = rows > 1 ? (row === 0 ? S.x0 + 0.08 : S.x0 + 0.21) : (S.x0 + S.x1) / 2 + 0.01;
      bottle(b, [x, S.y, z], bottles.indexOf(b), S.host);
    });
  };
  function bottle(b, base, i, host) {
    const glass = shade(hexLin(b.colour), 0.9);
    let prof, labelY, labelH, r;
    if (b.shape === 'whisky') { r = 0.038; prof = [[0, 0], [r, 0], [r, 0.17], [0.03, 0.19], [0.014, 0.21], [0.014, 0.25], [0.016, 0.25], [0.016, 0.27], [0, 0.27]]; labelY = 0.08; labelH = 0.07; }
    else if (b.shape === 'spirit') { r = 0.036; prof = [[0, 0], [r, 0], [r, 0.18], [0.026, 0.22], [0.013, 0.24], [0.013, 0.28], [0.015, 0.28], [0.015, 0.3], [0, 0.3]]; labelY = 0.07; labelH = 0.08; }
    else if (b.shape === 'wine') { r = 0.034; prof = [[0, 0], [r, 0], [r, 0.18], [0.02, 0.22], [0.012, 0.25], [0.012, 0.3], [0, 0.3]]; labelY = 0.06; labelH = 0.07; }
    else if (b.shape === 'bitters') { r = 0.026; prof = [[0, 0], [r, 0], [r, 0.11], [0.012, 0.13], [0.012, 0.16], [0, 0.16]]; labelY = 0.02; labelH = 0.09; }
    else if (b.shape === 'orange') { r = 0.055; prof = []; for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + (k / 8) * Math.PI; prof.push([Math.cos(a) * r, r + Math.sin(a) * r * 0.92]); } prof.push([0.012, 0.115], [0.012, 0.14], [0, 0.14]); labelY = 0.035; labelH = 0.035; }
    else { r = 0.038; prof = [[0, 0], [r, 0], [r, 0.15], [0.02, 0.19], [0.013, 0.21], [0.013, 0.24], [0, 0.24]]; labelY = 0.05; labelH = 0.07; }
    add(latheMesh(base, prof, 16), glass, PMAT.glass, host);
    // the cap
    const top = prof[prof.length - 1][1];
    add(latheMesh([base[0], base[1] + top - 0.02, base[2]], [[0.017, 0], [0.017, 0.024], [0, 0.024]], 10), b.open ? [0.5, 0.36, 0.2] : [0.08, 0.07, 0.06], PMAT.matte, host);
    // the label, facing into the room (+x)
    const lab = D.rect(110, 90, (g, W, H) => drawLabel(g, W, H, b));
    const lw = Math.min(0.05, r * 1.15);
    add(quadMesh([base[0] + r + 0.0015, base[1] + labelY + labelH / 2, base[2]], [0, 0, -lw], [0, labelH / 2, 0], lab), [1, 1, 1], PMAT.decal, host);
    const c = [base[0], base[1] + top / 2, base[2]];
    pickBox('bottle:' + i, c, [r * 2, top, r * 2]);
    index['bottle:' + i] = b;
  }
  if (BAR.top && BAR.shelf) {
    placeRow(onTop, BAR.top, 2);
    placeRow(onShelf, BAR.shelf, 1);
    // two tumblers and a shaker at the front of the bar top
    const T = BAR.top;
    for (const dz of [0, 0.075]) add(latheMesh([T.x1 - 0.05, T.y, T.z1 - 0.09 - dz], [[0, 0], [0.033, 0], [0.036, 0.085], [0.033, 0.085], [0.03, 0.008], [0, 0.008]], 14), [0.7, 0.72, 0.72], PMAT.glass, T.host);
    add(latheMesh([T.x1 - 0.06, T.y, T.z0 + 0.05], [[0, 0], [0.04, 0], [0.042, 0.13], [0.032, 0.17], [0.02, 0.2], [0.02, 0.22], [0, 0.22]], 14), [0.62, 0.63, 0.65], PMAT.glass, T.host);
  }

  // ------------------------------------------------------------ the games shelf: boxes, spines out (-x)
  if (GAMES.top) {
    const G = GAMES.top; let z = G.z0 + 0.01;
    snap.games.forEach((gm, i) => {
      const w = 0.055, h = 0.27, d = 0.21, c = [G.x1 - d / 2, G.y + h / 2, z + w / 2];
      const col = hexLin(gm.colour);
      add(boxMesh(c, [d, h, w]), col, gm.sealed ? PMAT.glass : PMAT.matte, G.host);
      const sp = D.rect(56, 280, (g, W, H) => drawGameSpine(g, W, H, gm));
      add(quadMesh([c[0] - d / 2 - 0.0008, c[1], c[2]], [0, 0, w / 2], [0, h / 2, 0], sp), [1, 1, 1], PMAT.decal, G.host);
      pickBox('game:' + i, c, [d, h, w]);
      index['game:' + i] = gm;
      z += w + 0.004;
    });
  }

  // ------------------------------------------------------------ the sill: herbs and bedding in pots
  {
    const y = WINDOW.y0 + 0.0, z = ROOM.z0 + 0.1;
    const kinds = [
      { name: snap.plants.sill[0], leaf: [0.2, 0.3, 0.2], flower: [0.45, 0.5, 0.85], tall: true },
      { name: snap.plants.sill[1], leaf: [0.14, 0.28, 0.1], flower: [0.95, 0.55, 0.08] },
      { name: snap.plants.sill[2], leaf: [0.14, 0.28, 0.12], flower: [0.85, 0.2, 0.45] },
      { name: snap.plants.sill[3], leaf: [0.22, 0.45, 0.15], flower: null, upright: true },
      { name: snap.plants.sill[4], leaf: [0.28, 0.5, 0.16], flower: null, head: true },
    ];
    kinds.forEach((k, i) => {
      const x = WINDOW.x0 + 0.18 + i * ((WINDOW.x1 - WINDOW.x0 - 0.36) / 4);
      add(latheMesh([x, y, z], [[0, 0], [0.036, 0], [0.046, 0.075], [0.05, 0.075], [0.05, 0.085], [0, 0.085]], 12), [0.55, 0.3, 0.2], PMAT.matte, 'sill');
      const top = y + 0.085;
      if (k.tall) {
        // rosemary: woody stems fanning out, each with tufts of needles along it
        for (let j = 0; j < 14; j++) {
          const a = j * 2.4, tl = 0.12 + (j % 4) * 0.08, len = 0.13 + (j % 5) * 0.025, fx = Math.cos(a) * 0.012, fz = Math.sin(a) * 0.012;
          add(boxMesh([x + fx, top + len / 2, z + fz], [0.004, len, 0.004], [-a + Math.PI / 2, tl]), [0.32, 0.3, 0.22], PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.4 });
          for (let n = 1; n < 6; n++) {
            const r = (n / 6) * len, px = x + fx + Math.cos(a) * Math.sin(tl) * r, pz = z + fz + Math.sin(a) * Math.sin(tl) * r, py = top + Math.cos(tl) * r;
            for (const sd of [-1, 1]) add(boxMesh([px, py, pz], [0.003, 0.022, 0.002], [-a + Math.PI / 2 + sd * 1.2, 0.9]), k.leaf, PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.3 });
          }
        }
      } else if (k.upright) {
        // pak choi: white stalks opening into wide spoon leaves
        for (let j = 0; j < 8; j++) {
          const a = j * 2.4, tl = 0.32 + (j % 3) * 0.16, yaw = -a + Math.PI / 2;
          add(boxMesh([x, top + 0.035, z], [0.014, 0.07, 0.006], [yaw, tl]), [0.82, 0.86, 0.74], PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.4 });
          const r = 0.07, bx = x + Math.cos(a) * Math.sin(tl) * r, bz = z + Math.sin(a) * Math.sin(tl) * r, by = top + Math.cos(tl) * r;
          add(boxMesh([bx, by + 0.035, bz], [0.05 - (j % 3) * 0.006, 0.08, 0.004], [yaw, tl + 0.3]), k.leaf, PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.3 });
        }
      } else if (k.head) {
        // a little gem: a tight heart and loose outer leaves
        add(sphereMesh([x, top + 0.035, z], 0.032, 1.2), [0.5, 0.66, 0.24], PMAT.foliage, 'sill');
        for (let j = 0; j < 9; j++) { const a = j * 2.4, yaw = -a + Math.PI / 2; add(boxMesh([x + Math.cos(a) * 0.012, top + 0.03, z + Math.sin(a) * 0.012], [0.05, 0.06, 0.004], [yaw, 0.55 + (j % 3) * 0.15]), k.leaf, PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.3 }); }
      }
      else {
        for (let j = 0; j < 6; j++) { const a = j * 1.05; add(sphereMesh([x + Math.cos(a) * 0.028, top + 0.018, z + Math.sin(a) * 0.028], 0.024, 0.5), k.leaf, PMAT.foliage, 'sill'); }
        for (let j = 0; j < 5; j++) { const a = j * 1.26 + 0.3; add(sphereMesh([x + Math.cos(a) * 0.022, top + 0.045, z + Math.sin(a) * 0.022], 0.016, 0.35), k.flower, PMAT.foliage, 'sill', [0, 1, 0], { ao: 0.2 }); }
      }
      pickBox('plant:' + i, [x, top + 0.04, z], [0.12, 0.18, 0.12]);
      index['plant:' + i] = snap.plants.all.find((p) => p.name === k.name) || { name: k.name };
    });
  }

  // ------------------------------------------------------------ the pinboard (front wall, facing -z): postcards
  {
    const shipped = snap.builds.filter((b) => b.status === 'Shipped' || b.link);
    const C = [-1.55, 1.5, ROOM.z1 - 0.0255], W = 1.0, H = 0.64;
    const cols = 4;
    shipped.slice(0, 12).forEach((b, i) => {
      const cx = C[0] + W / 2 - (0.5 + (i % cols)) * (W / cols) + (rnd() - 0.5) * 0.03, cy = C[1] + H / 2 - (0.5 + Math.floor(i / cols)) * (H / 3) + (rnd() - 0.5) * 0.03;
      const [r, u] = turn([-0.075, 0, 0], [0, 0.05, 0], (rnd() - 0.5) * 0.2);
      const img = D.rect(240, 160, (g, Wd, Hd) => drawPostcard(g, Wd, Hd, b));
      add(quadMesh([cx, cy, C[2] - 0.001 * (i % 3)], r, u, img), [1, 1, 1], PMAT.decal, 'pinboard', [0, 0, -1], { ao: 0.3 });
      add(sphereMesh([cx, cy + 0.04, C[2] - 0.006], 0.006), hexLin(['#d23a2a', '#2a6ad2', '#e8c02a', '#2aa05a'][i % 4]), PMAT.glass, 'pinboard', [0, 0, -1]);
      prims.push({ pick: 'card:' + snap.builds.indexOf(b), c: [cx, cy, C[2]], s: [0.075, 0.05, 0.01], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], alpha: 1 });
      index['card:' + snap.builds.indexOf(b)] = b;
    });
  }

  // ------------------------------------------------------------ the idea board (back wall, facing +z): sticky notes
  {
    const C = [0.6, 1.6, ROOM.z0 + 0.0245], ideas = snap.ideas.slice(0, 12), stick = ['#fff27a', '#ffd0e0', '#c8f0a0', '#a8dcff', '#ffcf8a'];
    ideas.forEach((t, i) => {
      const cx = C[0] - 0.13 + (i % 3) * 0.13 + (rnd() - 0.5) * 0.015, cy = C[1] + 0.2 - Math.floor(i / 3) * 0.13 + (rnd() - 0.5) * 0.015;
      const [r, u] = turn([0.05, 0, 0], [0, 0.05, 0], (rnd() - 0.5) * 0.25);
      const col = stick[i % stick.length];
      const img = D.rect(120, 120, (g, Wd, Hd) => drawSticky(g, Wd, Hd, t, col));
      add(quadMesh([cx, cy, C[2] + 0.0008 * (i % 2)], r, u, img), [1, 1, 1], PMAT.decal, 'cork', [0, 0, 1], { ao: 0.3 });
    });
  }

  // ------------------------------------------------------------ the paint chips (right wall, facing -x): today's Wada colours
  const day = puzzleNumber(today), qs = dailyQuestions(day);
  const comboIdx = COMBOS[(day * 31) % COMBOS.length];
  index.wada = { day, colours: qs.map((i) => COLOURS[i]), combo: comboIdx.map((i) => COLOURS[i]) };
  {
    const X = ROOM.x1 - 0.0165, C = [X, 1.62, -0.58];
    qs.forEach((ci, i) => {
      const [nm, hex] = COLOURS[ci];
      const cz = C[2] - 0.36 + (i % 5) * 0.18, cy = C[1] + 0.22 - Math.floor(i / 5) * 0.27;
      const img = D.rect(80, 120, (g, Wd, Hd) => drawChip(g, Wd, Hd, display(nm), hex));
      add(quadMesh([X, cy, cz], [0, 0, 0.055], [0, 0.083, 0], img), [1, 1, 1], PMAT.decal, 'chips', [-1, 0, 0], { ao: 0.25 });
    });
    // a combination for the day along the bottom
    const strip = D.rect(300, 80, (g, Wd, Hd) => drawCombo(g, Wd, Hd, comboIdx.map((i) => COLOURS[i])));
    add(quadMesh([X, C[1] - 0.34, C[2]], [0, 0, 0.3], [0, 0.08, 0], strip), [1, 1, 1], PMAT.decal, 'chips', [-1, 0, 0], { ao: 0.25 });
  }

  // ------------------------------------------------------------ the map (right wall): the world, with pins
  {
    const X = ROOM.x1 - 0.0295, C = [X, 1.45, 0.8], W = 1.1, H = 0.7;
    const img = D.rect(1100, 700, (g, Wd, Hd) => drawMap(g, Wd, Hd, snap.map));
    add(quadMesh(C, [0, 0, W / 2], [0, H / 2, 0], img), [1, 1, 1], PMAT.decal, 'map', [-1, 0, 0], { ao: 0.2 });
    const at = (lat, lon) => { const [u, v] = mapUV(lat, lon); return [X - 0.008, C[1] + H / 2 - v * H, C[2] - W / 2 + u * W]; };
    for (const p of snap.map.parks) add(sphereMesh(at(p.lat, p.lon), 0.008), p.visited ? [0.1, 0.5, 0.15] : [0.75, 0.08, 0.06], PMAT.glass, 'map', [-1, 0, 0]);
    for (const t of snap.map.trips) add(sphereMesh(at(t.lat, t.lon), 0.008), [0.1, 0.25, 0.8], PMAT.glass, 'map', [-1, 0, 0]);
  }

  // ------------------------------------------------------------ the drum machine, back left on the desk
  // a little pad controller turned towards the chair: click it for the drum pad (src/os/drums.js)
  {
    const c = DRUM_MACHINE.c, rot = DRUM_MACHINE.rot, ca = Math.cos(rot), sa = Math.sin(rot);
    const at = (x, y, z) => [c[0] + ca * x + sa * z, c[1] + y, c[2] - sa * x + ca * z];
    add(boxMesh(at(0, 0.017, 0), [0.27, 0.034, 0.21], rot), [0.075, 0.072, 0.08], PMAT.matte, 'desk', [0, 1, 0], { ao: 0.35 });
    add(boxMesh(at(0, 0.0345, 0), [0.255, 0.002, 0.195], rot), [0.035, 0.034, 0.04], PMAT.matte, 'desk', [0, 1, 0]);
    // sixteen pads in the drum pad's own colours, back row first
    const rows = ['#d2644e', '#e9a54c', '#7fc98a', '#7fb2e6'].map(hexLin);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
      add(boxMesh(at(-0.035 + (k - 1.5) * 0.043, 0.039, -0.0 + (r - 1.5) * 0.043), [0.036, 0.008, 0.036], rot), rows[r], PMAT.matte, 'desk', [0, 1, 0], { ao: 0.1 });
    }
    // a small green screen and three knobs on the right
    add(boxMesh(at(0.085, 0.0365, -0.06), [0.07, 0.003, 0.034], rot), hexLin('#5fbf77').map((x) => x * 0.45), PMAT.matte, 'desk', [0, 1, 0]);
    for (let n = 0; n < 3; n++) add(boxMesh(at(0.085, 0.041, -0.012 + n * 0.035), [0.016, 0.012, 0.016], rot + 0.3 * n), [0.6, 0.58, 0.55], PMAT.matte, 'desk', [0, 1, 0], { ao: 0.1 });
    pickBox('drums', at(0, 0.03, 0), [0.29, 0.07, 0.23], rot);
  }

  // ------------------------------------------------------------ printed faces on the desk and the walls
  {
    // the tent calendar on the desk (its sloping front faces the chair)
    const DX = -0.35, DZ = -1.72, DY = 0.74, c = [DX - 0.78, DY, DZ + 0.2], w = 0.11, h = 0.09, d = 0.13, rot = 0.5;
    const ca = Math.cos(rot), sa = Math.sin(rot), R = (p) => [c[0] + ca * p[0] + sa * p[2], c[1] + p[1], c[2] - sa * p[0] + ca * p[2]];
    const mid = R([w / 4, h / 2, 0]), nl = norm([h, w / 2, 0]), off = 0.0015;   // the face towards the chair
    const right = (() => { const v = [0, 0, -d / 2 * 0.92]; return [ca * v[0] + sa * v[2], v[1], -sa * v[0] + ca * v[2]]; })();
    const up = (() => { const v = [-w / 4 * 0.92, h / 2 * 0.92, 0]; return [ca * v[0] + sa * v[2], v[1], -sa * v[0] + ca * v[2]]; })();
    const nW = [ca * nl[0], nl[1], -sa * nl[0]];
    const img = D.rect(200, 160, (g, Wd, Hd) => drawCalendar(g, Wd, Hd, today));
    add(quadMesh(mid.map((x, i) => x + nW[i] * off), right, up, img), [1, 1, 1], PMAT.decal, 'desk', [0, 1, 0], { ao: 0.3 });
    // the ledger's cover: a paper label on blue cloth
    {
      const lc = [DX - 0.6, DY + 0.0232, DZ + 0.16], lr = 0.2, cl = Math.cos(lr), sl = Math.sin(lr);
      const lab = D.rect(150, 110, (g, Wd, Hd) => drawLedgerLabel(g, Wd, Hd, Math.max(...snap.builds.map((b) => b.n))));
      add(quadMesh([lc[0] - sl * 0.03, lc[1], lc[2] - cl * 0.03], [cl * 0.05, 0, -sl * 0.05], [-sl * 0.037, 0, -cl * 0.037], lab), [1, 1, 1], PMAT.decal, 'ledger', [0, 1, 0], { ao: 0 });
    }
    // the newspaper: the masthead and today's puzzle number
    const pc = [DX + 0.66, DY + 0.0115, DZ + 0.12], pr = -0.25, cp = Math.cos(pr), sp = Math.sin(pr);
    const paper = D.rect(210, 300, (g, Wd, Hd) => drawPaper(g, Wd, Hd, day, index.wada));
    add(quadMesh(pc, [cp * 0.105, 0, -sp * 0.105], [sp * -0.15, 0, cp * -0.15], paper), [1, 1, 1], PMAT.decal, 'paper', [0, 1, 0], { ao: 0.2 });
    // the plaque by the door
    const plaque = D.rect(240, 130, (g, Wd, Hd) => drawPlaque(g, Wd, Hd, snap.date));
    add(quadMesh([-0.62, 1.48, ROOM.z1 - 0.0085], [-0.115, 0, 0], [0, 0.06, 0], plaque), [1, 1, 1], PMAT.decal, 'plaque', [0, 0, -1], { ao: 0 });
    // the counter's wheels
    const counter = D.rect(250, 60, (g, Wd, Hd) => drawCounter(g, Wd, Hd, visits));
    add(quadMesh([1.15, 1.6, ROOM.z1 - 0.0545], [-0.12, 0, 0], [0, 0.028, 0], counter), [1, 1, 1], PMAT.decal, 'counter', [0, 0, -1], { ao: 0 });
    // the guestbook's open pages
    for (const s of [-1, 1]) {
      const gb = D.rect(180, 240, (g, Wd, Hd) => drawPage(g, Wd, Hd, -s));   // the left page as you face the wall
      add(quadMesh([1.15 + s * 0.095, 0.8 + 0.0195 + 0.004, 2.42 - 0.02], [-0.085, s * -0.004, 0], [0, 0, 0.115], gb), [1, 1, 1], PMAT.decal, s < 0 ? 'gbL' : 'gbR', [0, 1, 0], { ao: 0 });
    }
    // a card tucked in the first empty frame
    const note = D.rect(160, 110, (g, Wd, Hd) => drawFrameNote(g, Wd, Hd));
    add(quadMesh([ROOM.x0 + 0.036, 1.38, -1.42], [0, 0, -0.06], [0, 0.04, 0], note), [1, 1, 1], PMAT.decal, 'frameA', [1, 0, 0], { ao: 0.2 });
  }
  void LAVA; void MAT;
  return { fn: () => ({ parts, prims }), canvas: D.canvas, index };
}

// ---------------------------------------------------------------- drawing the decals
function fillerColour() {
  const p = ['#5a2a22', '#2a3a4a', '#3a4a2a', '#6a5a3a', '#202224', '#7a6a50', '#4a2a3a', '#8a3a22', '#2a4a4a', '#c8b89a', '#3a3a5a', '#7a2a2a', '#d0c8b0'];
  return p[Math.floor(rnd() * p.length)];
}
function drawSpine(g, W, H, b) {
  g.fillStyle = b.colour; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, W * 0.15, H);
  g.fillStyle = '#e8d8a8'; g.fillRect(0, 14, W, 2); g.fillRect(0, H - 16, W, 2);
  g.save(); g.translate(W / 2 + 6, H / 2); g.rotate(-Math.PI / 2);
  g.fillStyle = '#f2e8cc'; g.textAlign = 'center';
  fitText(g, b.name, 0, 0, H - 44, 'bold #px Georgia', 20);
  g.restore();
}
function drawCover(g, W, H, b) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0c1230'); gr.addColorStop(1, '#2a1a40');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; g.fillRect(Math.random() * W, Math.random() * H * 0.7, 1.2, 1.2); }
  g.fillStyle = '#e8b45a'; g.beginPath(); g.arc(W * 0.7, H * 0.32, 18, 0, 7); g.fill();
  g.fillStyle = '#f4ead0'; g.textAlign = 'center';
  fitText(g, 'ECHOES', W / 2, H * 0.66, W - 16, 'bold #px Georgia', 26);
  fitText(g, 'AMONG THE STARS', W / 2, H * 0.75, W - 16, '#px Georgia', 14);
  g.font = 'italic 11px Georgia'; g.fillText('a detective story', W / 2, H * 0.9);
}
function drawLabel(g, W, H, b) {
  g.fillStyle = b.type === 'Whisky' ? '#efe4c8' : b.shape === 'bitters' ? '#f4ecd8' : '#f6f0e0';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#8a6a2a'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
  g.fillStyle = '#2a1a10'; g.textAlign = 'center';
  const words = b.name.split(' ');
  const l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
  fitText(g, l1, W / 2, H * 0.42, W - 14, 'bold #px Georgia', 18);
  if (l2) fitText(g, l2, W / 2, H * 0.68, W - 14, '#px Georgia', 14);
  g.font = '9px Georgia'; g.fillStyle = '#7a5a30'; g.fillText(b.type.toUpperCase(), W / 2, H - 10);
}
function drawGameSpine(g, W, H, gm) {
  g.fillStyle = gm.colour; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, H - 40, W, 40);
  g.save(); g.translate(W / 2 + 7, H / 2 - 14); g.rotate(-Math.PI / 2);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  fitText(g, gm.name.toUpperCase(), 0, 0, H - 70, 'bold #px Impact, Arial Black, sans-serif', 22);
  g.restore();
  if (gm.sealed) {
    g.fillStyle = '#e8d020'; g.fillRect(4, H - 36, W - 8, 30);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('PROTO', W / 2, H - 23); g.fillText('TYPE', W / 2, H - 12);
  } else { g.fillStyle = '#fff'; g.font = 'bold 10px Arial'; g.textAlign = 'center'; g.fillText('SAM', W / 2, H - 16); }
}
function drawPostcard(g, W, H, b) {
  g.fillStyle = '#f7f1e4'; g.fillRect(0, 0, W, H);
  // a picture: a band of colour from the build's family, a simple emblem
  const fam = (b.family || [])[0] || '';
  const tones = { Wada: ['#d94a2a', '#f2c14a'], 'Data journalism': ['#2a5a8a', '#9ac4e0'], 'Local history': ['#5a6a3a', '#c8b07a'], Games: ['#5a2a6a', '#e0a0d0'], 'UK specimens': ['#2a6a4a', '#a0d8b0'] };
  const [a, c] = tones[fam] || ['#3a3a3a', '#c8c0b0'];
  const gr = g.createLinearGradient(0, 0, W, H * 0.65); gr.addColorStop(0, a); gr.addColorStop(1, c);
  g.fillStyle = gr; g.fillRect(8, 8, W - 16, H * 0.62);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 13px Georgia'; g.textAlign = 'left';
  g.fillText(b.week ? 'Week of ' + b.week.slice(8) + '/' + b.week.slice(5, 7) : '', 14, 26);
  g.fillStyle = '#26221c'; g.textAlign = 'center';
  fitText(g, b.name.replace(/\s*\(.*\)$/, ''), W / 2, H * 0.82, W - 20, 'bold #px Georgia', 17);
  g.font = 'italic 11px Georgia'; g.fillStyle = '#6a6052'; g.fillText((b.models || []).join(' + ') || 'by hand', W / 2, H - 10);
}
function drawSticky(g, W, H, t, col) {
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, W, 14);
  g.fillStyle = '#2a2a3a'; g.font = '13px "Comic Sans MS", "Segoe Print", cursive'; g.textAlign = 'left';
  wrap(g, t, 8, 32, W - 14, 16);
}
function drawChip(g, W, H, name, hex) {
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  g.fillStyle = hex; g.fillRect(5, 5, W - 10, H * 0.72);
  g.fillStyle = '#2a2824'; g.textAlign = 'center';
  fitText(g, name, W / 2, H * 0.86, W - 8, '#px Arial', 11);
  g.font = '8px Arial'; g.fillStyle = '#8a8478'; g.fillText(hex.toUpperCase(), W / 2, H - 4);
}
function drawCombo(g, W, H, cols) {
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  const w = (W - 20) / cols.length;
  cols.forEach(([, hex], i) => { g.fillStyle = hex; g.fillRect(10 + i * w, 8, w, H - 30); });
  g.fillStyle = '#2a2824'; g.font = '12px Georgia'; g.textAlign = 'center'; g.fillText('A combination for today', W / 2, H - 8);
}
let LAND = null;
export function setLand(polys) { LAND = polys; }
// the map: Miller's projection from 84 N to 60 S, in a band between a title and a key
const MAP_TOP = 0.1, MAP_BOT = 0.9, millerY = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180));
const MY0 = millerY(84), MY1 = millerY(-60);
export function mapUV(lat, lon) { return [(lon + 180) / 360, MAP_TOP + (MY0 - millerY(Math.max(-60, Math.min(84, lat)))) / (MY0 - MY1) * (MAP_BOT - MAP_TOP)]; }
function drawMap(g, W, H, map) {
  g.fillStyle = '#efe6cc'; g.fillRect(0, 0, W, H);
  const y0 = MAP_TOP * H, y1 = MAP_BOT * H;
  g.fillStyle = '#cfe0e0'; g.fillRect(0, y0, W, y1 - y0);   // the sea
  g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
  g.strokeStyle = 'rgba(70,100,110,.22)'; g.lineWidth = 1;
  for (let lon = -150; lon < 180; lon += 30) { const x = mapUV(0, lon)[0] * W; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  for (const lat of [-30, 0, 30, 60]) { const y = mapUV(lat, 0)[1] * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  if (LAND) {
    g.fillStyle = '#e2cf9c'; g.strokeStyle = '#8a7650'; g.lineWidth = 1.2;
    for (const poly of LAND) { g.beginPath(); poly.forEach(([lon, lat], k) => { const [u, v] = mapUV(lat, lon); k ? g.lineTo(u * W, v * H) : g.moveTo(u * W, v * H); }); g.closePath(); g.fill(); g.stroke(); }
  }
  g.restore();
  g.strokeStyle = '#6a5636'; g.lineWidth = 3; g.strokeRect(1.5, y0, W - 3, y1 - y0);
  g.fillStyle = '#4a3a22'; g.textAlign = 'center'; g.font = 'bold 40px Georgia'; g.fillText('Places', W / 2, y0 - 18);
  g.font = 'italic 24px Georgia';
  const key = [['#c4281e', 'still to go'], ['#1f7a2f', 'been'], ['#2a4fc0', 'being planned']];
  let x = W / 2 - 260;
  for (const [c, t] of key) { g.fillStyle = c; g.beginPath(); g.arc(x, H - 26, 9, 0, 7); g.fill(); g.fillStyle = '#4a3a22'; g.textAlign = 'left'; g.fillText(t, x + 18, H - 18); x += 200; }
  void map;
}
function drawCalendar(g, W, H, d) {
  g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c4362a'; g.fillRect(0, 0, W, 38);
  g.fillStyle = '#fff'; g.font = 'bold 20px Arial'; g.textAlign = 'center';
  g.fillText(d.toLocaleDateString('en-GB', { month: 'long' }).toUpperCase(), W / 2, 27);
  g.fillStyle = '#26221c'; g.font = 'bold 72px Georgia'; g.fillText(String(d.getDate()), W / 2, 112);
  g.font = '15px Georgia'; g.fillStyle = '#6a6052'; g.fillText(d.toLocaleDateString('en-GB', { weekday: 'long' }), W / 2, 140);
}
function drawLedgerLabel(g, W, H, n) {
  g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2a3a5a'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = '#1a2440'; g.textAlign = 'center';
  g.font = 'bold 26px Georgia'; g.fillText('BUILDS', W / 2, 46);
  g.font = 'italic 17px "Segoe Print", cursive'; g.fillText('No. 1 to ' + n, W / 2, 80);
}
function drawPaper(g, W, H, day, wada) {
  g.fillStyle = '#efeadd'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1a1a1a'; g.textAlign = 'center';
  fitText(g, 'The Daily Wada', W / 2, 32, W - 20, 'bold #px "Times New Roman", serif', 28);
  g.fillRect(10, 40, W - 20, 2); g.font = '10px Georgia'; g.fillText('No. ' + day + '  ·  ten colours, ten clues', W / 2, 54); g.fillRect(10, 60, W - 20, 1);
  wada.colours.forEach(([, hex], i) => { g.fillStyle = hex; g.fillRect(14 + (i % 5) * 37, 72 + Math.floor(i / 5) * 40, 30, 30); });
  g.fillStyle = '#3a3a3a';
  for (let k = 0; k < 11; k++) g.fillRect(14, 168 + k * 11, (k % 4 === 3 ? 0.6 : 0.95) * (W - 28), 4);
}
function drawPlaque(g, W, H, date) {
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#c8a050'); gr.addColorStop(0.5, '#e8c878'); gr.addColorStop(1, '#a88030');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#6a4a18'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = '#3a2808'; g.textAlign = 'center';
  g.font = '13px Georgia'; g.fillText('THIS ROOM AS IT WAS ON', W / 2, 46);
  const d = new Date(date + 'T12:00:00');
  fitText(g, d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 84, W - 30, 'bold #px Georgia', 26);
}
function drawCounter(g, W, H, n) {
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, W, H);
  const s = String(n).padStart(6, '0');
  for (let k = 0; k < 6; k++) {
    const x = 8 + k * 40;
    const gr = g.createLinearGradient(0, 4, 0, H - 4); gr.addColorStop(0, '#888'); gr.addColorStop(0.5, '#f4f0e4'); gr.addColorStop(1, '#888');
    g.fillStyle = gr; g.fillRect(x, 6, 34, H - 12);
    g.fillStyle = '#1a1612'; g.font = 'bold 34px "Courier New", monospace'; g.textAlign = 'center'; g.fillText(s[k], x + 17, H - 16);
  }
}
function drawPage(g, W, H, side) {
  g.fillStyle = '#f6f0e0'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(80,110,160,.35)'; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(10, 30 + k * 15); g.lineTo(W - 10, 30 + k * 15); g.stroke(); }
  g.strokeStyle = 'rgba(30,30,60,.7)'; g.lineWidth = 1.2;
  const lines = side < 0 ? 9 : 4;
  for (let k = 0; k < lines; k++) { g.beginPath(); let x = 14; g.moveTo(x, 27 + k * 15); while (x < W - 30 - (k % 3) * 20) { x += 4; g.lineTo(x, 27 + k * 15 - Math.abs(Math.sin(x * 0.7 + k)) * 5); } g.stroke(); }
  if (side < 0) { g.fillStyle = '#3a2a18'; g.font = 'italic 14px Georgia'; g.textAlign = 'center'; g.fillText('Guestbook', W / 2, 16); }
}
function drawFrameNote(g, W, H) {
  g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a3428'; g.font = '13px "Segoe Print", cursive'; g.textAlign = 'left';
  wrap(g, 'Kept for a Rukiye Garip water painting, one day', 10, 26, W - 18, 18);
}
