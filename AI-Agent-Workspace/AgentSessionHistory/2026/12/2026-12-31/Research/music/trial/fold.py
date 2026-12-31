"""What moving notes by whole octaves into a listener's range does to the seventeen pieces."""
import json,numpy as np
from carries import names
OV=[1,.5,.33,.21,.13,.08]
def rough(t,hz,l):
    rng=np.random.default_rng(1); num=den=0
    for i in rng.choice(len(t),min(200,len(t)),replace=False):
        j=slice(i+1,np.searchsorted(t,t[i]+.6)); 
        if j.stop<=j.start: continue
        a=l[i]*np.exp(-(t[j]-t[i])/.5)*l[j]; r=0
        for u,x in enumerate(OV):
            for v,y in enumerate(OV): f=hz[i]*(u+1); g=hz[j]*(v+1); m=np.minimum(f,g); z=.24/(.021*m+19)*np.abs(f-g); r=r+min(x,y)*(np.exp(-3.5*z)-np.exp(-5.75*z))
        num+=(r*a).sum(); den+=a.sum()
    return num/den
def single(p,h,lo,hi):
    f=41.7*2**p; k=np.where(f<lo*.999,np.ceil(np.log2(lo/f)-1e-9),0); f=f*2**k; k2=np.where(f>hi*1.001,-np.ceil(np.log2(f/hi)-1e-9),0); return p+k+k2
def whole(lo,hi,shift): return lambda p,h: p+np.array([shift[x] for x in h])
def go(lo,hi,how):
    R=[]
    for n in names:
        d=json.load(open(f"out/v180/now/{n}.json")); N=np.array(d["notes"]); N=N[np.argsort(N[:,0])]; p,h=N[:,1],N[:,4].astype(int); sh={}
        for x in np.unique(h):
            f=41.7*2**p[h==x]; q=np.quantile(f,.1); sh[x]=max(0,int(np.ceil(np.log2(lo/q)-1e-9))) if q<lo else 0
        F=(lambda p,h:single(p,h,lo,hi)) if how=="single" else (lambda p,h:p+np.array([sh.get(int(x),0) for x in h])) if how=="building" else (lambda p,h:p)
        P=F(p,h); f=41.7*2**P; same=diff=turn=pairs=0
        for s in d["meta"]["strokes"]:
            a=np.array(s["pitches"]); 
            if len(a)<2: continue
            b=F(a,np.full(len(a),s["house"])); g=np.sign(np.round(np.diff(a)*12)); e=np.sign(np.round(np.diff(b)*12)); m=g!=0; pairs+=m.sum(); same+=(m&(e==0)).sum(); turn+=(m&(e==-g)).sum()
        # files' notes in one building that were two and are one
        t0=t1=0
        for x in np.unique(h): a=np.unique(np.round(p[h==x]*12)); t0+=len(a); t1+=len(np.unique(np.round(F(a/12,np.full(len(a),x))*12)))
        R.append((np.mean(np.abs(P-p)>.01),same/max(1,pairs),turn/max(1,pairs),1-t1/t0,rough(N[:,0],f,N[:,3]),np.mean(f<lo*.99),np.mean(f>4000),np.mean(f>8000)))
    r=np.array(R); m=np.median(r,0); M=r.max(0); print(f"{how:9s} from {lo:4d} to {hi:5d} Hz: moved {m[0]:.0%} (most {M[0]:.0%}) | two notes of a figure become one {m[1]:.0%} | the figure turns over {m[2]:.0%} (most {M[2]:.0%}) | different notes lost in a building {m[3]:.0%} | roughness {m[4]:.3f} | still under {m[5]:.0%} | over 4 kHz {m[6]:.0%} (most {M[6]:.0%}), over 8 kHz {m[7]:.0%} (most {M[7]:.0%})")
import sys
for lo,hi in ((40,4200),(80,4200),(200,4200),(500,4200),(700,5400)): go(lo,hi,"single")
sys.exit()
for lo in (100,200,400): go(lo,99999,"building")
# equal loudness, ISO 226:2003
F=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500]; A=[.532,.506,.480,.455,.432,.409,.387,.367,.349,.330,.315,.301,.288,.276,.267,.259,.253,.250,.246,.244,.243,.243,.243,.242,.242,.245,.254,.271,.301]; U=[-31.6,-27.2,-23.0,-19.1,-15.9,-13.0,-10.3,-8.1,-6.2,-4.5,-3.1,-2.0,-1.1,-.4,0,.3,.5,0,-2.7,-4.1,-1.0,1.7,2.5,1.2,-2.1,-7.1,-11.2,-10.7,-3.1]; T=[78.5,68.7,59.5,51.1,44.0,37.5,31.5,26.5,22.1,17.9,14.4,11.4,8.6,6.2,4.4,3.0,2.2,2.4,3.5,1.7,-1.3,-4.2,-6.0,-5.4,-1.5,6.0,12.6,13.9,12.3]
def iso(L): return [10/a*np.log10(4.47e-3*(10**(.025*L)-1.15)+(.4*10**((t+u)/10-9))**a)-u+94 for a,u,t in zip(A,U,T)]
print("check at 1 kHz",round(iso(60)[17],1)); own=lambda f:20*np.log10((700/f)**.42 if f>700 else (160/f)**.3 if f<160 else 1)
for f in (41.7,83,125,200,500,1000,2000,4000): print(f,"Hz: the code gives",round(own(f)-own(500),1),"dB against 500 Hz; as loud needs at 40 phon",*[round(float(np.interp(np.log(f),np.log(F),iso(L))-np.interp(np.log(500),np.log(F),iso(L))),1) for L in (40,)],"at 60",round(float(np.interp(np.log(f),np.log(F),iso(60))-np.interp(np.log(500),np.log(F),iso(60))),1),"at 80",round(float(np.interp(np.log(f),np.log(F),iso(80))-np.interp(np.log(500),np.log(F),iso(80))),1))
