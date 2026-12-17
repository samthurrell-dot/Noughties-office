// src/walk.js
// Walking round the room: a person 1.62 m tall (eye height) with a 25 cm radius who cannot pass
// through the walls or the furniture (BLOCKS from room.js). Drag to look (no pointer lock, so the
// mouse stays free for clicking), WASD or the arrow keys to walk, Shift to hurry. Going to a thing
// glides the camera to a close view of it and back again afterwards.
import { ROOM, BLOCKS } from './room.js';

const EYE = 1.62, RAD = 0.25, SPEED = 1.3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
// yaw 0 looks down -z (towards the desk); positive turns left
export const dirOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const yawPitchOf = (d) => { const l = Math.hypot(...d); return [Math.atan2(-d[0], -d[2]), Math.asin(clamp(d[1] / l, -1, 1))]; };

export function createWalker() {
  const me = { pos: [0.15, 2.05], yaw: 0.1, pitch: -0.12, fov: 62, eye: [0, EYE, 0], at: [0, 0, -1] };
  const keys = new Set();
  let glide = null;      // { from: {eye, at, fov}, to: {eye, at, fov}, t, dur, then }
  let pose = null;       // a fixed pose while looking at a thing (eye, at, fov)
  let target = null;     // a floor point to walk to
  let bob = 0, stepDist = 0, onStep = () => {};
  let idle = 0, attract = true, held = false;
  const letGo = () => { if (held) { held = false; pose = null; } };

  function free(x, z) {
    if (x < ROOM.x0 + RAD || x > ROOM.x1 - RAD || z < ROOM.z0 + RAD || z > ROOM.z1 - RAD) return false;
    for (const [x0, z0, x1, z1] of BLOCKS) {
      const cx = clamp(x, x0, x1), cz = clamp(z, z0, z1);
      if ((x - cx) ** 2 + (z - cz) ** 2 < RAD * RAD) return false;
    }
    return true;
  }
  // move with sliding along whatever is in the way
  function move(dx, dz) {
    const [x, z] = me.pos;
    if (free(x + dx, z + dz)) { me.pos = [x + dx, z + dz]; return true; }
    if (free(x + dx, z)) { me.pos = [x + dx, z]; return true; }
    if (free(x, z + dz)) { me.pos = [x, z + dz]; return true; }
    return false;
  }
  function walkPose() {
    const eye = [me.pos[0], EYE + Math.sin(bob) * 0.012, me.pos[1]], d = dirOf(me.yaw, me.pitch);
    return { eye, at: [eye[0] + d[0], eye[1] + d[1], eye[2] + d[2]], fov: me.fov };
  }
  function current() {
    if (glide) {
      const t = ease(clamp(glide.t / glide.dur, 0, 1)), to = glide.to === 'walk' ? walkPose() : glide.to;
      return { eye: lerp3(glide.from.eye, to.eye, t), at: lerp3(glide.from.at, to.at, t), fov: lerp(glide.from.fov, to.fov, t) };
    }
    return pose || walkPose();
  }

  return {
    get looking() { return (!!pose && !held) || (glide && glide.to !== 'walk'); },
    get moving() { return !!glide; },
    me, free,
    onStep(f) { onStep = f; },
    key(code, down) {
      if (down) keys.add(code); else keys.delete(code);
      if (down) { attract = false; idle = 0; letGo(); }
    },
    look(dx, dy) {
      attract = false; idle = 0; letGo();
      if (pose) return;
      me.yaw += dx * 0.0042; me.pitch = clamp(me.pitch - dy * 0.0036, -1.2, 1.2);
    },
    // glide to look at a thing: eye and at in the room; then() when there
    goTo(view, then) {
      attract = false; target = null;
      const from = current(); held = false; const to = { eye: view.eye, at: view.at, fov: view.fov || 50 };
      glide = { from, to, t: 0, dur: Math.min(1.4, 0.55 + Math.hypot(view.eye[0] - from.eye[0], view.eye[2] - from.eye[2]) * 0.22), then: () => { pose = to; then && then(); } };
      pose = null;
    },
    // step back from a thing: stand where the view was, facing it, and walk on from there
    back() {
      if (!pose && !(glide && glide.to !== 'walk')) return;
      const from = current();
      // stand a step further back than the close view, if there is floor there
      const d = [from.at[0] - from.eye[0], from.at[1] - from.eye[1], from.at[2] - from.eye[2]];
      const [yaw, pitch] = yawPitchOf(d);
      let x = from.eye[0], z = from.eye[2];
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      for (let k = 0; k < 8 && !free(x, z); k++) { x -= fx * 0.12; z -= fz * 0.12; }
      if (free(x, z)) { me.pos = [x, z]; }
      me.yaw = yaw; me.pitch = clamp(pitch * 0.6, -0.5, 0.4);
      pose = null;
      glide = { from, to: 'walk', t: 0, dur: 0.6, then: () => {} };
    },
    // stand exactly here, looking exactly there (a copied link, or a check); the first key or drag lets go
    hold(p) { attract = false; glide = null; target = null; const [yaw, pitch] = yawPitchOf([p.at[0] - p.eye[0], p.at[1] - p.eye[1], p.at[2] - p.eye[2]]); me.yaw = yaw; me.pitch = pitch; if (free(p.eye[0], p.eye[2])) me.pos = [p.eye[0], p.eye[2]]; pose = p; held = true; },
    walkTo(x, z) { attract = false; letGo(); if (pose) return; target = [x, z]; },
    face(x, y, z) { const [yaw, pitch] = yawPitchOf([x - me.pos[0], y - EYE, z - me.pos[1]]); me.yaw = yaw; me.pitch = pitch; },
    update(dt) {
      if (glide) {
        glide.t += dt;
        if (glide.t >= glide.dur) { const g = glide; glide = null; g.then(); }
      }
      idle += dt;
      if (attract) { me.yaw = 0.1 + Math.sin(idle * 0.18) * 0.35; me.pitch = -0.12 + Math.sin(idle * 0.11) * 0.05; }
      if (pose || glide) return current();
      // keys
      let f = 0, s = 0, turn = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
      if (keys.has('KeyA')) s -= 1;
      if (keys.has('KeyD')) s += 1;
      if (keys.has('ArrowLeft')) turn += 1;
      if (keys.has('ArrowRight')) turn -= 1;
      me.yaw += turn * dt * 1.6;
      const sp = SPEED * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.8 : 1);
      let dx = 0, dz = 0;
      if (f || s) {
        target = null;
        const l = Math.hypot(f, s), fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
        dx = ((fx * f + -fz * s) / l) * sp * dt; dz = ((fz * f + fx * s) / l) * sp * dt;
      } else if (target) {
        const ex = target[0] - me.pos[0], ez = target[1] - me.pos[1], l = Math.hypot(ex, ez);
        if (l < 0.05) target = null;
        else { const v = Math.min(l, sp * dt * Math.min(1, l * 2 + 0.3)); dx = (ex / l) * v; dz = (ez / l) * v; }
      }
      if (dx || dz) {
        const before = me.pos.slice();
        if (!move(dx, dz)) target = null;
        const went = Math.hypot(me.pos[0] - before[0], me.pos[1] - before[1]);
        if (went < 1e-5) target = null;
        bob += went * 9; stepDist += went;
        if (stepDist > 0.62) { stepDist = 0; onStep(); }
      } else bob *= Math.pow(0.02, dt);
      return current();
    },
    current,
  };
}
