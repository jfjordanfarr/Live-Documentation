"""A seeded sample of the joins `project-creator.mts --list` would draw, laid out for reading by hand: where the caller
writes the name (line and the words about it), and where the project's script and each other creator create it.

    python3 project-sample.py <corpus folder> <project-creator list> <count> <seed>

2026-12-04, builder sql. Prints paths, line numbers and verbs; the reader opens the lines.
"""
import random
import re
import sys

root, listing, count, seed = sys.argv[1].rstrip("/") + "/", sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
rows, current = [], None
for line in open(listing, encoding="utf-8"):
    if " :: " in line and not line.startswith(" "):
        current = {"key": line.strip()}
    elif current is not None and line.startswith("    caller-first: "):
        current["joined"] = line.split(": ", 1)[1].strip()
    elif current is not None and line.startswith("    of: "):
        current["of"] = [p.strip() for p in line[8:].split(",")]
        rows.append(current)
        current = None
rows = [row for row in rows if not row["joined"].startswith("several")]
sample = random.Random(seed).sample(sorted(rows, key=lambda row: row["key"]), min(count, len(rows)))
for number, row in enumerate(sample, 1):
    caller, name = row["key"].split(" :: ")
    print(f"\n{number}. {caller} :: {name} -> {row['joined']}")
    text = open(root + caller, encoding="utf-8-sig", errors="replace").read().splitlines()
    for index, content in enumerate(text, 1):
        if re.search(r"(?<![\w])" + re.escape(name) + r"(?![\w])", content, re.I):
            print(f"   caller:{index}: {content.strip()[:110]}")
    for creator in row["of"]:
        lines = open(root + creator, encoding="utf-8-sig", errors="replace").read().splitlines()
        found = [f"{verb.upper()}@{index}" for index, content in enumerate(lines, 1) for verb in re.findall(r"\b(create\s+or\s+alter|create|alter|drop)\s+(?:procedure|proc|function|view|table)\s+(?:\[?\w+\]?\.)?\[?" + re.escape(name) + r"\]?(?![\w])", content, re.I)]
        print(f"   {'*' if creator == row['joined'] else ' '} {creator}: {', '.join(found) or 'no verb found'}")
