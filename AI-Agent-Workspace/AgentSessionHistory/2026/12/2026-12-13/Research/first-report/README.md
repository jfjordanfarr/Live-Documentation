# Did the first generated pages preserve their dependencies?

[November 8, 2025](../../../../../2025/11/Summarized/2025-11-08.SUMMARIZED.md) records a [parity report](../../../../../2025/11/2025-11-08/2025-11-08.md#L2975) and [a later perfect score](../../../../../2025/11/2025-11-08/2025-11-08.md#L3666). Then the owner [reviewed the actual pages](../../../../../2025/11/2025-11-08/2025-11-08.md#L4963) and the format changed again. The earlier intermediate files are unavailable. We can test the version [committed November 9](https://github.com/jfjordanfarr/Live-Documentation/commit/86a74a76b).

The [test for fallback inference](https://github.com/jfjordanfarr/Live-Documentation/blob/86a74a76b/packages/shared/src/inference/fallbackInference.test.ts#L1-L8) imports Vitest and four names from one local file. Its [documentation](https://github.com/jfjordanfarr/Live-Documentation/blob/86a74a76b/.live-documentation/source/packages/shared/src/inference/fallbackInference.test.ts.mdmd.md#L26-L31) has five bullets. Four link to headings on the same page. One names the package in backticks. The [checker](https://github.com/jfjordanfarr/Live-Documentation/blob/86a74a76b/scripts/live-docs/report-precision.ts#L253-L282) compared the first word of each bullet literally with a file path or package name. It reported five extra dependencies and two missing ones.

| Same 254 pages, grouped by source | Matched | Only on page | Only in analysis |
|---|---:|---:|---:|
| Symbols in both runs | 772 | 0 | 0 |
| Dependencies with original checker | 0 | 1,280 | 934 |
| Dependencies after [reading links and inline names](reader.patch) | 934 | 0 | 0 |

The second run strips the symbol fragment and maps the destination back to a source path. The original comparison already counts each target once per file. Neither run can tell whether the symbol fragments resolve, or whether the analyzer missed an import. The [answer key](https://github.com/jfjordanfarr/Live-Documentation/blob/86a74a76b/scripts/live-docs/report-precision.ts#L114-L128) uses the generator’s own collectors. Six further pages name absent JavaScript files and were skipped in both runs.

## Repeat

Use the current checkout’s installed tools from its root. The December 13 replay used Linux, Node 26.13.1, tsx 4.23.15, TypeScript 5.9.3 and glob 14.0.6. Only the report and its imports run. The example under test is read as text. The original exits 1 on the dependency threshold. The comparison exits 0. Both reports stay in the scratch directory.

```bash
study="$PWD/AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/first-report"
out=$(mktemp -d AI-Agent-Workspace/tmp/first-report-XXXXXX)
git archive 86a74a76b .live-documentation/source packages scripts tests | tar xf - -C "$out"
(
  set -eu
  cd "$out"
  echo '{"compilerOptions":{"paths":{"@copilot-improvement/shared/*":["./packages/shared/src/*"]}}}' > paths.json
  export TSX_TSCONFIG_PATH="$PWD/paths.json"
  script=scripts/live-docs/report-precision.ts
  report=reports/benchmarks/live-docs/precision.json
  status=0
  node --import tsx "$script" || status=$?
  test "$status" = 1
  cp "$report" original.json
  sed 's/\r$//' "$script" > original.ts
  patch -o scripts/live-docs/compare.ts original.ts < "$study/reader.patch"
  node --import tsx scripts/live-docs/compare.ts
  node -e 'for (const path of process.argv.slice(1)) {
    const r=require("./"+path)
    console.log(r.files.length,r.skipped.length,r.summary)
    console.log(r.files.find(f=>f.sourcePath.endsWith("/fallbackInference.test.ts")))
  }' original.json "$report"
)
```
