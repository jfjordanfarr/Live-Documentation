"""Is there a beat to be heard? Onset strength by place in the bar, and how regular the onsets are; and the spectrum of the rhythm (Levitin, Chordia and Menon 2012)."""
import json,sys,numpy as np
from carries import names
def onsets(p):
    N=np.array(p["notes"]); o=np.argsort(N[:,0]); return N[o]
def bar(p,B=16):
    N=onsets(p); prof=np.zeros(B); 
    for s,e,pu in zip(p["starts"],p["ends"],p["pulse"]):
        L=(e-s)/pu; m=(N[:,0]>=s-.05)&(N[:,0]<s+pu*(L-B)); x=(N[m,0]-s)/pu; k=np.round(x); near=np.abs(x-k)<.3; np.add.at(prof,(k[near].astype(int))%B,N[m][near,3]*(1+0*N[m][near,3]))
    return prof/prof.sum()
def regular(p,lags):
    "autocorrelation of the onset strength, in pulses, over whole phrases"
    N=onsets(p); r=[]
    for s,e,pu in zip(p["starts"],p["ends"],p["pulse"]):
        n=int((e-s)/pu*4)-16*4
        if n<96: continue
        x=np.zeros(n); k=((N[:,0]-s)/pu*4).round().astype(int); m=(k>=0)&(k<n); np.add.at(x,k[m],N[m,3]); x=np.convolve(x,[.25,.5,.25],"same"); x-=x.mean(); a=np.correlate(x,x,"full")[n-1:]; r.append([a[min(n-1,4*l)]/a[0]*n/max(1,n-4*l) for l in lags])
    return np.mean(r,0)
def beta(p):
    "slope of the spectrum of the onsets between 0.01 and 1 Hz: 0 is chance, 1 is one-over-f"
    from scipy.signal.windows import dpss
    t=np.sort(np.array(p["notes"])[:,0]); t=t[np.r_[True,np.diff(t)>.025]]; T=p["length"]; x=np.histogram(t,np.arange(0,T,.1))[0].astype(float); x-=x.mean(); w=dpss(len(x),2,3); S=np.mean([np.abs(np.fft.rfft(x*v))**2 for v in w],0); f=np.fft.rfftfreq(len(x),.1); m=(f>=.012)&(f<=1); return -np.polyfit(np.log10(f[m]),np.log10(S[m]),1)[0]
if __name__=="__main__":
    d=sys.argv[1]; L=[2,3,4,5,6,8,12,16]; print("place in the bar, share of loudness (even would be .062)"); A=[]
    for n in names:
        p=json.load(open(f"{d}/{n}.json")); b=bar(p); A.append(b); print(f"{n:16s}",np.round(b*100).astype(int)," comes again after",{l:round(float(x),2) for l,x in zip(L,regular(p,L))}," beta",round(beta(p),2))
    C=np.corrcoef(A); print("bars of two projects are alike by r =",round(float(np.median(C[np.triu_indices(17,1)])),2))
