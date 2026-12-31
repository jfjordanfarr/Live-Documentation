"""The two ends of a new connection as notes: how far apart, how they agree; and how many strings would sound at once."""
import json,numpy as np
from ties import *
AX=json.load(open("out/axis.json")); rng=np.random.default_rng(3)
OV=[1,.7,.45,.25,.12,.06]
def rough(f,g):
    s=0
    for u,x in enumerate(OV):
        for v,y in enumerate(OV): p,q=f*(u+1),g*(v+1); z=.24/(.021*np.minimum(p,q)+19)*np.abs(p-q); s=s+min(x,y)*(np.exp(-3.5*z)-np.exp(-5.75*z))
    return s
G={"inside":[],"across":[],"road":[],"any two files":[]}; ro={k:[] for k in G}; EI=[]; WK=[]; J={}; same=[]; inner=[]
for n in names:
    d,C,mv,at,ends,touch,sets,H=connections(n); P=dict(map(tuple,d["pitches"])); tl=np.array(AX[n]["180"]["told"]); o=np.argsort(tl[:,1],kind="stable"); ca,ha=tl[o,1]/864e5,np.maximum.accumulate(tl[o,0]); heard=lambda t:float(np.interp(t,ca,ha))
    pick=C if len(C)<3000 else [C[i] for i in rng.choice(len(C),3000,replace=False)]
    for r in pick:
        if r["f"] in P and r["t"] in P: a,b=P[r["f"]],P[r["t"]]; k="across" if r["cross"] else "inside"; G[k].append((b-a)*12); ro[k].append(rough(41.7*2**a,41.7*2**b))
    L=list(P.values()); x=rng.choice(L,(2000,2)); G["any two files"]+=list((x[:,1]-x[:,0])*12); ro["any two files"]+=list(rough(41.7*2**x[:,0],41.7*2**x[:,1]))
    roads=[r for r in C if r["road"] and r["k"] is not None]
    for r in roads: a,b=P[r["f"]],P[r["t"]]; G["road"].append((b-a)*12); ro["road"].append(rough(41.7*2**a,41.7*2**b))
    # one string for each change that opens roads, until either end of the first is touched
    by=defaultdict(list); [by[r["k"]].append(r) for r in roads]; S=[];W=[]
    for k,l in by.items():
        one=after(l[0],at,touch,sets)[0]; t0=heard(at[k]); t1=heard(at[one]) if one is not None else 1e9; S.append((t0,min(t1,t0+5),len(l))); W.append(min(5,(at[one]-at[k])*2.7/7) if one is not None else 5)
    g=np.arange(0,180,.1); c=sum(((g>=a)&(g<b)).astype(int) for a,b,_ in S) if S else np.zeros(1800); EI.append((len(roads),len(S),c.max(),np.mean(c>2),np.mean(c>0),np.median([b-a for a,b,_ in S]) if S else 0)); J[n]=[(round(a,2),round(b-a,2),m) for a,b,m in sorted(S)]
    print(f"{n:16s} roads {len(roads)}, changes that open one {len(S)}, most roads in one {max([m for *_,m in S],default=0)} | strings at once: most {c.max()}, more than two {np.mean(c>2):.1%} of the time, any {np.mean(c>0):.0%} | length middle {EI[-1][5]:.1f} s; in Weeks {np.median(W) if W else 0:.1f} s")
print()
for k,v in G.items():
    v=np.array(v); a=np.abs(v); ic=np.round(a).astype(int)%12; print(f"{k:14s} {len(v):6d} apart, semitones: middle {np.median(a):.0f}, a quarter under {np.quantile(a,.25):.0f}, over {np.quantile(a,.75):.0f} | same note {np.mean(a<.5):.0%}, within an octave {np.mean(a<=12):.0%} | the used one is lower {np.mean(v<-.5):.0%} | octave, fifth or fourth {np.mean(np.isin(ic,[0,5,7])):.0%} | rubs, middle {np.median(ro[k]):.3f}, mean {np.mean(ro[k]):.3f}")
json.dump(J,open("out/strings.json","w"))
