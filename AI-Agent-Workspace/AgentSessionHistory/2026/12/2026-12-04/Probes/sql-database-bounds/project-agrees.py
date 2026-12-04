"""A product that keeps a database project (its procedures as they now stand) beside a history of scripts: for each name
code outside SQL is joined to both, compare the project's definition with the history's last, by the version or date
its file name carries, and with any other creator named. Text normalised: comments, case, white space, brackets, `dbo.`,
spacing around punctuation, CREATE OR ALTER and ALTER read as CREATE. A later script that only alters the name (ALTER
PROCEDURE, which the scan does not count as creating it) is taken as the history's last when it comes after.

    python3 project-agrees.py <checkout> <members.mts --list output> <project pattern> <history pattern> [<other pattern>]

Bitwarden: `^src/Sql/` and `/Migrator/DbScripts/`. BugNET: `^src/BugNET\\.Database/`,
`SqlDataProvider/\\d[\\d.]*\\.SqlDataProvider\\.sql$` and its install script `BugNET\\.Schema\\.SqlDataProvider\\.sql$`.

2026-12-04, builder sql. Counts and paths only.
"""
import os
import re
import sys
from collections import Counter

root, listing, project_pattern, history_pattern = sys.argv[1].rstrip("/") + "/", sys.argv[2], re.compile(sys.argv[3]), re.compile(sys.argv[4])
other_pattern = re.compile(sys.argv[5]) if len(sys.argv) > 5 else None
DATE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:_(\d+))?")
DOTTED = re.compile(r"^(\d+(?:\.\d+)+)")


def key(path):
    base = path.rsplit("/", 1)[-1]
    match = DATE.match(base)
    if match:
        return tuple(int(part or 0) for part in match.groups())
    match = DOTTED.match(base)
    return tuple(int(part) for part in match.group(1).split(".")) if match else None


def definition(path, name, verbs=r"create\s+(?:or\s+alter\s+)?"):
    text = open(root + path, encoding="utf-8-sig", errors="replace").read()
    text = re.sub(r"/\*.*?\*/", " ", text, flags=re.S)
    text = re.sub(r"--[^\r\n]*", " ", text)
    bare = re.escape(name.split(".")[-1])
    start = None
    for start in re.finditer(r"(?:" + verbs + r")(?:procedure|proc|function|view)\s+(?:\[?dbo\]?\.)?\[?" + bare + r"\]?(?![\w])", text, re.I):
        pass  # the last definition in the script stands
    if not start:
        return None
    end = re.search(r"^\s*GO\s*$", text[start.start():], re.I | re.M)
    body = text[start.start(): start.start() + end.start()] if end else text[start.start():]
    body = re.sub(r"^(?:create\s+or\s+alter|alter|create)", "create", body, flags=re.I)
    body = re.sub(r"[\[\]]|\bdbo\.", "", body, flags=re.I)
    body = re.sub(r"\s*([(),;=])\s*", r" \1 ", body)
    body = re.sub(r"\s+", " ", body).strip().lower().rstrip("; ")
    # A definition run from a string (`EXEC('CREATE PROCEDURE …')` inside `IF … BEGIN … END`) ends in its quote and
    # the block's END; its doubled quotes are single ones.
    body = re.sub(r"(?:\s*'\s*\)?)?(?:\s*;)?(?:\s*end)?\s*$", "", body) if "'" in body[-12:] else body
    return body.replace("''", "'")


groups, current = [], None
for line in open(listing, encoding="utf-8"):
    if " :: " in line and not line.startswith(" "):
        current = line.strip()
    elif line.startswith("    of: ") and current:
        groups.append((current, [p.strip() for p in line[8:].split(",")]))

# Every script of the history's folders, for the ALTERs that come after the last creator.
folders = {os.path.dirname(c) for _, creators in groups for c in creators if history_pattern.search(c)}
history_all = sorted((os.path.join(folder, f) for folder in folders for f in os.listdir(root + folder) if f.lower().endswith(".sql") and key(f)), key=key)

counts = Counter()
differing = []
for caller_name, creators in groups:
    name = caller_name.split(" :: ")[1]
    project = [c for c in creators if project_pattern.search(c)]
    history = sorted((c for c in creators if history_pattern.search(c) and key(c)), key=key)
    others = [c for c in creators if c not in project and c not in history]
    counts[f"creators: {len(project)} project, {'some' if history else 'no'} history, {len(others)} other"] += 1
    if len(project) != 1 or not history:
        continue
    last = history[-1]
    later = [s for s in history_all if key(s) > key(last) and os.path.dirname(s) == os.path.dirname(last)]
    altered = [s for s in later if definition(s, name, verbs=r"alter\s+") is not None]
    if altered:
        last = altered[-1]
        counts["history's last is a later ALTER"] += 1
    a = definition(project[0], name)
    b = definition(last, name, verbs=r"create\s+(?:or\s+alter\s+)?|alter\s+")
    if a is None or b is None:
        counts["a definition not found"] += 1
        continue
    counts["project = history's last" if a == b else "project differs from history's last"] += 1
    if a != b:
        differing.append(f"{caller_name}: {project[0]} / {last}")
    if other_pattern:
        for other in others:
            if other_pattern.search(other):
                c = definition(other, name)
                counts["project = other" if c == a else "project differs from other" if c else "other: no definition found"] += 1
for label, count in sorted(counts.items()):
    print(f"{count:5}  {label}")
for row in differing:
    print("   ", row)
