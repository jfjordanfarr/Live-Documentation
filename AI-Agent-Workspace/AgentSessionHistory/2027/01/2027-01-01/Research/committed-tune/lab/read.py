import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/music-study/venv/lib/python3.12/site-packages')
import struct
def notes(p):
    d=open(p,'rb').read(); i=14; out=[]
    while i<len(d):
        n=struct.unpack('>I',d[i+4:i+8])[0]; t=d[i+8:i+8+n]; i+=8+n; k=0; tick=0
        while k<len(t):
            v=0
            while True:
                b=t[k]; k+=1; v=v<<7|b&127
                if b<128: break
            tick+=v; s=t[k]
            if s==255:
                l=0; k+=2
                while True:
                    b=t[k]; k+=1; l=l<<7|b&127
                    if b<128: break
                k+=l
            else:
                h=s>>4; 
                if h==9: out.append((tick,t[k+1],t[k+2]))
                k+=2 if h in(12,13) else 3
    return sorted(out)
N="C C# D D# E F F# G G# A A# B".split(); x=notes(sys.argv[1]); print(len(x),'notes'); print(' '.join(N[m%12]+str(m//12-1) for _,m,_ in x[:52])); print('ticks between:',[b[0]-a[0] for a,b in zip(x[8:24],x[9:25])])
