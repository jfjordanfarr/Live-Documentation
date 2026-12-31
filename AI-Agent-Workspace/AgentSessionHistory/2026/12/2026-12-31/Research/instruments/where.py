"""Where a made note differs from the nearest real one of its kind: signed, by moment and by band."""
import sys,glob,os,numpy as np
from judge import feat,real,SHIFT,C,EDGE
from multiprocessing import Pool
want=sys.argv[1:]
with Pool(12) as pool: R_=[r for r in pool.map(real,[p for w in want for p in glob.glob(f"wav/{w}/*.wav")],chunksize=4) if r[2]]
for w in want:
    D=[]; 
    for p in sorted(glob.glob(f"made/new-{w}-*.wav")):
        _,_,h,hard=os.path.basename(p)[:-4].split("-"); m=feat(p); c=sorted((float(np.abs(f-m).mean()),q,f) for n,q,rh,f in R_ if n==w and abs(np.log2(rh/float(h)))<.55)
        if c: D.append(m-c[0][2]); print(w,h,hard,f"{c[0][0]:.1f}",os.path.basename(c[0][1]))
    d=np.mean(D,0); print(f"== {w}: made minus real, dB; columns "+" ".join(f"{C[i+1]:.0f}" for i in range(1,40,3)))
    for (a,b),row in zip(EDGE,d): print(f"   {a:.2f}-{b:.2f}s "+" ".join(f"{row[i:i+3].mean():5.0f}" for i in range(0,39,3)))
