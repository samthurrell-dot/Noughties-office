# Mixes of one song in the style of each main Avenged Sevenfold album (22 Dec 2026, for Sam), from stems
# that render_long.py saves: kick, snare, kit (cymbals, toms, hats), bass, other (strings), rhythm
# (double-tracked drive guitar, through its amp), leadL, leadR (one player each side), clean.
#
# What each album is known for, from the credits and interviews (sources in docs/mix-styles.md), turned into
# settings by ear-less guesswork: these are starting points for Sam's ears, not measurements of the records.
#   Waking the Fallen (2003): produced by Andrew Murdock on a $30,000 budget; the band call it not the
#     best-produced record. Raw, mid-heavy, narrower, less low end, snare more natural and roomy.
#   City of Evil (2005): produced by Mudrock, mixed by Andy Wallace; long songs, traded solos, fast double
#     kick, strings and choir. Bright and loud, leads forward, clicky kick.
#   Avenged Sevenfold (2007): produced by the band, engineered by Fred Archambault and Dave Schiffman,
#     mixed by Andy Wallace, strings and orchestration. Polished, wide, fuller low end, orchestra up.
#   Nightmare (2010): produced by Mike Elizondo, mixed by Andy Wallace; dark concept record, heavier.
#     Darker top end, thicker low mids, bass fuller.
#   Hail to the King (2013): Elizondo, Wallace; "bare bones, riff-oriented", classic rock and metal
#     (Black Sabbath, Led Zeppelin). Roomy, thumping (not clicky) drums, mid-forward guitars, space.
#   The Stage (2016): Joe Barresi, mixed by Andy Wallace and Josh Wilbur, whole-song takes for a live feel,
#     praised for escaping the loudness war. Wide, natural, more dynamic, quieter master.
# Usage: from render_long.py, or mix_styles.py stems_dir out_dir [style ...]
import subprocess, sys, os
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_nam import room, rms, TMP, SR
import json
from measure import tone_width, BANDS, NAMES
# measured from Sam's CD rips (22 Dec 2026; measure.py, averages per album): tone and stereo width per band.
# Mixes with a target are matched to it after the stem settings below; the others stay as guesses.
TARGETS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'album_targets.json')))

STEMS = ['kick', 'snare', 'kit', 'bass', 'other', 'rhythm', 'leadL', 'leadR', 'clean']
EQ = lambda f, g, w=1.0: f'equalizer=f={f}:t=q:w={w}:g={g}'
HS = lambda f, g: f'highshelf=f={f}:g={g}'
LS = lambda f, g: f'lowshelf=f={f}:g={g}'
# per style: for each stem [filters, gain dB, room]; 'width' on the rhythm (side level); master filters and loudness
STYLES = {
  'sounding-the-seventh-trumpet': {
    'kick': [['highpass=f=50', EQ(4000, 4)], 0, 0], 'snare': [[EQ(250, 3), HS(6000, -1)], 0, 0.25], 'kit': [[EQ(3000, 2)], 0, 0.15],
    'bass': [['lowpass=f=3000'], -2, 0], 'other': [[], -3, 0], 'rhythm': [[EQ(120, -2), EQ(1000, 3, 0.8), 'lowpass=f=9000'], 0.5, 0],
    'leadL': [[EQ(1500, 2)], 0, 0], 'leadR': [[EQ(1500, 2)], 0, 0], 'clean': [[], 0, 0], 'width': 0.8,
    'master': ['highpass=f=40', 'acompressor=threshold=-18dB:ratio=3:attack=10:release=150:makeup=2'], 'lufs': -6.4},
  'waking-the-fallen': {
    'kick': [['highpass=f=50', EQ(4000, 4)], 0, 0], 'snare': [[EQ(250, 3), HS(6000, -1)], 0, 0.25], 'kit': [[EQ(3000, 2)], 0, 0.15],
    'bass': [['lowpass=f=3000'], -2, 0], 'other': [[], -3, 0], 'rhythm': [[EQ(120, -2), EQ(1000, 3, 0.8), 'lowpass=f=9000'], 0.5, 0],
    'leadL': [[EQ(1500, 2)], 0, 0], 'leadR': [[EQ(1500, 2)], 0, 0], 'clean': [[], 0, 0], 'width': 0.8,
    'master': ['highpass=f=40', 'acompressor=threshold=-18dB:ratio=3:attack=10:release=150:makeup=2'], 'lufs': -7.2},
  'city-of-evil': {
    'kick': [[EQ(60, 2), EQ(5000, 6)], 1, 0], 'snare': [[EQ(200, 2), EQ(5000, 3)], 0, 0.1], 'kit': [[HS(8000, 2)], 0, 0],
    'bass': [[], -1, 0], 'other': [[], 2, 0], 'rhythm': [[EQ(3000, 2), HS(6000, 1.5), 'lowpass=f=12000'], 0, 0],
    'leadL': [['aecho=1:1:330:0.15'], 2.5, 0.1], 'leadR': [['aecho=1:1:330:0.15'], 2.5, 0.1], 'clean': [[], 0, 0], 'width': 1.0,
    'master': ['acompressor=threshold=-20dB:ratio=4:attack=5:release=100:makeup=3'], 'lufs': -6.7},
  'avenged-sevenfold-2007': {
    'kick': [[EQ(60, 3), EQ(4000, 3)], 0.5, 0], 'snare': [[EQ(200, 3), EQ(6000, 2)], 0, 0.2], 'kit': [[HS(9000, 1.5)], 0, 0.05],
    'bass': [[EQ(100, 2)], 1, 0], 'other': [[], 3, 0.1], 'rhythm': [[EQ(100, 1), EQ(2500, -1)], 0, 0],
    'leadL': [[], 1, 0.05], 'leadR': [[], 1, 0.05], 'clean': [[], 0, 0], 'width': 1.2,
    'master': ['acompressor=threshold=-20dB:ratio=2.5:attack=10:release=150:makeup=2'], 'lufs': -8},
  'nightmare': {
    'kick': [[EQ(55, 3), EQ(3000, 2)], 0.5, 0], 'snare': [[EQ(180, 3), HS(8000, -2)], 0, 0.25], 'kit': [[HS(7000, -2)], -1, 0.1],
    'bass': [[EQ(120, 2)], 2, 0], 'other': [['lowpass=f=6000'], 2, 0.15], 'rhythm': [[EQ(400, 1.5), HS(5000, -3), 'lowpass=f=9000'], 0, 0],
    'leadL': [['lowpass=f=7000'], 0.5, 0.1], 'leadR': [['lowpass=f=7000'], 0.5, 0.1], 'clean': [[], 0, 0.1], 'width': 1.0,
    'master': [HS(8000, -2), 'acompressor=threshold=-20dB:ratio=3:attack=10:release=150:makeup=2'], 'lufs': -7.6},
  'hail-to-the-king': {
    'kick': [[EQ(70, 2), EQ(2500, 2)], 0, 0.1], 'snare': [[EQ(220, 3)], 0.5, 0.35], 'kit': [[], 1, 0.2],
    'bass': [[EQ(800, 2)], 1.5, 0], 'other': [[], 0, 0.1], 'rhythm': [[EQ(120, -1), EQ(800, 2.5, 0.8), HS(6000, -1.5)], 0, 0.05],
    'leadL': [[], 0, 0.1], 'leadR': [[], 0, 0.1], 'clean': [[], 0, 0.1], 'width': 0.95,
    'master': ['acompressor=threshold=-18dB:ratio=2:attack=20:release=200:makeup=1'], 'lufs': -10},
  'the-stage': {
    'kick': [[EQ(60, 2), EQ(4000, 2)], 0, 0.05], 'snare': [[EQ(200, 2), EQ(7000, 2)], 0, 0.2], 'kit': [[HS(10000, 2)], 0, 0.15],
    'bass': [[], 0.5, 0], 'other': [[], 1, 0.15], 'rhythm': [[EQ(100, 1)], 0, 0.05],
    'leadL': [[], 1, 0.2], 'leadR': [[], 1, 0.2], 'clean': [[], 0, 0.1], 'width': 1.25,
    'master': ['acompressor=threshold=-16dB:ratio=1.5:attack=30:release=250:makeup=1'], 'lufs': -12},
}

def ff(x, chain):
    if not chain: return x
    sf.write(f'{TMP}/st-in.wav', x, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/st-in.wav', '-af', ','.join(chain), '-c:a', 'pcm_f32le', f'{TMP}/st-out.wav'], check=True)
    y = sf.read(f'{TMP}/st-out.wav', dtype='float32')[0]
    return y[:len(x)] if len(y) >= len(x) else np.pad(y, [(0, len(x) - len(y)), (0, 0)])

def widen(x, side):
    m, s = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * side
    return np.stack([m + s, m - s], 1)

def curve(fr, gains):
    # a smooth gain curve through the band centres (log frequency), flat beyond the ends
    c = np.log10([np.sqrt(lo * hi) for lo, hi in BANDS])
    return 10 ** (np.interp(np.log10(np.maximum(fr, 1)), c, gains) / 20)

def match(mix, target, passes=3, most=6.0):
    # bends the mix's tone (mid) and stereo width (side, per band) towards an album's measured averages,
    # by at most `most` dB per band, using a zero-phase EQ on the whole song
    m, s = (mix[:, 0] + mix[:, 1]) / 2, (mix[:, 0] - mix[:, 1]) / 2
    gm = np.zeros(len(BANDS)); gs = np.zeros(len(BANDS))
    M, S = np.fft.rfft(m), np.fft.rfft(s); fr = np.fft.rfftfreq(len(m), 1 / SR)
    for _ in range(passes):
        y = np.stack([np.fft.irfft(M * curve(fr, gm), len(m)), np.fft.irfft(S * curve(fr, gs), len(m))], 1)
        tone, width = tone_width(np.stack([y[:, 0] + y[:, 1], y[:, 0] - y[:, 1]], 1).astype(np.float32))
        gm = np.clip(gm + [target['tone'][k] - tone[k] for k in NAMES], -most, most)
        # width: side level against mid; the mid change is already counted in the new mid level
        gs = np.clip(gs + [target['width'][k] - width[k] for k in NAMES], -most, most)
        gs[:2] = np.minimum(gs[:2], 0)   # keep the deep bass centred: never widen below 120 Hz (the rips' MP3 coding adds side there)
    m2, s2 = np.fft.irfft(M * curve(fr, gm), len(m)), np.fft.irfft(S * curve(fr, gs), len(m))
    print('  tone change dB', dict(zip(NAMES, np.round(gm, 1).tolist())), '\n  side change dB', dict(zip(NAMES, np.round(gs, 1).tolist())), flush=True)
    return np.stack([m2 + s2, m2 - s2], 1).astype(np.float32), gm, gs

def lufs_of(f):
    t = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(t[t.rfind('Summary:'):].split('I:')[1].split('LUFS')[0])

def master(mix, chain, lufs, out):
    # the bus chain, then gain into a limiter (ceiling -1 dBFS) until the song reaches its loudness; loud
    # records got there by limiting hard, so a loud target squashes the peaks as they did
    sf.write(f'{TMP}/st-mix.wav', mix, SR)
    pre = ','.join(chain) if chain else 'anull'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/st-mix.wav', '-af', pre, '-c:a', 'pcm_f32le', f'{TMP}/st-bus.wav'], check=True)
    g = lufs - lufs_of(f'{TMP}/st-bus.wav')
    for _ in range(4):
        af = f'volume={g:.2f}dB,alimiter=limit=0.89:attack=1:release=50:level=false,aresample=44100'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/st-bus.wav', '-af', af, '-c:a', 'pcm_f32le', f'{TMP}/st-lim.wav'], check=True)
        got = lufs_of(f'{TMP}/st-lim.wav')
        if abs(got - lufs) < 0.3: break
        g += lufs - got
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{TMP}/st-lim.wav', '-b:a', '192k', out], check=True)

def mix_style(stems, style, out):
    S = STYLES[style]; mix = None
    for k, x in stems.items():
        chain, gdb, wet = S.get(k, [[], 0, 0])
        y = ff(x, chain) * 10 ** (gdb / 20)
        # a little room keeps the level of the dry part (room() adds to it), so it reads as space, not as louder
        if wet: y = room(y, wet) * (rms(y) / (rms(room(y, wet)) + 1e-12))
        if k == 'rhythm' and S.get('width', 1) != 1: y = widen(y, S['width'])
        mix = y if mix is None else mix + y
    if style in TARGETS: mix = match(mix, TARGETS[style])[0]
    master(mix, S['master'], S['lufs'], out)
    print(style, '->', out, flush=True)

def load(d): return {k: sf.read(f'{d}/{k}.wav', dtype='float32')[0] for k in STEMS if os.path.exists(f'{d}/{k}.wav')}

if __name__ == '__main__':
    d, o = sys.argv[1], sys.argv[2]; os.makedirs(o, exist_ok=True)
    st = load(d)
    for s in (sys.argv[3:] or STYLES): mix_style(st, s, f'{o}/harbour-of-ashes-{s}.mp3')
