"""Roughness, as defined beside the salience, of things that are known: real choirs, quartets, our pieces; and a tone made to swing seventy times a second, as alarms do."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from salience import *; import os
def r(x,sr): F=features(to(level(mono(x)),sr,32000)); v=F['rough'][F['loud']>np.median(F['loud'])*.5]; return np.median(v),np.percentile(v,90),np.median(F['harm'])
t=np.arange(0,8,1/32000); al=sum(np.sin(2*np.pi*600*k*t)/k for k in range(1,6))*(1+np.sin(2*np.pi*70*t))
print('roughness: middle, loudest tenth; harmonicity'); print('alarm-like tone','%.3f %.3f %.2f'%r(al.astype(np.float32),32000))
for g,l in {'choir alone':[('dl/choir/marks-03_Adam_lay_.mp3',20),('dl/choir/marks-07_God_Rest_.mp3',30),('dl/choir/nwf-jesu_joy.mp3',40),('dl/choir/marks-12_A_Babe_is.mp3',40)],'quartet':[('dl/strings/moz-andante.flac',60),('dl/strings/beet-adagio.flac',60),('dl/strings/ravel.ogg',60)],'ours, whole':[('pcm/base-t3code.f32',20),('pcm/base-t3code.f32',80),('pcm/base-ripgrep.f32',20),('pcm/base-nvda.f32',100)],'ours, Dec 27 (T3 Code)':[('pcm/base-t3code.f32',131)],'ours, Aug 2018 (ripgrep)':[('pcm/base-ripgrep.f32',25)]}.items():
    v=np.array([r(*load(R+f,s,8 if 'Dec' in g or 'Aug' in g else 30)) for f,s in l]); print(g,' '.join('%.3f'%q for q in v.mean(0)))
