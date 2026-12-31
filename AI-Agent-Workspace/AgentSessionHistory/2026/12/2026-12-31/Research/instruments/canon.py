"""The overtones an instrument is known to have, weighed in every recording: how strong each is when struck softly and hard, how soon it is gone, and what noise the stroke makes."""
import sys,glob,os,re,json,numpy as np
from multiprocessing import Pool
from modes import load,R
from struck import hertz,decay
SPEC={"marimba":(1,[1,4.0,10.1,18.7],.07,r"_(soft|loud)_"),"xylophone":(1,[1,3.0,6.5,11.2],.13,r"_(pp|ff)_"),"vibraphone":(1,[1,4.0,10.5],.09,r"_(v2)_"),"glockenspiel":(1,[1,2.92,5.5,8.95],.08,r"_(soft|medium)_"),"chimes":(1,[1,3.0,6.0,16],.08,r"_(r01)_"),"tubular":(2,[1,1.47,2.0,2.62,3.3,4.0,4.75],.05,r"_(pp?|f+)_"),"kalimba":(1,[1,2.02,3.0,6.3],.09,r"(vl3)"),"logdrum":(0,[1,1.7,3.3,4.7,6.1],.12,r"_(v1|v3)_"),"woodblock":(0,[1,1.33,1.8,2.25,2.8],.09,r"_(mp|ff)\."),"cellopizz":(1,list(range(1,15)),.012,r"_(v1|v2)_"),"violinpizz":(0,list(range(1,13)),.012,r"_(p|f)_"),"basspizz":(1,list(range(1,15)),.012,r"_(v1|v3)_")}
def one(a):
    name,p=a; shift,ratios,tol,rx=SPEC[name]; x=load(p); f0=hertz(p,shift); n=min(len(x),int(1.3*R))
    if name in("logdrum","woodblock"): X=np.abs(np.fft.rfft(x[:int(.4*R)]*np.hanning(int(.8*R))[int(.4*R):][:len(x[:int(.4*R)])],1<<17)); fr=np.fft.rfftfreq(1<<17,1/R); X[(fr<120)|(fr>(260 if name=="logdrum" else 1700))]=0; f0=fr[int(np.argmax(X))]
    L=min(n,int((.9 if f0<1500 else .6)*R)); N=1<<18; w=np.blackman(2*L)[L:]; w2=np.blackman(L); f=np.fft.rfftfreq(N,1/R); Xl=np.abs(np.fft.rfft(x[:L]*w2,N)); Ls=min(n,int(.10*R)); Xs=np.abs(np.fft.rfft(x[:Ls]*np.blackman(Ls),N)); fs=[]
    B=1.0
    for i,r in enumerate(ratios):
        g=r*(fs[0] if fs else f0)
        if g>13500: break
        t=tol if i else .03; b=(f>g*(1-t))&(f<g*(1+t)); Q=Xl if r<4.2 or len(ratios)>9 else Xs; k=np.flatnonzero(b)[int(np.argmax(Q[b]))]; fs.append(float(f[k]))
    T=np.arange(n)/R; ds=[decay(x[:int(6*R)],g) for g in fs]; ds=[min(d,6*(f0/g)**.5+.2) for d,g in zip(ds,fs)]; m=min(n,int(.30*R)); B=np.stack([v for g,d in zip(fs,ds) for v in (np.exp(-6.9078*T[:m]/d)*np.cos(2*np.pi*g*T[:m]),np.exp(-6.9078*T[:m]/d)*np.sin(2*np.pi*g*T[:m]))],1); c,*_=np.linalg.lstsq(B,x[:m],rcond=None); amp=np.hypot(c[0::2],c[1::2]); rest=x[:m]-B@c
    k=int(.03*R); e=np.sqrt((rest[:k]**2).mean()); a0=float(np.sqrt((amp**2).sum()/2)); S=np.abs(np.fft.rfft(rest[:k]*np.hanning(2*k)[k:]))**2; fr=np.fft.rfftfreq(k,1/R); cen=float((S*fr).sum()/S.sum()); env=[20*np.log10(np.sqrt((rest[int(q*R):int((q+.02)*R)]**2).mean())+1e-9) for q in (0,.02,.04,.06)]
    dyn=re.search(rx,os.path.basename(p)); return dict(name=name,file=os.path.basename(p)[:-4],dyn=dyn[1] if dyn else "",hertz=fs[0],modes=[[round(g/fs[0],3),round(float(20*np.log10(A/amp.max()+1e-6)),1),round(d,3)] for g,A,d in zip(fs,amp,ds)],noise=round(float(20*np.log10(e/a0)),1),centre=round(cen),fall=[round(v-env[0],1) for v in env])
if __name__=="__main__":
    jobs=[(n,p) for n in SPEC for p in sorted(glob.glob(f"wav/{n}/*.wav")) if re.search(SPEC[n][3],os.path.basename(p)) and (n!="logdrum" or True)]
    if not glob.glob("wav/logdrum/LogDrum*"): jobs+=[("logdrum",p) for p in sorted(glob.glob("wav/slitdrum/*.wav")) if re.search(r"_(v1|v3)_",p)]
    with Pool(12) as pool: out=pool.map(one,jobs,chunksize=4)
    json.dump(out,open("canon.json","w"))
    for o in out: print(f"{o['name'][:6]:6s} {o['file'][-20:]:20s} {o['dyn']:6s} {o['hertz']:7.1f} n{o['noise']:.0f}@{o['centre']} {o['fall'][1:]} "+" ".join(f"{r:.2f}:{a:.0f}:{d:.2f}" for r,a,d in o['modes']))
