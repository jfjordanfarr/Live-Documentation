"""What the test misses: into a history dealt anew, in which there is nothing, twenty pairs are planted at each distance, each coming back so many times; how many are found, and how many that nobody planted."""
import sys; from found import *
def plant(h,rng,band,times,pairs=20,season="c256"):
    rows=[list(r) for r in rows_of(h)]; K=len(rows); n=np.bincount(h["ids"],minlength=h["N"]); pool=np.where((n>=3)&(n<=30))[0]; pick=rng.choice(pool,2*pairs,replace=False).reshape(-1,2); x,lo,hi=clock(h,band)
    for a,b in pick:
        done=0
        for _ in range(4000):
            if done==times: break
            j=int(rng.integers(0,K-1)); first=np.searchsorted(x,x[j]+lo,side="right"); first=max(first,j+1); last=np.searchsorted(x,x[j]+hi,side="right")
            if last<=first: continue
            k=int(rng.integers(first,last)); rows[j].append(a); rows[k].append(b); done+=1
    return {**h,**pack([np.unique(np.array(r,np.int32)) for r in rows])},pick
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,3000); rng=np.random.default_rng(7)
    for band in ("next","10 min","2 h","day","week"):
        line=[]
        for times in (3,4,6,8,12,20):
            base={**h,**deal(h,winof(h,band,SEASON[band]),rng)}; g,pick=plant(base,rng,band,times); v=find(g,rng,draws=3,bands={band:SEASON[band]})[band]; num={f:i for i,f in enumerate(h["file"])}; got={(num[a],num[b]) for a,b in zip(v["a"],v["b"])}; hit=sum((a,b) in got for a,b in pick); line.append(f"{times}x: {hit}/20, {len(got)-hit} not planted")
        print(f"{name:12} {band:7} "+"   ".join(line),flush=True)
