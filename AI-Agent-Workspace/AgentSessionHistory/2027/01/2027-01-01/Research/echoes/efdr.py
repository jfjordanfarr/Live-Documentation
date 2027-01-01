"""How many pairs pass a line at which data with nothing in it, by the same background, give one false in twenty: the line is drawn by dealing the history anew, not by a formula. Beside it the other background, in which every file keeps its own rhythm."""
import sys,time; from ladder import *
def hist(r): x=np.minimum(39.99,-np.log10(np.maximum(r["pall"],1e-300))); return np.histogram(x,bins=np.arange(0,40.01,.1))[0][::-1].cumsum()[::-1]
def line_at(real,fake,q=.05):
    ok=np.where((real>=5)&(fake<=q*real))[0]; return (ok[0]/10,int(real[ok[0]]),float(fake[ok[0]])) if len(ok) else (None,0,0.0)
if __name__=="__main__":
    draws=8
    for name in sys.argv[1:]:
        h=load(name,5000); rng=np.random.default_rng(3); out={}
        for band,far in [("same","c256"),("same","all"),("next","c256"),("next","all"),("2-3","c256"),("4-8","c256"),("9-20","c1024"),("10 min","t90"),("10 min","all"),("2 h","t90"),("2 h","all"),("day","t90"),("day","all"),("week","t365"),("week","all"),("month","t365")]:
            if far[0]=="t" and int(far[1:])*DAY>1.5*(h["t"][-1]-h["t"][0]): continue
            w=winof(h,band,far); real=hist(test(h,band,win=w)); rows=deal if band!="same" else slide
            dealt=np.mean([hist(test(h,band,win=w,**rows(h,w,rng))) for _ in range(draws)],0); slid=np.mean([hist(test(h,band,win=w,**slide(h,w,rng))) for _ in range(draws//2)],0); at,n,f=line_at(real,dealt); at2,n2,f2=line_at(real,slid)
            out[f"{band} {far}"]=dict(dealt=(at,n,f),slid=(at2,n2,f2),p3=[float(v[30]) for v in (real,dealt,slid)],p4=[float(v[40]) for v in (real,dealt,slid)],p6=[float(v[60]) for v in (real,dealt,slid)])
            print(f"{name:12} {band:7}{far:6} by dealing {n:6} at 1e-{at}   by sliding {n2:6} at 1e-{at2}    past 1e-3: {real[30]} / {dealt[30]:.1f} / {slid[30]:.1f}   1e-4: {real[40]} / {dealt[40]:.1f} / {slid[40]:.1f}   1e-6: {real[60]} / {dealt[60]:.1f} / {slid[60]:.1f}",flush=True)
        json.dump(out,open(f"out/efdr-{name}.json","w"))
