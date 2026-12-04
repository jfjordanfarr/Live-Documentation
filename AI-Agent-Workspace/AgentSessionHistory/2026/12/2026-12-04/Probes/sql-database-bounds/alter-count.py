"""What counting a script's ALTER of a procedure, function or view as defining it would cost: of the names the `.sql`
scripts of a corpus create, how many another script alters in place (ALTER PROCEDURE, ALTER FUNCTION, ALTER VIEW, not
CREATE OR ALTER, which already creates), and so how many names created by one script today would be "several" if an
ALTER counted as a creator. Comments blanked; strings not read apart, so a definition run from a string counts too.

    python3 alter-count.py <corpus folder>

2026-12-04, builder sql. Counts only.
"""
import os
import re
import sys
from collections import defaultdict

root = sys.argv[1].rstrip("/")
OBJECT = r"(procedure|proc|function|view)\s+((?:\[?\w+\]?\s*\.\s*)?\[?[\w]+\]?)"
CREATE = re.compile(r"\bcreate\s+(?:or\s+alter\s+)?" + OBJECT, re.I)
ALTER = re.compile(r"(?<!or\s)\balter\s+" + OBJECT, re.I)
created, altered = defaultdict(set), defaultdict(set)
for folder, dirs, names in os.walk(root):
    dirs[:] = [d for d in dirs if d != ".git"]
    for name in names:
        if not name.lower().endswith(".sql"):
            continue
        path = os.path.relpath(os.path.join(folder, name), root)
        text = open(os.path.join(folder, name), encoding="utf-8-sig", errors="replace").read()
        text = re.sub(r"/\*.*?\*/", " ", text, flags=re.S)
        text = re.sub(r"--[^\r\n]*", " ", text)
        key = lambda match: re.sub(r"[\[\]\s]|^dbo\.", "", match.group(2), flags=re.I).lower()
        for match in CREATE.finditer(text):
            created[key(match)].add(path)
        for match in re.finditer(r"(?<![\w])alter\s+" + OBJECT, text, re.I):
            before = text[max(0, match.start() - 4):match.start()].lower()
            if before.endswith("or "):
                continue
            altered[key(match)].add(path)
names = set(created)
one = [n for n in names if len(created[n]) == 1]
altered_elsewhere = [n for n in names if altered[n] - created[n]]
print({
    "namesCreated": len(names),
    "createdByOne": len(one),
    "alteredByAnotherScript": len(altered_elsewhere),
    "createdByOneWouldBecomeSeveral": sum(1 for n in one if altered[n] - created[n]),
    "createdBySeveralAndAlteredElsewhere": sum(1 for n in names if len(created[n]) > 1 and altered[n] - created[n]),
})
