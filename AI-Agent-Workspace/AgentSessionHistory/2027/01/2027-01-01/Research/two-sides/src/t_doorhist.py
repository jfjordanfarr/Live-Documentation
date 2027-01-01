"""Doors through the years: for each pair of buildings, wires and doors on every day; the days on which the doors jumped, or fell while the wires did not."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_doors import doors, pairs
import collections
from scipy import sparse
from scipy.sparse.csgraph import maximum_bipartite_matching as match
def many(w):
    u = {a: i for i, a in enumerate({a for a, _ in w})}; v = {b: i for i, b in enumerate({b for _, b in w})}
    return int((match(sparse.csr_matrix((np.ones(len(w)), ([u[a] for a, _ in w], [v[b] for _, b in w])), (len(u), len(v))), 'column') >= 0).sum())
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); ser = collections.defaultdict(list)
        for k, (al, us) in enumerate(m.snap):
            q = pairs(m, [(a, b) for a, v in us.items() for b in v if b in al])
            for p, w in q.items(): ser[p].append((k, len(w), many(w)))
        ev = []
        for p, v in ser.items():
            d = {k: (w, x) for k, w, x in v}; prev = (0, 0)
            for k in range(v[0][0], len(m.snap)):
                cur = d.get(k, (0, 0))
                if k > v[0][0]:
                    dw, dd = cur[0] - prev[0], cur[1] - prev[1]
                    if prev[1] >= 3 and dd <= -max(2, .3 * prev[1]) and cur[0] >= .5 * prev[0]: ev.append((-dd / prev[1] * prev[0]**.5, 'fewer', k, p, prev, cur))
                    if prev[1] >= 1 and prev[0] >= 8 and dd >= max(3, .6 * prev[1]): ev.append((dd / prev[1] * cur[0]**.5, 'more', k, p, prev, cur))
                prev = cur
        print(n)
        for s, what, k, p, a, b in sorted(ev, reverse=True)[:5]: print(f"    {m.days[k][1]:>16s} {what:5s} {m.houses[p[0]]} -> {m.houses[p[1]]}  wires {a[0]} -> {b[0]}  doors {a[1]} -> {b[1]}")
