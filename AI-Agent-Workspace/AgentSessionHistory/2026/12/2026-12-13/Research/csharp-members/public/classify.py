"""Check the compiler's chosen files for every removed pair. Keep candidates separate."""
import csv,json,sys
from pathlib import Path

root=Path(sys.argv[1])
print("scan","file","old target","binding","lines","other possible targets",sep="\t")
for f in sorted(root.glob("*.changes.tsv")):
    name=f.name.split(".")[0]
    records=json.loads((root/(name+".bindings.json")).read_text())
    for status,source,target in list(csv.reader(f.open(),delimiter="\t"))[1:]:
        ids=[a for a in records if a["from"]==source and a["word"]==Path(target).stem and target in a["sources"]]
        bound=[a for a in ids if a["kind"]=="NamedType"]
        ambiguous=[a for a in ids if a["reason"]=="Ambiguous"]
        assert status=="lost" and (bound or ambiguous) and not (bound and ambiguous)
        print(name,source,target,"type" if bound else "ambiguous",",".join(str(i) for i in sorted({a["line"] for a in ids})),
              ",".join(sorted({s for a in ids for s in a["sources"] if s!=target})) or "–",sep="\t")
