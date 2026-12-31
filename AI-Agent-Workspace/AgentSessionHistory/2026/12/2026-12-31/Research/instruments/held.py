"""Measures blown and bowed recordings: pitch and how it wanders, how loud each overtone is once the note stands, how it comes, and the noise between the overtones."""
import sys,glob,os,json,re,numpy as np
from multiprocessing import Pool
from modes import NOTE,R
from struck import hertz
import modes
def one(a):
    name,p,shift=a; import scipy.io.wavfile as W; from scipy.signal import resample_poly
    r,x=W.read(p); full={"int16":32768,"int32":2147483648}.get(str(x.dtype),1); x=x.astype(float)/full; x=x.mean(1) if x.ndim>1 else x
    if r!=R: x=resample_poly(x,R//np.gcd(R,r),r//np.gcd(R,r))
    e=np.sqrt(np.convolve(x**2,np.ones(960)/960,'same')); m=np.percentile(e,97); i=int(np.argmax(e>0.03*m)); x=x[max(0,i-480):]; e=e[max(0,i-480):]
    f0=hertz(p,shift); n=len(x); a0,b0=int(min(n*.25,1.0*R)),int(min(n*.75,3.0*R)); seg=x[a0:b0]; N=1<<18; X=np.abs(np.fft.rfft(seg*np.hanning(len(seg)),N)); f=np.fft.rfftfreq(N,1/R)
    best=max(np.linspace(f0*0.955,f0*1.047,161),key=lambda g:sum(np.log(1e-9+X[int(round(g*k*N/R))-6:int(round(g*k*N/R))+7].max()) for k in range(1,7))); f0=best
    H=int(min(30,14000//f0)); D=24; q=n//D*D; t=np.arange(q); w=np.hanning(max(5,int((3 if f0>150 else 4)*R/f0/D))); w/=w.sum(); env=[]
    for k in range(1,H+1): c=(x[:q]*np.exp(-2j*np.pi*k*f0*t/R)).reshape(-1,D).mean(1); env.append(np.convolve(c,w,'same')[::4])
    env=np.array(env); A=2*np.abs(env); mid=slice(a0//96,b0//96); lev=20*np.log10(np.sqrt((A[:,mid]**2).mean(1))+1e-9); lev-=lev.max()
    ph=np.unwrap(np.angle(env[0])); ft=f0+np.gradient(ph)*500/(2*np.pi); fm=ft[mid]; cents=1200*np.log2(np.clip(fm,f0*.8,f0*1.25)/np.median(fm)); z=np.abs(np.fft.rfft((cents-cents.mean())*np.hanning(len(cents)))); fz=np.fft.rfftfreq(len(cents),1/500); vb=fz[2+int(np.argmax(z[(fz<12)][2:]))]
    s=np.sqrt((A**2).sum(0)); s=s/np.percentile(s,95); t10,t50,t90=[int(np.argmax(s>q))*2 for q in (0.1,0.5,0.9)]
    # how bright it is while it comes, against once it stands: the level of the upper overtones when the whole is at half
    hi=np.sqrt((A[4:]**2).sum(0)); hs=hi/np.percentile(hi,95); h50=int(np.argmax(hs>0.5))*2
    keep=np.ones(len(f),bool)
    for k in range(1,int(R/2/f0)+1): keep[np.abs(f-k*f0)<max(18,0.33*f0*0.5)]=False
    P=X**2; tot=P.sum(); nb=[]
    for lo,hi_ in ((100,500),(500,1500),(1500,4000),(4000,10000)): b=(f>=lo)&(f<hi_); q=b&keep; nb.append(float(10*np.log10((P[q].mean()*b.sum() if q.any() else 1e-12)/tot+1e-12)))
    am=20*np.log10(s[mid]+1e-6)
    return dict(name=name,file=os.path.basename(p)[:-4],hertz=float(f0),lev=[round(float(v),1) for v in lev],cents=float(cents.std()),vib=float(vb),t=[t10,t50,t90],h50=h50,noise=nb,am=float(am.std()),peak=float(np.abs(x).max()))
if __name__=="__main__":
    jobs=[(s.split(":")[0],p,int(s.split(":")[1])) for s in sys.argv[1:] for p in sorted(glob.glob(f"wav/{s.split(':')[0]}/*.wav"))]
    with Pool(3) as pool: out=pool.map(one,jobs)
    json.dump(out,open("held-"+sys.argv[1].split(":")[0]+".json","w"))
    for o in out: print(f"{o['file'][-24:]:24s} {o['hertz']:6.1f} t{o['t']} hi{o['h50']} wander{o['cents']:4.0f}ct@{o['vib']:.1f} am{o['am']:.1f} noise{[round(v) for v in o['noise']]} "+" ".join(f"{v:.0f}" for v in o['lev'][:16]))
