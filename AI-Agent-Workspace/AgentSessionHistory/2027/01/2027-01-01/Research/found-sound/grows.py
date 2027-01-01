"""What the captured things bring along that nobody asked them for."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import pickle,json,re,numpy as np
H=.005; V=pickle.load(open("voice.pkl","rb")); S=V["syl"]; on=np.array([s["start"]*H for s in S]); d=np.diff(on)
run=d[d<.6]; print("syllable to syllable, s:",np.percentile(run,[10,25,50,75,90]).round(3),"rate",round(1/np.median(run),1))
# Phrases: between pauses of a quarter of a second or more without a voice.
gap=np.array([(S[i+1]["on"]-S[i]["end"])*H for i in range(len(S)-1)]); ends=np.nonzero(gap>.25)[0]; st=np.r_[0,ends+1]; en=np.r_[ends,len(S)-1]; ph=[(a,b) for a,b in zip(st,en) if b-a>=4]; L=np.array([(S[b]["end"]-S[a]["on"])*H for a,b in ph]); print(len(ph),"phrases, long",np.percentile(L,[10,50,90]).round(2),"syllables",np.median([b-a+1 for a,b in ph]),"pause after",np.percentile(gap[ends],[25,50,75]).round(2))
dur=lambda s:(s["end"]-s["start"])*H; last=np.array([dur(S[b]) for a,b in ph]); inner=np.array([dur(S[i]) for a,b in ph for i in range(a+1,b-1)]); print("last syllable of a phrase against the others: x",round(np.median(last)/np.median(inner),2)); hz=lambda i:12*np.log2(S[i]["hz"]/205); f=np.array([[hz(a),hz((a+b)//2),hz(b)] for a,b in ph]); print("pitch at its beginning, middle and end, semitones from her middle:",np.median(f,0).round(1)); lo=np.array([[S[a]["db"],S[(a+b)//2]["db"],S[b]["db"]] for a,b in ph]); print("loudness there, dB:",np.median(lo,0).round(1))
steps=np.abs(np.diff([hz(i) for i in range(len(S))])); print("step from one syllable to the next, semitones:",np.percentile(steps,[25,50,75]).round(1))
# The tones of each project's own sounds, as a scale.
N=["A","A#","B","C","C#","D","D#","E","F","F#","G","G#"]; SC=dict(Dorian=[0,2,3,5,7,9,10],Mixolydian=[0,2,4,5,7,9,10],Lydian=[0,2,4,6,7,9,11],Phrygian=[0,1,3,5,7,8,10],Akebono=[0,2,3,7,8],Hirajoshi=[0,2,3,7,8],Major=[0,2,4,5,7,9,11])
T=[(713,.08),(440,.16),(414,.12),(622,.32),(880,.17),(659,.18),(553,.1),(659,.08),(554,.09),(441,.66),(621,.13),(415,.31),(440,.27),(658,.25),(880,.15),(659,.09),(879,.33),(524,.15),(369,.29),(310,.11),(208,.18),(262,.77)]
w=np.zeros(12)
for h,t in T: w[round(12*np.log2(h/440))%12]+=t
print("NVDA's tones, seconds:",{N[i]:round(w[i],2) for i in np.argsort(-w) if w[i]}); best=sorted(((sum(w[(r+s)%12] for s in v)/w.sum(),w[r],N[r],k) for k,v in SC.items() for r in range(12)),reverse=True)[:6]; print([(f"{a:.0%}",n,k) for a,_,n,k in best])
# How rough two notes are, if the overtones are those a marimba has and not those that were reckoned with.
src=open("/workspaces/Live-Documentation/packages/explorer/src/client/scene/sound/timbres.ts").read()
def table(n): m=re.search(r"export const "+n+r"\b[^=]*=\s*(\[.*?\]);",src,re.S); return json.loads(re.sub(r"/\*.*?\*/","",m[1]).replace("\n","").replace(",]","]")) if m else None
def rough(f,parts,step):
    s=0
    for r,a in parts:
        for q,b in parts: p,g=f*r,f*2**(step/12)*q; x=.24/(.021*min(p,g)+19)*abs(g-p); s+=min(a,b)*(np.exp(-3.5*x)-np.exp(-5.75*x))
    return s
reck=[(i+1,a) for i,a in enumerate([1,.5,.33,.21,.13,.08])]
def valleys(parts,f=262): c=np.array([rough(f,parts,s) for s in np.arange(0,12.55,.05)]); return [round(i*.05,1) for i in range(2,len(c)-1) if c[i]<c[i-1] and c[i]<=c[i+1]],c
print("valleys as reckoned:",valleys(reck)[0])
for n in ("MARIMBA","XYLOPHONE","KALIMBA","PLUCKED","VIBRAPHONE"):
    try: t=table(n); row=min(t,key=lambda r:abs(np.log2(r[0]/262))); p=[(o[0],10**((o[1]+o[2])/2/20)) for o in row[1]]; top=max(a for _,a in p); p=[(r,a/top) for r,a in p if a/top>.03]; v,c=valleys(p); print(n,round(row[0]),[(round(r,2),round(a,2)) for r,a in p[:7]],"valleys",v,"roughness of 2,3,5,7,12 steps",[round(c[int(s/.05)]/max(c),2) for s in (2,3,5,7,12)])
    except Exception as e: print(n,"-",repr(e)[:120])
c=valleys(reck)[1]; print("as reckoned: roughness of 2,3,5,7,12 steps",[round(c[int(s/.05)]/max(c),2) for s in (2,3,5,7,12)])
