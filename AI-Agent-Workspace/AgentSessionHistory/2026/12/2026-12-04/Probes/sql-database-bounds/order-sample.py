"""A seeded sample of the rows `run-order.py --rows` writes, laid out for reading by hand: for each, where the name is
created, altered or dropped in every script of the written order, in that order, so a reader can say which script holds
the definition in force.

    python3 order-sample.py <corpus folder> <rows.jsonl> <kind> <count> <seed>

It prints paths, line numbers and the verb found; the reader opens the lines it names. 2026-12-04, builder sql.
"""
import json
import random
import re
import sys

root, rows_path, kind, count, seed = sys.argv[1].rstrip("/") + "/", sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
rows = [json.loads(line) for line in open(rows_path, encoding="utf-8")]
rows = [row for row in rows if row["kind"] == kind]
rows.sort(key=lambda row: (row["caller"], row["name"]))
sample = random.Random(seed).sample(rows, min(count, len(rows)))
history = {}
for row in sample:
    order = row["order"]
    if order and order not in history:
        text = open(root + order, encoding="utf-8-sig", errors="replace").read()
        folder = order.rsplit("/", 1)[0] + "/"
        history[order] = [folder + name for name in re.findall(r"<Script>([^<]+)</Script>", text)] or None
print(f"{len(sample)} of {len(rows)} rows of kind {kind}, seed {seed}")
for number, row in enumerate(sample, 1):
    name = row["name"].split(".")[-1].strip("[]")
    verbs = re.compile(r"\b(create|alter|drop)\s+(?:or\s+alter\s+)?(?:procedure|proc|function|view|table)\s+(?:if\s+exists\s+)?(?:\[?\w+\]?\.)?\[?" + re.escape(name) + r"\]?(?![\w])", re.I)
    sequence = history.get(row["order"]) or sorted([row["last"]] + row["earlier"])
    print(f"\n{number}. {row['caller']} :: {row['name']} (last by the order: {row['last'].rsplit('/', 1)[-1]})")
    for position, script in enumerate(sequence):
        try:
            text = open(root + script, encoding="utf-8-sig", errors="replace").read()
        except OSError:
            continue
        found = []
        for match in verbs.finditer(text):
            line = text.count("\n", 0, match.start()) + 1
            # Inside a string run by EXEC or sp_executesql: the verb follows a quote on its own line or earlier.
            quoted = "'" in text[text.rfind("\n", 0, match.start()) + 1:match.start()]
            found.append(f"{match.group(1).upper()}@{line}{' (in a string)' if quoted else ''}")
        if found:
            print(f"   [{position}] {script.rsplit('/', 1)[-1]}: {', '.join(found)}")
