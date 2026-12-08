# `.mdmd/layer-3/architectural-decisions.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/architectural-decisions.mdmd.md`
- File Bytes: 370156
- Generated At: 2026-12-08T22:05:34.834Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Historical Architecture Decision Log (ADR Archive), current through 2026-12-07. This file preserves **why** architectural choices were made over time — it is not a live specification. For current shipped behavior, read the topic-scoped crystal specs under [Layer 2](../../../layer-2/design-system/design-system.mdmd.md) and Layer 3 ([Engine](../../../layer-3/live-documentation-engine.mdmd.md), [Pipeline](../../../layer-3/live-documentation-pipeline.mdmd.md), [Adapters](../../../layer-3/polyglot-adapters.mdmd.md), [Openings](../../../layer-3/openings.mdmd.md), [Stored Form](../../../layer-3/stored-form.mdmd.md), [Engine & Hosts](../../../layer-3/engine-and-hosts.mdmd.md), [Explorer Shell](../../../layer-3/explorer-shell.mdmd.md), [2D Local Map](../../../layer-3/explorer-2d-local-map.mdmd.md), [3D Local Map](../../../layer-3/explorer-3d-local-map.mdmd.md), [World Map](../../../layer-3/world-map.mdmd.md), [Change over Time](../../../layer-3/change-over-time.mdmd.md)). Dated entries retain their original wording and heading anchors; later entries and inline `_Superseded_` / `_Updated_` notes take precedence._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Architectural Decisions` {#symbol-architectural-decisions}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L1)

##### `Architectural Decisions` — Summary
_Historical Architecture Decision Log (ADR Archive), current through 2026-12-07. This file preserves **why** architectural choices were made over time — it is not a live specification. For current shipped behavior, read the topic-scoped crystal specs under Layer 2 and Layer 3 (Engine, Pipeline, Adapters, Openings, Stored Form, Engine & Hosts, Explorer Shell, 2D Local Map, 3D Local Map, World Map, Change over Time). Dated entries retain their original wording and heading anchors; later entries and inline `_Superseded_` / `_Updated_` notes take precedence._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L5)

#### `Authored (heading)` {#symbol-authored}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L12)

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L14)

##### `Purpose (heading)` — Summary
Record consequential architectural decisions made during Live Documentation's evolution in an ADR-light (Decision / Rationale / Alternatives Considered) format so contributors can trace **why** the system took its shape and which dead ends were already measured and rejected.

#### `Notes (heading)` {#symbol-notes}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L18)

#### `Topical Index` {#symbol-topical-index}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L24)

#### `Decisions` {#symbol-decisions}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L33)

#### `Diagnostic Architecture (Superseded 2026-02-18) (heading)` {#symbol-diagnostic-architecture-superseded-2026-02-18}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L35)

#### `Symbol Ingestion Strategy (Superseded; see "Link Sources") (heading)` {#symbol-symbol-ingestion-strategy-superseded-see-link-sources}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L40)

#### `Workspace Indexing & Change Detection (Superseded; see "Explorer Panel in the Editor") (heading)` {#symbol-workspace-indexing--change-detection-superseded-see-explorer-panel-in-the-editor}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L45)

#### `Link Establishment Strategy` {#symbol-link-establishment-strategy}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L50)

##### `Link Establishment Strategy` — Summary
_Superseded (2026-09-27): relationships come strictly from deterministic offline source analysis, never VS Code language providers; see Link Sources._

#### `Graph Rebuild & Freshness (Updated 2026-09-28) (heading)` {#symbol-graph-rebuild--freshness-updated-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L58)

##### `Graph Rebuild & Freshness (Updated 2026-09-28) (heading)` — Summary
_Direction updated (2026-12-06): Markdown remains the checked-in substrate today while the scanning page and stored-form commands run directly on `.fpk`; the committed direction is graduating `.fpk` to base substrate with Markdown exported on demand (see Stored Form)._

#### `Link Sources (Updated 2026-09-27) (heading)` {#symbol-link-sources-updated-2026-09-27}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L65)

##### `Link Sources (Updated 2026-09-27) (heading)` — Summary
_Updated (2026-10-16 through 2026-12-06): C, C++, PowerShell, SQL (T-SQL/PL-SQL/PostgreSQL/SQLite), ASP.NET markup/designers, manifests, and ASP.NET Minimal APIs now also have dedicated parsers/adapters; see Polyglot Adapters._

#### `Accuracy Measurement (Updated 2026-09-27) (heading)` {#symbol-accuracy-measurement-updated-2026-09-27}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L74)

#### `Edge Storage (Recorded 2026-09-27; in effect since 2026-01-12) (heading)` {#symbol-edge-storage-recorded-2026-09-27-in-effect-since-2026-01-12}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L87)

#### `The Live Doc Grammar (Recorded 2026-09-27) (heading)` {#symbol-the-live-doc-grammar-recorded-2026-09-27}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L93)

#### `The Derived Graph Index (Recorded 2026-09-28) (heading)` {#symbol-the-derived-graph-index-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L101)

##### `The Derived Graph Index (Recorded 2026-09-28) (heading)` — Summary
_Direction updated (2026-12-06): the graph now derives identically from either Markdown Live Docs or `.fpk` stored-form files, with `.fpk` set to graduate to base substrate; see Stored Form._

#### `Package Names (Recorded 2026-09-28) (heading)` {#symbol-package-names-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L111)

#### `Type References Resolve Home First (Recorded 2026-09-28) (heading)` {#symbol-type-references-resolve-home-first-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L116)

#### `Three Probes in Depth (Recorded 2026-09-28; findings, not decisions) (heading)` {#symbol-three-probes-in-depth-recorded-2026-09-28-findings-not-decisions}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L124)

#### `Openings and the Basis of an Edge (Recorded 2026-09-28) (heading)` {#symbol-openings-and-the-basis-of-an-edge-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L135)

#### `The Board Text: Two Nouns and a Legend (Recorded 2026-09-28) (heading)` {#symbol-the-board-text-two-nouns-and-a-legend-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L143)

#### `The World Map in the Explorer (Recorded 2026-09-28) (heading)` {#symbol-the-world-map-in-the-explorer-recorded-2026-09-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L152)

#### `The Inside of a Thing: the Folder Map (Recorded 2026-09-29) (heading)` {#symbol-the-inside-of-a-thing-the-folder-map-recorded-2026-09-29}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L161)

##### `The Inside of a Thing: the Folder Map (Recorded 2026-09-29) (heading)` — Summary
_Superseded (2026-10-05 through 2026-12-06): the temporary folder panel and separate Membrane Map were consolidated into the unified 2D Local Map, and World → Local entry is now handled by `way-down.ts` (World Map). Note on line below: the blue/green assignment quoted from the Sept 29 probe was inverted — offers = blue and uses = green in the default palette, and palette-chosen since 2026-12-02._

#### `Design Faults Under Test (Recorded 2026-09-29) (heading)` {#symbol-design-faults-under-test-recorded-2026-09-29}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L173)

#### `One Search at the Top, and a Path Starts at the Newest Pin (Recorded 2026-10-14) (heading)` {#symbol-one-search-at-the-top-and-a-path-starts-at-the-newest-pin-recorded-2026-10-14}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L180)

#### `Entry Points Are Written on the Entry, and What They Reach Is One Walk (Recorded 2026-10-15) (heading)` {#symbol-entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L187)

#### `C and C++ Read by the Grammar, the Include Rule Chosen by Measurement, and Discovery That Reads Every Suffix Anywhere (Recorded 2026-10-16) (heading)` {#symbol-c-and-c-read-by-the-grammar-the-include-rule-chosen-by-measurement-and-discovery-that-reads-every-suffix-anywhere-recorded-2026-10-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L195)

##### `C and C++ Read by the Grammar, the Include Rule Chosen by Measurement, and Discovery That Reads Every Suffix Anywhere (Recorded 2026-10-16) (heading)` — Summary
_Updated (2026-11-24 through 2026-12-06): pre-scan discovery now uses the unified evidence-based leave-out engine (`leaveOut.ts`, `.gitignore`/`.tfignore`, lockfiles, build outputs); see Live Documentation Pipeline and Engine and Hosts._

#### `PowerShell Read by a Grammar of Our Own, Measured Against PowerShell's Own Parser (Recorded 2026-10-16) (heading)` {#symbol-powershell-read-by-a-grammar-of-our-own-measured-against-powershells-own-parser-recorded-2026-10-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L206)

#### `The Local Map's Work Stays with the View, and the Wires Keep Their Elements (Recorded 2026-10-16) (heading)` {#symbol-the-local-maps-work-stays-with-the-view-and-the-wires-keep-their-elements-recorded-2026-10-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L218)

#### `An Asset Is a Binary File, by Its Content (Recorded 2026-10-16) (heading)` {#symbol-an-asset-is-a-binary-file-by-its-content-recorded-2026-10-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L225)

#### `The History Keeps Each Commit's Authored Words and Records Where They Link (Recorded 2026-10-20) (heading)` {#symbol-the-history-keeps-each-commits-authored-words-and-records-where-they-link-recorded-2026-10-20}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L232)

#### `Inspection, Pins and the Map Subject Are Separate (Recorded 2026-10-20) (heading)` {#symbol-inspection-pins-and-the-map-subject-are-separate-recorded-2026-10-20}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L239)

##### `Inspection, Pins and the Map Subject Are Separate (Recorded 2026-10-20) (heading)` — Summary
_Partially superseded (2026-11-05): in 2D, tapping a file or symbol name toggles its inline description while More → Inspect opens the evidence reader; 3D click pins. The standing open-close-pin fork is tracked in direction.md._

#### `The Explorer Reads Only Its Own Site, Held by Its Policy and a Browser Test (Recorded 2026-10-21) (heading)` {#symbol-the-explorer-reads-only-its-own-site-held-by-its-policy-and-a-browser-test-recorded-2026-10-21}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L248)

#### `No formatter for TypeScript, lint for correctness on ESLint 10, and the tsconfig off baseUrl and node10 (Recorded 2026-10-22) (heading)` {#symbol-no-formatter-for-typescript-lint-for-correctness-on-eslint-10-and-the-tsconfig-off-baseurl-and-node10-recorded-2026-10-22}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L257)

#### `Related documents run both ways: a doc's Cited By section is generated from the documents' own links (Recorded 2026-10-22) (heading)` {#symbol-related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L263)

##### `Related documents run both ways: a doc's Cited By section is generated from the documents' own links (Recorded 2026-10-22) (heading)` — Summary
_Updated (2026-12-06): `Show Citing Docs` and `Show Related Docs` unified into a single `Show Docs` Display checkbox (defaulting `true`), and `Citing Pull` was retired in the Bucket A Tuning cleanup; see Explorer Shell._

#### `Every File Gets a Live Doc but the Kinds Never Documented; Documents Are Linked, Not Documented (Recorded 2026-10-22) (heading)` {#symbol-every-file-gets-a-live-doc-but-the-kinds-never-documented-documents-are-linked-not-documented-recorded-2026-10-22}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L271)

#### `The 3D Picture Eases Until Still: One Motion Through a Conservative Field, Tethered to Where It Stood (Recorded 2026-10-21) (heading)` {#symbol-the-3d-picture-eases-until-still-one-motion-through-a-conservative-field-tethered-to-where-it-stood-recorded-2026-10-21}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L280)

##### `The 3D Picture Eases Until Still: One Motion Through a Conservative Field, Tethered to Where It Stood (Recorded 2026-10-21) (heading)` — Summary
_Updated (2026-10-28 through 2026-12-06): the direct Three.js renderer replaced D3 ticks (`forceGraphRenderer.ts`), repulsion defaults to Barnes-Hut 0.3, and shipped defaults moved to `gravity 0.015`, `settleHold 0.02`, `linkStrength 0.5`; see Explorer 3D Local Map. The account below preserves the October 21 milestone._

#### `The 3D Local Map Plays the History: a Scrubber of Major and Minor Ticks, a Step Panel, and Renames That Keep Their Objects (Recorded 2026-10-18) (heading)` {#symbol-the-3d-local-map-plays-the-history-a-scrubber-of-major-and-minor-ticks-a-step-panel-and-renames-that-keep-their-objects-recorded-2026-10-18}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L290)

##### `The 3D Local Map Plays the History: a Scrubber of Major and Minor Ticks, a Step Panel, and Renames That Keep Their Objects (Recorded 2026-10-18) (heading)` — Summary
_Updated (2026-11-19 through 2026-12-06): history playback now runs continuously across both 2D and 3D Local Maps (`live-docs-history/3` + `explorer-history-words/`), changed files highlight in solar gold, and the sidebar is named Knowledge Center; see Change over Time._

#### `A Change to What Is Shown Feeds the 3D Simulation by One Lever, the Update Energy (Recorded 2026-10-18) (heading)` {#symbol-a-change-to-what-is-shown-feeds-the-3d-simulation-by-one-lever-the-update-energy-recorded-2026-10-18}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L300)

##### `A Change to What Is Shown Feeds the 3D Simulation by One Lever, the Update Energy (Recorded 2026-10-18) (heading)` — Summary
_The one update path, the carry, the kept lines and the lever stand; how the lever acts does not: since 2026-10-21 it is the constant strength of the picture's own motion, not a share of D3's alpha, and its default is 1 ("The 3D Picture Eases Until Still", above)._

#### `A Repository's History Is a Sequence of Shapes Under One Lens, Read Through a Five-Operation Seam (Recorded 2026-10-18) (heading)` {#symbol-a-repositorys-history-is-a-sequence-of-shapes-under-one-lens-read-through-a-five-operation-seam-recorded-2026-10-18}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L312)

#### `The 3D Picture Has Gravity: a Restoring Force in Place of Held Hubs (Recorded 2026-10-17) (heading)` {#symbol-the-3d-picture-has-gravity-a-restoring-force-in-place-of-held-hubs-recorded-2026-10-17}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L321)

##### `The 3D Picture Has Gravity: a Restoring Force in Place of Held Hubs (Recorded 2026-10-17) (heading)` — Summary
_The force implementation and initial defaults below are historical. The owner chose gravity 0.01 and spring strength 0.25 on October 18; the October 21 motion replaced the cooling model. See the current Explorer tuning contract and remaining work._

#### `The Manifests of Rust, Python, Go and Maven Read as Live Docs, TOML by a Library (Recorded 2026-10-16) (heading)` {#symbol-the-manifests-of-rust-python-go-and-maven-read-as-live-docs-toml-by-a-library-recorded-2026-10-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L331)

#### `Clicks Pin What They Name, and the Subject Stays Where It Is (Recorded 2026-10-15) (heading)` {#symbol-clicks-pin-what-they-name-and-the-subject-stays-where-it-is-recorded-2026-10-15}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L338)

##### `Clicks Pin What They Name, and the Subject Stays Where It Is (Recorded 2026-10-15) (heading)` — Summary
_Click-to-pin was superseded on 2026-10-20 by “Inspection, Pins and the Map Subject Are Separate” above. Click inspects; the separate Pin control retains. The following records the earlier choice._

#### `One Walk Under the CLI and the Explorer, and a Destination Field That Offers Only What Connects (Recorded 2026-10-14) (heading)` {#symbol-one-walk-under-the-cli-and-the-explorer-and-a-destination-field-that-offers-only-what-connects-recorded-2026-10-14}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L347)

#### `The 3D Local Map Has Two Layouts: Analyzed Connections and Declared Structure (Recorded 2026-10-14) (heading)` {#symbol-the-3d-local-map-has-two-layouts-analyzed-connections-and-declared-structure-recorded-2026-10-14}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L354)

#### `Still Pictures Measured, and a Path Drawn Only in the Map's Direction (Recorded 2026-10-01) (heading)` {#symbol-still-pictures-measured-and-a-path-drawn-only-in-the-maps-direction-recorded-2026-10-01}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L361)

#### `The Native Views Are the Base (Recorded 2026-10-03, from the Codex session's records of 2026-10-02 and 03) (heading)` {#symbol-the-native-views-are-the-base-recorded-2026-10-03-from-the-codex-sessions-records-of-2026-10-02-and-03}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L370)

#### `The Corset's Laces Close on the Card, and a File's Own References Break Ties in Its Rows (Recorded 2026-10-06) (heading)` {#symbol-the-corsets-laces-close-on-the-card-and-a-files-own-references-break-ties-in-its-rows-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L378)

#### `The Placement Step, Exact by Network Simplex, Under the Owner's Reward (Recorded 2026-10-05) (heading)` {#symbol-the-placement-step-exact-by-network-simplex-under-the-owners-reward-recorded-2026-10-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L386)

#### `The Knowledge Sources Panel Says What the Graph Says, and No More (Recorded 2026-10-08) (heading)` {#symbol-the-knowledge-sources-panel-says-what-the-graph-says-and-no-more-recorded-2026-10-08}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L394)

##### `The Knowledge Sources Panel Says What the Graph Says, and No More (Recorded 2026-10-08) (heading)` — Summary
**Decision.** The panel is rendered from a pure module over the graph index (`sources-facts.ts`): the bundle's shape, the files most used and most using with how many of their symbols are named, the files and public symbols nothing references or only tests reference, whole and grouped, each file a button into the detail panel and each directory a door into the Local Map, and the panel's facts downloadable as JSON. The fixed thresholds that called a file a "potential barrel" or "heavily depended-upon", the cut list of "disconnected nodes", the tagline, the "How to Improve" text naming this repository's scripts, and the export's prose went. The owner named the panel's stale text "the biggest sore thumb to new users" (2026-10-07) and asked that the dead code sweep inform "what we want our software to be able to detect" (the record); its classes are the panel's sections.

#### `Dead Code Is Deleted on Sight, and a Barrel Offers What Is Imported Through It (Recorded 2026-10-08) (heading)` {#symbol-dead-code-is-deleted-on-sight-and-a-barrel-offers-what-is-imported-through-it-recorded-2026-10-08}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L400)

##### `Dead Code Is Deleted on Sight, and a Barrel Offers What Is Imported Through It (Recorded 2026-10-08) (heading)` — Summary
**Decision.** A file or symbol that nothing uses, in the code or in the record's intentions, is deleted in an ordinary commit without a question: the owner's word on 2026-10-08, "Please delete dead code. Why would we carry around dead code?", after the first dead code sweep (the record). The check is two-sided, the origin read for an intended use as well as the code for a programmatic one; the sweep's own proposal to delete the stale-mirror orphan script failed that check, since the generator preserves docs with authored content and the docs say to run the script for them. A barrel re-exports only what some file imports through it: `core.ts` went from 58 names to 24, `persistence/index.ts` from 20 to 9, `languages/index.ts` from 16 to 7, `bootstrap/index.ts` from 4 to 1, since the docs and the consumers both prefer a symbol's origin. One `escapeHtml` serves the client where twelve copies did.

#### `Directories Open and Close Inside the Local Map: Three States on One Scale (Recorded 2026-10-08) (heading)` {#symbol-directories-open-and-close-inside-the-local-map-three-states-on-one-scale-recorded-2026-10-08}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L406)

#### `The Membrane Rule Is a Lever of the Lab, and Its Measured Price Is Its Room (Recorded 2026-10-07) (heading)` {#symbol-the-membrane-rule-is-a-lever-of-the-lab-and-its-measured-price-is-its-room-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L413)

#### `A Membrane's Shape Is Priced: Evenness and Levelness as Levers of the Placement (Recorded 2026-10-07) (heading)` {#symbol-a-membranes-shape-is-priced-evenness-and-levelness-as-levers-of-the-placement-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L420)

#### `The Search's Patience Follows the Best Start Found, Two Starts Come Before the First Picture, and the Lab Walks the Wider Space (Recorded 2026-10-07) (heading)` {#symbol-the-searchs-patience-follows-the-best-start-found-two-starts-come-before-the-first-picture-and-the-lab-walks-the-wider-space-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L428)

##### `The Search's Patience Follows the Best Start Found, Two Starts Come Before the First Picture, and the Lab Walks the Wider Space (Recorded 2026-10-07) (heading)` — Summary
_Superseded (2026-11-30): first paint now tries 8 starts (`orderStarts = 8`) and continuing search requires `searchLeastGain = 0.1%`; see the 2026-11-30 entry._

#### `The Order Step Keeps Searching After the First Picture, and the Picture Moves to a Better One (Recorded 2026-10-07) (heading)` {#symbol-the-order-step-keeps-searching-after-the-first-picture-and-the-picture-moves-to-a-better-one-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L437)

#### `The Local Map Moves From One Arrangement to the Next, Holding the Card the Eye Is On (Recorded 2026-10-07) (heading)` {#symbol-the-local-map-moves-from-one-arrangement-to-the-next-holding-the-card-the-eye-is-on-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L444)

#### `The Laces Are Cut by the Card's Edge, as a Wire Behind It Would Be (Recorded 2026-10-07) (heading)` {#symbol-the-laces-are-cut-by-the-cards-edge-as-a-wire-behind-it-would-be-recorded-2026-10-07}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L451)

#### `The Laces Are Tuned by Eye, and the Hidden Middle Was Tried and Set Aside (Recorded 2026-10-06) (heading)` {#symbol-the-laces-are-tuned-by-eye-and-the-hidden-middle-was-tried-and-set-aside-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L458)

#### `The Order Step Restarts From Fixed Starts, and the Cheapest Picture Wins (Recorded 2026-10-06) (heading)` {#symbol-the-order-step-restarts-from-fixed-starts-and-the-cheapest-picture-wins-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L465)

#### `The Layout Lab: the Page's Layout Run Headless Over a Capture of the Page (Recorded 2026-10-06) (heading)` {#symbol-the-layout-lab-the-pages-layout-run-headless-over-a-capture-of-the-page-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L472)

#### `The Local Map's Scene Is One Pure Model With Two Measurers (Recorded 2026-10-06) (heading)` {#symbol-the-local-maps-scene-is-one-pure-model-with-two-measurers-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L479)

#### `Columns by the Fewest Spans, Not by Longest-Chain Depth (Recorded 2026-10-06) (heading)` {#symbol-columns-by-the-fewest-spans-not-by-longest-chain-depth-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L486)

#### `A Directory Is a Membrane: One Segment per Column, Joined Through the Gutters (Recorded 2026-10-06) (heading)` {#symbol-a-directory-is-a-membrane-one-segment-per-column-joined-through-the-gutters-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L493)

#### `A Lane Is a Box of Free Slots (Recorded 2026-10-06) (heading)` {#symbol-a-lane-is-a-box-of-free-slots-recorded-2026-10-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L500)

#### `A Card's Rows Stand Where Their Wires Lead, With Two Fixed Orders on Offer (Recorded 2026-10-05) (heading)` {#symbol-a-cards-rows-stand-where-their-wires-lead-with-two-fixed-orders-on-offer-recorded-2026-10-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L507)

#### `Bundles by Offering Pin, Lanes Hosted by the Directory That Holds an End (Recorded 2026-10-05) (heading)` {#symbol-bundles-by-offering-pin-lanes-hosted-by-the-directory-that-holds-an-end-recorded-2026-10-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L515)

#### `The Local Map's Many-File Layout: Ordered, Threaded, Honest About Cycles (Recorded 2026-10-05) (heading)` {#symbol-the-local-maps-many-file-layout-ordered-threaded-honest-about-cycles-recorded-2026-10-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L522)

##### `The Local Map's Many-File Layout: Ordered, Threaded, Honest About Cycles (Recorded 2026-10-05) (heading)` — Summary
_Updated (2026-10-05 through 2026-12-06): Network Simplex placement, bundles, `HUB_LIMIT = 48` folding, Option 1 hip pins, and Structure/Flow modes replaced this initial barycenter-only build; see Explorer 2D Local Map._

#### `AGENTS.md Holds Only What Is Always True (Recorded 2026-10-03) (heading)` {#symbol-agentsmd-holds-only-what-is-always-true-recorded-2026-10-03}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L532)

#### `Generator Gaps Noted by Earlier Specs (Recorded 2026-09-27; unprioritised) (heading)` {#symbol-generator-gaps-noted-by-earlier-specs-recorded-2026-09-27-unprioritised}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L537)

##### `Generator Gaps Noted by Earlier Specs (Recorded 2026-09-27; unprioritised) (heading)` — Summary
Requirements written in 2025 and never implemented, kept as observations rather than commitments:

#### `Related Documentation Bridge (Recorded 2026-09-27; in effect since 2026-01-06) (heading)` {#symbol-related-documentation-bridge-recorded-2026-09-27-in-effect-since-2026-01-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L549)

#### `Explorer Panel in the Editor (Recorded 2026-09-27) (heading)` {#symbol-explorer-panel-in-the-editor-recorded-2026-09-27}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L555)

#### `Testing Approach (Updated 2026-09-27) (heading)` {#symbol-testing-approach-updated-2026-09-27}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L560)

##### `Testing Approach (Updated 2026-09-27) (heading)` — Summary
_Updated (2026-11-18 through 2026-12-06): `vitest.config.ts` now defines three projects (`unit`, `unit-serial`, and `integration` including `tests/page-scan/`); see Integration Testing._

#### `Explorer Remediation Starts with Usable Results and Orientation (Recorded 2026-10-23) (heading)` {#symbol-explorer-remediation-starts-with-usable-results-and-orientation-recorded-2026-10-23}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L569)

#### `The 3D Picture Enters in Pieces, Nearest the Subject First (Recorded 2026-10-28) (heading)` {#symbol-the-3d-picture-enters-in-pieces-nearest-the-subject-first-recorded-2026-10-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L576)

#### `The 3D Field's Repulsion Is Approximated by Default, the Exact Sum Kept as the Oracle (Recorded 2026-10-28) (heading)` {#symbol-the-3d-fields-repulsion-is-approximated-by-default-the-exact-sum-kept-as-the-oracle-recorded-2026-10-28}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L583)

#### `The 3D Map's Scope Is One Grammar: Local, Whole and the Archipelago of Seeds (Recorded 2026-11-02) (heading)` {#symbol-the-3d-maps-scope-is-one-grammar-local-whole-and-the-archipelago-of-seeds-recorded-2026-11-02}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L590)

##### `The 3D Map's Scope Is One Grammar: Local, Whole and the Archipelago of Seeds (Recorded 2026-11-02) (heading)` — Summary
_Updated (2026-11-24 through 2026-12-06): 3D now defaults to `Structure` with `0 hops` discovery, frosted-marble veiled membranes (`DRAWN_FILES = 4096`), and Scan-root Leiden communities in `Flow`; Knowledge Sources was renamed to Knowledge Center; see Explorer 3D Local Map._

#### `A Ring Says a Sphere Has More Behind It (Recorded 2026-11-02) (heading)` {#symbol-a-ring-says-a-sphere-has-more-behind-it-recorded-2026-11-02}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L601)

#### `Descriptions Open on a Tap, Not on Hover (Recorded 2026-11-05) (heading)` {#symbol-descriptions-open-on-a-tap-not-on-hover-recorded-2026-11-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L612)

##### `Descriptions Open on a Tap, Not on Hover (Recorded 2026-11-05) (heading)` — Summary
_Updated (2026-11-05): zooming out no longer folds prose or resizes cards — cards fade prose to 0.35 without re-solving layout (see next entry)._

#### `A Card's Box Never Depends on Zoom (Recorded 2026-11-05) (heading)` {#symbol-a-cards-box-never-depends-on-zoom-recorded-2026-11-05}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L622)

#### `A Cycle's Order Is a Trial of the Continuing Search (Recorded 2026-11-16) (heading)` {#symbol-a-cycles-order-is-a-trial-of-the-continuing-search-recorded-2026-11-16}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L630)

#### `The History Carries Each Commit's Rows and Words (Recorded 2026-11-19) (heading)` {#symbol-the-history-carries-each-commits-rows-and-words-recorded-2026-11-19}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L646)

#### `Every Name of a Commit's Tree Stands, and the Bundle's Exclusions Apply Where Summaries Are Read (Recorded 2026-11-19) (heading)` {#symbol-every-name-of-a-commits-tree-stands-and-the-bundles-exclusions-apply-where-summaries-are-read-recorded-2026-11-19}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L662)

#### `Every Name a Repository Can Hold Reads Back From Its Doc (Recorded 2026-11-19) (heading)` {#symbol-every-name-a-repository-can-hold-reads-back-from-its-doc-recorded-2026-11-19}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L670)

#### `A Commit's Tree Is Brought Forward by a Worker That Lives Across Commits (Recorded 2026-11-20) (heading)` {#symbol-a-commits-tree-is-brought-forward-by-a-worker-that-lives-across-commits-recorded-2026-11-20}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L684)

#### `The Dependency Lock Keys the Lens Only Through the Packages a Summary Loads (Recorded 2026-11-20) (heading)` {#symbol-the-dependency-lock-keys-the-lens-only-through-the-packages-a-summary-loads-recorded-2026-11-20}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L693)

#### `A Worker Summarizes One Commit Unless Asked to Keep Going (Recorded 2026-11-20) (heading)` {#symbol-a-worker-summarizes-one-commit-unless-asked-to-keep-going-recorded-2026-11-20}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L702)

#### `A PowerShell Call Reaches What Its Caller Loads, Else the Only Definition (Recorded 2026-11-19) (heading)` {#symbol-a-powershell-call-reaches-what-its-caller-loads-else-the-only-definition-recorded-2026-11-19}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L712)

#### `The 2D Map Finds Its Large Rearrangement Before the Picture and Leaves the Small Ones Undone (Recorded 2026-11-30) (heading)` {#symbol-the-2d-map-finds-its-large-rearrangement-before-the-picture-and-leaves-the-small-ones-undone-recorded-2026-11-30}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L768)

#### `Host-Neutral Engine (FileHost) and Single-File Browser Scanning Page (Recorded 2026-11-24) (heading)` {#symbol-host-neutral-engine-filehost-and-single-file-browser-scanning-page-recorded-2026-11-24}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L778)

#### `Compact Binary Stored Form (.fpk) and Substrate Graduation Direction (Recorded 2026-11-22; direction updated 2026-12-06) (heading)` {#symbol-compact-binary-stored-form-fpk-and-substrate-graduation-direction-recorded-2026-11-22-direction-updated-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L783)

#### `Evidence-Based Pre-Scan Leave-Out and .tfignore Oracle (Recorded 2026-11-24; updated 2026-12-02) (heading)` {#symbol-evidence-based-pre-scan-leave-out-and-tfignore-oracle-recorded-2026-11-24-updated-2026-12-02}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L788)

#### `Unified Structure and Flow Modes Across World, 3D, and 2D Maps (Recorded 2026-11-24; updated 2026-12-06) (heading)` {#symbol-unified-structure-and-flow-modes-across-world-3d-and-2d-maps-recorded-2026-11-24-updated-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L793)

#### `Third Way Symbol-Attached Openings and ASP.NET Minimal APIs (Recorded 2026-12-06) (heading)` {#symbol-third-way-symbol-attached-openings-and-aspnet-minimal-apis-recorded-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L798)

#### `2D Budget Folding (HUB_LIMIT = 48), Option 1 Hip Pins, and Sky-Synced Doorway Beams (Recorded 2026-12-05 through 2026-12-06) (heading)` {#symbol-2d-budget-folding-hub_limit--48-option-1-hip-pins-and-sky-synced-doorway-beams-recorded-2026-12-05-through-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L803)

#### `3D Frosted-Marble Veiled Membranes (DRAWN_FILES = 4096), Leiden Flow Communities, and Hollow Unsupported Spheres (Recorded 2026-12-03 through 2026-12-06) (heading)` {#symbol-3d-frosted-marble-veiled-membranes-drawn_files--4096-leiden-flow-communities-and-hollow-unsupported-spheres-recorded-2026-12-03-through-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L808)

#### `Seven Semantic Palettes, Unified Show Docs, and Bucket A Tuning Cleanup (Recorded 2026-12-02 through 2026-12-06) (heading)` {#symbol-seven-semantic-palettes-unified-show-docs-and-bucket-a-tuning-cleanup-recorded-2026-12-02-through-2026-12-06}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L813)

#### `Descoped Decisions (Audit Trail) (heading)` {#symbol-descoped-decisions-audit-trail}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L818)

##### `Descoped Decisions (Audit Trail) (heading)` — Summary
The following decisions were explored and explicitly removed from scope during the Dev Day 70–72 codebase cleanup (February 2026). They are retained here for architectural traceability.

#### `System References` {#symbol-system-references}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L837)

#### `Related Architecture Docs` {#symbol-related-architecture-docs}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L839)

#### `Implementation Traceability` {#symbol-implementation-traceability}
- Type: heading
- Source: [source](../../../layer-3/architectural-decisions.mdmd.md#L844)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`design-system.mdmd`](../layer-2/design-system/design-system.mdmd.md.mdmd.md)
- [`visual-foundations.mdmd`](../layer-2/design-system/visual-foundations.mdmd.md.mdmd.md)
- [`change-over-time.mdmd.Current delivery and remaining work`](./change-over-time.mdmd.md.mdmd.md#symbol-current-delivery-and-remaining-work)
- [`change-over-time.mdmd.Open questions`](./change-over-time.mdmd.md.mdmd.md#symbol-open-questions)
- [`engine-and-hosts.mdmd`](./engine-and-hosts.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](./explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](./explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](./explorer-shell.mdmd.md.mdmd.md)
- [`live-documentation-engine.mdmd`](./live-documentation-engine.mdmd.md.mdmd.md)
- [`live-documentation-explorer.mdmd.Competing layout preferences`](./live-documentation-explorer.mdmd.md.mdmd.md#symbol-competing-layout-preferences)
- [`live-documentation-explorer.mdmd.Pathfinding Rendering`](./live-documentation-explorer.mdmd.md.mdmd.md#symbol-pathfinding-rendering)
- [`live-documentation-explorer.mdmd.Remediation work`](./live-documentation-explorer.mdmd.md.mdmd.md#symbol-remediation-work)
- [`live-documentation-pipeline.mdmd`](./live-documentation-pipeline.mdmd.md.mdmd.md)
- [`membrane-map.mdmd.Standing defects (2026-10-01)`](./membrane-map.mdmd.md.mdmd.md#symbol-standing-defects-2026-10-01)
- [`openings.mdmd`](./openings.mdmd.md.mdmd.md)
- [`polyglot-adapters.mdmd`](./polyglot-adapters.mdmd.md.mdmd.md)
- [`sample-programs.mdmd`](./sample-programs.mdmd.md.mdmd.md)
- [`stored-form.mdmd`](./stored-form.mdmd.md.mdmd.md)
- [`testing-integration-architecture.mdmd`](./testing-integration-architecture.mdmd.md.mdmd.md)
- [`world-map.mdmd`](./world-map.mdmd.md.mdmd.md)
- [`SECURITY`](../../SECURITY.md.mdmd.md)
- [`liveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md)
- [`c`](../../packages/engine/src/live-docs/adapters/c.ts.mdmd.md)
- [`cargo`](../../packages/engine/src/live-docs/adapters/cargo.ts.mdmd.md)
- [`gomod`](../../packages/engine/src/live-docs/adapters/gomod.ts.mdmd.md)
- [`index`](../../packages/engine/src/live-docs/adapters/index.ts.mdmd.md)
- [`json`](../../packages/engine/src/live-docs/adapters/json.ts.mdmd.md)
- [`manifest`](../../packages/engine/src/live-docs/adapters/manifest.ts.mdmd.md)
- [`pom`](../../packages/engine/src/live-docs/adapters/pom.ts.mdmd.md)
- [`powershell`](../../packages/engine/src/live-docs/adapters/powershell.ts.mdmd.md)
- [`pyproject`](../../packages/engine/src/live-docs/adapters/pyproject.ts.mdmd.md)
- [`treeSitter`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md)
- [`archetype`](../../packages/engine/src/live-docs/archetype.ts.mdmd.md)
- [`compose`](../../packages/engine/src/live-docs/compose.ts.mdmd.md)
- [`discovery`](../../packages/engine/src/live-docs/discovery.ts.mdmd.md)
- [`document`](../../packages/engine/src/live-docs/document.ts.mdmd.md)
- [`directories`](../../packages/engine/src/live-docs/history/directories.ts.mdmd.md)
- [`format`](../../packages/engine/src/live-docs/history/format.ts.mdmd.md)
- [`git`](../../packages/engine/src/live-docs/history/git.ts.mdmd.md)
- [`queries`](../../packages/engine/src/live-docs/history/queries.ts.mdmd.md)
- [`shape`](../../packages/engine/src/live-docs/history/shape.ts.mdmd.md)
- [`ticks`](../../packages/engine/src/live-docs/history/ticks.ts.mdmd.md)
- [`versionControl`](../../packages/engine/src/live-docs/history/versionControl.ts.mdmd.md)
- [`pathfind`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md)
- [`relatedDocs`](../../packages/engine/src/live-docs/relatedDocs.ts.mdmd.md)
- [`landing`](../../packages/explorer/src/client/bootstrap/landing.ts.mdmd.md)
- [`cursor`](../../packages/explorer/src/client/history/cursor.ts.mdmd.md)
- [`history-control`](../../packages/explorer/src/client/history/history-control.ts.mdmd.md)
- [`rekey`](../../packages/explorer/src/client/history/rekey.ts.mdmd.md)
- [`scrubber`](../../packages/explorer/src/client/history/scrubber.ts.mdmd.md)
- [`step-panel`](../../packages/explorer/src/client/history/step-panel.ts.mdmd.md)
- [`step-summary`](../../packages/explorer/src/client/history/step-summary.ts.mdmd.md)
- [`tick-model`](../../packages/explorer/src/client/history/tick-model.ts.mdmd.md)
- [`index`](../../packages/explorer/src/client/index.ts.mdmd.md)
- [`markdown`](../../packages/explorer/src/client/markdown.ts.mdmd.md)
- [`sources-facts`](../../packages/explorer/src/client/panels/sources-facts.ts.mdmd.md)
- [`sources-view`](../../packages/explorer/src/client/panels/sources-view.ts.mdmd.md)
- [`pathfind`](../../packages/explorer/src/client/pathfind.ts.mdmd.md)
- [`graph-search`](../../packages/explorer/src/client/search/graph-search.ts.mdmd.md)
- [`search-bar`](../../packages/explorer/src/client/search/search-bar.ts.mdmd.md)
- [`search-field`](../../packages/explorer/src/client/search/search-field.ts.mdmd.md)
- [`types`](../../packages/explorer/src/client/types.ts.mdmd.md)
- [`forceGraphData`](../../packages/explorer/src/client/views/forceGraphData.ts.mdmd.md)
- [`forceGraphLayout`](../../packages/explorer/src/client/views/forceGraphLayout.ts.mdmd.md)
- [`forceGraphPhysics`](../../packages/explorer/src/client/views/forceGraphPhysics.ts.mdmd.md)
- [`forceGraphRenderer`](../../packages/explorer/src/client/views/forceGraphRenderer.ts.mdmd.md)
- [`forceGraphView`](../../packages/explorer/src/client/views/forceGraphView.ts.mdmd.md)
- [`branch-renderer`](../../packages/explorer/src/client/views/localView/branch-renderer.ts.mdmd.md)
- [`branches`](../../packages/explorer/src/client/views/localView/branches.ts.mdmd.md)
- [`card-factory`](../../packages/explorer/src/client/views/localView/card-factory.ts.mdmd.md)
- [`connections`](../../packages/explorer/src/client/views/localView/connections.ts.mdmd.md)
- [`controller`](../../packages/explorer/src/client/views/localView/controller.ts.mdmd.md)
- [`pin-state`](../../packages/explorer/src/client/views/pin-state.ts.mdmd.md)
- [`staticBuilder`](../../packages/explorer/src/shared/staticBuilder.ts.mdmd.md)
- [`template`](../../packages/explorer/src/shared/template.html.mdmd.md)
- [`generator`](../../packages/generator/src/generator.ts.mdmd.md)
- [`computeHistory`](../../packages/generator/src/history/computeHistory.ts.mdmd.md)
- [`summarizeChange`](../../packages/generator/src/history/summarizeChange.ts.mdmd.md)
- [`drift`](../../scripts/layout-lab/drift.ts.mdmd.md)
- [`generate`](../../scripts/live-docs/generate.ts.mdmd.md)
- [`history`](../../scripts/live-docs/history.ts.mdmd.md)
- [`inspect`](../../scripts/live-docs/inspect.ts.mdmd.md)
- [`history`](../../scripts/live-docs/inspect/history.ts.mdmd.md)
- [`index-fixture`](../../scripts/oracle/index-fixture.ts.mdmd.md)
- [`powershell-ast`](../../scripts/oracle/powershell-ast.ps1.mdmd.md)
- [`powershell-edges`](../../scripts/oracle/powershell-edges.ts.mdmd.md)
- [`force-graph-update.spec`](../../tests/e2e/force-graph-update.spec.ts.mdmd.md)
- [`history-scrubber.spec`](../../tests/e2e/history-scrubber.spec.ts.mdmd.md)
- [`local-map-hidden.spec`](../../tests/e2e/local-map-hidden.spec.ts.mdmd.md)
- [`no-network.spec`](../../tests/e2e/no-network.spec.ts.mdmd.md)
- [`pin-clicks.spec`](../../tests/e2e/pin-clicks.spec.ts.mdmd.md)
- [`repository-entries`](../../tests/integration/live-docs/expected/repository-entries.json.mdmd.md)
- [`history.test`](../../tests/integration/live-docs/history.test.ts.mdmd.md)
- [`manifests.test`](../../tests/integration/live-docs/manifests.test.ts.mdmd.md)
- [`powershell-oracle.test`](../../tests/integration/live-docs/powershell-oracle.test.ts.mdmd.md)
- [`repository-entries.test`](../../tests/integration/live-docs/repository-entries.test.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
