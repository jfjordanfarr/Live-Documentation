"""How surprising is the waist in Rosetta C if we change the kind of evidence?"""
from itertools import combinations
from collections import Counter
import json
from pathlib import Path
import re

folder = Path('tests/integration/programs/c/rosetta')
files = {p.name: p.read_text() for p in (folder/'src').iterdir() if p.is_file()}
includes = [(name, target) for name, body in files.items()
            for target in re.findall(r'^\s*#include\s+"([^"]+)"', body, re.M)]
oracle = json.loads((folder/'expected/compiler-edges.json').read_text())
assert sorted(files) == sorted(Path(p).name for p in oracle['documents'])
compiler = [(Path(e['from']).name, Path(e['to']).name) for e in oracle['edges']]

def pair(edge):
    return tuple(sorted(edge))

def pairs(edges):
    return {pair(edge) for edge in edges}

def cross(edges, group):
    return [(a,b) for a,b in edges if (a in group) != (b in group)]

# Remove this pair in both directions. Find the files reachable on the implementation side.
a, b = 'processor.c', 'processor.h'
side = {a}
while True:
    more = {other for x,y in pairs(includes)-{pair([a,b])} for node,other in ((x,y),(y,x))
            if node in side and other not in side}
    if not more:
        break
    side |= more
assert b not in side
print(oracle['tool'])
print('First group', *sorted(side))
print('Second group', *sorted(files.keys() - side))
for heading, edges in [('Quoted local includes',includes), ('Compiler',compiler)]:
    print(heading, len(edges),'directed,',len(pairs(edges)),'unordered')
    bridges = []
    for e in pairs(edges):
        group = {e[0]}
        for _ in range(len(files)):
            group.update(n for edge in pairs(edges)-{e} if group.intersection(edge) for n in edge)
        if e[1] not in group:
            bridges.append((e, min(len(group),len(files)-len(group))))
    print('Bridges with at least two files on either side',sorted((e,n) for e,n in bridges if n>1))
    cut = cross(edges,side)
    print('Across original split',len(cut),'directed,',len(pairs(cut)),'unordered')
    for x,y in sorted(cut):
        print(' ',x,'->',y)
    # Which single removed file (if any) separates substantial groups even when no one edge does?
    print('Removing one file at a time, at least two files on both sides')
    for omit in sorted(files):
        left = files.keys() - {omit}
        pieces = []
        while left:
            seen = {min(left)}
            for _ in range(len(files)):
                seen.update(n for edge in edges if omit not in edge and seen.intersection(edge) for n in edge)
            pieces.append(sorted(seen))
            left -= seen
        if sum(len(g) >= 2 for g in pieces) > 1:
            print(' ', omit, 'leaves', pieces)
        if omit == 'processor.c':
            assert sorted(pieces) == sorted([sorted(side-{omit}), sorted(files.keys()-side)])
    distribution=Counter(len(cross(pairs(edges),group)) for group in combinations(sorted(files),len(side)))
    print('All same-size divisions by number of crossing pairs', dict(sorted(distribution.items())))
    print('Equal or fewer',sum(n for k,n in distribution.items() if k<=len(pairs(cut))),'of',sum(distribution.values()))
print('Quoted include pairs missing in the compiler list',sorted(pairs(includes)-pairs(compiler)))
