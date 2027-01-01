"""Trial 4: NVDA's history out of NVDA's own sounds. A file that comes is its starting sound, one that goes its closing sound, both moved whole so that they begin on the file's note; a change is the nearest steady tone cut out of any of its sounds."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json,glob,numpy as np
from lib import *
W="/workspaces/Live-Documentation/live-documentation-examples/work/nvda/source/waves/"; S={os.path.basename(p)[:-4]:load(p) for p in glob.glob(W+"*.wav")}
def tones():
    """Every stretch of at least sixty thousandths of a second in which one tone stands clearly above the others."""
    out=[]
    for n,x in S.items():
        w=int(.06*R); rows=[]
        for i in range(0,len(x)-w,int(.01*R)):
            X=np.abs(np.fft.rfft(x[i:i+w]*np.hanning(w),1<<16))**2; f=np.fft.rfftfreq(1<<16,1/R); X[f<90]=0; k=int(np.argmax(X)); near=np.abs(f-f[k])<35; rows.append((f[k],X[near].sum()/X.sum(),np.sqrt((x[i:i+w]**2).mean())))
        top=max((r[2] for r in rows),default=0); i=0
        while i<len(rows):
            j=i
            while j+1<len(rows) and abs(12*np.log2(rows[j+1][0]/rows[i][0]))<.4: j+=1
            r=rows[i:j+1]
            if len(r)>=3 and np.mean([q[1] for q in r])>.45 and max(q[2] for q in r)>.12*top: out.append(dict(of=n,hz=float(np.median([q[0] for q in r])),a=i*int(.01*R),b=j*int(.01*R)+w))
            i=j+1
    return out
T=tones(); print([(t["of"],round(t["hz"]),round((t["b"]-t["a"])/R,2)) for t in T]); name="nv"; given,moves,used,whole={},[],{},0
A=440.
for a in json.load(open("asks-nv-sung.json")):
    h,v=a["h"],a["voice"]
    if v in("roots",) or (v=="ties" and a["long"]>0): # What joins is "connected", what parts is "disconnected": two tones, and its own first one is put on the note.
        out=a["how"]=="left" or a.get("way")=="out" and v=="roots"; n="disconnected" if out else "connected"; base=622 if out else 415; s=12*np.log2(h/base); y=moved(S[n],s); y=fade(y,60,600)
    elif v!="ties" and a["how"] in("came","left"): n="start" if a["how"]=="came" else "exit"; first=440 if n=="start" else 881; s=12*np.log2(h/first); s=s if abs(s)<=18 else s; y=fade(moved(S[n],s),0,800); whole+=a["n"]
    else:
        t=min(T,key=lambda t:abs(np.log2(h/t["hz"]))+(0 if t["b"]-t["a"]>.1*R else .01)); n=t["of"]; s=12*np.log2(h/t["hz"]); y=moved(S[n][t["a"]:t["b"]],s); y=y[:int(.45*R)]; y=fade(y,80,max(400,len(y)//2))
    given[a["key"]]=(y,h); moves+=[abs(s)]*a["n"]; used[n]=used.get(n,0)+a["n"]
write(name,"own",given); m=np.array(moves); d=dict(notes=len(m),median=float(np.median(m)),within1=float((m<=1).mean()),within3=float((m<=3).mean()),most=float(m.max()),whole=whole,used=used,sounds=len(used),tones=len(T)); print(d); json.dump(d,open("told-own.json","w"))
