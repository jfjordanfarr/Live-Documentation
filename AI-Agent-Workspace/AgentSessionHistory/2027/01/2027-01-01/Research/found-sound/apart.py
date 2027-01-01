"""By a machine and no ear: how many notes stand out from all the others when they begin, and how many files are known again by their sound alone."""
import sys,json,numpy as np
from multiprocessing import Pool
R=44100; N=4096; f=np.fft.rfftfreq(N,1/R); ERB=21.4*np.log10(1+.00437*f); B=np.minimum(ERB.astype(int),38); WIN=np.hanning(N); A=np.zeros((39,len(f))); A[B,np.arange(len(f))]=1; A=A[:38]; A[:,:2]=0
SP=np.array([[1 if b==c else 10**(-(1.0 if b>c else 2.5)*abs(b-c)) if -1<=c-b<=3 else 0 for c in range(38)] for b in range(38)])
pw=lambda x:SP@(A@(np.abs(np.fft.rfft(x*WIN))**2))
edges=[(0,.06),(.06,.14),(.14,.3),(.3,.6)]; Nf=8192; ff=np.fft.rfftfreq(Nf,1/R); P=np.geomspace(60,12000,62); F=np.array([(ff>=P[i])&(ff<P[i+2]) for i in range(60)]).astype(float); F/=np.maximum(1,F.sum(1,keepdims=True))
def like(t):
    rows=[]
    for a,b in edges:
        s=t[int(a*R):int(b*R)]; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),max(Nf,len(s))))[:] if len(s)>200 else np.zeros(Nf//2+1)
        if len(X)!=Nf//2+1: s=s[:Nf]; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),Nf))
        rows.append(10*np.log10(F@X**2+1e-12))
    m=np.array(rows); return np.maximum(m-m.max(),-45)
def one(a):
    name,trial=a; E=json.load(open(f"heard-{name}-{trial}.json")); T=np.fromfile(f"heard-{name}-{trial}.f32",np.float32); n=int(max(e[0] for e in E)*R)+8*R; mix=np.zeros((2,n+N*4)); pre=3*R
    mix=np.zeros((2,n+pre+6*R))
    for t,at,ln,l,r,*_ in E:
        s=int(t*R)+pre; d=T[at:at+ln]; k0=max(0,-s); d=d[k0:mix.shape[1]-s]; mix[0,s+k0:s+k0+len(d)-0]+=l*d[:mix.shape[1]-s-k0]; mix[1,s+k0:s+k0+len(d)]+=r*d[:mix.shape[1]-s-k0]
    main=[e for e in E if e[0]>=.3 and not (e[5] in("code","test","words","thing") and False)]; rnd=np.random.default_rng(3); pick=rnd.permutation(len(main))[:500]; level=(mix**2).mean()*N*N*.03*10**-4.5*2; told=0
    for i in pick:
        t,at,ln,l,r,*_=main[i]; s=int(t*R)+pre; d=np.zeros(2*N); q=T[at:at+min(ln,2*N)]; d[:len(q)]=q; ok=False
        for ear,g in ((0,l),(1,r)):
            for sh in (0,N//2,N):
                mine=g*d[sh:sh+N]; p=pw(mine); rest=pw(mix[ear,s+sh:s+sh+N]-mine); ok|=bool(((p>level)&(p>rest)).any())
        told+=ok
    # A file is heard twice: does the second time resemble the first time of that file more than the first time of any other?
    by={}
    for t,at,ln,l,r,voice,file,house,left,h in E:
        if voice in("code","test","words","thing") and not left: by.setdefault(file,[]).append((at,ln))
    fs=[f for f in by]; gallery=np.array([like(T[by[f][0][0]:sum(by[f][0])]) for f in fs]); good=asked=0
    for i,f in enumerate(fs):
        if len(by[f])<2: continue
        # The time that was least like the first in pitch or strength, if there is one.
        other=next((q for q in by[f][1:] if q!=by[f][0]),by[f][1]); d=np.abs(gallery-like(T[other[0]:sum(other)])[None]).mean((1,2)); asked+=1; same=int((d<=d[i]+.35).sum()); good+=(d[i]<=d.min()+.35)/same
    D=np.abs(gallery[:,None]-gallery[None]).mean((2,3)); np.fill_diagonal(D,99); return name,trial,dict(notes=len(E),stand_out=round(told/len(pick),3),files=len(fs),no_twin=round(float((D.min(1)>1).mean()),3),known_again=round(good/max(1,asked),3),asked=asked)
if __name__=="__main__":
    with Pool(5) as pool: got=pool.map(one,[("t3","today"),("t3","recorded"),("t3","voice"),("rg","today"),("rg","recorded"),("rg","voice"),("nv","today"),("nv","own")],chunksize=1)
    for g in got: print(*g)
    json.dump(got,open("told-apart.json","w"))
