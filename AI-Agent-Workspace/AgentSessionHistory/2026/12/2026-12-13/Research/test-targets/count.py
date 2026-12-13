"""Compare the last printed test targets with the file links on the same pages and the saved index."""
from collections import deque
from io import BytesIO
import json
import posixpath
import re
import subprocess
import tarfile

root = ".mdmd/layer-4/"
before, after = "4a4698cdf", "a2d8cd1a1"
assert subprocess.check_output(["git", "rev-parse", after + "^"]) == subprocess.check_output(["git", "rev-parse", before])
manifest = json.loads(subprocess.check_output(["git", "show", after + ":data/live-docs/targets.json"]))
index = {row["path"]: set(row["targets"]) for suite in manifest["suites"] for row in suite["tests"]}


def links(section, page, text):
    start = f"<!-- LIVE-DOC:BEGIN {section} -->"
    end = f"<!-- LIVE-DOC:END {section} -->"
    if start not in text:
        return set()
    body = text.split(start, 1)[1].split(end, 1)[0]
    assert end in text.split(start, 1)[1]
    result = set()
    for destination in re.findall(r"\]\(([^)]+)\)", body):
        path = destination.split("#")[0]
        if not path.endswith(".mdmd.md"):
            raise ValueError((section, page, path))
        full = posixpath.normpath(posixpath.join(posixpath.dirname(page), path))
        assert full.startswith(root)
        result.add(full[len(root):-len(".mdmd.md")])
    return result


def pages(commit):
    graph, printed = {}, {}
    data = subprocess.check_output(["git", "archive", commit, root])
    with tarfile.open(fileobj=BytesIO(data)) as archive:
        for member in archive:
            if not member.name.endswith(".mdmd.md"):
                continue
            text = archive.extractfile(member).read().decode()
            path = member.name[len(root):-len(".mdmd.md")]
            graph[path] = links("Dependencies", member.name, text)
            if "<!-- LIVE-DOC:BEGIN Targets -->" in text:
                printed[path] = links("Targets", member.name, text)
    return graph, printed


def distance(graph, test):
    hops = {test: 0}
    queue = deque([test])
    while queue:
        source = queue.popleft()
        for target in graph.get(source, ()):
            if target not in hops:
                hops[target] = hops[source] + 1
                queue.append(target)
    return hops


original, printed = pages(before)
retired, remaining = pages(after)
shared = {path: links & retired[path] for path, links in original.items() if path in retired}
assert not remaining and len(printed) == 335 and len(original) == 567
assert all(t in original for targets in printed.values() for t in targets)
assert index.keys() <= printed.keys()
print("test", "target", "printed", "manifest", "before", "after", sep="\t")
for test in sorted(index.keys() | printed.keys()):
    old, new = distance(original, test), distance(retired, test)
    unchanged = distance(shared, test)
    for target in sorted(printed[test] | index.get(test, set())):
        # A surviving printed pair has a shortest route made entirely of unchanged links.
        if target in printed[test] and test in retired and target in retired:
            assert old[target] == new[target] == unchanged[target]
        result = ("removed test" if test not in retired else
                  "removed target" if target not in retired else new.get(target, "no path"))
        print(test, target, int(target in printed[test]), int(target in index.get(test, set())),
              old.get(target, "no path"), result, sep="\t")
