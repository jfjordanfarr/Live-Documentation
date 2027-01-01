"""Reads a map's history out of data/<name>.json into plain arrays; every file by its place in `paths`."""
import json, os, datetime as D
import numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALL = "bedtools brain-simulator bugnet commons-lang dbatools grape json-net libuv nvda online-boutique prometheus requests ripgrep samtools t3code tsqlt utplsql".split()
def day(ms): return D.datetime.fromtimestamp(ms / 1000, D.timezone.utc).strftime("%Y-%m-%d")
class Map:
    def __init__(s, name):
        d = json.load(open(f"{HERE}/data/{name}.json")); s.name, s.d = name, d
        s.paths = d["paths"]; n = s.n = len(s.paths); at = {p: i for i, p in enumerate(s.paths)}
        s.kind = [""] * n; s.names = [[]] * n
        for f in d["files"]:
            if f[0] in at: s.kind[at[f[0]]] = f[1]; s.names[at[f[0]]] = f[3]
        # which building a file stands in
        s.house = [-1] * n; s.houses = [x["name"] for x in d["systems"]]
        files = [at.get(f[0], -1) for f in d["files"]]
        def walk(u, h):
            for x in u:
                if isinstance(x[4], dict): walk(x[4]["u"], h)
                elif files[x[4]] >= 0: s.house[files[x[4]]] = h
        for h, x in enumerate(d["systems"]):
            if x.get("nest"): walk(x["nest"]["u"], h)
        # the days: who is there, who uses whom
        s.days = [(x["at"], x["name"]) for x in d["days"]]; alive, uses = set(), {}; s.snap = []
        for x in d["days"]:
            alive |= set(x["came"]); alive -= set(x["left"])
            for u in x["uses"]: uses[u[0]] = [v for v in u[1:] if v != u[0]]
            s.snap.append((frozenset(alive), {a: uses.get(a, []) for a in alive if uses.get(a)}))
        s.alive, s.uses = s.snap[-1]; s.uses = {a: [b for b in v if b in s.alive] for a, v in s.uses.items()}
        s.wires = [(a, b) for a, v in s.uses.items() for b in v]
        # the changes
        s.moments = [dict(at=m["at"], words=m["words"], came=m["came"], changed=m["changed"], left=m["left"], lines=m.get("lines") or []) for m in d["moments"]]
        s.born = {}
        for k, m in enumerate(s.moments):
            for f in m["came"]: s.born.setdefault(f, k)
        for k, x in enumerate(d["days"]):
            pass
    def short(s, f): return s.paths[f]
