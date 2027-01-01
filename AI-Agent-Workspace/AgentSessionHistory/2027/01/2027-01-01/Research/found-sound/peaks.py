import sys,glob,numpy as np,soundfile as sf
for p in sorted(glob.glob(sys.argv[1]+'/*.*')):
    x,sr=sf.read(p,always_2d=True); x=x.mean(1); step=max(.05,len(x)/sr/8); rows=[]
    for i in range(int(len(x)/sr/step)):
        s=x[int(i*step*sr):int((i+1)*step*sr)]; X=np.abs(np.fft.rfft(s*np.hanning(len(s)),1<<16)); f=np.fft.rfftfreq(1<<16,1/sr); X[f<50]=0; out=[]
        for _ in range(3):
            k=int(np.argmax(X)); out.append((round(f[k]),X[k])); X[np.abs(f-f[k])<max(30,.06*f[k])]=0
        rows.append("/".join(str(a) for a,b in out if b>.25*out[0][1]))
    q=np.sort(np.abs(x))[:len(x)//20].max(); print(p.split('/')[-1],f"{len(x)/sr:.2f}s quietest 5% under {q:.1e}"," ".join(rows))
