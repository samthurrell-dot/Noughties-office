# WORK IN PROGRESS (14 Dec 2026): loads Neural Amp Modeler captures to run a direct guitar signal through a real amp model.
# Status: pip neural-amp-modeler 0.10.0 installed; the package start-up needs tkinter, so only nam.models is loaded.
# Not yet working: 0.10.0 has no init_from_nam(); build nam.models.wavenet.WaveNet from the .nam config and call import_weights().
# Captures used (GPL v3): github.com/pelennor2170/NAM_models, the "-Cab" full-rig files by Phillipe P (JVM, Bugera 333/6262).
# Run a guitar signal (WAV, recorded "direct") through a Neural Amp Modeler capture. Usage:
#   namrun.py model.nam in.wav out.wav [input_gain_db]
import sys, types, json, time
import importlib.util, os
# load only NAM's model code: its package start-up also loads the training window (tkinter), not here
_spec = importlib.util.find_spec('nam'); _pkg = types.ModuleType('nam'); _pkg.__path__ = list(_spec.submodule_search_locations); _pkg.__version__ = '0.10.0'; sys.modules['nam'] = _pkg
import numpy as np, soundfile as sf, torch
from nam.models import init_from_nam
def load(path):
    with open(path) as f: cfg = json.load(f)
    m = init_from_nam(cfg); m.eval(); return m, cfg.get('sample_rate', 48000)
def run(model, x, block=48000 * 4):
    out = []
    with torch.no_grad():
        # process in blocks, carrying the receptive field so there are no seams
        rf = getattr(model, 'receptive_field', 8192) or 8192
        pad = np.concatenate([np.zeros(rf - 1, np.float32), x.astype(np.float32)])
        for i in range(0, len(x), block):
            seg = torch.from_numpy(pad[i:i + block + rf - 1]).float()
            y = model(seg[None, :])[0] if True else None
            out.append(y.numpy()[-min(block, len(x) - i):])
    return np.concatenate(out)
if __name__ == '__main__':
    mp, inp, outp = sys.argv[1:4]; gdb = float(sys.argv[4]) if len(sys.argv) > 4 else 0
    torch.set_num_threads(2)
    model, sr = load(mp)
    x, xsr = sf.read(inp, always_2d=True)
    assert xsr == sr, f'resample first: model {sr}, file {xsr}'
    t = time.time(); y = np.stack([run(model, x[:, c] * 10 ** (gdb / 20)) for c in range(x.shape[1])], 1)
    sf.write(outp, y.astype(np.float32), sr)
    print(f'{x.shape[0] / sr:.1f}s of audio in {time.time() - t:.1f}s, peak in {np.abs(x).max():.2f} out {np.abs(y).max():.2f}')
