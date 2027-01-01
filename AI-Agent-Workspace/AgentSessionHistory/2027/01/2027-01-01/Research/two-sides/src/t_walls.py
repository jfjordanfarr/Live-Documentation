"""Rules nobody wrote: pairs of places where, by how busy each is with wires, many should run and none does; and the day one of them was broken after years."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
import collections, math
def place(p, deep=3): return '/'.join(p.split('/')[:-1][:deep]) or '.'
def grid(m, snap):
    al, us = snap; w = [(a, b) for a, v in us.items() for b in v if b in al]; o = collections.Counter(); i = collections.Counter(); q = collections.defaultdict(list)
    for a, b in w:
        A, B = place(m.paths[a]), place(m.paths[b])
        o[A] += A != B; i[B] += A != B; q[A, B].append((a, b))
    T = sum(o.values()); return o, i, q, T
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); o, i, q, T = grid(m, m.snap[-1]); walls = []
        for A in o:
            for B in i:
                if A != B and not q.get((A, B)) and not A.startswith(B) and not B.startswith(A):
                    walls.append((o[A] * i[B] / max(1, T), A, B, len(q.get((B, A), ()))))
        walls.sort(reverse=True)
        print(f"{n}: places {len(set(o)|set(i))}; empty pairs where 5+ wires were to be expected: {sum(w[0] >= 5 for w in walls)} of {sum(1 for A in o for B in i if A != B and o[A]*i[B]/max(1,T) >= 5)}")
        for e, A, B, back in walls[:3]: print(f"      none though {e:.0f} expected: {A} -> {B}  (the other way {back})")
        # breaches
        ser = [grid(m, s) for s in m.snap]; br = []
        for A in o:
            for B in i:
                if A == B or A.startswith(B) or B.startswith(A): continue
                tot = 0; start = None
                for k, (oo, ii, qq, TT) in enumerate(ser):
                    e = oo[A] * ii[B] / max(1, TT); c = len(qq.get((A, B), ()))
                    if c:
                        if tot and start is not None:
                            yrs = (m.days[k][0] - m.days[start][0]) / 31557600000
                            if e >= 4 and yrs >= (0.3 if n == 't3code' else 2): br.append((e * yrs**.5, e, yrs, k, A, B, qq[A, B][:2], len(q.get((A, B), ()))))
                        break
                    if e >= 2 and start is None: start = k; tot = 1
        for s, e, y, k, A, B, w, now in sorted(br, reverse=True)[:3]:
            print(f"      held {y:.1f} years, {e:.0f} expected, broken {m.days[k][1]}: {A} -> {B} by {m.paths[w[0][0]]} -> {m.paths[w[0][1]]}; today {now}")
