"""The same pairs before four backgrounds, at one fixed line (one in ten thousand): what each calls an echo in the true history, and in the same history with its changes dealt anew within a season, where nothing comes soon after anything for a reason. And who made the changes that answer one another."""
import sys; from cover import *
name=sys.argv[1]; h=load(name,5000); rng=np.random.default_rng(21); N=h["N"]; n=np.bincount(h["ids"],minlength=N).astype(float); span=h["t"][-1]-h["t"][0]; K=len(h["t"]); empty={**h,**deal(h,season(h,"t90"),rng)}; line=[]
for band in ("10 min","2 h"):
    x,lo,hi=clock(h,band); everywhere=np.zeros(K,np.int64); res={}
    for what,win in (("even rates",None),("whole history",everywhere),("a season",season(h,"t90")),("16 times as wide",windows(x,hi))):
        out=[]
        for g in (h,empty):
            w=everywhere if win is None else win; cnt=returns(g["ptr"],g["ids"],x,w,lo,hi,N,REST*hi).astype(int); lam=np.outer(n,n).ravel()*(hi-max(0,lo))/span if win is None else expected(g["ptr"],g["ids"],x,w,lo,hi,N)[0]; cnt[np.arange(N)*(N+1)]=0; i=np.where(cnt>=3)[0]; out.append(int((poisson.sf(cnt[i]-1,np.maximum(lam[i],1e-6))<1e-4).sum()))
        res[what]=out
    line.append(f"{band}: "+", ".join(f"{k} {v[0]} ({v[1]} where there is nothing)" for k,v in res.items()))
z=np.load(f"out/found-{name}.npz"); a=links(h,z,["next","2-3","4-8","10 min","2 h"]); mine=[h["who"][k]==h["who"][j] for k,s in enumerate(a) for j in s if k-j==1]; base=np.mean(h["who"][1:]==h["who"][:-1]); print(f"{name:12} "+"\n             ".join(line)+f"\n             one person made both: {np.mean(mine) if mine else float('nan'):.0%} of {len(mine)} that answer the change before, {base:.0%} of all neighbours",flush=True)
