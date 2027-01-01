"""Takes the beginning of a struck note apart into tones that each die away at their own rate, the strongest first, and says what is left: the true noise of the stroke."""
import sys,glob,json,os,numpy as np
from multiprocessing import Pool
from modes import load,R
def damped(f,d,n): t=np.arange(n)/R; return np.exp(-6.9078*t/d+2j*np.pi*f*t)
def take(x,many,n):
    """Greedy, each new tone fitted in pitch and decay, all strengths fitted again together at the end."""
    r=x[:n].copy(); out=[]; D=np.geomspace(.006,8,26); N=1<<15; fr=np.fft.rfftfreq(N,1/R)
    for _ in range(many):
        best=(0,0,0)
        for d in D[::5]:
            w=np.exp(-6.9078*np.arange(n)/R/d); X=np.abs(np.fft.rfft(r*w,N))/np.sqrt((w*w).sum()); X[(fr<50)|(fr>16000)]=0; k=int(np.argmax(X)); 
            if X[k]>best[0]: best=(X[k],fr[k],d)
        _,f,d=best; m=best[0]
        for df,dd in ((3,1.4),(1,1.2),(.3,1.1)):
            for _ in range(2):
                c=[(abs(np.vdot(damped(g,e,n),r))/np.sqrt((np.exp(-13.8156*np.arange(n)/R/e)).sum()),g,e) for g in (f-df,f,f+df) for e in (d/dd,d,d*dd)]; q=max(c); 
                if q[1]==f and q[2]==d: break
                _,f,d=q
        out.append((f,d)); B=np.stack([v for g,e in out for v in (damped(g,e,n).real,damped(g,e,n).imag)],1); c,*_=np.linalg.lstsq(B,x[:n],rcond=None); r=x[:n]-B@c
    a=np.hypot(c[0::2],c[1::2]); return sorted(((float(f),float(A),float(d)) for (f,d),A in zip(out,a))),r
def one(p):
    x=load(p); e=np.abs(x); i=int(np.argmax(e>.02*e.max())); x=x[max(0,i-20):]; n=min(len(x),int(.25*R)); x=x/np.abs(x).max(); m,r=take(x,int(os.environ.get("MANY",20)),n)
    db=lambda v:20*np.log10(np.sqrt((v**2).mean())+1e-9); ref=db(x[:int(.05*R)]); W=[(0,5),(5,10),(10,20),(20,40),(40,80),(80,160),(160,320)]
    return dict(file=os.path.basename(p),modes=m,rest=[round(db(r[int(a*R/1000):int(b*R/1000)])-ref,1) for a,b in W])
if __name__=="__main__":
    ps=[p for n in sys.argv[2:] for p in sorted(glob.glob(f"wav/{n}/*.wav"))]
    with Pool(8) as pool: out=pool.map(one,ps,chunksize=1)
    json.dump(out,open(sys.argv[1],"w"))
    for o in out: top=max(A for _,A,_ in o["modes"]); print(o["file"][-26:].ljust(26),"rest",o["rest"]," ".join(f"{f:.0f}:{20*np.log10(A/top):.0f}:{d*1000:.0f}" for f,A,d in o["modes"] if A>top*.02))
