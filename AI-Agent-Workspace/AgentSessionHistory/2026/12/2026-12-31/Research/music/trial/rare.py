"""Rare events that could earn an accidental, and how often each project has one."""
import json,numpy as np
from carries import names,houses
from collections import Counter
print("project          changes | sleeper woken: file untouched for a quarter of the project's life so far (>=180 d), in a change of <=6 files | two old strangers of two buildings, never together, no tie | a file leaves in a change of <=6 | much-used file (top 1%) leaves")
rows=[]
for n in names:
    d=json.load(open(f"data/{n}.json")); H,kind,used,nb=houses(d); mo=d["moments"]; last={}; born={}; met=set(); a=b=c=e=0; t0=mo[0]["at"]; top=np.quantile(used[used>0],.99); per=Counter()
    for m in mo:
        t=m["at"]; F=m["came"]+m["changed"]+m["left"]; small=len(F)<=6; age=t-t0
        if small:
            w=[f for f in m["changed"] if f in last and t-last[f]>max(180*864e5,.25*age)]; a+=bool(w); 
            if w: per[(t-t0)//(31.6e9)]+=1
            old=[f for f in m["changed"] if f in born and t-born[f]>.25*age and age>90*864e5]
            b+=any(H[x]!=H[y] and (min(x,y),max(x,y)) not in met and y not in nb[x] for i,x in enumerate(old) for y in old[:i]); c+=bool(m["left"])
        e+=any(used[f]>=top for f in m["left"])
        if len(F)<=40:
            for i,x in enumerate(F):
                for y in F[:i]: met.add((min(x,y),max(x,y)))
        for f in F: last[f]=t; born.setdefault(f,t)
    N=len(mo); rows.append((a/N,b/N,c/N,e/N)); print(f"{n:16s} {N:6d} | {a:5d} {a/N:5.1%} | {b:5d} {b/N:5.1%} | {c:5d} {c/N:5.1%} | {e:4d} {e/N:5.1%}")
r=np.array(rows); print("middle",np.round(np.median(r,0)*100,1),"spread (max/min)",r.max(0)/np.maximum(1e-4,r.min(0)))
