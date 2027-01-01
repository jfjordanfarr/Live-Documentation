# intervals.py <dir>: between files struck one after another: within one run of one building, in figures and outside them; and what each step of the writing does to them
from common import *; import sys
d = sys.argv[1]; tot = {}
for p in sorted(glob.glob(f"{ROOT}/data/{d}/*.json")):
    D = json.load(open(p)); hb = D["houseBy"]; own = {int(k): 12 * v for k, v in D["own"].items()}; by = {}
    for n in D["score"]["notes"]:
        if n["voice"] in SILENT or n.get("silent"): continue
        by.setdefault(hb[n["files"][0]], []).append(n)
    for L in by.values():
        for a, b in zip(L, L[1:]):
            w = b["at"] - a["at"]
            if w > .6 or a["files"][0] == b["files"][0]: continue
            kind = "together" if w < .03 else "figure" if a.get("sung") is not None and a.get("sung") == b.get("sung") else "run"
            tot.setdefault((kind, "heard"), []).append(abs(12 * math.log2(b["hertz"] / a["hertz"]))); tot.setdefault((kind, "own notes"), []).append(abs(own[a["files"][0]] - own[b["files"][0]]))
for k, v in sorted(tot.items()):
    h = np.bincount(np.minimum(np.round(v).astype(int), 25), minlength=26) / len(v) * 100; print(f"{k[0]:9s}{k[1]:10s} n {len(v):6d} mean {np.mean(v):5.1f}  step(1-2) {h[1:3].sum():3.0f}  third(3-4) {h[3:5].sum():3.0f}  fourth,fifth(5-7) {h[5:8].sum():3.0f}  to octave(8-12) {h[8:13].sum():3.0f}  over {h[13:].sum():3.0f}  same {h[0]:3.0f}")
