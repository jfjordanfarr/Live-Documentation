"""How far can the verdict be trusted? Both classifiers on real choirs, real strings and other things, 5 seconds at a time, equally loud."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from ears import *; import os,json; from concurrent.futures import ProcessPoolExecutor
GROUPS={'choir alone':[f for f in sorted(os.listdir(R+'dl/choir')) if f.startswith(('marks','nwf'))],'choir with orchestra':['requiem2.mp3','requiem4.mp3','waiheke.mp3'],'string quartet':['beet-adagio.flac','moz-andante.flac','ravel.ogg']}
JOB=[(g,('dl/strings/' if g=='string quartet' else 'dl/choir/')+f,n) for g,l in GROUPS.items() for f in l for n in [10 if g=='choir alone' else 40]]
JOB+=[('real '+f[5:-4],'refs/'+f,3) for f in sorted(os.listdir(R+'refs')) if f.startswith('real')]+[('ours '+f[5:-4],'refs/'+f,3) for f in sorted(os.listdir(R+'refs')) if f.startswith('ours')]+[('our piece '+n,f'pcm/base-{n}.f32',20) for n in ('t3code','ripgrep','nvda')]
PICK=['Choir','Singing','Chant','Vocal music','Speech','Orchestra','String section','Bowed string instrument','Violin, fiddle','Cello','Marimba, xylophone','Mallet percussion','Organ','Synthesizer','French horn','Trombone','Music']
def one(j):
    g,f,n=j; x,sr=load(R+f); m=mono(x); T=len(m)/sr; L=5; at=np.linspace(0,max(0,T-L),n) if n<=3 else np.linspace(5,max(5,T-L-5),n); rows=[]
    for s in at:
        w=m[int(s*sr):int((s+L)*sr)]
        if np.sqrt(np.mean(w**2))<1e-4: continue
        w=level(w); y=yam(to(w,sr,16000)); c=cnn(to(w,sr,32000),5,5)[0]; rows.append(dict(group=g,file=f,at=float(s),yam={k:float(y[:,YN.index(k)].mean()) for k in PICK if k in YN},cnn={k:float(c[PN.index(k)]) for k in PICK if k in PN},top=[PN[i] for i in np.argsort(-c)[:5]]))
    return rows
if __name__=='__main__':
    with ProcessPoolExecutor(5) as ex: rows=[r for l in ex.map(one,JOB) for r in l]
    json.dump(rows,open(R+'out/trust.json','w')); G=[]; [G.append(r['group']) for r in rows if r['group'] not in G]
    print(f"{'group':24s} n  | CNN14 Choir med, share>0.1 | any voice>0.1 | YAMNet Choir med, share>.02 | most often in the five first")
    from collections import Counter
    for g in G:
        q=[r for r in rows if r['group']==g]; c=np.array([r['cnn']['Choir'] for r in q]); v=np.array([max(r['cnn'][k] for k in ('Choir','Singing','Chant','Vocal music')) for r in q]); y=np.array([r['yam']['Choir'] for r in q]); t=Counter(x for r in q for x in r['top'] if x not in('Music',)).most_common(4)
        print(f"{g:24s} {len(q):3d} | {np.median(c):.3f} {np.mean(c>.1):5.0%} | {np.mean(v>.1):5.0%} | {np.median(y):.3f} {np.mean(y>.02):5.0%} | {', '.join(a for a,_ in t)}")
    auc=lambda a,b: float(np.mean([(i>j)+.5*(i==j) for i in a for j in b]))
    for ear in('cnn','yam'):
        P=[r[ear]['Choir'] for r in rows if r['group']=='choir alone']; Pm=[r[ear]['Choir'] for r in rows if r['group']=='choir with orchestra']; S=[r[ear]['Choir'] for r in rows if r['group']=='string quartet' or r['group'] in('real strings','real violins','real cellos','real violas','real organ','real horn')]; O=[r[ear]['Choir'] for r in rows if r['group'].startswith('our')]
        print(ear,'AUC choir alone vs real strings/horn/organ %.3f, choir+orchestra vs same %.3f, choir alone vs ours %.3f'%(auc(P,S),auc(Pm,S),auc(P,O)))
