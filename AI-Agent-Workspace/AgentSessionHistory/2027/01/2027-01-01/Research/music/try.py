import json,sys,os,subprocess,climb,shutil,re
from concurrent.futures import ThreadPoolExecutor
src='/workspaces/Live-Documentation/packages/explorer/src/client/scene/sound/'
for f in "bands cadence calendar estate figures form heard instrument instruments mixer patch piece strips ties timbres tune".split():
    t=open(src+f+'.ts').read(); t=re.sub(r'\(globalThis as any\)\.(\w+)',r'(process.env.\1 ? Number(process.env.\1) : undefined)',t); open(f'trial/{f}.ts','w').write(t)
names,configs=zip(*json.load(open(sys.argv[1])).items()); json.dump([{}],open("goods/list.json","w"))
import tempfile
def job(a):
    i,(n,s)=a; d=f"goods/t{i}"; os.makedirs(d+"/goods",exist_ok=True)
    env={**os.environ,**{k:str(v) for k,v in configs[i].items()},"OUT":d}; subprocess.run(["npx","--prefix","/workspaces/Live-Documentation","tsx","climb.mts",n,"trial",s,"goods/list.json"],env=env,check=True); return json.load(open(f"{d}/climb-{n}.json"))[0]
jobs=[(i,h) for i in range(len(configs)) for h in climb.H]
with ThreadPoolExecutor(14) as p: out=list(p.map(job,jobs))
rows=[out[i*len(climb.H):(i+1)*len(climb.H)] for i in range(len(configs))]; climb.table(None,names,rows)
for r,n in zip(rows,names): print(n.ljust(12),"marks",[round(o["marks"],1) for o in r],"stood",[round(o["stood"],2) for o in r],"crowd",[o["crowd"] for o in r],"rests",round(sum(o["rests"] for o in r)/len(r),2))
