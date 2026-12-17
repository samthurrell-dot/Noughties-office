// stringsim.c: one electric guitar string, worked out rather than recorded.
//   gcc -O3 -march=native tools/studio/stringsim.c -lm -o stringsim
//   stringsim notes.txt out.f32 [seed]        48 kHz mono floats: the signal from the pickup, no amp
// notes.txt, one note a line:  start(s)  hz  seconds  how(p pick, h hammer-on, u pull-off, s slide)
//                              strength(0..1)  from-hz(bend or slide from here, or 0)  bend-secs  vibrato-cents
//
// A wave runs up and down the string. Its trip time is the note. Each trip loses a little, more of
// the treble. The pick sets it going at one place and the pickup listens at another, which is what
// gives a note its hollow or bright ring. Because it is one string all the way through, a new note
// starts on a string still moving from the last one: recordings of single notes can never do that.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define FS 192000          // four times finer than the output, so fast pitch changes stay clean
#define MAXN 4096
typedef struct { double t, hz, len, v, from, bend, vib; char how; } Note;
typedef struct { double d[MAXN]; int w; double lp, ap, apx; } Line;
static unsigned long long S = 88172645463325252ull;
static double rnd(void) { S ^= S << 13; S ^= S >> 7; S ^= S << 17; return (S >> 11) / 9007199254740992.0; }
static double tap(const Line *L, double n) {            // four-point reading between samples
  int i = (int)floor(n); double f = n - i, y[4];
  for (int k = 0; k < 4; k++) y[k] = L->d[(L->w - i + 1 - k + 4 * MAXN) % MAXN];
  return y[0] * (-f * (f - 1) * (f - 2) / 6) + y[1] * ((f + 1) * (f - 1) * (f - 2) / 2) + y[2] * (-(f + 1) * f * (f - 2) / 2) + y[3] * ((f + 1) * f * (f - 1) / 6);
}
static double smooth(double x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
int main(int c, char **v) {
  Note N[256]; int n = 0; FILE *f = fopen(v[1], "r"); char line[256]; if (c > 3) { S ^= (unsigned long long)atoi(v[3]) * 2654435761ull; for (int i = 0; i < 20; i++) rnd(); }
  while (fgets(line, 256, f)) if (sscanf(line, "%lf %lf %lf %c %lf %lf %lf %lf", &N[n].t, &N[n].hz, &N[n].len, &N[n].how, &N[n].v, &N[n].from, &N[n].bend, &N[n].vib) == 8) n++;
  fclose(f);
  long total = (long)((N[n - 1].t + N[n - 1].len + 1.2) * FS); float *out = malloc((total / 4 + 8) * 4); long no = 0;
  static Line A, B;                                     // the string moves across and up-and-down: two loops, a hair apart
  int k = -1; double hz = N[0].hz, tens = 0, bx[3] = {0}, by[3] = {0}, lp1 = 0, dc = 0, dcx = 0, scrape = 0, pickx = 0.13, vibph = 0, nz = 0;
  double wc = 2 * M_PI * 3400 / FS, q = 1.5, al = sin(wc) / (2 * q), a0 = 1 + al, b0 = (1 - cos(wc)) / 2 / a0, a1 = -2 * cos(wc) / a0, a2 = (1 - al) / a0;   // the pickup and lead: rings a little at 3.4 kHz, dull above
  for (long i = 0; i < total; i++) {
    double t = (double)i / FS;
    while (k + 1 < n && t >= N[k + 1].t) { k++; pickx = 0.11 + 0.05 * rnd(); vibph = 0; }
    const Note *q_ = k >= 0 ? &N[k] : &N[0]; double u = t - q_->t, goal = q_->hz;
    if (k >= 0) {
      if (q_->from > 0) goal = q_->from * pow(q_->hz / q_->from, smooth(u / q_->bend));
      else if (u < 0.004 && k > 0) goal = N[k - 1].hz * pow(q_->hz / N[k - 1].hz, smooth(u / 0.004));       // the finger landing
      double vd = smooth((u - 0.16) / 0.25); vibph += 2 * M_PI * (5.3 + 0.3 * sin(t * 1.7)) / FS;
      goal *= pow(2, q_->vib * vd * (0.5 - 0.5 * cos(vibph)) / 1200);                                       // a finger can only push a note sharp
    }
    tens *= exp(-1.0 / (0.05 * FS)); hz = goal * pow(2, tens * 9 / 1200);                                   // a hard pluck starts a touch sharp
    // how much each trip keeps: the last moments before a picked note the pick rests on the string
    double keep = exp(-6.91 / (hz * (5.2 - 2.0 * smooth((hz - 300) / 500)))), tone = 0.16 + 0.00012 * hz;
    if (k + 1 < n && N[k + 1].how == 'p' && N[k + 1].t - t < 0.011) { keep *= 0.82; tone = 0.5; }
    if (k == n - 1 && u > q_->len) { keep *= 0.93; tone = 0.4; }
    // what sets it going: the pick (a push, then a snap), or a finger hitting or leaving the fret
    double push = 0;
    if (k >= 0) {
      double w = q_->how == 'p' ? 0.00085 - 0.0004 * q_->v : 0.0016, amp = q_->how == 'p' ? 0.35 + 0.65 * q_->v : q_->how == 'h' ? 0.2 * q_->v + 0.05 : q_->how == 'u' ? 0.24 * q_->v + 0.05 : 0.0;
      if (u < w) { push = amp * (u / w < 0.72 ? u / w / 0.72 : (1 - u / w) / 0.28); if (q_->how == 'p') { push *= 1 + 0.25 * (rnd() - 0.5); tens = fmax(tens, q_->v * smooth(u / w)); } }
      if (q_->how == 'p' && u < 0.006) push += 0.02 * q_->v * (rnd() - 0.5) * (1 - u / 0.006);               // pick scrape
      if (q_->how == 's' && u < q_->bend) { nz += 0.12 * ((rnd() - 0.5) - nz); push += 0.03 * nz; }
    }
    scrape = push;
    double s = 0; for (int p = 0; p < 2; p++) {
      Line *L = p ? &B : &A; double T = FS / (hz * (p ? 1.00045 : 1));
      double pole = exp(-2 * M_PI * (tone > 0.3 ? 2500 : 16000) / FS), delay = pole / (1 - pole);              // the treble loss, and the time it takes
      double back = tap(L, T - 1 - delay); L->lp = back * (1 - pole) + L->lp * pole;
      // the push goes both ways from the pick; the half that meets the bridge first comes back upside down
      double in = L->lp * keep * (p ? 0.99985 : 1) + scrape * (p ? 0.45 : 1.0);
      L->w = (L->w + 1) % MAXN; L->d[L->w] = in;
      // the pick's and the pickup's places: what is heard is the wave less its own echo off the bridge
      double at = L->d[L->w] - tap(L, T * 0.205), pk = tap(L, T * pickx) - tap(L, T * (pickx + 0.205));
      s += (p ? 0.4 : 1.0) * (at - 0.92 * pk);
    }
    double vel = s; vel += 0.22 * vel * fabs(vel);                                                         // the magnet pulls harder when the string is near
    bx[2] = bx[1]; bx[1] = bx[0]; bx[0] = vel; by[2] = by[1]; by[1] = by[0]; by[0] = b0 * (bx[0] + 2 * bx[1] + bx[2]) - a1 * by[1] - a2 * by[2];
    dc = by[0] - dcx + 0.99985 * dc; dcx = by[0];
    lp1 += 0.35 * (dc - lp1); if (i % 4 == 0) out[no++] = (float)(0.35 * lp1 + 0.00012 * (rnd() - 0.5) + 0.00006 * sin(2 * M_PI * 50 * t));
  }
  f = fopen(v[2], "wb"); fwrite(out, 4, no, f); fclose(f); printf("%d notes, %.1f s\n", n, no / 48000.0); return 0;
}
