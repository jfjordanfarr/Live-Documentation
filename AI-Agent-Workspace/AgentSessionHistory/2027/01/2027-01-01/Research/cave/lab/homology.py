# Persistent homology of the files as points (alpha complex, counted over two), to ask whether it says more than the plain measures do.
import json,sys,numpy as np
from scipy.spatial import Delaunay
from itertools import combinations
from scipy.stats import spearmanr
def circum(P):
    A=2*(P[1:]-P[0]); b=(P[1:]**2).sum(1)-(P[0]**2).sum(); c=np.linalg.lstsq(A,b-A@P[0],rcond=None)[0]+P[0] if False else None
    M=P[1:]-P[0]; G=M@M.T; 
    try: l=np.linalg.solve(2*G,(M**2).sum(1))
    except np.linalg.LinAlgError: return P.mean(0),1e18
    c=P[0]+l@M; return c,((c-P[0])**2).sum()
def bars(P):
    T=Delaunay(P,qhull_options='QJ'); S={3:{tuple(sorted(s)) for s in T.simplices}}
    for d in (2,1,0): S[d]={f for s in S[d+1] for f in combinations(s,d+1)}
    val={}
    for d in (3,2,1):
        up={}
        if d<3:
            for s in S[d+1]:
                for f in combinations(s,d+1): up.setdefault(f,[]).append(s)
        for s in S[d]:
            c,r=circum(P[list(s)]); v=r
            if d<3:
                for t in up.get(s,()):
                    o=next(x for x in t if x not in s)
                    if ((P[o]-c)**2).sum()<r-1e-9: v=None; break
                if v is None: v=min(val[t] for t in up[s])
            val[s]=v
    for s in S[0]: val[s]=0.
    order=sorted(val,key=lambda s:(val[s],len(s),s)); idx={s:i for i,s in enumerate(order)}; low={}; out={1:[],2:[]}
    for j,s in enumerate(order):
        if len(s)==1: continue
        col={idx[f] for f in combinations(s,len(s)-1)}
        while col:
            m=max(col)
            if m in low: col^=low[m][1]
            else: low[m]=(j,col); d=len(order[m])-1; a,b=val[order[m]]**.5,val[s]**.5; 
            if m in low and low[m][0]==j:
                if d in out and b>a*1.02: out[d].append((a,b))
                break
    return out
rows=json.load(open(sys.argv[1])); res=[]
for r in rows:
    b=bars(np.array(r['pts'])); R=r['r']; v=max([y-x for x,y in b[2]],default=0)/R; loops=max([y-x for x,y in b[1]],default=0)/R; res.append((r['name'],r['n'],r['room'],v,loops,max([y for x,y in b[2]],default=0)/R))
for name in ['today','bowl','hollow','galleries']:
    q=[x for x in res if x[0]==name]; print(f"{name:10s} folders {len(q):3d}  plain room {np.mean([x[2] for x in q]):.2f}  longest void (H2) {np.mean([x[3] for x in q]):.2f}  void's size {np.mean([x[5] for x in q]):.2f}  longest loop (H1) {np.mean([x[4] for x in q]):.2f}")
a=np.array([[x[2],x[3],x[4],x[5]] for x in res]); print("rank correlation of plain room with the longest void %.2f, with the void's size %.2f, with the longest loop %.2f"%(spearmanr(a[:,0],a[:,1])[0],spearmanr(a[:,0],a[:,3])[0],spearmanr(a[:,0],a[:,2])[0]))
