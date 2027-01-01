import numpy as np,json; rng=np.random.default_rng(20270101); out=dict(own=[],grape=[])
z=np.load("got-own.npz"); N=dict(Copilot25="Copilot, 2025",Opus55="Opus 5.5",Fable52="Fable 5.2",Neon="Gemini 4 Neon",GPT63="GPT-6.3 Astra",Opus56="Opus 5.6")
for w,name in N.items():
    i=np.where((z["w"]==w)&(z["long"]>10)&(z["long"]<32))[0]; i=i[np.argsort(z["when"][i])]; a,b=i[:len(i)//2],i[len(i)//2:]; pair=[int(rng.choice(a)),int(rng.choice(b))]
    if rng.random()<.5: pair.reverse()
    out["own"]+=[dict(clip=int(z["clip"][k]),who=name,known=j==0,machine=N.get(str(z["got"][k]),{"Fable51":"Fable 5.1","GPT":"GPT-6"}.get(str(z["got"][k]))),long=float(z["long"][k])) for j,k in enumerate(pair)]
z=np.load("got-grape.npz")
for w,name in (("person, before 2021","person"),("agent","agent")):
    i=np.where((z["w"]==w)&(z["long"]>10)&(z["long"]<32))[0]; i=i[np.argsort(z["when"][i])]
    for j,part in enumerate(np.array_split(i,4)): k=int(rng.choice(part)); out["grape"].append(dict(clip=int(z["clip"][k]),who=name,known=False,machine="agent" if z["got"][k]=="agent" else "person",long=float(z["long"][k])))
for k in out: rng.shuffle(out[k])
json.dump(out,open("chosen.json","w"),indent=0); print({k:[(c["who"],c["known"],c["machine"],round(c["long"])) for c in v] for k,v in out.items()})
