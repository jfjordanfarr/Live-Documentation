"""How many held tones may lie on one another before they rub, by where they stand; against what rubs in the piece the owner tuned."""
import numpy as np
from scales import rough
HORN=([1,2,3,4,5,6],[1,.7,.45,.25,.12,.06]); rng=np.random.default_rng(1)
def total(f): # what rubs, against the loudness of one tone
    return sum(rough(f[i],f[j],HORN) for i in range(len(f)) for j in range(i))
row=[0,2,5,7,9]; low=[41.7*2**(o+s/12) for o in range(2) for s in row]; mid=[41.7*2**(o+s/12) for o in range(1,4) for s in row]
fifth=[41.7*2**(o+s/12) for o in range(3) for s in (0,7)]; home=[41.7*2**o for o in range(4)]
one=rough(200.,200*2**(2/12),HORN); print("against two horns a whole tone apart at 200 Hz (= 1):")
for name,pool in (("anywhere in the five notes, 42-160 Hz",low),("the five notes, 83-600 Hz",mid),("home and its fifth only, 42-250 Hz",fifth),("home only, in octaves",home)):
    print(f"{name:40s}",*[f"{k}: {np.mean([total(rng.choice(pool,k,replace=k>len(pool))) for _ in range(300)])/one:.1f}" for k in (2,3,4,6,12)])
steps=dict(t3code=(41,49),ripgrep=(26,109),onlineboutique=(23,101),nvda=(13,246),bugnet=(12,48),jsonnet=(30,173),commonslang=(19,290),requests=(3,179),dbatools=(7,139)); print("seconds between two of them in three minutes:",{k:round(178/a,1) for k,(a,b) in steps.items()}); print("with versions:",{k:round(178/(a+v),1) for (k,(a,b)),v in zip(steps.items(),(2,23,46,4,0,4,110,1,11))})
