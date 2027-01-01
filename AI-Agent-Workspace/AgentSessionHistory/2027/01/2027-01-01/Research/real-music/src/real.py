# real.py: reads the chosen reference pieces (MIDI from PDMX) into the common shape and measures them
import sys; sys.path.insert(0, "/tmp/claude-1000/s/791865081162/scratchpad/music-study/src"); from measure import *
import mido
from concurrent.futures import ProcessPoolExecutor
def read(path):
    f = mido.MidiFile(path, clip=True); tpb = f.ticks_per_beat; ev = []
    tempo = [(0, 500000)]; metre = [(0, 4, 4)]; notes = []
    for tr in f.tracks:
        t = 0; prog = {}
        for e in tr:
            t += e.time
            if e.type == "set_tempo": tempo.append((t, e.tempo))
            elif e.type == "time_signature": metre.append((t, e.numerator, e.denominator))
            elif e.type == "program_change": prog[e.channel] = e.program
            elif e.type == "note_on" and e.velocity > 0 and e.channel != 9: notes.append((t, e.note, e.velocity / 127, prog.get(e.channel, 0)))
    if not notes: return None
    tempo = sorted({a: (a, b) for a, b in tempo}.values()); metre = sorted({a: (a, b, c) for a, b, c in metre}.values()); marks = [(0, 0.0, tempo[0][1])]
    for a, b in tempo[1:]: p = marks[-1]; marks.append((a, p[1] + (a - p[0]) / tpb * p[2] / 1e6, b))
    T = [x[0] for x in marks]; sec = lambda t: (lambda p: p[1] + (t - p[0]) / tpb * p[2] / 1e6)(marks[max(0, np.searchsorted(T, t, "right") - 1)])
    end = max(x[0] for x in notes); bars = []; t = 0
    while t <= end:
        k = [x for x in metre if x[0] <= t][-1]; long = tpb * 4 * k[1] / k[2]; nx = [x[0] for x in metre if x[0] > t]; bars.append(sec(t)); t = min(t + long, nx[0]) if nx else t + long
        if len(bars) > 2000: return None
    r = random.Random(7); hand = {}; out = sorted([sec(a) + hand.setdefault(a, r.gauss(0, .008)), b, c, d] for a, b, c, d in notes)  # a hand is off by some 8 ms; notes struck together stay together
    out.sort(key=lambda x: x[0]); return dict(notes=out, bars=bars, length=sec(end))
def one(a):
    try: m = read(a); return measure(m) if m and len(m["notes"]) > 150 and len(m["bars"]) > 8 else None
    except Exception as e: return None
if __name__ == "__main__":
    G = json.load(open(f"{ROOT}/data/picked.json")); base = f"{ROOT}/data/pdmx-mid/"; res = {}
    with ProcessPoolExecutor(6) as ex:
        for k, v in G.items(): r = [x for x in ex.map(one, [base + x["path"][2:] for x in v]) if x]; res[k] = r; print(k, len(r), "measured")
    json.dump(res, open(f"{ROOT}/data/real.measured.json", "w"))
