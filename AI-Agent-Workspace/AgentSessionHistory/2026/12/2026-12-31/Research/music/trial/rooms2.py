"""Buildings of one project against the two halves of one building, by the same features as projects."""
import sys,warnings,numpy as np
from feats import *
from carries import names
warnings.filterwarnings("ignore")
def go(d,body=False):
    own=[];oth=[];hit=tot=0;ch=[]
    for n in names:
        p=load(d,n); L=p["length"]-1.5; F=[];Y=[]
        for h in range(len(p["houses"])):
            t=sorted(x[0] for x in p["notes"] if x[4]==h)
            if len(t)<60: continue
            mid=t[len(t)//2]; a=feats(p,t[0]-.01,mid,h); b=feats(p,mid,t[-1]+.01,h)
            if a and b: 
                B=p["bodies"][h] if p["bodies"] else dict(ring=1,high=1)
                for f in (a,b): f["bd_ring"]=np.log2(B["ring"]); f["bd_high"]=np.log2(B["high"])
                F+=[a,b]; Y+=[h,h]
        if len(F)<6: continue
        K=[k for k in F[0] if not k.startswith(("dn_notes","dn_onsets","pl"))]; X=np.array([[f[k] for k in K] for f in F]); W=np.sqrt(((X[0::2]-X[1::2])**2).mean(0)/2); W=np.where(W<1e-9,np.nan,W)
        ix={k:i for i,k in enumerate(K)}
        for k,u in (("bd_ring",.25),("bd_high",.5)): W[ix[k]]=u
        Z=X/W; G={g:[i for i,k in enumerate(K) if k.startswith(g) and np.isfinite(W[i])] for g in list(GROUP)+["bd"]}
        dist=lambda a,b:np.sqrt(np.mean([((a[i]-b[i])**2).mean() for g,i in G.items() if i and (g!="bd" or body)]))
        D=np.array([[dist(a,b) for b in Z] for a in Z]); own+=[D[i,i+1] for i in range(0,len(Z),2)]; oth+=[D[i,j] for i in range(len(Z)) for j in range(i) if Y[i]!=Y[j]]; np.fill_diagonal(D,9e9); hit+=sum(Y[D[i].argmin()]==Y[i] for i in range(len(Z))); tot+=len(Z); ch.append(1/(len(Z)-1))
    print(f"{d:16s} body {body}: two halves of one building {np.median(own):.2f} apart, two buildings {np.median(oth):.2f}, ratio {np.median(oth)/np.median(own):.2f}; {hit} of {tot} halves find their own ({hit/tot:.0%}, chance {np.mean(ch):.0%})")
go("out/v180/now"); go("out/v180/own"); go("out/v180/own",True)
