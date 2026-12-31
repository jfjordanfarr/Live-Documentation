"""New connections between files, from the steps of each history: how many, across what, how long until something happens to them."""
import json,sys,numpy as np
from collections import defaultdict,Counter
from bisect import bisect_right
from carries import names,houses
def connections(n):
    d=json.load(open(f"data/{n}.json")); H,kind,used,nb=houses(d); paths=d.get("paths") or [f[0] for f in d["files"]]; base=[p.rsplit("/",1)[-1] for p in paths]; D=d["days"]; M=d["moments"]; at=np.array([m["at"] for m in M])/864e5; ends=np.array([x["at"] for x in D])/864e5
    touch=defaultdict(list); sets=[set(m["came"])|set(m["changed"])|set(m["left"]) for m in M]
    for k,s in enumerate(sets):
        for f in s: touch[f].append(k)
    U={}; there=set(); out=[]; known={}; seen=set(); roads=set(); moved=0
    for i,x in enumerate(D):
        came,left=set(x["came"]),set(x["left"]); was={f:set(v) for f,v in U.items() if f in left}; old={}
        gone=defaultdict(list)
        for f in left: gone[base[f]].append(f)
        for f in came:
            g=gone.get(base[f],[])
            if len(g)==1: old[f]=g[0]   # one file of that name left and one came: it went to another folder
        ended=[]
        for f in left:
            for t in U.pop(f,()): ended.append((f,t))
        new=[]
        for f,*to in x["uses"]:
            to=set(to); b=U.get(f,set())
            for t in to-b: new.append((f,t))
            for t in b-to: ended.append((f,t))
            U[f]=to
        for c in ended:
            if c in known: known[c]["end"]=i
        for f,t in new:
            c=(f,t); o=(old.get(f,f),old.get(t,t))
            if i and o!=c and (o[1] in was.get(o[0],()) or o in seen and o[0] not in left): moved+=1; seen.add(c); continue
            r=dict(n=n,f=f,t=t,step=i,cross=H[f]!=H[t] and H[f]>=0 and H[t]>=0,a=int(H[f]),b=int(H[t]),born=(f in came)+2*(t in came),back=c in seen,end=None,road=False)
            if r["cross"] and (H[f],H[t]) not in roads: roads.add((H[f],H[t])); r["road"]=True
            seen.add(c); known[c]=r
            if i: out.append(r)
    # the change it came with: known only where one change alone touched the file in that step
    first=np.r_[0,np.searchsorted(at,ends,"right")]
    for r in out:
        lo,hi=first[r["step"]],first[r["step"]+1]; T=touch[r["f"]]; c=T[np.searchsorted(T,lo):np.searchsorted(T,hi)]; r["cand"]=len(c); r["k"]=c[0] if r["born"]&1 and c else (c[-1] if c else None)
    return d,out,moved,at,ends,touch,sets,H
def after(r,at,touch,sets):
    "days until either end is touched again, until both are in one change"
    k=r["k"]; 
    if k is None: return None
    a=touch[r["f"]]; b=touch[r["t"]]; x=[l[bisect_right(l,k)] if bisect_right(l,k)<len(l) else None for l in (a,b)]; x=[v for v in x if v is not None]; one=min(x) if x else None; B=set(b); two=next((v for v in a[bisect_right(a,k):] if v in B),None); return one,two
if __name__=="__main__":
    q=lambda v,p=(.1,.25,.5,.75,.9):np.round(np.quantile(v,p),1) if len(v) else []
    print("project            steps | new connections in all, a step with any (middle, 9 in 10, most) | between two files that were there | across buildings, first of their road | came back | went to another folder (left out) | changes that could have made it, middle")
    ALL=[]
    for n in names:
        d,C,mv,at,ends,touch,sets,H=connections(n); per=Counter(r["step"] for r in C); v=np.array(list(per.values())); cr=[r for r in C if r["cross"]]; ALL.append((n,C,at,ends,touch,sets)); print(f"{n:16s} {len(d['days']):4d} ({np.median(np.diff(ends)):.0f} d) | {len(C):6d}, {np.median(v):.0f}, {np.quantile(v,.9):.0f}, {v.max()} | {np.mean([r['born']==0 for r in C]):.0%} | {len(cr)} = {len(cr)/len(C):.0%}, {sum(r['road'] for r in cr)} | {np.mean([r['back'] for r in C]):.1%} | {mv} | {np.median([r['cand'] for r in C]):.0f}, alone {np.mean([r['cand']==1 for r in C]):.0%}")
    import pickle; pickle.dump([(n,C) for n,C,*_ in ALL],open("out/ties.pkl","wb"))
    print("\nin a change (the one that most likely made it): new connections, middle, 9 in 10, most | files they start from, middle, 9 in 10 | changes with any")
    for n,C,at,ends,touch,sets in ALL:
        c=Counter(); s=defaultdict(set); cc=Counter()
        for r in C:
            if r["k"] is not None: c[r["k"],r["a"]]+=1; s[r["k"],r["a"]].add(r["f"]); cc[r["k"]]+=r["cross"]
        v=np.array(list(c.values())); w=np.array([len(x) for x in s.values()]); y=np.array([x for x in cc.values() if x]); print(f"{n:16s} {np.median(v):.0f}, {np.quantile(v,.9):.0f}, {v.max()} | {np.median(w):.0f}, {np.quantile(w,.9):.0f} | {len({k for k,_ in c})/len(sets):.0%} of changes | crossing in a change that has any: {np.median(y) if len(y) else 0:.0f}, {np.quantile(y,.9) if len(y) else 0:.0f}, {y.max() if len(y) else 0}; changes with a crossing {len(y)}")
