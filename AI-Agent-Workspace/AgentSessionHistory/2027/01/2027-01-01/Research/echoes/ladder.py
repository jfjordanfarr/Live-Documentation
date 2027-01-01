"""The same question before wider and wider backgrounds: how many ordered pairs are found at each distance, and how many of them in data with nothing in it, dealt and slid. And do pairs learnt from the first half of a history come back in the second?"""
import sys,time; from exact import *
FAR={"c":["local","c64","c256","c1024","all"],"t":["local","t30","t90","t365","all"]}
def half(h,a,b): k0,k1=h["ptr"][a],h["ptr"][b]; return {**h,"t":h["t"][a:b],"who":h["who"][a:b],"ptr":h["ptr"][a:b+1]-k0,"ids":h["ids"][k0:k1]}
def winof(h,band,far):
    if band=="same": return windows(np.arange(len(h["t"])),1,32) if far=="local" else season(h,far)
    x,lo,hi=clock(h,band); return windows(x,hi) if far=="local" else season(h,far)
def counts(h,band,win):
    if band=="same": cnt,lam,_=shared(h["ptr"],h["ids"],win,h["N"]); return cnt,lam
    x,lo,hi=clock(h,band); return returns(h["ptr"],h["ids"],x,win,lo,hi,h["N"],REST*hi),expected(h["ptr"],h["ids"],x,win,lo,hi,h["N"])[0]
if __name__=="__main__":
    for name in sys.argv[1:]:
        h=load(name,5000); K=len(h["t"]); rng=np.random.default_rng(2); h1,h2=half(h,0,K//2),half(h,K//2,K); res={}
        for band in ["same",*BANDS]:
            kind="c" if band=="same" else BANDS[band][0]; near=counts(h2,band,winof(h2,band,"local")); line=[]
            for far in FAR[kind]:
                if far[0]=="t" and far!="t30" and int(far[1:])*DAY>h["t"][-1]-h["t"][0]: continue
                if far!="local" and far!="all" and band!="same":
                    lo,hi=BANDS[band][1:]; wide=int(far[1:])*(1 if far[0]=="c" else DAY)
                    if wide<8*hi: continue
                w=winof(h,band,far); r=test(h,band,win=w); d=[test(h,band,win=w,**deal(h,w,rng))["found"] if band!="same" else -1,test(h,band,win=w,**slide(h,w,rng))["found"]]
                l=test(h1,band,win=winof(h1,band,far)); i=l["a"]*h["N"]+l["b"]; wide2=counts(h2,band,winof(h2,band,far)); had=wide2[1][i]>0.02; T2=near[0][i].sum(); can=near[1][i]>0
                line.append(dict(far=far,questions=r["m"],found=r["found"],dealt=d[0],slid=d[1],first=l["found"],could=int(had.sum()),again=float((wide2[0][i][had]>0).mean()) if had.any() else None,more=float(wide2[0][i].sum()/max(wide2[1][i].sum(),1e-9)),moreNear=float(near[0][i].sum()/max(near[1][i].sum(),1e-9))))
            res[band]=line; print(f"{name:12} {band:7}"+"".join(f" | {v['far']:5} {v['found']:6} (dealt {v['dealt']}, slid {v['slid']}) half {v['first']}→ {v['more']:.1f}x/{v['moreNear']:.1f}x near" for v in line),flush=True)
        json.dump(res,open(f"out/ladder-{name}.json","w"))
