// src/render.js
// The live studio: the room drawn with its baked light, then the moving parts on top (the view
// outside, the screens, the window glass, dust), into an HDR target at an adaptive scale, then
// bloom and the finishing curve to the screen.
import { createPrograms, setUniforms, createSceneTarget } from '../engine/glkit.js';
import * as S from './shaders.js';
import { FLOATS } from './geometry.js';
import { ROOM, WINDOW, LAMP, MONITOR } from './room.js';
import { LAYERS } from './light.js';
import { PENDANT } from './room.js';
import { perspective, lookAt, multiply } from '../engine/mat4.js';

export function createRenderer(canvas, geo) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is not available');
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  const P = createPrograms(gl, {
    room: [S.ROOM_VS, S.ROOM_FS], screen: [S.SCREEN_VS, S.SCREEN_FS], outside: [S.OUTSIDE_VS, S.OUTSIDE_FS],
    glass: [S.OUTSIDE_VS, S.GLASS_FS], dust: [S.DUST_VS, S.DUST_FS],
    shadow: [S.SHADOW_VS, S.SHADOW_FS], bright: [S.QUAD_VS, S.BRIGHT_FS], down: [S.QUAD_VS, S.DOWN_FS], up: [S.QUAD_VS, S.UP_FS], fin: [S.QUAD_VS, S.FINAL_FS],
  });

  // ---- the room's vertex array (also used by the baker)
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, geo.verts, gl.STATIC_DRAW);
  const ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
  const st = FLOATS * 4;
  [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 2, 8], [4, 3, 10], [5, 1, 13], [6, 1, 14]].forEach(([loc, n, off]) => {
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, st, off * 4);
  });
  gl.bindVertexArray(null);

  // ---- small meshes: screens, the outside plane, the glass
  function meshVAO(m) {
    const a = gl.createVertexArray();
    gl.bindVertexArray(a);
    const data = [];
    for (let k = 0; k < m.pos.length / 3; k++) data.push(m.pos[k * 3], m.pos[k * 3 + 1], m.pos[k * 3 + 2], m.nrm[k * 3], m.nrm[k * 3 + 1], m.nrm[k * 3 + 2], m.uv[k * 2], m.uv[k * 2 + 1]);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.idx), gl.STATIC_DRAW);
    for (const [loc, n, off] of [[0, 3, 0], [1, 3, 3], [2, 2, 6]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 32, off * 4); }
    gl.bindVertexArray(null);
    return { vao: a, count: m.idx.length };
  }
  const plane = (pts) => ({ pos: pts.flat(), nrm: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 0, 1, 1, 1], idx: [0, 1, 2, 1, 3, 2] });
  const screens = { monitor: meshVAO(geo.screens.monitor), laptop: meshVAO(geo.screens.laptop), arcade: meshVAO(geo.screens.arcade) };
  const W = WINDOW, zo = ROOM.z0 - 2.0;
  const outside = meshVAO(plane([[-14, -8, zo], [16, -8, zo], [-14, 10, zo], [16, 10, zo]]));
  const zg = ROOM.z0 - 0.075;
  const glass = meshVAO(plane([[W.x0, W.y0, zg], [W.x1, W.y0, zg], [W.x0, W.y1, zg], [W.x1, W.y1, zg]]));

  // ---- dust
  const DUST = 1400;
  const dustVAO = gl.createVertexArray();
  gl.bindVertexArray(dustVAO);
  const seeds = new Float32Array(DUST * 4);
  let s = 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < seeds.length; k++) seeds[k] = r();
  const db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.bindVertexArray(null);

  // ---- textures
  const tex = (filter = gl.LINEAR, mips = false) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    return t;
  };
  const T = { ...Object.fromEntries(LAYERS.map((k) => [k, tex()])), verts: tex(gl.NEAREST), decal: tex(gl.LINEAR, true), print: tex(gl.LINEAR, true), monitor: tex(gl.LINEAR, true), laptop: tex(gl.LINEAR, true), arcade: tex(gl.LINEAR, true), fair: tex(gl.LINEAR, true), broken: tex(gl.LINEAR, true) };
  // the clouds drift: past the edge of a picture its mirror image carries on
  for (const k of ['fair', 'broken']) { gl.bindTexture(gl.TEXTURE_2D, T[k]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); }
  function upload(name, source, mips = false) {
    gl.bindTexture(gl.TEXTURE_2D, T[name]);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
  }

  // ---- the baked light: how far each layer's numbers reach, and the vertices lit one by one
  let ranges = Object.fromEntries(LAYERS.map((k) => [k, 6])), vCount = 0, vH = 1;
  function setRanges(r) { ranges = r; }
  // bytes: for each of the 8 layers, rgb for every vertex from geo.vertexStart; use: how many to trust
  function uploadVertexLight(bytes, use) {
    const n = bytes.length / 24, W = 512; vH = Math.ceil(n / W); vCount = use;
    const d = new Uint8Array(W * vH * 8 * 4);
    for (let l = 0; l < 8; l++) for (let i = 0; i < n; i++) { const a = (l * n + i) * 3, b = (l * vH * W + i) * 4; d[b] = bytes[a]; d[b + 1] = bytes[a + 1]; d[b + 2] = bytes[a + 2]; d[b + 3] = 255; }
    gl.bindTexture(gl.TEXTURE_2D, T.verts);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, vH * 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  }

  // ---- the sun's shadow map: it only has to see through the window, so every bit of it is used there
  const SH = 1536, shadowTex = gl.createTexture(), shadowFbo = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const sun = { dir: null, M: new Float32Array(16), box: [1, 1, ROOM.z0 - 0.06, 0], I: [0, 0, 0] };
  function setSun(dir, I) {
    sun.I = I;
    const on = Math.max(...I) > 0.002 && dir[2] < -0.04 && dir[1] > 0;
    if (!on) { sun.box = [1, 1, ROOM.z0 - 0.06, 0]; sun.dir = null; return; }
    if (sun.dir && Math.hypot(dir[0] - sun.dir[0], dir[1] - sun.dir[1], dir[2] - sun.dir[2]) < 4e-4) return;
    sun.dir = dir.slice();
    // two directions across the sunbeam, and the window's edges measured along them
    const ul = Math.hypot(dir[2], dir[0]), u = [dir[2] / ul, 0, -dir[0] / ul], v = [dir[1] * u[2], dir[2] * u[0] - dir[0] * u[2], -dir[1] * u[0]];
    const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], W = WINDOW, B = [1e9, -1e9, 1e9, -1e9];
    for (const x of [W.x0, W.x1]) for (const y of [W.y0, W.y1]) for (const z of [ROOM.z0 - 0.12, ROOM.z0]) { const p = [x, y, z], a = dt(u, p), b = dt(v, p); B[0] = Math.min(B[0], a); B[1] = Math.max(B[1], a); B[2] = Math.min(B[2], b); B[3] = Math.max(B[3], b); }
    const w = B[1] - B[0], h = B[3] - B[2], d0 = dt(dir, [(W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, ROOM.z0]) + 1.2, D = 9;
    // world to clip (for drawing it) and world to 0..1 (for looking things up in it)
    const row = (a, k, c) => [a[0] * k, a[1] * k, a[2] * k, c], clip = [row(u, 2 / w, -(B[0] + B[1]) / w), row(v, 2 / h, -(B[2] + B[3]) / h), row(dir, -2 / D, (2 * d0) / D - 1), [0, 0, 0, 1]];
    const cols = (R) => new Float32Array([0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => R[r][c])));
    sun.M = cols(clip.slice(0, 3).map((r) => r.map((x, c) => x * 0.5 + (c === 3 ? 0.5 : 0))).concat([[0, 0, 0, 1]]));
    sun.box = [w, h, ROOM.z0 - 0.06, 1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo); gl.viewport(0, 0, SH, SH);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(P.shadow.program); setUniforms(gl, P.shadow, { uVP: cols(clip) });
    gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, geo.idx.length, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---- the room in a ball: six small views from its middle, blurred into mips, for reflections.
  // All six are drawn at the start and when the light changes; after that one face now and then.
  const ENV = 128, PROBE = [0.1, 1.25, 0.15], envTex = gl.createTexture(), envFbo = gl.createFramebuffer(), envZ = gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, envTex);
  for (let k = 0; k < 6; k++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, 0, hdr ? gl.RGBA16F : gl.RGBA8, ENV, ENV, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  gl.bindRenderbuffer(gl.RENDERBUFFER, envZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, ENV, ENV);
  const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]]
    .map(([d, up]) => multiply(perspective(Math.PI / 2, 1, 0.05, 40), lookAt(PROBE, PROBE.map((x, i) => x + d[i]), up)));
  let envKey = null, envNext = 0, envAge = 0;
  function drawEnv(f) {
    const key = f.tints.slice(0, 8).map((t) => t.map((x) => Math.round(Math.log2(x + 0.01) * 4)).join()).join('|');
    let list = [];
    if (envKey === null) list = [0, 1, 2, 3, 4, 5];
    else if (key !== envKey || ++envAge >= 20) { list = [envNext]; envNext = (envNext + 1) % 6; if (envNext === 0) envAge = 0; }
    if (key !== envKey && envKey !== null && envNext !== 0) { /* keep going round until all six are fresh */ } else envKey = key;
    if (!list.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, envFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, envZ);
    gl.viewport(0, 0, ENV, ENV);
    for (const k of list) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, envTex, 0);
      drawThings({ ...f, vp: FACES[k], eye: PROBE, exposure: 1 }, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, envTex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  }

  // ---- targets
  let scene = null, bloom = [];
  function ensure(w, h) {
    if (scene && scene.w === w && scene.h === h) return;
    if (scene) { scene.dispose(); for (const b of bloom) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fbo); } }
    scene = createSceneTarget(gl, w, h, { hdr, samples: 4 });
    bloom = [];
    let bw = w, bh = h;
    for (let k = 0; k < 6; k++) {
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, bw, bh, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      bloom.push({ tex: t, fbo, w: bw, h: bh });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const quadVAO = gl.createVertexArray();

  const BOUND = { uProbe: PROBE, uBox0: [ROOM.x0, 0, ROOM.z0], uBox1: [ROOM.x1, ROOM.y1, ROOM.z1] };
  // everything solid, from any eye, into whatever is being drawn to (refl 0: the reflection pass itself)
  function drawThings(f, refl) {
    gl.clearColor(0, 0, 0, 1);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.room.program);
    [...LAYERS, 'print', 'decal', 'verts'].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[k]); });
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_CUBE_MAP, refl ? envTex : null);
    setUniforms(gl, P.room, {
      uVP: f.vp, uTime: f.time, uL0: 0, uL1: 1, uL2: 2, uL3: 3, uS0: 4, uS1: 5, uS2: 6, uS3: 7, uPrint: 8, uDecal: 9, uVTex: 10, uShadow: 11, uEnv: 12,
      uExposure: f.exposure, uLamp: f.lamp, uRefl: refl, uEye: f.eye, uBulbPos: LAMP.c, uPendPos: PENDANT.c, ...BOUND,
      uVStart: geo.vertexStart, uVCount: vCount, uVH: vH, uSunM: sun.M, uSunBox: sun.box, uSunD: sun.dir || [0, 1, 0], uSunI: sun.I,
    });
    gl.uniform3fv(P.room.uniforms.uTint.loc, new Float32Array(f.tints.flatMap((t, l) => t.map((x) => x * ranges[LAYERS[l]]))));
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, geo.idx.length, gl.UNSIGNED_INT, 0);
    if (refl && step('  walls and things')) return;
    // outside, seen through the window
    gl.useProgram(P.outside.program);
    (f.outsideTextures || []).forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    setUniforms(gl, P.outside, { uVP: f.vp, uEye: f.eye, uTime: f.time, uExposure: f.exposure, uSky: f.sky, ...(f.outside || {}) });
    gl.bindVertexArray(outside.vao); gl.drawElements(gl.TRIANGLES, outside.count, gl.UNSIGNED_SHORT, 0);
    if (refl && step('  view outside')) return;
    // the screens
    gl.useProgram(P.screen.program);
    for (const [name, on, open, bright] of [['monitor', f.monOn, f.monOpen, f.monBright], ['laptop', 1, 1, 0.55], ['arcade', f.arcadeOn ?? 1, 1, 0.8]]) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T[name]);
      setUniforms(gl, P.screen, { uVP: f.vp, uTex: 0, uEnv: 12, uRefl: refl, uOn: on, uOpen: open, uExposure: f.exposure, uTime: f.time, uBright: bright, uEye: f.eye, ...BOUND });
      gl.bindVertexArray(screens[name].vao); gl.drawElements(gl.TRIANGLES, screens[name].count, gl.UNSIGNED_SHORT, 0);
    }
    if (refl && step('  screens')) return;
    // the lava lamp's glass, marched live
    if (f.drawLava) f.drawLava(f);
  }

  // f: { vp, eye, time, scale, exposure, lamp (0..1), tints (a colour for each baked layer), sunDir,
  //      sunI, mon (monitor light), monOn, monOpen, monBright, sky (outside), fade, px, outside: {...} }
  // for timing each stage on a real graphics chip: api.onStep(name) after each; true stops the frame there
  const step = (name) => !!api.onStep && api.onStep(name) === true;
  function draw(f) {
    const Wc = canvas.width, Hc = canvas.height;
    const w = Math.max(2, Math.round(Wc * f.scale)), h = Math.max(2, Math.round(Hc * f.scale));
    ensure(w, h);
    setSun(f.sunDir, f.plain ? [0, 0, 0] : f.sunI);
    if (step('sun shadow')) return;
    if (!f.plain) drawEnv(f);
    if (step('reflections')) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.drawFbo);
    gl.viewport(0, 0, w, h);
    drawThings(f, f.plain ? 0 : 1);
    if (step('room')) return;
    // glass and dust, blended
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(P.glass.program);
    setUniforms(gl, P.glass, { uVP: f.vp, uEye: f.eye, uExposure: f.exposure, uLamp: f.lamp, uTime: f.time, ...(f.glass || {}) });
    gl.bindVertexArray(glass.vao); gl.drawElements(gl.TRIANGLES, glass.count, gl.UNSIGNED_SHORT, 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (!f.plain) {
    gl.useProgram(P.dust.program);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    setUniforms(gl, P.dust, { uSunM: sun.M, uSunBox: sun.box, uSunI: sun.I, uShadow: 11, uLamp: f.lamp, uVP: f.vp, uTime: f.time, uPx: f.px, uMon: f.mon, uBulbPos: LAMP.c, uMonC: MONITOR.c, uExposure: f.exposure });
    gl.bindVertexArray(dustVAO); gl.drawArrays(gl.POINTS, 0, f.dust ?? DUST);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (step('glass and dust')) return;
    scene.resolve();
    if (step('resolve')) return;
    // bloom
    gl.bindVertexArray(quadVAO);
    let src = scene.color, sw = w, sh = h;
    bloom.forEach((b, k) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo);
      gl.viewport(0, 0, b.w, b.h);
      const prog = k === 0 ? P.bright : P.down;
      gl.useProgram(prog.program);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
      setUniforms(gl, prog, { uSrc: 0, uTexel: [1 / sw, 1 / sh] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = b.tex; sw = b.w; sh = b.h;
    });
    // then back up, each size added to the one above it
    gl.useProgram(P.up.program); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let k = bloom.length - 1; k > 0; k--) {
      const b = bloom[k], a = bloom[k - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo); gl.viewport(0, 0, a.w, a.h); gl.bindTexture(gl.TEXTURE_2D, b.tex);
      setUniforms(gl, P.up, { uSrc: 0, uTexel: [1 / b.w, 1 / b.h], uK: 0.9 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    if (step('glow')) return;
    // finish
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, Wc, Hc);
    gl.useProgram(P.fin.program);
    [scene.color, bloom[0].tex].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); });
    setUniforms(gl, P.fin, { uSrc: 0, uB1: 1, uTime: f.time, uFade: f.fade, uRes: [Wc, Hc] });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    step('finish');
  }
  const api = { gl, vao, draw, upload, setRanges, uploadVertexLight, sun, hdr, T, programs: P, maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
  return api;
}
