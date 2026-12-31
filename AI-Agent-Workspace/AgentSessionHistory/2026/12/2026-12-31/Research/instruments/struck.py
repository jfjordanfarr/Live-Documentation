"""Fits struck and plucked recordings by a few partials that each die away on their own, found one after another and then weighed together, and says what noise is left of the stroke."""
import sys,glob,os,json,re,numpy as np
from multiprocessing import Pool
from modes import load,NOTE,R
def hertz(p,shift):
    m=re.search(r"_([A-G]s?)(\d)(?:_|\.)",os.path.basename(p)); return 440*2**((NOTE[m[1]]+12*(int(m[2])+1+shift)-69)/12) if m else None
def decay(x,f):
    h=int(min(3000,max(300,6*R/f))); t=np.arange(len(x)); y=x*np.exp(-2j*np.pi*f*t/R); w=np.hanning(h); c=np.convolve(y,w/w.sum(),'same')[::48]; a=20*np.log10(np.abs(c)+1e-9); s=max(1,h//96); p=s+int(np.argmax(a[s:max(s+2,int(0.12*R/48))])); fl=np.median(a[-max(10,len(a)//8):])+5; e=p+1
    while e<len(a) and a[e]>max(a[p]-28,fl): e+=1
    if e-p<4: return 0.03
    k=np.polyfit(np.arange(e-p)*48/R,a[p:e],1)[0]; return float(np.clip(-60/min(k,-0.5),0.02,14))
def fit(x,f0,most):
    n=min(len(x),int(1.3*R)); y=x[:n].copy(); T=np.arange(n)/R; N=1<<18; w=np.hanning(int(0.9*R)); found=[]; first=y.copy()
    for _ in range(most):
        best=None
        for L in (int(0.9*R),int(0.12*R)):
            L=min(L,n); w=np.blackman(L); X=np.abs(np.fft.rfft(y[:L]*w,N))/w.sum(); f=np.fft.rfftfreq(N,1/R); X[(f<max(45,0.4*f0))|(f>15000)]=0
            for g,_ in found: X[np.abs(f-g)<max(25,0.07*g)]=0
            k=int(np.argmax(X)); s=X[k]*(1 if L>0.5*R else 0.55)
            if best is None or s>best[0]: best=(s,f[k])
        found.append((best[1],decay(y,best[1]))); B=np.stack([g for a,d in found for g in (np.exp(-6.9078*T/d)*np.cos(2*np.pi*a*T),np.exp(-6.9078*T/d)*np.sin(2*np.pi*a*T))],1); m=int(min(n,0.5*R)); c,*_=np.linalg.lstsq(B[:m],first[:m],rcond=None); y=first-B@c
    amp=np.hypot(c[0::2],c[1::2]); return [(f,float(a),d) for (f,d),a in zip(found,amp)],y
def one(a):
    p,shift,most=a; x=load(p); want=hertz(p,shift); ms,rest=fit(x,want or 300,most)
    if want is None: want=max(ms,key=lambda m:m[1]*m[2]**0.5)[0]
    ms=sorted(ms); base=min(ms,key=lambda m:abs(np.log2(m[0]/want))); top=max(m[1] for m in ms)
    e=rest[:int(0.04*R)]; E=np.sqrt((e**2).mean()); whole=np.sqrt((x[:int(0.04*R)]**2).mean()); S=np.abs(np.fft.rfft(e*np.hanning(2*len(e))[len(e):])); fr=np.fft.rfftfreq(len(e),1/R); cen=float((S*fr).sum()/S.sum())
    return os.path.basename(p)[:-4],base[0],[(m[0]/base[0],20*np.log10(m[1]/top),m[2]) for m in ms],20*np.log10(E/whole),cen
if __name__=="__main__":
    jobs=[]
    for spec in sys.argv[1:]:
        name,shift,most=spec.split(":"); jobs+= [(p,int(shift),int(most)) for p in sorted(glob.glob(f"wav/{name}/*.wav"))]
    with Pool(10) as pool: out=pool.map(one,jobs)
    json.dump([dict(file=j[0],name=n,hertz=h,modes=m,noise=z,centre=c) for j,(n,h,m,z,c) in zip(jobs,out)],open("struck-"+"-".join(s.split(":")[0] for s in sys.argv[1:])[:60]+".json","w"))
    for n,h,m,z,c in out: print(f"{n[-30:]:30s} {h:7.1f} rest{z:4.0f}dB@{c:5.0f} "+" ".join(f"{r:.2f}:{a:.0f}:{d:.2f}" for r,a,d in m if a>-40)[:185])
