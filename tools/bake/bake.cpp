// Step 2 of the light bake: a path tracer for light maps, on the CPU, using Intel's Embree for the
// ray tracing. Every light pixel of the atlas (and every prop vertex) gathers the light that lands
// on it, following paths round the real shapes of the room: the chair's curves, each book, each
// bottle (which lets some light through), each leaf (cut to its shape).
//
//   g++ -O3 -march=native -std=c++17 -fopenmp tools/bake/bake.cpp -lembree4 -o work/bake
//   work/bake work/ --indirect 32 --direct 16 --scale 2 --seed 0
//
// It can be done in passes: a run in another folder with another --seed, then tools/bake/add.py puts
// them together. Four passes of 32 are as good as one of 128, and a crash costs only one of them.
//
// What is stored is irradiance / pi, so a surface shows its colour times the stored value.
// Two passes, because they need different things:
//   direct    sharp shadows: many light pixels (--scale), few samples, every lamp sampled each time
//   indirect  light after one or more bounces: smooth, but noisy to find, so many samples
// The sun: its own patch is drawn live by the page, so only its bounces are baked. They are found by
// shooting rays IN through the window first and lighting the room from wherever they land.
#include <embree4/rtcore.h>
#include <omp.h>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>
using std::vector;
struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V3 operator*(V3 a, V3 b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline V3 norm(V3 a) { float l = std::sqrt(dot(a, a)); return l > 0 ? a * (1 / l) : a; }
static const float PI = 3.14159265f;
struct Rng { uint64_t s; explicit Rng(uint64_t k) : s(k * 0x9E3779B97F4A7C15ull + 0x1234567ull) { next(); next(); }
  uint32_t next() { s = s * 6364136223846793005ull + 1442695040888963407ull; uint32_t x = (uint32_t)(((s >> 18u) ^ s) >> 27u), r = (uint32_t)(s >> 59u); return (x >> r) | (x << ((-r) & 31)); }
  float f() { return (next() >> 8) * (1.0f / 16777216.0f); } };

// ------------------------------------------------------------------ the scene
static const int F = 15, NL = 8, NFULL = 4;      // layers: lamps sky mon lava | sun0..3 (bounce only)
struct Scene { int nv, ni, N, nc, vstart, pstart, chartIdx, np, nh; vector<float> v; vector<int> idx, chart; vector<int> rects; vector<float> prims; vector<int> hostLit; vector<uint8_t> decal, print; } S;
struct Tri { int a, b, c; };
static vector<Tri> TR[2];        // 0 solid, 1 needs a look (leaves, glass)
static RTCScene scene;
struct Bulb { V3 c, I; float j; }; struct Shade { V3 c; float r, hh; V3 Le; }; struct Led { V3 a, b, n, I; float len; }; struct Panel { V3 c, x, y, n, L; float A; };
static vector<Bulb> bulbs; static vector<Shade> shades; static vector<Led> leds; static vector<Panel> panels; static vector<V3> suns;
static float WX0, WX1, WY0, WY1, WZ, GROUND; static V3 MC, ML; static float MW, MH, MB; static V3 LC; static float LR, LHH, LLE;
struct Vpl { V3 p, n, a; }; static vector<vector<Vpl>> vpls; static vector<float> vplK;
static const float SHADE_INNER = 0.5f;   // how much of a bulb's light a linen shade throws back inside

static inline V3 P(int i) { const float *q = &S.v[i * F]; return {q[0], q[1], q[2]}; }
static inline V3 Nn(int i) { const float *q = &S.v[i * F + 3]; return {q[0], q[1], q[2]}; }
static inline int matOf(int i) { return (int)(S.v[i * F + 13] + 0.5f); }
static float hash2(float x, float y) { float a = std::sin(x * 12.9898f + y * 78.233f) * 43758.5453f; return a - std::floor(a); }

// glass lets most rays through; a leaf is only as big as its outline (the same cut as the page's)
static void filt(const RTCFilterFunctionNArguments *a) {
  if (a->valid[0] != -1) return;
  const Tri &t = TR[1][RTCHitN_primID(a->hit, a->N, 0)]; int m = matOf(t.a);
  if (m == 32) { float r = hash2(RTCRayN_org_x(a->ray, a->N, 0) * 91.7f + RTCRayN_dir_x(a->ray, a->N, 0) * 1371.f, RTCRayN_dir_z(a->ray, a->N, 0) * 977.f + t.a); if (r < 0.62f) a->valid[0] = 0; return; }
  float u = RTCHitN_u(a->hit, a->N, 0), v = RTCHitN_v(a->hit, a->N, 0), w = 1 - u - v;
  float uu = w * S.v[t.a * F + 6] + u * S.v[t.b * F + 6] + v * S.v[t.c * F + 6], vv = w * S.v[t.a * F + 7] + u * S.v[t.b * F + 7] + v * S.v[t.c * F + 7];
  float half = 0.5f * std::sin(std::min(1.f, std::max(0.f, vv)) * PI) * (1 - 0.25f * vv);
  if (uu != 0.5f && std::fabs(uu - 0.5f) > half) a->valid[0] = 0;
}
struct Hit { float t; int g, p; float u, v; V3 n; };
static inline bool trace(V3 o, V3 d, float tmax, Hit &h) {
  RTCRayHit r; r.ray = {o.x, o.y, o.z, 1e-4f, d.x, d.y, d.z, 0, tmax, 0xffffffff, 0, 0}; r.hit.geomID = RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(scene, &r);
  if (r.hit.geomID == RTC_INVALID_GEOMETRY_ID) return false;
  V3 n = norm({r.hit.Ng_x, r.hit.Ng_y, r.hit.Ng_z}); if (dot(n, d) > 0) n = n * -1;
  h = {r.ray.tfar, (int)r.hit.geomID, (int)r.hit.primID, r.hit.u, r.hit.v, n}; return true;
}
static inline bool open(V3 o, V3 q) {
  V3 d = q - o; float l = std::sqrt(dot(d, d)); if (l < 1e-3f) return true;
  RTCRay r = {o.x, o.y, o.z, 1e-4f, d.x / l, d.y / l, d.z / l, 0, l - 1.5e-3f, 0xffffffff, 0, 0};
  rtcOccluded1(scene, &r); return r.tfar >= 0;
}
static V3 srgb(const uint8_t *c) { return {std::pow(c[0] / 255.f, 2.2f), std::pow(c[1] / 255.f, 2.2f), std::pow(c[2] / 255.f, 2.2f)}; }
// the colour light picks up from a surface: the page's pattern for it, averaged where it is fine
static V3 albedo(const Tri &t, float u, float v, V3 p) {
  const float *q = &S.v[t.a * F]; V3 c = {q[10], q[11], q[12]}; int m = matOf(t.a); float w = 1 - u - v;
  if (m >= 100) return {0.02f, 0.02f, 0.02f};
  float uu = w * S.v[t.a * F + 6] + u * S.v[t.b * F + 6] + v * S.v[t.c * F + 6], vv = w * S.v[t.a * F + 7] + u * S.v[t.b * F + 7] + v * S.v[t.c * F + 7];
  switch (m) {
    case 2: return c * 0.86f;
    case 4: case 12: return c * 0.91f;
    case 7: { float x = (p.x + 0.2f) / 1.15f, z = (p.z + 0.97f) / 0.85f;
      if (std::max(std::fabs(x), std::fabs(z)) > 0.88f) return c * V3{0.28f, 0.24f, 0.26f};
      float k = (std::fabs(x * 3) + std::fabs(z * 4)) * 1.5f; return (k - std::floor(k)) > 0.5f ? c * V3{0.79f, 0.63f, 0.57f} : c; }
    case 9: return c * SHADE_INNER * (1 / 0.86f);
    case 27: return c * 0.9f;
    case 23: { int x = std::min(255, std::max(0, (int)(uu * 256))), y = std::min(255, std::max(0, (int)((1 - vv) * 256))); return srgb(&S.print[(y * 256 + x) * 4]) * 0.9f; }
    case 33: if (uu >= 0) { int x = std::min(1023, std::max(0, (int)(uu * 1024))), y = std::min(1023, std::max(0, (int)(vv * 1024))); return srgb(&S.decal[(y * 1024 + x) * 4]) * c; } return c;
    default: return c;
  }
}

// ------------------------------------------------------------------ light arriving at a point
static const float MIN2 = 0.004f;
static inline float geomTerm(V3 po, V3 n, V3 q, const V3 *qn, float &vis) {   // cos cos / (r^2 pi), vis 0 if blocked
  V3 d = q - po; float l2 = dot(d, d), il = 1 / std::sqrt(l2), c = dot(n, d) * il; vis = 0;
  if (c <= 0) return 0; float ce = qn ? -dot(*qn, d) * il : 1; if (ce <= 0) return 0;
  vis = open(po, q) ? 1.f : 0.f; return vis * c * ce / (std::max(l2, MIN2) * PI);
}
// lamp k of: bulbs, shades (outside), shades (inside, lit by their own bulb), LED strips
static int nLamps() { return (int)(bulbs.size() + shades.size() * 2 + leds.size()); }
static V3 lamp(int k, V3 po, V3 n, float a, float b, float c) {
  float vis; int nb = bulbs.size(), ns = shades.size();
  if (k < nb) { const Bulb &B = bulbs[k]; V3 q = {B.c.x + (a - .5f) * B.j, B.c.y + (b - .5f) * B.j, B.c.z + (c - .5f) * B.j}; float g = geomTerm(po, n, q, nullptr, vis); return B.I * g; }
  k -= nb;
  if (k < ns * 2) { const Shade &H = shades[k % ns]; bool in = k >= ns; float an = a * 2 * PI, ca = std::cos(an), sa = std::sin(an), y = (b * 2 - 1) * H.hh, r = in ? H.r - 0.0045f : H.r + 0.0015f;
    V3 q = {H.c.x + ca * r, H.c.y + y, H.c.z + sa * r}, qn = in ? V3{-ca, 0, -sa} : V3{ca, 0, sa}; float g = geomTerm(po, n, q, &qn, vis); if (g <= 0) return {0, 0, 0};
    float A = 2 * PI * r * 2 * H.hh; V3 Le = H.Le;
    if (in) { float d2 = r * r + y * y; Le = bulbs[k % ns].I * (r / (std::sqrt(d2) * d2 * PI)) * SHADE_INNER * V3{1.f, 0.93f, 0.8f}; }
    return Le * (g * A); }
  const Led &D = leds[k - ns * 2]; V3 q = D.a + (D.b - D.a) * a + D.n * 0.004f; float g = geomTerm(po, n, q, &D.n, vis); return D.I * (g * D.len);
}
static V3 skyAt(V3 po, V3 n, float a, float b) {
  V3 q = {WX0 + a * (WX1 - WX0), WY0 + b * (WY1 - WY0), WZ}; V3 d = q - po; if (dot(d, n) <= 0) return {0, 0, 0};
  float vis; V3 qn = {0, 0, 1}; float g = geomTerm(po, n, q, &qn, vis); if (g <= 0) return {0, 0, 0};
  float dy = d.y / std::sqrt(dot(d, d)), s = dy > 0 ? (1 + 2 * dy) / 3 : GROUND; s *= g * (WX1 - WX0) * (WY1 - WY0); return {s, s, s};
}
static V3 monAt(V3 po, V3 n, float a, float b) {
  float an = (a - .5f) * (MW / MB), sa = std::sin(an), ca = std::cos(an); V3 qn = {-sa, 0, ca};
  V3 q = V3{MC.x + sa * MB, MC.y + (b - .5f) * MH * 0.94f, MC.z + MB - ca * MB} + qn * 0.003f; float vis, g = geomTerm(po, n, q, &qn, vis); return ML * (g * MW * MH * 0.94f);
}
static V3 panelAt(const Panel &p, V3 po, V3 n, float a, float b) { V3 q = p.c + p.x * (a - .5f) + p.y * (b - .5f); float vis, g = geomTerm(po, n, q, &p.n, vis); return p.L * (g * p.A); }
static V3 lavaAt(V3 po, V3 n, float a, float b) {
  float an = a * 2 * PI, ca = std::cos(an), sa = std::sin(an); V3 qn = {ca, 0, sa}, q = {LC.x + ca * (LR + .004f), LC.y + (b * 2 - 1) * LHH, LC.z + sa * (LR + .004f)};
  float vis, g = geomTerm(po, n, q, &qn, vis) * LLE * 2 * PI * LR * 2 * LHH; return {g, g, g};
}
static V3 sunBounce(int j, V3 po, V3 n, Rng &r) {
  const auto &L = vpls[j]; if (L.empty()) return {0, 0, 0}; const Vpl &q = L[(size_t)(r.f() * L.size()) % L.size()];
  V3 d = q.p - po; float l2 = dot(d, d), il = 1 / std::sqrt(l2), c = dot(n, d) * il, ce = -dot(q.n, d) * il; if (c <= 0 || ce <= 0 || !open(po, q.p)) return {0, 0, 0};
  return q.a * (vplK[j] * c * ce / (std::max(l2, 0.02f) * PI));
}
static inline V3 cosDir(V3 n, float u, float v) {
  float r = std::sqrt(u), a = 2 * PI * v; V3 t = norm(std::fabs(n.y) < .9f ? V3{n.z, 0, -n.x} : V3{0, -n.z, n.y}), b = cross(n, t);
  return norm(t * (r * std::cos(a)) + b * (r * std::sin(a)) + n * std::sqrt(std::max(0.f, 1 - u)));
}
static inline float frac(float x) { return x - std::floor(x); }
// all the direct light at a point: every lamp, the window, the screens, the lava lamp
static void directAll(V3 po, V3 n, int s, const float *h, V3 *out) {
  float a = frac(h[0] + s * 0.7548777f), b = frac(h[1] + s * 0.5698403f), c = frac(h[2] + s * 0.6180340f);
  for (int k = 0, K = nLamps(); k < K; k++) out[0] = out[0] + lamp(k, po, n, frac(a + k * .37f), frac(b + k * .71f), c);
  out[1] = out[1] + skyAt(po, n, a, b);
  out[2] = out[2] + monAt(po, n, b, c);
  for (size_t k = 0; k < panels.size(); k++) out[2] = out[2] + panelAt(panels[k], po, n, frac(a + k * .31f), c);
  out[3] = out[3] + lavaAt(po, n, c, a);
}
static inline void addClamped(V3 &o, V3 v, float lim) { float m = std::max(v.x, std::max(v.y, v.z)); if (m > lim) v = v * (lim / m); o = o + v; }
// one path: what reaches the point after one or more bounces, into all eight layers at once
static void indirect(V3 po, V3 n, float u0, float v0, Rng &r, V3 *out) {
  for (int j = 0; j < 4; j++) addClamped(out[4 + j], sunBounce(j, po, n, r), 3);
  V3 thr = {1, 1, 1}; bool lamps = true;
  for (int b = 0; b < 9; b++) {
    V3 d = b ? cosDir(n, r.f(), r.f()) : cosDir(n, u0, v0); Hit h;
    if (!trace(po, d, 1e9f, h)) return;
    const Tri &t = TR[h.g][h.p]; V3 p = po + d * h.t; int m = matOf(t.a);
    if (m == 26 && S.v[t.a * F + 14] == -9.f) return;       // the lava lamp's glass: counted as a light
    if (m == 9) lamps = false;                               // a lit shade: already counted as a light
    thr = thr * albedo(t, h.u, h.v, p); n = h.n; po = p + n * 1e-3f;
    if (b >= 3) { float q = std::min(.95f, std::max(thr.x, std::max(thr.y, thr.z))); if (r.f() >= q) return; thr = thr * (1 / q); }
    if (lamps) { // two of the lamps, picked by how strong and how near they are
      int K = nLamps(); float w[16], tot = 0; int nb = bulbs.size(), ns = shades.size();
      for (int k = 0; k < K; k++) { V3 c; float pw; if (k < nb) { c = bulbs[k].c; pw = bulbs[k].I.x; } else if (k < nb + ns) { const Shade &H = shades[k - nb]; c = H.c; pw = H.Le.x * 6 * H.r * H.hh; } else if (k < nb + 2 * ns) { c = shades[k - nb - ns].c; pw = bulbs[k - nb - ns].I.x * 1.2f; } else { const Led &D = leds[k - nb - 2 * ns]; c = (D.a + D.b) * .5f; pw = D.I.x * D.len * .6f; }
        V3 e = c - po; w[k] = pw / (dot(e, e) + .15f); tot += w[k]; }
      for (int i = 0; i < 2; i++) { float x = r.f() * tot; int k = 0; while (k < K - 1 && x > w[k]) x -= w[k++]; addClamped(out[0], thr * lamp(k, po, n, r.f(), r.f(), r.f()) * (tot / w[k] * .5f), 3); }
    }
    addClamped(out[1], thr * skyAt(po, n, r.f(), r.f()), 2);
    addClamped(out[2], thr * monAt(po, n, r.f(), r.f()), 1);
    { int k = (int)(r.f() * panels.size()) % panels.size(); addClamped(out[2], thr * panelAt(panels[k], po, n, r.f(), r.f()) * (float)panels.size(), 1); }
    addClamped(out[3], thr * lavaAt(po, n, r.f(), r.f()), 1);
    for (int j = 0; j < 4; j++) addClamped(out[4 + j], thr * sunBounce(j, po, n, r), 2);
  }
}

// ------------------------------------------------------------------ the atlas
struct Texel { int t; float u, v; };    // which triangle, and where on it
struct Grid { int N; vector<Texel> tx; vector<float> gu, gv; };   // how u, v change across a light pixel, per triangle
static vector<Tri> CH; struct Grad { float ux, uy, vx, vy; }; static vector<Grad> GR;
static vector<Texel> raster(int N) {
  vector<Texel> T((size_t)N * N, {-1, 0, 0}); GR.assign(CH.size(), {});
  for (size_t k = 0; k < CH.size(); k++) {
    const Tri &t = CH[k]; float x[3], y[3]; int id[3] = {t.a, t.b, t.c};
    for (int i = 0; i < 3; i++) { x[i] = S.v[id[i] * F + 8] * N; y[i] = S.v[id[i] * F + 9] * N; }
    float D = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (std::fabs(D) < 1e-9f) continue;
    Grad g = {(y[2] - y[0]) / D, -(x[2] - x[0]) / D, -(y[1] - y[0]) / D, (x[1] - x[0]) / D}; GR[k] = g;
    int x0 = std::max(0, (int)std::floor(std::min({x[0], x[1], x[2]}))), x1 = std::min(N - 1, (int)std::ceil(std::max({x[0], x[1], x[2]})));
    int y0 = std::max(0, (int)std::floor(std::min({y[0], y[1], y[2]}))), y1 = std::min(N - 1, (int)std::ceil(std::max({y[0], y[1], y[2]})));
    for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) { float px = i + .5f - x[0], py = j + .5f - y[0], u = px * g.ux + py * g.uy, v = px * g.vx + py * g.vy; if (u < -1e-4f || v < -1e-4f || u + v > 1 + 1e-4f) continue; T[(size_t)j * N + i] = {(int)k, u, v}; }
  }
  return T;
}
static inline void surf(const Texel &x, float dx, float dy, V3 &p, V3 &n, V3 &g) {
  const Tri &t = CH[x.t]; const Grad &G = GR[x.t]; float u = x.u + dx * G.ux + dy * G.uy, v = x.v + dx * G.vx + dy * G.vy, w = 1 - u - v;
  V3 A = P(t.a), B = P(t.b), C = P(t.c); p = A * w + B * u + C * v; n = norm(Nn(t.a) * w + Nn(t.b) * u + Nn(t.c) * v); g = norm(cross(B - A, C - A)); if (dot(g, n) < 0) g = g * -1;
}
// is this spot buried inside another solid (a wall behind a cupboard)? Then its light means nothing
static bool buried(V3 p) {
  for (int k = 0; k < S.np; k++) { const float *q = &S.prims[k * 13]; V3 d = p - V3{q[1], q[2], q[3]}, X = {q[7], q[8], q[9]}, Y = {q[10], q[11], q[12]}, Z = cross(X, Y); float x = std::fabs(dot(d, X)), y = std::fabs(dot(d, Y)), z = std::fabs(dot(d, Z));
    if (q[0] == 0 ? (x < q[4] && y < q[5] && z < q[6]) : (y < q[5] && x * x + z * z < q[4] * q[4])) return true; }
  return false;
}
static void save(const std::string &f, const void *d, size_t n) { FILE *o = fopen(f.c_str(), "wb"); fwrite(d, 1, n, o); fclose(o); }
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

int main(int argc, char **argv) {
  std::string dir = argv[1]; int nInd = 32, nDir = 16, scale = 2, nVert = 512; uint64_t seed = 0;   // 0 for any pass not wanted
  for (int i = 2; i + 1 < argc; i += 2) { std::string a = argv[i]; int v = atoi(argv[i + 1]); if (a == "--indirect") nInd = v; if (a == "--direct") nDir = v; if (a == "--scale") scale = v; if (a == "--verts") nVert = v; if (a == "--seed") seed = (uint64_t)v * 1000003ull * 4096ull; }
  { std::ifstream f(dir + "/scene.bin", std::ios::binary); int h[10]; f.read((char *)h, 40); S.nv = h[1]; S.ni = h[2]; S.N = h[3]; S.nc = h[4]; S.vstart = h[5]; S.pstart = h[6]; S.chartIdx = h[7]; S.np = h[8]; S.nh = h[9];
    auto rd = [&](auto &v, size_t n) { v.resize(n); f.read((char *)v.data(), n * sizeof(v[0])); };
    rd(S.v, (size_t)S.nv * F); rd(S.idx, S.ni); rd(S.chart, S.vstart); rd(S.rects, S.nc * 4); rd(S.prims, S.np * 13); rd(S.hostLit, S.nh * 2); rd(S.decal, 1024 * 1024 * 4); rd(S.print, 256 * 256 * 4);
    vector<char> host(S.nv, 0); for (int k = 0; k < S.nh; k++) for (int i = 0; i < S.hostLit[k * 2 + 1]; i++) host[S.hostLit[k * 2] + i] = 1;
    for (int k = 0; k < S.ni; k += 3) { Tri t = {S.idx[k], S.idx[k + 1], S.idx[k + 2]}; if (k < S.chartIdx) CH.push_back(t); if (host[t.a]) continue; int m = matOf(t.a); TR[m == 10 || m == 32].push_back(t); }
    // the screens (black glass) block light too
    int ns; f.read((char *)&ns, 4); while (ns--) { int q[2]; f.read((char *)q, 8); vector<float> p(q[0] * 3); vector<int> ix(q[1]); f.read((char *)p.data(), p.size() * 4); f.read((char *)ix.data(), ix.size() * 4); int b = S.v.size() / F;
      for (int i = 0; i < q[0]; i++) { float z[F] = {p[i * 3], p[i * 3 + 1], p[i * 3 + 2], 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 100, 0}; S.v.insert(S.v.end(), z, z + F); } for (int i = 0; i < q[1]; i += 3) TR[0].push_back({b + ix[i], b + ix[i + 1], b + ix[i + 2]}); } }
  { std::ifstream f(dir + "/lights.txt"); auto g = [&] { float x; f >> x; return x; }; auto g3 = [&] { V3 a; a.x = g(); a.y = g(); a.z = g(); return a; };
    int n = g(); while (n--) { Bulb b; b.c = g3(); b.I = g3(); b.j = g(); bulbs.push_back(b); } n = g(); while (n--) { Shade s; s.c = g3(); s.r = g(); s.hh = g(); s.Le = g3(); shades.push_back(s); }
    n = g(); while (n--) { Led l; l.a = g3(); l.b = g3(); l.n = g3(); l.I = g3(); V3 d = l.b - l.a; l.len = std::sqrt(dot(d, d)); leds.push_back(l); }
    WX0 = g(); WX1 = g(); WY0 = g(); WY1 = g(); WZ = g(); GROUND = g(); MC = g3(); MW = g(); MH = g(); MB = g(); ML = g3();
    n = g(); while (n--) { Panel p; V3 c = g3(); float w = g(), h = g(), ti = g(), ro = g(), ou = g(); p.L = g3(); float cr = std::cos(ro), sr = std::sin(ro), ct = std::cos(ti), st = std::sin(ti); auto R = [&](V3 a) { V3 b = {a.x, ct * a.y - st * a.z, st * a.y + ct * a.z}; return V3{cr * b.x + sr * b.z, b.y, -sr * b.x + cr * b.z}; }; p.x = R({w, 0, 0}); p.y = R({0, h, 0}); p.n = R({0, 0, 1}); p.c = c + p.n * ou; p.A = w * h; panels.push_back(p); }
    LC = g3(); LR = g(); LHH = g(); LLE = g(); n = g(); while (n--) suns.push_back(g3()); }
  { // the lava lamp's glass, as a solid glowing column
    int b = S.v.size() / F; for (int i = 0; i < 24; i++) { float a = i / 24.f * 2 * PI; for (int s = -1; s <= 1; s += 2) { float z[F] = {LC.x + std::cos(a) * LR, LC.y + s * LHH, LC.z + std::sin(a) * LR, std::cos(a), 0, std::sin(a), 0, 0, 0, 0, 1, 1, 1, 26, -9}; S.v.insert(S.v.end(), z, z + F); } }
    for (int i = 0; i < 24; i++) { int a = b + i * 2, c = b + ((i + 1) % 24) * 2; TR[0].push_back({a, a + 1, c}); TR[0].push_back({a + 1, c + 1, c}); } }
  RTCDevice dev = rtcNewDevice(nullptr); scene = rtcNewScene(dev); rtcSetSceneBuildQuality(scene, RTC_BUILD_QUALITY_HIGH); rtcSetSceneFlags(scene, RTC_SCENE_FLAG_ROBUST);
  for (int k = 0; k < 2; k++) { RTCGeometry g = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE); float *vb = (float *)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, S.v.size() / F); for (size_t i = 0; i < S.v.size() / F; i++) memcpy(vb + i * 3, &S.v[i * F], 12);
    void *ib = rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, TR[k].size()); memcpy(ib, TR[k].data(), TR[k].size() * 12); if (k) { rtcSetGeometryIntersectFilterFunction(g, filt); rtcSetGeometryOccludedFilterFunction(g, filt); } rtcCommitGeometry(g); rtcAttachGeometryByID(scene, g, k); rtcReleaseGeometry(g); }
  rtcCommitScene(scene);
  // the sun's landing places, for each of the four suns
  for (V3 d : suns) { vector<Vpl> L; Rng r(77); const int M = 200000; for (int i = 0; i < M; i++) { V3 q = {WX0 + r.f() * (WX1 - WX0), WY0 + r.f() * (WY1 - WY0), WZ}; Hit h; if (!trace(q, d * -1, 1e9f, h)) continue; const Tri &t = TR[h.g][h.p]; V3 p = q - d * h.t; L.push_back({p + h.n * 1e-3f, h.n, albedo(t, h.u, h.v, p)}); } vplK.push_back((WX1 - WX0) * (WY1 - WY0) * std::fabs(d.z) * L.size() / M); vpls.push_back(L); }
  printf("%zu + %zu triangles, %d threads\n", TR[0].size(), TR[1].size(), omp_get_max_threads()); double t0 = now();

  if (nInd) { // ---- bounced light, at the atlas's own size
    int N = S.N; auto T = raster(N); size_t M = (size_t)N * N; vector<float> out(M * NL * 3, 0), nr(M * 3, 0); vector<uint8_t> ok(M, 0); int done = 0; size_t used = 0; for (auto &x : T) used += x.t >= 0;
#pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < N; y++) { for (int x = 0; x < N; x++) { size_t i = (size_t)y * N + x; if (T[i].t < 0) continue; Rng r(i + 1 + seed); V3 acc[NL] = {}; float h0 = r.f(), h1 = r.f(); int bad = 0;
        V3 p, n, g; surf(T[i], 0, 0, p, n, g); nr[i * 3] = n.x; nr[i * 3 + 1] = n.y; nr[i * 3 + 2] = n.z;
        for (int c = 0; c < 5; c++) { surf(T[i], c == 0 ? 0 : (c & 1 ? .35f : -.35f), c == 0 ? 0 : (c & 2 ? .35f : -.35f), p, n, g); bad += buried(p + g * .003f); } ok[i] = bad < 3 ? 1 : 2; if (bad >= 3) continue;
        for (int s = 0; s < nInd; s++) { surf(T[i], r.f() - .5f, r.f() - .5f, p, n, g); if (bad && buried(p + g * .003f)) { surf(T[i], 0, 0, p, n, g); } indirect(p + g * 1.5e-3f, n, (s + r.f()) / nInd, frac(h1 + s * 0.6180340f), r, acc); }
        for (int l = 0; l < NL; l++) { out[(l * M + i) * 3] = acc[l].x / nInd; out[(l * M + i) * 3 + 1] = acc[l].y / nInd; out[(l * M + i) * 3 + 2] = acc[l].z / nInd; } (void)h0; }
#pragma omp critical
      if (++done % 128 == 0) { printf("bounced light %3d %%  %.0f s\n", done * 100 / N, now() - t0); fflush(stdout); } }
    save(dir + "/ind.f32", out.data(), out.size() * 4); save(dir + "/nrm.f32", nr.data(), nr.size() * 4); save(dir + "/ok.u8", ok.data(), M); printf("bounced light: %zu light pixels x %d paths in %.0f s\n", used, nInd, now() - t0); }
  if (nDir) { // ---- direct light, finer
    double t1 = now(); int N = S.N * scale; auto T = raster(N); size_t M = (size_t)N * N; vector<float> out(M * NFULL * 3, 0); vector<uint8_t> ok(M, 0);
#pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { size_t i = (size_t)y * N + x; if (T[i].t < 0) continue; V3 p, n, g; surf(T[i], 0, 0, p, n, g); if (buried(p + g * .003f)) { ok[i] = 2; continue; } ok[i] = 1; bool shade = matOf(CH[T[i].t].a) == 9;
        Rng r(i * 3 + 11 + seed); float h[3] = {r.f(), r.f(), r.f()}; V3 acc[NFULL] = {}; for (int s = 0; s < nDir; s++) { surf(T[i], r.f() - .5f, r.f() - .5f, p, n, g); directAll(p + g * 1.5e-3f, n, s, h, acc); }
        if (shade) acc[0] = {0, 0, 0};
        for (int l = 0; l < NFULL; l++) { out[(l * M + i) * 3] = acc[l].x / nDir; out[(l * M + i) * 3 + 1] = acc[l].y / nDir; out[(l * M + i) * 3 + 2] = acc[l].z / nDir; } }
    save(dir + "/dir.f32", out.data(), out.size() * 4); save(dir + "/dirok.u8", ok.data(), M); printf("direct light: %d x %d, %d samples, in %.0f s\n", N, N, nDir, now() - t1); }
  if (nVert) { // ---- the vertices lit one by one: props, leaves, cables
    double t1 = now(); int n0 = S.vstart, M = S.nv - n0; vector<vector<int>> inc(M); vector<Tri> all; for (int k = S.chartIdx; k < S.ni; k += 3) { int id = all.size(); all.push_back({S.idx[k], S.idx[k + 1], S.idx[k + 2]}); for (int j = 0; j < 3; j++) inc[S.idx[k + j] - n0].push_back(id); }
    vector<float> out((size_t)M * NL * 3, 0);
#pragma omp parallel for schedule(dynamic, 32)
    for (int i = 0; i < M; i++) { if (inc[i].empty()) continue; Rng r(i + 99991 + seed); V3 acc[NL] = {}; int vi = n0 + i; bool leaf = matOf(vi) == 10 || matOf(vi) == 35; float h[3] = {r.f(), r.f(), r.f()};
      for (int s = 0; s < nVert; s++) { const Tri &t = all[inc[i][s % inc[i].size()]]; float a = r.f() * .3f, b = r.f() * .3f; if (a + b > .3f) { a = .3f - a; b = .3f - b; } int o1 = t.a == vi ? t.b : t.b == vi ? t.c : t.a, o2 = t.a == vi ? t.c : t.b == vi ? t.a : t.b; a += .03f; b += .03f;
        V3 A = P(vi), B = P(o1), C = P(o2), p = A * (1 - a - b) + B * a + C * b, n = Nn(vi), g = norm(cross(B - A, C - A)); if (dot(g, n) < 0) g = g * -1; if (leaf && s % 5 >= 3) { n = n * -1; g = g * -1; }
        V3 d[NFULL] = {}; directAll(p + g * 1.5e-3f, n, s, h, d); for (int l = 0; l < NFULL; l++) acc[l] = acc[l] + d[l]; indirect(p + g * 1.5e-3f, n, r.f(), r.f(), r, acc); }
      for (int l = 0; l < NL; l++) { out[(l * (size_t)M + i) * 3] = acc[l].x / nVert; out[(l * (size_t)M + i) * 3 + 1] = acc[l].y / nVert; out[(l * (size_t)M + i) * 3 + 2] = acc[l].z / nVert; } }
    save(dir + "/verts.f32", out.data(), out.size() * 4); printf("%d vertices x %d samples in %.0f s\n", M, nVert, now() - t1); }
  printf("all done in %.0f s\n", now() - t0);
}
