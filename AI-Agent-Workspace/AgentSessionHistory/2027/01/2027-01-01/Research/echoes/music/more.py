import climb,json,sys
B={"E_USED":2,"E_TRUE":1}
A={"today":{},"1e-3":{"E_JOINS":{"LINE":1e-3}},"1e-4":{"E_JOINS":{"LINE":1e-4}},"used 1":{"E_USED":1,"E_TRUE":1},"used 2":B,"used2 1e-3":{**B,"E_JOINS":{"LINE":1e-3}},"used2 pick1":{**B,"E_PICK":1,"E_WITH":0}}
slow=[("ripgrep","months"),("nvda","months"),("online-boutique","weeks"),("requests","months"),("samtools","months"),("utplsql","weeks"),("t3code","days")]; fast=climb.H
for name,H in (("fast",fast),("one speed slower",slow)):
    climb.H=H; rows=climb.run([{"g":g} for g in A.values()],"trial"); print("==",name); S=climb.table(None,list(A),rows); json.dump([S,rows],open(f"more-{name[:4]}.json","w"))
    for r,n in zip(rows,A): print(f"{n:12}",[(o["n"],round(o["echoes"],2)) for o in r], "mean of 19 by history",[round(sum(f(o) for g,f in climb.GOODS.items() if g!="echoes")/19,3) for o in r])
