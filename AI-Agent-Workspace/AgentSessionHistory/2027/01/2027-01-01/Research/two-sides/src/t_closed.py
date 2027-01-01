"""No circle of uses can come about by adding files that use what is there: somebody old has to reach for somebody newer.
For every day: the knots, which files they hold; the day a knot grew most, and the new wires among its files on that day that made it."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_order import knots
import networkx as nx
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); prev = set(); pw = set(); big = []; series = []
        first = {}
        for k, (al, us) in enumerate(m.snap):
            for f in al: first.setdefault(f, k)
            w = {(a, b) for a, v in us.items() for b in v if b in al and a != b}; ks = knots(list(w)); K = set(ks[0]) if ks else set()
            series.append(len(K))
            # files that were there the day before, and are now in the largest knot and were in none
            old = {f for c in knots(list(pw)) for f in c} if k else set()
            grew = [f for f in K - old if f in (m.snap[k - 1][0] if k else ())]
            if len(grew) >= 3:
                new = [(a, b) for a, b in w - pw if a in K and b in K]
                # one wire whose taking away undoes most
                g = nx.DiGraph([(a, b) for a, b in w if a in K and b in K]); tries = []
                for e in new[:150]:
                    h = g.copy(); h.remove_edge(*e); c = max(map(len, nx.strongly_connected_components(h))); tries.append((len(K) - c, e))
                tries.sort(reverse=True); big.append((len(grew), k, len(K), len(new), tries[:2]))
            pw = w
        print(f"{n}: largest knot over the days {series[::max(1, len(series)//12)]} last {series[-1]}")
        for g, k, size, nn, t in sorted(big, reverse=True)[:4]:
            print(f"    {m.days[k][1]:>16s}: {g} files that stood there fell into one knot of {size}, by {nn} new wires; " + "; ".join(f"without {m.paths[a]} -> {m.paths[b]} ({'older reaches for newer' if first[a] < first[b] else 'same day' if first[a] == first[b] else 'newer uses older'}) {c} fewer" for c, (a, b) in t))
