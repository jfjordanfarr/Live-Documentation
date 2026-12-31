"""How long until something happens to a new connection, in days and in heard seconds, and how well that would sort notes into plucked, short and held."""
import json,sys,numpy as np
from ties import *
T=json.load(open("out/times.json")); rng=np.random.default_rng(3); AX=json.load(open("out/axis.json"))
def share(v): v=np.array(v); return f"under 0.3 s {np.mean(v<.3):3.0%}, to 1.5 s {np.mean((v>=.3)&(v<1.5)):3.0%}, to 6 s {np.mean((v>=1.5)&(v<6)):3.0%}, longer {np.mean(v>=6):3.0%}"
R={k:[] for k in ("either","both","dropped","either road","both road","dropped road")}; HS={k:[] for k in ("either","both","dropped","either road","both road","weeks either road","clean")}; never={k:[] for k in R}; within=[]; iq=[]; base=[]; ROAD=[]
print("project          either end touched again: days, quarter middle three quarters; never | both in one change; never | dropped or an end leaves; never")
for n in names:
    d,C,mv,at,ends,touch,sets,H=connections(n); tl=np.array(AX[n]["180"]["told"]); o=np.argsort(tl[:,1],kind="stable"); ca,ha=tl[o,1]/864e5,np.maximum.accumulate(tl[o,0]); heard=lambda t:np.interp(t,ca,ha); last=at[-1]
    pick=C if len(C)<6000 else [C[i] for i in sorted(set(rng.choice(len(C),6000,replace=False).tolist())|{i for i,r in enumerate(C) if r["road"]})]; e=[];b=[];dr=[]; ne=nb=nd=0; E=[];B=[];rd=[]
    for r in pick:
        x=after(r,at,touch,sets)
        if x is None: continue
        t0=at[r["k"]]; one,two=x; s="" if not r["road"] else " road"
        def put(k,t):
            if t is None: never[k].append(1); HS.setdefault(k,[]).append(99.); return None
            never[k].append(0); R[k].append(t-t0); HS.setdefault(k,[]).append(float(heard(t)-heard(t0))); return t-t0
        v1=put("either",None if one is None else at[one]); v2=put("both",None if two is None else at[two]); v3=put("dropped",None if r["end"] is None else (ends[r["end"]]+ends[max(0,r["end"]-1)])/2)
        if r["cand"]==1: HS["clean"].append(99. if one is None else float(heard(at[one])-heard(t0)))
        if r["road"]:
            put("either road",None if one is None else at[one]); put("both road",None if two is None else at[two]); put("dropped road",None if r["end"] is None else (ends[r["end"]]+ends[max(0,r["end"]-1)])/2); ROAD.append((n,float(heard(t0)),r["step"])); HS["weeks either road"].append(99. if one is None else (at[one]-t0)*2.7/7)
        e.append(v1);b.append(v2);dr.append(v3)
    f=lambda l:(np.round(np.quantile([x for x in l if x is not None],[.25,.5,.75]),1) if any(x is not None for x in l) else "-",f"{np.mean([x is None for x in l]):.0%}"); E,B,Dr=f(e),f(b),f(dr); print(f"{n:16s} {E[0]}; {E[1]} | {B[0]}; {B[1]} | {Dr[0]}; {Dr[1]}"); w=[x for x in e if x]; within.append(np.log2(np.array(w)).std())
print("\nin the three minutes of now, by what is counted")
for k,v in HS.items(): print(f"{k:20s} {len(v):6d}  {share(v)}")
print("never:",{k:f"{np.mean(v):.0%}" for k,v in never.items()})
import collections
c=collections.defaultdict(list)
for n,t,s in ROAD: c[n].append((t,s))
print("first connections of a road: number; moments they fall in; in seconds between those, middle")
for n in names:
    if n in c: s=sorted(set(round(t,1) for t,_ in c[n])); print(f"  {n:16s} {len(c[n])}; {len(s)}; {np.median(np.diff(s)) if len(s)>1 else 0:.1f} s")
json.dump(ROAD,open("out/roads.json","w"))
