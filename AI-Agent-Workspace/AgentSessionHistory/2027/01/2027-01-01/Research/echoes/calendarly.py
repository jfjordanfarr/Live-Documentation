"""What comes back by the calendar: is a file, or a pair of files that belong together, struck on one weekday, or near one day of the month, more than the work of its season was? And is there a distance of a day, a week, two weeks, a month at which a file comes again more than a little nearer and a little farther?"""
import sys; from found import *
from scipy.stats import binom
def locked(h,rows,N,cell,cells,win,rng,draws):
    """The largest share of its strokes that one weekday has, against the share that weekday has of all changes of the same season."""
    n=np.zeros((N,cells)); 
    for r,c in zip(rows,cell): n[r,c]+=1
    return n
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,5000); rng=np.random.default_rng(8); z=np.load(f"out/found-{name}.npz"); num=np.full(h["file"].max()+1,-1); num[h["file"]]=np.arange(h["N"]); names=json.load(open(D+name+".json"))["names"]; rows=rows_of(h); K=len(rows); win=season(h,"t90")
    at=[collections_ for collections_ in range(0)]; a,b=num[z["same|a"]],num[z["same|b"]]; keep=(a<b)&(a>=0); pairs=list(zip(a[keep].tolist(),b[keep].tolist())); where=[[] for _ in range(h["N"])]
    for k,r in enumerate(rows): [where[f].append(k) for f in r.tolist()]
    sets=[(names[h["file"][f]],np.array(w)) for f,w in enumerate(where)]+[(names[h["file"][x]]+" + "+names[h["file"][y]],np.intersect1d(where[x],where[y])) for x,y in pairs]
    for what,cell,cells in (("weekday",((h["t"]//DAY)+3)%7,7),("part of the month",np.minimum(5,((h["t"].astype("datetime64[s]").astype("datetime64[D]")-h["t"].astype("datetime64[s]").astype("datetime64[M]")).astype(int))//5),6)):
        W=win.max()+1; share=np.zeros((W,cells)); np.add.at(share,(win,cell),1); share/=np.maximum(1,share.sum(1,keepdims=True)); day=h["t"]//DAY
        def score(cell):
            best=[]
            for label,w in sets:
                _,i=np.unique(day[w],return_index=True); w=w[i]                # once a day
                if len(w)<8: best.append(0); continue
                got=np.bincount(cell[w],minlength=cells); p=share[win[w]].mean(0); best.append(-np.log10(np.maximum(1e-300,binom.sf(got-1,len(w),p)).min()*cells))
            return np.array(best)
        real=score(cell); fakes=[]
        for _ in range(3):                                                # days of one season change places, whole
            d,inv=np.unique(day,return_inverse=True); dw=win[np.searchsorted(day,d)]; o=np.lexsort((rng.random(len(d)),dw)); c=np.array([cell[np.searchsorted(day,x)] for x in d]); fakes.append(score(c[o][inv]))
        grid=np.arange(1,40,.1); R=np.array([(real>=g).sum() for g in grid]); F=np.array([np.mean([(f>=g).sum() for f in fakes]) for g in grid]); ok=np.where((R>=3)&(F<=.05*R))[0]; n=int(R[ok[0]]) if len(ok) else 0
        print(f"{name:14} {what:18} {len(sets)} things asked, {n} bound to it; the strongest: "+" | ".join(f"{sets[i][0]} {len(sets[i][1])}x 1e-{real[i]:.1f}" for i in np.argsort(-real)[:2]),flush=True)
