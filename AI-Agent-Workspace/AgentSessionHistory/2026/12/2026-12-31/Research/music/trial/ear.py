"""In how many of the 136 pairs of projects something differs by more than people notice. The limits were set beforehand, from studies where there is one."""
import json,sys,numpy as np
from carries import names
from metre import regular,bar
LIMIT={"tempo":"8% (Levitin and Cook 1996)","home note":"2 semitones (Schellenberg and Trehub 2003)","grouping of the beat":"threes, fours or fives","bar's accents":"profiles alike by less than r = 0.8","middle of the register":"half an octave","notes a second":"half as many again","which kinds of file sound":"a quarter of the notes"}
def of(d,n):
    p=json.load(open(f"{d}/{n}.json")); N=np.array(p["notes"]); B=p.get("bar",16); b=bar(p,B); q=np.interp(np.arange(48)/48,np.arange(B+1)/B,np.r_[b,b[0]]); r=regular(p,[3,4,5]); 
    return dict(tempo=np.median(p["pulse"]),home=p.get("home",0),beat=p.get("beat",4),acc=q,reg=np.median(N[:,1])*12,dens=np.log2(len(N)/p["length"]),vo=np.bincount(N[:,2].astype(int),minlength=4)/len(N),r=r,third=np.mean((np.round(N[:,1]*12-p.get("home",0)).astype(int)%12)==3),hi=np.mean(41.7*2**N[:,1]>2000),med=41.7*2**np.median(N[:,1]))
def table(d):
    A=[of(d,n) for n in names]; C={k:0 for k in LIMIT}; tot=[]
    for i in range(17):
        for j in range(i):
            a,b=A[i],A[j]; h=abs(a["home"]-b["home"])%12; h=min(h,12-h); t=[abs(np.log(a["tempo"]/b["tempo"]))>=np.log(1.08),h>=2,a["beat"]!=b["beat"],np.corrcoef(a["acc"],b["acc"])[0,1]<.8,abs(a["reg"]-b["reg"])>=6,abs(a["dens"]-b["dens"])>=.585,np.abs(a["vo"]-b["vo"]).max()>=.25]; tot.append(sum(t))
            for k,x in zip(LIMIT,t): C[k]+=x
    return A,C,np.array(tot)
if __name__=="__main__":
    ds=sys.argv[1:]; T={d:table(d) for d in ds}
    for k in LIMIT: print(f"{k:26s} {LIMIT[k]:46s}"+"  ".join(f"{T[d][1][k]/136:5.0%}" for d in ds))
    print(f"{'of these seven, on average':73s}"+"  ".join(f"{T[d][2].mean():5.1f}" for d in ds)); print(f"{'pairs that differ in two or fewer':73s}"+"  ".join(f"{(T[d][2]<=2).mean():5.0%}" for d in ds)); print(f"{'share of thirds, from to':60s}"+"  ".join(f"{min(a['third'] for a in T[d][0]):.0%}-{max(a['third'] for a in T[d][0]):.0%}" for d in ds)); print(f"{'over 2 kHz, middle project, most':60s}"+"  ".join(f"{np.median([a['hi'] for a in T[d][0]]):.0%}, {max(a['hi'] for a in T[d][0]):.0%}" for d in ds)); print(f"{'middle note, Hz, from middle to':60s}"+"  ".join(f"{min(a['med'] for a in T[d][0]):.0f}-{np.median([a['med'] for a in T[d][0]]):.0f}-{max(a['med'] for a in T[d][0]):.0f}" for d in ds))
    for d in ds: print(d,"comes again after 3, 4, 5 pulses:"); print("   "+"; ".join(f"{n} [{a['beat']}] {np.round(a['r'],2)}" for n,a in zip(names,T[d][0])))
