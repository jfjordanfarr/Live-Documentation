"""The hole outlives the file. When a file goes, those who used it and whom it used are left standing round a gap. Which of the files that came at that time fits it?
Truth to hold it against: files that only moved (same name, another folder, in the same change)."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
import collections, math
def hood(snap):
    alive, uses = snap; h = collections.defaultdict(set)
    for a, v in uses.items():
        for b in v:
            if b in alive: h[a].add((1, b)); h[b].add((0, a))
    return h
def fits(m, least=3, rounds=3):
    """for each file that went, the files that came between the same two days (or the next), best first"""
    H = [hood(s) for s in m.snap]; out = []
    for k in range(1, len(m.snap)):
        A, B = m.snap[k - 1][0], m.snap[k][0]; gone = [f for f in A - B]; new = [f for f in B - A]
        if not gone or not new: continue
        cand = [f for f in new if len(H[k].get(f, ())) >= 2]; now = {}
        deg = collections.Counter(x[1] for f in H[k - 1] for x in H[k - 1][f]); wt = lambda x: 1 / math.log2(2 + len(H[k - 1].get(x[1], ())))
        for _ in range(rounds):
            tr = lambda x: (x[0], now.get(x[1], x[1]))
            inv = collections.defaultdict(list)
            for c in cand:
                for x in H[k][c]: inv[x].append(c)
            best = {}; claim = []
            for g in gone:
                h = H[k - 1].get(g, set())
                if len(h) < least: continue
                hh = {tr(x): wt(x) for x in h}; size = sum(hh.values()); sc = collections.Counter()
                for x, w in hh.items():
                    for c in inv.get(x, ()): sc[c] += w
                r = []
                for c, s in sc.items():
                    sc2 = sum(1 / math.log2(2 + len(H[k].get(x[1], ()))) for x in H[k][c]); r.append((s / (size + sc2 - s), s / size, c))
                r.sort(reverse=True); best[g] = r[:5]
                if r: claim.append((r[0][0], g, r[0][2]))
            nxt = {}; used = set()
            for s, g, c in sorted(claim, reverse=True):
                if c not in used: nxt[g] = c; used.add(c)
            if nxt == now: break
            now = nxt
        for g, r in best.items():
            rr = [x for x in r if x[2] == now.get(g)] or r[:0]
            out.append((k, g, now.get(g), rr[0][0] if rr else 0, rr[0][1] if rr else 0, len(H[k - 1][g]), r, len(cand)))
    return out
if __name__ == "__main__":
    tot = collections.Counter()
    for n in (sys.argv[1:] or ALL):
        m = Map(n); base = lambda f: m.paths[f].rsplit('/', 1)[-1]
        # truth: same change, one left and one came with the same name
        moved = {}
        for q in m.moments:
            by = collections.defaultdict(list)
            for c in q['came']: by[base(c)].append(c)
            for g in q['left']:
                if len(by[base(g)]) == 1: moved[g] = by[base(g)][0]
        F = fits(m); t = [(k, g, c, s, cov, r, nc) for k, g, c, s, cov, d, r, nc in F if g in moved and m.born.get(moved[g]) is not None and moved[g] in m.snap[k][0]]
        ok = sum(c == moved[g] for k, g, c, *_ in t); chance = np.mean([1 / max(1, x[-1]) for x in t]) if t else 0
        tot['t'] += len(t); tot['ok'] += ok
        print(f"{n:16s} went with 3+ neighbours {len(F):4d}; of {len(t):4d} known moves the hole alone finds {ok:4d} ({ok/max(1,len(t)):.0%}), by luck {chance:.0%}")
        rest = [x for x in F if x[1] not in moved and x[2] is not None and x[3] >= .3 and x[5] >= 5 and base(x[1]) != base(x[2])]
        for k, g, c, s, cov, d, r, nc in sorted(rest, key=lambda x: -x[3] * math.log(x[5]))[:6]:
            print(f"      {m.days[k][1]:>16s}  {m.paths[g]}  ->  {m.paths[c]}   fit {s:.2f}, {d} round it")
    print(tot, tot['ok'] / tot['t'])
