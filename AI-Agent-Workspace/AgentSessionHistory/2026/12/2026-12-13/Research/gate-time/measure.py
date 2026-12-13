"""Where did the browser pass spend time? Use the durations Playwright reports and preserve concurrency."""
import base64
from collections import Counter
from datetime import datetime
import io
import json
from pathlib import Path
import re
import sys
import zipfile

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
table = ["pass\tspec\tcount\tunexpected\tworker_ms\tlongest_ms\tline"]
for name in ("dom", "webgl", "alone"):
    path = Path("reports/e2e-" + name) / "index.html"
    match = re.search(r"data:application/zip;base64,([a-zA-Z0-9+/=]+)", path.read_text())
    archive = zipfile.ZipFile(io.BytesIO(base64.b64decode(match[1])))
    report = json.loads(archive.read("report.json"))
    steps = []
    for spec in report["files"]:
        tests = [t for t in spec["tests"] if t["outcome"] != "skipped"]
        if not tests:
            continue
        if name == "dom" and spec["fileName"] == "layout-lab.spec.ts":
            # How much of the same scope did we measure twice before comparing two widths?
            times = ["title\tstatus\tstep\tstarted\tduration_ms"]
            for test in json.loads(archive.read(spec["fileId"] + ".json"))["tests"]:
                if "repository" not in test["title"]:
                    continue
                for step in test["results"][0]["steps"]:
                    label = step["title"].split(" ", 1)[0]
                    if label == "Evaluate" and not step.get("location", {}).get("file","").endswith("capture.ts"):
                        continue
                    if label in ("Navigate", "Evaluate", "After"):
                        times.append("\t".join(map(str,[test["title"],test["outcome"],label,step["startTime"],step["duration"]])))
            (out/"widths.tsv").write_text("\n".join(times)+"\n")
        longest = max(tests, key=lambda t: t["duration"])
        elapsed = sum(t["duration"] for t in tests)
        count = sum(t["outcome"] == "unexpected" for t in tests)
        table.append("\t".join(map(str, [name, spec["fileName"], len(tests), count, elapsed, longest["duration"], longest["location"]["line"]])))
        for t in tests:
            assert len(t["results"]) == 1
            start = datetime.fromisoformat(t["results"][0]["startTime"].replace("Z","+00:00")).timestamp()
            steps.append((round(start*1000), round(start*1000) + t["duration"], spec["fileName"], t["location"]["line"], t["outcome"]))
    # Integrate the number of simultaneous cases across the whole reported interval.
    active = 0
    cursor = min(step[0] for step in steps)
    times = Counter()
    for point, delta in sorted((t[i], 1-2*i) for t in steps for i in range(2)):
        times[active] += point-cursor
        cursor = point
        active += delta
    times[0] += round(report["duration"]) - sum(times.values())
    assert sum(n*ms for n,ms in times.items()) == sum(t[1]-t[0] for t in steps)
    print(name, report["startTime"], round(report["duration"]), "ms", dict(sorted(times.items())))
    # Identify the last file to finish and the interval after every other file finished.
    if name != "alone":
        finish, last = max((stop, file) for _, stop, file, _, _ in steps)
        others = [stop for _, stop, file, _, _ in steps if file != last]
        if others:
            print("   Last file", last, "finished", finish - max(others), "ms after the others")
    for start, stop, file, line, result in steps:
        if result != "unexpected":
            continue
        peers = [(min(stop,b)-max(start,a),f,l) for a,b,f,l,_ in steps if b>start and a<stop and (a,b,f,l)!=(start,stop,file,line)]
        print("  ",file,line,stop-start,"ms",len(peers),"overlaps",sorted(peers,reverse=True)[:4])
(out/"costs.tsv").write_text("\n".join(table)+"\n")
