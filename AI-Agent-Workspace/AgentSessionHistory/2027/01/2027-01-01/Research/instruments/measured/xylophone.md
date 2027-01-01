# Xylophone: what is glassy is the third tone, and the ring

**What "glassy" is: not how loud the high tones are, but how long they stay.** In the first recordings, and so in ours, a bar at 392 Hz has its strongest tone at 2,700 Hz (6.95 times the pitch), 15 dB louder than the note itself, and it rings 0.22 s; at 523 Hz it lies at 3,470 Hz, 4 to 6 dB louder, for 0.30 s. And the note itself rings 2.5 s at 392 Hz and 0.7 s at 1,568. Iowa's bars, struck with rubber, have the same tones, as strong, but let go of them: the one at 6.4 to 6.75 times is gone in 0.08 to 0.11 s, and the note in 1.2 s at 392 Hz, 1.0 at 523, 0.44 at 784, 0.42 at 1,046, 0.20 at 1,568, 0.16 at 2,093, 0.13 at 3,136, 0.07 at 4,186. That is half to a quarter of ours, at every pitch, and it is what makes wood sound dry.

**What to change.**

1. **Ring:** the seconds above (ours 2.4, 2.2, 1.7, 1.2, 0.73, 0.61, 0.32, 0.31). This alone takes most of the glass away.
2. **The tone at 6.4 to 6.75 times:** 0.10 s at 392 Hz and 0.08 at 523, where ours has 0.22 and 0.29. Strength: soft -4 and -13 dB, loud 0 and -6; ours about -6 and 0, which may stay. Above 700 Hz nothing.
3. **The tone at 3 times** is stronger than ours and short: soft -2 dB (392 Hz) and -11 (523 Hz), loud -1 and 0 (ours -28 to -15), 0.36 and 0.10 s; above 700 Hz soft nothing, loud -9 to -27, about 0.1 s.
4. **The stroke's noise** is louder than any recording's only above 6,000 Hz (-18 dB at the stroke; rubber -26, soft mallets -40). Cut it above 5,000 Hz and let it be gone in 20 ms.

**Which is nearer to what was asked for.** "Rather glassy for my taste" asks for Iowa's hard rubber, played soft and medium. Its rosewood mallets are clicky (at 523 Hz the third tone is 15 to 20 dB over the note). Soft mallets on the first maker's bars (VCSL) take the third tone down (-30 soft, -10 loud at 523 Hz) but the bars ring as long as before, so the glass is softened and stays. FluidR3's has the shortest ring at 392 and 523 Hz (0.5 s) and keeps the third tone as strong as the note: dry and bright. **No source says what its bars are made of,** so "rosewood" is not proven for any of them; the short ring is what speaks for wood.

**Iowa, hard rubber mallets, in the form of timbres.ts: soft as played softly, loud as played at medium strength**

```
[392, [[1.00, 0, -5, 1.2], [3.01, -2, -1, 0.36], [6.75, -4, 0, 0.1], [10.89, -50, -15, 0.058]]]   // 1 makers,
[523, [[1.00, 0, -6, 1], [3.00, -11, 0, 0.1], [6.39, -13, -6, 0.077], [10.03, -24, -21, 0.064]]]   // 1 makers,
[784, [[1.00, 0, 0, 0.44], [3.00, -50, -14, 0.28]]]   // 1 makers,
[1046, [[1.00, 0, 0, 0.42], [2.87, -50, -9, 0.11], [11.88, -50, -32, 0.012]]]   // 1 makers,
[1568, [[1.00, 0, 0, 0.2], [3.15, -26, -23, 0.05]]]   // 1 makers,
[2093, [[1.00, 0, 0, 0.16]]]   // 1 makers,
[3136, [[1.00, 0, 0, 0.13], [2.74, -50, -27, 0.069]]]   // 1 makers,
[4186, [[1.00, 0, 0, 0.067], [2.89, -50, -13, 0.019]]]   // 1 makers
```

**Overtones by source: soft / medium / hard in decibels against the strongest, seconds to -60 dB, and the place in brackets; a point where no peak stands out**

| Pitch | | 1 times | 3.0 times | 6.4 times | 11.0 times |
| --- | --- | --- | --- | --- | --- |
| 180-450 Hz | first (soft, hard) | -16 / -15 dB, 2.54 s (1.00) | . / -18 dB, 0.88 s (3.00) | 0 / 0 dB, 0.22 s (6.95) | -32 / -10 dB, 0.20 s (11.37) |
| 180-450 Hz | fluid (medium) | -7 dB, 0.76 s (1.00) | -13 dB, 0.68 s (2.99) | 0 dB, 0.30 s (5.83) | -9 dB, 0.10 s (10.91) |
| 180-450 Hz | iowa-hardrubber (soft, medium, hard) | 0 / -5 / -8 dB, 1.21 s (1.00) | -2 / -1 / -5 dB, 0.36 s (3.01) | -4 / 0 / 0 dB, 0.10 s (6.75) | . / -15 / -10 dB, 0.06 s (10.89) |
| 180-450 Hz | iowa-rosewood (soft, medium, hard) | -8 / -14 / -19 dB, 1.17 s (1.00) | -6 / -9 / -17 dB, 0.31 s (3.01) | 0 / 0 / 0 dB, 0.11 s (6.74) | -10 / -3 / -4 dB, 0.07 s (10.93) |
| 180-450 Hz | vcsl-soft (soft, hard) | 0 / -6 dB, 2.75 s (1.00) | . / -6 dB, 0.69 s (3.00) | . / 0 dB, 0.41 s (6.93) | . / -28 dB, 0.87 s (11.37) |
| 180-450 Hz | **ours** (soft, hard) | -0 / -3 dB, 2.41 s (1.00) | -21 / -21 dB, 1.00 s (3.00) | 0 / 0 dB, 0.22 s (6.90) | -21 / -16 dB, 0.26 s (11.30) |
| 450-650 Hz | first (soft, hard) | -4 / -6 dB, 2.29 s (1.00) | -15 / -24 dB, 0.93 s (3.01) | 0 / 0 dB, 0.30 s (6.64) | -21 / -9 dB, 0.07 s (10.52) |
| 450-650 Hz | fluid (medium) | -5 dB, 0.49 s (1.00) | -12 dB, 0.38 s (3.00) | 0 dB, 0.18 s (5.84) | -11 dB, 0.05 s (10.93) |
| 450-650 Hz | iowa-hardrubber (soft, medium, hard) | 0 / -6 / -11 dB, 1.02 s (1.00) | -11 / 0 / -10 dB, 0.10 s (3.00) | -13 / -6 / 0 dB, 0.08 s (6.39) | -24 / -21 / -24 dB, 0.06 s (10.03) |
| 450-650 Hz | iowa-rosewood (soft, medium, hard) | -2 / -15 / -20 dB, 1.05 s (1.00) | -19 / -14 / -16 dB, 0.23 s (3.00) | 0 / 0 / 0 dB, 0.07 s (6.39) | -51 / -9 / -5 dB, 0.05 s (10.02) |
| 450-650 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 2.38 s (1.00) | -24 / -12 dB, 1.37 s (3.00) | -30 / -10 dB, 0.51 s (6.65) | . |
| 650-900 Hz | first (soft, hard) | 0 / 0 dB, 1.69 s (1.00) | -14 / -16 dB, 0.21 s (3.21) | -12 / -13 dB, 0.19 s (6.14) | -37 / . dB, 0.07 s (11.12) |
| 650-900 Hz | fluid (medium) | -3 dB, 0.52 s (1.00) | -12 dB, 0.24 s (3.00) | 0 dB, 0.13 s (5.84) | -12 dB, 0.06 s (10.92) |
| 650-900 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.44 s (1.00) | . / -14 / -22 dB, 0.28 s (3.00) | . / . / -14 dB, 0.06 s (5.83) | . |
| 650-900 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / 0 dB, 0.44 s (1.00) | -24 / -8 / -18 dB, 0.36 s (3.00) | . | . / . / -4 dB, 0.03 s (10.87) |
| 650-900 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 1.73 s (1.00) | . / -8 dB, 0.30 s (3.22) | . / -31 dB, 0.50 s (6.14) | . |
| 900-1200 Hz | first (soft, hard) | 0 / 0 dB, 1.22 s (1.00) | -26 / -6 dB, 0.80 s (3.02) | . / -20 dB, 0.12 s (5.93) | . / -38 dB, 0.35 s (11.38) |
| 900-1200 Hz | fluid (medium) | -1 dB, 0.39 s (1.00) | -11 dB, 0.19 s (2.99) | 0 dB, 0.09 s (5.84) | -10 dB, 0.03 s (10.90) |
| 900-1200 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.42 s (1.00) | . / -9 / -18 dB, 0.11 s (2.87) | . | . / -32 / . dB, 0.01 s (11.88) |
| 900-1200 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / 0 dB, 0.42 s (1.00) | -27 / -3 / -21 dB, 0.10 s (2.87) | -37 / . / . dB, 0.02 s (6.49) | . / . / -27 dB, 0.03 s (11.91) |
| 900-1200 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 1.26 s (1.00) | . / -5 dB, 0.21 s (3.02) | . / -37 dB, 0.22 s (6.00) | -48 / . dB, 0.39 s (11.74) |
| 1200-1800 Hz | first (soft, hard) | 0 / -2 dB, 0.73 s (1.00) | -15 / 0 dB, 0.30 s (2.79) | . / -30 dB, 0.07 s (6.29) | . |
| 1200-1800 Hz | fluid (medium) | 0 dB, 0.45 s (1.00) | -11 dB, 0.13 s (2.99) | -2 dB, 0.08 s (5.84) | . |
| 1200-1800 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.20 s (1.00) | -26 / -23 / -23 dB, 0.05 s (3.15) | . / . / -22 dB, 0.01 s (6.32) | . |
| 1200-1800 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / -1 dB, 0.20 s (1.00) | -16 / -17 / 0 dB, 0.05 s (3.15) | . / -32 / -23 dB, 0.04 s (6.51) | . |
| 1200-1800 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 0.66 s (1.00) | . | . | . |
| 1200-1800 Hz | **ours** (soft, hard) | 0 / 0 dB, 0.74 s (1.00) | -12 / -7 dB, 0.27 s (2.79) | -28 / -24 dB, 0.05 s (6.28) | . |
| 1800-2500 Hz | first (soft, hard) | 0 / 0 dB, 0.61 s (1.00) | -43 / -18 dB, 0.07 s (2.75) | -36 / . dB, 0.08 s (5.89) | . |
| 1800-2500 Hz | fluid (medium) | 0 dB, 0.30 s (1.00) | -12 dB, 0.09 s (3.00) | -5 dB, 0.06 s (5.83) | . |
| 1800-2500 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.16 s (1.00) | . | . | . |
| 1800-2500 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / 0 dB, 0.16 s (1.00) | -25 / . / -28 dB, 0.09 s (2.83) | . / -34 / . dB, 0.01 s (5.92) | . |
| 1800-2500 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 0.62 s (1.00) | . / -40 dB, 0.23 s (2.75) | -43 / . dB, 0.11 s (6.36) | . |
| 2500-3600 Hz | first (soft, hard) | 0 / 0 dB, 0.29 s (1.00) | . | . | . |
| 2500-3600 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.13 s (1.00) | . / -27 / -18 dB, 0.07 s (2.74) | . | . |
| 2500-3600 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / 0 dB, 0.13 s (1.00) | . | . | . |
| 2500-3600 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 0.26 s (1.00) | -45 / . dB, 0.16 s (2.89) | . | . |
| 3600-4500 Hz | first (soft, hard) | 0 / 0 dB, 0.31 s (1.00) | . / -31 dB, 0.07 s (2.97) | . | . |
| 3600-4500 Hz | iowa-hardrubber (soft, medium, hard) | 0 / 0 / 0 dB, 0.07 s (1.00) | . / -13 / -23 dB, 0.02 s (2.89) | . | . |
| 3600-4500 Hz | iowa-rosewood (soft, medium, hard) | 0 / 0 / 0 dB, 0.07 s (1.00) | . | . | . |
| 3600-4500 Hz | vcsl-soft (soft, hard) | 0 / 0 dB, 0.27 s (1.00) | . | . | . |
| 3600-4500 Hz | **ours** (soft, hard) | 0 / 0 dB, 0.31 s (1.00) | . | . | . |

**Beside our overtones, by source**

| | Notes | 0-5 | 5-10 | 10-20 | 20-40 | 40-80 | 80-160 ms | In narrow peaks | Above -40 / -50 / -60 dB for (ms) | After 24 tones: 0-5 … 80-160 ms | Noise at most, at 0, 8, 16, 32, 64, 128 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| first | 16 | -10 | -10 | -10 | -14 | -18 | -24 | 90% | 196 / >250 / >250 | -15 -16 -21 -22 -24 -26 | -16 -19 -26 -33 -40 -49 |
| fluid | 8 | 0 | -6 | -10 | -13 | -18 | -26 | 96% | 136 / 237 / >250 | -11 -16 -18 -21 -26 -30 | -14 -23 -25 -31 -37 -48 |
| iowa-hardrubber | 24 | -8 | -14 | -18 | -19 | -24 | -27 | 88% | 97 / >250 / >250 | -14 -16 -21 -23 -30 -34 | -15 -25 -30 -36 -38 -42 |
| iowa-rosewood | 24 | -2 | -10 | -16 | -22 | -26 | -33 | 93% | 81 / 198 / >250 | -10 -14 -19 -24 -30 -36 | -11 -25 -34 -43 -43 -47 |
| vcsl-soft | 16 | -9 | -10 | -14 | -20 | -20 | -23 | 39% | 160 / >250 / >250 | -17 -18 -21 -24 -24 -26 | -18 -22 -25 -32 -40 -50 |
| ours hard | 3 | -7 | -8 | -10 | -14 | -20 | -31 | 100% | 145 / 185 / 243 | -13 -17 -26 -39 -46 -52 | -15 -23 -33 -55 -95 -104 |
| ours soft | 3 | -10 | -12 | -14 | -18 | -24 | -35 | 100% | 131 / 177 / 224 | -17 -19 -28 -40 -46 -55 | -17 -25 -35 -57 -98 -107 |

**True noise by band**

| True noise at most, dB under the note, at 0, 16, 32, 64 ms | under 500 Hz | 500-2,000 | 2,000-6,000 | above 6,000 |
| --- | --- | --- | --- | --- |
| first | -43 -46 -59 -68 | -26 -34 -43 -48 | -17 -27 -34 -40 | -25 -44 -52 -57 |
| fluid | -39 -49 -49 -50 | -25 -36 -39 -46 | -18 -30 -37 -46 | -27 -46 -54 -72 |
| iowa-hardrubber | -26 -34 -36 -38 | -20 -37 -46 -56 | -19 -41 -52 -64 | -26 -58 -70 -76 |
| iowa-rosewood | -29 -39 -44 -43 | -20 -45 -53 -63 | -13 -38 -53 -67 | -20 -52 -66 -78 |
| vcsl-soft | -40 -41 -52 -62 | -26 -28 -37 -44 | -21 -28 -36 -43 | -40 -54 -63 -72 |
| **ours, as heard** | -31 -52 -71 -119 | -22 -40 -61 -98 | -19 -38 -60 -97 | -18 -38 -59 -119 |

How to read it: decibels are under the loudest hundredth of a second of the note. 'Beside our overtones' is what is left when only the overtones in our table are taken out; 'in narrow peaks' is how much of that is tones (true noise gives 0 to 3%, as our own notes show); 'noise at most' is what fills the gaps between the peaks. ms above -40/-50/-60 says how long what stands beside our overtones stays that loud (>250: longer than was measured, or the recording's own hiss is louder). Levels of overtones are at the instant of the stroke, as in timbres.ts.

All notes: `measured.json` here (each with its tones: hertz, times the pitch, decibels, seconds to -60), the sheet `xylophone.jpg`, licences in `../sources.json`.
