# What is measured of a piece, at each scale, by the same code for real music, for ours and for ours shuffled.
import sys; sys.path.insert(0, "/tmp/claude-1000/s/791865081162/scratchpad/music-study/src"); from common import *
import zlib
def ac(x, k=1):
    x = np.asarray(x, float)
    return float(np.corrcoef(x[:-k], x[k:])[0, 1]) if len(x) > k + 4 and x.std() > 1e-9 else np.nan
def slope(x):  # exponent of the spectrum of a series: 0 is a coin, 1 is pink, 2 a drunkard's walk
    x = np.asarray(x, float); n = len(x)
    if n < 64: return np.nan
    x = x - x.mean(); f = np.fft.rfftfreq(n)[1:]; p = np.abs(np.fft.rfft(x * np.hanning(n)))[1:] ** 2; e = np.logspace(np.log10(f[0] * 2), np.log10(.45), 12); X, Y = [], []
    for a, b in zip(e, e[1:]):
        w = (f >= a) & (f < b)
        if w.any() and p[w].mean() > 0: X.append(np.log10(f[w].mean())); Y.append(np.log10(p[w].mean()))
    return -float(np.polyfit(X, Y, 1)[0]) if len(X) > 5 else np.nan
RATIOS = [1/2, 1/3, 2/3, 1/4, 3/4]
TOL = .03  # of a pair of waits: what a hand is off, and what an ear forgives
def measure(m):
    n = m["notes"]; g = groups(n); t = np.array([c[0][0] for c in g]); io = np.diff(t); top = np.array([max(x[1] for x in c) for c in g]); R = {}
    near = (io < 1.0); d = np.diff(top)[near]; p = np.array([x[1] for x in n], float)
    R["strokes/s"] = len(g) / (t[-1] - t[0]); R["notes/stroke"] = len(n) / len(g); R["wait ms"] = 1000 * np.median(io); R["under 100 ms"] = float((io < .1).mean())
    R["leap"] = float(np.abs(d).mean()); R["same note"] = float((d == 0).mean()); R["step<=2"] = float(((np.abs(d) <= 2) & (d != 0)).mean()); R["over octave"] = float((np.abs(d) > 12).mean())
    big = [(top[i+1]-top[i], top[i+2]-top[i+1]) for i in range(len(top)-2) if abs(top[i+1]-top[i]) >= 7 and io[i] < 1 and io[i+1] < 1]
    R["leap turns back"] = float(np.mean([a * b < 0 for a, b in big])) if len(big) > 5 else np.nan
    R["pitch 1/f"] = slope(top); R["pitch lag1"] = ac(top)
    a, b = io[:-1], io[1:]; r = a / (a + b + 1e-9); ok = (a < 2) & (b < 2); R["simple ratios"] = float(np.mean([min(abs(x - q) for q in RATIOS) < TOL for x in r[ok]])); R["even waits"] = float((np.abs(r[ok] - .5) < TOL).mean())
    # bars: where strokes fall, and what bars have in common
    B = np.array(m["bars"]); B = B[B <= t[-1] + .01]; w = np.clip(np.searchsorted(B, np.array([x[0] for x in n]) + .03, "right") - 1, 0, len(B) - 1); ln = np.append(np.diff(B), np.median(np.diff(B)) if len(B) > 1 else 2)
    bars = [[] for _ in B]
    for x, i in zip(n, w): bars[i].append(x)
    full = [i for i, c in enumerate(bars) if c]; R["bar s"] = float(np.median(ln)); R["empty bars"] = 1 - len(full) / len(bars)
    rh = {i: np.array([c[0][0] - B[i] for c in groups(bars[i])]) for i in full}; pc = {i: np.bincount([int(x[1]) % 12 for x in bars[i]], minlength=12).astype(float) for i in full}; ps = {i: frozenset(int(x[1]) for x in bars[i]) for i in full}
    def beat(x, y, tol=.035):
        m = 0; j = 0
        for v in x:
            while j < len(y) and y[j] < v - tol: j += 1
            if j < len(y) and abs(y[j] - v) <= tol: m += 1; j += 1
        return m / max(1, len(x) + len(y) - m)
    jac = lambda x, y: len(x & y) / max(1, len(x | y)); cos = lambda x, y: float(x @ y / (np.linalg.norm(x) * np.linalg.norm(y) + 1e-9))
    nxt = [(i, j) for i, j in zip(full, full[1:]) if j - i <= 2]
    if nxt: R["rhythm as last bar"] = float(np.mean([beat(rh[i], rh[j]) for i, j in nxt])); R["notes as last bar"] = float(np.mean([jac(ps[i], ps[j]) for i, j in nxt])); R["harmony as last bar"] = float(np.mean([cos(pc[i], pc[j]) for i, j in nxt]))
    four = [max(beat(rh[i], rh[j]) for j in full[max(0, k-8):k]) for k, i in enumerate(full) if k]; R["rhythm in last 8"] = float(np.mean(four)) if four else np.nan
    four = [max(jac(ps[i], ps[j]) for j in full[max(0, k-8):k]) for k, i in enumerate(full) if k]; R["notes in last 8"] = float(np.mean(four)) if four else np.nan
    R["names a bar"] = float(np.mean([(pc[i] > 0).sum() for i in full])); cnt = np.array([len(c) for c in bars], float); R["density swings"] = float(cnt[cnt > 0].std() / cnt[cnt > 0].mean()); R["density lag1"] = ac(np.log1p(cnt))
    rub = tot = 0
    for i in range(len(g)):
        now = [x for c in g[i:i+1] for x in c]
        for q in range(len(now)):
            for s in range(q + 1, len(now)):
                e = abs(now[q][1] - now[s][1])
                if e: tot += 1; rub += e in (1, 2, 13)
    R["rub struck together"] = rub / tot if tot > 9 else np.nan
    lo, hi = np.percentile(p, [20, 80]); R["span 10-90"] = float(np.percentile(p, 90) - np.percentile(p, 10))
    tl = np.unique([round(x[0], 2) for x in n if x[1] <= lo]); th = np.unique([round(x[0], 2) for x in n if x[1] >= hi]); R["low wait/high wait"] = float(np.median(np.diff(tl)) / max(.01, np.median(np.diff(th)))) if len(tl) > 5 and len(th) > 5 else np.nan
    pos = np.array([(x[0] - B[i]) for x, i in zip(n, w)]); first = np.abs(pos) < .06; R["low on bar"] = float((p[first] <= lo).mean() / (p <= lo).mean()) if first.sum() > 5 else np.nan; R["notes on bar"] = float(first.mean() * np.median(ln) / .12)
    seq = list(top); k = 4; grams = {}; again = 0
    for i in range(len(seq) - k + 1):
        key = tuple(seq[i:i+k]); again += key in grams; grams[key] = 1
    R["4 notes heard before"] = again / max(1, len(seq) - k + 1)
    sym = bytes(min(255, max(0, int(x))) for x in top); q = bytes(int(min(40, round(x / np.median(io) * 4))) for x in io); z = lambda s: len(zlib.compress(s, 9)) / len(s)
    rng = random.Random(3); ss = list(sym); rng.shuffle(ss); qs = list(q); rng.shuffle(qs); R["pitch packs"] = z(sym) / z(bytes(ss)); R["rhythm packs"] = z(q) / z(bytes(qs))
    return R
