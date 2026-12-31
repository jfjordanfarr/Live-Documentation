import subprocess,numpy as np
from clips import *
FROM,LONG=136,26; T="wav/base.f32"
subprocess.run([TSX,"render.mts",f"out/v180/now/nvda.json|{T}|{RATE}|{FROM-.05}|{FROM+LONG+1.25}"],check=True); B=load(T); base=heard(B,RATE); g=10**((-26-lufsish(base,RATE))/20)
def finish(x):
    y=heard(x,RATE)*g; k=int(1.0*RATE); y=y[:int((LONG+1.05)*RATE)]; y[-k:]*=np.linspace(1,0,k)[:,None]**1.5; j=int(.01*RATE); y[:j]*=np.linspace(0,1,j)[:,None]; m=np.abs(y).max(); assert m<1,m; return y
for k,name in [(None,"a-as-now"),("plucked","b-plucked"),("two","c-bowed-until-struck-again"),("slide","d-bowed-sliding"),("both","e-bowed-both-ends-at-once"),("inside","f-as-c-and-a-stroke-for-each-change-inside")]:
    x=B.copy()
    if k: s=1.6*load(f"wav/strings-{k}.f32"); n=min(len(s),len(x)); x[:n]+=s[:n]; print(k,"strings against the notes, dB(A):",round(lufsish(heard(s,RATE),RATE)-lufsish(base,RATE),1),"peak",round(float(np.abs(s).max()),3),"notes",round(float(np.abs(B).max()),3))
    save(f"11-nvda-new-roads-{name}",finish(x))
