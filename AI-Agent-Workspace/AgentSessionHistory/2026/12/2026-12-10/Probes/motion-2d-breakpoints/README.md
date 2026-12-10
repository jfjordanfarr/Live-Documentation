# 2D Local Map Slow-Mo Motion Sheet (`arrival` and `open-directory`)

_Historical probe record from `day/2026-12-10` (2026-12-10, at commit `f7f294142`). Generated via `node scripts/browser-lane.mjs --label motion-2d-check -- npm run motion:sheet -- --scenario arrival,open-directory --clock both --out AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-10/Probes/motion-2d-breakpoints` (exit 0, 45.3 s)._

## Measured Numbers ([`numbers.json`](numbers.json))

| Scenario & Clock | Frames captured | Key measured defects |
| --- | ---: | --- |
| `open-directory` (`real`) | 16 (3 movement frames) | `1,475 ms` act task (`1,199 ms` layout), **`2,178 ms` total freeze** before first new picture; the `450 ms` animation renders in **only 3 frames** with gaps up to **`513 ms`** (`frameGapsMs`). |
| `open-directory` (`stepped`) | 16 (32 ms steps) | Frames 2–8 (`32–224 ms`) expose a **detached spaghetti wire explosion**: wires snap immediately to their final destination coordinates while cards are still gliding from their old positions, cutting straight across card faces. |
| `arrival` (`real`) | 16 | Cold load flashes white → grey → empty dark shell (`~0.95 s`); camera zooms out while stuck in Reading look (shrinking card prose into tiny smudges for ~500 ms), pauses for `0.25 s` (`+3,500` to `+3,700 ms`), then **snap-pops** abruptly to Connections look (`+3,750 ms`). |
| `arrival` (`stepped`) | 16 | Same Reading → Connections abrupt snap-pop, plus a **stuck Wire Answers tooltip mid-ease** (frames 6–11) triggered when moving wires sweep underneath the stationary pointer. |

## Contact Sheets

- [`arrival.real.png`](arrival.real.png) — real wall-clock 16-frame arrival capture.
- [`arrival.stepped.png`](arrival.stepped.png) — stepped-clock 16-frame arrival capture.
- [`open-directory.real.png`](open-directory.real.png) — real wall-clock 16-frame open-directory capture.
- [`open-directory.stepped.png`](open-directory.stepped.png) — stepped-clock 16-frame open-directory capture.
- [`numbers.json`](numbers.json) — exact per-frame timestamps, layout durations, and frame gap arrays.
