"""How far apart the pieces stand that the same histories make in other scales, by the steps that are heard, and how rough each is."""
import json,os,glob,numpy as np
from scales import rough,TIM
S=json.load(open("scalelist.json")); P="ripgrep requests libuv nvda grape tsqlt samtools online-boutique".split(); names=[k for k in S if all(os.path.exists(f"out/scales/{k.replace(' ','_')}/{p}.json") for p in P)]
def eff(x): c=np.unique(x,return_counts=True)[1]/len(x); return 2**-(c*np.log2(c)).sum()
grid=np.arange(0,605,5); H={};R={};V={};U={};M={}
for k in names:
    h=np.zeros(len(grid)); r=[];v=[];u=[];m=[]
    for p in P:
        d=json.load(open(f"out/scales/{k.replace(' ','_')}/{p}.json")); N=np.array(d["notes"]); N=N[np.argsort(N[:,0])]; t=N[:,0]; c=N[:,1]*1200; f=41.7*2**N[:,1]; g=np.zeros(len(grid)); rng=np.random.default_rng(5); num=den=0
        for i in rng.choice(len(t),min(500,len(t)),replace=False):
            j=slice(i+1,np.searchsorted(t,t[i]+.7)); q=np.abs(c[j]-c[i])%1200; q=np.minimum(q,1200-q); w=N[j,3]*N[i,3]; w=np.where(q<12,0,w); g+=(w[None]*np.exp(-.5*((grid[:,None]-q[None])/25)**2)).sum(1)
            a=w*np.exp(-(t[j]-t[i])/.5); num+=(rough(f[i],f[j],TIM["our plucked voice"])*N[j,3]*N[i,3]*np.exp(-(t[j]-t[i])/.5)).sum(); den+=(N[j,3]*N[i,3]*np.exp(-(t[j]-t[i])/.5)).sum()
        h+=g/g.sum(); r.append(num/den); pc=np.round((c%1200)/10)*10%1200; s=[x*100 for x in S[k]]; n=np.array([np.argmin([min(abs(y-z),1200-abs(y-z)) for z in s]) for y in pc]); u.append(eff(n)); v.append(np.mean([eff(np.round(c[(t>=a)&(t<a+10)]/20)) for a in np.arange(0,170,10) if ((t>=a)&(t<a+10)).sum()>8]))
        b=np.bincount(n,minlength=len(s))/len(n); m.append(b)
    H[k]=h/h.sum(); R[k]=np.median(r); V[k]=np.median(v); U[k]=np.median(u); M[k]=np.mean(m,0)
D=np.array([[.5*np.abs(H[a]-H[b]).sum() for b in names] for a in names]); base=R["as tuned"]
print("scale            rough  notes in use of  different in 10 s   distance from as tuned    share on each note")
for i,k in enumerate(names): print(f"{k:16s} {R[k]/base:5.2f}   {U[k]:.1f} of {len(S[k])}      {V[k]:5.1f}      {D[i,0]:.2f}   {np.round(M[k]*100).astype(int)}")
chosen=[0]
while len(chosen)<10:
    rest=[i for i in range(len(names)) if i not in chosen]; nx=max(rest,key=lambda i:min(D[i,j] for j in chosen)); print("next furthest:",names[nx],round(min(D[nx,j] for j in chosen),2)); chosen.append(nx)
near=sorted((D[i,j],names[i],names[j]) for i in range(len(names)) for j in range(i)); print("nearest pairs:",[(round(a,2),b,c) for a,b,c in near[:14]]); np.save("out/worldsD.npy",D); json.dump(names,open("out/worlds.json","w"))
# yardstick: how far apart two projects stand in one scale
def h1(k,p):
    d=json.load(open(f"out/scales/{k.replace(' ','_')}/{p}.json")); N=np.array(d["notes"]); N=N[np.argsort(N[:,0])]; t=N[:,0]; c=N[:,1]*1200; g=np.zeros(len(grid))
    for i in range(0,len(t),max(1,len(t)//400)): j=slice(i+1,np.searchsorted(t,t[i]+.7)); q=np.abs(c[j]-c[i])%1200; q=np.minimum(q,1200-q); w=np.where(q<12,0,N[j,3]*N[i,3]); g+=(w[None]*np.exp(-.5*((grid[:,None]-q[None])/25)**2)).sum(1)
    return g/g.sum()
A=[h1("as tuned",p) for p in P]; print("two projects in the present scale stand",round(float(np.median([.5*np.abs(a-b).sum() for i,a in enumerate(A) for b in A[:i]])),2),"apart")
