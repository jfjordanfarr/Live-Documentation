"""Cuts the trials: the same stretch of the calendar in each version, from the start of a phrase, levels matched."""
import json,os,subprocess,sys,datetime as dt,numpy as np,soundfile as sf
from audio import *
TSX="/workspaces/Live-Documentation/node_modules/.bin/tsx"; RATE=44100
D={n:[x["at"] for x in json.load(open(f"data/{n}.json"))["days"]] for n in ["ripgrep","t3code","nvda","prometheus"]}
def piece(v,n): return json.load(open(f"out/v180/{v}/{n}.json"))
def day_at(p,t): return int(np.searchsorted(p["slices"],t,"right")-1)
def start_near(p,t): return min(p["starts"],key=lambda s:abs(s-t))
def cut(v,n,a,long):
    b=a+long; out=f"wav/cut-{v}-{n}-{a:.1f}.f32"
    if not os.path.exists(out): subprocess.run([TSX,"render.mts",f"out/v180/{v}/{n}.json|{out}|{RATE}|{max(0,a-.05)}|{b+1.2}"],check=True)
    x=heard(load(out),RATE); x=match(x,RATE); k=int(1.1*RATE); x[-k:]*=np.linspace(1,0,k)[:,None]**1.5; j=int(.01*RATE); x[:j]*=np.linspace(0,1,j)[:,None]; return x
def save(name,x):
    os.makedirs("clips",exist_ok=True); path=f"clips/{name}.ogg"; w=sf.SoundFile(path,"w",RATE,2,format="OGG",subtype="VORBIS",compression_level=.72)
    for i in range(0,len(x),RATE): w.write(x[i:i+RATE])
    w.close(); print(f"{path} {len(x)/RATE:.0f} s {os.path.getsize(path)/1e6:.2f} MB, {lufsish(x,RATE):.1f} dB(A), peak {np.abs(x).max():.2f}",flush=True)
def when(n,p,a,b): f=lambda i:dt.datetime.fromtimestamp(D[n][max(0,min(len(D[n])-1,i))]/1000,dt.timezone.utc).strftime("%Y-%m" if n!="t3code" else "%Y-%m-%d"); return f"{f(day_at(p,a))} to {f(day_at(p,b))}"
def same(n,t,v): # the phrase of v that begins nearest the day at which the present piece is at t
    now=piece("now",n); a=start_near(now,t); q=piece(v,n); s=q["slices"][day_at(now,a+.05)]; return a,start_near(q,s)
if __name__=="__main__":
    L=36; at=dict(ripgrep=66,t3code=78,nvda=60,prometheus=60)
    for i,n in enumerate(at):
        a,b=same(n,at[n],"own"); print(n,"now",when(n,piece("now",n),a,a+L),"| own",when(n,piece("own",n),b,b+L)); save(f"{i+2}-{n}-now",cut("now",n,a,L)); save(f"{i+2}-{n}-own",cut("own",n,b,L))
    for v in ("now","own"):
        X=[]
        for n in ("ripgrep","t3code","nvda","prometheus"): a,b=same(n,110,"own"); t=a if v=="now" else b; X+=[cut(v,n,t,9.5),np.zeros((int(.35*RATE),2))]
        save(f"1-four-in-a-row-{v}",np.concatenate(X))
