import sys,glob,os,json,numpy as np
from judge import feat,real
from multiprocessing import Pool
t=sys.argv[1]
with Pool(4) as pool:
    R_=[r for r in pool.map(real,glob.glob(f"wav/{t}/*.wav"),chunksize=4) if r[2]]; ps=sorted(glob.glob(f"lab/{t}/*.wav")); fs=pool.map(feat,ps,chunksize=16)
V=json.load(open(f"lab/{t}/vary.json")); s={}
for p,m in zip(ps,fs):
    i,h,hard=os.path.basename(p)[:-4].split("_"); c=sorted(float(np.abs(f-m).mean()) for n,q,rh,f in R_ if abs(np.log2(rh/float(h)))<.55)
    if c: s.setdefault(int(i),[]).append(np.mean(c[:2]))
o=sorted((np.mean(v),i) for i,v in s.items()); print(t," | ".join(f"{a:.2f} {json.dumps(V[i])}" for a,i in o[:3]),"| worst",f"{o[-1][0]:.2f}")
