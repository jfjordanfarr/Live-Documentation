# ask.py: three questions. How much of a bar lies on one chord in real music and in ours, on strong places and between them; which notes rub; why lines do not come back
from real import *
import warnings; warnings.filterwarnings("ignore")
def chords(scale, step, n): return [frozenset(scale[(r + step * k) % 7] for k in range(n)) for r in range(7)]
MAJ = [0, 2, 4, 5, 7, 9, 11]
def fit(m, steps=(0, .5)):
    """Share of notes on the best chord of a bar, for triads, sevenths and fourths of the piece's own scale; and the same for notes on the beat against those off it."""
    n = m["notes"]; pc = np.bincount([int(x[1]) % 12 for x in n], minlength=12).astype(float); home = max(range(12), key=lambda h: sum(pc[(h + s) % 12] for s in MAJ)); scale = [(home + s) % 12 for s in MAJ]; B = np.array(m["bars"]); out = {k: 0 for k in ("triad", "seventh", "fourths")}; tot = 0; bars = {}
    for x in n: bars.setdefault(int(max(0, np.searchsorted(B, x[0] + .03) - 1)), []).append(x)
    S = {"triad": chords(scale, 2, 3), "seventh": chords(scale, 2, 4), "fourths": chords(scale, 3, 4)}; on = off = On = Off = 0
    for b, v in bars.items():
        tot += len(v)
        for k, c in S.items(): out[k] += max(sum(int(x[1]) % 12 in q for x in v) for q in c)
        best = max(S["seventh"] + S["fourths"], key=lambda q: sum(int(x[1]) % 12 in q for x in v)); ln = (B[b + 1] if b + 1 < len(B) else B[b] + 2.4) - B[b]
        for x in v:
            p = (x[0] - B[b]) / ln; strong = min(abs(p - q) for q in (0, .25, 1/3, .5, 2/3, .75, 1)) < .02; h = int(x[1]) % 12 in best
            if strong: On += 1; on += h
            else: Off += 1; off += h
    return [out["triad"] / tot, out["seventh"] / tot, out["fourths"] / tot, on / max(1, On), off / max(1, Off)]
def steps(m):
    g = groups(m["notes"]); top = [(c[0][0], max(x[1] for x in c)) for c in g]; d = np.array([abs(b[1] - a[1]) for a, b in zip(top, top[1:]) if b[0] - a[0] < .6]); return [100 * np.mean((d >= a) & (d <= b)) for a, b in ((0, 0), (1, 2), (3, 4), (5, 7), (8, 12), (13, 99))] if len(d) else [np.nan] * 6
def rate(path):
    m = read(path); return (fit(m), steps(m)) if m and len(m["notes"]) > 150 else None
if __name__ == "__main__":
    G = json.load(open(f"{ROOT}/data/picked.json")); show = lambda n, L: print(f"{n:15s} on one triad {np.nanmedian([x[0][0] for x in L]):.2f} seventh {np.nanmedian([x[0][1] for x in L]):.2f} fourths {np.nanmedian([x[0][2] for x in L]):.2f}; on the beat {np.nanmedian([x[0][3] for x in L]):.2f} between {np.nanmedian([x[0][4] for x in L]):.2f} | same, step, third, 4th-5th, to octave, over:", *[f"{np.nanmedian([x[1][i] for x in L]):3.0f}" for i in range(6)])
    with ProcessPoolExecutor(6) as ex:
        for k, v in G.items(): show(k, [x for x in ex.map(rate, [f"{ROOT}/data/pdmx-mid/" + x["path"][2:] for x in v[:60]]) if x])
    for d in sys.argv[1:]: M = [ours(f) for f in sorted(glob.glob(f"{ROOT}/data/{d}/*.json"))]; show(d, [(fit(m), steps(m)) for m in M])
    # who rubs
    d = sys.argv[1]; kind = lambda n: "last" if n.get("ends") else "figure" if n.get("sung") is not None else "run"; C = {}; same = {}
    files = pitch = near = tot = 0
    for f in sorted(glob.glob(f"{ROOT}/data/{d}/*.json")):
        D = json.load(open(f)); hb = D["houseBy"]; n = [x for x in D["score"]["notes"] if x["voice"] not in SILENT]
        for i, a in enumerate(n):
            for b in n[i+1:i+40]:
                if b["at"] - a["at"] > .03: break
                e = abs(round(12 * math.log2(a["hertz"] / b["hertz"]))); k = (" + ".join(sorted((kind(a), kind(b)))), "one building" if hb[a["files"][0]] == hb[b["files"][0]] else "two"); C.setdefault(k, [0, 0]); C[k][0] += 1; C[k][1] += e in (1, 2, 13)
        by = {}
        for x in n: by.setdefault(hb[x["files"][0]], []).append(x)
        for L in by.values():
            sets = [dict(), dict(), dict()]
            for i in range(len(L) - 3):
                w = L[i:i+4]
                if w[3]["at"] - w[0]["at"] > 3: continue
                tot += 1
                for q, key in enumerate((tuple(x["files"][0] for x in w), tuple(round(12 * math.log2(x["hertz"] / 41.7)) for x in w), tuple(np.sign(round(12 * math.log2(b["hertz"] / a["hertz"]))) for a, b in zip(w, w[1:])))):
                    hit = key in sets[q]; sets[q][key] = 1
                    if q == 0: files += hit
                    elif q == 1: pitch += hit
    for k, v in sorted(C.items()): print(k, v[0], "pairs at once, rub", round(v[1] / v[0], 2))
    print(f"four strokes in a row of one building heard before: the same files {files/tot:.2f}, the same notes {pitch/tot:.2f}")
