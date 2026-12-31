"""How much any two notes of a scale rub, struck together, by the overtones of what is struck; and on the seventeen pieces, with what really sounds together."""
import json,sys,numpy as np
from carries import names
C=lambda *x:[float(v) for v in x]
SC={"as tuned, seven: 0 2 3 5 7 9 10":C(0,200,300,500,700,900,1000),"its five = yo = 0 2 5 7 9":C(0,200,500,700,900),"minor five 0 3 5 7 10":C(0,300,500,700,1000),"akebono 0 2 3 7 9":C(0,200,300,700,900),"hirajoshi 0 2 3 7 8":C(0,200,300,700,800),"in 0 1 5 7 8":C(0,100,500,700,800),"slendro, measured mean":C(0,231,474,717,955),"pelog, measured mean":C(0,120,258,539,675,785,943),"mbira, one measured":C(0,162,343,516,684,852,1030),"five equal steps":C(0,240,480,720,960),"seven equal steps":[i*1200/7 for i in range(7)],"twelve":[100.*i for i in range(12)]}
TIM={"our pure voice":([1,2,3,4,5,6],[1,.06,.04,.025,.016,.01]),"our plucked voice":([1,2,3,4,5,6],[1,.5,.33,.21,.13,.08]),"a plain bar":([1,2.76,5.40],[1,.4,.2]),"a tuned bar":([1,4,10],[1,.25,.08])}
def rough(f,g,T):
    s=0; m,a=T
    for u,x in zip(m,a):
        for v,y in zip(m,a): p,q=f*u,g*v; z=.24/(.021*np.minimum(p,q)+19)*np.abs(p-q); s=s+min(x,y)*(np.exp(-3.5*z)-np.exp(-5.75*z))
    return s
def pairs(sc,T,lo=175.,oct=2):
    f=np.array([lo*2**(o+c/1200) for o in range(oct) for c in sc]); i,j=np.triu_indices(len(f),1); near=np.abs(np.log2(f[i]/f[j]))<=1.001; r=rough(f[i][near],f[j][near],T); return r.mean(),r.max(),np.mean(np.abs(1200*np.log2(f[i][near]/f[j][near]))<=130)
def snapped(n,sc):
    p=json.load(open(f"out/v180/now/{n}.json")); N=np.array(p["notes"]); N=N[np.argsort(N[:,0])]; c=N[:,1]*1200; grid=np.array(sorted(o*1200+s for o in range(-1,9) for s in sc)); k=np.abs(c[:,None]-grid[None]).argmin(1); return N[:,0],grid[k],N[:,3]
def inpiece(sc,T,ring):
    out=[]
    for n in names:
        t,c,a=snapped(n,sc); f=41.7*2**(c/1200); rng=np.random.default_rng(3); num=0; den=0
        for i in rng.choice(len(t),min(200,len(t)),replace=False):
            e=np.searchsorted(t,t[i]+3*ring); j=slice(i+1,e); ov=ring/2*np.exp(-(t[j]-t[i])/ring); num+=(rough(f[i],f[j],T)*a[i]*a[j]*ov).sum(); den+=a[i]**2*ring/2
        out.append(num/den)
    return np.median(out)
if __name__=="__main__":
    print("any two notes within an octave, over two octaves from 175 Hz; mean roughness (as tuned, plucked = 1), and share of pairs a semitone or less apart"); base=pairs(SC["as tuned, seven: 0 2 3 5 7 9 10"],TIM["our plucked voice"])[0]
    for k,s in SC.items(): print(f"{k:36s}"+"  ".join(f"{t[4:]}: {pairs(s,T)[0]/base:.2f}" for t,T in TIM.items())+f"   semitone pairs {pairs(s,TIM['a plain bar'])[2]:.0%}")
    print("on the seventeen pieces: what rubs in all that sounds at once, by scale and by how long a note rings (as tuned = 1)"); ref=None
    for k in list(SC)[:10]:
        r=[inpiece(SC[k],TIM["our plucked voice"],q) for q in (1.7,.9,.24)]+[inpiece(SC[k],TIM["a tuned bar"],.24)]; ref=ref or r[1]; print(f"{k:36s} rings 1.7 s {r[0]/ref:.2f}, 0.9 s {r[1]/ref:.2f}, 0.24 s {r[2]/ref:.2f}; tuned wooden bar, 0.24 s {r[3]/ref:.2f}",flush=True)
