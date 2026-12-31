import subprocess,numpy as np,json
from clips import *
from audio import limiter
def raw(p,a,L): out="wav/h.f32"; subprocess.run([TSX,"render.mts",f"{p}|{out}|{RATE}|{a}|{a+L+1.2}"],check=True); return load(out)
def gain(x): # how much the limiter takes, decibels, where something sounds
    import scipy.signal as sg
    y=x*.85; z=limiter(y,RATE); m=np.abs(y).max(1)>1e-3; e=20*np.log10((np.abs(z).max(1)[m]+1e-9)/(np.abs(y).max(1)[m]+1e-9)); return e.mean()
for n in ("samtools","bugnet","grape"):
    A=[json.load(open(f"out/hid-{n}-{k}.json")) for k in ("all","notthere","muted")]; s=[np.mean(np.histogram([x[0] for x in p["notes"]],np.arange(0,p["length"]))[0]==0) for p in A]
    R=[raw(f"out/hid-{n}-{k}.json",60,20) for k in ("all","notthere","muted")]; G=[gain(x) for x in R]; L=[lufsish(x,RATE) for x in R]; print(n,"notes",[len(p["notes"]) for p in A],"seconds without a note",[f"{x:.0%}" for x in s],"limiter takes dB",np.round(G,1),"loudness before it, against all",np.round(np.array(L)-L[0],1))
    if n=="samtools":
        base=heard(R[0],RATE); g=10**((-26-lufsish(base,RATE))/20)
        for x,name in zip(R,("a-all","b-unread-kinds-not-there","c-unread-kinds-muted")):
            y=heard(x,RATE)*g; y=y[:int(20.5*RATE)]; k=int(.8*RATE); y[-k:]*=np.linspace(1,0,k)[:,None]**1.5; j=int(.01*RATE); y[:j]*=np.linspace(0,1,j)[:,None]; save(f"12-samtools-{name}",y)
