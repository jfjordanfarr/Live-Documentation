"""Is there more to hear over days, weeks and months when one asks of folders and not of files? Fewer questions, oftener answered: the folder a file lies in, and the large folder above it (two steps from the top)."""
import sys,os; from found import *
def by(h,name,how):
    names=json.load(open(D+name+".json"))["names"]; label=[how(names[f]) for f in h["file"]]; u=sorted(set(label)); at={x:i for i,x in enumerate(u)}; num=np.array([at[x] for x in label]); rows=[np.unique(num[r]).astype(np.int32) for r in rows_of(h)]; c=np.bincount(np.concatenate(rows),minlength=len(u)); keep=np.where(c>=3)[0]; to=np.full(len(u),-1); to[keep]=np.arange(len(keep)); rows=[to[r][to[r]>=0] for r in rows]
    return {**h,**pack(rows),"N":len(keep),"file":np.arange(len(keep)),"label":[u[i] for i in keep]}
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,1000000)
    for what,how in (("folder",os.path.dirname),("large folder",lambda p:"/".join(p.split("/")[:2]) if p.count("/")>1 else os.path.dirname(p))):
        g=by(h,name,how)
        if g["N"]>5000: print(name,what,g["N"],"too many"); continue
        out=find(g,np.random.default_rng(5)); print(f"{name:16} {what:12} {g['N']:5}  "+"  ".join(f"{b} {v['n']}({v['false']:.0f})" for b,v in out.items()),flush=True)
        for b in ("2 h","day","week","month"):
            v=out[b]; o=np.argsort(v["p"])[:4]; [print(f"      {name} {b}: {v['T'][i]}x exp {v['L'][i]:.1f} {g['label'][v['a'][i]]} → {g['label'][v['b'][i]]}",flush=True) for i in o]
