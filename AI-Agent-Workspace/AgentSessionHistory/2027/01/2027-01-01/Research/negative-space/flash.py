# General flashes as WCAG 2.3.1 counts them: pairs of opposing changes of relative luminance of 0.1 or more where the darker is below 0.8, over at least a quarter of any 341x256 window (at 1024x768).
import json,sys,numpy as np
from PIL import Image
d=sys.argv[1]; log=[json.loads(l) for l in open(d+'/log.jsonl')]; pics=[e for e in log if e['kind']=='picture']; press=[e['at'] for e in log if e['kind']=='release']
t0=press[-1]; pics=[p for p in pics if p['at']>=t0]
def lum(f):
    im=Image.open(d+'/pictures/'+f).convert('RGB').resize((160,90),Image.BOX); a=np.asarray(im,dtype=np.float32)/255; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); return a@np.array([.2126,.7152,.0722],dtype=np.float32)
L=[lum(p['file']) for p in pics]; T=np.array([(p['at']-t0)/1000 for p in pics]); print('pictures',len(L),'over',round(float(T[-1]),1),'s;',round(len(L)/T[-1],1),'a second')
# per cell: last extreme, direction; count transitions of >=0.1
ext=L[0].copy(); dirn=np.zeros_like(ext); events=[]  # (time, mask)
for k in range(1,len(L)):
    now=L[k]; up=(now-ext>=.1)&(np.minimum(now,ext)<.8); down=(ext-now>=.1)&(np.minimum(now,ext)<.8)
    turn=(up&(dirn<=0))|(down&(dirn>=0)); events.append((T[k],turn)); dirn=np.where(up,1,np.where(down,-1,dirn)); ext=np.where(up|down,now,np.where(dirn>0,np.maximum(ext,now),np.where(dirn<0,np.minimum(ext,now),ext)))
# window: 341x256 of 1024x768 -> a third of width, a third of height => 53x30 cells; need 25% of it
W,H=53,30; worst=(0,0); share=[]
from collections import deque
q=deque(); acc=np.zeros_like(ext)
for t,m in events:
    q.append((t,m)); acc=acc+m
    while q and t-q[0][0]>1: acc=acc-q[0][1]; q.popleft()
    hit=(acc>=7).astype(np.float32); c=np.pad(hit.cumsum(0).cumsum(1),((1,0),(1,0))); w=c[H:,W:]-c[:-H,W:]-c[H:,:-W]+c[:-H,:-W]; f=float(w.max())/(W*H); share.append(f)
    if f>worst[0]: worst=(f,t)
changed=[float(m.mean()) for _,m in events]
print('largest share of a window that turned 7 times or more within a second (limit .25):',worst); acc3=0
for need in (3,5,7):
    q=deque(); acc=np.zeros_like(ext); best=(0,0)
    for t,m in events:
        q.append((t,m)); acc=acc+m
        while q and t-q[0][0]>1: acc=acc-q[0][1]; q.popleft()
        hit=(acc>=need).astype(np.float32); c=np.pad(hit.cumsum(0).cumsum(1),((1,0),(1,0))); w=c[H:,W:]-c[:-H,W:]-c[H:,:-W]+c[:-H,:-W]; f=float(w.max())/(W*H)
        if f>best[0]: best=(f,t)
    print(need,'turns in a second: largest share of a window',round(best[0],3),'at',round(best[1],1))
print('largest share of the whole picture that turns at once',round(max(changed),3))
