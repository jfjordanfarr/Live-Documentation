# 2D Local Map Slow-Mo Motion Sheet — After Fix Wave 1 (`arrival` and `open-directory`)

_Historical probe record from `day/2026-12-10` (2026-12-10, at merge commit `297cc15f5`). Generated via `node scripts/browser-lane.mjs --label root-motion-after -- npm run motion:sheet -- --only arrival,open-directory --clock both --out AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-10/Probes/motion-2d-breakpoints-after` (exit 0, 40.6 s). Compare against the baseline in [`../motion-2d-breakpoints/README.md`](../motion-2d-breakpoints/README.md)._

## Before vs. After ([`numbers.json`](numbers.json))

| Scenario & Clock | Baseline (`f7f294142`) | After Fix Wave 1 (`297cc15f5`) | Visual & measured outcome |
| --- | --- | --- | --- |
| `open-directory` (`stepped`) | Detached horizontal cyan/green wires cutting straight across gliding cards in frames 2–8 (`32–224 ms`) | Wires remain anchored to moving pins and enter lanes cleanly with zero frame-16 pop | Detached spaghetti wire explosion eliminated. |
| `open-directory` (`real`) | `firstPictureMs: 2,178.1 ms`, `moveFrames: 3`, `moveLongestGapMs: 513.3 ms`, `pictures: 6` (load `0.72 → 1.08`) | `firstPictureMs: 1,888.8 ms` (-289 ms), `moveFrames: 5`, `moveLongestGapMs: 138.1 ms` (-73%), `pictures: 14` (load `1.29 → 1.49`), `errors: 0` | Substantially smoother real-clock motion pacing even under higher host load. |
| `arrival` (`stepped`) | Stuck mid-ease Wire Answers tooltip in frames 6–11 when moving wires sweep beneath the stationary pointer | Zero Wire Answers tooltips across all 16 frames | Mid-ease stuck hover tooltip eliminated. |
| `arrival` (`real`) | Cold load white → grey → dark flash (~0.95 s) and Reading → Connections snap-pop after ~0.25 s stillness | Unchanged (out of scope for Fix Wave 1; `firstPictureMs: 111 ms`, `pictures: 33`, `errors: 0`) | Logged honestly as remaining structural arrival work. |

## Contact Sheets

- [`arrival.real.png`](arrival.real.png) — real wall-clock 16-frame arrival capture.
- [`arrival.stepped.png`](arrival.stepped.png) — stepped-clock 16-frame arrival capture.
- [`open-directory.real.png`](open-directory.real.png) — real wall-clock 16-frame open-directory capture.
- [`open-directory.stepped.png`](open-directory.stepped.png) — stepped-clock 16-frame open-directory capture.
- [`numbers.json`](numbers.json) — exact per-frame timestamps, layout durations, and frame gap arrays.
