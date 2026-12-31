"""Could one say with eyes shut which building is being worked in? From the pitches of a few notes, learned in the first half and asked in the second; and by what else the buildings differ."""
import json,sys,numpy as np
from carries import names
import os
if 'ONLY' in os.environ: names=os.environ['ONLY'].split(',')
def go(d,k=4):
    acc=[];ch=[];ov=[];sep=[];body=[]; both=[]; per={}
    for n in names:
        p=json.load(open(f"{d}/{n}.json")); N=np.array(p["notes"]); N=N[np.argsort(N[:,0])]; half=p["length"]/2; H=[h for h in np.unique(N[:,4]) if (N[N[:,4]==h][:,0]<half).sum()>=30 and (N[N[:,4]==h][:,0]>=half).sum()>=12]
        if len(H)<3: continue
        prof={}; 
        for h in H:
            x=np.round(N[(N[:,4]==h)&(N[:,0]<half),1]*12).astype(int); c=np.bincount(np.clip(x,0,95),minlength=96)+0.0; c=np.convolve(c,[.1,.2,.4,.2,.1],"same")+.02; prof[h]=np.log(c/c.sum())
        a=[]
        for h in H:
            x=np.clip(np.round(N[(N[:,4]==h)&(N[:,0]>=half),1]*12).astype(int),0,95)
            for i in range(0,len(x)-k+1,k): s={g:prof[g][x[i:i+k]].sum() for g in H}; a.append(max(s,key=s.get)==h)
        w=np.mean(a); acc.append(w); ch.append(1/len(H)); per[n]=(w,len(H))
        B=p["bodies"]
        for i,g in enumerate(H):
            for h in H[:i]:
                o=np.minimum(np.exp(prof[g]),np.exp(prof[h])).sum(); ov.append(o); gm,hm=[np.median(N[N[:,4]==q,1])*12 for q in (g,h)]; r=abs(gm-hm)>=7; b=False
                if B: x,y=B[int(g)],B[int(h)]; b=abs(np.log2(x["ring"]/y["ring"]))>=.5 or abs(np.log2(x["high"]/y["high"]))>=1
                sep.append(r); body.append(b); both.append(r or b)
    print(f"{d:18s} which building, from {k} notes: {np.mean(acc):.0%} right (chance {np.mean(ch):.0%}) | registers overlap {np.mean(ov):.0%} | pairs a fifth or more apart {np.mean(sep):.0%} | of another body {np.mean(body):.0%} | either {np.mean(both):.0%} of {len(sep)} pairs"); return per
if __name__=="__main__":
    for d in sys.argv[1:]: per=go(d)
    print({k:f"{a:.0%} of {b}" for k,(a,b) in per.items()})
