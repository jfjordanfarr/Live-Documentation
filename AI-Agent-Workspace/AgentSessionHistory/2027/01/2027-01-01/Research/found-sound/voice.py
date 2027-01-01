"""Finds what is sung in a reading: every syllable with a pitch, every consonant, every breath."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,pickle,time
from multiprocessing import Pool
from scipy.signal import resample_poly
from scipy.fft import dct
from lib import *
H=.005; RL=14700 # a third of the rate, for pitch
def track(seg):
    """Pitch and clearness every five thousandths of a second, by the signal's likeness to itself."""
    x,n=seg; W=int(.032*RL); hop=int(H*RL+.5); F=np.lib.stride_tricks.sliding_window_view(x,W)[::hop][:n]*np.hanning(W); S=np.abs(np.fft.rfft(F,1024))**2; r=np.fft.irfft(S)[:,:W]; w=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(W),1024))**2)[:W]; r=r/(r[:,:1]+1e-12)/(w/w[0]+1e-3); lo,hi=int(RL/480),int(RL/75); q=r[:,lo:hi]-.00045*np.arange(lo,hi); k=q.argmax(1)+lo; i=np.arange(len(k)); a,b,c=r[i,k-1],r[i,k],r[i,k+1]; d=.5*(a-c)/(a-2*b+c+1e-9); return RL/(k+np.clip(d,-.5,.5)),b,np.sqrt((F**2).mean(1))
if __name__=="__main__":
    t0=time.time(); x,_=sf.read("../dl/work10.wav"); low=resample_poly(x,1,3); hop=int(H*RL+.5); n=(len(low)-2000)//hop; parts=[]
    for a in range(0,n,20000): m=min(20000,n-a); parts.append((low[a*hop:a*hop+m*hop+int(.032*RL)+hop],m))
    with Pool(6) as pool: got=pool.map(track,parts)
    hz,clear,loud=[np.concatenate([g[i] for g in got]) for i in range(3)]; n=len(hz); db=20*np.log10(loud+1e-7); top=np.percentile(db,95); floor=np.percentile(db,3); voiced=(clear>.72)&(db>top-28)
    at=lambda f:int((f*hop+W0)*3); W0=int(.016*RL); print("read",round(n*H),"s; loud",round(top,1),"floor",round(floor,1),"voiced",round(voiced.mean(),2),"%.0f s"%(time.time()-t0))
    smooth=np.convolve(db,np.hanning(9)/np.hanning(9).sum(),"same"); st=12*np.log2(hz/55); syl,i=[],0
    while i<n:
        if not voiced[i]: i+=1; continue
        j=i
        while j+1<n and voiced[j+1] and abs(st[j+1]-st[j])<1.6: j+=1
        cut=[i]; k=i+6 # Two syllables are parted where the voice gives way by three decibels.
        while k<j-6:
            if smooth[k]==smooth[max(i,k-8):k+9].min() and smooth[cut[-1]:k].max()>smooth[k]+3 and smooth[k:j+1].max()>smooth[k]+3: cut.append(k); k+=8
            k+=1
        cut.append(j+1)
        for a,b in zip(cut,cut[1:]):
            if (b-a)*H<.055: continue
            # The longest stretch that keeps its pitch to three quarters of a semitone.
            best=(0,a,a)
            for s in range(a,b):
                lo=hi=st[s]; e=s
                while e<b and max(hi,st[e])-min(lo,st[e])<1.5: lo=min(lo,st[e]); hi=max(hi,st[e]); e+=1
                if e-s>best[0]: best=(e-s,s,e)
            if best[0]*H<.05: continue
            before=syl[-1]["end"] if syl else 0; o=a
            while o>max(before,a-26) and db[o-1]>floor+9 and not (o<a-4 and smooth[o-1]>smooth[o]+2 and smooth[o]<smooth[a]-8): o-=1
            syl.append(dict(on=o,start=a,end=b,s=best[1],e=best[2],hz=float(np.exp(np.median(np.log(hz[best[1]:best[2]])))),clear=float(clear[best[1]:best[2]].mean()),db=float(db[a:b].max()-top)))
        i=j+1
    # What has no pitch: consonants stand against a syllable, breaths in the pauses.
    un=(clear<.55)&(db>floor+12); cons,breath,i=[],[],0
    while i<n:
        if not un[i]: i+=1; continue
        j=i
        while j+1<n and un[j+1]: j+=1
        long=(j+1-i)*H; seg=x[at(i)-300:at(j)+600]
        if .02<=long<=.6 and len(seg)>900:
            X=np.abs(np.fft.rfft(seg*np.hanning(len(seg))))**2; f=np.fft.rfftfreq(len(seg),1/R); X[f<150]=0; cen=float(np.exp((X*np.log(f+1)).sum()/X.sum())); near=voiced[max(0,i-3):i].any() or voiced[j+1:j+8].any(); one=dict(a=i,b=j+1,cen=cen,db=float(db[i:j+1].max()-top),long=long)
            quiet=~voiced[max(0,i-20):min(n,j+21)].any()
            if long<=.17 and near and one["db"]>-26: cons.append(one)
            elif long>=.18 and -48<one["db"]<-16 and 700<cen<6000 and not voiced[max(0,i-8):i].any() : breath.append(one)
        i=j+1
    # What a syllable is like, whatever its pitch: its overtones' outline.
    mel=lambda f:2595*np.log10(1+f/700); N=2048; f=np.fft.rfftfreq(N,1/R); P=np.linspace(mel(80),mel(9000),26); C=700*(10**(P/2595)-1); FB=np.array([np.clip(np.minimum((f-C[i])/(C[i+1]-C[i]),(C[i+2]-f)/(C[i+2]-C[i+1])),0,None) for i in range(24)])
    for s in syl:
        rows=[]
        for a,b in ((s["on"],s["start"]+2),(s["start"],(s["start"]+s["end"])//2),((s["start"]+s["end"])//2,s["end"])):
            c=at((a+b)//2); w=x[max(0,c-N//2):c+N//2]; w=np.pad(w,(0,N-len(w))); rows.append(dct(np.log(FB@(np.abs(np.fft.rfft(w*np.hanning(N)))**2)+1e-9),norm="ortho")[1:13])
        s["like"]=np.concatenate(rows)
    L=np.array([s["like"] for s in syl]); L=(L-L.mean(0))/L.std(0)
    for s,l in zip(syl,L): s["like"]=l
    pickle.dump(dict(hop=hop,W0=W0,hz=hz,clear=clear,db=db,syl=syl,cons=cons,breath=breath,top=top,floor=floor),open("voice.pkl","wb")); p=np.array([s["hz"] for s in syl]); steady=np.array([(s["e"]-s["s"])*H for s in syl])
    print(len(syl),"syllables; pitch",np.percentile(p,[1,10,50,90,99]).round(),"steady for",np.percentile(steady,[10,50,90,99]).round(3),"|",len(cons),"consonants, middle",np.percentile([c["cen"] for c in cons],[5,50,95]).round(),"|",len(breath),"breaths, long",np.percentile([b["long"] for b in breath],[10,50,90]).round(2) if breath else "","%.0f s"%(time.time()-t0))
