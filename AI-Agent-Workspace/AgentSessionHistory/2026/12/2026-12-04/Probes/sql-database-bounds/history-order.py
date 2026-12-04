"""Appleseed's names that code is joined to two or more scripts for, ordered by its installer's own list.

`Projects/Appleseed.Framework.Core/Update/Services.cs` runs, in the order `Setup/Scripts/History.xml` lists them, the
releases above the database's version. For each name of `members.mts --list` output whose creators all stand in
`Setup/Scripts`, this finds the last creator in that order, and whether that script drops the procedure before it
creates it again.

    python3 history-order.py <appleseed checkout> <members.mts --list output>

2026-12-04, builder sql. Paths, names and counts only.
"""
import re
import sys

root, listing = sys.argv[1].rstrip("/") + "/", sys.argv[2]
setup = "Master/Appleseed/WebSites/Appleseed/Setup/Scripts/"
history = open(root + setup + "History.xml", encoding="utf-8-sig", errors="replace").read()
order = {name: i for i, name in enumerate(re.findall(r"<Script>([^<]+)</Script>", history))}
groups, current = [], None
for line in open(listing, encoding="utf-8"):
    if " :: " in line and not line.startswith(" "):
        current = line.strip()
    elif line.startswith("    of: ") and current:
        groups.append((current, [p.strip() for p in line[8:].split(",")]))
listed = unique_last = drops_first = 0
last_scripts = {}
for key, creators in groups:
    if not all(c.startswith(setup) for c in creators):
        continue
    listed += 1
    positions = [order[c[len(setup):]] for c in creators]
    last = creators[positions.index(max(positions))]
    unique_last += positions.count(max(positions)) == 1
    short = last.rsplit("/", 1)[1]
    last_scripts[short] = last_scripts.get(short, 0) + 1
    name = key.split(" :: ")[1]
    text = open(root + last, encoding="utf-8-sig", errors="replace").read().lower()
    if re.search(r"drop\s+procedure\s+(\[?dbo\]?\.)?\[?" + re.escape(name.lower()) + r"\]?", text):
        drops_first += 1
print({
    "names": len(groups),
    "allInHistoryXml": listed,
    "oneLastScript": unique_last,
    "lastDropsThenCreates": drops_first,
    "withACreatorOutsideHistoryXml": len(groups) - listed,
    "linesToEarlierScripts": sum(len(c) - 1 for _, c in groups if all(x.startswith(setup) for x in c)),
})
print(sorted(last_scripts.items(), key=lambda kv: -kv[1]))
