# Does the same draw always give the same pixel?

The [first intermittent failure](../README.md#could-the-reference-drawing-disagree-with-itself) came from a comparison of overlapping, translucent spheres. The [test](../../../../../../../../tests/e2e/force-graph-contained.spec.ts) renders the fallback used when per-sample shading is unavailable and compares it with an independent reference. Each drawing must match the other exactly. Repeating the reference alone could change a pixel.

## Separate drawing from reading

The [small reproduction](raw.cjs) draws one or four spheres with a constant colour, one shader pair and a single instanced draw per frame. The positions, buffers and colours stay fixed. The page loads neither Live Documentation nor a rendering library. Each draw is compared with the first. Every tenth draw and every differing draw are read again before drawing anything else.

With four samples per pixel and blending on the D3D12 path, [two of 800 draws](raw.tsv) differed from the first. All 82 immediate rereads agreed. With blending off, one sphere, or multisampling off, every draw agreed within its own series. SwiftShader agreed throughout all six series.

The variation had a [repeatable sequence](sequence.tsv). Two new Chromium launches each drew the four translucent spheres 1,100 times. The two output rows matched byte for byte. The indices below start at zero and give the first differing pixel for each changed draw.

| Draw | Framebuffer position | First draw RGB | Observed RGB |
| ---: | --- | --- | --- |
| 344 | 707, 321 | 0, 148, 247 | 0, 148, 248 |
| 525 | 349, 276 | 0, 144, 241 | 1, 144, 241 |

This puts variation within reach of a small WebGL program. It does not establish which layer below it caused the variation or predict the exact draw at which Explorer will encounter it.

## Can the comparison still detect an error?

The [comparison](reference.spec.ts) used the estate sample on both renderers. It kept separate geometries and materials for the reference and submitted drawing. In two new pages per renderer it changed only the submitted material's opacity from 1 to 0.99. The [results](reference.ndjson) include the two shader source hashes and the measurements for every pose. Each row inside `results` gives the name, total pixels, covered pixels, overlap interior, largest channel difference and sum of per-pixel maxima.

Both renderers ran the same two programs with 169 vertices and four samples per pixel. The original drawing matched in all 16 poses on this visit. The planted error changed all ten visible poses on each renderer. Each found a maximum difference of two in the overlap pose. The six poses with no visible surface remained identical. A separate run of all four cases produced a byte-identical report.

Only the strict native comparison now requests software WebGL and verifies SwiftShader on the actual canvas. This trades exact comparison on one hardware path for a stable measurement on the same rendering code. The [other three tests](workers.tsv) retain the configured browser, including the native clipping and return trip. Thresholds and test inputs stay the same. The raw reproduction remains available to check the hardware path.

### Separate failure when all tests use software

Forcing the entire group into software exposed a [different failure](per-sample.tsv) in the per-sample shader on the eye-plane crossing. Its mean edge difference was 7,803 / 2,525 = 3.0903 against a limit below 3. The original test on its own and the revised group returned byte-identical comparison data. The standard D3D12 run gave 7,084 / 2,525 = 2.8055. This difference remains unresolved.

## Repeat

From the repository root after `npm run e2e:bundles`, use an empty output directory. The raw rows record each browser's actual renderer. The machine used here exposes a graphics card through WSL2.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/routes/overlap
out=$(mktemp -d)
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label hardware --max-seconds 260 -- node --import tsx "$study/raw.cjs" 800
LIVE_DOCUMENTATION_BROWSER_RENDERER=software node scripts/browser-lane.mjs --label software --max-seconds 260 -- node --import tsx "$study/raw.cjs" 800
node scripts/browser-lane.mjs --label sequence --max-seconds 180 -- node --import tsx "$study/raw.cjs" 1100 overlap
REPORT="$out/reference.ndjson" node scripts/browser-lane.mjs --label reference --max-seconds 145 -- node_modules/.bin/playwright test --config "$study/playwright.config.ts" --output "$out/results" --reporter=list --workers=1
```
