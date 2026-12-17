# Where the project is going

_December 17, 2026. Start with [what to try next](#next). Check [what is still open](#open-with-the-owner) and what would settle it. Link settled choices where they affect open ones. [The product specs](../../docs/architecture/explorer-shell.md) describe today’s product. [The decisions log](../../docs/architecture/architectural-decisions.md#purpose) explains consequential choices. [The narrative](narrative.md) follows changes of mind, and [ideas](ideas.md) holds possibilities._

## Next

Ranked against [the vision](../../docs/vision.md) and [the six design values](../../docs/design-philosophy.md). [The owner’s December 4 priorities](../AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1) favour getting it right over meeting a deadline; [December 16 Turn 13](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-13-2026-12-16t010324z) forbids shrinking whole designs around guessed LLM time limits. Use public projects for proof. Keep private work repositories out of it.

### Ranked next work

Three questions from 2025 remain standing tests: [What else could this edit affect?](../AgentSessionHistory/2025/10/2025-10-19/2025-10-19.md#L2140) [Can I trace a value from the page back to its setting?](../AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L491) [Can I show that no path was found in the direction I asked?](../AgentSessionHistory/2025/12/2025-12-18/2025-12-18.3.md#L165) Today the [person who needs to see the answer](../AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L177) may be a colleague without the code.

1. **Radical-change exploration, Visual Historian & owner-eye review of December 16** ([retrospective](../AgentSessionHistory/2026/12/2026-12-16/Research/retrospective/README.md) · [Dec 17 team brief](../AgentSessionHistory/2026/12/2026-12-16/Research/team/README.md) · [Wave 1](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification/README.md) · [Wave 2](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave2/README.md) · [Wave 3](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave3/README.md)):
   - **Explicit radical-change permission ([Dec 16 Turn 32](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-32-2026-12-16t232024z)):** Dec 16 was deliberately incremental and locked down the shared substrate (security, addresses, `HeldList`, Link Format 4, `deriveEstateGraph`, 5-verb CLI, live crossings, surface orbit pivot, browser-native World Map/2D PDF export, stationary 3D peek-pin). On Dec 17, teams may prototype radical visual/architectural departures offline before touching `main` — starting with 3D Local Map's floating-DOM-overlay grammar (`181/632` grief turns, `#1` volume) and whether all three separate renderers (SVG World Map, Three.js 3D, DOM/SVG 2D; World Map `#1` grief rate at `61/204`) should stay separate.
   - **Turn 4 prototype verdict & method pivot ([Dec 17 Turn 4](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z)):** The owner judged **none** of the three standalone toy HTML prototypes (Diorama, Continuous, Membrane lens) better than the live Explorer (*Continuous* was most aesthetically pleasing yet most frustrating to use; *Diorama* and *Continuous* were extraordinarily similar; toy examples fitting the universe to their aesthetics suffer against real codebases). **Settled direction:** *"There is not one perfect sauce, only perfect sauces"* — the 3D Local Map holds vastly more primitives than the World Map and is legitimately distinct. Test true variations **inside the real Explorer** against real scans and alongside the pieces already working well (like the 2D Local Map), rather than only throwaway toy HTMLs. Nudge the World Map and 3D Local Map toward more **perceived** (not necessarily programmatically actual) continuity between inside and outside. The **3D Local Map layout / spatial memory remains unsolved** — laying out nodes so a person can find what they are looking for once accustomed to the resultant map. Keep pushing Astra and other peers to hillclimb and push back; **"Use Astra lots."**
   - **Visual Historian & trajectory library ([Dec 16 Turn 32](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-32-2026-12-16t232024z)):** Baseline catalog + 4 refreshed `3×3` plates (`2.97 MiB`), two blind Neon critic audits, and Designer Astra's final [Visual-Trajectory.md](../AgentSessionHistory/2026/12/2026-12-17/Research/visual-trajectory/Visual-Trajectory.md) landed 2026-12-17 (archived rejected toy HTML prototypes in [radical-prototypes](../AgentSessionHistory/2026/12/2026-12-17/Probes/radical-prototypes/index.html)).
   - **Two-operator dual-lane & spatial-memory tests ([Dec 16 Turn 30](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-30-2026-12-16t224848z)):** Experiment A landed 2026-12-17 ([exp-a-dual-lane](../AgentSessionHistory/2026/12/2026-12-17/Probes/exp-a-dual-lane/README.md)); Experiment B (`9/9` blind mouse-only Astra trials on real `Estate` and `Repo` scans, [exp-b-spatial-memory](../AgentSessionHistory/2026/12/2026-12-17/Probes/exp-b-spatial-memory/README.md)) settled **Hybrid 3D layout** (upper-arc Structure root packing paired with Flow seeding/vertical hinge, `4/4` delayed hidden-label Return direct first-click hits in `21–29 s`, caveat: same un-orbited settled pose) and **Option A** pan-first drag (`8` pan / `6` orbit overall; `2/2` cross-view World ↔ 3D crossings errored under orbit-first).
   - **Next 3D & UI/UX hillclimb items (post-merge, from [astra-w8-signoff](../AgentSessionHistory/2026/12/2026-12-17/Research/3d-real-hillclimb/astra-w8-signoff.md)):** (1) cache previous valid label sides per layout alongside `LayoutPoseMemory` (with fresh collision checks); (2) suppress root direct-file star capsule membranes (`dir === ""` when a root hub exists in `forceGraphMembraneSdf.ts`), keeping spheres, spokes, and non-root directory skins; (3) on individual focused wire hover, keep both endpoint glyphs at full emphasis while fading competing focused wires. Also verify `505 / 227,843` unaddressable rows and plain-`http://` intranet `crypto.subtle.digest` note in `stored-form/src/framing.ts`.
   - **Standing payment/evidence checks:** keep a small example of the [unmapped payment code](../AgentSessionHistory/2025/12/2025-12-16/2025-12-16.1.md#L1203) (`UNSET`), test physical trackpads across nested folder tilts, and check replacement-copy state retention ([copies](../AgentSessionHistory/2026/12/2026-12-13/Research/copies/README.md)).
2. **Scale-testing Continuous Semantic Zoom LOD (`50–200` Piece Boards) & Live Continuous Doorway Crossing** ([Dec 16 Turns 18–21](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-18-2026-12-16t150040z)):
   - Stress-test the newly landed World Map `L0–L3` LOD and 3D In-Place Interior Peek continuously in slow motion on scaled `50–200` piece enterprise boards (including `199`-call dense walls and window glimpses of root electron-density impostors), and bring the proven continuous doorway crossing (`Crossing.html`, `3/3` blind pass) into the live Explorer while keeping World ↔ 3D ↔ 2D crossings gated by deliberate friction push or explicit click.
   - Extend single-file CI/CD HTML delivery ergonomics for Teams (`Turns 19–20`: optional git-remote/branch scaffolding for `- Links:` without overwriting hand-authored links).
3. **Close the remaining security, privacy & scope boundaries:**
   - **Six pinned `it.fails` left-out dotted/colon-path leaks** — **closed 2026-12-17** (`0` `it.fails` remaining in `left-out-names.test.ts`; `0/499` external C# false positives across 7 repos; `99.5%` cache retention; `20/20` real-repositories `--strict` green). Two narrow residual notes: nested subdirectory `.gitignore` on synthetic `byGit` paths, and inherent C++ out-of-line `ns::free_fn()` vs. `Class::method()` ambiguity.
   - **Nested-repository files under `history` head-check:** treat nested-repo paths recorded by a commit as `"not compared"` in `workingTreeAtHead` so `history` does not stop on them.
   - **`pack --scope` subset-cut verification:** keep behind the 7-site cut + planted-names byte tests before exposing scoped copy trimming.
4. **Reduce verification time below the 30-minute target** ([Dec 11](../AgentSessionHistory/2026/12/2026-12-11/2026-12-11.1.record.md#L1214)): profile WebGL across passes (`36–39 min` recently). On Windows ([proven on Windows](../../docs/internal-tooling.md#proven-on-windows)), both browsers still refused five long paths while the CLI handled all 59.
5. **World Map authoring, confirmations and the evidence behind each board piece:**
   - [The system alone is a valid destination](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-23); keep deployment-host requests, duplicate targets, [both transport declarations](../AgentSessionHistory/2026/12/2026-12-13/Research/door-meaning/repair/README.md), and [separate branch, badges and alignment](../AgentSessionHistory/2026/12/2026-12-15/Research/relations/README.md).
   - Test [the repo board](../../board.md) with fresh readers (what contacts the network, what is bundled, which claims come from the board author). Try author summaries, external links, cross-scan confirmations (with four detached reasons and update-all), and revisit the ten faults from road-following.
6. **2D & 3D remaining polish and large-scale responsiveness:**
   - **2D:** narrow-folder fold-back control and closed-directory padding; returning-cycle wire legibility zoomed out; small misread signs (scrubber first button, arrow chip on symbol rows); remaining Dec 3 visual debt (`design-audit.ts` one-helper check, stale band filters, Internals-over-"+8 symbols"); mobile/touch pass; built-on layer first rung (package dependencies view).
   - **3D & perspective motion:** compare the [proposed window pull](../AgentSessionHistory/2026/12/2026-12-11/Research/unifying-2d-3d-flow-projections/README.md) separately; tighten the 90 ms chamber-sync throttle, damp wobble on multi-file reveals, make documents-only bubbles open into selectable spheres, and recheck [connected programs](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/README.md) at scale (opening 1,089 files took 27 s).
   - **Room vs. estate physics:** separate room simulations drop 8 project links; whole-estate solving stretches internal links by 39% — compare on a larger system before choosing a rule.
7. **Polyglot readers, real-corpus blind spots & workshop housekeeping:** promote [field-types probe](../AgentSessionHistory/2026/12/2026-12-16/Probes/field-types/README.md) (`0` wrong / `2,251` new cross-file row refs); render `documentation`/`documentedBy` author-word links + Rustdoc; retire `scip-dotnet` onto single Roslyn oracle; recheck the 3 estate misses after inline `.svc` extraction; 4 real-corpus blind spots (utPLSQL `.pks`/`.pkb`, DNN `.SqlDataProvider`, mojoPortal `.config` SQL, DNN `.vb`) + `.ascx`/`.razor`/`.slnx` served sample; privacy-safe scan report; Ruby parser oracle; History rungs 2 & 3 in 2D; fix `tsx`/`tsc` worktree resolution; sparse no-pictures SlopCop; audit 13 parked legacy branches; Windows schedule on 20-corpus standing proof; Dec 8 small dead-code smells (`slopcop/check-*.ts`, `categorizeMarkdownPath`, `#circuit-viewport`).

## Open with the owner

### Crystallized Waffling & Unresolved Design Fault Lines

[The owner’s nineteen recurring design tensions](../AgentSessionHistory/2026/11/2026-11-29/Research/fault-lines/README.md) challenge every choice (*“They are things which should haunt us”*, Dec 3).

1. **Open / Close / Pin & Reversibility** _(Fault lines 3 & 4)_: Link Format 4 (`v/scan/ask/start/look`) and Back-on-`ask+start` vs. Undo-on-authored-edits landed Dec 16; still open for the owner’s eye is unifying 2D inspect-first click vs. 3D pin-on-click, whether camera/zoom ever travels with `"Include how I arranged it"`, and **empty-ground mouse-drag alignment** ([Dec 17 Turn 4](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z): owner called **Option A** — left-pan everywhere, right/Shift-orbit — *"okay"*, while warning that *"do more panning than rotating"* has practical layout consequences and 3D may ultimately benefit more from rotation than panning; revisit if a winning 3D layout proves orbit-first).
2. **First visits & replacement copies:** With one empty building on blank launch, a 1-piece `From: .` board on lone scans, and [isolated separate copies](../AgentSessionHistory/2026/12/2026-12-13/Research/copies/README.md), verify what two tabs at the same address and a replacement scan should retain.
3. **2D ↔ 3D Semantic & Visual Equivalence** _(Fault lines 11 & 14)_:
   - **Tilt continuity vs. separate Isolate board:** Dec 16 treats 2D as a separate printer-friendly Isolate board keeping `Whole` for WebGL-off fallback ([wave2-spec](../AgentSessionHistory/2026/12/2026-12-16/Research/grand-unification/wave2-spec.md#5-the-isolate-board-2d-cards)). Confirm by eye whether dropping cloud-to-folder-outline continuity as a pass mark ([Dec 13 Turn 15](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-15) vs. [Turn 18](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-18) and [Dec 16 Turn 12](../AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md#turn-12-2026-12-16t004944z)) is the right trade, and whether `Paper` becomes print-only ([Dec 15 Turn 27](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-27-2026-12-15t160044z)).
   - **Role colours vs. kind colours across scales:** 3D spheres carry kind, wires are neutral; test whether only selected ends carry role colours across all views.
   - **Cross-archetype `{X}-Backed` rings outer boundary** (2026-12-07 Turn 2): test on a real Unity project before extending beyond `Test-backed` / `Documented`.
   - **Light through windows & optical defocus:** [Wave 1](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification/README.md) & [Wave 2](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave2/README.md) settled **`Clear glass` + restrained Turn 17 bounce (`< ~0.35`, `0` blind FP)** as default (`0` FBO bytes) and **empirically rejected `"dof-pure"`** (48 frames: full-brightness blurred neighbors out-shout the crisp subject), keeping `Frost` and Dimmed `Dual-Kawase DoF` optional; still open: carrying continuous doorway crossing from `Crossing.html` into live WebGL/World Map (`Exits`, `threshold`).
   - **Pointer rest & connection-type toggles:** consistent hover-rest feel across 2D, 3D, and World Map; whether connection subtypes also belong in `#frame-key` alongside segmented File types, card detail, and Palette.
4. **World Map Authorship, Scale & Uncertain Connections** _(Fault lines 6 & 8)_:
   - **System sizing & shadows:** keep distinct authored shapes ([Dec 13 Turn 21](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-21)), shadows, and measurement-driven interiors ([Turn 18](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-18), [Turn 20](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-20)); open how to size a repo with no visible offers beside a no-source service and which openings admit light when only some have callers.
   - **Dashed direction, neighbour framing & one-way doors:** what moves for a return on World Map roads ([evidence](../AgentSessionHistory/2026/11/2026-11-21/Probes/line-direction/README.md)); live eye check on multi-pin hop trails (`framePinSubjects()`); distinguishing a known exchange from an unknown return across an opaque window; `Way Down` default when opening a whole folder; World Map reset & top-down cube icon.
   - **What a door means & who vouches:** [Dec 13 Turn 22](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-22) fault line extending authored vs. computed boards — test `Serves` / `Offers` / `Exposes`, hand-written `[ServiceContract]` doors (2026-12-04 Turn 3), Knowledge Center boundary confirmations, and distinguishing author claims, scanned refs, deployed services, and observed traffic ([Dec 11](../AgentSessionHistory/2026/12/2026-12-11/2026-12-11.1.record.md#L1044)).
   - **Host-wrapping semantic overloading & replicated stacks (`Dec 16 Turn 18`):** Collapsing co-hosted primitives under Ticket T5 struggled when wrapping an Azure Resource Group vs. an on-prem logical server overloaded one wrapper with two distinct meanings (keep uncommitted unless wrapper form preserves boundary `Kind`); test stepped 3D geometry vs. billboarding for replicated-primitive stacks behind load balancers against [Sept 30 Turn 31](../AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-31) orbit disorientation.
5. **2D Layout, Card & Accessibility Micro-Forks:**
   - Row control spacing (`21 px` vs. WCAG 2.5.8 `24 px`) and whether WCAG 2.2 AA is a hard release gate or strong bonus.
   - Open 2D trials (`Framing`, `Step`, `Direction Marks`, [footer actions](../../docs/design-system/interaction-and-accessibility.md#111-ours-and-theirs)); one collapse pill vs. two on expanded cards; `Internals` IDE handoff trigger; file-level `"I eat the whole file"` pins vs. flow pins; amber 3D backward-wire cue; manual Mirror over an active path.
   - Settle six small visual questions holistically via blind playtests rather than piecemeal (2026-11-18 Turn 13).
6. **3D Local Map & Tuning Forks:**
   - **Silhouette cues:** compare fine rim, apparent size, and branching ([incoming](../AgentSessionHistory/2026/12/2026-12-15/Probes/incoming/README.md)); leave window peeks on the World Map open.
   - **Borderline Tuning levers:** retire only when permutations win *"by a mile"* (2026-12-07 Turn 2); still open: `Settle Hold` (`0.02`), Nov 25 swept forces, and Oct 29 tuning-axes question.
   - **Display-switch / history-scrub lerp coupling** (2026-12-03 Turn 3), zero-hop neighbour opacity (`~0.6`), `Hand` orientation at scale, backing marks inside bubbles, first-pin auto-framing, and T3 Code 3D owner review.
7. **History, Engine, Delivery & Process Forks:**
   - **[Historian discrepancy detection](../AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-27):** test whether the next Historian catches a consequential discrepancy unprompted ([one-scan](chapters/one-scan.md#which-claim-deserved-another-look)).
   - **History:** missing scans, unborn/removed files, off-range ticks, change magnitude, 2D renames, changes inside closed boxes, diff return, dimmed text contrast, and matching caller histories across systems.
   - **Engine & delivery:** C/C++ definition-use edges beyond `#include` (15 compiler edges); submodule scanning when git distrusts owner; `exclude` glob semantics (`**/x/**`, `?`); TS string image refs; asset/doc-heavy repo benchmark; `dist/maps/<folder>/` target; Edge `file://` folder-handle persistence; `PRESS_BOUND` 500 ms at scale; GPU 3D clock bounds; Philosophy pillars 2 & 3 wording and remaining [11 agent rulings](../AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md#the-owners-forks).

### Waiting only on the owner's eye (landed / in flight)

- **December 17 (`day/2026-12-17`):** Backfilled `880` verbatim visible root replies across 14 late-2026 Antigravity records (`1,093/1,093`); closed all 6 pinned `it.fails` left-out reader leaks (`20/20` real repositories `--strict`); shipped Hybrid 3D layout (upper-arc Structure root packing + Flow seeding/vertical hinge, retiring temporary experiment flags), unified Option A pan-first drag (`rotateSpeed = 0.6`, secondary/modifier drag & `< 8 CSS px` isolate grab guards), `LayoutPoseMemory` (restoring camera + settled node positions across `Structure ↔ Flow`), `selectSecondaryFlowLandmarks` (top-4 detached `>= 25`-file groups shared by framing and labelling), projected-silhouette focused directional `□`/`○` endpoints, mixed-community dashed pills + connections glyph, wire-crossing label hysteresis, subdued resting wall apertures & hover-only doorway light shafts, removed `computeClusterFootprints` floor blobs (keeping bounded `32×32` optical-depth `computeContactShadows`), smooth displayed-bounds easing, outer-skin projected-area fill attenuation, cross-system `retainLocalHeld` + zoomed-roof pan-only (`shouldPanOnlyOnCanvasPin`), World Map wheel-in removal & capped underside strands (`8`), `+ Add another folder` hover-card clearance, World Map PDF `Type3: 0` halos, light-World shell chrome & light Knowledge Center drawer, Firefox-only `@supports (-moz-orient: inline)` scrollbar fallback so Chromium renders custom `7 px` scrollbars, Paper 3D border/wire contrast, dark World Map lifted contrast, Scanner home emblem/trust card polish, and `390×844` mobile `44 px` scrollable toolbars with right-edge fades.
- **December 16 (`day/2026-12-16`):** Single-frame shell, empty-launch building, contested-press 3D shell picker, `branch-badge`, plain-English wire panel (`Go to <target>`, `One at a time`, `‹` `›`, `Show all`, disambiguated qualifiers retained during stepping), stationary Compare, browser-native **`Export to PDF`** for both 2D sheets & World Map (Monochrome/Color + Arch D poster presets), Link Format 4 Arrival/Share, **`Clear glass` + Turn 17 bounce** default (`dof-pure` rejected), **World Map `L0–L3` LOD**, 3D-surface orbit pivot, grouped unmatched wall capsule (`>= 4`), directional slices, region links, live `420 ms` / `380 ms` doorway/building portal crossings, truly cross-scale Pin Tray `Clear all`, standalone HTML `sampleRoots` + bundled Markdown + opaque-origin Teams sandbox parity, `+ Add another folder` scanner lot, **3D In-Place Interior Peek** with cursor-directed wheel zoom, pooled dwell-gated peek wires, stationary Reader-clear docked Pin & dwell-locked diagonal return (`0.00 px` across `209/209` samples), and hosted Knowledge Center **`Walkthroughs`** ([Wave 2B-2](../AgentSessionHistory/2026/12/2026-12-16/Probes/wave2b2-visuals/README.md) · [Wave 1](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification/README.md) · [Wave 2](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave2/README.md) · [Wave 3](../AgentSessionHistory/2026/12/2026-12-16/Probes/visual-unification-wave3/README.md)).
- **December 11–15:** Dark local map default with optional `Paper` ([Dec 15 Turn 27](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-27-2026-12-15t160044z)); 2D Flow folder-open cancel, 3D orbit tracking, two-line URI door tooltips, World Map reset/top-down cube icon, 2D exit portals/conduits/flow pulses/clamped Mirror glide, `Settle Hold` (`0.02`), and Reader full `Public Symbols` + Option 1 truncation doors.

---

## The product, philosophy and fault lines

[What were we trying to maximise?](chapters/one-scan.md#what-were-we-trying-to-maximise) · [design philosophy](../../docs/design-philosophy.md). Before 1.0, avoid compatibility shims ([Dec 6 Turn 11](../AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-11)); pull requests start at 1.0.

## The 2D Local Map

[Decisions](evidence/decisions.md#the-2d-local-map) · [2D spec](../../docs/architecture/explorer-2d-local-map.md). Tap opens text; scrolling stays inside 2D ([ranked next work](#ranked-next-work)). See [behind-card proposals](ideas.md#the-2d-local-map).

### Pins, clicks, search, and paths

[Decisions](evidence/decisions.md#pins-clicks-search-and-paths). Check file paths and named rows separately; verify every hop where evidence precision changes.

### The card, its box, its rows, and its text

[Card and row choices](evidence/decisions.md#the-card-its-box-its-rows-and-its-text) · [pins and tray](evidence/decisions.md#pins-clicks-search-and-paths). Keep adjacent controls separately tappable.

### Reading on the map and the Detail Panel made unnecessary

[Reader requirements](evidence/decisions.md#reading-on-the-map-and-the-detail-panel-made-unnecessary). Preserve text selection, linking, and in-motion inspection before retiring the Detail Panel.

### The 2D map's cost

[Rejected breakpoints & measurements](evidence/decisions.md#the-2d-maps-cost). Compare cold opening with deliberate crops.

## The 3D Local Map

[Decisions](evidence/decisions.md#the-3d-local-map) · [3D spec](../../docs/architecture/explorer-3d-local-map.md). Test folders where connected groups cross directory boundaries.

### What it shows: discovery, groups, and hops

[Discovery scope](evidence/decisions.md#what-it-shows-discovery-groups-and-hops). Verify readers can reach files outside the connected group (Knowledge Center doors / `Whole`).

### Forces, motion, and rest

[Decisions & rejected trials](evidence/decisions.md#forces-motion-and-rest) · [folder-open hold](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/contracts/README.md) · [connected-group settle](../AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/settling/README.md). Display-filter jump remains open.

## Colour and the key

[Palettes and roles](evidence/decisions.md#colour-and-the-key) · [backing and fixed signals](../AgentSessionHistory/2026/12/2026-12-12/Probes/colour-roles/README.md). Owner left the square mark open ([Dec 15 Turn 33](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-33-2026-12-15t164751z)); prefer cross-scale meanings ([Turn 34](../AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-34-2026-12-15t171407z)).

## The history: change over time

[Decisions](evidence/decisions.md#the-history-change-over-time). Test following a pinned file through a rename by scrubbing and playback.

## The World Map and boards

[Decisions](evidence/decisions.md#the-world-map-and-boards). Verify readers can distinguish sample openings from scanner openings on `board.md`.

## First visit, delivery and sharing

[Decisions](evidence/decisions.md#first-visit-delivery-and-sharing). Link Format 4 (`v: 4`) separates `ask` from opt-in `look` (`"Include how I arranged it"`).

## Engine and docs

[Decisions](evidence/decisions.md#engine-and-docs) · [stored form](../../docs/architecture/stored-form.md). Use [the Tidepool guide](../../tests/integration/programs/typescript/tidepool/docs/creatures.md#L5) for the [Markdown image link](../AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-3) case.

## Verification, testing and workspace operations

[Local checks](../../AGENTS.md#working-environment-and-checks) · [tooling](../../docs/internal-tooling.md) · [parity](../../docs/parity.md) · [integration tests](../../docs/architecture/testing-integration-architecture.md) · [archive upkeep](../AgentSessionHistory/README.md).

- Run `npm run proof:real-repositories -- --strict` before landing reader changes ([reading](chapters/reading.md#could-a-public-project-stand-in-for-a-private-one)); type-check specs with `npx tsc -p tests/tsconfig.json`; check `force-graph-drag` on picking edits; keep performance alarms on real fixtures.
- Review [container setup](../../.devcontainer/post-create.sh#L14-L27) against [2026-02-03](../AgentSessionHistory/2026/02/Summarized/2026-02-03.2.SUMMARIZED.md#which-directory-did-the-extension-trust) (whether Git wildcard is still needed).
- Use the Linux volume; never use repo root as Playwright `testDir`; scope GPU to WebGL (enabling everywhere broke 3 2D tests); a 16-frame sheet missed a 16 px dip in a blind trial. Keep Git LFS out and defer PNG recompression until 4 GiB (repo weight study: 1,443 MiB, 85% media; squashing breaks 1,946 references).

## Small questions never answered

- 2D edge sign ("the weird vignette"); unpinned card muting a self-only row ([Nov 2 Turn 14](../AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-14)); first 3D frame auto-centering once calm (2026-10-22); 12-segment spheres (2026-10-30); 3D membership lines at rest; [self-reference selection](ideas.md#the-2d-local-map); offscreen card skipping on GPU; open pin tray overlapping right of 2D map & indented ancestor popover (2026-10-14); unconfirmed 3D unpin galaxy return (2026-10-20); Reset Zoom meaning, T8 board-piece zoom, Centre motion, and walk-through rotation.
