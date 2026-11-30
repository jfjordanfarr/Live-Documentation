# Reader A: old `direction.md` lines 5 to 82 against the rewrite

**What I read.** OLD lines 1 to 82, all of it. NEW "## Next" (lines 5 to 39), all of it. I also read these NEW lines whole: 184, 196, 250, 257 to 261, 290, 388 to 390, 422, 459 to 466. Everything else in NEW I only searched, reading around each hit. The scratch `inserts.md` I read with each line cut at 700 characters. I opened the sources named under each verdict below.

Line numbers are OLD unless marked NEW. Old lines 54 to 68, 70, 7, 15 to 22 and 52 stand word for word in NEW (I checked this with `grep -x`): 54→392, 56→394, 58→396, 60→108, 62→110, 64→398, 66→400, 68→402, 70→144 (as a bullet), 7→7, 15–22→11–18, 52→24.

## Count by verdict (about 150 entries)

| Verdict | Count |
| --- | --- |
| carried | ~111 |
| carried, weaker | 2 |
| changed | 2 |
| missing, a loss | 5 |
| missing, rightly left | ~31 |
| carried word for word but now stale on its face (see the section after the entries) | 5, two of them the same facts as losses 1 and 2 |

These are carried plainly, one line per old line:
- **7, 15–22:** word for word.
- **9–13 (the 2026-11-25 landings):** every item is under its subject: NEW 188 (grid, dot, depth stepping, conduits, `flowAncestors`), 250 (Mirror glide), 290 (skin dissolves), 304 (spring law, defaults, `settleHold`), 324 (straight wires, fog, role dots, bundling gone), 337/347 (palette), 390 (`file://` workers, scanner page), 422 (sink, leave-out model, CLI twin, Markdown still read), 459 (runs not re-run).
- **30–34:** A in 337/347; B in 305; C in 390 and 422; D in 188, Next 2 and Next 7.
- **42:** NEW 196 and 188.
- **43:** NEW 422 and Next 5.
- **44:** NEW 250 and Next 7.
- **45:** NEW 28.
- **47:** 184 (Step), Next 7 (dashes), the Drag bullet, 290 (DNN), 390 (worker), ideas.md lines 63 and 99.
- **48:** NEW 29.
- **50:** carried apart from the exceptions below.
- **54–70:** word for word.
- **76:** both quotations and the Node guard in NEW 460 and 461.
- **79:** NEW 460.
- **80:** NEW 460, and NEW 60 for "not answered".

## Entries not plainly carried, in the old file's order

**9–13, the commit ranges of the three 2026-11-25 landings (`c579a2b85`, `8b1dd1972`, `b2b09e478`, `a970ddcbd`)**: missing, rightly left. They are in `Summarized/2026-11-25.1.SUMMARIZED.md` (grep finds `c579a2b85` there, and `632d4a70c` six times).

**26–28, the 2026-11-24 landing told as phases**: four parts carried: the six promotions (NEW 184, 302, and the descriptions insert); the palette candidates (337, 347); the golden rim `af46b0ea1` (337, 346); the mirrored routes `fa12c2c85` (250). Five parts are missing, rightly left, all in `Summarized/2026-11-24.1.SUMMARIZED.md`:
- the phase 1 gate numbers ("gate-2", "758", "51/51", "node-needs");
- the `0.2×` polish passes (line 24);
- "5 Work Items synced" (line 66);
- the hardening `8da28f1fe`, "−61";
- the gate-3 mends `23cfa2caa`.

The label "Change is Golden" survives as the owner's "change is golden" (NEW 347; ideas.md line 63).

**38, "an author's documentation reference as a relation of its own, printed by `inspect`" (on the day branch of 2026-11-22, landed 2026-11-23)**: **missing, a loss.** Worse, NEW now says the opposite:
- NEW 110 (old 62, moved word for word): "the first reader piece of the next dev day … so those references are not drawn on `main` between the two";
- NEW 426: "a docstring's reference (`<see cref>`, `{@link}`) is read and shown as text and draws no connection, the graph having no such kind of edge".

Checked:
- `7fcc13c55` (2026-11-22, "Draw an author's documentation reference as a relation of its own, apart from the edges") is an ancestor of `main`;
- `packages/engine/src/live-docs/graph.ts:225` `documentationOf` builds `DocumentationEdge`s;
- `scripts/live-docs/inspect/emit.ts:324` prints "(the author's word, not a use)".

*Offered, under Engine and docs, after the engine and stored-form bullet (NEW 422):* "**A documentation reference is a relation of its own, on `main` since 2026-11-23** (`7fcc13c55`, built 2026-11-22). The C# reader resolves each `cref` from the declaration its comment documents. The graph holds it as each file's documentation list, with `documentedBy` on its target, and as no edge, so reachability, paths and dead code never follow it. `inspect` prints it as the author's word, not a use. Measured against the compiler: 1,259 of its 1,312 pairs on DNN Platform, each difference held by cause, and 4 of 4 on mojoPortal. `{@link}` and Rust's doc links are not built." Also add a dated correction after the "Checked by root" sentence in NEW 426 and after NEW 110. I did not determine whether the Explorer draws it.

**38, "the parity table and its ledger, with the command line's mends"**: **missing, a loss.** NEW 110 (old 62, moved word for word) still reads "Root's proposal, not built: … and a table of what a person can do in the page against the file or command that does the same". NEW 20 assumes the table exists but never says it was built. Checked: `.mdmd/layer-2/parity.mdmd.md` was added in `4b85adc47` (2026-11-22). It is held by `scripts/doc-tools/parity-table.ts`, `tests/integration/live-docs/cli-answers.test.ts` and `parity-ledger.json`.

*Offered, under "Who it is for", after NEW 110:* "**The table is built** (2026-11-22, `4b85adc47`): `[the parity table](../../.mdmd/layer-2/parity.mdmd.md)` sets what a person can learn or do in the page against the command, file or data that does the same, and a test holds its rows to the commands. The rest of that proposal (exit codes as a contract, Windows build agents) is not built." I did not check the exit codes.

**38, the trial lever Scan Growth (with Scan Pace)**: missing (NEW never names it), rightly left with a caveat. It stands as "a trial for the owner's eye, off by default" in `.mdmd/layer-3/live-documentation-explorer.mdmd.md:259`, with `2026-11-22/Screenshots/scan-growth/README.md`. It is in the code (`local-storage.ts:116`, `scanGrowth: "off"`). The old file named it only here, and never under "Open with the owner", so no open question was lost. NEW's list of what waits on the owner's eye simply omits it. *Optional, in Open with the owner:* "Scan Growth and Scan Pace, the 3D map filling while a scan runs (a trial since 2026-11-22, off by default), not yet judged."

**38, other items**:
- The 2026-11-24 gate numbers (1,426 unit, 758/760): rightly left, in the 24 summary.
- "the README made again, its languages a table of pictures": rightly left, in the 22 summary.
- Root's rule for that night, "land only if the round leaves the specs whole", which the owner called "Very fair": rightly left. `Summarized/2026-11-22.1.SUMMARIZED.md` has it in those words.
- "Designed and not begun: step 5 … and the page that scans": stale, superseded by NEW 422 ("Since 2026-11-24 the road a page takes imports nothing of Node") and NEW 390.

**40, "The next dev day cuts its branch from `main`, after checking that the last day's branch is not past it."**: **missing, a loss** (a rule of work). It is not in NEW, AGENTS.md, owner.md, the AgentSessionHistory README, or the 23 and 24 summaries. AGENTS.md says only that each day works on `day/<date>`. *Offered, under The workspace and its records:* "Each dev day cuts its branch from `main`, after checking that the last day's branch is not past it (root's rule since the landings of 2026-11-23)."

**40, the owner's "We need to get to main…" and "Let's get main stable."**: missing from NEW, rightly left. Both stand word for word in another Memory file (`missing-elsewhere.mjs` finds 10 of the 11 absent quotations there; the eleventh, "Documents linked", is a UI label and not the owner's words).

**40, "The transition's first frame (its copies carry no custom properties, 323 of each element's 795 …; the case … restated by root to ask for none)"**: rightly left. It is superseded by NEW 261 ("carry only the declarations that differ from their source"), and the summary of 23 holds the custom-property mend.

**40, the one known red waiting on the owner's eye; "A landing from here passes whole or on that one alone"**: rightly left. Superseded by NEW 459 (green at `cbf4f8287`).

**40(a), "Dimmed does nothing for such a file" and "72 long row names … cut at the pull-back under Shown"**: rightly left. `2026-11-23/Screenshots/unconnected-symbols/README.md` lines 34–36 say "72 of the card's long row names cut … the cuts are the card's own matter and not this lever's".

**40(a), the Milestone 1 build details (`--foot-gap`, the reader drawer, `localMapStill`)**: rightly left, in the 24 summary.

**40(c), the `contact-sheet` More race, narrow-map `.perspective-controls`, and the `cloud-rim` hover rim ("faceted bright white outline and floating lone folder icon remain visual friction under that optional look")**: rightly left. The 24 summary, line 60, has `d585da349` "fixed `contact-sheet` More race, audited 3D `cloud-rim`". `2026-11-24/Probes/transition-perf/README.md` §64–74 holds the rim inspection.

**40, the guard "a link that carries any of the map's tuning carries all of it, so a case that needs the arrival held at reading size carries that in its link"**: changed, defensibly. NEW 461: "a case that needs the arrival held at reading size carries that in its link, since a link that names any of the map's tuning sets the rest of that group to its defaults (measured again on 2026-11-29 …)". The imperative on the case survives. The general claim became a statement of behaviour with a new source. `readLayoutSettings` (`layout-presets.ts:77`) reads only the fields a link names, and that is consistent with NEW. I did not prove "sets the rest of that group to its defaults" end to end.

**41, what a first visit shows (Milestones 3A and 3B)**: rightly left. The 24 summary rows `9884e72dc` and `257914ceb`; the served samples are in `package.json` and `scripts/e2e-bundles.mjs`.

**42, "calm partner-hover highlighting in 2D `Structure` (zero lines drawn)"**: missing, could not determine. It is in neither the 24 summary nor the trial README. It may be superseded by the Folder Grid default of 11-25.

**43, the step-by-step engine details (`enginePath.ts`, `DiskFallback`, the stand-ins deleted)**: rightly left, in the 24 summary.

**46, "the README says today that nothing has run on Windows and that the real-code runs were one-offs"**: rightly left, superseded by Next 2. However, `README.md:175` still says "[A standing run] … over real repositories, and a run on Windows, are not in place", while NEW Next says "the standing run's first milestone is merged". That is a product-document fault outside this rewrite.

**50, the stored form's details: "all fifteen of the review's cases pass"; why root withdrew its link-target ruling (a pane showing one file's use while the graph wired another; "every stored target of three corpora equalled the derived one"); "the lines hold web links, plain names and the author's words"**: rightly left.
- The 22 summary, line 94, has "all fifteen of the review's cases pass".
- `.mdmd/layer-3/stored-form.mdmd.md:244` has "So a file cannot show a person one use and wire another".
- Its line 238 has "35 web links … and 3 plain names".

**50, "that a page under today's policy cannot start one is a question for the page that scans"**: rightly left, answered in NEW 390.

**50, "*The mirror:* … no mirrored table across the suite's ten maps for now"**: **missing, a small loss** (a not-built ruling). It is in neither the summary of 22 nor any probe; only the day's record holds it. *Offered, at the end of the route bullet (NEW 250):* "No mirrored table across the suite's ten maps for now (root's ruling of 2026-11-22)."

**50, "*Merges:* a conflict in a generated doc is resolved hunk by hunk"**: rightly left. AGENTS.md has it as a standing rule: "resolved conflict by conflict (`scripts/doc-tools/merged-live-docs.ts`)".

**50, "*the suite's known red does not hold a landing,* and its bound is not raised"**: rightly left. The 22 summary has it in those words, and NEW 459 makes it moot. "No bound raised" also stands in AGENTS.md and NEW 462.

**72, where 2026-11-19 left it (the history's pool, the scan by git's listing, the narrowed key; `press-landing` "one pass from landing"; root's order)**: rightly left.
- `Summarized/2026-11-19.1.SUMMARIZED.md` holds the list.
- `Work/explorer-holds-a-large-map.md:39` says "the pass is made, by other mends, and both are on `main`" (2026-11-23).
- `press-landing` is not merged into `main` (checked); NEW 29 and Next 7 carry its retirement.

**74, "First: the gate's time, the owner's blocker … It goes ahead of everything below."**: **changed.** NEW 460 heads it "The gate's time *was* the owner's blocker", and the priority over everything else is gone. Yet NEW 463 heads it "The gate's time *is* the blocker". Nothing in NEW, or in what I read of the owner's words, says they lifted it. *Offered:* keep "is" in 460 unless a turn shows them lifting it, or say whose reading the past tense is ("root's reading since the whole gate ran green in about … on 2026-11-27, not the owner's word").

**76, where each stood that night: history rebuild 106 minutes here, against GitHub's runner doing 1,321 changes in 50 minutes, "this machine loses most of its time to something other than the work, to be found first"; and the survey's gain of a file's analysis kept by its bytes**: rightly left. `2026-11-19/Probes/history-rebuild-cost/README.md` answers it ("A cold rebuild writes 521 GB … Writing only what is read would cut the writes by 98% … Per-blob reuse of analysis has a large ceiling … Measure that before building anything there"). The raw figures 106 and 50 appear only in the session capture, and NEW 92 has newer timings (71.2 minutes for the whole line).

**78, the clean whole run and the cases' causes (the runs of 601/1 and 597/3; `tuning-reset.spec.ts:47`; `history-panel.spec.ts:164` and `bundleExclude`; the four map cases; the solver mends `2ae43a93` etc.; the card-width suspicion refuted, `ecda46ac`)**: rightly left, superseded by NEW 459 (all green). The causes are summarised in NEW 460. Sources:
- `2026-11-19/Probes/map-reds/README.md` holds the solver, the 131.2 s figure and the widths (line 115);
- `Summarized/2026-11-18.1.SUMMARIZED.md:369` holds the history case;
- `.live-docs.config.json` now excludes `AI-Agent-Workspace/ChatHistory/**`, so the configuration's fault is mended.

**78, the 2D search's stopping rule**: carried, weaker. NEW 460 keeps "the owner's", the 45.9 s, the 0.06% and "put to them in the packet". It loses the two costed alternatives and the plan to show them as pictures. `2026-11-21/Probes/unanswered-questions/november-19.md` holds the "0.01%", so the loss is only of convenience. *Offered, appended in 460:* "Two other rules were costed: not renewing the joins once the seeds end (about 46 s, 0.06% worse) and stopping after ten joins in a row with no adoption (about 55 s, 0.01% worse), against today's 73.7 s; to be shown as matched pictures, since every adoption moves cards under the reader."

**79, the load-exposed cases (`camera-intent.spec.ts:154` … `explorer-navigation.spec.ts:126`)**: rightly left. The 18 summary has them, as do `2026-11-19/Probes/whole-stage-main/README.md` and `playwright-upgrade/README.md`.

**81, the editor's TypeScript server**: carried, weaker. NEW 460 keeps "about 1,200 times a second … (root's reading, not confirmed)" and loses the remedy. The root `tsconfig.json` still has no `include` (read 2026-11-29: it has only `extends` and `exclude`). *Offered, appended in 460:* "to be confirmed by its own log, then the editor given a smaller project (the root `tsconfig.json` has no `include`, still so on 2026-11-29)."

**82, "The 2D map's own drawing cost, which the suite pays a thousand times: a 2D picture of one file is 2.2 to 3.5 s of the page's main thread"**: **missing, a loss** (an owed item dropped). It is not in NEW 460's "Still owed", not in "The 2D map's cost" (NEW 257–259), and I found the figure in no Work item. *Offered, in NEW 460's "Still owed" list:* "the 2D map's own drawing cost, which the suite pays a thousand times (a 2D picture of one file was 2.2 to 3.5 s of the page's main thread, 2026-11-18 to 20)."

## Carried word for word, and now stale on its face

These moved verbatim from Next into subject sections, where a newcomer reads them as current.
- **NEW 392 (old 54)**: "the 3D map creates its WebGL renderer with no path for a browser that refuses one … which has never been tried". This is wrong. `9d90aefbf` and `ff4540ac9` (2026-11-21) show the 2D map where WebGL is refused, and `views/webgl-support.ts` holds it. *Offer:* a dated note after it: "Since 2026-11-21 a browser that refuses WebGL is shown the 2D map wherever 3D was asked for, and its 3D control says why (`webgl-support.ts`)."
- **NEW 392 (old 54)**: "no `.tfignore` is read". This is superseded: `packages/engine/src/tooling/leaveOut.ts:381` reads `.tfignore`. NEW 396 implies the change but does not say it.
- **NEW 110 (old 62)**: the documentation reference "not drawn on `main`", and the parity table "not built". These are losses 1 and 2 above.
- **NEW 24 (old 52), in Next**: "a form root proposed that day and the owner has not yet judged". NEW 79 quotes their judgment of the same turn: "It'll do for now. Not madly in love with it but I think it's a reasonable starting point." That is a contradiction inside NEW.

## Next, read as a newcomer

1. **NEW 24**: "It goes ahead of the order below." Nothing ranked stands below it any more; the next block says "none is ranked". Does the road go ahead of root's ranked list above? The sentence no longer says. The clause on the form being unjudged contradicts NEW 79 (above).
2. **NEW 31**: "What root promised and has not done: … Node 26 made the project's Node …" is followed in the same bullet by "(Node 26 has been the project's Node since the engine round …)". It contradicts itself; `.nvmrc` reads 26. It should leave the list.
3. **NEW 31**: "the stepped ladder's and the grid's deletion" reads as deleting the grid, while Folder Grid is the 2D default (`DIRECTORY_LAYOUTS[0] = "grid"`). Say which grid is meant (this comes from old line 106, outside my part).
4. **NEW 33**: "the single self-saving file (… recommended by root as the next large build)" is stale on its face. The scanning page with Save Copy (filled or blank) was built on 2026-11-25 (NEW 390). It wants "built in part on 2026-11-25; not yet opened by the owner".
5. **NEW 18 item 7 and NEW 28** both hold "readers from their languages' own parses …", so it is held twice.
6. **NEW 460 against NEW 463**: "was the owner's blocker" against "is the blocker" (entry 74 above).

## What I checked against the code and git

- `DEFAULT_PALETTE = "graphiteVivid"` (`palette.ts:445`).
- `DRAWN_FILES = 2048` (`forceGraphShells.ts:587`).
- `forceGraphBundles.ts` is absent.
- The force defaults in `persistence/local-storage.ts:116`: `coupling 1.6`, `gravity 0.015`, `linkStrength 0.3`, `settleHold 0.02`, `hops 0`, `linkWidth 1.5`, `nameAt 12`, `scanGrowth "off"`. The relaxed preset is `linkGap 110`, `charge 160`, `collisionGap 8`.
- The first value of each option list in `types.ts` (the default): `beyondHops` next-step, `directoryLayout` grid, `flowAncestors` local, `structureLines` hover-file, `step` lines, `cutCounted` on, `unconnected` folded, `backingMarks` edge, `descriptionsZoomedOut` first-line.
- The commits cited exist with matching subjects: `c462ec57e`, `cb16cddae`, `fa12c2c85`, `1e6bed7bc`, `af46b0ea1`, `632d4a70c`, `8b1dd1972`, `a970ddcbd`, `eb442e998`, `cbf4f8287`.
- The second press on a pinned sphere taking back its pin: `96a67edcf`, `c43706819` (2026-11-27).
- `origin/main` = `main` = `30b424faa` (NEW 20, "origin/main stands with main").
- `.nvmrc` = 26.
- The documentation reference is built and on `main` (`7fcc13c55`); the parity table is built (`4b85adc47`); `.tfignore` is read; the WebGL fallback exists. These four contradict statements NEW carries word for word.
- `press-landing` is not merged into `main`.
- The root `tsconfig.json` has no `include`.

## What I could not determine

- Whether the Explorer draws documentation references, or only `inspect` prints them.
- Whether "a link that names any of the map's tuning sets the rest of that group to its defaults" holds end to end (I read only `readLayoutSettings`).
- What became of the 2D Structure partner-hover highlight of 2026-11-24.
- Whether the owner ever lifted the gate's time as a blocker.
- Whether the small items owed in NEW 29 are still owed.
