# Marimba: an average is possible, and it is drier

**"Pretty good all around."** The numbers agree: places and strengths of our overtones lie between the makers'. Two things differ, and both come from the first recordings.

1. **Every other marimba rings half as long.** Iowa's bars (three mallets, the same seconds each time): 3.6 s at 87 Hz, 2.9 at 131, 2.35 at 196, 1.85 at 247, 1.7 at 349, 1.0 at 523, 0.58 at 784, 0.50 at 1,046, 0.37 at 1,400, 0.18 at 2,093. Ours: 4.2, 4, 3.6, 3.2, 2.8, 2.15, 1.3, 0.92, about 0.6, 0.3. FluidR3's lies between from 523 Hz up and is shorter than both below.
2. **Our third overtone rings too long in the bass:** 10 times the pitch lasts 0.33 to 0.44 s at 87 to 131 Hz and 0.17 to 0.3 at 196 (Iowa), ours 0.8 and 0.55 in the table.

**The mallet is in the overtones, not in the noise.** At 523 Hz, hard, 4 times the pitch stands at -4 dB with cord, -12 with rubber, -24 with yarn, 0 in the first recordings and -14 in ours: ours is a medium rubber mallet. At the stroke the true noise comes to -25 dB at most with any mallet; ours has -21 in the first 16 ms and is gone after, which is right.

**What to change.** The mean of three makers below. If it is to sound warmer, take yarn from 300 Hz up: 4 times the pitch at -17 to -27 dB, loud and soft.

**Mean of three makers (first, Iowa with its three mallets, FluidR3) in the form of timbres.ts**

```
[87, [[1.00, 0, -10, 3.9], [4.00, -12, -15, 0.42], [10.05, -12, 0, 1.1], [19.09, -43, -6, 0.33]]]   // 2 makers,
[131, [[1.00, 0, -5, 3.7], [4.01, -18, -10, 1.4], [9.89, -19, 0, 1.4], [18.51, -46, -19, 0.32]]]   // 3 makers,
[196, [[1.00, 0, -3, 3.6], [4.01, -16, -13, 0.98], [10.07, -42, 0, 0.57], [17.58, -50, -31, 0.12]]]   // 2 makers,
[247, [[1.00, 0, 0, 2.3], [4.00, -27, -9, 0.63], [9.82, -38, -8, 0.39]]]   // 3 makers,
[349, [[1.00, 0, 0, 2], [4.01, -29, -7, 1.1], [9.36, -41, -27, 0.92]]]   // 3 makers,
[523, [[1.00, 0, 0, 1.3], [4.00, -22, -8, 0.33]]]   // 3 makers,
[784, [[1.00, 0, 0, 0.91], [3.81, -39, -26, 0.14]]]   // 3 makers,
[1046, [[1.00, 0, 0, 0.76], [4.13, -43, -43, 0.28]]]   // 3 makers,
[1397, [[1.00, 0, 0, 0.54], [4.27, -38, -50, 0.066], [10.01, -43, -47, 0.12]]]   // 2 makers,
[2093, [[1.00, 0, 0, 0.23]]]   // 2 makers
```

**Iowa, yarn, alone**

```
[87, [[1.00, 0, -0, 3.5], [4.00, -14, -6, 1], [10.02, -8, 0, 0.45], [18.78, -24, -4, 0.25]]]   // 1 makers,
[131, [[1.00, 0, -7, 2.9], [4.01, -22, -10, 0.95], [10.08, -16, 0, 0.34], [18.26, -50, -28, 0.22]]]   // 1 makers,
[196, [[1.00, 0, 0, 2.4], [4.01, -11, -16, 0.6], [10.02, -50, -6, 2.5]]]   // 1 makers,
[247, [[1.00, 0, 0, 1.8], [4.00, -50, -16, 0.41], [9.85, -50, -5, 1]]]   // 1 makers,
[349, [[1.00, 0, 0, 1.7], [4.00, -50, -21, 1.5], [9.21, -50, -18, 1.2]]]   // 1 makers,
[523, [[1.00, 0, 0, 1], [4.00, -20, -24, 0.15]]]   // 1 makers,
[784, [[1.00, 0, 0, 0.59]]]   // 1 makers,
[1046, [[1.00, 0, 0, 0.51]]]   // 1 makers,
[1397, [[1.00, 0, 0, 0.37]]]   // 1 makers,
[2093, [[1.00, 0, 0, 0.18]]]   // 1 makers
```

**Overtones by source: soft / medium / hard in decibels against the strongest, seconds to -60 dB, and the place in brackets; a point where no peak stands out**

| Pitch | | 1 times | 4.0 times | 10.0 times | 18.5 times |
| --- | --- | --- | --- | --- | --- |
| 80-160 Hz | first (soft, hard) | 0 / -13 dB, 6.47 s (1.00) | -21 / -21 dB, 1.25 s (4.01) | -19 / 0 dB, 2.92 s (10.10) | -39 / -4 dB, 0.42 s (18.77) |
| 80-160 Hz | fluid (medium) | 0 dB, 2.11 s (1.00) | -8 dB, 1.15 s (3.99) | -12 dB, 2.00 s (9.49) | . |
| 80-160 Hz | iowa-cord (soft, medium, hard) | 0 / -4 / -10 dB, 3.31 s (1.00) | -13 / -6 / -12 dB, 1.02 s (4.00) | -6 / -0 / 0 dB, 0.43 s (10.02) | . / -17 / -11 dB, 0.26 s (18.51) |
| 80-160 Hz | iowa-rubber (soft, medium, hard) | 0 / -9 / -12 dB, 3.18 s (1.00) | -14 / -10 / -12 dB, 1.02 s (4.01) | -17 / 0 / 0 dB, 0.44 s (10.05) | -37 / -12 / -8 dB, 0.24 s (18.77) |
| 80-160 Hz | iowa-yarn (soft, medium, hard) | 0 / -2 / -4 dB, 3.26 s (1.00) | -18 / -10 / -8 dB, 0.95 s (4.01) | -12 / -1 / 0 dB, 0.34 s (10.05) | -24 / -20 / -16 dB, 0.25 s (18.77) |
| 80-160 Hz | **ours** (soft, hard) | 0 / 0 dB, 4.00 s (1.00) | -27 / -26 dB, 2.29 s (4.00) | -23 / -14 dB, 2.24 s (10.11) | -34 / -24 dB, 0.39 s (18.71) |
| 160-300 Hz | first (soft, hard) | 0 / -6 dB, 4.91 s (1.00) | -18 / -16 dB, 1.30 s (4.01) | -33 / -3 dB, 0.45 s (10.12) | . / -19 dB, 0.12 s (17.58) |
| 160-300 Hz | fluid (medium) | 0 dB, 1.48 s (1.00) | -9 dB, 0.59 s (4.00) | -13 dB, 0.28 s (9.51) | . |
| 160-300 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / -1 dB, 2.08 s (1.00) | -22 / -19 / -7 dB, 0.61 s (4.01) | . / -15 / -15 dB, 1.02 s (9.93) | . |
| 160-300 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / -2 dB, 2.05 s (1.00) | -19 / -16 / -8 dB, 0.44 s (4.01) | . / -16 / -0 dB, 0.17 s (9.93) | . |
| 160-300 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 2.14 s (1.00) | -11 / -17 / -16 dB, 0.51 s (4.01) | . / -26 / -6 dB, 1.06 s (9.94) | . |
| 300-450 Hz | first (soft, hard) | 0 / 0 dB, 3.42 s (1.00) | -25 / -0 dB, 1.91 s (4.01) | . | . |
| 300-450 Hz | fluid (medium) | 0 dB, 1.34 s (1.00) | -10 dB, 0.46 s (4.00) | -24 dB, 1.28 s (9.51) | . |
| 300-450 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 1.70 s (1.00) | . / -21 / -0 dB, 0.97 s (4.01) | . / . / -8 dB, 0.07 s (9.21) | . |
| 300-450 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 1.71 s (1.00) | . / . / -10 dB, 0.61 s (4.00) | . / -24 / -4 dB, 0.85 s (9.20) | . |
| 300-450 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 1.73 s (1.00) | . / -17 / -21 dB, 1.53 s (4.00) | . / . / -18 dB, 1.25 s (9.21) | . |
| 300-450 Hz | stomachache (medium) | 0 dB, 0.47 s (1.00) | . | . | . |
| 450-650 Hz | first (soft, hard) | 0 / -3 dB, 2.17 s (1.00) | -30 / 0 dB, 0.29 s (4.02) | . | . |
| 450-650 Hz | fluid (medium) | 0 dB, 1.14 s (1.00) | -16 dB, 0.85 s (4.00) | . | . |
| 450-650 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 0.99 s (1.00) | -18 / -29 / -4 dB, 0.14 s (4.00) | . | . / . / -46 dB, 0.50 s (18.25) |
| 450-650 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.98 s (1.00) | -20 / -12 / -12 dB, 0.15 s (4.00) | . | . |
| 450-650 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 1.00 s (1.00) | -20 / -27 / -24 dB, 0.15 s (4.00) | . | . |
| 450-650 Hz | stomachache (medium) | 0 dB, 0.26 s (1.00) | . | . | . |
| 450-650 Hz | **ours** (soft, hard) | 0 / 0 dB, 2.15 s (1.00) | -22 / -14 dB, 0.31 s (4.00) | -44 / -35 dB, 0.14 s (9.70) | . |
| 650-900 Hz | first (soft, hard) | 0 / 0 dB, 1.31 s (1.00) | . / -10 dB, 0.14 s (3.68) | . | . |
| 650-900 Hz | fluid (medium) | 0 dB, 0.99 s (1.00) | -18 dB, 0.19 s (4.00) | . | . |
| 650-900 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 0.57 s (1.00) | . / . / -18 dB, 0.11 s (3.75) | . | . |
| 650-900 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.57 s (1.00) | . | . | . |
| 650-900 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 0.59 s (1.00) | . | . | . |
| 650-900 Hz | stomachache (medium) | 0 dB, 0.11 s (1.00) | . | . | . |
| 900-1200 Hz | first (soft, hard) | 0 / 0 dB, 0.95 s (1.00) | . | . | . |
| 900-1200 Hz | fluid (medium) | 0 dB, 0.93 s (1.00) | -28 dB, 0.93 s (4.00) | . | . |
| 900-1200 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 0.50 s (1.00) | . / . / -34 dB, 0.09 s (4.26) | . | . |
| 900-1200 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.50 s (1.00) | . | . | . |
| 900-1200 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 0.51 s (1.00) | . | . | . |
| 1200-1700 Hz | first (soft, hard) | 0 / 0 dB, 0.80 s (1.00) | -25 / . dB, 0.07 s (4.27) | -36 / -44 dB, 0.17 s (10.05) | . |
| 1200-1700 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 0.37 s (1.00) | . | . | . |
| 1200-1700 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.37 s (1.00) | . | . / -45 / . dB, 0.08 s (9.98) | . |
| 1200-1700 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 0.37 s (1.00) | . | . | . |
| 1200-1700 Hz | **ours** (soft, hard) | 0 / 0 dB, 0.58 s (1.00) | . / -40 dB, 0.11 s (3.89) | . | . |
| 1700-2400 Hz | first (soft, hard) | 0 / 0 dB, 0.29 s (1.00) | . | . | . |
| 1700-2400 Hz | iowa-cord (soft, medium, hard) | 0 / 0 / 0 dB, 0.19 s (1.00) | . | . | . |
| 1700-2400 Hz | iowa-rubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.18 s (1.00) | . | . | . |
| 1700-2400 Hz | iowa-yarn (soft, medium, hard) | 0 / 0 / 0 dB, 0.18 s (1.00) | . | . | . |

**Beside our overtones, by source**

| | Notes | 0-5 | 5-10 | 10-20 | 20-40 | 40-80 | 80-160 ms | In narrow peaks | Above -40 / -50 / -60 dB for (ms) | After 24 tones: 0-5 … 80-160 ms | Noise at most, at 0, 8, 16, 32, 64, 128 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| first | 20 | -12 | -16 | -18 | -20 | -21 | -24 | 70% | >250 / >250 / >250 | -20 -23 -23 -26 -27 -30 | -21 -26 -27 -32 -36 -38 |
| fluid | 6 | -12 | -18 | -21 | -24 | -30 | -29 | 90% | >250 / >250 / >250 | -24 -22 -24 -28 -33 -34 | -24 -26 -32 -38 -45 -55 |
| iowa-cord | 30 | -12 | -15 | -16 | -18 | -23 | -26 | 86% | >250 / >250 / >250 | -22 -22 -23 -25 -28 -28 | -24 -25 -27 -31 -30 -34 |
| iowa-rubber | 30 | -11 | -15 | -16 | -19 | -24 | -26 | 90% | 231 / >250 / >250 | -22 -22 -26 -26 -28 -30 | -24 -27 -30 -33 -33 -34 |
| iowa-yarn | 30 | -14 | -18 | -17 | -21 | -23 | -26 | 88% | 176 / >250 / >250 | -26 -26 -27 -30 -30 -31 | -26 -30 -33 -35 -37 -36 |
| stomachache | 6 | -6 | -9 | -14 | -15 | -14 | -22 | 58% | 204 / >250 / >250 | -20 -22 -19 -20 -22 -28 | -22 -24 -23 -26 -29 -37 |
| ours hard | 3 | -12 | -24 | -27 | -29 | -32 | -38 | 10% | 14 / 71 / >250 | -20 -25 -36 -41 -42 -43 | -21 -35 -57 -78 -91 -92 |
| ours soft | 3 | -16 | -28 | -36 | -38 | -42 | -46 | 2% | 13 / 17 / 72 | -22 -28 -38 -43 -44 -46 | -23 -37 -59 -88 -93 -94 |

**True noise by band**

| True noise at most, dB under the note, at 0, 16, 32, 64 ms | under 500 Hz | 500-2,000 | 2,000-6,000 | above 6,000 |
| --- | --- | --- | --- | --- |
| first | -38 -39 -41 -44 | -26 -30 -35 -38 | -27 -34 -41 -44 | -40 -51 -58 -66 |
| fluid | -39 -40 -42 -50 | -27 -33 -41 -47 | -29 -43 -50 -61 | -49 -67 -78 -86 |
| iowa-cord | -31 -31 -34 -32 | -27 -34 -39 -45 | -36 -50 -57 -64 | -43 -69 -75 -74 |
| iowa-rubber | -31 -35 -34 -33 | -27 -34 -40 -47 | -33 -53 -58 -63 | -49 -70 -73 -76 |
| iowa-yarn | -35 -35 -36 -38 | -30 -39 -46 -51 | -35 -54 -62 -67 | -48 -72 -74 -75 |
| stomachache | -31 -30 -35 -36 | -26 -24 -27 -30 | -31 -42 -40 -49 | -36 -51 -52 -60 |
| **ours, as heard** | -29 -65 -94 -94 | -29 -60 -79 -93 | -25 -64 -92 -110 | -27 -71 -117 -120 |

How to read it: decibels are under the loudest hundredth of a second of the note. 'Beside our overtones' is what is left when only the overtones in our table are taken out; 'in narrow peaks' is how much of that is tones (true noise gives 0 to 3%, as our own notes show); 'noise at most' is what fills the gaps between the peaks. ms above -40/-50/-60 says how long what stands beside our overtones stays that loud (>250: longer than was measured, or the recording's own hiss is louder). Levels of overtones are at the instant of the stroke, as in timbres.ts.

All notes: `measured.json` here (each with its tones: hertz, times the pitch, decibels, seconds to -60), the sheet `marimba.jpg`, licences in `../sources.json`.
