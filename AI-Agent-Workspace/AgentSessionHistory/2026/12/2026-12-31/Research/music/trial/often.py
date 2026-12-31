import json,numpy as np
from eras import *
T=json.load(open("out/times.json")); rank=[[0,0] for _ in range(12)]; data={}
for n in names:
    d,H,st,came,left,moved,ats=series(n); P=[p for p in picked(n,ats) if p>0]; N=len(st); there=np.cumsum([len(x["came"])-len(x["left"]) for x in d["days"]]); share=st*np.sqrt(20+there)/(1.26*np.maximum(20,there)); data[n]=(st,came,left,P,share,np.array(T[n]["slices"]),there,ats)
    o=[]; gap=max(1,round(N/200))
    for s in np.argsort(-st[1:])+1:
        if all(abs(s-x)>gap for x in o): o.append(s)
        if len(o)==12: break
    for i,s in enumerate(o): rank[i][0]+=1; rank[i][1]+=any(abs(s-p)<=1 for p in P)
print("by rank, share at or beside a picked one:",[f"{b/a:.0%}" for a,b in rank])
def rule(th,sec,kind,verbose=False):
    A=B=0; cnt=[]; E=0; lines=[]
    for n in names:
        st,came,left,P,share,t,there,ats=data[n]; N=len(st); m=dict(share=share, usual=st/np.median(st[1:]), top=st/st[1:].max())[kind]; take=[]
        for s in np.argsort(-st[1:])+1:
            if m[s]<th: continue
            if t[s]<12 or t[s]>168: continue
            if all(abs(t[s]-t[x])>=sec for x in take): take.append(s)
        take.sort(); hit=[any(abs(s-p)<=1 for p in P) for s in take]; A+=len(take); B+=sum(hit); cnt.append(len(take)); E+=len(take)*len(set(q for p in P for q in (p-1,p,p+1) if 0<q<N))/(N-1)
        if verbose: print(f"  {n:16s} {len(take)}  "+", ".join(f"{dt.datetime.fromtimestamp(ats[s]/1000,dt.timezone.utc):%Y-%m}{'*' if h else ''} at {t[s]:.0f} s ({share[s]:.0%}, {'+' if came[s]>left[s] else '-'})" for s,h in zip(take,hit)))
    print(f"{kind}>{th} and {sec} s apart: {A} changes, {min(cnt)} to {max(cnt)}, middle {np.median(cnt):.0f} a project; right {B/A:.0%}, by chance {E/A:.0%}; none in {sum(c==0 for c in cnt)}")
for k,ths in dict(share=[.1,.15,.2,.25,.3,.4],usual=[3,4,5,6,8,10],top=[.3,.4,.5,.6,.7]).items():
    for th in ths: rule(th,20,k)
if __name__=="__main__": rule(.2,20,"share",True); rule(5,20,"usual",True)
