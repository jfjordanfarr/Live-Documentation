"""Takes the tables that were measured from several makers' instruments into timbres.ts."""
import re,json
P='/workspaces/Live-Documentation/packages/explorer/src/client/scene/sound/timbres.ts'; s=open(P).read()
def block(f,title):
    t=open(f'second/{f}/README.md').read(); i=t.index(title); a=t.index('```',i)+3; return t[a:t.index('```',a)]
def struck(f,title,nominal,width=.16):
    rows=[]
    for line in block(f,title).strip().splitlines():
        row=json.loads(line.split('//')[0].strip().rstrip(',')); out=[]
        for k,n in enumerate(nominal):
            best=[r for r in row[1] if abs(r[0]/n-1)<width]; out.append([round(best[0][0],2) if k else 1,round(best[0][1]),round(best[0][2]),round(best[0][3],3 if best[0][3]<.1 else 2)] if best else [n,-60,-60,0.03])
        rows.append([row[0],out])
    return rows
def put(name,rows,about=None):
    global s
    num=lambda v:repr(int(v)) if float(v).is_integer() else repr(v)
    body=",\n".join("  ["+num(h)+", ["+", ".join("["+", ".join(num(x) for x in r) +"]" for r in rs)+"]]" for h,rs in rows)
    i=s.index(f"export const {name}: "); j=s.index("];\n",i)+3; k=s.rindex("\n/**",0,i)+1
    s=s[:k]+(about+"\n" if about else s[k:i])+f"export const {name}: StruckNotes = [\n{body}\n];\n"+s[j:]
m=struck('marimba','Mean of three makers',[1,4,10,18.5]); m.append([2793,[[1,0,0,.12],[3.8,-50,-46,.04],[10,-60,-60,.03],[18.5,-60,-60,.03]]])
for h,rs in m:
    for r in rs:
        if r[0]>9 and h<500: r[3]=min(r[3],.44 if h<160 else .3 if h<300 else .12)
put('MARIMBA',m,"/** A bar of rosewood over a tube: the second overtone is cut to be two octaves up, the third a good three. The mean of three makers' (January 1, 2027): they ring half as long as the first one did. */")
x=struck('xylophone','Iowa, hard rubber mallets, in the form',[1,3,6.5,10.9]); put('XYLOPHONE',x,"/** The harder, drier one, whose second overtone is a twelfth up. Struck with rubber: the owner found the first recordings, struck with something harder, \"rather glassy\", and what was glassy is that their third tone stayed for 0.3 seconds, where here it is gone in 0.1. */")
v=struck('vibraphone','Mean of three makers',[1,4,10.3,18]); v.append([2100,[[1,0,0,3],[3.9,-44,-38,.12],[10,-60,-50,.04],[18,-60,-60,.03]]]); put('VIBRAPHONE',v,"/** Bars of metal under soft mallets, the mean of three makers'. */")
g=struck('glockenspiel','Mean of two makers',[1,2.85,5.5,9.1]); g.insert(0,[394,[[1,0,0,9],[3,-26,-22,1],[5.75,-8,-5,.8],[9.1,-34,-14,1.4]]]); put('GLOCKENSPIEL',g,"/** Bars of steel, bare: the overtones of a free bar. The mean of two makers', under plastic mallets, which let the note itself stand out. */")
def held(f):
    t=block(f,'(2 makers)' if f=='trombone' else 'soft (3 makers)') if False else open(f'second/{f}/README.md').read(); t=t[t.rindex('```\n',0,t.index('soft (')):]
    rows=[]; 
    for m in re.finditer(r'(\d+): soft \(\d makers?\) (\[[^\]]*\])\s+hard \(\d makers?\) (\[[^\]]*\])',t): rows.append([int(m[1]),json.loads(m[2]),json.loads(m[3])])
    return rows
for f,name in (('trombone','TROMBONE'),('horn','HORN')):
    rows=held(f); body=",\n".join(f"  [{h}, [{', '.join(map(str,a))}], [{', '.join(map(str,b))}]]" for h,a,b in rows); i=s.index(f"export const {name}: HeldNotes = ["); j=s.index("];\n",i)+3; s=s[:i]+f"export const {name}: HeldNotes = [\n{body}\n];\n"+s[j:]; print(f,[r[0] for r in rows],[len(r[1]) for r in rows])
s=s.replace("/** Slide trombone. */","/** Slide trombone, the mean of three makers'. */").replace("/** Horn in F. The lowest have next to nothing of the note itself, and it is heard all the same. */","/** Horn in F, the mean of three makers'. The lowest have little of the note itself, and it is heard all the same. */")
open(P,'w').write(s)
