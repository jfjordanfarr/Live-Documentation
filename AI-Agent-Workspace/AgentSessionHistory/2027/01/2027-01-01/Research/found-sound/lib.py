import numpy as np, soundfile as sf
from fractions import Fraction
from scipy.signal import resample_poly
R=44100
def load(p):
    x,r=sf.read(p,always_2d=True); x=x[:,int(np.argmax((x**2).sum(0)))]
    if r!=R: g=np.gcd(R,r); x=resample_poly(x,R//g,r//g)
    return x
def moved(x,semis):
    """As a tape that runs faster or slower: nothing but the one recording."""
    f=Fraction(2**(-semis/12)).limit_denominator(700); return x if f==1 else resample_poly(x,f.numerator,f.denominator)
def begins(x,back=.0015):
    e=np.abs(x); i=int(np.argmax(e>.05*e.max())); return x[max(0,i-int(back*R)):]
def fine(x,hz,cents=90,frm=.03,long=.6):
    """Where its own pitch really lies, near the one its name gives."""
    s=x[int(frm*R):int((frm+long)*R)]; s=s*np.hanning(len(s)); N=1<<19; X=np.abs(np.fft.rfft(s,N)); w=2**(cents/1200); best=None
    for k in (1,2,3):
        a,b=int(k*hz/w*N/R),int(k*hz*w*N/R)+1
        if b<len(X): j=a+int(np.argmax(X[a:b])); best=(X[j]/k,j*R/N/k) if best is None or X[j]/k>best[0]*1.5 else best
    return best[1]
def fade(y,n_in,n_out):
    y=y.copy(); a,b=min(len(y),n_in),min(len(y),n_out)
    if a>1: y[:a]*=.5-.5*np.cos(np.pi*np.arange(a)/a)
    if b>1: y[-b:]*=.5+.5*np.cos(np.pi*np.arange(b)/b)
    return y
def write(name,trial,given):
    """given: key -> (samples, the pitch its loudness is judged at)"""
    import json; index,parts,at={},[],0
    for k,(y,even) in given.items(): index[k]=[at,len(y),float(even)]; parts.append(np.asarray(y,np.float32)); at+=len(y)
    np.concatenate(parts).tofile(f"given-{name}-{trial}.f32"); json.dump(index,open(f"given-{name}-{trial}.json","w"))
