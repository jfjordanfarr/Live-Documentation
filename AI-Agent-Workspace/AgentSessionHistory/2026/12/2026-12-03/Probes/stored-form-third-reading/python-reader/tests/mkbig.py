"""Big and adversarial files into $TMPDIR/big/: mkbig.py"""
import os, sys, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import reader as R
sys.path.insert(0, HERE)
from mkbin_helpers import *  # noqa
OUT = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'big')
os.makedirs(OUT, exist_ok=True)
H = ['[null,"format","fact-pack",1]', '[null,"location",".mdmd","layer-4",".mdmd.md"]', '[null,"scanner","big"]']
rnd = random.Random(5)
# 1. many files, each with a few links: a realistic large scan
L = list(H); N = 40000
PATHS = sorted('d%02d/f%05d.ts' % (i % 50, i) for i in range(N))
for i in range(N):
    p = PATHS[i]
    L.append('["%s","file",4,"implementation",null]' % p)
    L.append('["%s","authored","### Purpose\\nfile %d"]' % (p, i))
    L.append('["%s","symbol",{"name":"s%d","slug":"s","kind":"function","flags":[],"references":[{"role":"Returns","types":[{"name":"T","link":"../%s.mdmd.md#t"}]}],"sections":[{"title":"Summary","body":["text %d"]}],"documentation":[]}]' % (p, i, PATHS[(i * 7) % N], i))
    for k in range(3):
        j = rnd.randrange(N)
        L.append('["%s","dependency",{"label":"dep%d","link":"../%s.mdmd.md","qualifiers":[]}]' % (p, k, PATHS[j]))
L.append('[null,"end",%d]' % N)
write_text_and_bin('many-files', L, OUT)
# 2. one long path, a link repeated many times (link-rule cache, text bound)
longp = '/'.join(['seg%03d' % i for i in range(150)]) + '/x.ts'
L = list(H) + ['["%s","file",0,null,null]' % longp, '["%s","authored",""]' % longp]
L += ['["%s","dependency",{"label":"l","link":"x.ts.mdmd.md#a","qualifiers":[]}]' % longp] * 100000
L.append('[null,"end",1]')
write_text_and_bin('long-path-many-links', L, OUT)
# 3. many distinct strings (string table, duplicate check)
L = list(H) + ['["a","file",0,null,null]', '["a","authored",""]']
L.append('["a","symbol",{"name":"n","kind":"k","flags":[%s],"references":[],"sections":[],"documentation":[]}]' % ','.join('"%x"' % i for i in range(400000)))
L.append('[null,"end",1]')
write_text_and_bin('many-strings', L, OUT)
# 4. one huge list of one repeated string: a section near the limit of raw size
L = list(H) + ['["a","file",0,null,null]', '["a","authored",""]']
L.append('["a","dependency",{"label":"q","qualifiers":[%s]}]' % ','.join(['"q"'] * 3000000))
L.append('[null,"end",1]')
write_text_and_bin('huge-list', L, OUT)
for f in sorted(os.listdir(OUT)):
    print(f, os.path.getsize(os.path.join(OUT, f)))
