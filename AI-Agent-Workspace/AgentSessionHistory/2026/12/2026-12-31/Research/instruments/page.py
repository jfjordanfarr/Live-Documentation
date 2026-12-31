"""Puts the listening page together: every instrument beside recordings of a real one at the same pitch, the families from small to large, and passages of two histories."""
import base64,glob,io,json,os,sys,numpy as np,soundfile as sf
from judge import SHIFT,real
from modes import load
W=[("Marimba","marimba","Code, large files"),("Xylophone","xylophone","Code, small files"),("Kalimba","kalimba","Docs"),("Glockenspiel","glockenspiel","Assets"),("Tubular bell","tubular","Assets, large"),("Vibraphone","vibraphone","Metal: code"),("Chimes","chimes","Metal: docs"),("Plucked string, low","cellopizz","A new connection far across a room"),("Plucked string, high","violinpizz","A new connection between neighbours"),("Cellos","cello","A new connection between buildings"),("Violins","violins","The same, when it is short"),("Trombone","trombone","The heaviest packages"),("Horn","horn","Heavy packages")]
def ogg(x,r):
    x=np.asarray(x,float); m=np.abs(x).max() or 1; b=io.BytesIO(); 
    if r==48000 and x.ndim==1: x=x[::1]
    y=x/m*0.8; f=sf.SoundFile(b,"w",r,1 if y.ndim==1 else y.shape[1],format="OGG",subtype="VORBIS")
    for i in range(0,len(y),4096): f.write(y[i:i+4096])
    f.close(); return "data:audio/ogg;base64,"+base64.b64encode(b.getvalue()).decode()
def fade(x,s): n=int(s*48000); x=x[:n].copy(); k=min(len(x),4800); x[-k:]*=np.linspace(1,0,k); return x
rows=[]
for name,w,what in W:
    R=[r for r in map(real,sorted(glob.glob(f"wav/{w}/*.wav"))) if r[2]]; hs=sorted({round(h,2) for _,_,h,_ in R}); pick=[hs[int(len(hs)*q)] for q in (.12,.5,.88)]; cells=[]
    for h in dict.fromkeys(pick):
        p=[q for _,q,k,_ in R if round(k,2)==h]; p=next((q for q in p if any(s in q.lower() for s in ("_v2","medium","_mf","_f_"))),p[-1]); ours,_=sf.read(f"same/{w}-{h:.2f}-0.7.wav"); cells.append((round(h),ogg(fade(load(p),2.4),48000),ogg(fade(ours,2.4),48000)))
    rows.append((name,what,cells))
runs=[("Files","from small to large: xylophone, then marimba",["runs/files.wav"]),("Tests","",["runs/tests.wav"]),("Docs","",["runs/docs.wav"]),("Assets","",["runs/assets.wav"]),("Packages","from light to heavy: pan flute, horn, trombone",["runs/packages.wav"]),("Connections inside a building","from near to far",["runs/plucks.wav"]),("Connections between buildings","out of the one, into the other; from near to far",["runs/bows.wav"])]
def raw(f): return np.fromfile(f,np.int16).reshape(-1,2)/32768
L="../listen/"; passages=[("ripgrep, June 2016 to May 2017","rg"),("T3 Code, December 2026","t3"),("T3 Code at the slowest speed","t3slow")]
btn=lambda src,label: f'<button data-src="{src}">{label}</button>'
html=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Instruments to hear</title><style>body{font:16px/1.45 system-ui;margin:2rem auto;max-width:62rem;padding:0 1rem;color-scheme:light dark}h2{font-size:1.1rem;margin:2.2rem 0 .5rem}table{border-collapse:collapse;width:100%}td,th{padding:.45rem .5rem .45rem 0;text-align:left;vertical-align:top;border-top:1px solid #8884;font-weight:400}th b{display:block}small{opacity:.7}button{font:inherit;padding:.2rem .7rem;margin:.1rem .25rem .1rem 0;border:1px solid #8888;border-radius:6px;background:none;color:inherit;cursor:pointer}button.on{background:#e8b500;color:#000}span.hz{display:block;font-size:.8rem;opacity:.7}.scroll{overflow-x:auto}</style><h1>Instruments to hear</h1><p>Press a button to hear it, and again to stop.</p>']
html.append('<h2>What each thing sounds like</h2><div class="scroll"><table>'+"".join(f'<tr><th><b>{a}</b><small>{b}</small></th><td>'+"".join(btn(ogg(sf.read(f)[0],48000),"Play") for f in fs)+'</td></tr>' for a,b,fs in runs)+'</table></div>')
html.append('<h2>The same passage in the three sets of instruments</h2><div class="scroll"><table>'+"".join(f'<tr><th>{t}</th><td>'+"".join(btn(ogg(raw(f"{L}{k}-{s}.s16"),44100),n) for s,n in (("wood","Wood"),("metal","Metal"),("pure-tones","Pure tones")))+'</td></tr>' for t,k in passages)+'</table></div>')
html.append('<h2>Each instrument beside a recording of a real one, at the same pitch</h2><div class="scroll"><table>'+"".join(f'<tr><th><b>{n}</b><small>{w}</small></th>'+"".join(f'<td><span class="hz">{h} Hz</span>{btn(a,"Recorded")}{btn(b,"Ours")}</td>' for h,a,b in c)+'</tr>' for n,w,c in rows)+'</table></div><p><small>Recordings: <a href="https://github.com/sgossner/VCSL">VCSL</a> and <a href="https://github.com/sgossner/VSCO-2-CE">VSCO 2 Community Edition</a> by Versilian Studios, given to everyone under CC0. None of them is in the product.</small></p>')
html.append('<script>let now=null,on=null;const stop=()=>{now?.pause();on?.classList.remove("on");now=on=null};document.addEventListener("click",e=>{const b=e.target.closest("button[data-src]");if(!b)return;const same=b===on;stop();if(same)return;now=new Audio(b.dataset.src);on=b;b.classList.add("on");now.onended=stop;now.play()});</script></html>')
open(sys.argv[1],"w").write("\n".join(html)); print(os.path.getsize(sys.argv[1])/1e6,"MB",[(n,[h for h,_,_ in c]) for n,_,c in rows])
