// src/lava.js
// The lava lamp. Its light on the room is baked (the 'lava' layer, baked white) and tinted here to
// the colour picked; the glass is drawn live: a tapered bottle, and inside it wax blobs found by
// sphere tracing a smooth union of stretched spheres. The blobs do not simulate heat: each follows
// a long, slow loop (rest in the pool, warm, rise stretched, rest at the top, cool, sink), out of
// step with the others, so they meet, merge and part like the real thing. Switched on, the wax
// starts as a cold lump and takes about half a minute to warm up and start moving.
import { createProgram, setUniforms } from '../engine/glkit.js';
import { LAVA, LAVA_PROFILE } from './room.js';
import { RANGE } from './shaders.js';

export const LAVA_COLOURS = [
  { name: 'Classic', wax: '#ff5a1c', liquid: '#ffc85a', light: '#ff8a3a' },
  { name: 'Red', wax: '#e8162a', liquid: '#ffe2c0', light: '#ff3a3a' },
  { name: 'Blue', wax: '#2a7bff', liquid: '#bfe6ff', light: '#4a8cff' },
  { name: 'Green', wax: '#5ad21e', liquid: '#f2f07a', light: '#9ade3a' },
  { name: 'Purple', wax: '#b53cff', liquid: '#6ab0ff', light: '#9a5cff' },
  { name: 'Pink', wax: '#ff4fa8', liquid: '#c08cff', light: '#ff5ab4' },
  { name: 'White', wax: '#fff6e6', liquid: '#4a7cff', light: '#8ab0ff' },
];
const hexRGB = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
// a light colour from a wax and a liquid: mostly the liquid (it fills the glass), some wax
export function mixLight(wax, liquid) { const a = hexRGB(wax), b = hexRGB(liquid); return '#' + a.map((x, i) => Math.round(255 * Math.pow(Math.min(1, x * 0.45 + b[i] * 0.55), 1 / 2.2)).toString(16).padStart(2, '0')).join(''); }

const VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm;
void main() { vPos = aPos; vNrm = aNrm; gl_Position = uVP * vec4(aPos, 1.0); }`;

const FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm;
uniform vec3 uEye, uBase, uWax, uLiquid, uRoom;
uniform float uTime, uHeat, uOn, uExposure, uH;
uniform vec4 uBlob[8];
uniform float uStretch[8];
out vec4 o;
float rAt(float y) {
  // the bottle's inside radius at height y (the profile in room.js, less the glass)
  ${(() => {
    const P = LAVA_PROFILE; let s = 'float r = ' + P[0][0].toFixed(3) + ';\n';
    for (let k = 1; k < P.length; k++) s += `  r = mix(r, ${P[k][0].toFixed(3)}, smoothstep(${P[k - 1][1].toFixed(3)}, ${P[k][1].toFixed(3)}, y) * step(${P[k - 1][1].toFixed(3)}, y));\n`;
    return s + '  return r - 0.004;';
  })()}
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float wax(vec3 p) {
  // the pool at the bottom: a squashed lump, fuller when cold
  vec3 q = p - vec3(0.0, 0.0, 0.0);
  float d = length(q * vec3(1.0, mix(1.6, 2.6, uHeat), 1.0)) - mix(0.05, 0.044, uHeat);
  for (int i = 0; i < 8; i++) {
    vec4 b = uBlob[i];
    if (b.w <= 0.0) continue;
    vec3 e = (p - b.xyz) * vec3(1.0, 1.0 / uStretch[i], 1.0);
    d = smin(d, (length(e) - b.w) * min(1.0, uStretch[i]), 0.035);
  }
  // a thin cap of wax gathers under the top
  d = smin(d, length((p - vec3(0.0, uH - 0.004, 0.0)) * vec3(1.0, 3.0, 1.0)) - 0.016 * uHeat, 0.02);
  return d;
}
vec3 waxN(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(wax(p + e.xyy) - wax(p - e.xyy), wax(p + e.yxy) - wax(p - e.yxy), wax(p + e.yyx) - wax(p - e.yyx)));
}
void main() {
  vec3 V = normalize(vPos - uEye), n = normalize(vNrm);
  vec3 ro = vPos - uBase;
  // the bulb under the glass lights the liquid most at the bottom, and the wax from below
  float glowAt = 0.0;
  vec3 col = vec3(0.0); float T = 1.0; float hit = 0.0;
  float t = 0.0;
  bool inside = false;
  for (int s = 0; s < 64; s++) {
    vec3 p = ro + V * t;
    bool out_ = p.y < -0.002 || p.y > uH + 0.002 || length(p.xz) > rAt(p.y) + 0.001;
    // the ray starts on the outside of the glass: step through the wall first
    if (out_) { if (inside) break; t += 0.0015; continue; }
    inside = true;
    float d = wax(p);
    float lift = exp(-p.y * 9.0);
    if (d < 0.0008) {
      vec3 nn = waxN(p);
      float rim = pow(1.0 - abs(dot(nn, V)), 2.0);
      float under = max(0.0, -nn.y) * 0.8 + 0.35;
      // wax glows through: brightest low down near the bulb, and at thin edges
      vec3 c = uWax * (0.35 + (2.6 * lift + 0.9) * under * uOn) + mix(uWax, vec3(1.0, 0.9, 0.7), 0.35) * rim * 1.6 * uOn;
      col += T * c * mix(0.35, 1.0, uOn);
      hit = 1.0; T = 0.0;
      break;
    }
    float step_ = clamp(d * 0.9, 0.0025, 0.012);
    // the lit liquid along the way
    col += T * uLiquid * (0.06 + 1.1 * lift) * uOn * step_ * 9.0;
    T *= exp(-step_ * 4.0);
    t += step_;
  }
  vec3 back = uLiquid * (0.05 + 0.3 * uOn) * (0.5 + exp(-max(ro.y, 0.0) * 8.0));
  col += T * back;
  // the glass: a cool edge, a soft streak of the room's light, a little reflection
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, -V), 0.0), 5.0);
  vec3 R = reflect(V, n);
  float streak = pow(max(dot(R, normalize(vec3(-0.9, 0.25, -0.2))), 0.0), 40.0);
  col = col * (1.0 - fres * 0.6) + (uRoom * 0.25 + vec3(1.0, 0.85, 0.7) * streak * 1.5) * fres;
  o = vec4(col * uExposure, 1.0);
}`;

export function createLava(gl) {
  const prog = createProgram(gl, VS, FS, 'lava');
  // the bottle: the profile turned, its foot on top of the chrome base
  const base = [LAVA.c[0], LAVA.c[1] + LAVA.base, LAVA.c[2]], H = LAVA_PROFILE[LAVA_PROFILE.length - 1][1];
  const seg = 40, P = LAVA_PROFILE, pos = [], idx = [];
  for (let j = 0; j < P.length; j++) for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, [r, y] = P[j];
    const j0 = Math.max(0, j - 1), j1 = Math.min(P.length - 1, j + 1);
    const dr = P[j1][0] - P[j0][0], dy = P[j1][1] - P[j0][1], l = Math.hypot(dr, dy);
    pos.push(base[0] + Math.cos(a) * r, base[1] + y, base[2] + Math.sin(a) * r, Math.cos(a) * dy / l, -dr / l, Math.sin(a) * dy / l);
  }
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + seg + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);

  const saved = (() => { try { return JSON.parse(localStorage.getItem('room.lava') || 'null'); } catch (e) { return null; } })();
  const st = { wax: saved?.wax || LAVA_COLOURS[0].wax, liquid: saved?.liquid || LAVA_COLOURS[0].liquid, on: saved?.on ?? true, heat: 1, level: 1 };
  const save = () => { try { localStorage.setItem('room.lava', JSON.stringify({ wax: st.wax, liquid: st.liquid, on: st.on })); } catch (e) { /* private mode */ } };
  // eight blobs, each on its own slow loop
  const loops = Array.from({ length: 8 }, (_, i) => ({ P: 38 + i * 7.3 + (i % 3) * 5, ph: (i * 0.377) % 1, r: 0.012 + ((i * 7) % 5) * 0.0028, sx: Math.sin(i * 2.4), sz: Math.cos(i * 2.4) }));
  const blob = new Float32Array(32), stretch = new Float32Array(8);
  let warm = 0;   // seconds of heat since switched on
  function step(t, dt) {
    warm = st.on ? Math.min(60, warm + dt) : Math.max(0, warm - dt * 0.5);
    st.heat = Math.min(1, warm / 35);
    const ease = (x) => x * x * (3 - 2 * x);
    loops.forEach((L, i) => {
      // rest 0..0.18, rise 0.18..0.5, rest at the top 0.5..0.6, sink 0.6..1
      const s = ((t / L.P + L.ph) % 1 + 1) % 1;
      let y, v;
      const top = H - 0.03 - L.r, bot = 0.02;
      if (s < 0.18) { y = bot; v = 0; } else if (s < 0.5) { const u = (s - 0.18) / 0.32; y = bot + (top - bot) * ease(u); v = 6 * u * (1 - u); }
      else if (s < 0.6) { y = top; v = 0; } else { const u = (s - 0.6) / 0.4; y = top - (top - bot) * ease(u); v = 6 * u * (1 - u) * 0.7; }
      const h = st.heat;
      y = bot + (y - bot) * h;
      // drift sideways a little, never through the glass
      const wob = 0.012 * h;
      const x = Math.sin(t * 0.21 + i * 1.7) * wob + L.sx * 0.006, z = Math.cos(t * 0.17 + i * 2.3) * wob + L.sz * 0.006;
      blob.set([x, y, z, h > 0.05 ? L.r * (0.9 + 0.1 * Math.sin(t * 0.5 + i)) : 0], i * 4);
      stretch[i] = 1 + 0.55 * v * h;
    });
  }
  // the light on the room: the colour picked, breathing a little as the wax moves
  function light(t) {
    const c = hexRGB(mixLight(st.wax, st.liquid));
    const k = (st.on ? 0.55 + 0.45 * st.heat : 0) * (1 + 0.05 * Math.sin(t * 0.7) + 0.03 * Math.sin(t * 1.9));
    const mx = Math.max(...c, 1e-3);
    return c.map((x) => (x / mx) * k);
  }
  function draw(f) {
    gl.useProgram(prog.program);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    setUniforms(gl, prog, {
      uVP: f.vp, uEye: f.eye, uBase: base, uWax: hexRGB(st.wax), uLiquid: hexRGB(st.liquid), uRoom: f.lampC || [1, 1, 1],
      uTime: f.time, uHeat: st.heat, uOn: st.on ? 1 : 0, uExposure: f.exposure, uH: H,
    });
    gl.uniform4fv(gl.getUniformLocation(prog.program, 'uBlob'), blob);
    gl.uniform1fv(gl.getUniformLocation(prog.program, 'uStretch'), stretch);
    gl.bindVertexArray(vao);
    // the bottle's winding faces inwards or out depending on the profile: draw both sides once
    gl.disable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  }
  return {
    step, draw, light, state: st,
    setColour(wax, liquid) { st.wax = wax; st.liquid = liquid; save(); },
    toggle(on = !st.on) { st.on = on; save(); return on; },
    warmNow() { warm = 60; st.heat = 1; },
  };
}
void RANGE;
