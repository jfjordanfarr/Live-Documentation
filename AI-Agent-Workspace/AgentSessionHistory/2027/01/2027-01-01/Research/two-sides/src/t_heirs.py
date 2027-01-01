"""Heirs that git does not know: the hole fits, but the text was written anew. git's own word (renames at half the text or more) is read from git/<name>.ren.
Control: how well does the best of the files that came fit a gap that was dealt to a file at random?"""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_hole import fits
import collections
if __name__ == "__main__":
    T = collections.Counter()
    for n in (sys.argv[1:] or [x for x in ALL if os.path.exists(f"{HERE}/git/{x}.ren")]):
        m = Map(n); ren = collections.defaultdict(set); was = collections.defaultdict(set)
        for l in open(f"{HERE}/git/{n}.ren", errors='replace'):
            if l[0] == 'R': _, a, b = l.rstrip('\n').split('\t'); ren[a].add(b)
        alias = collections.defaultdict(set)
        for f, k, p in m.d.get('was', []): alias[f].add(p)
        tails = lambda p: p.split('/')
        def git(a, b):
            A = {m.paths[a]} | alias[a]; B = {m.paths[b]} | alias[b]
            for x in list(A):
                seen = {x}; st = [x]
                while st:
                    for y in ren.get(st.pop(), ()):
                        if y not in seen: seen.add(y); st.append(y)
                if seen & B: return True
            return False
        F = [x for x in fits(m) if x[2] is not None and x[3] >= .5 and x[4] >= .6 and x[5] >= 5 and 'vendor/' not in m.paths[x[1]]]
        g = [x for x in F if git(x[1], x[2])]; no = [x for x in F if not git(x[1], x[2])]
        T['fit'] += len(F); T['git'] += len(g)
        print(f"{n}: {len(F)} heirs by the hole (5+ round it, fit .5+); git calls {len(g)} a rename, {len(no)} not")
        for x in sorted(no, key=lambda x: -x[5] * x[3] ** 2)[:7]: print(f"      {m.days[x[0]][1]:>16s} {m.paths[x[1]]} -> {m.paths[x[2]]}  fit {x[3]:.2f} of {x[5]}")
    print(T)
