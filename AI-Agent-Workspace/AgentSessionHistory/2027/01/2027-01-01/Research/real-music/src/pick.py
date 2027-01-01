# Chooses reference pieces from PDMX's table: public domain without a conflict, long enough, by what plays them and how they were rated
import csv, sys, json, collections
csv.field_size_limit(10**9); R = []
MALLET = set(range(8, 16)) | {108, 114}
for r in csv.DictReader(open(sys.argv[1])):
    if r["subset:no_license_conflict"] != "True" or r["subset:all_valid"] != "True" or r["is_draft"] == "True": continue
    try: sec = float(r["song_length.seconds"]); notes = int(r["n_notes"]); rating = float(r["rating"]); nr = int(r["n_ratings"]); views = int(r["n_views"])
    except ValueError: continue
    if not (60 <= sec <= 420) or notes < 200: continue
    prog = [int(x) for x in r["tracks"].split("-") if x.isdigit()]; words = " ".join([r["genres"], r["tags"], r["title"], r["subtitle"], r["groups"]]).lower()
    R.append(dict(path=r["mid"], title=r["title"], composer=r["composer_name"], sec=sec, rating=rating, nr=nr, views=views, prog=prog, words=words, best=r["is_best_unique_arrangement"]))
print(len(R), "pieces left"); G = collections.defaultdict(list)
for r in R:
    w = r["words"]; m = sum(p in MALLET for p in r["prog"]) / max(1, len(r["prog"]))
    if m >= .6: G["mallet"].append(r)
    if any(x in w for x in ("ambient", "minimal", "new age", "newage", "ostinato")) : G["ambient"].append(r)
    if r["nr"] >= 5 and r["rating"] >= 4.5 and set(r["prog"]) == {0} and len(r["prog"]) <= 2: G["liked piano"].append(r)
    if any(x in (r["composer"] + w).lower() for x in ("satie", "debussy")) and set(r["prog"]) == {0}: G["satie debussy"].append(r)
    if "folk" in w and len(r["prog"]) == 1: G["folk tune"].append(r)
for k, v in G.items(): v.sort(key=lambda r: (-(r["nr"] * (r["rating"] - 3)), -r["views"])); print(k, len(v)); [print("    ", r["title"][:60], "|", r["composer"][:25], r["rating"], r["nr"], r["views"], int(r["sec"]), r["prog"][:6]) for r in v[:12]]
json.dump({k: v[:120] for k, v in G.items()}, open(sys.argv[2], "w"))
