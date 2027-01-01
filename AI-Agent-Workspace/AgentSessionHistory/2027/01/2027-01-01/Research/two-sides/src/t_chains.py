"""One hole, several tenants: files that took over from one another by what stood round them. Needs t_hole."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_hole import fits
import collections
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); F = [x for x in fits(m) if x[2] is not None and x[3] >= .5 and x[4] >= .6 and 'vendor/' not in m.paths[x[1]]]; nxt = {x[1]: x for x in F}; has = {x[2] for x in F}
        ch = []
        for s in nxt:
            if s in has: continue
            c = [s]; w = []
            while c[-1] in nxt and nxt[c[-1]][2] not in c: w.append(nxt[c[-1]]); c.append(nxt[c[-1]][2])
            if len(c) >= 3: ch.append((len(c), sum(x[5] for x in w), c, w))
        ch.sort(reverse=True, key=lambda x: (x[0], x[1])); print(n, len(ch), 'holes with three tenants or more')
        for L, _, c, w in ch[:4]:
            print("     ", m.paths[c[0]] + "".join(f"  ->[{m.days[x[0]][1]}, {x[5]} round it, fit {x[3]:.2f}] {m.paths[x[2]]}" for x in w))
