import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from ears import *
for f,s in [('dl/choir/marks-03_Adam_lay_.mp3',30),('dl/choir/nwf-nearer_choir.mp3',60),('dl/strings/moz-andante.flac',60),('pcm/base-t3code.f32',60)]:
    x,sr=load(R+f,s,10); m=level(mono(x)); y=yam(to(m,sr,16000)).mean(0); c=cnn(to(m,sr,32000),10,10)[0]
    print(f); print('  yam',[(YN[i],round(float(y[i]),2)) for i in np.argsort(-y)[:7]],'Choir',round(float(y[YN.index('Choir')]),3)); print('  cnn',[(PN[i],round(float(c[i]),2)) for i in np.argsort(-c)[:7]],'Choir',round(float(c[PN.index('Choir')]),3))
