"""How many changes of a history have an echo: in themselves, of something before them (a pair of files found at a distance), and simply of a change that was heard a little while ago; the last one beside the same history dealt anew within a season. And the rituals: runs of changes that hang together by found pairs."""
import sys,datetime as dt,collections; from found import *
def links(h,z,bands):
    """Of each change, the changes before it that it answers."""
    num=np.full(h["file"].max()+1,-1); num[h["file"]]=np.arange(h["N"]); rows=rows_of(h); K=len(rows); ans=[set() for _ in range(K)]
    for band in bands:
        a,b=num[z[f"{band}|a"]],num[z[f"{band}|b"]]
        if not len(a): continue
        call=collections.defaultdict(set)
        for i,j in zip(a,b):
            if i>=0 and j>=0: call[int(j)].add(int(i))
        x,lo,hi=clock(h,band); has=[set(r.tolist()) for r in rows]
        for k in range(K):
            want=set().union(*[call[f] for f in has[k] if f in call]) if any(f in call for f in has[k]) else None
            if not want: continue
            j=k-1
            while j>=0 and x[k]-x[j]<=hi:
                if x[k]-x[j]>lo and has[j]&want and any(call.get(f,frozenset())&has[j] for f in has[k]): ans[k].add(j)
                j-=1
    return ans
def again(rows,n):
    """Share of changes of two files or more that have two files in common with one of the last n changes, and share of all that have one."""
    two=one=of=0
    for k,r in enumerate(rows):
        s=set(r.tolist()); best=max((len(s.intersection(rows[j].tolist())) for j in range(max(0,k-n),k)),default=0); one+=best>0; of+=len(s)>1; two+=len(s)>1 and best>1
    return one/len(rows),two/max(1,of)
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,5000); z=np.load(f"out/found-{name}.npz"); K=len(h["t"]); rows=rows_of(h); num=np.full(h["file"].max()+1,-1); num[h["file"]]=np.arange(h["N"]); rng=np.random.default_rng(4)
    pairs=set(zip(num[z["same|a"]].tolist(),num[z["same|b"]].tolist())); same=np.array([any((a,b) in pairs for a in r.tolist() for b in r.tolist() if a<b) for r in rows]); N=h["all"]; line=[]
    layers=[("the next",["next"]),("+2 to 8 on",["next","2-3","4-8","9-20"]),("+10 min",["next","2-3","4-8","9-20","10 min"]),("+2 h",["next","2-3","4-8","9-20","10 min","2 h"]),("+a day or more",["next","2-3","4-8","9-20","10 min","2 h","day","week","month"])]; got={}
    for what,bands in layers: a=links(h,z,bands); got[what]=float(np.mean([len(x)>0 for x in a])*K/N)
    full=a; either=float((same|np.array([len(x)>0 for x in full])).sum()/N); d=rows_of({**h,**deal(h,season(h,"c256"),rng)}); rep={n:(*again(rows,n),*again(d,n)) for n in (1,3,8,20)}
    # the rituals: changes joined by answers, at most two hours apart
    root=list(range(K))
    def top(i):
        while root[i]!=i: root[i]=root[root[i]]; i=root[i]
        return i
    for k,s in enumerate(full):
        for j in s:
            if h["t"][k]-h["t"][j]<=2*HOUR or k-j<=8: root[top(k)]=top(j)
    runs=collections.defaultdict(list); [runs[top(k)].append(k) for k in range(K)]; runs=[r for r in runs.values() if len(r)>1]; runs.sort(key=len,reverse=True)
    res=dict(name=name,changes=N,same=float(same.sum()/N),across=got,either=either,repeat={str(n):v for n,v in rep.items()},runs=len(runs),runlen=float(np.median([len(r) for r in runs])) if runs else 0); json.dump(res,open(f"out/cover-{name}.json","w"))
    print(f"{name:16} itself {res['same']:.0%} | answers "+", ".join(f"{k} {v:.1%}" for k,v in got.items())+f" | runs {len(runs)} of {res['runlen']:.0f} | a file / two files of the last: "+", ".join(f"{n}: {v[0]:.0%} ({v[2]:.0%} dealt) / {v[1]:.0%} ({v[3]:.0%})" for n,v in rep.items()),flush=True)
