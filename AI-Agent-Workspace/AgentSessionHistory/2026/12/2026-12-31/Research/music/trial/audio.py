"""The room, the filter and the limiter of instrument.ts, and what an ear gets."""
import numpy as np, scipy.signal as sg
def room(rate,seconds):
    n=int(np.ceil(seconds*rate)); rng=np.random.default_rng(7); out=np.zeros((n,2)); t=np.arange(n)/n; dark=0.06+0.5*(1-t)**3
    for c in range(2):
        r=rng.uniform(-1,1,n); h=0.0; d=np.empty(n)
        for i in range(n): h+=(r[i]-h)*dark[i]; d[i]=h
        out[:,c]=d*np.exp(-5.2*t)*np.minimum(1,np.arange(n)/(0.012*rate))
    p=np.sqrt((out**2).mean()); return out/p*0.00125*44100/rate
def shelf(x,rate): return x # nothing is taken off the top at bright 1
def limiter(x,rate,thr=-16,ratio=4,att=.006,rel=.25,knee=14):
    e=np.abs(x).max(1); lev=20*np.log10(np.maximum(e,1e-6)); over=lev-thr; g=np.where(over<-knee/2,0,np.where(over>knee/2,over*(1/ratio-1),(1/ratio-1)*(over+knee/2)**2/(2*knee)))
    step=32; gs=np.minimum.reduceat(g,np.arange(0,len(g),step)); s=np.empty(len(gs)); y=0; ka=np.exp(-step/rate/att); kr=np.exp(-step/rate/rel)
    for i,v in enumerate(gs): y=v+(y-v)*(ka if v<y else kr); s[i]=y
    return x*10**(np.interp(np.arange(len(x)),np.arange(len(gs))*step,s)/20)[:,None]
_R={}
def heard(x,rate,wet=True):
    if wet:
        if rate not in _R: _R[rate]=room(rate,3.2)
        s=sg.sosfilt(sg.butter(2,200,"high",fs=rate,output="sos"),x*0.42*0.95,axis=0); w=np.stack([sg.fftconvolve(s[:,c],_R[rate][:,c])[:len(x)] for c in (0,1)],1); x=x+w
    x=sg.sosfilt(sg.butter(2,38,"high",fs=rate,output="sos"),x*0.85,axis=0); return limiter(x,rate)
def a_weight(f): f=np.maximum(f,1); r=12194**2*f**4/((f**2+20.6**2)*np.sqrt((f**2+107.7**2)*(f**2+737.9**2))*(f**2+12194**2)); return 20*np.log10(r)+2
def lufsish(x,rate): # loudness as an ear weighs it (A), over what is not silence
    X=np.abs(sg.stft(x.mean(1),rate,nperseg=4096)[2])**2; f=np.fft.rfftfreq(4096,1/rate); p=(X*10**(a_weight(f)/10)[:,None]).sum(0); p=p[p>p.max()*1e-4]; return 10*np.log10(p.mean())
def load(path): return np.fromfile(path,"<f4").reshape(-1,2).astype(float)
def match(x,rate,to=-26.0):
    g=10**((to-lufsish(x,rate))/20); y=x*g; m=np.abs(y).max(); return y if m<.98 else y*.98/m
