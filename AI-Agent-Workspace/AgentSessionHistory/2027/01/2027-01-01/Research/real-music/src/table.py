# table.py <dir> [<dir> ...]: each state of the code beside real music and beside itself dealt anew; then the goods, old and new, and their sums
from measure import *
import warnings; warnings.filterwarnings("ignore")
from concurrent.futures import ProcessPoolExecutor
c = lambda v: max(0., min(1., v if v == v else 0.))
GOODS = {"known":lambda o:c((o["known"]-.9)/.1),"ballpark":lambda o:c(1-o["stray"]/1.5),"comes back":lambda o:c(o["back"]/.3),"one chord":lambda o:c((max(o["chordSets"][0],o["chordSets"][3])-.6)/.4),"smooth":lambda o:c(1-o["rough"]/.1),"moves on":lambda o:c(min(o["moves"]/8,(40-o["moves"])/15)),"varied":lambda o:c(o["varied"]/20),"to be followed":lambda o:c((36-o["crowd"])/24),"velocity":lambda o:c(o["velocity"]/.7),"busy is loud":lambda o:c(o["busy"]/.8),"clock":lambda o:c((o["clock"]-.6)/.4),"bar felt":lambda o:c((o["bar"]-.8)/.4),"middle":lambda o:c(1-abs(math.log2(o["middle"]/560))/2),"not shrill":lambda o:c(1-o["high"]/.5),"all told":lambda o:o["files"],"arrives":lambda o:c((o["rests"]-.5)/.4),"marks stand":lambda o:c(o["marks"]/5),"loud as moved":lambda o:c(o["asMoved"]),"bright as moved":lambda o:c(o["brightAsMoved"])}
real = json.load(open(f"{ROOT}/data/real.measured.json")); REF = [x for k in ("mallet", "ambient", "satie debussy") for x in real[k]]; med = lambda L, k: float(np.nanmedian([x.get(k, np.nan) for x in L]))
# New goods: 0 is what our own notes give when dealt anew, 1 is the middle of the reference music
NEW = {"waits over 100 ms": "under 100 ms", "waits in simple ratios": "simple ratios", "rhythm comes back": "rhythm in last 8", "moves by step": "step<=2", "few leaps": "over octave", "line comes back": "4 notes heard before", "calm together": "rub struck together", "low notes on the bar": "low on bar", "pitch remembers": "pitch 1/f"}
def job(a): m = ours(a[0]); return measure(m if a[1] is None else shuffled(m, a[1]))
def main(dirs, pages=None):
    with ProcessPoolExecutor(6) as ex:
        S = {}
        for d in dirs:
            f = [x for x in sorted(glob.glob(f"{ROOT}/data/{d}/*.json")) if pages is None or os.path.basename(x)[:-5] in pages]; S[d] = dict(f=f, A=list(ex.map(job, [(x, None) for x in f])), G=[json.load(open(x))["goods"] for x in f])
        f = S[dirs[0]]["f"]; P = list(ex.map(job, [(x, "pitch") for x in f])); T = list(ex.map(job, [(x, "time") for x in f]))
    print(f"{'':22s} {'mallet':>8s} {'ambient':>8s} {'satie..':>8s} {'piano':>8s} {'folk':>8s} |", *[f"{d[:9]:>9s}" for d in dirs], f"| {'pitch':>6s} {'waits':>6s} dealt anew")
    for k in S[dirs[0]]["A"][0]: print(f"{k:22s}", *[f"{med(real[g], k):8.2f}" for g in ("mallet", "ambient", "satie debussy", "liked piano", "folk tune")], "|", *[f"{med(S[d]['A'], k):9.2f}" for d in dirs], f"| {med(P, k):6.2f} {med(T, k):6.2f}")
    print("\nThe nineteen goods"); score = {d: {g: float(np.mean([h(o) for o in S[d]["G"]])) for g, h in GOODS.items()} for d in dirs}
    for g in GOODS: print(f"{g:22s}", *[f"{score[d][g]:9.2f}" for d in dirs])
    print(f"{'mean of 19':22s}", *[f"{np.mean(list(score[d].values())):9.3f}" for d in dirs]); fair = {d: {**score[d], "one chord": float(np.mean([c((max(o["chordSets"]) - .6) / .18) for o in S[d]["G"]])), "smooth": float(np.mean([c(1 - (o["rough"] - .12) / .1) for o in S[d]["G"]]))} for d in dirs}; print(f"{'19, two set by music':22s}", *[f"{np.mean(list(fair[d].values())):9.3f}" for d in dirs], "  one chord full at 0.78, smooth full at 0.12, as in the reference music"); print("\nNine from music: 0 as dealt anew, 1 as in mallet, ambient, Satie and Debussy"); new = {d: {} for d in dirs}
    for g, k in NEW.items():
        zero = med(T, k) if k in ("under 100 ms", "simple ratios", "rhythm in last 8", "low on bar") and k != "under 100 ms" else med(P, k); zero = .5 if k == "under 100 ms" else zero; one = med(REF, k)
        for d in dirs: new[d][g] = float(np.mean([c((x[k] - zero) / (one - zero)) for x in S[d]["A"]]))
        print(f"{g:22s}", *[f"{new[d][g]:9.2f}" for d in dirs], f"   ({zero:.2f} to {one:.2f})")
    print(f"{'mean of 9':22s}", *[f"{np.mean(list(new[d].values())):9.3f}" for d in dirs]); print(f"{'mean of 28':22s}", *[f"{np.mean(list(new[d].values()) + list(score[d].values())):9.3f}" for d in dirs]); print(f"{'28, two set by music':22s}", *[f"{np.mean(list(new[d].values()) + list(fair[d].values())):9.3f}" for d in dirs]); print(f"{'off own note, semitones':22s}", *[f"{np.mean([o['stray'] for o in S[d]['G']]):9.2f}" for d in dirs])
    print(f"{'same own note':22s}", *[f"{np.mean([o['sameNote'] for o in S[d]['G']]):9.3f}" for d in dirs], "  of pairs in one change"); print(f"{'size is pitch':22s}", *[f"{np.mean([o['sizeIsPitch'] for o in S[d]['G']]):9.3f}" for d in dirs]); print(f"{'on fourths / triad':22s}", *[f"{np.mean([o['chordSets'][0] for o in S[d]['G']]):4.2f}/{np.mean([o['chordSets'][2] for o in S[d]['G']]):4.2f}" for d in dirs])
if __name__ == "__main__": a = sys.argv[1:]; pages = a[a.index("--") + 1:] if "--" in a else None; main(a[:a.index("--")] if "--" in a else a, pages)
