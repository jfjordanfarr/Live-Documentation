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
```
