# Where the browser time goes

[December 13](../../2026-12-13.1.record.md#turn-3) · [Previous full run](../../../2026-12-12/2026-12-12.1.record.md#turn-50) at `96490bcbc`.

## What a test can miss after a click

The Explorer tries several arrangements of the cards, keeping the best one. A pin changes the problem, so the search has to start over. [Yesterday’s test](https://github.com/jfjordanfarr/Live-Documentation/blob/96490bcbc/tests/e2e/local-map-search.spec.ts#L65) let the first four attempts finish, clicked a pin and checked that the count was below four on its next read. It got four. Both a missing reset and a finished second search could produce that reading.

[The probe](watch.cjs) observes the page during the click. The reader on the other side of the Playwright connection also samples it, first [immediately](instant.tsv) and then [after waiting 300 ms](later.tsv). The rows give repetition, elapsed milliseconds since the click, source, search status, attempts and next seed. The settings and five pins match the test. The independently opened copy uses the 38-file read-only Payments scan. The observer watches the reported state and does not advance the search.

| Reader | Starts seen at the reset by the page | Starts counted when the reader asked | Starts at rest |
|---|---|---|---|
| Immediate | 0, 0, 0 | 1, 1, 1 | 4, 4, 4 |
| 300 ms later | 0, 0, 0 | 4, 4, 4 | 4, 4, 4 |

This demonstrates the ambiguity in the earlier test. Yesterday’s report did not record those intermediate states, so it cannot tell us which event it witnessed. [The revised test](../../../../../../../tests/e2e/local-map-search.spec.ts) checks the reset in the page, including a return to seed one, and still requires the final count and seed. No wait was added to production.

## Parallel and elapsed time

The [measurement](measure.py) reads Playwright’s three local HTML reports. The [previous table](previous.tsv) totals test durations per file and pass. Six one-minute tests run together can occupy six minutes of worker time in one minute of elapsed time. [Simultaneous cases](previous.txt) counts milliseconds at each number of cases in progress. These figures include the work inside each test, even teardown, and exclude the test runner launch. Test time is not CPU time.

In the previous run the first pass kept all six workers busy for 584 of 643 seconds. The timed-out layout case overlapped 33 others over its lifetime. Two other layout measurements alone overlapped it for 44.7 and 39.5 seconds. A solo retry on the same bundle took 24.4 seconds. In the WebGL pass all four workers had cases for 853 of 943 seconds. One worker ran on its own for 63 seconds in total. The final single-worker pass took 244 seconds, including 73.1 in the [large all-cards comparison](../../../../../../../tests/e2e/local-map-branches.spec.ts#L331). The [three recently isolated layouts](../../../2026-12-12/2026-12-12.1.record.md#turn-29) deserve separate accounting. Moving a slow case out of contention can fix a deadline and still make the whole run longer.

## December 13 on the same machine

The [second table](current.tsv) and [simultaneous cases](current.txt) cover the unchanged three passes with the new product, four comparison cases and the corrected search observation. The [public repository scan](readers.md) was still running until 04:22 UTC, partway through WebGL. This comparison cannot isolate the cost of a code change.

| Elapsed in seconds, before retries | December 12 | December 13 |
|---|---:|---:|
| DOM, 6 workers | 644.2 | 639.7 |
| WebGL and history, 4 | 944.5 | 927.1 |
| Alone, 1 | 245.1 | 234.3 |
| Three passes | 1,833.8 | 1,801.1 |

From starting the local checks to releasing the browser lane took 37m00s, including 379 seconds before bundles, 37 seconds building them and 1,804 in the lane. Of 979 browser cases, 971 passed, seven were inapplicable and one timed out. All four comparison cases and the search counter passed. The three isolated layouts took 33.1, 26.9 and 36.3 seconds, together 96.2 seconds of the 234.3. Redistributing all 96 seconds at no cost would still leave over five minutes to find to get under half an hour.

### Two widths of the same cards

The [step timings](widths.tsv) come from the DOM report before the retry. The five-file repository baseline took 25.7 seconds from navigation through the page evaluation. The width prediction test took the same picture again in 23.1 seconds. The narrower page started 36.2 seconds after the first navigation and the final measurement was still running at the 60-second limit. The case overlapped 33 others, including 40.8 and 37.6 seconds with two other layout cases. The unchanged test passed alone in 23.4 seconds on the same bundles. Both failures under load were before today's change to this test.

[The revised tests](https://github.com/jfjordanfarr/Live-Documentation/blob/7fd5d4e01/tests/e2e/layout-lab.spec.ts) take the original browser measurements once, saving a separate copy before the lab uses them. The second test still checks the prediction against a fresh page at the narrower width. Run it alone and it measures both widths. The one-minute limit holds either way.

In the [six-worker repeat](paired.tsv) with the directory cases, the two tests made one visit each. All 29 cases passed in 91.5 seconds, including the narrower page in 37.8. Alone it passed in 26.9 seconds. The first attempt stopped with exit 143 after 27 passes.

## The second full run on December 13

The [timings per file](last.tsv) cover 986 passes. Seven more cases were skipped. The [width tests](last-widths.tsv) show one navigation apiece. The narrower page passed in 29.2 seconds under six workers with the same 60-second limit. The comparison no longer repeats that measurement. The two runs differed in other work and load too.

| Successful steps | Seconds |
|---|---:|
| Non-browser repeat | 302.5 |
| Build both browser bundles | 28.3 |
| DOM | 560.6 |
| WebGL and history | 833.5 |
| Alone | 230.5 |
| Lane overhead including startup | 2.7 |
| Total | 1,958.1 |

These steps sum to 32m38s. The real interval was 18:50:11 to 19:30:33 UTC, 40m22s including a failed run and investigation. The bundles built between non-browser runs. Only tests and records changed after bundling.

The [last file in WebGL](last.txt) finished 59.8 seconds after every other file in that pass. Its [twelve picture tests](../../../../../../../tests/e2e/still-picture.spec.ts#L329) write a common report, so they run in order and took 126 seconds together. Try starting that file sooner and check that every row still appears exactly once. Even overlapping a full extra minute leaves another 98 seconds to find for a half-hour run.

## Can writing a research note change a history file?

The [damage test](../../../../../../../tests/integration/live-docs/history.test.ts) lost its byte comparison in the next full run, at [line 422](https://github.com/jfjordanfarr/Live-Documentation/blob/352a1b528/tests/integration/live-docs/history.test.ts#L417-L422). It had just received the correct reason for rejecting the damaged record. The root committed research while the suite was running. The failing assertion did not save the two byte streams.

The [repeat](revision.cjs) holds the inspected project and the generating code fixed. It supplies the generator with two successive revision IDs, differing only in the addition of the [C# research](../csharp-members/README.md). The command ran on the integration suite's scripted repository. Each damaged run substituted an unknown text hash and checked that the reader rejected the record. The probe also read back the generator revision through the history reader.

[Six results](revision.tsv). Every rebuild with one revision yielded the same bytes. Switching revisions changed 3,151 bytes to 3,149. Switching back recovered the original digest. The revision identifies the build in the file, even when it changes nothing in the analysis. This reproduces a cause of precisely that failure. It cannot recover the original intermediate files.

[The integration test](https://github.com/jfjordanfarr/Live-Documentation/commit/ffd50982c) now keeps the generator revision read from the first real CLI run for later in-process rebuilds. Other inputs remain live. All four byte comparisons remain. All 24 focused cases passed while the checkout advanced. The non-browser repeat passed all 392 files.

To repeat, run `TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json" node --import tsx "$study/revision.cjs"` with the study directory below. Compare within a run. The relevant inputs include this checkout’s generator and the version of its tools.

### When the test calls the CLI more than once

A [different test](https://github.com/jfjordanfarr/Live-Documentation/blob/7c91f57a8/tests/integration/live-docs/history-checked.test.ts#L225-L243) compared a continued history with one derived after removing its record. At 00:25 UTC on December 14 the checkout advanced from `db19090a0` to `d781652e1` while the test was running. The only difference reported was the generator commit. Code identity `9f823153b2cdcd32` and the key `8dab7f377a06d416` stayed the same.

Each call starts its own Node process. The integration suite’s in-process mock cannot control what a new invocation records. Git’s `GIT_CEILING_DIRECTORIES` at the resolved path of `packages` lets these calls see the generator as an installed package. The generator then records its version and Unicode version, with null checkout fields. The sample under test still has its own history. At `71cb08753` the sequence identity changed from `592b1e5a710255ee` to `76a92ecc93cb3e9e` under this setting. Other tests still see the generator checkout.

## Final run across midnight

The last complete check of the December 13 work ran on December 14 from 00:29:37 to 01:04:21 UTC, **34m44s**. The checkout began at `888129924`. Only records and research changed during the run. The non-browser tests and audits took 378.7 seconds, with 5,757 passes and 42 expected failures. Bundles took 33 seconds. DOM took 597.7 seconds, WebGL and history 842.6 and the final pass 229.0. [All three reports](final.tsv) account for 524, 451 and 14 passes. Seven DOM cases were skipped.

The [two widths](final-widths.tsv) again needed one navigation apiece. The narrow check passed in 33.3 seconds. [Picture tests](final.txt) still ran for another 60.5 seconds after the other WebGL files finished. The strict public-project scans overlapped part of this run. Two earlier attempts at WebGL on a previous build ended with exit 143. The terminal stayed attached during this run. The exit status alone does not establish why those attempts stopped.

## Repeat

Run from the repository root with the [offline copy](../../Probes/quiet/README.md#reproduce). Collect the report immediately after a full three-pass run, before a retry overwrites one of the reports.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/gate-time
out=$(mktemp -d AI-Agent-Workspace/tmp/timing-XXXXXX)
python3 "$study/measure.py" "$out"
export TSX_TSCONFIG_PATH=./tsconfig.base.json
for when in instant later; do
  node scripts/browser-lane.mjs --label watch --max-seconds 110 -- \
    node --import tsx "$study/watch.cjs" dist/Quiet/Lookup/Payments.html "$when" > "$out/$when.tsv"
done
LIVE_DOCUMENTATION_E2E_PASS=dom node scripts/browser-lane.mjs --label compare-widths --max-seconds 290 -- \
  node node_modules/@playwright/test/cli.js test --config tests/e2e/playwright.config.ts \
  tests/e2e/layout-lab.spec.ts tests/e2e/local-map-directories.spec.ts --workers 6
python3 "$study/measure.py" "$out/paired"
```
