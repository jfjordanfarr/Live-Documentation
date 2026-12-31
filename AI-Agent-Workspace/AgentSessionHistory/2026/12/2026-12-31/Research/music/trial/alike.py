"""How alike the pieces are: between projects against within one."""
import sys, json, glob, os, numpy as np
from feats import *
d=sys.argv[1]; seg=float(sys.argv[2]) if len(sys.argv)>2 else 20
names=sorted(os.path.basename(x)[:-5] for x in glob.glob(d+"/*.json")); P={n:load(d,n) for n in names}
def table(cut):
    X=[];Y=[];keys=None
    for n in names:
        for a,b in cut(P[n]):
            f=feats(P[n],a,b)
            if f is None: continue
            keys=keys or list(f); X.append([f[k] for k in keys]); Y.append(n)
    return np.array(X),np.array(Y),keys
def scaled(X,Y):
    # each feature in units of how much it varies within one piece
    W=np.sqrt(np.mean([X[Y==n].var(0,ddof=1) for n in set(Y) if (Y==n).sum()>1],axis=0)); keep=W>1e-9; return X[:,keep]/W[keep],keep
end=lambda p:p["length"]-1.5
segs=lambda p:[(a,a+seg) for a in np.arange(0.5,end(p)-seg+1e-6,seg)]
halves=lambda p:[(0.5,end(p)/2),(end(p)/2,end(p))]
X,Y,keys=table(segs); Z,keep=scaled(X,Y); K=[k for k,x in zip(keys,keep) if x]
print(f"{d}: {len(names)} pieces, {len(X)} stretches of {seg:.0f} s, {len(K)} features")
# by group: variance between projects over variance within
F={}
for g,w in GROUP.items():
    idx=[i for i,k in enumerate(K) if k.startswith(g)]; 
    if not idx: print(f"  {w:22s} does not vary within a piece" ); continue
    M=np.array([Z[Y==n].mean(0) for n in names]); bet=M[:,idx].var(0,ddof=1); n0=len(X)/len(names); icc=np.maximum(0,(bet-1/n0))/(np.maximum(0,bet-1/n0)+1); F[g]=icc.mean(); print(f"  {w:22s} share of variance that belongs to the project: {icc.mean():.2f}   best: "+", ".join(f"{K[idx[j]]} {icc[j]:.2f}" for j in np.argsort(-icc)[:3]))
# distances with each group weighing the same
def dist(A,B):
    s=0;c=0
    for g in GROUP:
        idx=[i for i,k in enumerate(K) if k.startswith(g)]
        if idx: s=s+((A[idx]-B[idx])**2).mean(); c+=1
    return np.sqrt(s/c)
H,HY,_=table(halves); W=np.sqrt(np.mean([X[Y==n].var(0,ddof=1) for n in names],axis=0)); H=H[:,keep]/W[keep]; D=np.array([[dist(a,b) for b in H] for a in H]); own=[D[i,i+1] for i in range(0,len(H),2)]; other=[D[i,j] for i in range(len(H)) for j in range(len(H)) if HY[i]!=HY[j]]
np.fill_diagonal(D,9e9); hit=sum(HY[D[i].argmin()]==HY[i] for i in range(len(H)))
print(f"  halves: two halves of one piece {np.median(own):.2f} apart, halves of two pieces {np.median(other):.2f}; ratio {np.median(other)/np.median(own):.2f}; {hit} of {len(H)} halves find their own other half nearest (chance {len(H)/(len(H)-1):.1f})")
# which project is this stretch from: nearest middle of the others' stretches
ok=0; oks={n:0 for n in names}
for i in range(len(Z)):
    m=[(dist(Z[i],Z[(Y==n)&(np.arange(len(Z))!=i)].mean(0)),n) for n in names]; g=min(m)[1]; ok+=g==Y[i]; oks[Y[i]]+=g==Y[i]
print(f"  whose stretch is it: {ok/len(Z):.0%} right (chance {1/len(names):.0%})")
json.dump(dict(icc=F,own=float(np.median(own)),other=float(np.median(other)),hit=int(hit),halves=len(H),right=ok/len(Z)),open(d.rstrip('/')+f"-alike{seg:.0f}.json","w"))
