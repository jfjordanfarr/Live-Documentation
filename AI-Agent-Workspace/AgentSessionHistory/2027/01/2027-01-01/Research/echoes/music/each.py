import climb,json,sys
climb.H=[("ripgrep","each"),("requests","each"),("libuv","each"),("commons-lang","each"),("utplsql","each")]
A={"today":{},"true":{"E_TRUE":1},"in step":{"E_STEP":1},"both":{"E_TRUE":1,"E_STEP":1}}
rows=climb.run([{"g":g} for g in A.values()],"trial"); S=climb.table(None,list(A),rows); json.dump(rows,open("each-out.json","w"))
for r,n in zip(rows,A): print(n,[(o["n"],o["rituals"],o["pairsHeard"],round(o["sameRhythm"],2),round(o["minutes"],1),round(o["clock"],3)) for o in r])
