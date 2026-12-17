// src/shaders.js
// GLSL for the room. The light that bounces about is baked beforehand (tools/bake, src/light.js)
// and mixed here for the hour, the weather and the light switch. What is worked out live: the sun's
// own patch, with soft-edged shadows; reflections, from a small picture of the room kept fresh all
// round its middle; the screens, the view outside, sway, dust, glass and bloom.

const COMMON = /* glsl */ `
const float PI = 3.14159265;
uint hashU(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float toSunXZ(vec3 d, vec3 sd) { return max(dot(normalize(d.xz + 1e-4), normalize(sd.xz + 1e-4)), 0.0); }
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
uniform float uTime;
uniform highp sampler2D uVTex;      // the light of vertices lit one by one: 512 wide, uVH rows a layer
uniform int uVStart, uVCount, uVH;
uniform vec3 uTint[8];
out vec3 vPos; out vec3 vNrm; out vec2 vUv; out vec2 vLm; out vec3 vCol; flat out int vMat;
out vec3 vVE; out float vVL; out float vAO;
void main() {
  int vi = gl_VertexID - uVStart;
  vVL = 0.0; vVE = vec3(0.0); vAO = 0.0;
  if (vi >= 0 && vi < uVCount && aWave > -5.0) {
    vVL = 1.0;
    for (int l = 0; l < 8; l++) { vec3 t = texelFetch(uVTex, ivec2(vi % 512, vi / 512 + l * uVH), 0).rgb; vVE += t * t * uTint[l]; }
  } else if (aWave < 0.0) vAO = aWave < -5.0 ? -aWave - 10.0 : -aWave;   // a prop that borrows the light of what it stands on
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
uniform sampler2D uL0, uL1, uL2, uL3, uS0, uS1, uS2, uS3, uPrint, uDecal;
uniform highp sampler2DShadow uShadow;
uniform samplerCube uEnv;
uniform vec3 uTint[8];
uniform mat4 uSunM;
uniform vec4 uSunBox;               // the shadow map's width and height in metres, the window's z, is the sun in
uniform vec3 uSunD, uSunI, uEye, uBulbPos, uPendPos, uProbe, uBox0, uBox1;
uniform float uExposure, uTime, uLamp, uRefl;
out vec4 o;
${COMMON}
vec3 sq(vec4 t) { return t.rgb * t.rgb; }
// how much of the sun's disc can be seen from here: 12 looks into the shadow map, spread wider the
// further the sunlight has come since the window (the sun is half a degree across)
float sunSeen(vec3 p, vec3 n) {
  if (uSunBox.w < 0.5) return 0.0;
  vec3 q = p + n * 0.006 + uSunD * 0.004;
  vec3 c = (uSunM * vec4(q, 1.0)).xyz;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0) return 0.0;
  float far = max(0.0, (uSunBox.z - q.z) / min(-0.05, uSunD.z));
  vec2 rad = vec2(0.0047 * far + 0.0012) / uSunBox.xy;
  float a0 = hash12(gl_FragCoord.xy) * 6.283, s = 0.0;
  for (int i = 0; i < 12; i++) { float a = a0 + float(i) * 2.39996, k = sqrt((float(i) + 0.5) / 12.0); s += texture(uShadow, vec3(c.xy + vec2(cos(a), sin(a)) * k * rad, c.z)); }
  return s / 12.0;
}
// the room as seen in a shiny surface: the picture taken from its middle, with the sight line
// carried on to the walls so things line up from wherever you stand
vec3 room(vec3 p, vec3 R, float lod) {
  vec3 iv = 1.0 / (R + vec3(1e-5)), t = max((uBox0 - p) * iv, (uBox1 - p) * iv);
  return textureLod(uEnv, p + R * max(0.0, min(t.x, min(t.y, t.z))) - uProbe, lod).rgb;
}
void main() {
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uEye - vPos);
  if (dot(n, V) < 0.0 && vMat == 10) n = -n;
  vec3 alb = vCol;
  float gloss = 0.0, specK = 0.0;
  vec3 emit = vec3(0);
  float metal = 0.0;
  vec2 w = vPos.xz;
  if (vMat == 2) {
    // oak floor: planks 14 cm wide running into the room, staggered ends, grain, a waxed sheen
    float px = vPos.x / 0.14, row = floor(px);
    float zz = vPos.z + hash12(vec2(row, 3.0)) * 3.0, seg = floor(zz / 1.2);
    float id = hash12(vec2(row, seg));
    alb *= 0.78 + 0.4 * id;
    // grain: long fine streaks along each board, and the broad flame of the cut
    float streak = fbm(vec2(vPos.x * 150.0 + id * 40.0, zz * 2.2)), flame = fbm(vec2(fract(px) * 2.4 + id * 17.0, zz * 0.9 + id * 5.0));
    alb *= (0.78 + 0.34 * streak) * (0.88 + 0.2 * smoothstep(0.35, 0.65, abs(fract(flame * 5.0) - 0.5) * 2.0) * 0.6 + 0.06);
    gloss -= 0.1 * streak;
    float seam = min(fract(px), 1.0 - fract(px)) * 0.14, end = abs(fract(zz / 1.2) - 0.5) * 1.2;
    alb *= mix(0.45, 1.0, smoothstep(0.0, 0.0025, seam)) * mix(0.5, 1.0, smoothstep(0.59, 0.597, 0.6 - end + 0.6));
    gloss += 0.64 + 0.12 * id; specK = 0.06;
    n = normalize(n + vec3(id - 0.5, 0.0, hash12(vec2(seg, row)) - 0.5) * 0.012);   // no two boards lie quite level
  } else if (vMat == 0 || vMat == 1 || vMat == 3) {
    alb *= 0.975 + 0.04 * fbm(w * 9.0 + vPos.y * 7.0);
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
    vec3 bc = distance(vPos, uPendPos) < distance(vPos, uBulbPos) ? uPendPos : uBulbPos;
    inside = step(0.0, dot(vPos.xz - bc.xz, -V.xz));
    // brightest level with the bulb, falling away towards the rims, as a real shade does
    float h = vPos.y - bc.y, near = pow(0.04 / (0.04 + h * h * 1.6), 1.5);
    float slub = 0.93 + 0.07 * vnoise(vec2(atan(vPos.x - bc.x, vPos.z - bc.z) * 60.0, vPos.y * 500.0));
    emit = mix(vec3(1.0, 0.62, 0.31) * 0.95, vec3(1.0, 0.74, 0.46) * 2.3, inside) * near * slub * uLamp;
  } else if (vMat == 10) {
    // leaves: cut the shape out of the quad, a darker midrib
    vec2 q = vUv - vec2(0.5, 0.0);
    float half_w = 0.5 * sin(clamp(vUv.y, 0.0, 1.0) * PI) * (1.0 - 0.25 * vUv.y);
    if (vUv.x != 0.5 && abs(q.x) > half_w) discard;
    alb *= 0.85 + 0.3 * vnoise(vUv * 9.0 + vCol.rg * 9.0);
    alb *= mix(0.7, 1.0, smoothstep(0.0, 0.04, abs(q.x)));
    gloss = 0.4; specK = 0.04;
  } else if (vMat == 15) { metal = 0.6; gloss = 0.85; specK = 0.25; alb *= 0.9 + 0.2 * vnoise(vUv * 30.0); }
  else if (vMat == 17) {
    // celadon with gold seams
    float s = abs(fbm(vec2(atan(vPos.z - (-2.07), vPos.x - (-1.58)) * 2.0, vPos.y * 30.0)) - 0.5);
    float gold = 1.0 - smoothstep(0.015, 0.03, s);
    alb = mix(alb, vec3(0.9, 0.62, 0.2), gold);
    gloss = 0.8; specK = mix(0.1, 0.6, gold);
  } else if (vMat == 18 || vMat == 5) { metal = vMat == 18 ? 0.9 : 0.0; gloss = vMat == 18 ? 0.75 : 0.45; specK = vMat == 18 ? 0.35 : 0.08; }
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
  } else if (vMat == 28) { metal = 0.95; gloss = 0.8; specK = 0.45; alb *= 0.9 + 0.15 * vnoise(vUv * 40.0); }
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
    if (vVL < 0.5) propK = mix(0.62, 1.05, n.y * 0.5 + 0.5) * (1.0 - 0.45 * vAO);
    if (vMat == 32) { gloss = 0.92; specK = 0.55; alb *= 0.85; }
    else if (vMat == 33) {
      if (vUv.x >= 0.0) alb = pow(texture(uDecal, vUv).rgb, vec3(2.2)) * vCol;
      gloss = 0.3; specK = 0.025;
    } else if (vMat == 35) { alb *= 0.75 + 0.4 * vnoise(vPos.xz * 300.0 + vPos.y * 200.0); }
  }
  // the light that lands here: the baked layers, mixed, then the sun itself
  vec3 E = vVE;
  if (vVL < 0.5) {
    E = sq(texture(uL0, vLm)) * uTint[0] + sq(texture(uL1, vLm)) * uTint[1] + sq(texture(uL2, vLm)) * uTint[2] + sq(texture(uL3, vLm)) * uTint[3];
    if (uTint[4].r + uTint[5].r + uTint[6].r + uTint[7].r > 0.0)
      E += sq(texture(uS0, vLm)) * uTint[4] + sq(texture(uS1, vLm)) * uTint[5] + sq(texture(uS2, vLm)) * uTint[6] + sq(texture(uS3, vLm)) * uTint[7];
  }
  E *= propK;
  if (vMat == 22) E *= 0.6;     // the window's own frame sits right in the daylight: keep its shape
  float hot = max(E.r, max(E.g, E.b));   // right by a lamp or the window, ease off before it burns out
  if (hot > 0.9) E *= (0.9 + (hot - 0.9) / (1.0 + (hot - 0.9) * 1.1)) / hot;
  float ns = dot(n, uSunD), leaf = vMat == 10 || vMat == 35 ? 1.0 : 0.0;
  if (leaf > 0.5 && ns < 0.0) ns = -ns * 0.6;       // sun through a leaf
  if (ns > 0.0) E += uSunI * ns * sunSeen(vPos, n);
  vec3 col = alb * E * (1.0 - metal * 0.85);
  // glass lets a little light through and glows at its edges
  if (vMat == 32) col += vCol * E * 0.35 * pow(1.0 - abs(dot(n, V)), 2.0);
  // reflections of the room, blurred by how rough the surface is
  if (specK > 0.0 && uRefl > 0.0) {
    float rough = clamp(1.0 - gloss, 0.05, 1.0), nv = max(dot(n, V), 0.0);
    vec3 F0 = mix(vec3(0.04), vMat == 18 ? vec3(0.56, 0.57, 0.6) : alb * 1.35, metal);
    vec3 Fr = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
    vec3 env = room(vPos, reflect(-V, n), rough * 5.5);
    // a dark corner does not see the bright room: dim the reflection by how little light gets here
    float here = dot(E, vec3(0.3, 0.5, 0.2)), there = dot(textureLod(uEnv, n, 6.0).rgb, vec3(0.3, 0.5, 0.2));
    col += env * Fr * clamp(here / (there * 1.6 + 1e-3), 0.08, 1.0) * uRefl;
  }
  col += emit;
  o = vec4(col * uExposure, 1.0);
}`;

// the sun's view of the room, through the window: only how far away things are
export const SHADOW_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;
layout(location = 5) in float aMat;
uniform mat4 uVP;
out vec2 vUv; flat out int vMat;
void main() { vUv = aUv; vMat = int(aMat + 0.5); gl_Position = uVP * vec4(aPos, 1.0); }`;
export const SHADOW_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; flat in int vMat;
void main() {
  if (vMat == 10 && vUv.x != 0.5 && abs(vUv.x - 0.5) > 0.5 * sin(clamp(vUv.y, 0.0, 1.0) * 3.14159) * (1.0 - 0.25 * vUv.y)) discard;
  // glass stops about a third of the light: a fine pattern of holes, blurred by the soft shadow
  if (vMat == 32 && fract(dot(floor(gl_FragCoord.xy), vec2(0.3333, 0.6667))) > 0.3) discard;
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
uniform samplerCube uEnv;
uniform float uOn, uOpen, uExposure, uTime, uBright, uRefl;
uniform vec3 uEye, uProbe, uBox0, uBox1;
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
  vec3 iv = 1.0 / (R + vec3(1e-5)), tt = max((uBox0 - vPos) * iv, (uBox1 - vPos) * iv);
  vec3 refl = textureLod(uEnv, vPos + R * min(tt.x, min(tt.y, tt.z)) - uProbe, 1.5).rgb * uRefl;
  c += refl * fres * 0.8;
  o = vec4(c * uExposure, 1.0);
}`;

// the view out of the window: the sky, hills, Stockport's viaduct and its trains, water in front
export const OUTSIDE_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uVP;
out vec3 vPos;
void main() { vPos = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;

export const OUTSIDE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos;
uniform vec3 uEye, uSunDir, uSkyTint;
uniform float uTime, uExposure, uSky, uDay, uGolden, uCloud, uRain, uSnow, uSeed, uFeedZ;
// up to three birds at the feeder: (x, y of the perch, how far in 0..1, which way it faces),
// and each one's back, breast and cap colours (w of the cap: the bird's size)
uniform vec4 uB0, uB1, uB2, uB0b, uB1b, uB2b, uB0c, uB1c, uB2c, uB0h, uB1h, uB2h;
out vec4 o;
${COMMON}
float hills(float x, float s, float h) { return h * (0.55 * fbm(vec2(x * s, 1.7 * s)) + 0.45 * sin(x * s * 1.3 + s)); }
// the sky for the hour: night, day, a golden band near the sun when it is low, grey with cloud
vec3 skyAt(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 dayZ = vec3(0.09, 0.2, 0.52), dayH = vec3(0.4, 0.48, 0.62);
  vec3 nightZ = vec3(0.006, 0.01, 0.028), nightH = vec3(0.03, 0.035, 0.065);
  vec3 c = mix(mix(nightH, nightZ, smoothstep(0.0, 0.5, y)), mix(dayH, dayZ, smoothstep(0.0, 0.6, y)), uDay);
  float toSun = max(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)), 0.0);
  vec3 gold = mix(vec3(1.2, 0.5, 0.25), vec3(0.45, 0.32, 0.5), smoothstep(0.0, 0.3, y));
  c = mix(c, gold, uGolden * exp(-y * 4.0) * (0.45 + 0.55 * pow(toSun, 3.0)));
  vec3 grey = vec3(0.42, 0.44, 0.47) * (0.06 + 0.94 * uDay) + vec3(0.25, 0.12, 0.05) * uGolden * 0.5;
  c = mix(c, grey, uCloud * 0.85);
  // the sun itself, and its glow, when it is up and not behind cloud
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  c += (vec3(1.4, 1.1, 0.8) * pow(sd, 24.0) * 0.18 + vec3(1.6, 1.35, 1.0) * smoothstep(0.99975, 0.9999, sd)) * (1.0 - uCloud) * smoothstep(-0.02, 0.02, uSunDir.y);
  return c;
}
// clouds, from three pictures made beforehand with Cloud Lab (tools/clouds). Each keeps what the sun
// lights, what the sky lights and how solid the cloud is apart, so one picture serves every hour.
uniform sampler2D uCl0, uCl1;
uniform vec3 uSunCol;
vec3 withClouds(vec3 sky, vec3 d) {
  if (d.z > -0.05) return sky;
  vec2 p = vec2(d.x, max(d.y, 0.0)) / -d.z;
  vec2 q = vec2(p.x / 2.86 + 0.5, p.y / 0.714);
  vec3 a = texture(uCl0, vec2(q.x * 0.8 + uTime * 0.00035, q.y)).rgb, b = texture(uCl1, vec2(q.x * 0.8 - uTime * 0.0002 + 0.2, q.y)).rgb;
  a *= a; b *= b;
  float fair = smoothstep(0.04, 0.3, uCloud), thick = smoothstep(0.35, 0.8, uCloud);
  // facing the sun its light comes through the edges; with it behind the hills the clouds go red, then grey
  float toSun = max(dot(normalize(d), normalize(uSunDir)), 0.0);
  vec3 sunL = uSunCol * (2.2 + 2.5 * pow(toSun, 6.0)) * (1.0 - 0.75 * smoothstep(0.75, 1.0, uCloud)), skyL = (uSkyTint + vec3(0.012, 0.014, 0.022)) * (1.6 + 2.6 * smoothstep(0.3, 0.95, uCloud));
  vec3 ca = sky * (1.0 - a.b * fair) + (a.r * sunL + a.g * skyL) * fair;
  vec3 cb = sky * (1.0 - b.b) + b.r * sunL + b.g * skyL;
  // a fully overcast sky closes over, and cloud near the horizon is lost in haze
  cb = mix(cb, skyL * (0.34 + 0.16 * p.y) + sunL * 0.03, max(0.8 * smoothstep(0.7, 1.0, uCloud), smoothstep(0.2, 0.06, p.y)));
  return mix(ca, cb, thick);
}
// Stockport Viaduct, as it crosses the view: 27 brick arches carrying the line to Manchester.
// p is metres along it and metres up from the water; rgb and how much is there
uniform vec4 uTrainA, uTrainB;       // head (m along), length, which way it faces (0: none), livery
const float VZ = 380.0;
vec3 livery(float k) { return k < 0.5 ? vec3(0.07, 0.09, 0.3) : k < 1.5 ? vec3(0.05, 0.2, 0.17) : k < 2.5 ? vec3(0.32, 0.05, 0.12) : vec3(0.25, 0.35, 0.42); }
vec4 train(vec2 p, vec4 T, vec3 light) {
  if (T.z == 0.0) return vec4(0);
  float x = (T.x - p.x) * T.z, y = p.y - 34.6;   // x: metres back from its nose
  if (x < 0.0 || x > T.y || y < 0.0 || y > 3.8 - 2.2 * smoothstep(2.5, 0.0, min(x, T.y - x))) return vec4(0);
  float car = 23.5, c = mod(x, car);
  vec3 col = livery(T.w) * light * 1.6;
  if (y > 3.1) col = vec3(0.35) * light;
  if (y < 0.7) col = vec3(0.03) * light;
  if (c < 0.5) col *= 0.2;
  if (y > 1.5 && y < 2.6 && c > 1.6 && c < car - 1.2 && mod(c, 2.1) < 1.6) col = mix(vec3(0.09, 0.11, 0.13) * light, vec3(1.5, 1.15, 0.7), 1.0 - 0.75 * uDay);
  if (x < 1.2 && y < 1.6) col += vec3(2.0, 1.9, 1.6) * (1.0 - 0.6 * uDay);
  return vec4(col, 1.0);
}
// how far inside an arch's opening a point is (less than nothing: brick)
float arch(vec2 p) {
  const float span = 19.2, r = 8.1, spring = 22.5;
  float x = (fract(p.x / span) - 0.5) * span;
  return p.y < spring ? r - abs(x) - (spring - p.y) * 0.018 : sqrt(max(0.0, r * r - x * x)) - (p.y - spring);
}
vec4 viaduct(vec2 p, vec3 light) {
  vec4 t = train(p, uTrainA, light); if (t.a > 0.0) return t;
  t = train(p, uTrainB, light); if (t.a > 0.0) return t;
  if (p.y > 34.6 || p.y < -0.5) return vec4(0);
  float w = p.x;
  if (arch(p) > 0.0 && p.y > 0.0) {
    // through the arch: the viaduct is 17 m thick, so off to the side you see the far pier's inner face
    vec2 far = p * (VZ + 17.0) / VZ - vec2(uEye.x, 0.0) * 17.0 / VZ;
    if (arch(far) > 0.0) return vec4(0);
    return vec4(vec3(0.19, 0.1, 0.075) * light * (0.55 + 0.45 * clamp(p.y / 30.0, 0.0, 1.0)), 1.0);
  }
  float course = 0.9 + 0.1 * step(0.5, fract(p.y * 1.6)), stain = 0.68 + 0.5 * vnoise(vec2(w * 0.17, p.y * 0.09)) + 0.14 * vnoise(vec2(w * 0.9, p.y * 0.5));
  vec3 brick = vec3(0.36, 0.17, 0.11) * course * stain;
  if (arch(p) > -0.9 && p.y > 22.5) brick *= 0.78;                 // the ring of bricks round each arch
  if (p.y > 33.1) brick = vec3(0.34, 0.29, 0.25) * stain;        // the stone along the top
  if (p.y > 32.9 && p.y < 33.1) brick *= 0.4;
  float sunny = max(0.0, -uSunDir.z * 0.15 + 0.12);             // its near side faces away from the sun
  return vec4(brick * (light + uSunCol * sunny), 1.0);
}
// a bird, seen side on: body, head, tail, a cap, a breast of colour, a beak, an eye
vec4 bird(vec2 p, vec4 B, vec4 back, vec4 breast, vec4 cap, vec4 extra) {
  if (B.z <= 0.001) return vec4(0);
  float f = B.w, sz = cap.w;
  // flying in: from above and to the side, wings a blur
  float k = 1.0 - B.z;
  vec2 q = (p - vec2(B.x - f * k * 0.5, B.y + k * 0.35 + 0.03 * sz)) / sz;
  q.x *= f;   // facing +x from here on
  // a little bob and peck while it sits
  float peck = smoothstep(0.85, 1.0, sin(uTime * 2.3 + B.x * 40.0)) * B.z;
  vec2 hc = vec2(0.028, 0.026 - peck * 0.018);
  float body = length(q / vec2(0.036, 0.024)) - 1.0;
  float head = length(q - hc) / 0.0155 - 1.0;
  float tl = breast.a > 0.0 ? breast.a : extra.x;   // tail length
  vec2 tq = q - vec2(-0.03, 0.002);
  float tail = max(abs(tq.y + tq.x * extra.y) - 0.006, max(tq.x, -tq.x - tl)) / 0.006;
  float beak = max(abs(q.y - hc.y + 0.002) - 0.003 * (1.0 - (q.x - hc.x - 0.012) / 0.01), max(-(q.x - hc.x - 0.012), q.x - hc.x - 0.022)) / 0.003;
  float legs = max(abs(abs(q.x) - 0.006) - 0.0012, max(q.y + 0.02, -q.y - 0.034)) / 0.0015;
  float m = min(min(body, head), min(tail, min(beak, legs)));
  if (m > 0.0) return vec4(0);
  vec3 c = back.rgb;
  if (body < 0.0 && q.y < 0.004 - q.x * 0.25) c = breast.rgb;
  if (head < 0.0) c = (q.y > hc.y + 0.004 || length(q - hc - vec2(-0.008, 0.006)) < 0.009) ? cap.rgb : mix(breast.rgb, back.rgb, 0.4);
  if (head < 0.0 && length(q - hc - vec2(0.006, 0.003)) < 0.0035) c = vec3(0.02);
  if (beak < 0.0 && head >= 0.0) c = back.a < 0.0 ? vec3(0.9, 0.55, 0.1) : vec3(0.15, 0.13, 0.12);
  if (legs < 0.0 && body >= 0.0) c = vec3(0.2, 0.15, 0.12);
  if (tail < 0.0 && body >= 0.0) c = back.rgb * 0.7;
  // a wing: a darker oval on the back, with a bar of colour for some
  float wing = length((q - vec2(-0.006, 0.004)) / vec2(0.026, 0.013)) - 1.0;
  if (body < 0.0 && wing < 0.0) c = mix(back.rgb * 0.75, back.a > 0.0 ? vec3(0.95, 0.8, 0.1) : back.rgb * 0.75, step(abs(q.y - 0.002), 0.003));
  // wings beating while it flies in
  if (k > 0.05) { float w = length((q - vec2(0.0, 0.02 + 0.02 * sin(uTime * 60.0))) / vec2(0.045, 0.012)) - 1.0; if (w < 0.0) c = back.rgb * 0.8; }
  return vec4(c, 1.0);
}
void main() {
  vec3 d = normalize(vPos - uEye);
  float ax = atan(d.x, -d.z), el = d.y / length(d.xz);
  vec3 light = vec3(0.04, 0.045, 0.07) + uSkyTint * 0.9;   // what lights things outside
  vec3 c = skyAt(vec3(d.x, max(el, 0.0), d.z));
  vec3 clear = c;
  c = withClouds(c, vec3(d.x, max(d.y, 0.0), d.z));
  float cl = clamp(length(c - clear) * 4.0, 0.0, 1.0);
  // stars on clear nights
  vec2 sg = floor(vec2(ax, el) * 300.0);
  float st = step(0.9975, hash12(sg)) * smoothstep(0.2, 0.5, el) * (0.6 + 0.4 * sin(uTime * 2.0 + hash12(sg + 3.0) * 30.0));
  c += vec3(st) * 0.8 * (1.0 - uDay) * (1.0 - uCloud) * (1.0 - cl);
  // far hills, nearer hills; white with snow
  float h1 = 0.035 + hills(ax, 3.0, 0.025), h2 = 0.012 + hills(ax + 4.0, 6.5, 0.03);
  float water = -0.004;
  vec3 far = mix(vec3(0.3, 0.36, 0.42), vec3(0.85, 0.88, 0.95), uSnow) * light;
  vec3 near = mix(vec3(0.16, 0.24, 0.14), vec3(0.8, 0.83, 0.88), uSnow) * light * 0.75;
  if (el < h1) c = mix(far, skyAt(vec3(d.x, 0.04, d.z)), 0.4 + 0.3 * uCloud);
  if (el < h2) c = near * (0.85 + 0.3 * fbm(vec2(ax * 60.0, el * 200.0)));
  vec2 vp = vec2(d.x, d.y) / max(0.05, -d.z) * VZ + vec2(0.0, 1.5);   // where this sight line meets the viaduct
  vec3 haze = skyAt(vec3(d.x, 0.04, d.z));
  // a mill and its chimney, further off
  vec2 mp = vp * 1.35 - vec2(150.0, 0.0);
  float mill = max(max(abs(mp.x) - 24.0, mp.y - 27.0), -mp.y), stack = max(abs(mp.x - 38.0) - mix(2.6, 1.7, clamp(mp.y / 58.0, 0.0, 1.0)), mp.y - 58.0);
  if (min(mill, stack) < 0.0 && mp.y > 0.0) {
    vec3 b = vec3(0.26, 0.15, 0.11) * light * (0.8 + 0.3 * vnoise(mp * 0.4));
    vec2 wg = vec2(mp.x / 3.2, mp.y / 4.4), wf = fract(wg);
    if (mill < -0.5 && abs(wf.x - 0.5) < 0.27 && abs(wf.y - 0.5) < 0.3) b = mix(vec3(0.12, 0.14, 0.16) * light, vec3(1.3, 0.85, 0.4) * step(0.72, hash12(floor(wg) + 7.0)), 1.0 - uDay);
    c = mix(b, haze, 0.28 + 0.3 * uCloud);
  }
  // four looks at each pixel, so its edges are smooth
  vec2 ex = dFdx(vp), ey = dFdy(vp); vec4 vd = vec4(0);
  if (vp.y < 42.0 && vp.y > -2.0) for (int i = 0; i < 4; i++) { vec2 j = vec2(float(i & 1), float(i >> 1)) * 0.5 - 0.25; vec4 k = viaduct(vp + ex * (j.x + j.y * 0.4) + ey * (j.y - j.x * 0.4), light); vd += vec4(k.rgb * k.a, k.a) * 0.25; }
  if (vd.a > 0.0) c = mix(c, mix(vd.rgb / vd.a, haze, 0.1 + 0.2 * uCloud + 0.2 * uRain), vd.a);
  // lights in a few houses on the far shore, once it gets dark
  if (el < h2 && el > water) {
    vec2 g = vec2(ax * 160.0, 0.0);
    float id = hash12(vec2(floor(g.x), 1.0));
    float hy = water + 0.004 + id * 0.008;
    float dot_ = step(0.93, id) * (1.0 - smoothstep(0.0, 0.0015, length(vec2(fract(g.x) - 0.5, (el - hy) * 160.0) * vec2(0.006, 0.006))));
    c += vec3(1.6, 0.85, 0.4) * dot_ * (0.85 + 0.15 * sin(uTime * 3.0 + id * 50.0)) * smoothstep(0.6, 0.15, uDay);
  }
  // the lake: the sky mirrored, broken by ripples (more of them in the rain)
  if (el < water) {
    float depth = water - el;
    vec2 rp = vec2(ax * 40.0, 1.0 / max(depth, 0.002) * 0.4);
    float rip = fbm(rp + vec2(uTime * 0.05, uTime * 0.12)) - 0.5;
    float mel = -el + water * 2.0 + rip * depth * (0.28 + uRain * 0.8);
    vec3 refl = skyAt(vec3(d.x, mel, d.z));
    refl = withClouds(refl, vec3(d.x, mel * length(d.xz), d.z));
    if (mel < h1) refl = far * 0.8;
    if (mel < h2) refl = near * 0.6;
    vec4 vr = viaduct(vec2(vp.x + rip * depth * 260.0, mel * length(d.xz) / max(0.05, -d.z) * VZ + 1.5), light);
    if (vr.a > 0.0) refl = vr.rgb * 0.75;
    c = refl * 0.7 + vec3(0.01, 0.015, 0.03) * light;
    c += vec3(1.2, 0.5, 0.2) * 0.3 * smoothstep(0.6, 1.0, rip + 0.5) * exp(-depth * 30.0) * pow(toSunXZ(d, uSunDir), 8.0) * uGolden;
  }
  // rain: fine streaks falling; snow: flakes drifting down
  if (uRain > 0.0) {
    vec2 rg = vec2(ax * 220.0, el * 9.0 + uTime * 9.0);
    float r = step(0.985, hash12(vec2(floor(rg.x), floor(rg.y)))) * smoothstep(0.0, 0.3, fract(rg.y)) * (1.0 - smoothstep(0.3, 1.0, fract(rg.y)));
    c = mix(c, vec3(0.75, 0.78, 0.82) * light * 1.2, r * 0.35 * uRain);
  }
  if (uSnow > 0.0) {
    for (int k = 0; k < 2; k++) {
      float sc = 60.0 + float(k) * 50.0;
      vec2 sp = vec2(ax * sc + sin(uTime * 0.7 + el * 20.0) * 0.4, el * sc + uTime * (1.2 + float(k)));
      vec2 id = floor(sp), fp = fract(sp) - 0.5;
      float h = hash12(id + float(k) * 17.0);
      c = mix(c, vec3(0.95) * (0.2 + 0.8 * uDay), uSnow * step(0.6, h) * (1.0 - smoothstep(0.08, 0.16, length(fp - (vec2(h, fract(h * 13.0)) - 0.5) * 0.6))));
    }
  }
  // the window feeder, stuck to the glass: a clear box, a tray of seed, a lip to perch on
  float tf = (uFeedZ - uEye.z) / d.z;
  if (tf > 0.0) {
    vec2 p = (uEye + d * tf).xy, fc = vec2(1.78, 1.24);
    vec2 r = abs(p - fc) - vec2(0.11, 0.075);
    float box = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.012;
    vec3 lit = light * 1.1;
    if (box < 0.0) {
      // seed in the bottom of the tray, as high as there is seed
      float seedTop = fc.y - 0.075 + 0.05 * uSeed;
      vec3 inside = c * 0.85;
      if (p.y < seedTop && p.y > fc.y - 0.08) inside = mix(vec3(0.45, 0.32, 0.18), vec3(0.2, 0.18, 0.15), step(0.6, hash12(floor(p * 300.0)))) * lit;
      c = mix(inside, vec3(0.9) * lit, 0.12 + 0.5 * smoothstep(-0.006, 0.0, box));
    }
    // the front lip, a little below the box
    if (abs(p.y - (fc.y - 0.083)) < 0.007 && abs(p.x - fc.x) < 0.125) c = vec3(0.82, 0.85, 0.86) * lit;
    vec4 b;
    b = bird(p, uB0, uB0b, uB0c, uB0h, vec4(0.03, -0.25, 0.0, 0.0)); if (b.a > 0.0) c = b.rgb * lit;
    b = bird(p, uB1, uB1b, uB1c, uB1h, vec4(0.03, -0.25, 0.0, 0.0)); if (b.a > 0.0) c = b.rgb * lit;
    b = bird(p, uB2, uB2b, uB2c, uB2h, vec4(0.03, -0.25, 0.0, 0.0)); if (b.a > 0.0) c = b.rgb * lit;
  }
  o = vec4(c * uSky * uExposure, 1.0);
}`;

// glass in the window: a little tint and reflection, frost creeping in from the corners on cold
// days, raindrops running down in the rain; drawn blended over the view
export const GLASS_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPos;
uniform vec3 uEye;
uniform float uExposure, uLamp, uTime, uFrost, uRain, uDay;
out vec4 o;
${COMMON}
void main() {
  vec3 V = normalize(uEye - vPos), n = vec3(0, 0, 1);
  float fres = 0.04 + 0.96 * pow(1.0 - abs(V.z), 5.0);
  // the room's warm lamp, seen in the glass
  vec3 R = reflect(-V, n);
  float lamp = pow(max(dot(normalize(R), normalize(vec3(-0.93, 0.0, 0.37))), 0.0), 600.0);
  vec3 c = vec3(0.05, 0.045, 0.04) + vec3(1.0, 0.7, 0.4) * lamp * uLamp * 3.0;
  float a = 0.1 + fres * 0.5;
  // frost: feathery crystals thickest in the bottom corners of each pane
  if (uFrost > 0.0) {
    vec2 q = vPos.xy;
    // the panes: split down the middle, and across by the transom at 1.73 m
    vec2 pane = vec2(fract((q.x - 0.85) / 0.625), q.y < 1.73 ? (q.y - 0.85) / 0.88 : (q.y - 1.73) / 0.52);
    float edge = min(min(pane.x, 1.0 - pane.x), min(pane.y * 0.7, 1.0 - pane.y));
    float f = fbm(q * 60.0) * 0.6 + fbm(q * 220.0) * 0.4;
    float frost = smoothstep(0.07, 0.0, edge - f * 0.09) * uFrost;
    c = mix(c, vec3(0.85, 0.9, 0.95) * (0.25 + 0.75 * uDay) + vec3(0.3, 0.2, 0.1) * uLamp * 0.2, frost);
    a = mix(a, 0.85, frost);
  }
  // raindrops on the outside, some running
  if (uRain > 0.0) {
    vec2 g = vPos.xy * vec2(40.0, 26.0) + vec2(0.0, uTime * 0.3 * step(0.8, hash12(floor(vPos.xy * vec2(40.0, 1.0)))));
    vec2 id = floor(g), fp = fract(g) - 0.5;
    float h = hash12(id);
    float drop = step(0.55, h) * (1.0 - smoothstep(0.12, 0.2, length(fp - (vec2(h, fract(h * 7.0)) - 0.5) * 0.5)));
    c = mix(c, vec3(0.75, 0.8, 0.85) * (0.15 + 0.85 * uDay), drop * 0.6 * uRain);
    a = mix(a, 0.6, drop * uRain);
  }
  o = vec4(c * uExposure, a);
}`;

// dust in the air: points that drift, bright where the light is
export const DUST_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec4 aSeed;
uniform mat4 uVP;
uniform float uTime, uPx, uMon, uLamp;
uniform vec3 uBulbPos, uMonC;
uniform mat4 uSunM; uniform vec4 uSunBox;
out vec3 vCol; flat out vec4 vSun;   // where to look in the shadow map (w: is it worth looking)
void main() {
  vec3 p = vec3(-2.3, 0.1, -2.1) + aSeed.xyz * vec3(4.6, 2.5, 4.6);
  p += vec3(sin(uTime * 0.07 + aSeed.w * 40.0) * 0.12, mod(uTime * 0.012 * (0.5 + aSeed.w), 1.0) * 0.3 - 0.15, cos(uTime * 0.05 + aSeed.w * 30.0) * 0.1);
  // light here: the lamp's pools above and below the shade, the window, the monitor's beam
  float dl = length(p - uBulbPos), up = abs(p.y - uBulbPos.y);
  float lamp = 0.9 / (1.0 + dl * dl * 6.0) * smoothstep(0.08, 0.3, up);
  float win = smoothstep(0.8, 1.8, p.x) * smoothstep(-0.6, -2.1, p.z) * 0.3;
  vec3 dm = p - uMonC;
  float mon = uMon * 0.5 * smoothstep(0.0, -0.3, -dm.z) / (1.0 + dot(dm, dm) * 8.0);
  vCol = (vec3(1.0, 0.7, 0.45) * lamp * uLamp + vec3(0.6, 0.7, 1.0) * mon) * 0.35;
  // (the shadow map is read in the fragment shader: reading it here crashed the driver of an Intel chip)
  vec3 c = (uSunM * vec4(p, 1.0)).xyz;
  vSun = vec4(c, uSunBox.w > 0.5 && c.x > 0.0 && c.y > 0.0 && c.x < 1.0 && c.y < 1.0 ? 1.0 : 0.0);
  vec4 cp = uVP * vec4(p, 1.0);
  gl_Position = cp;
  gl_PointSize = clamp(uPx * (0.9 + aSeed.w) / cp.w, 1.0, 4.0);
}`;
export const DUST_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vCol; flat in vec4 vSun;
uniform float uExposure;
uniform vec3 uSunI;
uniform highp sampler2DShadow uShadow;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = exp(-dot(q, q) * 14.0);
  vec3 col = vCol;
  if (vSun.w > 0.5) col += uSunI * 0.55 * textureLod(uShadow, vSun.xyz, 0.0);
  o = vec4(col * a * 0.35 * uExposure, 0.0);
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
// grow a small blurred picture back up, smoothed with a 3 x 3 tent so no squares show
export const UP_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uK;
out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUV).rgb * 0.25; vec2 t = uTexel;
  c += (texture(uSrc, vUV + vec2(t.x, 0.0)).rgb + texture(uSrc, vUV - vec2(t.x, 0.0)).rgb + texture(uSrc, vUV + vec2(0.0, t.y)).rgb + texture(uSrc, vUV - vec2(0.0, t.y)).rgb) * 0.125;
  c += (texture(uSrc, vUV + t).rgb + texture(uSrc, vUV - t).rgb + texture(uSrc, vUV + vec2(t.x, -t.y)).rgb + texture(uSrc, vUV + vec2(-t.x, t.y)).rgb) * 0.0625;
  o = vec4(c * uK, 1.0);
}`;
export const FINAL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc, uB1;
uniform float uTime, uFade;
uniform vec2 uRes;
out vec4 o;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
void main() {
  vec2 c = vUV - 0.5;
  vec2 off = c * dot(c, c) * 0.004;
  vec3 col = vec3(texture(uSrc, vUV + off).r, texture(uSrc, vUV).g, texture(uSrc, vUV - off).b);
  col += texture(uB1, vUV).rgb * 0.16;
  col *= 1.0 - dot(c, c) * 0.7;
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.022;
  o = vec4(col * uFade, 1.0);
}`;
