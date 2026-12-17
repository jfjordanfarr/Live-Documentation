# December 16, 2026 · Team Retrospective, Operational Learnings & Record Audit

*Compiled at closeout in response to Owner [Turn 30](../../2026-12-16.1.record.md#turn-30-2026-12-16t224848z) (hard-acquired operational learnings, division of labor, compaction survival, rule edits, and cold-start prompt stress-test), [Turn 31](../../2026-12-16.1.record.md#turn-31-2026-12-16t230517z) (verbatim-record spot-check), and [Turn 32](../../2026-12-16.1.record.md#turn-32-2026-12-16t232024z) (late-2026 Antigravity audit, visual archive inventory, and Visual Historian role). Companion brief for tomorrow: [December 17 team & experiment brief](../team/README.md).*

## Who Contributed (Coverage & Harness Limits)

- **Live retrospective received from 4 of 9 standing participants:**
  1. **Root** (Gemini 4 Neon XHigh, Antigravity)
  2. **Visual, Spatial & Motion Lead** (GPT-6.3 Astra XHigh, Codex CLI `01a27c1a-c0a5-7f70-a13c-4c8dd9fff231`, `4.99M` tokens cumulative)
  3. **Project Historian** (Gemini 4 Neon XHigh, Antigravity `ee4aae73-ea6a-47af-8ba5-cc05d865b665` — survived Round 2 media only because it had compacted just beforehand)
  4. **World Map & Link Format 4 Builder** (Gemini 4 Neon XHigh, Antigravity `361ad437-0f3b-401d-8387-da45ef86b3ea` — likewise had just compacted beforehand)
- **Unavailable at closeout (reported plainly, never fabricated):**
  - **3 standing Gemini 4 Neon peers** (`Pedagogy/Sharing/CLI` `fa55645b`, `Code Foundations/3D` `0be71774`, `Security/Trust` `feddfe1a`) tripped Antigravity's hard **24 MiB (`25,165,824` B) cumulative inline media cap** (`mediaresolve: request inline media budget exceeded`) when opening all five Round 2 media files (`~20.5 MB`) on top of earlier Round 1 media still inside their uncompacted context windows. Once tripped, subsequent text-only messages also failed.
  - **3 Claude Fable 5.2 XHigh peers** (`Code`, `Security`, `Premise-Challenger`) hit `429 usage_limit_reached` (`0%` quota remaining) mid-day before Turn 14 and were not invoked again.
  - *(No private reasoning / `thinking` was extracted from any transcript.)*

---

## 1. Hard-Acquired In-Situ Operational Learnings (Minute-One Knowledge)

### Harness & media physics
- **Antigravity 24 MiB cumulative inline media cap (`Root`, `Historian`):** Loading multiple `.webm` files and multi-MB contact sheets via `read_file` inside a standing session permanently locks that session once the active uncompacted context passes `25,165,824` B (even for text-only follow-ups, because compaction never runs when the request itself fails to resolve). **Keep Root and standing peers text-only (or `<= 1 MB` crops); dispatch disposable fresh `research` subagents (`<= 10–12 MB` each) for split-lens visual inspection.**
- **VP8-only `.webm` codec & lossless lighting stills (`Astra`, `Historian`, `Root`):** VS Code Video Preview rejects VP9 (`V_VP9`, Turn 26). Record native Playwright VP8; for title-card inserts and joins, Astra used `-c:v libvpx -crf 10 -b:v 2500k -pix_fmt yuv420p -an`, verified `V_VP8` in the first 2 KB, and decoded the final file. Playwright's bundled `ffmpeg-linux` lacks a VP9 decoder (the container had `/tmp/dec15-video/node_modules/@ffmpeg-installer/linux-x64/ffmpeg` — check availability afresh). Never judge subtle reflected light or contrast from compressed video alone (Turn 23 proved compression erased `Bounce Off` vs. `On` where locked PNGs showed a clear delta).
- **Sampling & timing (`Astra`, `Historian`):** Neon samples `.webm` at `~1 fps`, and a `25 fps` capture still misses `< 40 ms` flips (today's `scanGrowth.ts` Pin steal lasted `19 ms`). Pair a real-speed film with a separate controlled Chromium clock stepping intermediate frames, sample **every animation callback** reporting the **largest frame gap** (do not assume steady `60 fps` — Astra measured `115 ms` and `189 ms` gaps during Reader opening), and inspect **at least the longest relevant CSS transition past cleanup** (a `450 ms` tail caught the `400 ms` shell fade resurrecting the outgoing map after the `420 ms` doorway ended).
- **Check the actual WSL2 GPU renderer (`Astra`):** Astra's first "hardware" launch actually ran `llvmpipe`. The WSL bridge required `LD_LIBRARY_PATH=/usr/lib/wsl/lib:$LD_LIBRARY_PATH`, `GALLIUM_DRIVER=d3d12`, and `MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA`. Inspect the canvas's unmasked WebGL renderer before claiming hardware speed. In the fixed repository sweep with Clear + bounce, median submission / synchronized readback was `0.6 / 5.5 ms` on RTX 3090 vs. `1.1 / 283.3 ms` on SwiftShader (a `1 ms` submission can coexist with unusable interaction; keep readback out of normal recordings).
- **`read_file` & `edit_file` sharp edges (`Historian`, `Link Format 4`):** `read_file` silently truncates at `800` lines / `46,080` bytes (today's record truncated *inside* 400-line slices, requiring repeated `ByteOffset=46080` chunks). `edit_file` replaces **every** occurrence of `Target`; always check `git diff` after editing common lines like `return undefined;`. After compaction, re-read sibling-owned seam files from disk rather than trusting pre-compaction assumptions.
- **Browser-lane discipline (`Astra`):** Prepare scripts, imports, seed links, fonts, and ffmpeg checks *before* taking the lane. Build outside the lane. Stop the screencast before closing its page (a closed context lost a complete wire recording). Hash inputs and keep the previous deliverable until its replacement decodes. Test an actual `file://` launch alongside the served Explorer when promising both.

### Product & testing engineering
- **Record the intended pixel before moving; separate exploration from measurement (`Astra`):** Playwright locators wait for stability and silently re-find a moved button. Astra caught the `45.62 px` diagonal-return Pin drop only by recording `(784.94, 163.57)` before opening the Reader and moving a real mouse straight back to that fixed coordinate. Also: once an operator knows which control solves a task, they can still test hand-movement mechanics but can no longer test first-use discoverability.
- **`XMLSerializer` escapes `url(#id)` quotes as `&quot;` (`Link Format 4`):** Chromium serializes `url(#world-grad-0)` to `url(&quot;#world-grad-0&quot;)`. Print SVG rewriters must build a single-pass `Map` (avoiding `grad-1` → `grad-10` prefix collisions) and match plain, quoted, and `&quot;`/`&apos;` forms, or `window.print()` drops strokes colliding with hidden live `<defs>`. Rasterizing the actual browser PDF and suppressing one stroke at a time in disposable copies caught all 7 missing strokes when SVG markup alone looked intact (`Astra`).
- **Keep `focusHeld` strictly canonical (`Link Format 4`):** Layout-dependent groups (`ghost-group:<piece>:<wall>`) depend on runtime wall assignment (`N/S/E/W`) and must stay out of Link Format 4 while still mapping into the live Pin Tray.
- **Scope label-slot hysteresis to LOD band (`Link Format 4`):** Caching `{ rise, shift }` across `L3 → L1/L2` zoom stranded labels `200+ px` below the board on zoom-out; reset on LOD band change or `> 8%` `k` shift.
- **3D orbit pivots cannot sit on `z = 0` (`Link Format 4`):** Intersect the actual visible roof/wall `[x, y, z]` at press and offset each frame by `pressScreen - project(locked3D)` for `< 0.001 px` drift.
- **Mobile flex chips (`Link Format 4`):** A `content-box` chip with `flex-shrink: 0` overflows `max-width: 100%` by border + padding; pair `box-sizing: border-box; flex-shrink: 1` with `flex-wrap: wrap` on `.world-hud` and `flex: 1 0 100%` when active.
- **Dynamic imports in Vitest tests (`Root`):** `tests/tsconfig.json` uses `node16`/`nodenext` resolution, so dynamic imports inside `*.test.ts` need explicit `.js` extensions (e.g. `import("./history.js")`).
- **Verify summaries against primary turns & live code (`Historian`):** `decisions.md:64` had conflated three distinct Oct 31 paper proposals; `2026-11-21` *"git is the judge"* was a test-oracle rule, not a mandate to shell out to `git` inside stranger folders. Note `historian-tools.mts owner` takes no `--max` flag (`--own-only --next` + pipe) and `check-record-links.mts` takes explicit `.md` paths, not directories (`EISDIR`).

---

## 2. Division of Labor: What Worked vs. What Was Wasteful

### What worked
- **Matching model families to real authority (`All 4`):** Astra held genuine veto power on visuals and motion (holding sign-off twice overnight, rejecting `dof-pure` across 48 frames, catching the 3 Wave 2 continuity defects, anchoring the `7/7` hold, and catching the `45.62 px` diagonal-return Pin drop). Building the stationary single-controller comparison over peer disagreement beat duplicate cards; conversely, blind readers preferring the in-row route badge over Astra's bent line beat prose voting.
- **Historian as a tool-building developer (`Astra`, `Historian`, `Root`):** Recovering `72` dropped Nov 2025 Antigravity turns, adding `[OWN]`/`[QUOTED]` tagging, building the empirical Rejection Ledger upfront, and broadcasting `83` shared verbal search latches materially changed what every other peer could know.
- **Strict disjoint file ownership + standing subsystem owners (`Link Format 4`, `Root`):** Zero merge collisions across four parallel build tracks; keeping one builder on `worldMap/` and one on `forceGraph/` preserved deep invariant recall across rounds.
- **Fresh zero-context split-lens visual readers (`Root`, proven at closeout):** Spawning three disposable `research` subagents (`~7–9 MB` each) bypassed the 24 MiB cap completely and surfaced dozens of sharp, un-habituated pre-existing visual issues (doubled PDF text layer glyphs, unsynchronized `gateway` panel `scrollTop`, dangling `·` in the wire-panel dropdown, `Day` vs. `Night` low contrast, `Scanner.html` halo, and stacked whole-repo floor rings) that hydrated peers had normalized.

### What was wasteful
- **Re-creating capture scaffolding (`Astra`):** The December 16 lane log shows **64** holds labelled `astra` and **30** labelled `astra-w3` (**`2,708.8 s`** combined, `13` nonzero exits, `0` cap overruns). Deleting scratch forced Astra to rebuild the local server, pointer cue, recorder, decoder, and launcher checks repeatedly. Keep one reviewed capture helper + tiny per-journey recipes; delete only bulky intermediates.
- **Spending Fable's entire daily quota on plumbing (`Historian`, `Root`):** All three Fable 5.2 sessions hit `0%` before Turn 14 after running contracts and a 69-file E2E migration (on the premise-challenger session!), while visual unification stayed at ~20% until afternoon. Save Fable quota strictly for premise flips, architecture cuts, and hostile-input security audits.
- **Building `pdf-writer.ts` before checking the web-standards rule (`Historian`, `Root`):** Dropped mid-flight in Turn 24 in favor of browser-native `window.print()` + `@page`.
- **Implicit parallel seam contracts (`Link Format 4`):** Two builders solved `ghost-group:` Pin Tray sync from opposite assumptions in Round 2; only a pre-handback read-only check of `index.ts` prevented a Format 4 link regression.
- **Six hydrated peers watching the exact same edited film (`Astra`, `Link Format 4`, `Historian`):** Satisfied Turn 29's shared-review check, but duplicated `~1 fps` effort across the same scripted path, left unfilmed paths untested, and tripped the 24 MiB cap on three peers.
- **Incremental UI wording & guardrail stacking (`Historian`, `Root`):** Writing agent-invented copy (`Follow`, `Gather`, `Focus slice`, `a ghost`) and sweeping it out afterward, and stacking five layers of DOM guardrails around 3D peek-pin because 2D HTML pills float over a moving 3D sphere pile inside one of three separate renderers.

---

## 3. What Survived Compactions

- **Survived & mattered:** Exact `file:line`, commit SHA, and turn citations; verbatim owner corrections and the exact gesture (including the return path); the concrete result that would overturn a position; hard numbers (`0.00 px`, `0.00 pt`, `4,062` turns, byte counts, blind scorecards); explicit interface invariants (exclusive file lists, canonical vs. ephemeral keys, guard tests like `palette.test.ts` and `imports.test.ts`); and harness failure modes.
- **Evaporated (and didn't matter):** Turn-by-turn narration, stale line numbers (`grep` beats them), internal wave/track labels, peer nicknames, unmeasured percent-unified estimates, and long rationale for already-shipped changes.
- **Two real compaction hazards:** (1) Compaction drops previously viewed pixels, leaving only text claims about what they showed (*"Clear won"* loses *"the film showed almost no bounce"*); (2) across **9 compactions** in Root today, manual copying of root replies decayed into third-person summaries (see Section 4).

---

## 4. Turns 31–32: Verbatim-Record Audit & Visual Archive Inventory

### Late-2026 Antigravity session record spot-check (`Historian`, text-only)
- Across `2026/{11,12}`, all **39** `.record.md` files are agent-maintained (`19` Claude/Codex days from `11-01` to `12-04` have companion `.export.md`/`.txt` exports; **0 of 13** Antigravity days do).
- **`## Turn N` numbering:** **0 gaps and 0 duplicates** across all 13 Antigravity records. *(One duplicate exists in non-Antigravity `2026-11-10.1.record.md` at `L1389` / `L1416`.)*
- **Today's direct spot-check against `transcript_full.jsonl` (`Root`, `USER_INPUT` + visible `PLANNER_RESPONSE.content` only):** All **30/30** prior owner turns (Turns 1–30) are intact verbatim (`19/30` byte-identical, `10/30` with `@[Quote]` expanded inline, Turn 18 `L823` normalizing `>Track 3` to `@[Quote: Track 3 ...]`). Of **109** visible root replies `>= 400` chars (out of `261` total), only `16/109` were verbatim in the record — later root instances slipped into third-person summaries starting around Turn 14–15 across 9 compactions.
- **Not unique to December 16:** **5 of 13** Antigravity records show third-person root-reply condensation — `2026-12-05` (worst, `10+` turns), `2026-12-06` (`8` turns, 3 short-after-long flags), `2026-12-08` (`6` blocks `T5–T9`), `2026-12-10` (early `T2, T3, T5, T6`, then verbatim from `T10` onward), and `2026-12-16` (`T14` tail through `T30`) — plus `2026-12-12` dropped all 3 Antigravity reply blocks at handoff to Codex. The other 7 (`11-24`, `11-25`, `12-01`, `12-07`, `12-11`, `12-14`, `12-15`) stayed clean verbatim.
- **Root-cause fix landed (reusing existing code):** Instead of telling a compacted root to "try harder" to copy manually, we extended the existing 59-line [visible-messages.mjs](../../../../../../scripts/visible-messages.mjs) (written `2026-11-16` for Claude Code) to also extract Antigravity `transcript_full.jsonl` `USER_INPUT` and visible `PLANNER_RESPONSE.content` (strictly skipping `thinking`, `tool_calls`, `SYSTEM_MESSAGE`, `CHECKPOINT`). Subagent sandboxes only mount their own `brain/<id>/` folder, so auditing older days against raw host Antigravity logs requires owner/host access (e.g. `12-10` ID `947c0a2d-ef4a-428b-8657-f7b387dc899e`, `12-12` ID `9c047d1d-c901-4146-a51c-bcae1d96375c`).

### Visual archive inventory & grief rate (`Historian`, metadata-only)
- **Total archived media (`2026-09-27` to `2026-12-16`, 72 days):** **6,926 files / 1,488.93 MiB (~1.45 GiB)** — `5,693 .png` (`1,179.78 MiB`), `1,158 .jpg` (`131.15 MiB`), `75 .webm` (`178.00 MiB`). `2026/11` alone holds `4,426` files / `1,029.78 MiB` (`69%` of bytes); `2026/12`'s switch to JPEG cut per-file weight `~2.4×` (`1,476` files / `203.18 MiB`). Total archive is **`~62×`** Antigravity's `24 MiB` cap; even peak day `2026-11-21` (`114.4 MiB`) is nearly `5×` the cap.
- **Owner grief keyword scan across `4,089` primary owner messages** *(excluding `##` headers and `>` / `@[Quote:` lines; multi-view turns counted in each)*:
  1. **3D Local Map / Force Graph (#1 volume):** `181 / 632` turns (`28.6%`), `1,313` tagged media paths.
  2. **2D Local Map / Cards / Isolate (#2 volume):** `122 / 559` turns (`21.8%`), `1,281` tagged media paths.
  3. **World Map / Estate (#3 volume, #1 grief *rate*):** `61 / 204` turns (`29.9%`), `1,275` tagged media paths (nearly matching 3D's media count despite being much newer).
  4. Smaller surfaces: Shell/Chrome/Reader/KC/Scanner `39 / 170` (`22.9%`, `486` paths); Print/PDF `7 / 28` (`25.0%`, `30`); History `7 / 24` (`29.2%`, `253`).

---

## 5. Stress-Testing Tomorrow's Cold-Start Prompt

Owner's candidate prompt:
> *"Read through the 12/15 dev day record in full. Continue on this effort. Re-read the 12/16 dev day record after compactions."*

- **What works:** Short, zero jargon, enforces reading primary owner words before acting and re-reading after compaction.
- **What silently breaks or wastes time:**
  1. **Date typo & stale post-compaction target:** `12/15` should point to `12/16`, and after compaction tomorrow the root must re-read **the active day's (`12/17`)** record — otherwise it misses tomorrow's corrections.
  2. **Context burn & truncation:** `2026-12-16.1.record.md` is `~155 KB` (`4+` `read_file` chunks, plus its condensed T15–T29 root replies). Reading a full closed day's work notes burns startup budget before reading `direction.md`.
  3. **No frontier or stop boundary:** *"Continue on this effort"* does not name the verified `main` SHA, whether to wait for owner eyes vs. merge automatically, or whether to pursue polish vs. radical exploration vs. the 6 pinned left-out leaks.
  4. **Missing two-proxy routing:** Without stating it, a fresh root defaults to scripted Playwright locators and interchangeable builders rather than giving Astra unscripted mouse-only exploration.
- **Consensus minimal replacement (date-free, ~3 sentences — relies on the pinned End-of-Day Handoff in `2026-12-16.1.record.md` and `direction.md`):**
  > *"Start `day/2026-12-17` from [direction.md](../../../../../../Memory/direction.md), the End-of-Day Handoff at the tail of `2026-12-16.1.record.md`, and [2026-12-16's team brief](../team/README.md) (check `2026-12-16.1.SUMMARIZED.md` and verbatim owner turns for any open fork you touch). Check CLI quotas first; for visual work give Astra the goal and a mouse (no search/shortcuts/solution) before scripted checks, using text-centric agents for keyboard/search parity and Fable only for premise/architecture/security. Continue the first unresolved goal (with freedom to prototype radical visual/architectural options offline before changing `main`), and re-read the **active** day's record in full after every compaction."*

## 6. Rule Updates Applied at Closeout

- **[AGENTS.md](../../../../../../../AGENTS.md) (`19,703 / 24,000 B`):** Added the paired dual-lane rule (fast link/keyboard/search vs. exploratory mouse-only spatial lane), browser-native standards preference (`window.print()` / `@page` over custom serializers unless proven insufficient), single-pass SVG `<defs>` ID namespacing & `url(#...)` rewriting (including XML-escaped quotes), and mouse-only fixed-pixel-before-moving verification under **Look, then protect** (including return journey, first miss, and VP8 + stepped frames past the longest CSS transition).
- **[GEMINI.md](../../../../../../../GEMINI.md) (`4,984 B`):** Added the `24 MiB` (`25,165,824` B) cumulative inline media cap & disposable split-lens `research` subagent rule, `VP8`-only `.webm` codec & lossless PNG note, per-animation-callback telemetry (largest frame gap, no assumed 60 fps), `edit_file` global-match `git diff` check, post-compaction sibling-seam re-read, and Historian CLI / WSL2 GPU renderer notes.

---

## 2026-12-17 Addendum · Direct Transcript Backfill

*Appended on 2026-12-17 without altering lines 1–103 above. On 2026-12-17, all 14 late-2026 Antigravity root-session logs (`2026-11-24` through `2026-12-16`, including the Antigravity continuation of `2026-12-04`) were extracted strictly for user-facing `USER_INPUT` and visible `PLANNER_RESPONSE.content` messages via [visible-messages.mjs](../../../../../../scripts/visible-messages.mjs) (zero private `thinking`, tool payloads, or subagent threads; zero `<thought>`, `"thinking"`, or `"tool_calls"` tags) and diffed directly against each maintained `.record.md`.*

- **Corrected §4 scope (`213 / 1,093` originally verbatim, not `7/13` "clean verbatim"):** Comparing directly against `transcript_full.jsonl` showed condensation and omission were far wider than the text-only scan caught:
  - **`2026-12-05`:** `0 / 16` turn-closing replies verbatim (`0 / 58` total visible root messages; `100%` condensed to recaps, not only `10+` turns).
  - **`2026-12-06`:** `0 / 26` turn-closing replies verbatim (`0 / 63` verbatim + `1` link-normalized 260-char message; four unique commit SHAs in fenced condensed blocks at `L399` and `L615` were preserved untouched in place).
  - **`2026-12-04`:** Turn 2's `16,665`-char Antigravity recovery reply (`12c40f59`, after Claude Code Turn 1) was condensed to one paragraph, and Turn 4's `3,875`-char closing reply was missing (`1 / 37` verbatim).
  - **`2026-12-11` and `2026-12-15` (previously called "clean verbatim"):** Both dropped substantial unsolicited follow-up replies delivered after background tasks completed (e.g., `2026-12-11` Turn 27 `4,699` chars and `12` missing non-final messages `>= 1,000` chars; `2026-12-15` Turn 4 `5,435` chars, Turn 15 `2,706` chars, and `5` missing non-final messages `>= 1,000` chars). `2026-12-11`'s Turn 33 final closing reply was a pre-commit draft omitting ``(`119a61630`)``.
  - **`2026-12-16`:** `280` total visible root messages (`265` before Turn 32, reconciling §4's Turn 31 `261+` figure); Turn 32's `11,546`-char closing reply (`2026-12-17T00:51:55Z`) was already recovered verbatim at commit `79097a9b2` (its `L1244` label was normalized in place to `**Root (Antigravity), closing reply ...**` for `historian-tools.mts` compatibility).
  - **Owner turns (`238` Antigravity `USER_INPUT`s):** Nearly `100%` verbatim (with `@[Quote]` inline/blockquote expansions, three `git push` `100% (...)` progress-token omissions on `11-25` T1 and `12-05` T1/T6, and `12-16` T18's known `>Track 3` normalization). One `90`-char pre-Turn-1 owner message on `2026-12-10` (`2026-12-09T23:21:04Z`, between the initial `23:20:27Z` prompt and its `23:21:44Z` resend recorded as Turn 1) was omitted and is now preserved verbatim in a non-`## Turn` provenance note.
- **Backfill completed (`14 / 14` records, `0` shifted `#L` links):** Because `14 / 14` records carry incoming `#L<num>` citations (`993` total across the repository, including `146` inside records/exports — `80` inside immutable fenced quotes — plus `31` `:L<num>` references, and `check-record-links.mts` skips `^L\d+` anchors), lines `1..oldEOF` were held at **zero net newline change** (updating `## Coverage` inline on one existing line per file) and all **`880`** non-verbatim visible root messages (`871` absent/condensed — `398` substantive `>= 400` chars or last-in-turn + `473` short `< 400`-char interim pings — plus `4` near-verbatim and `5` link-normalized exact delivered copies) were appended under `## Backfilled verbatim root replies (2026-12-17)` at EOF (`+973.1 KB` across 14 records), bringing coverage to **`1,093 / 1,093`** (`213` already verbatim + `880` backfilled: `1,075` raw LF-substring, `1` trailing-newline-only on `2026-12-15`, `17` `> `-blockquote-wrapped on `2026-12-10`):
  - `11-24`: `35 + 15 = 50` · `11-25`: `6 + 64 = 70` · `12-01`: `1 + 47 = 48` · `12-04`: `1 + 36 = 37` · `12-05`: `0 + 58 = 58` · `12-06`: `0 + 63 = 63` · `12-07`: `7 + 66 = 73` · `12-08`: `4 + 64 = 68` · `12-10`: `20 + 85 = 105` · `12-11`: `29 + 57 = 86` · `12-12`: `0 + 13 = 13` · `12-14`: `46 + 30 = 76` · `12-15`: `26 + 40 = 66` · `12-16`: `38 + 242 = 280`.
