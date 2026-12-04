"""Whether a product writes down the order its SQL scripts run in, and what each kind of written order says of the
names several scripts create. Read as text only: nothing is run.

For a corpus folder, every `.sql` script is sorted by what in the corpus could give it a place in a run order:

  list       a file other than SQL and other than a project names two or more of the scripts, so its text gives an
             order (an installer's list, a build or shell script, code); the file's kind is counted apart
  include    another SQL script runs it: SQLCMD's `:r`, SQL*Plus's `@` and `@@`, psql's `\\i`, MySQL's `SOURCE`
  deploy     a SQL Server database project's `PreDeploy` or `PostDeploy` item
  project    a project (`.csproj`, `.vbproj`, `.sqlproj`, `.wixproj`) lists it, which says it is held, not when it runs
  name       its file name carries a version, a sequence number or a date (`1.2.8.1727.sql`, `0042_add.sql`,
             `2021-03-04_00_x.sql`, `V3__x.sql`): a convention, not a statement
  folder     a folder above it is named for a release or a date (`Releases/1.1.3`, `DBScripts/20110804`)
  nothing    none of these

With `--list` output of `members.mts` (a scan made with every creator joined), it then takes each name code outside SQL
is joined to two or more scripts for, and asks of each kind: does that kind order all the creators, is there exactly
one last, and does a script after that last one in the same order drop the name again.

    python3 run-order.py <corpus folder> [--members <members.mts --list output>] [--show <kind>]

2026-12-04, builder sql. Paths, names, counts and line numbers only.
"""
import os
import re
import sys
from collections import Counter, defaultdict

root = sys.argv[1].rstrip("/")
members = sys.argv[sys.argv.index("--members") + 1] if "--members" in sys.argv else None
show = sys.argv[sys.argv.index("--show") + 1] if "--show" in sys.argv else None
prefix = sys.argv[sys.argv.index("--prefix") + 1] if "--prefix" in sys.argv else ""
# The naming files read by hand as a run order (a pattern over their paths); every other naming file is counted but
# orders no name. Without it, every file naming two or more scripts is taken as an order.
confirmed = re.compile(sys.argv[sys.argv.index("--runs") + 1]) if "--runs" in sys.argv else None
rows_out = sys.argv[sys.argv.index("--rows") + 1] if "--rows" in sys.argv else None
# One route of several to the same database (BugNET's upgrade scripts beside its install script and its database
# project): only the creators on that route are ordered, the rest counted as standing beside it.
route = re.compile(sys.argv[sys.argv.index("--route") + 1]) if "--route" in sys.argv else None

PROJECT = {".csproj", ".vbproj", ".sqlproj", ".wixproj", ".vcxproj", ".fsproj"}
KINDS_OF_FILE = [
    ("installer list", {".xml", ".config", ".json", ".txt", ".yml", ".yaml", ".dnn", ".ini", ".lst", ".resx", ".wxs", ".iss", ".nsi"}),
    ("build or shell script", {".ps1", ".psm1", ".psd1", ".bat", ".cmd", ".sh", ".build", ".proj", ".targets", ".props", ".nant", ".msbuild", ".cake", ".mk"}),
    ("code", {".cs", ".vb", ".ts", ".js", ".py", ".java", ".go", ".rb", ".php", ".aspx", ".ascx", ".asmx", ".cshtml"}),
    ("documentation", {".md", ".htm", ".html", ".rst", ".adoc"}),
]
TEXT_LIMIT = 8 * 1024 * 1024
SCRIPT_NAME = re.compile(r"[\w.\-]+\.sql\b", re.I)
INCLUDE = re.compile(r"^[ \t]*(?::r[ \t]+|@@?[ \t]*|\\ir?[ \t]+|source[ \t]+)\"?([^\"\r\n;]+?\.sql)\"?[ \t;]*$", re.I | re.M)
DEPLOY = re.compile(r"<(PreDeploy|PostDeploy)\s[^>]*?Include\s*=\s*\"([^\"]+)\"", re.I)
# A date first, with the sequence number that may follow it (`2021-03-04_01_x.sql`), so that one year's scripts do not
# tie; then Flyway's `V3_1__`; then a dotted version (`1.2.8.1727`, `01.00.00`); then a leading sequence number.
VERSION_NAME = re.compile(r"^(\d{4}-\d{2}-\d{2}(?:_\d+)?)(?=[_\-. ])|^V(\d+(?:_\d+)*)__|^(?:v|V)?(\d+(?:[._]\d+)+)(?=[^\d]|$)|^(\d{2,})(?=[_\-. ])")
VERSION_FOLDER = re.compile(r"^v?\d+(?:\.\d+)+(?:[ _-].*)?$|^\d{8}$|^\d{4}-\d{2}-\d{2}$", re.I)


def file_kind(path):
    extension = os.path.splitext(path)[1].lower()
    if extension in PROJECT:
        return "project"
    for kind, extensions in KINDS_OF_FILE:
        if extension in extensions:
            return kind
    return None


def version_key(text):
    """A version, sequence or date as a tuple of numbers to compare; None when the text carries none."""
    match = VERSION_NAME.match(text)
    if not match:
        return None
    found = next(group for group in match.groups() if group is not None)
    return tuple(int(part) for part in re.split(r"[._\-]", found) if part.isdigit())


def folder_key(path):
    keys = [tuple(int(part) for part in re.findall(r"\d+", folder)) for folder in path.split("/")[:-1] if VERSION_FOLDER.match(folder)]
    return keys[-1] if keys else None


scripts, others = [], []
for folder, dirs, files in os.walk(root):
    # `bin` is kept: dbatools keeps its SQL there as source.
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules")]
    for name in files:
        path = os.path.relpath(os.path.join(folder, name), root).replace(os.sep, "/")
        (scripts if name.lower().endswith(".sql") else others).append(path)
by_base = defaultdict(list)
for script in scripts:
    by_base[script.rsplit("/", 1)[-1].lower()].append(script)


def pick(base, near):
    """The scripts of that file name a mention in `near` means: the one, or, of several, those nearest `near`'s folder."""
    found = by_base.get(base, [])
    if len(found) <= 1:
        return found
    def shared(script):
        a, b = script.split("/")[:-1], near.split("/")[:-1]
        count = 0
        while count < min(len(a), len(b)) and a[count] == b[count]:
            count += 1
        return count
    best = max(shared(script) for script in found)
    return [script for script in found if shared(script) == best]


def read(path):
    try:
        if os.path.getsize(os.path.join(root, path)) > TEXT_LIMIT:
            return None
        data = open(os.path.join(root, path), "rb").read()
    except OSError:
        return None
    if b"\0" in data[:4096]:
        return None
    return data.decode("utf-8", errors="replace")


kinds = defaultdict(set)              # script -> kinds that give it a place
lists = {}                            # naming file -> the scripts it names, in order of first mention
list_kind = {}                        # naming file -> its kind
for path in others:
    kind = file_kind(path)
    if kind is None and os.path.basename(path).lower() not in ("makefile",):
        continue
    text = read(path)
    if not text or ".sql" not in text.lower():
        continue
    if kind == "project":
        for match in DEPLOY.finditer(text):
            for script in pick(match.group(2).replace("\\", "/").rsplit("/", 1)[-1].lower(), path):
                kinds[script].add("deploy")
    named = []
    for match in SCRIPT_NAME.finditer(text):
        for script in pick(match.group(0).lower(), path):
            if script not in named:
                named.append(script)
    if kind == "project":
        for script in named:
            kinds[script].add("project")
        continue
    if len(named) >= 2:
        lists[path] = named
        list_kind[path] = kind or "build or shell script"
        for script in named:
            kinds[script].add("list")

includes = {}                         # master script -> the scripts it runs, in order
for script in scripts:
    text = read(script)
    if not text:
        continue
    run = []
    for match in INCLUDE.finditer(text):
        base = match.group(1).strip().replace("\\", "/").rsplit("/", 1)[-1].lower()
        for target in pick(base, script):
            if target != script and target not in run:
                run.append(target)
    if run:
        includes[script] = run
        for target in run:
            kinds[target].add("include")

for script in scripts:
    if version_key(script.rsplit("/", 1)[-1]) is not None:
        kinds[script].add("name")
    if folder_key(script) is not None:
        kinds[script].add("folder")

ORDER = ["list", "include", "deploy", "project", "name", "folder"]
covered = Counter()
for script in scripts:
    for kind in kinds[script]:
        covered[kind] += 1
    if not kinds[script] or kinds[script] <= {"project"}:
        covered["no order"] += 1
list_files = Counter(list_kind.values())
list_scripts = Counter()
for path, named in lists.items():
    list_scripts[list_kind[path]] += len(named)
print({"corpus": root, "scripts": len(scripts), "covered": {kind: covered[kind] for kind in ORDER + ["no order"]},
       "listFilesByKind": dict(list_files), "includeMasters": len(includes)})
if show == "lists":
    for path, named in sorted(lists.items()):
        print(f"  {list_kind[path]}: {path}: {len(named)} scripts")
if show == "includes":
    for path, run in sorted(includes.items()):
        print(f"  {path}: {len(run)} scripts")


# ------------------------------------------------------------ agreement of a written order with the names' order
def agreement(sequence):
    """Of the consecutive pairs of a written order whose names both carry a version, how many the names' order agrees with."""
    keys = [version_key(script.rsplit("/", 1)[-1]) for script in sequence]
    pairs = [(a, b) for a, b in zip(keys, keys[1:]) if a is not None and b is not None]
    return sum(1 for a, b in pairs if a <= b), len(pairs)


agree = total = 0
for path, named in list(lists.items()) + list(includes.items()):
    a, t = agreement(named)
    agree += a
    total += t
print({"writtenOrderPairsWithVersionedNames": total, "nameOrderAgrees": agree})

if not members:
    sys.exit(0)

# ------------------------------------------------------------ the names several scripts create, under each kind
groups, current = [], None
for line in open(members, encoding="utf-8"):
    if " :: " in line and not line.startswith(" "):
        current = line.strip()
    elif line.startswith("    of: ") and current:
        groups.append((current, [p.strip()[len(prefix):] if p.strip().startswith(prefix) else p.strip() for p in line[8:].split(",")]))


def drops_after(name, later):
    """The scripts of `later` whose text drops `name` (as a procedure, function, view or table) and does not create it."""
    bare = re.escape(name.split(".")[-1].strip("[]").lower())
    dropped = re.compile(r"drop\s+(?:procedure|proc|function|view|table|sequence|type)\s+(?:if\s+exists\s+)?(?:\[?\w+\]?\.)?\[?" + bare + r"\]?(?![\w])", re.I)
    created = re.compile(r"(?:create|create\s+or\s+alter|alter)\s+(?:procedure|proc|function|view|table|sequence|type)\s+(?:\[?\w+\]?\.)?\[?" + bare + r"\]?(?![\w])", re.I)
    return [s for s in later if (t := read(s)) and dropped.search(t) and not created.search(t)]


def altered_after(name, later):
    """The scripts of `later` whose text alters `name` in place (`ALTER PROCEDURE`, `ALTER VIEW`, `ALTER FUNCTION`)."""
    bare = re.escape(name.split(".")[-1].strip("[]").lower())
    altered = re.compile(r"\balter\s+(?:procedure|proc|function|view)\s+(?:\[?\w+\]?\.)?\[?" + bare + r"\]?(?![\w])", re.I)
    return [s for s in later if (t := read(s)) and altered.search(t)]


def how_created(name, script):
    """How `script` creates `name`, read from its text with comments blanked: "replaces" when it drops it first or
    creates it with CREATE OR ALTER, "guarded" when an IF NOT EXISTS stands just before the CREATE (the first creator
    that ran stays in force), "plain" when it creates it outright (an error where an earlier script already made it)."""
    text = read(script) or ""
    text = re.sub(r"/\*.*?\*/", lambda m: " " * len(m.group(0)), text, flags=re.S)
    text = re.sub(r"--[^\r\n]*", "", text)
    bare = re.escape(name.split(".")[-1].strip("[]"))
    target = r"(?:\[?\w+\]?\.)?\[?" + bare + r"\]?(?![\w])"
    if re.search(r"create\s+or\s+alter\s+\w+\s+" + target, text, re.I) or re.search(r"drop\s+\w+\s+(?:if\s+exists\s+)?" + target, text, re.I):
        return "replaces"
    created = re.search(r"create\s+(?:procedure|proc|function|view|table|sequence|type)\s+" + target, text, re.I)
    if created and re.search(r"if\s+not\s+exists", text[max(0, created.start() - 400):created.start()], re.I):
        return "guarded"
    return "plain"


def orders(creators):
    """For each kind, the creators' keys in that kind's order, or None when the kind does not place every creator."""
    result = {}
    for path, named in list(lists.items()) + list(includes.items()):
        if path in lists and confirmed is not None and not confirmed.search(path):
            continue
        if all(c in named for c in creators):
            result.setdefault("list" if path in lists else "include", (named, {c: named.index(c) for c in creators}, path))
    names = {c: version_key(c.rsplit("/", 1)[-1]) for c in creators}
    if all(k is not None for k in names.values()):
        result["name"] = (None, names, None)
    folders = {c: folder_key(c) for c in creators}
    if all(k is not None for k in folders.values()):
        result["folder"] = (None, folders, None)
    return result


table = {kind: Counter() for kind in ["list", "include", "name", "folder", "none"]}
examples = defaultdict(list)
rows = []
lasts = defaultdict(dict)
beside = Counter()
for key, creators in groups:
    name = key.split(" :: ")[1]
    if route is not None:
        on_route = [c for c in creators if route.search(c)]
        beside[len(creators) - len(on_route)] += 1
        if len(on_route) < 2:
            table["none"]["names"] += 1
            continue
        creators = on_route
    found = orders(creators)
    if not found:
        table["none"]["names"] += 1
        continue
    for kind, (sequence, keys, source) in found.items():
        top = max(keys.values())
        last = [c for c in creators if keys[c] == top]
        table[kind]["names"] += 1
        if len(last) != 1:
            examples[kind + " tie"].append(f"{key}: {', '.join(last)}")
            continue
        table[kind]["oneLast"] += 1
        table[kind]["earlierLines"] += len(creators) - 1
        lasts[key][kind] = last[0]
        if sequence is not None:
            later = sequence[sequence.index(last[0]) + 1:]
        elif kind == "name":
            # By a name's order: the scripts after the last one in its own folder, by the same key.
            folder = last[0].rsplit("/", 1)[0]
            later = [s for s in scripts if s.rsplit("/", 1)[0] == folder and version_key(s.rsplit("/", 1)[-1]) is not None and version_key(s.rsplit("/", 1)[-1]) > top]
        else:
            later = []
        gone = drops_after(name, later) if later else []
        if gone:
            table[kind]["droppedAfter"] += 1
            examples[kind].append(f"{key}: last {last[0]}, dropped after by {gone[0]}")
        changed = altered_after(name, [s for s in later if s not in creators]) if later else []
        if changed:
            table[kind]["alteredAfter"] += 1
            examples[kind + " altered"].append(f"{key}: last {last[0]}, altered after by {changed[0]}")
        manner = how_created(name, last[0])
        table[kind]["last " + manner] += 1
        rows.append({"caller": key.split(" :: ")[0], "name": name, "kind": kind, "order": source, "last": last[0], "lastCreates": manner,
                     "earlier": sorted(c for c in creators if c != last[0]), "droppedAfterBy": gone[:1], "alteredAfterBy": changed[:1]})
if route is not None:
    print({"creatorsOffTheRoute": dict(beside)})
both = [k for k, v in lasts.items() if "list" in v and "name" in v]
print({"namesOrderedByBothListAndName": len(both), "sameLast": sum(1 for k in both if lasts[k]["list"] == lasts[k]["name"])})
for kind, counts in table.items():
    print(kind, dict(counts))
for kind, found_rows in examples.items():
    print(f"-- {kind}: {len(found_rows)}")
    for row in found_rows[:5]:
        print("   ", row)
if rows_out:
    import json
    with open(rows_out, "w", encoding="utf-8") as out:
        for row in rows:
            out.write(json.dumps(row) + "\n")
