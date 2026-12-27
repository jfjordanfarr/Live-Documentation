# For each source: which non-empty lines have no counterpart in the condensed copy, and what do they look like?
import re,sys,os,collections,importlib.util
S='/tmp/claude-1000/s/540309568492/scratchpad'
tool=re.compile(r'^\s*(Read |Reviewed |Using "|Created |Edited |Replacing |Searched |Ran terminal command|Made changes\.|Continue to iterate\?|\[object Object\]|Summarized conversation history|```\w*$)')
norm=lambda s: re.sub(r'[^a-z0-9]+','',s.lower())
shape=collections.Counter()
for src in sys.argv[1:]:
    b=os.path.basename(src); L=open(src,encoding='utf-8',errors='replace').read().split('\n')
    c=open(f'{S}/cond/{b}',encoding='utf-8').read(); C=norm(c)
    drop=[];kinds=collections.Counter()
    for i,l in enumerate(L):
        if not l.strip(): continue
        t=re.sub(r'\]\(file:[^)]*\)','',l); t=re.sub(r'^(jfjordanfarr|GitHub Copilot): ?','',t)
        n=norm(t)
        if len(n)<12 : continue
        if n in C or n[:60] in C: continue
        if tool.match(l): kinds['tool']+=1; continue
        kinds['other']+=1
        if len(l.split())>=12: drop.append((i+1,l.strip()[:150]))
    own=sum(1 for l in L if l.startswith('jfjordanfarr:')); cop=sum(1 for l in L if l.startswith('GitHub Copilot:'))
    heads=collections.Counter(m.group(1) for l in L for m in [re.match(r'^(\**#{0,4} ?[A-Z][\w .]{2,24}):',l)] if m)
    print(b,'owner',own,'copilot',cop,'dropped-tool',kinds['tool'],'dropped-other',kinds['other'],'prose-like',len(drop))
    if '-v' in os.environ.get('V',''):
        for d in drop[:int(os.environ.get('N','6'))]: print('     ',d)
