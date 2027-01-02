# bright.py <song.f32> ...: where a recorded song (32-bit floats, stereo after each other or interleaved) has its power, as the ear weighs it, and how suddenly it comes
import sys; sys.path.insert(0, '/tmp/claude-1000/s/791865081162/scratchpad/music-study/venv/lib/python3.12/site-packages')
import numpy as np
RATE, N, HOP = 44100, 4096, 441
f = np.fft.rfftfreq(N, 1 / RATE); ff = np.maximum(f, 1) ** 2
A = (12194**2 * ff**2 / ((ff + 20.6**2) * np.sqrt((ff + 107.7**2) * (ff + 737.9**2)) * (ff + 12194**2))) ** 2 * 1.585  # A-weighting, as power
edges = [(0, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 22050)]
print('name'.ljust(16), *(f'{a}-{b}'.rjust(11) for a, b in edges), ' middle Hz', ' above 2 kHz dB under the rest', ' rises')
for path in sys.argv[1:]:
    x = np.fromfile(path, '<f4').reshape(-1, 2).mean(1)
    w = np.hanning(N); starts = np.arange(0, len(x) - N, 2048); P = np.zeros(len(f))
    for s in starts: P += np.abs(np.fft.rfft(x[s:s + N] * w)) ** 2
    P *= A; total = P.sum(); share = [P[(f >= a) & (f < b)].sum() / total for a, b in edges]; c = np.cumsum(P) / total
    # How suddenly: the level in windows of 10 ms, and by how many dB it rises from one to the next; the mean of the steepest twentieth.
    hi = np.fft.irfft(np.fft.rfft(x) * (np.fft.rfftfreq(len(x), 1 / RATE) > 2000), len(x))
    def rise(y):
        m = len(y) // HOP; L = 10 * np.log10((y[:m * HOP].reshape(m, HOP) ** 2).mean(1) + 1e-9); d = np.diff(L); return np.sort(d)[-len(d) // 20:].mean()
    print(path.split('/')[-1][:-4].ljust(16), *(f'{100 * v:10.1f}%' for v in share), f'{f[np.searchsorted(c, .5)]:10.0f}', f'{10 * np.log10(P[f >= 2000].sum() / P[f < 2000].sum()):10.1f}', f'   all {rise(x):.1f} dB, above 2 kHz {rise(hi):.1f} dB in 10 ms')
