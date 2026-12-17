# Team Brief & Experiments for December 17, 2026

*Distilled from the [December 16 retrospective](../retrospective/README.md), Owner [Turn 30](../../2026-12-16.1.record.md#turn-30-2026-12-16t224848z) and [Turn 32](../../2026-12-16.1.record.md#turn-32-2026-12-16t232024z), and [direction.md](../../../../../../Memory/direction.md). Do not inherit yesterday's temporary browser or merge authority automatically — re-check CLI quotas, workspace state, and open owner forks first.*

---

## 1. Explicit Mandate: Freedom for Radical Change (With Alignment Guardrails)

December 16 was deliberately convergent and incremental: it locked down the shared substrate (10-form read-only `gitRunner.ts`, single `publishedCopy.ts` gate, Layout v5 non-positional addresses, history v4, `HeldList`, Link Format 4, 2-verdict / 8-stop `stops.ts`, `10,480×` door-indexed `deriveEstateGraph`, standalone 5-verb CLI, opaque-origin sandbox guards, live doorway crossings, World Map surface orbit pivot & browser-native PDF export, and stationary 3D peek-pin interaction).

In [Turn 32](../../2026-12-16.1.record.md#turn-32-2026-12-16t232024z), the owner explicitly granted **permission to think bigger and propose radical visual or architectural departures** on December 17 — *not* just incremental guardrail tuning — whenever a departure better serves the cumulative vision and needs. Two prime drawing-board candidates surfaced by December 16's data:

1. **The 3D Local Map's navigation & overlay grammar** (`#1` grief volume: `181/632` turns, `28.6%`, `1,313` tagged files): Dec 16 required five stacked guardrails (`preferredSides`, `reservedRightEdge`, `dockSpatialAccessory`, `resolveActivePeekTarget`, `.force-graph-actions` suppression + `nearPeekPin` graze discard) to stop a floating 2D HTML Pin button from fleeing a moving mouse over a 3D sphere pile. Ask: *What if 3D stops floating transient DOM buttons over spheres altogether — moving reading/pinning into a calmer anchored frame, or changing how zoomed-in folders present contents?*
2. **Three separate renderers & the World ↔ Local seam** (`World Map` is `#1` grief rate: `61/204` turns, `29.9%`, `1,275` tagged files): SVG World Map, Three.js 3D Local Map, and DOM/SVG 2D Local Map drove almost every crossing, contrast, legend, and gesture seam. Ask: *What genuinely collapses into one coherent engine or continuous scale, and what genuinely belongs as a distinct surface (like the printable 2D Isolate table)?*

**Alignment guardrails for radical bets:**
- Prototype in isolated standalone HTMLs / `Probes/` first — **never silently overwrite shipping `main`** before the owner's eye sees it.
- Check the [Rejection Ledger](../rejection-ledger/README.md), [Clean-Slate comparison](../clean-slate/README.md), and the new **Visual Trajectory** plates (Section 3) so a "radical" prototype does not accidentally repeat an already-rejected November/December trial (such as dropping spatial landscapes for flat text outliners or hiding ugly architecture).
- State plainly **which design value wins and which pays**, and run the prototype through the **two-operator test** (Section 4) before investing in full integration.

---

## 2. Recommended Team Roster (Check Quotas First)

Shrink from 7–9 ad-hoc sessions to **4–5 standing peers** with crisp authority boundaries, plus **disposable fresh readers** for media and novelty:

| Role | Model & Harness | Ownership & Guardrails |
| --- | --- | --- |
| **Root** | Gemini 4 Neon XHigh (Antigravity) | Scope, **5-line interface locks** before parallel edits, integration, single authoritative gate, commits (never `git push`), verbatim record (via [visible-messages.mjs](../../../../../../scripts/visible-messages.mjs) — never hand-summarized). **Keep context text-only (or `<= 1 MB` crops).** |
| **Text Historian & Memory Dev** | Gemini 4 Neon XHigh (Antigravity) | **100% text-only** (never load multi-MB images/video into this context!). Archive/copy checks, Memory pruning (`owner.md` `35.5 KB` and `decisions.md` `34.4 KB` need headroom, not more appending), and archive tooling (including building the metadata-only visual catalog). |
| **Visual Lead & Mouse-Only Operator** | GPT-6.3 Astra XHigh (Codex CLI) | Visual/spatial/motion design authority + **humanlike exploratory mouse-only proxy**. Keeps authority to build and show the owner a playable dissenting alternative. Also leads **Visual Historian** curation when Codex quota allows (immune to Antigravity's 24 MiB cap). |
| **Domain Builders (1–2)** | Gemini 4 Neon XHigh (Antigravity) | Disjoint file ownership (e.g. *World Map / Persistence / CLI* and *Local Map 2D / 3D / Shell*). Lock a 5-line TS interface (types + who owns `undefined`) before fanning out; inspect read-only callers before handback. |
| **Premise, Architecture & Security** *(when quota allows)* | Claude Fable 5.2 XHigh (Claude Code CLI) | **Save quota strictly for premise flips, radical architecture cuts, and hostile-input security/privacy audits** (e.g. the 6 pinned `it.fails` left-out reader leaks). Do **not** spend Fable quota on bulk E2E migrations or routine plumbing. |
| **Disposable Split-Lens & Blind Readers** | Fresh `research` subagents / zero-bleed CLIs | One focused lens (`<= 10–12 MB` media per subagent) or one neutral blind-probe condition, then terminate. Never brief them on the builder's diagnosis or target control. |

**Preserve one capture helper:** Keep one tiny, reviewed capture helper (local server, pointer cue, VP8 recorder, header/decode check, launcher link check) plus small per-journey recipes so Astra does not spend `2,700+ s` across `94` browser-lane holds rebuilding scaffolding after scratch cleanup.

---

## 3. New Role / Artifact: Visual Historian & Visual Trajectory Library

The archive holds **6,926 media files / 1,488.93 MiB** across 72 days (`2026-09-27` to `2026-12-16`) — `~62×` Antigravity's `24 MiB` cap. Do **not** pile visual browsing onto the Text Historian.

1. **Step 1 (Text Historian, zero pixels):** Add a lightweight script generating a text metadata index (`path, date, view tag, dimensions, bytes, .webm codec, README caption`) across `AgentSessionHistory/` so every peer can search visually dated captures without loading bytes.
2. **Step 2 (Visual Historian — Astra / Codex CLI + disposable single-plate Neon readers):** Stitch `6–10` dated captures of *one canonical specimen* into a single downsampled `~1–2 MB` JPEG chronological plate, paired with one plain-Markdown ledger (`Visual-Trajectory.md`: *Date · Plate · What we tried · Owner's exact reaction · What the model missed · Kept vs. Retired*). Build in grief-rate priority order:
   1. **3D Local Map** (resting & hover lighting/shell evolution, `client · 25` and whole repo)
   2. **World Map** (Payments estate, labels, doorway crossings, and phone framing)
   3. **2D Local Map** (zoom & card-density evolution, `PaymentsController.cs`)
   4. **Shell / Empty Launch / Print / Paper**

---

## 4. Two Concrete Experiments to Run Tomorrow

### Experiment A — Two-Operator Dual-Lane Test (`Astra`)
Give **two independent operators** the exact same start and plain-English outcome (for example: *"Show me which files use this payment setting, read one, then keep it beside the original"*):
- **Operator 1 (Astra):** screen and mouse **only** (no search, no shortcuts, no selectors, no injected target names, no camera reset, no solution hint). Record the intended pixel *before* moving and save the first wrong turn.
- **Operator 2 (text-centric agent):** search, shortcuts, panels, and CLI allowed.

Neither sees the other's run or the implementation. Compare: first wrong turns, times the original subject disappears, mistaken targets, recoveries, and the claim each thinks the map proves. Record the shortest *successful* route only after first attempts. Swap roles on a second unfamiliar task to separate tool effects from operator effects. Have one builder watch the failures before proposing a fix.

### Experiment B — 5-Line Interface Lock + Split-Lens Visual Review (`Link Format 4`)
Before any parallel build across a shared seam, paste a 5-line TS interface contract (including exact `undefined`/fallback ownership) into every affected brief. On visual sign-off, run **Astra** on the full exploratory mouse journey, plus **3 disposable fresh `research` subagents** (`<= 10–12 MB` each) given one dedicated lens each (*Crossing & PDF*, *Standalone & Mobile*, *3D Motion & Zoom*) instead of six hydrated peers watching the same full reel.

---

## 5. Open Decisions & First Checks Waiting for December 17

1. **Open owner fork — empty-ground mouse-drag alignment (do NOT silently flip):**
   - **Option A (Astra's recommendation):** Left-drag = pan everywhere (2D, 3D, World Map); Right/Shift-drag = orbit in both 3D and World Map. *(Historian confirmed zero archival veto; owner locked drag-right = rotate-left and drag-down = camera-rises, not left-button orbit.)*
   - **Option B:** Left-drag = orbit in both 3D and World Map (2D stays left-drag pan).
   - **Option C:** Keep current mixed defaults (2D & World Map left-pan, 3D left-orbit).
2. **Wave 3 fresh-lens polish backlog** (full list in [visual-unification-wave3/README.md](../../Probes/visual-unification-wave3/README.md#pre-existing--polish-findings-logged-for-december-17-not-regressions)): `gateway` card `scrollTop` reset on filter switch, doubled Skia/PDF text-layer glyphs from `paint-order: stroke`, pre-existing `wire-answers.ts` `<select>` reversed `→` / dangling `·`, Pin Tray `18` count & hiding empty disabled `Clear all`, `Day` vs. `Night` low contrast on dark `Graphite vivid`, `Scanner.html` landing halo, sticky Knowledge Center header, and `390 × 844` header stacking / touch target sizes.
3. **Host-side raw Antigravity log diff (only if owner asks):** `5/13` late-2026 Antigravity records had third-person root-reply condensation (`12-05`, `12-06`, `12-08`, `12-10` early, `12-16` late) plus `12-12`'s 3 handoff turns. Also confirm whether the owner wants `2026-12-16.1.record.md`'s condensed T15–T29 root replies backfilled via `visible-messages.mjs` or left with its honest `## Coverage` note.
4. **Top engineering debts:** 6 pinned `it.fails` left-out dotted/colon-path leaks (`tests/integration/live-docs/left-out-names.test.ts`), pruning `Memory/owner.md` and `Memory/evidence/decisions.md` away from the 36 KB ceiling, and scaled `50–200` piece continuous slow-mo zoom LOD stress testing.
