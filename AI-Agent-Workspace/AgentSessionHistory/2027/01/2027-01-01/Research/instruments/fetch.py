import os, urllib.parse as u, urllib.request as q
from concurrent.futures import ThreadPoolExecutor
M=[("/Marimba/","marimba"),("/Xylophone/","xylophone"),("/Glockenspiel/","glockenspiel"),("/Vibraphone/","vibraphone"),("/Tubular","tubular"),("/Hand Chimes/","chimes"),("/Kalimba","kalimba"),("/Woodblock/","woodblock"),("/log_drum","logdrum"),("/Slit Drum/","slitdrum"),("/Balafon/","balafon"),("/Cello Section/susvib","cello"),("/Cello Section/pizzT","cellopizz"),("/Solo Violin/Pizz","violinpizz"),("/Violin Section/susVib","violins"),("/Violin Section/Pizz","violinspizz"),("/Solo Contrabass/Pizz","basspizz"),("/F Horn/","horn"),("/Tenor Trombone/","trombone"),("/Flute/","flute"),("Ocarina","ocarina"),("/Harp/","harp"),("/Trumpet/","trumpet"),("Strumstick","strumstick"),("Saxophone","sax"),("Piano","piano"),("Clarinet","clarinet"),("Bassoon","bassoon"),("Harpsichord","harpsichord")]
def one(l):
    l=l.strip()
    if not l: return "empty"
    d=u.unquote(l); n=next((b for a,b in M if a in d),"other"); os.makedirs(f"wav/{n}",exist_ok=True); t=f"wav/{n}/{os.path.basename(d).replace(' ','_')}"
    if os.path.exists(t) and os.path.getsize(t): return "had"
    for _ in range(3):
        try: b=q.urlopen(l,timeout=40).read(); open(t,"wb").write(b); return "got"
        except Exception as e: err=str(e)
    return "failed "+l+" "+err
from collections import Counter
with ThreadPoolExecutor(20) as p: r=list(p.map(one,open("recordings.txt")))
print(Counter(x.split()[0] for x in r), [x for x in r if x.startswith("failed")][:4])
