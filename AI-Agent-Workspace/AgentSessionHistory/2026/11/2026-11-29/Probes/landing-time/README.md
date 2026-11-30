# How long the Explorer takes to land on one file, and why a browser case waits for it alone

_A record of 2026-11-30, written for the dev day of 2026-11-29: historical, not a current document. It measures the Explorer as built from commit `62ccafed3` on the development machine; a later build or a larger repository will give other numbers. It is the evidence under one decision about the browser suite, and it proposes the product's mend without making it._

The browser case "a bundle whose docs declare one entry point lands on it" (`tests/e2e/explorer-navigation.spec.ts`) went red in the night's second whole run: its wait of five seconds for the landed picture ran out. This folder holds what root measured before tagging the case `@alone`, so that it runs in the suite's second pass at one worker with its wait as written. The night's account is in [the record](../../2026-11-29.1.record.md#work-notes-the-second-whole-run-red-on-a-landing-and-that-case-run-alone); the earlier meeting with the same case is [the triage of 2026-11-20](../../../2026-11-19/Probes/playwright-upgrade/README.md#triage-of-explorer-navigationspects126).

## What was measured

[landing-time.mts](landing-time.mts) loads the Explorer six times on a private port with the suite's own launch and seed, alternately as that case does (every entry point emptied but one, so the page lands on `packages/engine/src/live-docs/graph.ts`) and as the case after it does (the board dropped, so the page lands on the root). It times the test's rewrite of the bundle, the wait from the navigation's return to the picture being placed, and the page's long tasks. Its output, and that of the two cases run six times each at two workers and at one, is in [printed.txt](printed.txt), taken at 07:56 to 07:59 UTC; the first measurement of the night, at 06:44 to 06:52 UTC and kept only in the record, agrees with it.

| | Lands on one file | Lands on the root |
| --- | ---: | ---: |
| Cards drawn | 59 | 10 |
| Wait for the placed picture, six loads over the two measurements | 3.4 to 4.1 s | 1.1 to 1.3 s |
| Longest task in the page | 2.37 to 2.48 s | 0.35 to 0.36 s |
| The test's own rewrite of the bundle, fetched to answered | 0.48 to 0.61 s | 0.46 to 0.59 s |
| The whole case, alone, twelve runs | 5.0 to 5.3 s, all passed | 1.9 to 2.0 s, all passed |
| The whole case beside a copy of itself, two workers, twelve runs | 6.9 to 8.3 s, **all failed** | 2.8 to 3.2 s, all passed |

The gate logs of 2026-10-31 have the whole one-file case at 1.9 s, and the triage of 2026-11-20 at 4.0 to 4.2 s alone.

## What it shows

1. **The page's own drawing fills most of the wait.** Landing on one file among its neighbours takes about three seconds longer than landing on the root, and one unbroken task of about 2.4 s is most of that. The test's rewrite of the bundle costs the same half second in both cases, so it is not the difference.
2. **A second worker takes the rest.** Alone the wait has a little over a second to spare; beside another page drawing the same picture it runs out every time. That is the suite's own rule for the second pass: "A case earns the tag by failing at two workers and passing alone, and for no other reason."
3. **The landing has grown slower over a month,** as the map and the repository grew. The same cost was measured on Open, Pin and Close earlier in the day ([direction](../../../../../../Memory/direction.md#the-2d-maps-cost)).

## What it does not show

Which functions fill the 2.4 s: the task was timed, not profiled. The press profiled earlier in the day spent most of its time laying out and measuring cards, and the landing is likely the same work, but that is a reading until a profile says so.

## To run it again

After `npm run build`, `npm run live-docs:visualize` and `npm run e2e:bundles`, from the repository's root:

```bash
node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/Probes/landing-time/landing-time.mts
```

The two cases at two workers and at one are run with Playwright directly and no pass named, so that the tag does not filter the case out; the commands are in `printed.txt` above each run.
