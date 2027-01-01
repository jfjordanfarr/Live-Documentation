"""At each speed of the piece a beat is another stretch of the calendar: one change, a day, a week, a month. How much of a beat was heard in one of the last beats, against the same beats dealt anew within 64 of them? And how the chance that a file comes again falls off with the distance, over its own average."""
import sys; from exact import *
@njit(cache=True)
def seen(ptr,ids,n,N):
    """Of each beat, what share of its files came in one of the last n beats; how many pairs of files that came together there come together again."""
    last=np.full(N,-10**9,np.int64); K=len(ptr)-1; s=np.zeros(K)
    for k in range(K):
        c=0
        for p in range(ptr[k],ptr[k+1]): c+=k-last[ids[p]]<=n
        s[k]=c/max(1,ptr[k+1]-ptr[k])
        for p in range(ptr[k],ptr[k+1]): last[ids[p]]=k
    return s
def merge(h,sec):
    if not sec: return h
    cell=h["t"]//sec; rows=rows_of(h); cut=np.flatnonzero(np.diff(cell))+1; parts=np.split(np.arange(len(cell)),cut); return {**h,**pack([np.unique(np.concatenate([rows[k] for k in p])).astype(np.int32) for p in parts]),"t":np.array([h["t"][p[0]] for p in parts])}
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,10**6); rng=np.random.default_rng(6); out={}
    for what,sec in (("change",0),("day",DAY),("week",7*DAY),("month",int(30.4*DAY))):
        g=merge(h,sec); K=len(g["t"])
        if K<12: continue
        w=np.arange(K)//64; line=[]
        for n in (1,3,8):
            real=seen(g["ptr"],g["ids"],n,g["N"])[n:].mean(); fake=np.mean([seen(*(lambda d:(d["ptr"],d["ids"]))(deal(g,w,rng)),n,g["N"])[n:].mean() for _ in range(6)]); line.append((float(real),float(fake)))
        out[what]=dict(beats=K,line=line)
    # how the chance to come again falls off with the distance
    K=len(h["t"]); k=np.repeat(np.arange(K),np.diff(h["ptr"])); o=np.lexsort((k,h["ids"])); f=h["ids"][o]; kk=k[o]; n=np.bincount(h["ids"],minlength=h["N"]); edges=np.unique(np.round(2**np.arange(0,11.01,1)).astype(int)); got=np.zeros(len(edges)-1); base=(n*(n-1)/max(1,K)).sum()
    for step in range(1,400):
        same=f[step:]==f[:-step]; d=(kk[step:]-kk[:-step])[same]
        if not len(d): break
        got+=np.histogram(d,bins=edges)[0]
    rate=got/np.diff(edges)/base; ok=(rate>0)&(edges[1:]<K/8); slope=float(np.polyfit(np.log2(np.sqrt(edges[:-1]*edges[1:])[ok]),np.log2(rate[ok]),1)[0]); out["fall"]=dict(lags=edges[:-1].tolist(),over=rate.tolist(),slope=slope); json.dump(out,open(f"out/grains-{name}.json","w"))
    print(f"{name:16}"+"  ".join(f"{w} ({v['beats']}): "+", ".join(f"{a:.0%}/{b:.0%}" for a,b in v["line"]) for w,v in out.items() if w!="fall")+"   over its mean at 1,2,4..: "+" ".join(f"{r:.1f}" for r in rate)+f"  slope {slope:.2f}",flush=True)
