"""Puts the data and the code into the one page."""
import os
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); r = lambda p: open(f"{H}/{p}", encoding="utf8").read()
open(f"{H}/two-sides.html", "w", encoding="utf8").write(r("src/page.html").replace("/*DATA*/", r("data/_page.json").replace("</", "<\\/")).replace("/*CODE*/", r("src/page.js")))
print(os.path.getsize(f"{H}/two-sides.html"))
