# Reading a connection in a whole neighbourhood

Six places in the payments estate, six in this repository. These pins and their neighbours match the ones used in the [earlier arrangement trial](../follow-reference/layout/README.md). The work in this folder starts with the 2D Flow view, at 1440 × 900, a single file pinned, and a fresh browser per visit. All pictures open from disk.

## What Fit can and cannot do

In [forceGraphLayout.ts after arrival](11-rest.jpg) the map is already too big to read. [Returning to reading size](11-reset.jpg) gives me ten of the 45 displayed public rows on the pin. The subject card alone exceeds the available height. The trick of sliding the camera sideways to see both ends works for some smaller maps. [Web.config at reading size](0-reset.jpg) is close enough to try.

| After settling | Complete cards in frame | Readable filenames | Readable public rows | Of those on the pinned file | Readable direct connections |
|---|---:|---:|---:|---:|---:|
| Arrival | 124 | 25 | 9 | 3 | 12 |
| Fit | 172 | 25 | 9 | 3 | 12 |
| Return to reading size | 8 | 12 | 70 | 68 | 0 |
| Fit with descriptions off | 172 | 25 | 9 | 3 | 11 |
| In the pictures | 172 | 172 | 303 | 138 | 579 |

[Readings per picture](results.json) from the [existing browser measures](../../../../../../../tests/e2e/still-picture.ts) use the 9 px floor. That is a test threshold, not a promise that a person can read the text. The totals count appearances. A connection counts a distinct combination of files and rows touching the subject. Several references can share it and some drawn lines can carry several combinations. All nine readable public rows at Fit come from a single picture, `PaymentHub.cs`.

Give **each connection its own best possible pan and zoom**. Take the actual bounding rectangles of the words in the browser, including each filename and the row at each end. For a missing row take the displayed Internals label if present, otherwise the filename. Scale the smallest text to the stated minimum. Ask whether the combined bounds could fit in 1179 × 900, ignoring all obstacles, the rest of the card, the need to see the wire, and even the toolbar. This is an optimistic limit at this layout, not a camera trial.

| Text needed together | Estate, of 53 | Repository, of 526 | Both, of 579 |
|---|---:|---:|---:|
| Both names and rows, 9 px | 46 | 157 | 203 |
| Both names and rows, 11 px | 44 | 66 | 110 |
| Both names and rows, 13 px | 37 | 40 | 77 |

Just 15 of 173 in `forceGraphLayout.ts` fit even at 9 px. Taking the full 1440 × 900 desktop for the map raises the total from 203 to 219. Leaving out the filenames raises it to 387. [Text bounds](texts.json) also include a hypothetical crop to 390 × 844 using the same desktop layout. The actual phone pictures below use separate visits.

## A keyboard walk

Start on the pin after Fit. In the first pair of pictures press Left once and Down twice. In the second pair press Right once and Down five times. The arrow changing wire also panned the map 120 pixels. In the browser test one Left and one Down took a fitted transform from (11.93, 54.91) to (131.93, −65.09) at the same scale. The controller now leaves a handled key alone. The canvas still pans when it has focus.

| Subject | Before | Same keys after the fix alone |
|---|---|---|
| PaymentsController.cs | [Both cards lost](key2-2.jpg) | [Both ends held](fixedkey2-2.jpg) |
| forceGraphLayout.ts | [Six presses](key11-5.jpg) | [Six presses in place](fixedkey11-5.jpg) |

## What a line tells you

The [Post parameter](poststart.jpg) and the [file import](importstart.jpg) concern the same two files. Only the parameter comes from `Post`. [Mirror](mirrorstart.jpg) changes the reading order and the verb. For an [unnamed offering](filestart.jpg) the diagram shows the file, never Internals on the offering side. See [the default import](../../../../../../../packages/generator/src/generatorCore.ts#L59).

[Three references between one pair of rows](multistart.jpg) come from [two parameters and a return type](../../../../../../../packages/engine/src/live-docs/dependencies.ts#L248). Starting at that wire, Enter opens the choices, three Tabs reach `extras`, Enter [follows it](multifollow.jpg), and one Back [returns to the original pin](multiback.jpg). At [390 px](mobilestart.jpg) and [320 px](tinystart.jpg), a tap on the wire shows the complete address and a second tap follows it. The examples select known wires. These are scripted costs, not tests of whether a stranger could find those wires.

[Before](texts.json), 112 of the 564 ordinary bands touching a subject had the same spoken name as another band in that scene. Adding the using row distinguished all except two `index.ts` files. Using the same shortest distinguishing folder rule as the path strip [left no duplicate names in those 564 bands](texts-after.json). A band can still carry several choices, and locating it among many fine, overlapping lines remains difficult.

## Replay

Use a build with the same graph for a matched comparison. On a different scan the replay deliberately stops if the file membership has changed. The starting point was `8f71b3acb` and the camera fix alone was `cde5d6bc0`. For this trial I kept the original data files and rebuilt only the Explorer assets in a private copy. To repeat on those revisions, build the input with `npm run e2e:bundles` outside the browser lane in an isolated checkout, then point the scripts here at its `dist/explorer`. The first script accepts `--walk` for just the two keyboard walks. The second requires Wire Answers from `9b8e186a0` or later.

```bash
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/local-context
out=AI-Agent-Workspace/tmp/local-context
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label local-context --max-seconds 295 -- node --import tsx "$d/replay.cjs" dist/explorer "$out"
node scripts/browser-lane.mjs --label choices --max-seconds 180 -- node --import tsx "$d/examples.cjs" dist/explorer "$out"
```

