"""Buildings that sound at once: how many, and whether one change, a road, or only chance has brought them together. And whether a system answers one it calls."""
import json,numpy as np
from collections import defaultdict
from carries import names,houses
rng=np.random.default_rng(6); tot=np.zeros(3); LIFT=[]; print("project          buildings sounding within one beat: middle, one in ten, most | struck at one place in different buildings: one change / a road between them / neither | answers in 3 days: road, no road, against chance")
for n in names:
    d=json.load(open(f"data/{n}.json")); H,kind,used,nb=houses(d); S=[s["name"] for s in d["systems"]]; at={s:i for i,s in enumerate(S)}; road=set()
    for r in d["roads"]:
        a,b=at.get(r["from"]),at.get(r["to"])
        if a is not None and b is not None: road.add((a,b))
    for i in range(len(H)):
        for j in nb[i]:
            if H[i]>=0 and H[j]>=0 and H[i]!=H[j]: pass
    fi={f[0]:i for i,f in enumerate(d["files"])}; paths=d.get("paths"); pl={p:i for i,p in enumerate(paths)}
    for f in d["files"]:
        a=H[pl[f[0]]]
        for to in f[4]:
            b=H[pl[d["files"][to][0]]]
            if a>=0 and b>=0 and a!=b: road.add((int(a),int(b)))
    p=json.load(open(f"out/v180/now/{n}.json")); N=np.array(p["notes"]); pu=np.median(p["pulse"]); t=N[:,0]; b=[len(set(N[(t>=x)&(t<x+4*pu),4])) for x in np.arange(.6,p["length"]-2,4*pu)]; b=np.array([x for x in b if x])
    st=defaultdict(list); 
    for s in p["meta"]["strokes"]: st[round(s["at"],3)].append(s)
    M=[set(m["came"]+m["changed"]+m["left"]) for m in d["moments"]]; same=ro=no=0
    # which changes touched both: by files
    byfile=defaultdict(set)
    for k,m in enumerate(M):
        for f in m: byfile[f].add(k)
    co=defaultdict(set)
    for k,m in enumerate(M):
        hs={int(H[f]) for f in m if H[f]>=0}
        if len(hs)>1:
            for a in hs:
                for c in hs:
                    if a<c: co[a,c].add(k)
    tk=np.array(p["slices"]); ats=np.array([m["at"] for m in d["moments"]]); days=np.array([x["at"] for x in d["days"]])
    for g in st.values():
        for i in range(len(g)):
            for j in range(i):
                a,c=sorted((g[i]["house"],g[j]["house"])); fa,fc=(g[i]["files"],g[j]["files"]); one=False
                if co.get((a,c)):
                    ka=set().union(*[byfile[f] for f in fa]); kc=set().union(*[byfile[f] for f in fc]); one=bool(ka&kc&co[a,c]) and len(g[i]["files"])+len(g[j]["files"])<400
                if one: same+=1
                elif (a,c) in road or (c,a) in road: ro+=1
                else: no+=1
    s=np.array([same,ro,no],float); tot+=s
    # a change in what is called, then one in what calls it within three days, against the same with the callers' days shifted
    lift={True:[],False:[]}; T=defaultdict(list)
    for m,k in zip(M,d["moments"]):
        hs={int(H[f]) for f in m if H[f]>=0}
        if len(hs)==1: T[hs.pop()].append(k["at"]/864e5)
    span=ats[-1]/864e5-ats[0]/864e5; act=[h for h in T if len(T[h])>=40]
    for a in act:
        for c in act:
            if a==c: continue
            x=np.sort(T[a]); y=np.sort(T[c]); f=lambda y:np.mean([(np.searchsorted(y,u+3)-np.searchsorted(y,u,"right"))>0 for u in x]); r=f(y); z=np.mean([f(np.sort(y+q)) for q in rng.choice([-28,-21,-14,14,21,28],3,replace=False)]); lift[(c,a) in road].append((r+.01)/(z+.01))
    L=[np.median(lift[v]) if lift[v] else np.nan for v in (True,False)]; LIFT.append(L); print(f"{n:16s} {np.median(b):.0f}, {np.quantile(b,.9):.0f}, {b.max()} | {np.round(s/max(1,s.sum())*100).astype(int)} % of {int(s.sum())} | {L[0]:.2f}, {L[1]:.2f}")
print("all",np.round(tot/tot.sum()*100)); print("middle lift: road",np.nanmedian([l[0] for l in LIFT]).round(2),"none",np.nanmedian([l[1] for l in LIFT]).round(2))
