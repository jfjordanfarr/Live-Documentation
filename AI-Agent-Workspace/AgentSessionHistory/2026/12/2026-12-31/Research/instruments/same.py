"""The same comparison at the very pitches of the recordings: each recording against our note of its pitch, played softly and loudly, and against the nearest other take of the instrument at the same pitch or one step of its recorded notes away."""
import glob,json,subprocess,sys,os,numpy as np
from multiprocessing import Pool
from judge import feat,real,SHIFT
W=dict(marimba="Marimba",xylophone="Xylophone",vibraphone="Vibraphone",glockenspiel="Glockenspiel",tubular="Tubular bell",chimes="Chimes",kalimba="Kalimba",cellopizz="Plucked string",violinpizz="Plucked string",trombone="Trombone",horn="Horn",cello="Cellos",violins="Violins")
with Pool(10) as pool: R=[r for r in pool.map(real,[p for w in W for p in glob.glob(f"wav/{w}/*.wav")],chunksize=4) if r[2]]
jobs=sorted({(n,round(h,2)) for n,p,h,f in R}); json.dump([(n,W[n],h) for n,h in jobs],open("same.json","w")); subprocess.run(["/workspaces/Live-Documentation/node_modules/.bin/tsx","same.mts"],check=True)
names=[f"same/{n}-{h:.2f}-{k}.wav" for n,h in jobs for k in (0.2,0.7)]
with Pool(10) as pool: M=dict(zip(names,pool.map(feat,names,chunksize=8)))
dist=lambda a,b: float(np.abs(a-b).mean())
for w in W:
    own=[r for r in R if r[0]==w]; ours=[min(dist(f,M[f"same/{w}-{h:.2f}-{k}.wav"]) for k in (0.2,0.7)) for _,_,h,f in own]; take=[min([dist(f,g) for _,q,k,g in own if q!=p and abs(np.log2(k/h))<.02] or [np.nan]) for _,p,h,f in own]
    step=[min([dist(f,g) for _,q,k,g in own if .02<=abs(np.log2(k/h))<.55] or [np.nan]) for _,p,h,f in own]; print(f"{w:13s} ours at its pitch {np.mean(ours):4.1f} dB (worst {max(ours):.1f}), another take of the same note {np.nanmean(take) if not np.all(np.isnan(take)) else float('nan'):4.1f}, a neighbouring note {np.nanmean(step) if not np.all(np.isnan(step)) else float('nan'):4.1f}, recordings {len(own)}")
