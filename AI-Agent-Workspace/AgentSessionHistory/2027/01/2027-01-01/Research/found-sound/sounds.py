import glob,sys,numpy as np,soundfile as sf
def f0(x,sr,lo=60,hi=3000):
    w=int(.046*sr)//2*2; out=[]
    for i in range(0,max(1,len(x)-w),int(.01*sr)):
        s=x[i:i+w]*np.hanning(w)
        e=np.sqrt(np.mean(s**2)); S=np.abs(np.fft.rfft(s,4*w))**2; r=np.fft.irfft(S)[:w]; win=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(w),4*w))**2)[:w]; r=r/(win/win[0]+1e-9)/(r[0]+1e-12); a,b=int(sr/hi),min(w//2,int(sr/lo)); k=a+int(np.argmax(r[a:b])); m=r[k]
        for q in range(8,1,-1):
            j=k//q
            if j>a and r[max(a,j-2):j+3].max()>.9*m: k=max(a,j-2)+int(np.argmax(r[max(a,j-2):j+3])); break
        out.append((i/sr,sr/k,m,e))
    return out
for p in sys.argv[1:]:
    x,sr=sf.read(p,always_2d=True); ch=x.shape[1]; x=x.mean(1); o=f0(x,sr); top=max(e for *_,e in o); s=" ".join(f"{h:.0f}" if m>.8 and e>.06*top else "-" for t,h,m,e in o[::max(1,len(o)//26)])
    print(f"{p.split('/')[-1]:22s} {sr} {ch}ch {len(x)/sr:.2f}s peak {abs(x).max():.2f} | {s}")
