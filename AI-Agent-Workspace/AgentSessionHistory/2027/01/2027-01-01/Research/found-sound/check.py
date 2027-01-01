"""Is the sung pitch the wanted one, and not an octave off? Read from the sound alone, over the whole range. And pictures to look at."""
import json,numpy as np,sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
def f0(y):
    n=len(y); s=y[int(.3*n):int(.9*n)]; s=s[:int(.12*R)]; s=s*np.hanning(len(s)); N=1<<15; r=np.fft.irfft(np.abs(np.fft.rfft(s,N))**2)[:len(s)]; w=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(len(s)),N))**2)[:len(s)]; r=r/(w/w[0]+1e-3)/r[0]; a,b=int(R/700),min(len(s)*2//3,int(R/70)); q=r[a:b]-.00006*np.arange(a,b); k=int(np.argmax(q)); return R/(a+k),r[a+k]
for name in ("t3","rg"):
    ix=json.load(open(f"given-{name}-voice.json")); raw=np.fromfile(f"given-{name}-voice.f32",np.float32); o=[]
    for k,(a,n,h) in ix.items():
        v=k.split("|"); 
        if v[0]=="test" or h==1000 or n<.08*R: continue
        hz,c=f0(raw[a:a+n]); o.append((12*np.log2(hz/h),c,h))
    o=np.array(o); print(name,len(o),"sung; within half a semitone",round(float((np.abs(o[:,0])<.5).mean()),3),"an octave low",round(float((np.abs(o[:,0]+12)<.7).mean()),3),"an octave high",round(float((np.abs(o[:,0]-12)<.7).mean()),3),"clear",np.percentile(o[:,1],[10,50]).round(2), "by height:",[(lo,round(float((np.abs(o[(o[:,2]>=lo)&(o[:,2]<hi)][:,0])<.5).mean()),2)) for lo,hi in((110,140),(140,200),(200,300),(300,441))])
