# What disappeared with the test lists?

On [September 27](../../../../09/2026-09-27/2026-09-27.1.md#L434) the owner worried about losing the answer to “Which tests exercise this?” Claude replied that the lists repeated direct dependencies. The [generator test](https://github.com/jfjordanfarr/Live-Documentation/blob/4a4698cdf/.mdmd/layer-4/tests/integration/live-docs/generation.test.ts.mdmd.md#L26-L45) linked directly to two local files and named seven targets. The other five took two steps. One of those files, the evidence bridge, was itself removed.

[All printed pairs](paths.tsv) before [retirement](https://github.com/jfjordanfarr/Live-Documentation/commit/a2d8cd1a1), grouped by the fewest dependency links needed to reach the target from its test. A symbol mentioned three times counts once for that pair of files.

| Steps before | Listed pairs | Same distance after | An endpoint removed |
|---|---:|---:|---:|
| 1 | 98 | 96 | 2 |
| 2 | 146 | 136 | 10 |
| 3 | 20 | 19 | 1 |
| 4 | 1 | 1 | 0 |
| All | 265 | 252 | 13 |

Of the 335 pages with a Targets section, 60 linked to other pages there. Of those, 48 named at least one indirect target. All 252 pairs that kept both files retained a shortest route made entirely of unchanged links. The precomputed list disappeared. Someone looking only at direct links would miss 156 of those pairs. They include the four steps from `pin-state.test.ts` through `focal-overlay.ts`, the view’s `types.ts` and `layoutUtils.ts` to the client’s `types.ts`.

The [index accidentally committed at retirement](https://github.com/jfjordanfarr/Live-Documentation/blob/a2d8cd1a1/data/live-docs/targets.json) contains all 265 plus twelve pairs across three Rust tests. The [page for one of them](https://github.com/jfjordanfarr/Live-Documentation/blob/4a4698cdf/.mdmd/layer-4/packages/shared/src/live-docs/adapters/rust.test.ts.mdmd.md) names no targets. We used the pages to count what a reader could previously see.

The [present ring](../../../../../../../packages/explorer/src/client/graph-helpers.ts#L42-L95) asks whether the graph has a direct link from eligible test code to a file outside the tests. It excludes configuration files such as a test directory’s TypeScript configuration. A test can reach a reader indirectly, and an import used only as a type can disappear before execution. [The two Java examples](../../../../../2025/11/Summarized/2025-11-08.SUMMARIZED.md#when-does-an-indirect-test-count) show why either direction of inference can fail. These counts describe the old pages. They cannot tell us how many files the tests ran or what a new scan of that code would find.

## Repeat

[The comparison](count.py) reads the parent and the retirement commit directly from Git. It follows only internal file links from the generated Dependencies sections, discarding symbol fragments. The two flags indicate membership in the earlier printed lists and the later saved index. The last columns give the lengths of the shortest directed paths, or which file disappeared, checking the test first.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/test-targets
python3 "$study/count.py" | diff "$study/paths.tsv" -
```
