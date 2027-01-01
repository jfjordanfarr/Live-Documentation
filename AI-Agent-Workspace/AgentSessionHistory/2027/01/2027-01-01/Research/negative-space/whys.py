import re
t=open('/tmp/claude-1000/s/791865081162/scratchpad/negative/why-whole.txt').read()
parts=re.split(r'(?m)^(\d{4}-\d\d-\d\d · [0-9a-f]{8} · .*)$',t)
out=[]
for h,b in zip(parts[1::2],parts[2::2]):
    for s in re.split(r'(?<=[.!?])\s+|\n+',b):
        if re.search(r'\bwhy\b',s,re.I): out.append((h[:10],h[13:21],s.strip()))
q=[o for o in out if '?' in o[2]]
print(len(parts)//2,len(out),len(q))
open('/tmp/claude-1000/s/791865081162/scratchpad/negative/whys-all.txt','w').write('\n'.join(f'{d} {i} {s[:420]}' for d,i,s in out))
