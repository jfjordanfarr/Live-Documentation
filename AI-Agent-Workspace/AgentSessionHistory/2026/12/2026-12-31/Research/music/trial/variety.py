"""How many different notes there really are: two to the entropy of the pitches, in ten seconds of the whole and of one building; how often a building repeats its last note; and how wide it goes."""
import json,sys,numpy as np
from carries import names
def eff(x): c=np.bincount(x).astype(float); c=c[c>0]/len(x); return 2**-(c*np.log2(c)).sum()
def go(d,ns=names,show=False):
    W=[];H=[];R=[];S=[];Z=[]
    for n in ns:
        p=json.load(open(f"{d}/{n}.json")); N=np.array(p["notes"]); N=N[np.argsort(N[:,0])]; q=np.round(N[:,1]*12).astype(int); q-=q.min(); t=N[:,0]; w=[];h=[];r=[];z=[]
        for a in np.arange(0,p["length"]-10,10):
            m=(t>=a)&(t<a+10)
            if m.sum()>=8: w.append(eff(q[m]))
        for b in np.unique(N[:,4]):
            m=N[:,4]==b
            if m.sum()<40: continue
            h.append(eff(q[m])); r.append(np.mean(np.diff(q[m])==0)); z.append(np.quantile(q[m],.9)-np.quantile(q[m],.1))
        W.append(np.mean(w)); H.append(np.median(h)); R.append(np.median(r)); S.append(np.quantile(q,.9)-np.quantile(q,.1)); Z.append(np.median(z))
    print(f"{d:18s} different notes in ten seconds {np.median(W):.1f} (from {min(W):.1f}) | of one building {np.median(H):.1f} (from {min(H):.1f}) | a building repeats its last note {np.median(R):.0%} (up to {max(R):.0%}) | width of the whole {np.median(S)/12:.1f} octaves, of a building {np.median(Z)/12:.1f}")
if __name__=="__main__":
    import os; ns=os.environ["ONLY"].split(",") if "ONLY" in os.environ else names; [go(d,ns) for d in sys.argv[1:]]
