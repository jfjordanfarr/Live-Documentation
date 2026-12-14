"""Check Sky's file/label pairs against the three original trees, as text only."""

import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path
from subprocess import check_output
import tomllib
import xml.etree.ElementTree as ET

trees = {
    "dnn-platform": "9bc6b06f4f15d11f6e52446505ec3117a7c84200",
    "bitwarden-whole": "72b095edc6e012c1d1ff8da1341430603ef7c57c",
    "websitepanel-trunk": "eccd6a10beb988b6fec884e8e8ef1b078c15a516:WebsitePanel/Trunk",
}
withheld = ("DNN Platform/Providers/AuthenticationProviders/DotNetNuke.Authentication.Facebook/"
            "DotNetNuke.Authentication.Facebook.csproj", "a file left out")


def manifests(repo, tree):
    # Pin reads to tracked blobs. No restore, package manager, build or project evaluation.
    def git(*args):
        return check_output(["git", "--no-lazy-fetch", "-C", repo, *args])

    for record in git("ls-tree", "-rz", tree).split(b"\0"):
        if record:
            meta, path = record.decode().split("\t", 1)
            if path.endswith((".csproj", ".vbproj")) or Path(path).name in {"package.json", "Cargo.toml"}:
                yield path, git("cat-file", "blob", meta.split()[2])


def entries(path, data):
    # Only the literal forms in these trees. Keep field and version separate.
    if path.endswith(".json"):
        doc = json.loads(data)
        for field in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
            for name, spec in doc.get(field, {}).items():
                yield "npm", field, name, spec
    elif path.endswith(".toml"):
        doc = tomllib.loads(data.decode())
        for field in ("dependencies", "build-dependencies", "dev-dependencies"):
            for name, spec in doc.get(field, {}).items():
                if isinstance(spec, dict):
                    assert "git" in spec and "rev" in spec
                    spec = None
                yield "cargo", field, name, spec
    else:
        for element in ET.fromstring(data).iter():
            field = element.tag.rsplit("}", 1)[-1]
            if field == "Reference":
                yield "assembly", field, element.attrib["Include"].split(",")[0].strip(), None
            elif field == "PackageReference":
                version = element.get("Version") or element.findtext("{*}Version")
                yield "nuget", field, element.attrib["Include"], version
            elif field in ("ProjectReference", "FrameworkReference"):
                yield "other", field, element.attrib["Include"], None


def check(project, tree):
    sky = json.loads((scratch / f"{project}.json").read_bytes())
    labels = json.loads((scratch / f"{project}.labels.json").read_bytes())
    assert sky["hash"] == hashes[project]
    assert {item["label"]: item["manifest"] for item in sky["declared"]} == {
        label: paths[0] for label, paths in labels.items()
    }
    pairs = {(path, label) for label, paths in labels.items() for path in paths}
    assert len(pairs) == sum(map(len, labels.values()))
    categories, seen = defaultdict(set), set()
    counts = defaultdict(Counter)
    for path, data in manifests(cache / project, tree):
        for category, field, name, version in entries(path, data):
            key = path, f"{name}@{version}" if version else name
            tally = counts[category, field]
            tally["source"] += 1
            if key in pairs:
                assert category != "other"
                categories[key[1]].add(category)
                tally["matched"] += 1
                if key not in seen:
                    tally["pairs"] += 1
                seen.add(key)

    # marker.cjs follows the one non-declaration in the original study.
    before = args.before and project == "dnn-platform"
    assert pairs - seen == ({withheld} if before else set()), pairs - seen
    if before:
        categories[withheld[1]].add("withheld")
    for label, paths in sorted(labels.items()):
        category, = categories[label]  # No label straddles two families in these inputs.
        print(project, label, category, len(paths), sep="\t")
    for (category, field), tally in sorted(counts.items()):
        print(project, category, field, tally["source"], tally["matched"], tally["pairs"],
              sep="\t", file=summary)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("cache", type=Path)
parser.add_argument("scratch", type=Path)
parser.add_argument("--before", action="store_true", help="expect the original DNN placeholder")
args = parser.parse_args()
cache, scratch = args.cache, args.scratch
with (Path(__file__).parents[1] / "counts.tsv").open() as f:
    hashes = {r["input"]: r["scan"] for r in csv.DictReader(f, delimiter="\t")}
print("input\tlabel\tcategory\tpairs")
with (scratch / "fields.tsv").open("w") as summary:
    print("input\tcategory\tfield\tsource rows\tmatching rows\tdistinct pairs", file=summary)
    for project, tree in trees.items():
        check(project, tree)
