import json,subprocess,sys,math
H=[("ripgrep","years"),("nvda","years"),("online-boutique","months"),("requests","years"),("samtools","years"),("utplsql","months"),("t3code","weeks")]
c=lambda v:max(0,min(1,v))
GOODS={"known":lambda o:c((o["known"]-.9)/.1),"ballpark":lambda o:c(1-o["stray"]/1.5),"comes back":lambda o:c(o["back"]/.3),"one chord":lambda o:c((o["chord"]-.6)/.4),"smooth":lambda o:c(1-o["rough"]/.1),"moves on":lambda o:c(min(o["moves"]/8,(40-o["moves"])/15)),"varied":lambda o:c(o["varied"]/20),"to be followed":lambda o:c((36-o["crowd"])/24),"velocity":lambda o:c(o["velocity"]/.7),"busy is loud":lambda o:c(o["busy"]/.8),"clock":lambda o:c((o["clock"]-.6)/.4),"bar felt":lambda o:c((o["bar"]-.8)/.4),"middle":lambda o:c(1-abs(math.log2(o["middle"]/560))/2),"not shrill":lambda o:c(1-o["high"]/.5),"all told":lambda o:o["files"],"arrives":lambda o:c((o["rests"]-.5)/.4),"marks stand":lambda o:c(o["marks"]/5),"loud as moved":lambda o:c(o["asMoved"]),"bright as moved":lambda o:c(o["brightAsMoved"]),"echoes":lambda o:c(o["echoes"])}
def run(configs,how="trial"):
    json.dump(configs,open("goods/list.json","w")); ps=[subprocess.Popen(["npx","--prefix","/workspaces/Live-Documentation","tsx","climb.mts",n,how,s,"goods/list.json"]) for n,s in H]; [p.wait() for p in ps]; return list(zip(*[json.load(open(f"goods/climb-{n}.json")) for n,_ in H]))
def table(configs,names,rows):
    print(" "*16+" ".join(f"{n[:10]:>10}" for n in names))
    S=[{g:sum(f(o) for o in r)/len(r) for g,f in GOODS.items()} for r in rows]; N=[g for g in GOODS if g!="echoes"]
    for g in GOODS: print(f"{g:16}"+" ".join(f"{s[g]:10.2f}" for s in S))
    print(f"{'  heard, of all':16}"+" ".join(f"{sum(o['echoHeard'] for o in r)/len(r):10.2f}" for r in rows)); print(f"{'  true, of heard':16}"+" ".join(f"{sum(o['echoTrue'] for o in r)/len(r):10.2f}" for r in rows)); print(f"{'  on its tone':16}"+" ".join(f"{sum(o['echoTone'] for o in r)/len(r):10.2f}" for r in rows)); print(f"{'mean of 19':16}"+" ".join(f"{sum(s[g] for g in N)/len(N):10.3f}" for s in S)); print(f"{'mean of 20':16}"+" ".join(f"{sum(s.values())/len(s):10.3f}" for s in S)); print(f"{'least':16}"+" ".join(f"{min(s.values()):10.2f}" for s in S)); return S
if __name__=="__main__":
    rows=run([{}],"head")+run([{}],"now"); table(None,["before","after"],rows)
    for r,n in zip(rows,("before","after")): print(n,[ (o["n"],*(round(o[k],2) for k in ("rests","theEnd","marks","stood","asMoved","brightAsMoved","velocity","crowd","rough"))) for o in r])
