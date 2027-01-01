# One shape for all music: notes as [onset s, pitch in semitones (MIDI), loud 0..1, program or voice], bar edges in seconds.
import json, math, glob, os, random
import numpy as np
ROOT = "/tmp/claude-1000/s/791865081162/scratchpad/music-study"
SILENT = {"roots", "ties", "unread"}
def ours(path, echo=True):
    d = json.load(open(path)); s = d["score"]; out = []
    for n in s["notes"]:
        if n.get("silent") or n["voice"] in SILENT: continue
        p = 69 + 12 * math.log2(n["hertz"] / 440)
        out.append([n["at"], p, n["loud"], n["voice"], n["files"][0] if n["files"] else -1])
        if echo and n.get("again"): out.append([n["at"] + n["again"], p, n["loud"] * .4, n["voice"], n["files"][0]])
    off = np.median([x[1] - round(x[1]) for x in out])
    for x in out: x[1] = round(x[1] - off)
    out.sort(key=lambda x: x[0])
    return dict(name=d["page"], notes=out, bars=s["bars"], length=s["length"], starts=s["starts"], ends=s["ends"], score=s, doc=d)
def shuffled(m, what, seed=1):
    r = random.Random(seed); n = [list(x) for x in m["notes"]]
    if what == "pitch": p = [x[1] for x in n]; r.shuffle(p); [x.__setitem__(1, q) for x, q in zip(n, p)]
    if what == "time":  # the same waits between strokes, in another order; notes struck together stay together
        g = groups(n, .03); gaps = [g[i + 1][0][0] - g[i][0][0] for i in range(len(g) - 1)]; r.shuffle(gaps); t = g[0][0][0]
        for i, c in enumerate(g):
            d = t - c[0][0]
            for x in c: x[0] += d
            if i < len(gaps): t += gaps[i]
    n.sort(key=lambda x: x[0]); return {**m, "notes": n}
def groups(notes, within=.03):
    """Strokes: notes struck together, a chord rolled at up to 36 ms a note counted as one."""
    out = []
    for x in notes:
        if out and (x[0] - out[-1][0][0] <= within or x[0] - out[-1][-1][0] <= .036 and x[0] - out[-1][0][0] <= .15): out[-1].append(x)
        else: out.append([x])
    return out
