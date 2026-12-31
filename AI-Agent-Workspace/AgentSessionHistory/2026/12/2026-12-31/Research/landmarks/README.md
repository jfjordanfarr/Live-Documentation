# Landmarks of a history, found by measure

December 31, 2026. The owner, after walking through T3 Code's map:

> major and minor ticks could be derived from the sum of log10(bytes added) and log10(bytes removed), and furthermore that the very **size** of the demarcation line(s) used for sliding through such commits could be based on such a measurement. And furthermore that the major historical landmarks of any given changeset-scanned _thing_ could be determined programmatically!

and an hour later:

> Note that even though I said log10 bytes added, we also size our 3D local map nodes based on a weighted metric which considers a proxy for line count (public symbol count I believe) and bytes. Don't be afraid to derive a nuanced metric for history scrubbing commit demarcation lines locally/worldwide.

## What is measured

A step counts for as much as one would see move on the map ([`stir.ts`](../../../../../../../packages/engine/src/live-docs/history/stir.ts)):

- how much each ball grew or shrank, by the same measure that draws it (what a file offers and its bytes, each by its logarithm), and all of it for a ball that came or went;
- a quarter for each line that came or went, against one and a quarter for a middling ball;
- a half for each file that went to another folder, and a twentieth for one that was only written in;
- nothing for what others wrote and was only carried along;
- all of that divided by the square root of how many files there were, so that a young codebase does not have all the landmarks and an old one still has some.

Added up over all files this is the height of the mark for that step. Added up over the files of one building, or of one folder, it is the height of the mark while one stands in there, so the bar of time tells of the place one is in.

The landmarks are the first step and then the largest, never two side by side, since what follows a great change is mostly the rest of it.

## How well it finds what a person would pick

For the boards of our examples the turning points of seventeen projects had been picked by hand, from their documents and their changes, before this measure existed: 128 in all. Each measure names as many as were picked. The first number is how many it finds to the step, the second how many to the step or the one beside it.

| Project | Steps | Picked by hand | This measure | log bytes added + log bytes removed | bytes added + removed | files touched |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| t3code (weeks) | 49 | 12 | 8, 12 | 6, 10 | 6, 11 | 5, 8 |
| libuv | 196 | 8 | 3, 5 | 0, 4 | 2, 5 | 1, 3 |
| json-net | 173 | 7 | 4, 6 | 1, 2 | 1, 2 | 1, 2 |
| bugnet | 48 | 7 | 3, 5 | 2, 4 | 2, 5 | 3, 5 |
| samtools | 212 | 8 | 3, 5 | 2, 3 | 2, 2 | 3, 3 |
| bedtools | 135 | 5 | 1, 2 | 1, 2 | 2, 2 | 1, 2 |
| commons-lang | 290 | 7 | 3, 4 | 2, 3 | 2, 4 | 0, 1 |
| dbatools | 139 | 6 | 2, 3 | 0, 1 | 0, 1 | 1, 3 |
| requests | 179 | 7 | 4, 5 | 1, 4 | 2, 3 | 3, 4 |
| ripgrep | 109 | 7 | 5, 6 | 4, 5 | 4, 5 | 4, 4 |
| online-boutique | 101 | 7 | 5, 7 | 3, 5 | 3, 4 | 2, 6 |
| brain-simulator (weeks) | 28 | 7 | 3, 4 | 4, 6 | 4, 6 | 4, 6 |
| grape | 186 | 7 | 3, 3 | 3, 3 | 2, 2 | 2, 2 |
| tsqlt | 87 | 7 | 4, 4 | 1, 1 | 2, 2 | 4, 4 |
| utplsql | 71 | 7 | 3, 4 | 4, 6 | 4, 5 | 2, 4 |
| nvda | 246 | 10 | 2, 4 | 3, 4 | 2, 4 | 2, 3 |
| prometheus | 170 | 9 | 2, 3 | 1, 2 | 1, 3 | 1, 2 |
| **all** | | **128** | **58, 82** | **38, 65** | **41, 66** | **39, 62** |

Names drawn at random would hit about 11 to the step.

- The owner's first form, the two logarithms of bytes, is as good as bytes alone. A logarithm of a sum over the whole codebase makes one large file as weighty as a hundred small ones, and it is the hundred that a person remembers.
- What others wrote does not count: `vendor/`, `Godeps/`, `node_modules/` and `third_party/`. Until that was left out all of Prometheus's landmarks but the first were months in which a library it uses came in a new edition. Now the month in which it begins to keep its numbers itself is the largest of all.
- The limit is what was decided and not moved. Three of Prometheus's nine turning points are its versions 1, 2 and 3, and the months of the first two are not among its ten largest.
- So where a board tells how a thing came to be, its author's story is told, and the measured one only where nobody told any.

## Again

```bash
npx tsx --tsconfig tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/landmarks/against-hand-picked.mts t3code libuv
```

It needs the histories that `node build.mjs` makes in `live-documentation-examples/work/`.
