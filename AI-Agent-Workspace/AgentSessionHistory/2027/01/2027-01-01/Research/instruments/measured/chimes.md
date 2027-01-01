# Chimes: the fuzz is in the recording too, and its neighbours are clean

**Two of the three that were heard are the noisiest of a set of nineteen.** All nineteen hand chimes of the first maker were measured. 8 ms after the stroke the gaps between the tones are filled to -12 dB in C3 (262 Hz) and to -10 dB in C6 (2,093 Hz), the two worst of all; C5 (1,047 Hz), the third that was heard, has -30. Clean ones of the same instrument: E4 (659 Hz) -27, F sharp 4 (740 Hz) -26, D4 (587 Hz) -24. Ours has -15 at every pitch, so it copied the worst. Take D4, E4 and F sharp 4 as the model: there, what stands beside the note comes to -16 to -26 dB at the stroke, and in D4 and F sharp 4 four fifths of it is tones, as in the middle of all nineteen.

**What to change.**

1. **Nearly no noise:** -28 dB, gone in 15 ms, nothing above 6,000 Hz.
2. **Short tones close around the note, not above it, are the "tock" of a hand chime.** The two tongues and the handle speak at 0.95, 1.07, 1.19, 1.36 and 1.5 times the pitch and are gone in about a tenth of a second. Above 800 Hz: -19, -8, -12, -14 and -22 dB, 0.09, 0.11, 0.09, 0.08 and 0.06 s. Below 800 Hz far weaker: -22 (0.95; 0.14 s), -22 to -33 (1.36; 0.13 to 0.2 s), the rest under -25. To sound clean, use the low notes' values everywhere.
3. **Overtones:** 2.92 times at -25 dB, 0.17 s at 300 Hz and 0.09 s at 600 Hz; 5.9 times at -17 dB, 0.55 s at 300 Hz and -26 dB, 0.2 s at 600 Hz. Above 800 Hz neither is found.
4. **A soft beginning, perhaps the largest difference of all.** The tube under a low hand chime fills slowly: from a tenth of its strength to nine tenths the note takes 40 to 50 ms at 260 to 330 Hz, 18 to 25 ms at 370 to 740 Hz, 2 to 7 ms above 830 Hz. Ours takes 3 to 4 ms at every pitch, so the hiss stands bare at the front of it.

**Other makers.** No second set of hand chimes was found that is free. Two sets of small handbells (radwoc, J. Shaw) have a clean stroke, 100% tones with the gaps at -27 dB after 8 ms, but are bright: their 3.2 to 3.7 and 6.9 times the pitch are 5 to 18 dB louder than the note at the stroke. They show that a clean stroke needs no noise, not what timbre to take. **An old three-bar dinner chime ("NBC chimes", Stuckey88, CC0) is nearest to what was asked for.** Only its first note, 307 Hz, rings alone long enough to measure, 0.85 s: true noise at most -35 dB from the first moment (ours -14), the overtone at 3 times the pitch at -30 dB for 0.07 s, nothing else, and the note takes 57 ms to come. It and the clean hand chimes say the same: no hiss, a soft beginning.

**Beside our overtones, by source**

| | Notes | 0-5 | 5-10 | 10-20 | 20-40 | 40-80 | 80-160 ms | In narrow peaks | Above -40 / -50 / -60 dB for (ms) | After 24 tones: 0-5 … 80-160 ms | Noise at most, at 0, 8, 16, 32, 64, 128 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| first | 19 | -15 | -11 | -12 | -16 | -18 | -25 | 80% | >250 / >250 / >250 | -18 -16 -17 -19 -23 -26 | -17 -17 -22 -27 -33 -39 |
| church-bell | 1 | -7 | 1 | -4 | -6 | -7 | -8 | 97% | >250 / >250 / >250 | -11 -13 -13 -10 -14 -10 | -13 -13 -15 -11 -15 -16 |
| dinner-chime | 1 | -22 | -18 | -21 | -24 | -25 | -27 | 94% | 228 / >250 / >250 | -30 -30 -33 -38 -38 -39 | -35 -35 -38 -41 -44 -46 |
| jshaw-bell | 12 | -1 | 0 | -2 | -4 | -6 | -11 | 100% | >250 / >250 / >250 | -14 -20 -23 -26 -28 -33 | -16 -27 -30 -37 -44 -55 |
| radwoc-bell | 12 | 0 | -1 | -4 | -10 | -14 | -20 | 100% | >250 / >250 / >250 | -14 -20 -20 -26 -29 -30 | -16 -25 -30 -43 -53 -56 |
| ours hard | 3 | -11 | -10 | -14 | -22 | -32 | -34 | 2% | 63 / 151 / >250 | -15 -14 -15 -23 -34 -39 | -14 -15 -18 -27 -46 -78 |
| ours soft | 3 | -14 | -12 | -16 | -24 | -36 | -38 | 3% | 54 / 72 / >250 | -18 -16 -18 -25 -34 -39 | -18 -17 -21 -29 -47 -70 |

**True noise by band**

| True noise at most, dB under the note, at 0, 16, 32, 64 ms | under 500 Hz | 500-2,000 | 2,000-6,000 | above 6,000 |
| --- | --- | --- | --- | --- |
| first | -32 -35 -39 -45 | -24 -26 -30 -37 | -24 -29 -32 -38 | -30 -41 -49 -55 |
| church-bell | -24 -17 -12 -16 | -17 -20 -18 -24 | -16 -23 -25 -28 | -25 -26 -32 -37 |
| dinner-chime | -49 -44 -47 -49 | -40 -39 -42 -46 | -40 -52 -56 -57 | -39 -50 -53 -56 |
| jshaw-bell | -37 -49 -57 -60 | -27 -44 -50 -55 | -19 -34 -42 -48 | -20 -32 -40 -49 |
| radwoc-bell | -51 -58 -62 -61 | -35 -47 -59 -72 | -22 -34 -49 -62 | -18 -32 -46 -60 |
| **ours, as heard** | -30 -33 -38 -57 | -24 -22 -31 -49 | -17 -22 -32 -51 | -19 -26 -35 -55 |

**The nineteen hand chimes: overtones by pitch**

| Times the pitch | 250-400 Hz (4 notes) | 400-800 Hz (6 notes) | 800-2200 Hz (9 notes) |
| ---: | --- | --- | --- |
| 0.94 | 1/4 | 3/6: medium -22 dB, 0.138 s | 7/9: medium -19 dB, 0.088 s |
| 1.00 | 4/4: medium -8 dB, 14.891 s | 6/6: medium -3 dB, 4.814 s | 9/9: medium -1 dB, 0.188 s |
| 1.07 | 2/4: medium -12 dB, 0.122 s | 2/6: medium -30 dB, 0.113 s | 8/9: medium -8 dB, 0.108 s |
| 1.19 | - | 2/6: medium -36 dB, 0.068 s | 6/9: medium -12 dB, 0.090 s |
| 1.36 | 3/4: medium -33 dB, 0.197 s | 4/6: medium -22 dB, 0.130 s | 9/9: medium -14 dB, 0.080 s |
| 1.50 | 2/4: medium -21 dB, 0.117 s | 4/6: medium -25 dB, 0.130 s | 7/9: medium -22 dB, 0.056 s |
| 2.00 | - | 5/6: medium -41 dB, 0.078 s | 4/9: medium -17 dB, 0.087 s |
| 2.34 | - | 2/6: medium -34 dB, 0.161 s | 5/9: medium -21 dB, 0.082 s |
| 2.92 | 4/4: medium -25 dB, 0.166 s | 5/6: medium -27 dB, 0.089 s | 1/9 |
| 4.56 | 3/4: medium -22 dB, 0.098 s | 3/6: medium -26 dB, 0.070 s | - |
| 5.12 | 3/4: medium -28 dB, 0.140 s | 1/6 | 1/9 |
| 5.89 | 4/4: medium -17 dB, 0.545 s | 5/6: medium -26 dB, 0.200 s | - |

**The nineteen hand chimes in the form of timbres.ts (soft and hard were not recorded apart)**

```
[262, [[1.00, 0, 0, 15], [2.92, -14, -14, 0.53], [5.99, -25, -25, 1.3], [10.14, -32, -32, 0.25]]]   // 1 makers,
[330, [[1.00, 0, 0, 15], [3.10, -14, -14, 0.099], [5.88, -2, -2, 0.67]]]   // 1 makers,
[415, [[1.00, 0, 0, 15], [6.25, -27, -27, 0.16]]]   // 1 makers,
[523, [[1.00, 0, 0, 7.5], [3.00, -18, -18, 0.031], [5.98, -23, -23, 0.52]]]   // 1 makers,
[659, [[1.00, 0, 0, 5.7], [3.00, -29, -29, 0.72], [5.90, -20, -20, 0.15]]]   // 1 makers,
[880, [[1.00, 0, 0, 15], [2.90, -32, -32, 0.04], [5.62, -15, -15, 0.4], [10.40, -32, -32, 0.18]]]   // 1 makers,
[1046, [[1.00, 0, 0, 6], [3.00, -42, -42, 0.32], [10.05, -41, -41, 0.11]]]   // 1 makers,
[1480, [[1.00, 0, 0, 4.2], [3.00, -35, -35, 0.24]]]   // 1 makers,
[2093, [[1.00, 0, 0, 4], [3.06, -33, -33, 0.048]]]   // 1 makers
```

**The handbells**

| Times the pitch | 1000-1400 Hz (8 notes) | 1400-1700 Hz (8 notes) | 1700-2200 Hz (8 notes) |
| ---: | --- | --- | --- |
| 1.00 | 8/8: medium -0 dB, 2.955 s | 8/8: medium -3 dB, 6.397 s | 8/8: medium -1 dB, 2.066 s |
| 3.19 | 6/8: medium 6 dB, 0.823 s | 2/8 | 5/8: medium -22 dB, 0.687 s |
| 3.32 | 6/8: medium -4 dB, 0.347 s | 4/8: medium 10 dB, 0.107 s | 1/8 |
| 3.54 | 3/8: medium -11 dB, 0.025 s | 6/8: medium 18 dB, 0.339 s | 6/8: medium 5 dB, 0.082 s |
| 3.71 | 2/8 | 3/8: medium -13 dB, 0.042 s | 8/8: medium 13 dB, 0.082 s |
| 4.71 | 5/8: medium -3 dB, 1.577 s | 3/8: medium 5 dB, 0.237 s | 1/8 |
| 6.86 | 8/8: medium 12 dB, 0.105 s | 8/8: medium 11 dB, 0.072 s | 5/8: medium -10 dB, 0.074 s |

How to read it: decibels are under the loudest hundredth of a second of the note. 'Beside our overtones' is what is left when only the overtones in our table are taken out; 'in narrow peaks' is how much of that is tones (true noise gives 0 to 3%, as our own notes show); 'noise at most' is what fills the gaps between the peaks. ms above -40/-50/-60 says how long what stands beside our overtones stays that loud (>250: longer than was measured, or the recording's own hiss is louder). Levels of overtones are at the instant of the stroke, as in timbres.ts.

All notes: `measured.json` here (each with its tones: hertz, times the pitch, decibels, seconds to -60), the sheet `chimes.jpg`, licences in `../sources.json`.
