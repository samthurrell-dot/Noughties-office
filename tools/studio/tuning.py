# how far a recording is out of tune: the steady part's first harmonics, located to a fraction of a cent
import numpy as np, subprocess
def dec(p, sr=44100):
    return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
def cents_off(x, f0, sr=44100):
    """tuning of a recording against the expected f0, in cents (None if unclear); uses the steady part"""
    pk=np.abs(x).max()
    if pk<1e-4: return None
    env=np.convolve(np.abs(x),np.ones(2048)/2048,'same'); on=np.where(env>0.3*env.max())[0]
    if len(on)<sr*0.15: return None
    a=on[0]+int(0.08*sr); b=min(on[-1], a+int(1.0*sr))
    if b-a<int(0.12*sr): return None
    seg=x[a:b]*np.hanning(b-a); N=1<<20
    S=np.abs(np.fft.rfft(seg,N)); fr=np.fft.rfftfreq(N,1/sr); res=[]
    for h in range(1,6):
        t=h*f0
        if t>sr/2-500: break
        lo,hi=np.searchsorted(fr,[t*2**(-60/1200),t*2**(60/1200)])
        if hi-lo<3: continue
        i=lo+np.argmax(S[lo:hi])
        if 0<i<len(S)-1:
            y0,y1,y2=np.log(S[i-1:i+2]+1e-12); d=0.5*(y0-y2)/(y0-2*y1+y2)
        else: d=0
        f=(i+d)*sr/N; res.append((1200*np.log2(f/t), S[i]))
    if not res: return None
    res=sorted(res); w=np.array([r[1] for r in res]); c=np.array([r[0] for r in res])
    cw=np.cumsum(w); return float(c[np.searchsorted(cw,cw[-1]/2)])
