"""Trial 2: for every note the nearest take of that instrument, moved by as little as it takes, cut off where today's note ends."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import glob,re,json,numpy as np
from multiprocessing import Pool
from lib import *
S="/tmp/claude-1000/s/791865081162/scratchpad/sound/"
SETS={"Marimba":["wav/marimba","second/marimba/stomachache*"],"Xylophone":["wav/xylophone","second/xylophone/vcsl-soft*"],"Wood block":["wav/woodblock","wav/logdrum","wav/slitdrum"],"Kalimba":["wav/kalimba","second/kalimba/freepats*","second/kalimba/holland*","second/kalimba/sansula*","second/kalimba/bolf*"],
 "Tubular bell":["wav/tubular","second/tubular/wormletter*","second/tubular/vcsl-other*"],"Glockenspiel":["wav/glockenspiel","second/glockenspiel/holland-toy*","second/glockenspiel/cabled-toy*"],"Plucked string":["wav/cellopizz","wav/violinpizz","wav/violinspizz","wav/basspizz","second/cellopizz/smolken-bass*","second/violinpizz/ldk-violin*"],
 "Trombone":["wav/trombone"],"Horn":["wav/horn"],"Pan flute":["wav/flute","wav/ocarina"],"Cellos":["wav/cello"],"Violins":["wav/violins"]}
UP=dict(marimba=1,xylophone=1,glockenspiel=1,tubular=1,kalimba=1,cellopizz=1,violinpizz=0,violinspizz=1,basspizz=1,horn=1,trombone=1,cello=1,violins=1,flute=1,ocarina=1)
N={n:i for i,n in enumerate(["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"])}; HELD={"Trombone","Horn","Pan flute","Cellos","Violins"}
def hardness(n):
    if "soft" in n or re.search(r"_(pp|ppp|p)[_.]",n): return .15
    if "hard" in n or "loud" in n or re.search(r"_(ff|f)[_.]",n): return .85
    m=re.search(r"_v(?:l)?(\d)",n); return .5 if not m else min(.95,.05+.25*int(m[1]))
def one(a):
    inst,p=a; b=os.path.basename(p); kind=p.split("/")[-2]
    if inst=="Pan flute" and "stac" in b: return None
    x=begins(load(p)); m=re.search(r"_(\d+(?:\.\d+)?)_(?:soft|medium|hard)",b) if "/second/" in p else None
    if m: hz=float(m[1])
    elif inst=="Wood block":
        s=x[:int(.25*R)]; s=s*np.hanning(2*len(s))[len(s):]; X=np.abs(np.fft.rfft(s,1<<18)); f=np.fft.rfftfreq(1<<18,1/R); X[f<60]=0; hz=float(f[int(np.argmax(X))])
    else:
        m=re.search(r"_([A-G]#?)(\d)(?:_|\.)",b)
        if not m: return None
        hz=440*2**((N[m[1]]+12*(int(m[2])+1+UP[kind])-69)/12)
    if inst!="Wood block": hz=fine(x,hz,frm=.3 if inst in HELD else .03)
    return dict(inst=inst,p=p,hz=hz,hard=hardness(b),x=x[:int(9*R)])
def note(a,t):
    """One note from one take."""
    semis=12*np.log2(a["h"]/t["hz"]); x=t["x"]; out=.2 if a.get("way")!="in" else .14; loops=0
    if a["inst"] not in HELD:
        y=moved(x[:int((a["len"]*2**(semis/12)+.1)*R)],semis); n=min(len(y),int(a["len"]*R)); return fade(y[:n],0,max(int(.02*R),n//3)),semis,loops
    n=int(a["len"]*R); y=moved(x[:int((a["len"]*2**(semis/12)+1)*R)],semis)
    e=np.convolve(y**2,np.ones(2205)/2205,"same"); good=np.nonzero(e>.03*e.max())[0][-1]; y=y[:good]; a0=int(.35*len(y)) 
    while len(y)<n: # It is held on where the take is over, over a soft join.
        seg=y[a0:]; c=min(len(seg)//3,int(.15*R)); w=np.linspace(0,1,c); y=np.concatenate([y[:-c],y[-c:]*np.cos(w*np.pi/2)+seg[:c]*np.sin(w*np.pi/2),seg[c:]]); loops+=1
    y=y[:n]; x01=np.linspace(0,1,n)
    if a.get("way")=="in": y=y*(.04+.96*x01**1.7); return fade(y,64,int(.14*R)),semis,loops
    if a.get("way")=="out": y=y*((1-x01)**1.35*.98+.02)
    return fade(y,64,int(out*R)),semis,loops
if __name__=="__main__":
    files=[(i,p) for i,ds in SETS.items() for d in ds for p in sorted(glob.glob(S+d+("/*.wav" if "*" not in d else ".wav")))]
    with Pool(6) as pool: takes=[t for t in pool.map(one,files,chunksize=8) if t]
    by={i:[t for t in takes if t["inst"]==i] for i in SETS}; print({i:(len(v),round(min(t["hz"] for t in v)),round(max(t["hz"] for t in v))) for i,v in by.items()}); told={}
    for name in sys.argv[1:]:
        given,moves,used={},{},{}
        for a in json.load(open(f"asks-{name}-as.json")):
            near=sorted(by[a["inst"]],key=lambda t:abs(np.log2(a["h"]/t["hz"]))); d=abs(np.log2(a["h"]/near[0]["hz"])); t=min((t for t in near if abs(np.log2(a["h"]/t["hz"]))<d+.5/12),key=lambda t:abs(t["hard"]-a["hard"]))
            y,s,loops=note(a,t); given[a["key"]]=(y,a["h"]); moves.setdefault(a["inst"],[]).append((abs(s),a["n"],loops)); used.setdefault(a["inst"],set()).add(t["p"])
        write(name,"recorded",given); allm=np.concatenate([[m]*n for v in moves.values() for m,n,_ in v]); told[name]=dict(notes=int(len(allm)),median=round(float(np.median(allm)),2),within1=round(float((allm<=1).mean()),3),within3=round(float((allm<=3).mean()),3),over12=round(float((allm>12).mean()),3),most=round(float(allm.max()),1),takes=sum(len(v) for v in used.values()),bytes16=int(sum(2*len(t["x"]) for t in takes if any(t["p"] in v for v in used.values()))))
        told[name]["by"]={i:dict(takes=len(used[i]),median=round(float(np.median([m for m,_,_ in v])),1),most=round(max(m for m,_,_ in v),1),held_on=sum(l>0 for *_,l in v)) for i,v in moves.items()}; told[name]["used"]=sorted(p for v in used.values() for p in v)
        print(name,{k:v for k,v in told[name].items() if k!="used"})
    json.dump(told,open("told-recorded.json","w"))
