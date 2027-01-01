import climb,json
A={"today":{},"true":{"E_TRUE":1},"true,never":{"E_TRUE":1,"E_TIRED":0},"+pick 2":{"E_TRUE":1,"E_TIRED":0,"E_PICK":2,"E_WITH":0}}
for name,H in (("fast",climb.H),("one speed slower",[("ripgrep","months"),("nvda","months"),("online-boutique","weeks"),("requests","months"),("samtools","months"),("utplsql","weeks"),("t3code","days")])):
    climb.H=H; rows=climb.run([{"g":g} for g in A.values()],"trial"); print("==",name); S=climb.table(None,list(A),rows); json.dump([S,rows],open(f"final-{name[:4]}.json","w"))
    for r,n in zip(rows,A): print(f"{n:12}",[(o["n"],round(o["echoes"],2)) for o in r],"19:",[round(sum(f(o) for g,f in climb.GOODS.items() if g!="echoes")/19,3) for o in r])
