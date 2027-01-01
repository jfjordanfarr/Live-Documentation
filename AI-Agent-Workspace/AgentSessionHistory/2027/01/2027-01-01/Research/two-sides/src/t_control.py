"""Two checks of the hole. (1) Files that did not go: how often does some newcomer of the same month seem to fit the place of one of them? (2) The name stayed and the place changed hands."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_hole import hood, fits
import collections, math
def sim(h, g, w):
    a = sum(w(x) for x in h & g); return a / max(1e-9, sum(w(x) for x in h | g)), a / max(1e-9, sum(w(x) for x in h))
if __name__ == "__main__":
    T = collections.Counter(); rng = np.random.default_rng(4)
    for n in (sys.argv[1:] or ALL):
        m = Map(n); H = [hood(s) for s in m.snap]; asked = hit = real = rhit = 0; same = []
        took = {(x[0], x[1]): x for x in fits(m)}
        for k in range(1, len(m.snap)):
            A, B = m.snap[k - 1][0], m.snap[k][0]; gone, new = A - B, B - A
            if not gone or not new: continue
            w = lambda x: 1 / math.log2(2 + len(H[k - 1].get(x[1], ())))
            inv = collections.defaultdict(list)
            for c in new:
                for x in H[k].get(c, ()): inv[x].append(c)
            stay = [f for f in A & B if len(H[k - 1].get(f, ())) >= 5]
            for f in (stay if len(stay) < 60 else rng.choice(stay, 60, False)):
                h = H[k - 1][f]; cs = {c for x in h for c in inv.get(x, ())}; asked += 1
                hit += any(a >= .5 and b >= .6 for a, b in (sim(h, H[k][c], w) for c in cs))
            G = [(g, H[k - 1][g]) for g in gone if len(H[k - 1].get(g, ())) >= 6]
            for g, h in G[:40]:
                for f in {x[1] for y in h for x in H[k].get(y[1], ())} & A & B:
                    a, b = sim(h, H[k].get(f, set()), w)
                    if a >= .5 and b >= .6 and sim(h, H[k - 1].get(f, set()), w)[0] < .25: same.append((a * len(h), m.days[k][1], m.paths[g], m.paths[f], round(a, 2), len(h)))
        T['asked'] += asked; T['hit'] += hit
        print(f"{n:16s} files that stayed, asked {asked}, a newcomer seems to fit {hit} ({hit/max(1,asked):.1%})", *[f"\n      name stayed, place changed hands: {x}" for x in sorted(same, reverse=True)[:4]], flush=True)
    print(T, T['hit'] / T['asked'])
