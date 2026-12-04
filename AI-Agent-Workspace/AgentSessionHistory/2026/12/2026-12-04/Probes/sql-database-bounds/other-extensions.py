"""SQL kept under another extension, counted: DNN's and its modules' `*.SqlDataProvider`, mojoPortal's `*.config` under
`SchemaInstallScripts` and `SchemaUpgradeScripts`. For each corpus: how many such files, how many a manifest or other
text names one by one, how many objects they create (DNN's `{databaseOwner}` and `{objectQualifier}` tokens read as
nothing), and how many of those names two or more of the files create. Read as text only.

    python3 other-extensions.py <corpus folder> <pattern of the files' paths>

2026-12-04, builder sql. Counts only.
"""
import os
import re
import sys
from collections import Counter, defaultdict

root, pattern = sys.argv[1].rstrip("/"), re.compile(sys.argv[2], re.I)
files, texts = [], []
for folder, dirs, names in os.walk(root):
    dirs[:] = [d for d in dirs if d != ".git"]
    for name in names:
        path = os.path.relpath(os.path.join(folder, name), root).replace(os.sep, "/")
        (files if pattern.search(path) else texts).append(path)

bases = Counter(f.rsplit("/", 1)[-1].lower() for f in files)
named = set()
naming_kinds = Counter()
for path in texts:
    extension = os.path.splitext(path)[1].lower()
    if extension not in (".dnn", ".xml", ".config", ".cs", ".vb", ".txt", ".build", ".proj", ".targets", ".ps1", ".csproj", ".vbproj"):
        continue
    try:
        text = open(os.path.join(root, path), encoding="utf-8", errors="replace").read().lower()
    except OSError:
        continue
    hits = [base for base in bases if base in text]
    if hits:
        naming_kinds[extension] += 1
        named.update(hits)

CREATE = re.compile(r"\bcreate\s+(?:or\s+alter\s+)?(procedure|proc|function|view|table)\s+((?:\{databaseowner\}|\[?\w+\]?\.)?\[?(?:\{objectqualifier\})?[\w]+\]?)", re.I)
creators = defaultdict(set)
for path in files:
    text = open(os.path.join(root, path), encoding="utf-8", errors="replace").read()
    text = re.sub(r"/\*.*?\*/", " ", text, flags=re.S)
    text = re.sub(r"--[^\r\n]*", " ", text)
    for match in CREATE.finditer(text):
        name = re.sub(r"\{databaseowner\}|\{objectqualifier\}|[\[\]]|^dbo\.", "", match.group(2), flags=re.I).lower()
        creators[(match.group(1).lower().replace("proc", "procedure") if match.group(1).lower() == "proc" else match.group(1).lower(), name)].add(path)
print({
    "files": len(files),
    "namedOneByOneElsewhere": sum(count for base, count in bases.items() if base in named),
    "namingFilesByKind": dict(naming_kinds),
    "objectsCreated": len(creators),
    "procedures": sum(1 for kind, _ in creators if kind == "procedure"),
    "createdByTwoOrMore": sum(1 for paths in creators.values() if len(paths) >= 2),
    "proceduresCreatedByTwoOrMore": sum(1 for (kind, _), paths in creators.items() if kind == "procedure" and len(paths) >= 2),
})
