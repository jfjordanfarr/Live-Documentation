# How far does the evidence go?

The estate makes three different questions about the same two files possible. The gateway uses the hub address. The scan identifies that address on the hub's side. It does not identify `Gateway.Environment` as the setting that uses it. And `PaymentService.Consumer.Staging` is another row altogether. The last two questions still have a file route. Each now says which named end lacks support. The CLI gives that route under `filePath` and exits 1.

The [estate checks](../../../../../../../../scripts/live-documentation/inspect.reverse-path-wording.test.ts) also distinguish the import of `PaymentRequest` from a parameter of the same type on `Post`. Both reach the type. Only the parameter identifies `Post`. A CLI question about the whole controller file returns both references, a question about `Post` only the parameter.

## The original one-step questions

[Before](../../follow-a-connection/README.md) and [after on the same graph](paths.txt), using the same [script](../../follow-a-connection/paths.cjs). The script compares a row's displayed name with its stored anchor. It also asks about every possible starting name on a pair where no reference identifies a named start.

| Scan | Target names missed before | Missed after | Unsupported starts accepted before | Accepted after |
| --- | ---: | ---: | ---: | ---: |
| Repository | 488 of 9,639 | 0 | 40,613 of 40,613 | 0 |
| Estate | 12 of 70 | 0 | 126 of 126 | 0 |

The inbound questions also passed, with 889 and 28 distinct targets. The repository used to miss 49 of these names and accept 8,286 unsupported starting names. [The last rebuild](paths-rebuilt.txt) of this checkout had 9,689 outbound targets and 40,673 unsupported starting names. Again no missed target or unsupported starting claim. This measures consistency on the scans. The estate and TypeScript checks use the source files to establish what should connect.

## When a longer route is the answer

Try these [Rosetta source files](../../../../../../../../tests/integration/programs/typescript/rosetta/src) in the local Explorer. Each case opens at 1440 × 900 in [the replay](show.cjs).

1. [Ask about `run` and `Entry`](http://127.0.0.1:8999/samples/rosetta/typescript/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkR1UEBXAWwDsBxAqARgAYn4BLAFwFMK7DIATABZ4AI0xUAJnygCAHPAAWXNgHNFHAMKoAzhygBWeAHc2kjou17D8Cj1EAnCVwCiYLlSpcdO2bftOXgDKbBT4CGzonACesizwDqjGADJc7ghePn4gDlwcZA5UVvqQDAYsAL7wAGaoDuhcNE74ikQRVADWMqXM8OiKmA6qXIwAbKzEpBE6bKi09JAKk2ThbFSqjAB0o-BUqJJcIQBeI5AiIDrRFKKkQVgIpwzwqk5gMVBMm0xlfahhcx4OEEuPhBpgOLMqB9NgI+gMhlwAEoSYYfeAEfCJAAeoXBkOhcEQaw6QQ4uXWFgJ8BWknBri8Q1ipXg3AsXAc0KYsIueQ4DwAEqRJJzuVFuJIAELRAAKZAQSGZIEkqDqsvlUHO7Q6AHUzJTSpsjCA9gcAFoqiiI7xsPQSBpUkCmXLmv5Wma2qj2yCfACcu0wdgAgiUGNzcu5sAAxJx2XyQcbwHTKeUAERB+u57jYCGjuhKn1GRpeqBW2ua+HZcYuHTWIAqVRAqCgAG0QM2ADogfBrTuwTs6eoAekxGG8Ojqmw4Ol7nYcZConYAuiBF-AmRcyWR0PlciB4EcoCBqmhjHvjYeB+hh4kGj4J1Oz-xm6AoZALkOR7fxw5J75E4e5yhCpVxALEiFfd8rw4aIKx0X8zyrFwqDJWJ6yAA). The `records` parameter uses `Record`, which extends `Entry`. The [three rows](run.jpg) sit on one line. Opening [the middle step](inspect.jpg) brings up the declaration of `Record` and its `Extends Entry` link. The panel covers the third card at this width. A marker at the panel edge still names `types.ts`.
2. [Start at `summarize` instead](http://127.0.0.1:8999/samples/rosetta/typescript/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkR1UEBXAWwDsBxAqARgAYn4BLAFwFMK7DIATABZ4AI0xUAJnygCAHPAAWXNgHNFHAMKoAzhygBWeAHc2kjou17D8Cj1EAnCVwCiYLlSpcdO2bftOXgDKbBT4CGzonACesizwDqjGADJc7ghePn4gDlwcZA5UVvqQDAYsAL7wAGaoDuhcNE74ikQRVADWMqXM8OiKmA6qXIwAbKzEpBE6bKi09JAKk2ThbFSqjAB0o-BUqJJcIQBeI5AiIDrRFKKkQVgIpwzwqk5gMVBMm0xlfahhcx4OEEuPhBpgOLMqB9NgI+gMhlwAEoSYYfeAEfCJAAeoXBkOhcEQaw6QQ4uXWFgJ8BWknBri8Q1ipXg3AsXAc0KYsIueQ4DwAEqRJJzuVFuJIAELRAAKZAQSGZIEkqDqsvlUHO7Q6AHUzJTSpsjCA9gcAFoqiiI7xsPQSBpUkCmXLmv5Wma2qj2yCfACcu0wdgAgiUGNzcu5sAAxJx2XyQcbwHTKeUAERB+u57jYCGjuhKn1GRpeqBW2ua+HZcYuHTWIAqVRAqCgAG0QM2ADogfBrTuwTs6eoAekxGG8Ojqmw4Ol7-coFEGbBOnYAuiBl-AmRcyWR0PlciB4EcoCBqmhjAfjceB+hh4kGj4J1OL-xm6AoZALkOR-fxw5J75EyvOcFxOOt1xALEiHfT8bw4aIKx0f8LyrFwqDJWJ6yAA). It takes a `Report`. The [two-file answer](summarize.jpg) keeps the requested names in the fields and leaves them out of the steps. The actual references go to `ProcessorConfig` and `Status`.
3. [Ask about the files alone](http://127.0.0.1:8999/samples/rosetta/typescript/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkR1UEBXAWwDsBxAqARgAYn4BLAFwFMK7DIATABZ4AI0xUAJnygCAHPAAWXNgHNFHAMKoAzhygBWeAHc2kjou17D8Cj1EAnCVwCiYLlSpcdO2bftOXgDKbBT4CGzonACesizwDqjGADJc7ghePn4gDlwcZA5UVvqQDAYsAL7wAGaoDuhcNE74ikQRVADWMqXM8OiKmA6qXIwAbKzEpBE6bKi09JAKk2ThbFSqjAB0o-BUqJJcIQBeI5AiIDrRFKKkQVgIpwzwqk5gMVBMm0xlfahhcx4OEEuPhBpgOLMqB9NgI+gMhlwAEoSYYfeAEfCJAAeoXBkOhcEQaw6QQ4uXWFgJ8BWknBri8Q1ipXg3AsXAc0KYsIueQ4DwAEqRJJzuVFuJIAELRAAKZAQSGZIEkqDqsvlUHO7Q6AHUzJTSpsjCA9gcAFoqiiI7xsPQSBpUkCmXLmv5Wma2qj2yCfACcu0wdgAgiUGNzcu5sAAxJx2XyQcbwHTKeUAERB+u57jYCGjuhKn1GRpeqBW2ua+HZcYuHTWIAqVRAqCgAG0QM2ADogfBrTuwTs6eoAekxGG8Ojqmw4Ol7nYAVJ2ALogBfwJkXMlkdD5XIgeBHKAgapoYy740HgfoYeJBo+CdT0-8ZugKGQC5Dkc38cOSe+RMH2d1iuIBYkQL5vpeHDRBWOg-nWFRAA). The same [direct connection](whole.jpg) now answers the question. The [integration check](../../../../../../../../tests/integration/live-docs/inspect-cli.test.ts) also reverses the first question and tries it with a limit of one hop.

## Returning to the same file

[This two-file example](return.cjs) writes and scans TypeScript in an empty folder. `issue` returns a `Receipt`, which extends `Order`. The first and last of those rows are in `orders.ts`. The browser uses the resulting scan in the Rosetta page. Entering `orders.ts` as the destination offers just the other reachable row. The keyboard reaches [Order from issue](return-issue.jpg) and [issue from Order](return-Order.jpg).

The strip shows three steps. The map has two cards. A line joins `Order` and `Receipt`, and two short curves mark where the other reference returns in a cycle. Reading that part of the route requires the strip. The repeated card alone cannot tell you which visit you meant.

## Cost on a large fan-out

[The synthetic scan](cost.cjs) has 50,000 files in separate nested folders all referring to one row of a single hub, 250,005 displayed rows in all. It checks the ordered direct route, all 50,000 users at one hop, the folders offered and the two-file badge for each of the 100,002 reachable folders. A separate [test](../../../../../../../../packages/explorer/src/client/pathfind.test.ts) makes reading rows throw on a plain file path.

With [three runs](cost.jsonl) on Node v26.13.1, during other builds on the same machine, the medians in milliseconds were as follows. These are synthetic timings with neither rendering nor file I/O.

| Work | Median |
| --- | ---: |
| Build the first prototype's index of every row before walking | 218 ms |
| Direct named question after switching to indexing touched files | 1 ms |
| First request for every user of the hub row | 253 ms |
| Prepare suggested destinations by rebuilding the folder list | 280 ms |
| Prepare the same suggestions by reusing the existing sorted index | 157 ms |
| Read all 100,002 offered folder badges | 17 ms |

The change moves cost to the question that needs the index. Building every row up front kept about 40 MB. A direct question kept about 0.05 MB including the two answers. Asking for every user still touched every file and kept about 44 MB, measured by heap differences after collection. The second field asks for named reach and ranks folders only after someone types. Preparing the field still computes file reach for the empty-state message. The folder measurements isolate ranking after reach. [Earlier trial](first-run.jsonl) measured the same synthetic graph before the separate checks of the two folder implementations.

## Keeping the two filenames in 3D

Open the shared second step in 2D at 390 × 800 and press 3D. In the [original picture](../pictures/lost.jpg) the two spheres and line are visible, but the only name near the first sphere is the folder `Gateway`. The 96 px `Web.config` button centred over its sphere would start outside the map. To its upper right it would miss the required 10 px gap from `Hub` by 2.63 px. Reversing the order of equal priorities cost the picture its `Scan root` label. Pushing the diagonals farther out covered the `ServiceRouting.cs` sphere.

The first change let a name in the top two priorities slide inward above or below its sphere. In the [recorded layouts](edge-inputs.json) from the original 390 px visit and five resizes, this also cleared `ServiceRouting.cs` at 320 and 360 px. But on a [fresh 360 px visit](360.jpg), `Hub` landed above its sphere and there was still too little room for `Web.config`.

[Replay the measurements](edge-check.cjs) against two placement functions. For each width the script also translates the arrangement horizontally in one-pixel steps. It tries each position with the recorded sides, with none, then remembering the previous sides as it sweeps in each direction. Both file centres stay inside. These are 6,400 variations on six layouts of one route.

| Compared with the first slide | Placements gaining the pair | Placements still missing a filename | Placements losing another name |
| --- | ---: | ---: | ---: |
| Slide alone | 0 | 44 | 0 |
| Always move the sliding positions 5 px farther out | 44 | 0 | 90 |
| Try the farther positions only if needed | 44 | 0 | 0 |

The first slide had already recovered the pair in 258 placements. The last choice brings the gain to 302 over the original. The 5 px comes from half the 10 px gap between names. A name can stand that much farther from its own sphere while keeping the full gap to other names and controls. It keeps that distance as the camera moves. Dropping it as soon as the name fit centred made the name jump 5 px during the pan.

In [the browser](edge.cjs), a 40 px right-button drag took the sphere from the edge toward the middle and back. At [360 px](edge360.jpg) the name stayed at y = 97.47 px [through the turn](inward360.jpg) and back in [84 samples](edge360.jsonl). At [390 px](edge.jpg) it stayed at y = 89.64 px [through the same turn](inward.jpg) in [another 84](edge.jsonl). All five names remained. The folder names still cover short stretches of the line. Its ends are clear.

Fresh visits at 320, 360, 390, 400, 440 and 800 px showed both filenames. The [design audit](../../../../../../../../tests/e2e/design-audit.ts) found no overlaps or clipped text among the names shown on any of those six visits or [this repository](http://127.0.0.1:8999/?view=local&mode=3d&node=packages/explorer/src/client/views/forceGraphLabels.ts) at 1280 × 800. That check cannot detect a missing name or a line behind a label.

## Repeat

From the repository root with built packages and Explorer bundles, run the following. The number of repository targets changes as the code changes.

```bash
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes
node "$p/follow-a-connection/paths.cjs"
for n in 5000 50000 50000 50000
do
  TSX_TSCONFIG_PATH=./tsconfig.base.json node --expose-gc --import tsx "$p/follow-reference/routes/cost.cjs" "$n"
done
```

To repeat the browser checks, serve `dist/explorer` on port 8999. These commands replace the screenshots here. Use an empty temporary folder outside the checkout for the two-file scan.

```bash
q="$p/follow-reference/routes"
export TSX_TSCONFIG_PATH=./tsconfig.base.json
scratch=$(mktemp -d)
node --import tsx "$q/return.cjs" scan "$scratch"
npm run -s live-documentation:inspect -- --workspace "$scratch" --from orders.ts#issue --to orders.ts#Order --json
node scripts/browser-lane.mjs --label routes-return --max-seconds 100 -- node --import tsx "$q/return.cjs" look "$scratch" http://127.0.0.1:8999
node scripts/browser-lane.mjs --label routes-look --max-seconds 180 -- node --import tsx "$q/show.cjs" http://127.0.0.1:8999
git show 79aa42c91:packages/explorer/src/client/views/forceGraphLabels.ts > "$scratch/old.ts"
git show 04fc75973:packages/explorer/src/client/views/forceGraphLabels.ts > "$scratch/slide.ts"
sed '/candidates\[0\].x = candidates\[1\].x = x/a\        candidates[0].y += 5; candidates[1].y -= 5;' "$scratch/slide.ts" > "$scratch/far.ts"
node --import tsx "$q/edge-check.cjs" "$scratch/old.ts" "$scratch/slide.ts"
node --import tsx "$q/edge-check.cjs" "$scratch/slide.ts" "$scratch/far.ts"
node --import tsx "$q/edge-check.cjs" "$scratch/slide.ts"
node --import tsx "$q/edge-check.cjs" "$scratch/old.ts"
node scripts/browser-lane.mjs --label routes-pan --max-seconds 140 -- node --import tsx "$q/edge.cjs" http://127.0.0.1:8999 "$scratch"
```
