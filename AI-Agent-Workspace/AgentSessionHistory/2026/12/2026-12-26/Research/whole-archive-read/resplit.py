import os,re,glob
src='cond2'; out='parts2'
os.makedirs(out,exist_ok=True)
files=sorted(glob.glob(src+'/**/*.md',recursive=True))
n=0;idx=[]
for f in files:
    b=os.path.basename(f)
    m=re.search(r'(2026-\d\d-\d\d\.\d+)',b)
    if not m or m.group(1)<'2026-10-20': continue
    lines=open(f,encoding='utf8').read().splitlines(True)
    total=sum(len(l.encode()) for l in lines)
    k=max(1,-(-total//68000)); target=total/k
    parts=[];cur=[];size=0
    for i,l in enumerate(lines):
        L=len(l.encode())
        blk=l.startswith('[L') or l.startswith('=====')
        if cur and ((size+L>70000) or (size>=target and blk and len(parts)<k-1)):
            parts.append(cur);cur=[];size=0
        cur.append(l);size+=L
    if cur: parts.append(cur)
    for j,p in enumerate(parts,1):
        n+=1
        name=f'{n:03d}-{m.group(1)}.{j}of{len(parts)}.md'
        open(f'{out}/{name}','w',encoding='utf8').write(''.join(p))
        idx.append((name,sum(len(l.encode()) for l in p)))
print(n)
for a,b in idx: print(a,b//1000,end='; ')
