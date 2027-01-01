"""Trial 3: one reader. Every file has a syllable of its own, sung at its note; tests are consonants; packages are held vowels, and a new version alone is a breath."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json,pickle,numpy as np
from lib import *
H=.005; V=pickle.load(open("voice.pkl","rb")); x,_=sf.read("../dl/work10.wav"); SY=V["syl"]; hop,W0=V["hop"],V["W0"]; at=lambda f:int((f*hop+W0)*3)
def marks(a,b):
    """Where each swing of the voice begins, from one frame to another."""
    s0=at(a)-200; seg=x[s0:at(b)+800]; from scipy.signal import butter,sosfiltfilt; lp=sosfiltfilt(butter(3,900,"low",fs=R,output="sos"),seg); hz=lambda i:float(V["hz"][min(b-1,max(a,int(((i+s0)/3-W0)/hop+.5)))]); mid=int(.5*(b-a)*H*R)+200; T=R/hz(mid); c=mid+int(np.argmax(lp[mid:mid+int(T)])) ; out=[c]; sgn=1
    for way in (-1,1):
        p=c
        while True:
            T=R/hz(p); q=p+way*T; lo,hi=int(q-.18*T),int(q+.18*T)+1
            if lo<int(T) or hi>len(seg)-int(T): break
            p=lo+int(np.argmax(lp[lo:hi])); out.append(p)
    return seg,np.array(sorted(out)),hz
def sung(s,hz,long=None,onset=True,keep=.15):
    """The syllable at another pitch, as long as it was or as long as it is to be held; each swing of the voice stays as it was recorded."""
    a,b=(s["start"],s["end"]) if long is None else (s["s"],s["e"]); seg,m,at_hz=marks(a,b)
    if len(m)<4: return None
    own=float(np.exp(np.mean([np.log(at_hz(i)) for i in m]))); first,last=m[0],m[-1]; dur=(last-first)/R if long is None else long; n=int(dur*R)+2*int(R/80); y=np.zeros(n+4000); t=0.0; rng=np.random.default_rng(int(hz*10)); base=1000
    while t<dur*R:
        u=first+t*(last-first)/(dur*R); k=int(np.argmin(np.abs(m-u)))
        if long is not None: k=int(np.clip(k+rng.integers(-2,3),1,len(m)-2))
        k=min(max(k,1),len(m)-2); c=m[k]; T=(m[k+1]-m[k-1])/2; g=int(min(T,1.0*T)); w=.5-.5*np.cos(2*np.pi*np.arange(2*g)/(2*g)); d=int(round(base+t)); gr=seg[c-g:c+g]
        if len(gr)==2*g and d-g>=0 and d+g<len(y): y[d-g:d+g]+=gr*w
        bend=(at_hz(c)/own)**keep if long is None else 2**(.25*np.sin(2*np.pi*5.2*t/R)*min(1,t/R/.4)/12); t+=R/(hz*bend)
    y=y[base-int(R/own):base+int(dur*R)+int(R/own)]
    if onset and long is None: # What stood before the vowel stays just as it was read.
        pre=x[at(s["on"]):at(a)-200+first]; c=min(len(pre),int(R/own)); j=np.zeros(len(pre)-c+len(y)); w=np.linspace(0,1,c); j[:len(pre)]+=np.concatenate([pre[:-c],pre[-c:]*(1-w)]) if c else pre; yy=y.copy(); yy[:c]*=w; j[len(pre)-c:]+=yy; y=j
    return fade(y,80,int(.03*R))
def hzof(y,near):
    """The pitch that came out, read from the sound alone."""
    s=y[int(.35*len(y)):int(.95*len(y))]; s=s*np.hanning(len(s)); N=1<<max(15,int(np.ceil(np.log2(4*len(s))))); r=np.fft.irfft(np.abs(np.fft.rfft(s,N))**2)[:len(s)//2+2]; a,b=int(R/near/1.25),int(R/near*1.25)+2
    if b>=len(r): return near
    return R/(a+int(np.argmax(r[a:b])))
def cast(asks,name):
    """Who has which syllable: as near in pitch as can be, clear, long enough, and unlike those that stand near in pitch."""
    who={}
    for a in asks:
        if a["voice"] in ("code","words","thing","unread","ties"): who.setdefault(("file",a["file"]),[]).append(a["h"])
        elif a["voice"]=="roots" and a["how"]!="changed": who.setdefault(("pack",a["house"],round(a["written"],1)),[]).append(a["h"])
    good=[i for i,s in enumerate(SY) if s["clear"]>.86 and s["db"]>-15 and (s["e"]-s["s"])*H>=.07 and (s["end"]-s["on"])*H<=.42]; P=np.array([12*np.log2(SY[i]["hz"]/55) for i in good]); free=np.ones(len(good),bool); given={}; Lk=np.array([SY[i]["like"] for i in good]); S=np.array([(SY[i]["e"]-SY[i]["s"])*H for i in good]); chosen=[]
    for w,hs in sorted(who.items(),key=lambda kv:(str(kv[0][0]),kv[0][1:])):
        p=12*np.log2(np.median(hs)/55); cost=np.abs(P-p)+np.where(free,0,99); need=.13 if w[0]=="pack" else .1; cost+=12*np.maximum(0,need-S)/need
        near=[c for c in chosen if abs(c[0]-p)<2.5]
        if near: d=np.sqrt(((Lk[:,None]-np.array([c[1] for c in near])[None])**2).mean(2)).min(1); cost-=1.2*np.minimum(d,1.4)
        k=int(np.argmin(cost)); free[k]=False; chosen.append((p,Lk[k])); given[w]=good[k]
    return given
if __name__=="__main__":
    told={}
    for name in sys.argv[1:]:
        asks=json.load(open(f"asks-{name}-sung.json")); tests=sorted({(a["written"],a["file"]) for a in asks if a["voice"]=="test"}); files=[]; [files.append(f) for _,f in tests if f not in files]
        # Dull ones for large tests, bright ones for small.
        C=sorted([c for c in V["cons"] if .03<=c["long"]<=.14 and c["db"]>-22],key=lambda c:c["cen"]); pick={f:C[int((i+.5)/len(files)*len(C))] for i,f in enumerate(files)}; B=sorted(V["breath"],key=lambda b:-b["db"]); syll=cast(asks,name); given,moves,off,bad,roles={},[],[],0,{}
        for a in asks:
            v=a["voice"]
            # A breath is hiss, so it is some nine decibels softer than a tone would be.
            if v=="test": c=pick[a["file"]]; y=fade(x[at(c["a"])-120:at(c["b"])+260],60,200); even=min(3500,max(300,c["cen"])); roles.setdefault("consonants",set()).add(c["a"])
            elif v=="roots" and a["how"]=="changed": b=B[a["house"]%len(B)]; y=fade(x[at(b["a"]):at(b["b"])],600,1500); even=165; roles.setdefault("breaths",set()).add(b["a"])
            else:
                i=syll[("file",a["file"]) if v!="roots" else ("pack",a["house"],round(a["written"],1))]; s=SY[i]; held=a["long"]>0; y=sung(s,a["h"],max(.3,a["len"]) if held else None,onset=v!="ties")
                if y is None: bad+=1; y=x[at(s["on"]):at(s["end"])]
                if held:
                    u=np.linspace(0,1,len(y)); y=y*(.04+.96*u**1.7 if a.get("way")=="in" else (1-u)**1.35*.98+.02 if a.get("way")=="out" else np.minimum(1,u*len(y)/R/.08)); y=fade(y,400,int(.18*R))
                even=a["h"]; moves+=[12*np.log2(a["h"]/s["hz"])]*a["n"]; off.append((1200*np.log2(hzof(y,a["h"])/a["h"]),held)); roles.setdefault("syllables",set()).add(i)
            given[a["key"]]=(y,even)
        write(name,"voice",given); m=np.abs(moves); o=np.abs([q for q,_ in off]); g=[i for i in syll.values()]; L=np.array([SY[i]["like"] for i in g]); D=np.sqrt(((L[:,None]-L[None])**2).mean(2)); np.fill_diagonal(D,9); every=np.array([s["like"] for s in SY]); rnd=np.random.default_rng(1).choice(len(every),(4000,2)); usual=np.sqrt(((every[rnd[:,0]]-every[rnd[:,1]])**2).mean(1))
        folded=sum(a["n"] for a in asks if abs(np.log2(a["h"]/a["written"]))>.9 and a["late"]==0)/sum(a["n"] for a in asks if a["late"]==0)
        told[name]=dict(notes=sum(a["n"] for a in asks),sung=len(m),median=float(np.median(m)),within1=float((m<=1).mean()),within3=float((m<=3).mean()),most=float(m.max()),cents_off_median=float(np.median(o)),within_25_cents=float((o<=25).mean()),not_sung=bad,other_octave=float(folded),pieces={k:len(v) for k,v in roles.items()},nearest_syllable_apart=[round(float(q),2) for q in np.percentile(D.min(1),[5,50])],two_by_chance=round(float(np.median(usual)),2)); print(name,json.dumps(told[name]))
        json.dump([[list(map(str,k)),SY[v]["hz"],at(SY[v]["on"])/R,at(SY[v]["end"])/R] for k,v in syll.items()],open(f"cast-{name}.json","w"))
    json.dump(told,open("told-voice.json","w"))
