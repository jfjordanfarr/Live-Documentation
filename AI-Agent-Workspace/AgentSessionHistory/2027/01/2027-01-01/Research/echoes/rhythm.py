import json
for w in("before","after"):
    d=json.load(open(f"mp3/ripgrep-four-releases-{w}.json")); t={}
    for x in d["told"]: t[x["moment"]]=min(t.get(x["moment"],1e9),x["at"])
    n=d["notes"]; print(w,"seconds from change to change, one row a release:",[[round(t[r*4+i+1]-t[r*4+i],2) for i in range(3)] for r in range(4)],"files struck the same in all four:",len({tuple(x[3] for x in n if t[r*4]-.02<=x[0]<(t[r*4+4]-.02 if r<3 else 1e9)) for r in range(4)})==1)
