"""Held to account: pairs learnt from the first half of a history, counted in the second, against what the same background expects there; beside them the same pairs in a second half that was dealt anew."""
import sys; from found import *
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,5000); K=len(h["t"]); h1,h2=half(h,0,K//2),half(h,K//2,K); rng=np.random.default_rng(9); num=np.full(h["file"].max()+1,-1); num[h["file"]]=np.arange(h["N"]); learnt=find(h1,rng,draws=3); res={}
    for band,v in learnt.items():
        if not len(v["a"]): continue
        i=num[v["a"]]*h["N"]+num[v["b"]]; w=winof(h2,band,SEASON[band]); T,L=counts(h2,band,w); g={**h2,**(deal(h2,w,rng) if band!="same" else slide(h2,w,rng))}; F,_=counts(g,band,w); _,near=counts(h2,band,winof(h2,band,"local")); T2,_=counts(h2,band,winof(h2,band,"local")); can=L[i]>0.05; j=i[can]
        res[band]=dict(learnt=len(i),could=len(j),came=float((T[j]>0).mean()) if len(j) else 0,empty=float((F[j]>0).mean()) if len(j) else 0,times=float(T[j].sum()/max(1e-9,L[j].sum())) if len(j) else 0,emptyTimes=float(F[j].sum()/max(1e-9,L[j].sum())) if len(j) else 0,near=float(T2[j].sum()/max(1e-9,near[j].sum())) if len(j) else 0)
    json.dump(res,open(f"out/halves-{name}.json","w")); print(f"{name:16}"+"  ".join(f"{b}: {v['learnt']} learnt, {v['could']} had the chance, {v['came']:.0%} came back ({v['empty']:.0%} dealt), {v['times']:.1f}x expected ({v['emptyTimes']:.1f}x dealt; {v['near']:.1f}x near)" for b,v in res.items()),flush=True)
