# Does anything repeat in a 3D picture?

The owner asked: "Could "failures" in the 3D local map potentially be "failures" to leverage "quantization" and "music" and "harmonics" visually?" ([Dec 22](../../2026-12-22.1.md))

**Largely, yes.** One program written in nine languages drew nine bodies nobody would call the same. Two things were uneven without saying anything: how far apart joined files stand, and how large each sphere is.

## What was measured

The same small program in C#, Python, Ruby and TypeScript, and three connected systems of the estate sample. Each was opened in 3D from its own page, left until the picture came to rest, and read from the drawn scene: the distance between the middles of every joined pair, and the drawn sizes. *Spread* is the standard deviation of those distances over their mean, so 0 is perfectly even. [measure.mts](measure.mts) repeats the first two ways; [numbers.csv](numbers.csv) holds every run.

| Program | Spread now | Longest over shortest | Spread, one distance for all | Longest over shortest | Sizes of sphere |
| --- | ---: | ---: | ---: | ---: | ---: |
| C# | 0.29 | 2.9 | 0.13 | 1.6 | 13 for 13 files |
| Python | 0.23 | 2.2 | 0.04 | 1.2 | 8 for 8 |
| Ruby | 0.08 | 1.4 | 0.06 | 1.2 | 7 for 8 |
| TypeScript | 0.18 | 1.9 | 0.03 | 1.1 | 9 for 9 |
| Three systems of the estate | 0.49 | 7.2 | 0.34 | 3.6 | 37 for 38 |

*One distance for all* is **Tuning → Coupling at 0**, a control the product already has. Its present setting, 1.6, draws files closer the more they use each other. The owner asked for that on October 13: "I'd much rather see coupling strength represented within space emergently". Since today a cloud's density says how much uses a file, so distance need not say it again.

## What the eye sees

![Four programs: as now above, with one distance for every joined pair below](four-programs.png)

Above, as now: C#, Python, Ruby and TypeScript, each a different clump. Below, with one distance: triangles open, and a straight tail appears in Python, TypeScript and C# where the test helpers hang from the helpers. The same program begins to be recognisable from one language to another. Each still stands turned its own way; Python and TypeScript are almost mirror images.

![Three connected systems: as now on the left, with one distance on the right](estate.png)

On three connected systems the gain is small. The body stays in one piece and the longest wires come in, but it is as tangled as before. Even distances help a program of ten files far more than one of forty.

Two further forms were drawn and set aside:

- **Distances in whole steps** (one, two or three units by how much two files use each other). [The picture](whole-steps.png). The spread was 0.14, 0.19, 0.08 and 0.20: hardly evener than now, and the open triangles closed again.
- **Spheres in two or three sizes** in place of eight to thirteen. At the size these are seen, the difference hardly shows.

## The owner's answer, and a fault in this study

On [December 23](../../../2026-12-23/2026-12-23.1.md#owner--2026-12-23-0149-utc) the owner answered: "Quantization does not mean the complete loss of all granularity." Steps are "a potentially useful middleground". They also "had a blast with the biological-looking view of the very-very-measured 3D local map", and may be "entirely wrong" that it needs a rhythm.

So the question put to them, measured distances or one equal distance, left out what they had meant. The form that comes nearest, whole steps, had been set aside above on the wrong evidence. *Spread* is 0 only when every distance is the same. Three perfect steps of one, two and three units, shared evenly, would score 0.41, worse than any of the four programs as they are now. The score could not have chosen steps, however good they looked. Nobody checked whether the drawn distances stood on their steps, and the code of that trial was not kept.

A fair trial asks whether each drawn distance can be told to belong to one step, whether a person finds a file again, and whether the picture still looks alive. Measured distances stay the default meanwhile.

## What followed from it on December 22

1. Even distances first. It is one setting, and a person can try it today.
2. A common way up second, so that the same body is not met lying on its side. Nothing does this yet.
3. The default has not been changed: the distance was the owner's own request, and this is a picture for their eye.

## Limits

Four small programs and one sitting. The repository's own 3D picture was tried at one distance and fell into separate islands before it had settled, so what even distances do to a large body is not known.
