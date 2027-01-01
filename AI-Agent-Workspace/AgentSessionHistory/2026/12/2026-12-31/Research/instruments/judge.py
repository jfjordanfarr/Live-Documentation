"""Which real instrument is a note nearest to? Compares how loud forty bands of hearing are at seven moments after the stroke, against real recordings within half an octave of its pitch."""
import glob,os,re,sys,numpy as np
from multiprocessing import Pool
from modes import R
import scipy.io.wavfile as W
from scipy.signal import resample_poly
EDGE=[(0,.03),(.03,.08),(.08,.16),(.16,.3),(.3,.5),(.5,.8),(.8,1.2)]; N=8192; F=np.fft.rfftfreq(N,1/R); mel=lambda f:2595*np.log10(1+f/700); P=np.linspace(mel(60),mel(12000),42); C=700*(10**(P/2595)-1); FB=np.array([np.clip(np.minimum((F-C[i])/(C[i+1]-C[i]),(C[i+2]-F)/(C[i+2]-C[i+1])),0,None) for i in range(40)]); AW=20*np.log10(1.2589*12194**2*F**4/((F**2+20.6**2)*np.sqrt((F**2+107.7**2)*(F**2+737.9**2))*(F**2+12194**2)+1e-9)+1e-9)
def feat(p):
    r,x=W.read(p); full={"int16":32768,"int32":2147483648}.get(str(x.dtype),1); x=x.astype(float)/full; x=x.mean(1) if x.ndim>1 else x
    if r!=R: x=resample_poly(x,R//np.gcd(R,r),r//np.gcd(R,r))
    e=np.abs(x); i=int(np.argmax(e>.05*e.max())); x=np.concatenate([x[max(0,i-24):],np.zeros(int(1.3*R))]); rows=[]
    for a,b in EDGE:
        s=x[int(a*R):int(b*R)]; acc=0; k=0
        for q in range(0,max(1,len(s)-N//2),N//2): c=s[q:q+N]; X=np.abs(np.fft.rfft(c*np.hanning(len(c)),N))**2/len(c); acc=acc+X; k+=1
        rows.append(10*np.log10(FB@(acc/k*10**(AW/10))+1e-14))
    m=np.array(rows); m-=m.max(); m=np.maximum(m,-55); seg=x[int(.04*R):int(.04*R)+16384]; X=np.abs(np.fft.rfft(seg*np.hanning(len(seg)),1<<17)); return m
from struck import hertz
SHIFT=dict(marimba=1,xylophone=1,vibraphone=1,glockenspiel=1,tubular=1,chimes=1,kalimba=1,cellopizz=1,violinpizz=0,violinspizz=1,basspizz=1,horn=1,trombone=1,cello=1,violins=1,flute=1,ocarina=1,clarinet=1,oboe=1,bassoon=1,strumstick=0,lute=0,harp=0,sax=0,trumpet=1,piano=0,balafon=1)
GROUP=dict(violinspizz="violinpizz",basspizz="cellopizz",balafon="xylophone")
def real(p): n=p.split("/")[1]; h=hertz(p,SHIFT.get(n,0)); return n,p,h,feat(p)
if __name__=="__main__":
    ps=[p for p in glob.glob("wav/*/*.wav") if p.split("/")[1] in SHIFT]
    with Pool(12) as pool: reals=[r for r in pool.map(real,ps,chunksize=8) if r[2]]; mades=pool.map(feat,sorted(glob.glob("made/*.wav")),chunksize=4)
    g=lambda n:GROUP.get(n,n)
    def rank(m,h,skip=None):
        d={}
        for n,p,rh,f in reals:
            if p==skip or abs(np.log2(rh/h))>.55: continue
            q=float(np.abs(f-m).mean()); d[g(n)]=min(d.get(g(n),99),q)
        return sorted((v,k) for k,v in d.items())
    base={}
    for n,p,h,f in reals:
        r=rank(f,h,p)
        if not r: continue
        own=[v for v,k in r if k==g(n)]; base.setdefault(g(n),[]).append((own[0] if own else np.nan,r[0][1]==g(n)))
    print("real notes against other real ones: "+", ".join(f"{k} {np.nanmean([v for v,_ in l]):.1f} ({np.mean([o for _,o in l]):.0%} known)" for k,l in base.items())); score={}
    for p,m in zip(sorted(glob.glob("made/*.wav")),mades):
        age,truth,h,hard=os.path.basename(p)[:-4].split("-"); r=rank(m,float(h)); own=[(i+1,v) for i,(v,k) in enumerate(r) if k==truth]; score.setdefault((age,truth),[]).append((own[0] if own else (0,np.nan))+(r[0][1],float(r[0][0]),h,hard))
    for (age,t),l in sorted(score.items()): print(f"{age} {t:13s} off {np.nanmean([x[1] for x in l]):4.1f} dB, first {sum(x[0]==1 for x in l)}/{len(l)}, among three {sum(1<=x[0]<=3 for x in l)}/{len(l)}   taken for: "+" ".join(f"{x[4]}{'h' if x[5]=='0.7' else ''}:{x[2]}" for x in l if x[0]!=1)[:150])
