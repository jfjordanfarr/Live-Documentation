"""What the classifiers say of our own bowed strings with other numbers of players, a wider vibrato and more scatter, against the same passage by real sections."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from ears import *; import glob,os
K=['Choir','Singing','Violin, fiddle','Cello','Bowed string instrument','String section','Synthesizer','Organ','Accordion']
print(f"{'':30s}"+''.join(f'{k[:10]:>11s}' for k in K)+'   YAMNet Choir')
for f in ['real-strings.wav','real-violins.wav','real-cellos.wav','ours-strings.f32']+sorted(os.path.basename(g) for g in glob.glob(R+'refs/try_*-strings.f32')):
    x,sr=load(R+'refs/'+f); m=level(mono(x)[:18*sr]); c=cnn(to(m,sr,32000),6,6).mean(0); y=yam(to(m,sr,16000)).mean(0); print(f"{f[:-4]:30s}"+''.join(f'{c[PN.index(k)]:11.3f}' for k in K)+f"   {y[YN.index('Choir')]:.3f}  {', '.join(PN[i] for i in np.argsort(-c)[:4])}")
