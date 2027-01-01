"""Gives every history to the cheap way as plain lists: when each change was made and the numbers of its files; and the same history dealt anew within its seasons, where there is nothing to find."""
import sys,json,glob; from ladder import *
rng=np.random.default_rng(12)
for p in sorted(glob.glob(D+"*.npz")):
    n=p.split("/")[-1][:-4]; z=np.load(p)
    if n in("ask","weeks") or not len(z["t"]): continue
    ptr,ids=z["ptr"],z["ids"]; ok=np.where(np.diff(ptr)<=40)[0]; rows=[ids[ptr[k]:ptr[k+1]] for k in ok]; g=pack(rows); ptr,ids=g["ptr"],g["ids"]; K=len(rows); win=np.arange(K)//256; o=np.lexsort((rng.random(K),win)); j=lambda r:[x.tolist() for x in r]
    k=np.repeat(np.arange(K),np.diff(ptr)); s=slide(dict(N=int(ids.max())+1,ptr=ptr,ids=ids),win,rng); json.dump(dict(t=z["t"][ok].tolist(),rows=j(rows),dealt=j([rows[i] for i in o]),slid=j([s["ids"][s["ptr"][i]:s["ptr"][i+1]] for i in range(K)])),open(f"cheap/{n}.json","w"))
