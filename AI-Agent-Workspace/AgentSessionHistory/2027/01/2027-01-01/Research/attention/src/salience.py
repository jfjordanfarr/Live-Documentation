"""What draws an ear, as far as it can be reckoned from the sound: the change of four qualities over two seconds, weighted as listeners weighted them
(Huang and Elhilali 2017: loudness 0.44, harmonicity 0.33, brightness 0.17, fineness of the spectrum -0.14; such a sum finds what draws listeners with an area under the curve of 0.74). Roughness beside it (Arnal and others 2015: modulation at 30 to 150 a second)."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from ears import *; from scipy.signal import butter,sosfilt
HOP=0.02; W={'loud':.44,'harm':.33,'bright':.17,'scale':-.14}
erb=lambda f: 21.4*np.log10(1+.00437*f); inv=lambda e:(10**(e/21.4)-1)/.00437
def aw(f): q=f*f; return 1.2589*148840000*q*q/((q+424.36)*np.sqrt((q+11599.29)*(q+544496.41))*(q+148840000))
def features(x,sr=32000):
    """x: mono at 32 kHz. Returns one row for each 20 ms."""
    n=2048; h=int(HOP*sr); k=1+(len(x)-n)//h; win=np.hanning(n).astype(np.float32); f=np.fft.rfftfreq(n,1/sr); edges=inv(np.linspace(erb(50),erb(14000),33)); mid=inv((erb(edges[1:])+erb(edges[:-1]))/2)
    M=np.stack([np.clip(np.minimum((erb(f)-erb(a)+.5)/1,(erb(b)-erb(f)+.5)/1),0,1) for a,b in zip(edges[:-1],edges[1:])]).astype(np.float32); A=aw(mid)**2; out={q:np.zeros(k,np.float32) for q in('loud','harm','bright','scale','flux')}; last=None; nac=4096; lag0,lag1=int(sr/1400),int(sr/75)
    wa=np.correlate(win,win,'full') if False else None; Wp=np.fft.irfft(np.abs(np.fft.rfft(win,nac))**2,nac); Wp/=Wp[0]
    for s in range(0,k,512):
        idx=np.arange(s,min(k,s+512))[:,None]*h+np.arange(n); fr=x[idx]*win; P=np.abs(np.fft.rfft(fr,nac))**2; ac=np.fft.irfft(P,nac)/(Wp+1e-3); p=P[:,::2]; B=p@M.T*A/(n*n/16); L=B**.3; i=slice(s,s+len(idx)); out['loud'][i]=L.sum(1); out['bright'][i]=(L*np.arange(32)).sum(1)/(L.sum(1)+1e-6)
        out['harm'][i]=np.clip(ac[:,lag0:lag1].max(1)/(ac[:,0]+1e-9),0,1); S=np.abs(np.fft.rfft(np.log(B+1e-9)-np.log(B+1e-9).mean(1,keepdims=True),axis=1)); out['scale'][i]=(S*np.arange(S.shape[1])).sum(1)/(S.sum(1)+1e-9)
        D=np.diff(L,axis=0,prepend=L[:1] if last is None else last); last=L[-1:]; out['flux'][i]=np.clip(D,0,None).sum(1)
    # Roughness: how much of each band's envelope swings 30 to 150 times a second.
    r=np.zeros(k,np.float32); tot=np.zeros(k,np.float32); hr=int(sr/1000)
    for a,b in zip(edges[:-4:3],edges[3::3]):
        if b>7000: break
        y=sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x); e=sosfilt(butter(2,400,'low',fs=sr,output='sos'),np.abs(y))[::hr].astype(np.float32); m=sosfilt(butter(2,[30,150],'band',fs=sr/hr,output='sos'),e); c=int(HOP*sr/hr); nn=min(k,len(e)//c); box=np.ones(25)/25
        ms=np.convolve((m[:nn*c].reshape(nn,c)**2).mean(1),box,'same'); es=np.convolve((e[:nn*c].reshape(nn,c)**2).mean(1),box,'same'); g=float(np.interp((a*b)**.5,mid,A)); r[:nn]+=ms*g; tot[:nn]+=es*g
    out['rough']=np.sqrt(r/(tot+1e-10)); out['roughloud']=np.sqrt(r); return out
def change(v,a=.5,lag=1.5):
    c=np.concatenate([[0],np.cumsum(v)]); n=int(a/HOP); m=int(lag/HOP); t=np.arange(len(v)); mean=lambda e:(c[np.clip(e+1,0,len(v))]-c[np.clip(e+1-n,0,len(v))])/np.maximum(1,np.clip(e+1,0,len(v))-np.clip(e+1-n,0,len(v))); return mean(t)-mean(np.maximum(t-m,0))
def salience(F,ref=None):
    """ref: the means and spreads of another rendering of the same piece, so that before and after are on one scale."""
    D={q:change(F[q]) for q in W}; ref=ref or {q:float(D[q].std()) for q in W}; return sum(W[q]*D[q]/ref[q] for q in W),D,ref
def peaks(S,apart=3.0,most=10):
    o=np.argsort(-S); t=[]; 
    for i in o:
        if all(abs(i-j)*HOP>apart for j in t): t.append(i)
        if len(t)>=most: break
    return t
