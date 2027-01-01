import sys; sys.path.insert(0, sys.path[0]); from lib import *
for n in ALL:
    m = Map(n); al = m.alive
    print(n.ljust(16), 'alive', len(al), 'wires', len(m.wires), 'no house', sum(m.house[f] < 0 for f in al), 'born in moments', sum(f in m.born for f in al), 'moments', len(m.moments), day(m.moments[0]['at']), day(m.moments[-1]['at']), 'step', round((m.days[-1][0]-m.days[0][0])/86400000/len(m.days),1))
