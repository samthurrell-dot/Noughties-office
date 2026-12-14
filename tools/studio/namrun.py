# Run a guitar signal recorded "direct" (no amp) through a Neural Amp Modeler capture of a real amp
# and cabinet. Usage:
#   namrun.py model.nam in.wav out.wav [input_gain_db]
# Each channel is processed on its own (a double-tracked part rendered hard left and right gives two
# separate takes through the amp, as two real recordings would).
# Needs: pip install torch soundfile numpy, and neural-amp-modeler==0.10.0 (pip install --no-deps is
# enough: only its model code is used). Newer releases (0.13+) cannot read these 0.5.0-format files.
# Captures (GPL v3): github.com/pelennor2170/NAM_models, the "-Cab" full-rig files by Phillipe P.
import sys, types, json, time
import importlib.util
# load only NAM's model code: its package start-up also loads the training window (tkinter)
_spec = importlib.util.find_spec('nam'); _pkg = types.ModuleType('nam'); _pkg.__path__ = list(_spec.submodule_search_locations); _pkg.__version__ = '0.10.0'; sys.modules['nam'] = _pkg
import numpy as np, soundfile as sf, torch
from nam.models.wavenet import WaveNet

def load(path):
    with open(path) as f: j = json.load(f)
    if j.get('architecture', 'WaveNet') != 'WaveNet': raise SystemExit(f'{path}: only WaveNet captures are handled')
    c = j['config']
    # 0.10.0 has no init_from_nam(): build the network from the file's config, then load its weights
    model = WaveNet(layers_configs=c['layers'], head_config=c.get('head'), head_scale=c['head_scale'], sample_rate=j.get('sample_rate', 48000))
    w = torch.tensor(j['weights'], dtype=torch.float32)
    model.import_weights(w)
    # check: the weights read back the same (the last number is the head scale)
    back = model._export_weights()
    assert len(back) == len(w) and np.allclose(back, w.numpy(), atol=1e-6), 'weights did not load as written'
    model.eval()
    return model, int(j.get('sample_rate') or 48000)

def run(model, x, block=48000 * 4):
    rf = model.receptive_field
    pad = np.concatenate([np.zeros(rf - 1, np.float32), x.astype(np.float32)])
    out = []
    with torch.no_grad():
        # in blocks, each carrying the receptive field before it, so there are no seams
        for i in range(0, len(x), block):
            seg = torch.from_numpy(pad[i:i + block + rf - 1])[None, :]
            out.append(model(seg, pad_start=False)[0].numpy())
    return np.concatenate(out)[:len(x)]

if __name__ == '__main__':
    mp, inp, outp = sys.argv[1:4]; gdb = float(sys.argv[4]) if len(sys.argv) > 4 else 0
    torch.set_num_threads(4)
    model, sr = load(mp)
    x, xsr = sf.read(inp, always_2d=True, dtype='float32')
    assert xsr == sr, f'resample first: model {sr}, file {xsr}'
    t = time.time(); y = np.stack([run(model, x[:, c] * 10 ** (gdb / 20)) for c in range(x.shape[1])], 1)
    sf.write(outp, y.astype(np.float32), sr)
    print(f'{x.shape[0] / sr:.1f}s of audio in {time.time() - t:.1f}s, peak in {np.abs(x).max() * 10 ** (gdb / 20):.2f} out {np.abs(y).max():.2f}')
