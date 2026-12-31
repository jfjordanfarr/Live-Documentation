import json,sys,numpy as np
from carries import names
from metre import regular
import os
if 'ONLY' in os.environ: names=os.environ['ONLY'].split(',')
OV=[1,.5,.33,.21,.13,.08]
def cost(d,ns=names):
    R=[];S=[];D=[];P=[];G=[]
    for n in ns:
        p=json.load(open(f"{d}/{n}.json")); N=np.array(p["notes"]); N=N[np.argsort(N[:,0])]; t=N[:,0]; hz=41.7*2**N[:,1]; rng=np.random.default_rng(1); num=0;den=0
        for i in rng.choice(len(N),min(250,len(N)),replace=False):
            j=slice(i+1,np.searchsorted(t,t[i]+.6)); 
            if j.stop<=j.start: continue
            a=N[i,3]*np.exp(-(t[j]-t[i])/.5)*N[j,3]; r=np.zeros(j.stop-j.start)
            for u,x in enumerate(OV):
                for v,y in enumerate(OV): f=hz[i]*(u+1); g=hz[j]*(v+1); m=np.minimum(f,g); z=.24/(.021*m+19)*np.abs(f-g); r+=min(x,y)*(np.exp(-3.5*z)-np.exp(-5.75*z))
            num+=(r*a).sum(); den+=a.sum()
        R.append(num/den); S.append(regular(p,[p.get("beat",4)])[0]); D.append(len(N)/p["length"]); P.append(len(p["starts"])/p["length"]*3600); G.append(np.percentile(N[:,3],95)/max(.01,np.percentile(N[:,3],5)))
    print(f"{d:18s} roughness {np.median(R):.3f} ({min(R):.3f} to {max(R):.3f}) | beat comes again {np.median(S):.2f} | notes a second {np.median(D):.1f} | phrases an hour {np.median(P):.0f}")
for d in sys.argv[1:]: cost(d)
