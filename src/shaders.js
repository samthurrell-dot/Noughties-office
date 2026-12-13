// src/shaders.js
// GLSL for the room. The light itself is baked on the CPU (src/bakeworker.js) into four layers
// (lamps, sky, sun, monitor); here the BAKE_VS / GBUF_FS pair only writes each atlas texel's
// position and normal for it. The LIVE pass draws the room with the four layers mixed for the
// hour, the weather and the light switch, plus what has to move: the screens, the view outside,
// sway, dust, glass, bloom.

export const RANGE = 6.0;   // baked light is stored as sqrt(value / RANGE) in 8 bits

const COMMON = /* glsl */ `
const float PI = 3.14159265;
uint hashU(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
// the dusk outside: sky, hills, lake (the same in the bake and on screen)
vec3 duskSky(vec3 d) {
  float y = d.y;
  vec3 zen = vec3(0.10, 0.13, 0.30), mid = vec3(0.42, 0.30, 0.46), hor = vec3(1.15, 0.52, 0.26);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.16, y));
  c = mix(c, zen, smoothstep(0.12, 0.6, y));
  // the glow where the sun went down, to the right
  vec3 sunDir = normalize(vec3(0.42, 0.0, -1.0));
  float g = pow(max(dot(normalize(d.xz), normalize(sunDir.xz)), 0.0), 18.0);
  c += vec3(1.3, 0.55, 0.2) * g * exp(-max(y, 0.0) * 9.0);
  return c;
}
`;

// ---------------------------------------------------------------- the bake
export const BAKE_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 3) in vec2 aLm;
out vec3 vPos; out vec3 vNrm;
void main() {
  vPos = aPos; vNrm = aNrm;
  gl_Position = vec4(aLm * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}`;

// position and normal of every atlas texel (for the denoise)
export const GBUF_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oNrm;
void main() { oPos = vec4(vPos, 1.0); oNrm = vec4(normalize(vNrm), 1.0); }`;

// ---------------------------------------------------------------- the live room
export const ROOM_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec2 aLm;
layout(location = 4) in vec3 aCol;
layout(location = 5) in float aMat;
layout(location = 6) in float aWave;
uniform mat4 uVP;
uniform float uTime, uVStrip;
uniform sampler2D uLamps, uSkyL, uSunL, uMonTex, uLavaL;
uniform vec3 uLampC, uSkyC, uSunC, uMonL, uLavaC;
out vec3 vPos; out vec3 vNrm; out vec2 vUv; out vec2 vLm; out vec3 vCol; flat out int vMat;
out vec3 vVE; out float vVL; out float vAO;
vec3 dec(vec4 t) { return t.rgb * t.rgb * ${RANGE.toFixed(1)}; }
void main() {
  // vertex-lit parts own one atlas texel per vertex: read it here, not per pixel
  vVL = aLm.y > uVStrip ? 1.0 : 0.0;
  if (vVL > 0.5) {
    vVE = dec(textureLod(uLamps, aLm, 0.0)) * uLampC + dec(textureLod(uSkyL, aLm, 0.0)) * uSkyC
        + dec(textureLod(uSunL, aLm, 0.0)) * uSunC + dec(textureLod(uMonTex, aLm, 0.0)) * uMonL
        + dec(textureLod(uLavaL, aLm, 0.0)) * uLavaC;
  } else vVE = vec3(0);
  vAO = aWave < 0.0 ? -aWave : 0.0;   // props: how close to where they stand
  vec3 p = aPos;
  if (aWave > 0.0) {
    // leaves breathe in the warm air off the radiator: slow, out of step with each other
    float ph = dot(aPos, vec3(3.1, 1.7, 2.3));
    p += aWave * vec3(sin(uTime * 0.9 + ph) * 0.012 + sin(uTime * 2.3 + ph * 2.0) * 0.004, sin(uTime * 1.3 + ph) * 0.006, cos(uTime * 0.8 + ph * 1.3) * 0.01);
  }
  vPos = p; vNrm = aNrm; vUv = aUv; vLm = aLm; vCol = aCol; vMat = int(aMat + 0.5);
  gl_Position = uVP * vec4(p, 1.0);
}`;

export const ROOM_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec2 vUv; in vec2 vLm; in vec3 vCol; flat in int vMat;
in vec3 vVE; in float vVL; in float vAO;
uniform sampler2D uLamps, uSkyL, uSunL, uMonTex, uPrint, uLavaL, uDecal;
uniform float uExposure, uTime, uLamp;
uniform vec3 uLampC, uSkyC, uSunC, uMonL, uLavaC, uEye, uBulbPos, uMonC;
out vec4 o;
${COMMON}
vec3 decode(vec4 t) { return t.rgb * t.rgb * ${RANGE.toFixed(1)}; }
void main() {
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uEye - vPos);
  if (dot(n, V) < 0.0 && vMat == 10) n = -n;
  vec3 alb = vCol;
  float gloss = 0.0, specK = 0.0;
  vec3 emit = vec3(0);
  vec2 w = vPos.xz;
  if (vMat == 2) {
    // oak floor: planks 14 cm wide running into the room, staggered ends, grain, a waxed sheen
    float px = vPos.x / 0.14, row = floor(px);
    float zz = vPos.z + hash12(vec2(row, 3.0)) * 3.0, seg = floor(zz / 1.2);
    float id = hash12(vec2(row, seg));
    alb *= 0.78 + 0.4 * id;
    alb *= 0.86 + 0.22 * fbm(vec2(px * 3.0, zz * 0.6) + id * 10.0);
    alb *= 0.92 + 0.1 * sin(vPos.z * 40.0 + fbm(vec2(px, zz * 2.0)) * 9.0);
    float seam = min(fract(px), 1.0 - fract(px)) * 0.14, end = abs(fract(zz / 1.2) - 0.5) * 1.2;
    alb *= mix(0.45, 1.0, smoothstep(0.0, 0.0025, seam)) * mix(0.5, 1.0, smoothstep(0.59, 0.597, 0.6 - end + 0.6));
    gloss = 0.35; specK = 0.06;
  } else if (vMat == 0 || vMat == 1 || vMat == 3) {
    alb *= 0.95 + 0.08 * fbm(w * 9.0 + vPos.y * 7.0);
  } else if (vMat == 4 || vMat == 12) {
    // walnut and oak: grain along x
    float g = fbm(vec2(vPos.x * 3.0, (vPos.y + vPos.z) * 60.0));
    alb *= 0.8 + 0.35 * g;
    alb *= 0.94 + 0.08 * sin((vPos.z + vPos.y) * 220.0 + g * 12.0);
    gloss = 0.5; specK = vMat == 4 ? 0.05 : 0.03;
  } else if (vMat == 6) {
    alb *= 0.85 + 0.25 * vnoise(vUv * 300.0);
  } else if (vMat == 7) {
    // a flat-woven rug: a border and a lozenge pattern
    vec2 q = (vPos.xz - vec2(-0.2, -0.97)) / vec2(1.15, 0.85);
    float border = step(0.88, max(abs(q.x), abs(q.y)));
    float loz = step(0.5, fract((abs(q.x * 3.0) + abs(q.y * 4.0)) * 1.5));
    alb *= mix(mix(vec3(1.0), vec3(0.62, 0.32, 0.22), loz * 0.55), vec3(0.28, 0.24, 0.26), border);
    alb *= 0.85 + 0.25 * vnoise(vPos.xz * 400.0);
  } else if (vMat == 9) {
    // linen shade: light comes through it
    alb *= 0.9 + 0.1 * vnoise(vUv * vec2(400.0, 80.0));
    float inside = step(0.0, dot(normalize(vPos.xz - uBulbPos.xz), -V.xz));
    emit = vec3(1.0, 0.68, 0.38) * uLamp * mix(1.4, 2.6, inside);
  } else if (vMat == 10) {
    // leaves: cut the shape out of the quad, a darker midrib
    vec2 q = vUv - vec2(0.5, 0.0);
    float half_w = 0.5 * sin(clamp(vUv.y, 0.0, 1.0) * PI) * (1.0 - 0.25 * vUv.y);
    if (vUv.x != 0.5 && abs(q.x) > half_w) discard;
    alb *= 0.85 + 0.3 * vnoise(vUv * 9.0 + vCol.rg * 9.0);
    alb *= mix(0.7, 1.0, smoothstep(0.0, 0.04, abs(q.x)));
    gloss = 0.4; specK = 0.04;
  } else if (vMat == 15) { gloss = 0.85; specK = 0.25; alb *= 0.9 + 0.2 * vnoise(vUv * 30.0); }
  else if (vMat == 17) {
    // celadon with gold seams
    float s = abs(fbm(vec2(atan(vPos.z - (-2.07), vPos.x - (-1.58)) * 2.0, vPos.y * 30.0)) - 0.5);
    float gold = 1.0 - smoothstep(0.015, 0.03, s);
    alb = mix(alb, vec3(0.9, 0.62, 0.2), gold);
    gloss = 0.8; specK = mix(0.1, 0.6, gold);
  } else if (vMat == 18 || vMat == 5) { gloss = vMat == 18 ? 0.75 : 0.45; specK = vMat == 18 ? 0.35 : 0.08; }
  else if (vMat == 19) { emit = vec3(0.04, 0.05, 0.03) * (0.5 + 0.5 * step(0.5, fract(vUv.x * 5.0))); }
  else if (vMat == 23) {
    alb = texture(uPrint, vec2(vUv.x, 1.0 - vUv.y)).rgb;
    alb = pow(alb, vec3(2.2)) * 0.9;
    gloss = 0.6; specK = 0.03;
  } else if (vMat == 25) { gloss = 0.6; specK = 0.2; }
  else if (vMat == 8 || vMat == 24) { gloss = 0.3; specK = 0.03; }
  else if (vMat == 27) {
    // cork: fine crumbs of light and dark
    vec2 q = vPos.xy * 260.0 + vPos.zz * 260.0;
    alb *= 0.72 + 0.45 * hash12(floor(q)) * (0.7 + 0.3 * vnoise(q * 0.08));
  } else if (vMat == 28) { gloss = 0.8; specK = 0.45; alb *= 0.9 + 0.15 * vnoise(vUv * 40.0); }
  else if (vMat == 29) {
    // a cotton dust sheet: a soft weave and a few creases
    alb *= 0.93 + 0.07 * vnoise(vPos.xz * 140.0 + vPos.y * 90.0);
    alb *= 0.9 + 0.1 * smoothstep(0.2, 0.8, fbm(vec2(atan(vPos.z - 2.18, vPos.x + 1.32) * 6.0, vPos.y * 4.0)));
  } else if (vMat == 30) { gloss = 0.45; specK = 0.04; alb *= 0.97 + 0.05 * vnoise(vUv * 60.0); }
  else if (vMat == 31) {
    // the arcade's lit sign: a sunburst behind a band, lit from inside
    vec2 q = vUv - 0.5;
    float rays = 0.5 + 0.5 * sin(atan(q.y, q.x * 3.0) * 14.0);
    vec3 c1 = vec3(1.0, 0.45, 0.12), c2 = vec3(1.0, 0.82, 0.3);
    vec3 sign = mix(c1, c2, rays * 0.6 + 0.2);
    sign = mix(sign, vec3(0.15, 0.08, 0.25), step(0.3, abs(q.y)) * 0.6);
    emit = sign * (0.55 + 0.45 * uLamp) * 1.6;
    alb *= 0.2;
  }

  // props from the snapshot: they borrow the light of the spot they stand on, so shade them by
  // which way they face (tops catch more) and darken them near their foot
  float propK = 1.0;
  if (vMat >= 32) {
    propK = mix(0.62, 1.05, n.y * 0.5 + 0.5) * (1.0 - 0.45 * vAO);
    if (vMat == 32) { gloss = 0.92; specK = 0.55; alb *= 0.85; }
    else if (vMat == 33) {
      if (vUv.x >= 0.0) alb = pow(texture(uDecal, vUv).rgb, vec3(2.2)) * vCol;
      gloss = 0.3; specK = 0.025;
    } else if (vMat == 35) { alb *= 0.75 + 0.4 * vnoise(vPos.xz * 300.0 + vPos.y * 200.0); }
  }
  vec3 E = vVL > 0.5 ? vVE : decode(texture(uLamps, vLm)) * uLampC + decode(texture(uSkyL, vLm)) * uSkyC
                            + decode(texture(uSunL, vLm)) * uSunC + decode(texture(uMonTex, vLm)) * uMonL
                            + decode(texture(uLavaL, vLm)) * uLavaC;
  E *= propK;
  vec3 col = alb * E;
  // glass lets a little light through and glows at its edges
  if (vMat == 32) col += vCol * E * 0.35 * pow(1.0 - abs(dot(n, V)), 2.0);
  // glossy highlights from the lamp and the monitor, scaled by how much light reaches here
  if (specK > 0.0) {
    float shininess = mix(8.0, 180.0, gloss);
    vec3 Lb = normalize(uBulbPos - vPos), Hb = normalize(Lb + V);
    vec3 Lm = normalize(uMonC - vPos), Hm = normalize(Lm + V);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    float lum = dot(E, vec3(0.3, 0.5, 0.2));
    vec3 s = vec3(1.0, 0.7, 0.42) * uLamp * pow(max(dot(n, Hb), 0.0), shininess) * 2.0
           + uMonL * pow(max(dot(n, Hm), 0.0), shininess) * 1.6;
    col += s * specK * (0.4 + fres * 4.0) * clamp(lum * 3.0, 0.15, 1.5);
  }
  col += emit;
  o = vec4(col * uExposure, 1.0);
}`;

// the monitor's and the laptop's pictures: a canvas texture behind glass; turning on like a tube
export const SCREEN_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec2 aUv;
uniform mat4 uVP;
out vec2 vUv; out vec3 vPos; out vec3 vNrm;
void main() { vUv = aUv; vPos = aPos; vNrm = aNrm; gl_Position = uVP * vec4(aPos, 1.0); }`;

export const SCREEN_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vPos; in vec3 vNrm;
uniform sampler2D uTex;
uniform float uOn, uOpen, uExposure, uTime, uBright;
uniform vec3 uEye;
out vec4 o;
${COMMON}
void main() {
  vec3 n = normalize(vNrm), V = normalize(uEye - vPos);
  // turning on: a bright line that opens out from the middle, then the picture settles
  float yy = abs(vUv.y - 0.5) * 2.0;
  float open = smoothstep(yy - 0.02, yy + 0.02, uOpen);
  vec3 pic = pow(texture(uTex, vec2(vUv.x, 1.0 - vUv.y)).rgb, vec3(2.2));
  float line = (1.0 - smoothstep(0.0, 0.03, abs(vUv.y - 0.5))) * (1.0 - smoothstep(0.0, 1.0, uOpen)) * step(0.001, uOn);
  vec3 c = pic * uOn * open * uBright + vec3(0.9, 0.95, 1.0) * line * 3.0;
  c *= 1.0 - 0.06 * step(0.5, fract(vUv.y * 360.0)) * uOn;
  // dark glass: a faint reflection of the room (the lamp's warm glow from the left)
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 refl = vec3(0.02, 0.018, 0.016) + vec3(0.25, 0.15, 0.07) * pow(max(dot(R, normalize(vec3(-0.85, 0.15, 0.5))), 0.0), 6.0);
  c += refl * (0.3 + fres * 2.0);
  o = vec4(c * uExposure, 1.0);
}`;

// the view out of the window: dusk over a lake with hills, drawn on a far plane
export const OUTSIDE_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uVP;
out vec3 vPos;
void main() { vPos = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;

export const OUTSIDE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos;
uniform vec3 uEye;
uniform float uTime, uExposure, uSky;
out vec4 o;
${COMMON}
float hills(float x, float s, float h) { return h * (0.55 * fbm(vec2(x * s, 1.7 * s)) + 0.45 * sin(x * s * 1.3 + s)); }
void main() {
  vec3 d = normalize(vPos - uEye);
  // where the ray would be at the far shore: elevation angle and a horizontal coordinate
  float ax = atan(d.x, -d.z), el = d.y / length(d.xz);
  vec3 c = duskSky(vec3(d.x, max(el, 0.0), d.z));
  // a few thin clouds catching the last light, drifting
  float cl = fbm(vec2(ax * 4.0 + uTime * 0.004, el * 14.0)) * smoothstep(0.05, 0.25, el) * (1.0 - smoothstep(0.3, 0.6, el));
  c = mix(c, vec3(1.1, 0.55, 0.45) * 0.9, smoothstep(0.55, 0.8, cl) * 0.6);
  // stars coming out high up
  vec2 sg = floor(vec2(ax, el) * 300.0);
  float st = step(0.9975, hash12(sg)) * smoothstep(0.25, 0.5, el) * (0.6 + 0.4 * sin(uTime * 2.0 + hash12(sg + 3.0) * 30.0));
  c += vec3(st) * 0.8;
  // far hills, then nearer ones, darker and bluer with distance
  float h1 = 0.035 + hills(ax, 3.0, 0.025), h2 = 0.012 + hills(ax + 4.0, 6.5, 0.03);
  float water = -0.004;
  if (el < h1) c = mix(vec3(0.19, 0.16, 0.26), duskSky(vec3(d.x, 0.04, d.z)), 0.35);
  if (el < h2) c = vec3(0.075, 0.07, 0.11);
  // lights in a few houses on the far shore
  if (el < h2 && el > water) {
    vec2 g = vec2(ax * 160.0, 0.0);
    float id = hash12(vec2(floor(g.x), 1.0));
    float hy = water + 0.004 + id * 0.008;
    float dot_ = step(0.93, id) * (1.0 - smoothstep(0.0, 0.0015, length(vec2(fract(g.x) - 0.5, (el - hy) * 160.0) * vec2(0.006, 0.006 * 160.0 / 160.0))));
    c += vec3(1.6, 0.85, 0.4) * dot_ * (0.85 + 0.15 * sin(uTime * 3.0 + id * 50.0));
  }
  // the lake: the sky mirrored, broken by slow ripples
  if (el < water) {
    float depth = water - el;
    vec2 rp = vec2(ax * 40.0, 1.0 / max(depth, 0.002) * 0.4);
    float rip = fbm(rp + vec2(uTime * 0.05, uTime * 0.12)) - 0.5;
    float mel = -el + water * 2.0 + rip * depth * 0.6;
    vec3 refl = duskSky(vec3(d.x, mel, d.z));
    if (mel < h1) refl = vec3(0.12, 0.1, 0.17);
    if (mel < h2) refl = vec3(0.05, 0.05, 0.08);
    c = refl * 0.7 + vec3(0.01, 0.015, 0.03);
    c += vec3(1.2, 0.5, 0.2) * 0.3 * smoothstep(0.6, 1.0, rip + 0.5) * exp(-depth * 30.0) * pow(max(dot(normalize(d.xz), normalize(vec2(0.42, -1.0))), 0.0), 8.0);
  }
  o = vec4(c * uSky * uExposure, 1.0);
}`;

// glass in the window: a little tint and reflection, drawn blended over the view
export const GLASS_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos;
uniform vec3 uEye;
uniform float uExposure, uLamp;
out vec4 o;
void main() {
  vec3 V = normalize(uEye - vPos), n = vec3(0, 0, 1);
  float fres = 0.04 + 0.96 * pow(1.0 - abs(V.z), 5.0);
  // the room's warm lamp, seen in the glass
  vec3 R = reflect(-V, n);
  float lamp = pow(max(dot(normalize(R), normalize(vec3(-0.93, 0.0, 0.37))), 0.0), 600.0);
  vec3 c = vec3(0.05, 0.045, 0.04) + vec3(1.0, 0.7, 0.4) * lamp * uLamp * 3.0;
  o = vec4(c * uExposure, 0.1 + fres * 0.5);
}`;

// dust in the air: points that drift, bright where the light is
export const DUST_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aSeed;
uniform mat4 uVP;
uniform float uTime, uPx, uMon;
uniform vec3 uBulbPos, uMonC;
out vec3 vCol;
void main() {
  vec3 p = vec3(-2.3, 0.1, -2.1) + aSeed.xyz * vec3(4.6, 2.5, 4.6);
  p += vec3(sin(uTime * 0.07 + aSeed.w * 40.0) * 0.12, mod(uTime * 0.012 * (0.5 + aSeed.w), 1.0) * 0.3 - 0.15, cos(uTime * 0.05 + aSeed.w * 30.0) * 0.1);
  // light here: the lamp's pools above and below the shade, the window, the monitor's beam
  float dl = length(p - uBulbPos), up = abs(p.y - uBulbPos.y);
  float lamp = 0.9 / (1.0 + dl * dl * 6.0) * smoothstep(0.08, 0.3, up);
  float win = smoothstep(0.8, 1.8, p.x) * smoothstep(-0.6, -2.1, p.z) * 0.3;
  vec3 dm = p - uMonC;
  float mon = uMon * 0.5 * smoothstep(0.0, -0.3, -dm.z) / (1.0 + dot(dm, dm) * 8.0);
  vCol = vec3(1.0, 0.7, 0.45) * lamp + vec3(0.55, 0.45, 0.6) * win + vec3(0.6, 0.7, 1.0) * mon;
  vec4 cp = uVP * vec4(p, 1.0);
  gl_Position = cp;
  gl_PointSize = clamp(uPx * (0.9 + aSeed.w) / cp.w, 1.0, 5.0);
}`;
export const DUST_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vCol;
uniform float uExposure;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = exp(-dot(q, q) * 14.0);
  o = vec4(vCol * a * 0.35 * uExposure, 0.0);
}`;

// ---------------------------------------------------------------- the finish
export const QUAD_VS = /* glsl */ `#version 300 es
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export const BRIGHT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec3 c = vec3(0);
  for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) c += texture(uSrc, vUV + vec2(x, y) * uTexel).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(0.75, 2.0, l), 1.0);
}`;
export const DOWN_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUV).rgb * 0.25;
  c += (texture(uSrc, vUV + uTexel * vec2(-1, -1)).rgb + texture(uSrc, vUV + uTexel * vec2(1, -1)).rgb + texture(uSrc, vUV + uTexel * vec2(-1, 1)).rgb + texture(uSrc, vUV + uTexel * vec2(1, 1)).rgb) * 0.1875;
  o = vec4(c, 1.0);
}`;
export const FINAL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc, uB1, uB2, uB3;
uniform float uTime, uFade;
uniform vec2 uRes;
out vec4 o;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
void main() {
  vec2 c = vUV - 0.5;
  vec2 off = c * dot(c, c) * 0.004;
  vec3 col = vec3(texture(uSrc, vUV + off).r, texture(uSrc, vUV).g, texture(uSrc, vUV - off).b);
  col += texture(uB1, vUV).rgb * 0.22 + texture(uB2, vUV).rgb * 0.28 + texture(uB3, vUV).rgb * 0.38;
  col *= 1.0 - dot(c, c) * 0.7;
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.022;
  o = vec4(col * uFade, 1.0);
}`;
