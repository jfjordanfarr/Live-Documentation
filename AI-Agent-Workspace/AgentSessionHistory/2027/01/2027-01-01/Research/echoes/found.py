"""The overkill, as it is kept: every distance before the background of a season, the line drawn where the worse of two kinds of data with nothing in it (dealt, and slid) gives one false in twenty. Keeps the pairs, by the number of their files."""
import sys; from efdr import *
SEASON={"same":"c256","next":"c256","2-3":"c256","4-8":"c256","9-20":"c1024","10 min":"t90","2 h":"t90","day":"t90","week":"t365","month":"t365"}
def find(h,rng,draws=4,bands=SEASON,q=.05):
    out={}
    for band,far in bands.items():
        w=winof(h,band,far); r=test(h,band,win=w); real=hist(r); fakes=[hist(test(h,band,win=w,**slide(h,w,rng))) for _ in range(draws)]; f2=np.mean(fakes,0); f1=np.mean([hist(test(h,band,win=w,**deal(h,w,rng))) for _ in range(draws)],0) if band!="same" else f2
        fake=np.maximum(f1,f2); at,n,f=line_at(real,fake,q); half=2 if band=="same" else 1
        ok=-np.log10(np.maximum(r["pall"],1e-300))>=at if at is not None else np.zeros(len(r["pall"]),bool); i=r["i"][ok]; N=h["N"]; out[band]=dict(m=r["m"],n=n//half,false=f/half,line=at,a=h["file"][i//N],b=h["file"][i%N],T=r["Tall"][ok],L=r["Lall"][ok],p=r["pall"][ok],past3=(int(real[30])//half,float(fake[30])/half))
    return out
if __name__=="__main__":
    name=sys.argv[1]; h=load(name,5000); out=find(h,np.random.default_rng(5)); print(f"{name:16} {h['all']:6} changes {h['N']:5} files ({h['least']}x+)  "+"  ".join(f"{b} {v['n']}({v['false']:.0f})" for b,v in out.items()),flush=True)
    np.savez_compressed(f"out/found-{name}.npz",**{f"{b}|{k}":v[k] for b,v in out.items() for k in ("a","b","T","L","p")}); json.dump(dict(all=h["all"],files=h["N"],least=h["least"],bands={b:{k:(v[k] if not hasattr(v[k],'item') else v[k].item()) for k in ("m","n","false","line","past3")} for b,v in out.items()}),open(f"out/found-{name}.json","w"))
