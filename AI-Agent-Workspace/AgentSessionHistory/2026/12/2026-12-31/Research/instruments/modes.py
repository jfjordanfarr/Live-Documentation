"""Measures struck and plucked notes: pitch, the partials that ring, how loud each is at the start and how soon it is gone, and the noise of the stroke."""
import sys,glob,os,json,re,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly,find_peaks
from math import gcd
R=48000
def load(p):
    r,x=wavfile.read(p); full={"int16":32768,"int32":2147483648}.get(str(x.dtype),1); x=x.astype(np.float64)/full
    if x.ndim>1: x=x.mean(1)
    if r!=R: g=gcd(R,r); x=resample_poly(x,R//g,r//g)
    # begins where it is struck
    e=np.abs(x); m=e.max(); i=int(np.argmax(e>0.06*m)); return x[max(0,i-48):]/m
def modes(x,top=14,long=1.2):
    n=int(min(len(x),long*R)); N=1<<17; w=np.hanning(2*n)[n:]; X=np.abs(np.fft.rfft(x[:n]*w,N)); f=np.fft.rfftfreq(N,1/R); db=20*np.log10(X+1e-9); m=db.max()
    pk,_=find_peaks(db,height=m-52,distance=int(14/(R/N)),prominence=9); pk=[k for k in pk if 40<f[k]<14000]; pk=sorted(pk,key=lambda k:-db[k])[:top]; out=[]
    for k in pk:
        fk=f[k]; h=max(256,int(4.5*R/max(fk,80))); h=min(h,4096); t=np.arange(len(x)); y=x*np.exp(-2j*np.pi*fk*t/R); c=np.convolve(y,np.hanning(h)/np.hanning(h).sum(),'same')[::64]; a=20*np.log10(2*np.abs(c)+1e-9); p=int(np.argmax(a[:int(0.15*R/64)+1])); 
        # from its loudest until it is thirty decibels down, or meets the noise
        floor=np.median(a[-max(8,len(a)//10):])+6; end=p+1
        while end<len(a) and a[end]>max(a[p]-30,floor): end+=1
        if end-p<5: continue
        s=np.polyfit(np.arange(end-p)*64/R,a[p:end],1); out.append((fk,a[p] if s[0]>-1 else s[1],-60/min(s[0],-0.5)))
    return sorted(out)
NOTE={n:i for i,n in enumerate(["C","Cs","D","Ds","E","F","Fs","G","Gs","A","As","B"])}
if __name__=="__main__":
    for name in sys.argv[1:]:
        for p in sorted(glob.glob(f"wav/{name}/*.wav")):
            x=load(p); ms=modes(x); 
            if not ms: print(os.path.basename(p),"-"); continue
            top=max(a for _,a,_ in ms); base=min((m for m in ms if m[1]>top-14),key=lambda m:m[0]); print(f"{os.path.basename(p)[:-4]:38s} {base[0]:7.1f}Hz "+" ".join(f"{f/base[0]:.2f}:{a-top:.0f}:{t:.2f}" for f,a,t in ms if a>top-42)[:230])
