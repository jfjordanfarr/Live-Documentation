"""Two public classifiers trained on AudioSet, both offline on the processor: YAMNet (MobileNet, 16 kHz, 0.975 s windows) and CNN14 of PANNs (32 kHz)."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, soundfile as sf, csv, math
from scipy.signal import resample_poly
R='/tmp/claude-1000/s/791865081162/scratchpad/choir/'
def load(path,start=0,long=None):
    if path.endswith('.f32'): x=np.fromfile(path,dtype=np.float32).reshape(-1,2); sr=44100; x=x[int(start*sr):None if long is None else int((start+long)*sr)]
    else:
        with sf.SoundFile(path) as f: sr=f.samplerate; f.seek(int(start*sr)); x=f.read(-1 if long is None else int(long*sr),dtype='float32',always_2d=True)
    return x,sr
def mono(x): return x.mean(1) if x.ndim>1 else x
def to(x,sr,new): g=math.gcd(sr,new); return resample_poly(x,new//g,sr//g).astype(np.float32) if sr!=new else x.astype(np.float32)
YN=[r['display_name'] for r in csv.DictReader(open(R+'dl/yamnet/classes.csv'))]; PN=[r['display_name'] for r in csv.DictReader(open(R+'dl/panns/labels.csv'))]
_y=None
def yam(x16,hop=0.5):
    global _y
    if _y is None:
        from ai_edge_litert.interpreter import Interpreter
        _y=Interpreter(R+'dl/yamnet/yamnet.tflite',num_threads=1); _y.allocate_tensors()
    a,b=_y.get_input_details()[0],_y.get_output_details()[0]; out=[]; n=15600; h=int(hop*16000)
    if len(x16)<n: x16=np.pad(x16,(0,n-len(x16)))
    for i in range(0,len(x16)-n+1,h): _y.set_tensor(a['index'],x16[i:i+n].astype(np.float32).reshape(a['shape'])); _y.invoke(); out.append(_y.get_tensor(b['index'])[0].copy())
    return np.array(out)
_p=None
def panns():
    global _p
    if _p is None:
        import torch; from safetensors.torch import load_file
        torch.set_num_threads(1); _p={k.replace('backbone.',''):v for k,v in load_file(R+'dl/panns/model.safetensors').items()}
    return _p
def cnn(x32,win=2.0,hop=1.0,batch=16):
    """CNN14 as published: log mel of 64 bands, six pairs of convolutions, mean and largest over time."""
    import torch,torch.nn.functional as F
    W=panns(); n=int(win*32000); h=int(hop*32000)
    if len(x32)<n: x32=np.pad(x32,(0,n-len(x32)))
    X=np.stack([x32[i:i+n] for i in range(0,len(x32)-n+1,h)]); out=[]
    bn=lambda x,k: F.batch_norm(x,W[k+'.running_mean'],W[k+'.running_var'],W[k+'.weight'],W[k+'.bias'])
    with torch.no_grad():
        for i in range(0,len(X),batch):
            x=torch.from_numpy(X[i:i+batch])[:,None]; x=F.pad(x,(512,512),mode='reflect')
            re=F.conv1d(x,W['spectrogram_extractor.stft.conv_real.weight'],stride=320); im=F.conv1d(x,W['spectrogram_extractor.stft.conv_imag.weight'],stride=320); p=(re**2+im**2).transpose(1,2)
            m=10*torch.log10(torch.clamp(p@W['logmel_extractor.melW'],min=1e-10)); m=bn(m[:,None].transpose(1,3),'bn0').transpose(1,3)
            for b in range(1,7):
                for c in (1,2): m=F.relu(bn(F.conv2d(m,W[f'conv_block{b}.conv{c}.weight'],padding=1),f'conv_block{b}.bn{c}'))
                if b<6: m=F.avg_pool2d(m,2)
            m=m.mean(3); m=m.max(2).values+m.mean(2); m=F.relu(F.linear(m,W['fc1.weight'],W['fc1.bias'])); out.append(torch.sigmoid(F.linear(m,W['fc_audioset.weight'],W['fc_audioset.bias'])).numpy())
    return np.concatenate(out)
# What counts as a voice, by the names of AudioSet.
VOICE=['Choir','Singing','Chant','Vocal music','A capella','Mantra','Yodeling','Male singing','Female singing','Child singing','Synthetic singing','Speech','Humming','Opera']
CHOIR=['Choir','Chant','Vocal music','A capella','Singing']
def col(out,names,want): return out[:,[names.index(w) for w in want if w in names]].max(1)
def level(x,db=-20):
    """Equally loud before they are judged: these ears were trained on recordings at every level, but a quiet one reads as silence."""
    r=np.sqrt(np.mean(x**2)); return x*(10**(db/20)/r) if r>0 else x
