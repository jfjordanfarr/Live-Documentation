"""What the histories have that differs between projects by more than within one. Stretches of 100 changes that follow one another, up to 14 a project."""
import json,sys,subprocess,datetime as dt,numpy as np
from collections import Counter
names="bedtools brain-simulator bugnet commons-lang dbatools grape json-net libuv nvda online-boutique prometheus requests ripgrep samtools t3code tsqlt utplsql".split()
def houses(d):
    at={f[0]:i for i,f in enumerate(d["files"])}; paths=d.get("paths") or [f[0] for f in d["files"]]; pl={p:i for i,p in enumerate(paths)}; H=np.full(len(paths),-1)
    def lay(f,h):
        for u in f["u"]:
            if isinstance(u[4],int): H[pl[d["files"][u[4]][0]]]=h
            else: lay(u[4],h)
    for h,s in enumerate(d["systems"]):
        if s.get("nest"): lay(s["nest"],h)
    kind=[None]*len(paths); used=np.zeros(len(paths)); nb=[set() for _ in paths]
    for i,f in enumerate(d["files"]): kind[pl[f[0]]]=f[1]
    for i,f in enumerate(d["files"]):
        for to in f[4]: used[pl[d["files"][to][0]]]+=1; nb[pl[f[0]]].add(pl[d["files"][to][0]]); nb[pl[d["files"][to][0]]].add(pl[f[0]])
    return H,kind,used,nb
def burst(g):
    g=np.asarray(g,float); s,m=g.std(),g.mean(); return (s-m)/(s+m) if s+m>0 else 0
def of(mo,H,kind,used,nb,came):
    f={}; at=np.array([m["at"] for m in mo])/864e5; g=np.diff(at); g=np.maximum(g,0)
    files=[m["came"]+m["changed"]+m["left"] for m in mo]; n=np.array([len(x) for x in files])
    day=np.floor(at).astype(int); wd=(day+3)%7; hr=((at%1)*24).astype(int)
    f["weekend share of changes"]=np.mean(wd>=5); hc=np.bincount(hr,minlength=24)/len(hr); f["hours of the day in use (entropy)"]=-(hc[hc>0]*np.log2(hc[hc>0])).sum()
    f["bursts in time (B)"]=burst(g); lg=np.log(1e-3+g); f["short pause follows short (M)"]=np.corrcoef(lg[1:],lg[:-1])[0,1] if len(lg)>3 else 0
    f["changes in one sitting"]=np.log2(len(mo)/(1+np.sum(g>8/24))); f["pace: changes a month"]=np.log2(len(mo)/max(1/30,(at[-1]-at[0])/30.4)); f["median pause within a sitting"]=np.log2(1+np.median(g[g<8/24])*1440) if np.any(g<8/24) else 0
    f["files in a change, middle"]=np.log2(np.median(n)); f["files in a change, spread"]=np.std(np.log2(n)); f["changes of one file"]=np.mean(n==1)
    ln=np.array([sum(m.get("lines") or [0]) for m in mo]); f["lines in a change, middle"]=np.log2(1+np.median(ln)); f["lines to a file"]=np.median(np.log2(1+ln/n))
    hs=[set(H[x][H[x]>=0]) if len(x) else set() for x in map(np.array,files)]; f["changes that cross buildings"]=np.mean([len(h)>1 for h in hs]); al=Counter(int(h) for x in files for h in H[np.array(x)] if h>=0); q=np.array(list(al.values()))/max(1,sum(al.values())); f["spread over buildings (entropy)"]=-(q*np.log2(q)).sum(); main=[Counter(H[np.array(x)]).most_common(1)[0][0] for x in files]; f["next change in the same building"]=np.mean(np.array(main[1:])==np.array(main[:-1]))
    s=[set(x) for x in files if len(x)<=60]; f["files shared with the change before"]=np.mean([len(a&b)/min(len(a),len(b)) for a,b in zip(s,s[1:])]) if len(s)>2 else 0
    c=Counter(x for a in s for x in a); v=np.sort(list(c.values()))[::-1]; f["touches that go to the busiest tenth"]=v[:max(1,len(v)//10)].sum()/v.sum(); f["files touched only once"]=np.mean(v==1)
    pr=Counter(); 
    for a in s:
        a=sorted(a)
        if len(a)<=20:
            for i in range(len(a)):
                for j in range(i+1,len(a)): pr[a[i],a[j]]+=1
    f["pairs that come back together"]=np.mean([v>1 for v in pr.values()]) if pr else 0
    k=Counter(kind[x] for a in files for x in a); t=sum(k.values()); f["share of tests"]=k["test"]/t; f["share of documents"]=k["document"]/t; f["share of code"]=k["implementation"]/t
    cd=[a for a in files if any(kind[x]=="implementation" for x in a)]; f["code that comes with a test"]=np.mean([any(kind[x]=="test" for x in a) for a in cd]) if cd else 0
    ages=[m["at"]/864e5-came[x] for m in mo for x in m["changed"] if x in came]; f["age of what is touched"]=np.log2(1+np.median(ages)) if ages else 0
    f["how much used what is touched is"]=np.mean([np.log2(1+used[x]) for a in files for x in a]); f["new files"]=sum(len(m["came"]) for m in mo)/t; f["files that leave"]=sum(len(m["left"]) for m in mo)/t
    tied=[np.mean([any(y in nb[x] for y in a if y!=x) for x in a]) for a in s if 1<len(a)<=30]; f["files in a change that use one another"]=np.mean(tied) if tied else 0
    return f
R={}
if __name__=="__main__":
    for n in names:
        d=json.load(open(f"data/{n}.json")); H,kind,used,nb=houses(d); mo=[m for m in d["moments"] if m["came"] or m["changed"] or m["left"]]; came={}
        for m in mo:
            for x in m["came"]+m["changed"]: came.setdefault(x,m["at"]/864e5)
        L=100; k=len(mo)//L; pick=np.unique(np.linspace(0,k-1,min(14,k)).astype(int)); R[n]=[of(mo[i*L:(i+1)*L],H,kind,used,nb,came) for i in pick]
    json.dump(R,open("out/carries.json","w")); keys=list(R["nvda"][0]); rows=[]
    for k in keys:
        g=[np.array([r[k] for r in R[n]]) for n in names]; W=np.mean([x.var(ddof=1) for x in g if len(x)>1]); m=np.array([x.mean() for x in g]); n0=np.mean([len(x) for x in g]); B=max(0,m.var(ddof=1)-W/n0); # how well can one stretch say which of two projects it is from
        auc=[]; 
        for i in range(17):
            for j in range(i): a,b=g[i],g[j]; u=np.mean(a[:,None]>b[None,:])+.5*np.mean(a[:,None]==b[None,:]); auc.append(max(u,1-u))
        rows.append((B/(B+W),np.mean(auc),k,m))
    rows.sort(key=lambda r:-r[0]); print("share  told  what                                      lowest ... highest project")
    for s,a,k,m in rows: o=np.argsort(m); print(f"{s:.2f}   {a:.2f}  {k:42s} {names[o[0]]} {m[o[0]]:.2f}, {names[o[1]]} {m[o[1]]:.2f} ... {np.median(m):.2f} ... {names[o[-2]]} {m[o[-2]]:.2f}, {names[o[-1]]} {m[o[-1]]:.2f}")
