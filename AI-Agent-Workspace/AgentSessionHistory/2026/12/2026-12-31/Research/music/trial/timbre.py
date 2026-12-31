"""Whose sound is it, from the sound alone: from clips of a few seconds, by the shape of the spectrum, the notes and the beat, each by itself."""
import json,sys,numpy as np,scipy.signal as sg
from carries import names
from audio import *
from listen import look
def clips(v,n,sec,rate=24000):
    y=heard(load(f"wav/{v}-{n}.f32"),rate).mean(1); S=np.abs(sg.stft(y,rate,nperseg=2048,noverlap=1024)[2])**2; f=np.fft.rfftfreq(2048,1/rate); mel=lambda f:2595*np.log10(1+f/700); e=np.linspace(mel(60),mel(10000),34); M=np.maximum(0,np.minimum((mel(f)[None]-e[:-2,None])/(e[1]-e[0]),(e[2:,None]-mel(f)[None])/(e[1]-e[0]))); L=np.log(M@S+1e-7); from scipy.fft import dct
    C=dct(L,axis=0,norm="ortho")[:14]; pc=np.round(12*np.log2(np.maximum(f,1)/41.7)).astype(int)%12; H=np.stack([np.sqrt(S[(pc==k)&(f>100)&(f<3000)].sum(0)) for k in range(12)]); fl=np.maximum(0,np.diff(L,axis=1)).sum(0); hop=1024/rate; w=int(sec/hop); T=[];N=[];R=[]
    for a in range(int(1/hop),C.shape[1]-w-int(3/hop),w):
        c=C[1:,a:a+w]; T.append(np.r_[c.mean(1),c.std(1)]); h=H[:,a:a+w].sum(1); N.append(h/h.sum()); o=fl[a:a+w]-fl[a:a+w].mean(); ac=np.correlate(o,o,"full")[w-1:]; R.append(ac[2:26]/ac[0])
    return map(np.array,(T,N,R))
def right(F):
    X=np.concatenate(F); Y=np.concatenate([[i]*len(x) for i,x in enumerate(F)]); W=np.sqrt(np.mean([x.var(0) for x in F],0)); X=X/W; ok=0
    for i in range(len(X)):
        d=[((X[i]-X[(Y==k)&(np.arange(len(X))!=i)].mean(0))**2).sum() for k in range(len(F))]; ok+=int(np.argmin(d)==Y[i])
    return ok/len(X)
if __name__=="__main__":
    for v in ["now","own","calm"]:
        for sec in (2,6):
            A=[list(clips(v,n,sec)) for n in names]; print(v,f"{sec} s clips, whose is it: by the colour of the sound {right([a[0] for a in A]):.0%}, by which notes {right([a[1] for a in A]):.0%}, by the beat {right([a[2] for a in A]):.0%} (chance 6%)",flush=True)
        L=[look(f"wav/{v}-{n}.f32") for n in names]; print(v,"middle of the spectrum Hz",np.round(np.quantile([l["centre"] for l in L],[0,.5,1])),"over 2 kHz",np.round(np.quantile([l["over2k"] for l in L],[0,.5,1]),2),"through a wall dB",np.round(np.quantile([l["wall"] for l in L],[0,.5,1]),1),"crest",np.round(np.median([l["crest"] for l in L]),1),flush=True)
