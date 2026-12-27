# Visual Foundations

_Current, authored. As of 2026-12-15. This is the visual half of the Explorer's design system: the standing rules for colour, type, shape, spacing and sizing, layering, icons, motion, and the maps' data encodings. Interaction, accessibility, responsiveness, portability, and screen copy live in [Interaction and Accessibility](interaction-and-accessibility.md). Dated audit findings from the initial 2026-11-18 pass live in [the findings of 2026-11-18](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md) and [visual.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/visual.md). Audience: builders working on the Explorer, the root agent judging a picture, the owner learning the vocabulary, and outside contributors._

## How to read this document

This document gives the product's visual rules in one place, so that a builder can apply them without working each one out again from the record. Writing them down is also how the indefensible ones were found. It describes what the product does and must keep doing. It is not a description of each view (see [Explorer Shell](../architecture/explorer-shell.md), [2D Local Map](../architecture/explorer-2d-local-map.md), [3D Local Map](../architecture/explorer-3d-local-map.md), and [World Map](../architecture/world-map.md)), a history of how each rule arose (see [Architectural Decisions](../architecture/architectural-decisions.md) and [the colour record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/history.md)), or a list of open questions (see [direction](../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner)).

Each rule carries six things:

- **the designer's term**, defined where it first appears;
- **the rule**, stated as a plain sentence;
- **why**;
- **where** the product keeps it;
- **checked by**: the test or audit that holds it, or "nothing";
- **status**: *holds*; *broken* (with the places); or *proposed*, meaning not yet the product's rule.

A reason, the "why", is one of three kinds, and each names its source:

- **Owner.** The owner's stated intent, quoted, with a link to where it was said.
- **Principle.** A named principle of perception or design, or the criterion of a published standard such as WCAG 2.2.
- **Measured.** A measurement taken on this product, with where it was taken.

A standard with no reason found is not written here as settled. It goes to the findings as "no reason found", with a recommendation to keep, change or drop it.

A principle is cited by its own name. These are the sources for the ones that recur:

- WCAG 2.2 (W3C Recommendation, <https://www.w3.org/TR/WCAG22/>).
- Machado, Oliveira and Fernandes (2009), for simulating colour blindness.
- Munzner, *Visualization Analysis and Design* (2014), ch. 5, for how well each visual channel carries data.
- Ware, *Information Visualization: Perception for Design*, for preattentive features.
- The Gestalt principles as Nielsen Norman Group writes them up (<https://www.nngroup.com/articles/common-region/>).
- Tufte, *The Visual Display of Quantitative Information* (1983), for data-ink.
- Furnas (CHI 1986), for fisheye views, the root of focus plus context.

Published design systems are cited only as practice, never as authority: Material 3, IBM Carbon, Atlassian, Shopify Polaris and GitHub Primer.

**How the token tables stay true.** Every table names the file it is read from. Colours are generated: [`palette.ts`](../../packages/explorer/src/client/palette.ts) is the one table from meaning to colour. The build writes it as CSS custom properties, one per meaning plus an `-rgb` twin. For example, `ground.cardHover` becomes `--ground-card-hover` and `--ground-card-hover-rgb`. A unit test (`palette.test.ts`, "no colour is written outside the palette") fails if any client file other than the palette writes a colour. No other property has such a source yet: radii, sizes, spacing, layers, durations and icon sizes are literals in the stylesheets and in TypeScript. Their tables below were counted from the code on 2026-11-18 at `4856acf3`, and will rot until a check holds them. The findings propose that check.

---

## Principles

Six principles stand over every foundation. Each foundation's rules apply one or more of them.

**1. Less work for the eye at the same information.** This is the product's definition of aesthetic quality. Whenever two treatments carry the same facts, the one that asks less of the eye wins.

- **Why.** Owner, 2026-10-13: "more-aesthetically-pleasing actually means "less work for the eye and brain to perform while presenting identical information"" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)).
- **Where it shows.** Each of the six designer's terms the root taught on 2026-11-15 applies it: type hierarchy, contrast budget, container hierarchy, signifiers, greeking and data-ink ([the designer's reading](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/designer-eye/README.md)).

**2. Cut, don't boost: fade the irrelevant.** Attention is made by lowering everything a person is not looking at, not by raising what they are. The designer's term is **focus plus context**: the focus is kept whole while its context is kept visible but quieter (Furnas's fisheye view).

- **Why.** Owner, 2025-12-03: "it's far better EQ practice to trim what you don't need versus boost what you like". Owner, 2025-12-07: "we definitely have an overall color excess problem". Both are in [the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste).
- **The limits.** Fading is the default, not a ban. The owner has asked for a glow on a pinned thing and on a commit's changed files. Those two glows are meant to be the exceptions.
- **Status of the limits.** *Broken*: more things glow than the two. A test-backed card's ring glows in the tests' colour (`.node-card.test-backed::before`, `styles/view-shared.css`, and its legend sample), the subject card wears a glow in the selection's colour (`.node-card.local-focus`, `view-shared.css`), and there are glows at `view-shared.css` (`0 0 6px currentColor`), on the Internals pin, on the legend's samples, and on the 3D button's cue. A documented card does not glow (settled Edge and Ring design; the earlier Backing Marks → Rings lever was retired on 2026-12-06): its mark is the card's own edge, with no halo, wash, or glow. See [the glow rule](#glow-as-distinct-from-shadow).
- **Where it shows.** Hovering a symbol in the 2D map fades the other wires to a tenth and leaves the hovered symbol's own wires at their resting strength (`styles/local.css:191–196`).
- **What was asked about is never the irrelevant.** A fade that serves one question never fades the subject of another the person has already asked. The history's step dims what it did not change, and still leaves the pins, the subject and a drawn path's files at their ordinary look. Inside a wrapper, the dot, bubble or skin that stands for one of them keeps its alpha.
  - Why: owner, 2026-11-19, watching a pinned file through the history: "temporal scrubbing wouldn't highlight the pinned note (or wouldn't un-dim it), which made watching the changes as I scrubbed past points it touched difficult" ([Turn 24 of the November 18 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-24)).
  - Where: `views/forceGraphEmphasis.ts` (`emphasizedSphere`'s `asked`, `bodyChanges`' `asked`), fed from the 3D view's one set of what was asked about directly (`views/forceGraphView.ts`, `askedAbout`).
  - Checked by: `forceGraphEmphasis.test.ts` and `tests/e2e/history-emphasis.spec.ts`.
  - Status: holds for the spheres and inside the wrappers. The asked-about file's wires still dim with the unchanged; an open directory, asked about as a set, is not held.
  - In 2D (2026-11-19): under Dim the cards the step left fade to three tenths, save the pins and the subject (`is-history-asked`), and the closed boxes holding no change fade with them (`styles/local.css`, the history block; `views/localView/controller.ts`, `applyHistoryEmphasis`). Checked by `tests/e2e/history-2d.spec.ts` for the boxes; the held cards are checked by eye only.

**3. Colour teaches, and may be quiet or loud on purpose.** A view in which nothing is strong teaches nothing. A choice of strength is defended by what it conveys.

- **Why.** Owner, 2026-11-17: "color is a pedagogical tool that we should not be afraid to use to teach with. If you are a composer, you must permit yourself to use dynamics" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)).
- **What the record shows beside it.** The same palette looked "sleek" where its grey was the ground under blue and green accents. It looked "drab" where its grey was the figures themselves. So a view's commonest and largest marks should not be its greyest.

**4. The reader's own words do the talking.** Text drawn by the product is a last resort. File names, symbol names and the reader's descriptions are the type that matters, and the type system exists to rank them.

- **Why.** Owner, 2026-10-30 and 2026-11-16: "Live Documentation should give you the text that you, the author of your files, wrote" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)).
- **Where else.** The rules for words on screen are in the interaction half.
- **At a past moment, only that moment's facts.** Both maps use the test and document backing recorded at that step. Omit today's description and Read control. Where history keeps only a count, a 2D card shows “+3 symbols” as it does for rows tucked away, and its title and spoken name explain why the names are missing. Reserve “No public symbols” for a recorded zero.
  - Why: the root's review of the first 2D pass, 2026-11-19, where a past card said "No public symbols" of a file that had them and wore today's description as if it were that day's; the owner's standing "honest signs of hidden content" and "our software shuts up and the scanned materials do they talking".
  - Where: `views/localView/card-factory.ts` (`unkeptSymbols`, from the moment's `symbolCount`); `views/localView/controller.ts` (no reading attached at a moment).
  - Checked by: `tests/e2e/history-2d.spec.ts`.
  - Status: holds at file level, the first of the history's three rungs in 2D; the rows as they were and that day's words come with the history that carries them.
- **What no reader read is said, in one word: unsupported.** A 2D card of a file no reader read says "Not supported yet" where a card of a file read that offers nothing says "No public symbols"; its row in the search and Knowledge Center's heading for such files say "Unsupported" where a read file's row says its kind ("implementation" being only "neither a test nor an asset", which says nothing of reading). Each names on hover and to assistive technology the kind no reader reads yet, naming the tool: "Live Documentation cannot read .yml files yet.", or, where a reader reads other files of the extension, "Live Documentation cannot read this kind of .xsd file yet." The owner chose the word on 2026-12-03 (Turn 14, "Yes! That helps so much!"), having taken the earlier "Not read" for "left out" three times that day: a file left out is another kind altogether, never named and never on the map, where an unsupported file is on the map by name. One fact answers for every surface, the doc's own: the file's archetype, `unsupported`, which the generator writes for a kind no reader handles and for a file its kind's reader found none of its own (a plain XML schema where the `.xsd` reader reads typed DataSets), and which the cards, the cells, the search, the legends, Knowledge Center and the command line read (`unsupportedReason` in `panels/sources-facts.ts`; since 2026-12-04, when each surface had asked the engine's rule of extensions, `noReaderHandles`, from the file's path). Beyond its words, an unsupported file's card stands back whole from the read cards beside it: its documentation's edge and tests' ring at a third, its background and border faint, its path, description, counts and controls under half, its name at three fifths, and "Not supported yet" whole; a pointer or the keyboard's focus on it brings it back. The owner chose this form on 2026-12-03 ("I think Receding is the best of the three") from a trial of the same day, Tuning's Unread Files, which also held the words alone (Said), and a gathered place drawn as a closed directory's box, which they refused because a folder of the product's own making is a lie about the disk ("Imagine your file explorer just invented a folder name that wasn't a real directory and stuffed things in there"); a first form, Faded, the words dimmed with a sign in their place, could not be told from Said at the size they look. Each of the words is one constant in `panels/sources-facts.ts` (the switch's label, the card's word, the count's words, the kind's word and the sentence under the pointer), so that a change of words is one edit.
  - Show Unsupported Files (Display, active in both 2D and 3D since 2026-12-05; unified with Show Code, Show Tests, Show Assets and Show Docs on 2026-12-06; all five ticked by default; the link command's `--unsupported`, `--unread` until 2026-12-04): follows the single shared `fileAllowedByFilters` predicate in both 2D and 3D. When unticked, unsupported files are excluded cleanly from 2D cards, 2D closed directories, 3D spheres, directory shells, wrapped groups and both legends (while keeping explicitly pinned, selected, path, or discovered files visible, identical to Show Code, Show Tests, Show Assets and Show Docs). When ticked, an unsupported file's cell, wherever it stands, is hollow and of no kind's colour (`data-kind="unsupported"`, its archetype), and the 2D legend explains it beside the kinds as "Unsupported" whenever one is on screen.
  - Show Code (Display, active in both 2D and 3D since 2026-12-05; ticked by default): governs working code files (`implementation` and other non-test, non-asset, non-document, non-unsupported source archetypes) through one shared predicate across 2D and 3D so a reader can isolate tests, unsupported files, or — with every source file kind unticked and Show Docs ticked — pure documentation nodes and doc-to-doc links without dangling wires to hidden code.
  - Show Docs (Display, active in both 2D and 3D since 2026-12-06, replacing 3D-only Show Related Docs and Show Citing Docs; placed between Show Assets and Show Unsupported Files; ticked by default; the link command's `--docs`): projects hand-authored related and citing documents through one shared helper into both 2D cards (clickable to read in the Detail Panel) and 3D spheres. Documented backing marks remain on documented source files whether Show Docs is ticked or unticked.
  - In 3D an unsupported file's sphere is drawn as a hollow outline in the palette's neutral (`kind.other`, unlit so neither dark nor light grounds lose the shadow side, with no marble glass and a nearly clear center so it cannot be mistaken for a solid `other` sphere or for a floating test/documentation backing ring), both as a free sphere and as a cell inside a directory shell; the 3D key wears the matching hollow outline beside "Unsupported", the twin of 2D's hollow cell (2026-12-05; until then it wore solid `kind.other` glass, and until 2026-12-04 the implementation colour).
  - Contrast on a receding card: its name stays at 4.5 to 1 and "Not supported yet" is drawn whole; its path, description, counts and controls fall below 4.5 to 1 on purpose, as the irrelevant faded ("Fade the irrelevant rather than boosting the relevant"), and are whole again under a pointer or the keyboard's focus, which is where a person reads them.
  - Why: "The map does not lie ... what was unread, left out or hidden is said; a suggestion is never a fact" (the design philosophy), and "a sign in one map earns its keep when the other map wears its twin" (owner, 2026-11-27). On 2026-12-03 a stranger on the scanning page found DNN Platform's 1,501 unread files said only deep in Knowledge Center, two blind testers spent most of their search among unread files labelled "IMPLEMENTATION" and never learned it, and every scan's first picture showed `.gitattributes` saying "No public symbols"; on 2026-12-04 the Paper 3D shots showed solid neutral spheres indistinguishable from ordinary `other` files.
  - Where: `views/localView/card-factory.ts` (`notSupported`), `search/search-field.ts` (`plainBadge`), `views/forceGraphAppearance.ts`, `views/containedSphere.ts` (`HOLLOW_SPHERE_FRAGMENT`), `views/forceGraphBatches.ts`, `panels/spatial-legend.ts`, `styles/local.css`, `styles/shell.css`, `styles/search.css`.
  - Checked by: `tests/e2e/unsupported-files.spec.ts`; `panels/sources-facts.test.ts`; `panels/spatial-legend.test.ts`; `views/forceGraphBatches.test.ts`.
  - Status: holds across 2D cards, 2D cells, search, 3D spheres and shell cells, and both legends since 2026-12-05. The leave-out screen of the scanning page, which speaks before any doc is written, foretells them by the file's extension alone and says them apart from what will be read, with the same count ("8 unsupported") and the same sentence under the pointer, by kind on a kind's row and "these kinds of files" on its totals (`KEPT_WORDS` in `scanner-ui.ts`, from the constants above).

**5. Keep the map steady as the camera moves.** Cards, text and sockets share one continuous transform. Zooming never resizes a card in the layout and never parts a line from what it joins. As the view steps back, a file's name keeps about 9.5 px on the screen as far as its own card has room for it. The names under it stay text while they can be told as text, and then go away whole. No bar or block ever stands in for a word, and nothing floats over the map to say what a card already says.

- **Why.** Principle of **spatial constancy & direct manipulation**: moving a camera should feel immediate, physical, and continuous at 60 fps (`< 50 ms` per input frame). Measured 2026-12-11: the earlier three-look CSS breakpoint + `Files only` DOM-reflow system caused backwards `+83%`/`−45%` text-size inversions, 134 px detached wires, and 948 ms real-clock wheel freezes.
  - The owner wants to [understand connectivity even when zoomed out](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-9) and asked for [smooth zoom](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-11/2026-12-11.1.record.md#turn-2-2026-12-11t020355z). From December 11 to 22 the map silenced its words below scale 0.65 and laid labels of a fixed size over the cards instead. On [December 22](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md) the owner still felt "weird about things like the text disappearing entirely or becoming pseudo-suspense-elements at certain zoom levels", so the cards now keep their own names. It costs some names when a whole estate of small cards is in view: a card too narrow for its name says it smaller.
- **Where.** `FAR` in `views/localView/things.ts`, `views/localView/controller.ts`, `styles/things.css`, `styles/local.css`.
- **Checked by.** `scripts/motion-sheet/oracles.ts`, `scripts/motion-sheet/static-audit.ts`, `tests/e2e/pure-gpu-zoom.spec.ts`, and `tests/e2e/design-audit.ts`.
- **Status.** Holds since 2026-12-11. The names stay on their cards since 2026-12-22.

**6. One source of facts for every visual value.** A value that carries meaning is written once and read everywhere it is drawn.

- **Why.**
  - Owner, 2025-12-06, colours belong in theme variables with semantic meanings (in [the colour record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/history.md)).
  - The repository's own rule, in AGENTS.md: "One source of facts".
- **Status.** Holds for colour. Proposed for every other property.

---

## Colour

### The model

**Semantic colour** means naming a colour by what it says, not by what it looks like. A **palette** is one table from meanings to colours.

**Tiers.** The product has two tiers, the order design-token practice calls *semantic* and *derived*:

- **Semantic tier.** Each palette entry in [`palette.ts`](../../packages/explorer/src/client/palette.ts) is a meaning: `role.offers`, `kind.test`, `text.muted`.
- **Derived tier.** A colour drawn at an opacity or mixed toward another is derived from its meaning where it is drawn. It is never stored as a second literal. Examples: `--selected-subtle` and `--wire-opacity` in [`styles/theme.css`](../../packages/explorer/src/client/styles/theme.css), and `rgba()` and `mix()` in `palette.ts`.

There is no primitive tier (no `blue-500`). That is deliberate: a primitive tier invites reuse of a hue for a second meaning. That reuse is the fault this system exists to prevent.

**Palettes and their status.** Seven palettes exist, four long-standing and three trials, chosen in Tuning → Colour. The viewer's choice is their own setting and is not carried by a link ([the owner, 2026-11-16](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-3)). On 2026-11-25 the owner retired `Proposed` and `Vivid kinds`, promoted the refined `Graphite Vivid` to the default, and kept four distinct choices:

- **Graphite Vivid** is the default (`DEFAULT_PALETTE`, `palette.ts`): dark graphite interior with crisp saturated kind accents, meadow-green tests (`#80b83a`) and the green ring round a test-backed 2D card (`hasTests`), amethyst-purple documentation (`#a95ec9`) and the purple edge of a documented 2D card (`hasDocs`; a card with both wears both marks, see the rule for a card's backing in [the data encodings](#data-encodings-in-the-maps)), coral-amber backward cues (`#f5a06f`) distinct from lemon-solar-gold history (`#ffe638`), and zero token shortfalls.
- **Moonlit Ink** is a deep blue-black obsidian palette with ice-periwinkle implementation and luminous amethyst tests.
- **Slate Structure** is a cool blue-slate twilight palette with distinct structural grounds across both 2D and 3D.
- **Legacy** (internal key `today`, renamed from "Today" on 2026-12-06) preserves the pre-pass palette, upgraded on 2026-11-25 to pass every contrast and perceptual separation floor (`shortfalls(TODAY) === []`).

Moonlit Ink's holistic revision of 2026-12-01 was withdrawn on 2026-12-02 at the owner's word ("I prefer yours", of the version before it), and its values are again those of 2026-11-25 above. Two trials stand beside the four since 2026-12-02, for the owner's eye and not as a decision ([Turn 1 of the December 2 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-1)). Each is chosen as a whole, as an IDE theme is, and in each the connection's two roles leave blue and green: **Aurora Night** (a plum-indigo ground, violet offering and mint using, aqua implementation, pale-ice tests, orchid documents) and **Rosewood Jade** (a warm rosewood ground, fuchsia offering and pale-aqua using, jade implementation, lavender tests, azure documents). Their type badges and the light World's doors follow their own roles. Since the owner's answer of the same day the page's sentences name the roles and not their hues (the rule on the two role colours, below).

A third trial of 2026-12-02, **Paper**, is the first palette in another key: ink on paper rather than light on night ([Turn 3 of the December 2 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-3)). Its reason is the owner's, shown the six before it: "I feel like all color palettes available are stylistically quite similar insofar as none feel so terribly different from one another. All read as \"cool/cyber/synthwave\" to me", and "I don't even feel like a single color palette really gives a consistent feel all the way through the three different major views (World Map, 2D Local Map, 3D Local Map)", and "I still feel like we might want to consider what certain colors are already affiliated with in real life to get good color palettes". The root's reading, which the trial tests: every palette before it is luminous colour on a near-black ground carried by thin glowing lines, one key and one material, so changing hues changed the neon's colour and not the genre. Paper is a printed technical drawing or atlas plate: a warm paper page (`#f4f1ea`), white cards lying on it, every word and line in ink, colour as flat marks. The two roles keep their meanings in print, an azure blue for what offers and a forest green for what uses; the kinds take what a colour already means where one exists: implementation, the bulk, in blue-black ink; tests violet; documents rose-magenta; assets a photograph's sepia; directories a pencil slate; changes a dark gold, the cue a rust, an error a red pen. Its light World is its own paper board, so that the World and the Local Maps are drawn as one sheet. What it gives up: the owner's "bright outside, dark inside" (below) holds in it only through the World's dark board, since its Local Maps are light too.

Every palette passes all contrast, perceptual separation, and non-text floors measured by `palette.test.ts`.

### Grounds and lines (dark interior)

From `palette.ts`, showing the dark-interior reference (`Legacy` / internal key `today`; Graphite Vivid, Moonlit Ink, Slate Structure, Aurora Night, and Rosewood Jade define their own matched dark grounds, and Paper defines warm light grounds). Contrasts below are WCAG ratios measured against `#18181a`. Views stand on `#main` (`ground.surface`, `styles/shell.css:150`), so ratios against the map canvas sit slightly lower (see the figure-and-ground rule below).

| Token | Value | Meaning | Contrast to page |
| --- | --- | --- | --- |
| `ground.deep` | `#111111` | Sunken wells (inputs, the history's rate box); and, against the tonal elevation rule below, the ground of nearly every floating panel: the pin tray, the history finder, step panel and step dialog, the ancestry popover, the scrubber, the perspective controls, the item menu and the narrow reader | 1.07 |
| `ground.page` | `#18181a` | The body behind the views (`styles/theme.css:31`) | n/a |
| `ground.surface` | `#1e1e1e` | `#main`, the ground every view stands on, the 2D map included; some fields and panels | 1.06 |
| `ground.raised` | `#1f1f22` | The sidebar (`styles/shell.css:4`); search results | 1.08 |
| `ground.card` | `#232326` | A 2D card | 1.13 |
| `ground.cardHover` | `#2f2f33` | A card under the pointer | 1.33 |
| `ground.control` | `#333333` | A control's resting fill | 1.40 |
| `ground.glass` | `#222225` | Frosted panels, at 0.95 (`--glass`, `styles/theme.css:25`) | |
| `ground.shade` | `#000000` | Shadows, modal backdrops and the map's edge fades, always at an opacity. Paper's is a warm umber grey (`#5c5446`): on paper a shadow is grey, and in black at the opacities the dark grounds take the edge fades were a smudge | |
| `ground.sheen` | `#ffffff` | Faint washes and hairlines, always at an opacity (`--line-subtle`, hover fills, a membrane's trace of fill, a closed directory's glass): the tone that stands away from the ground toward the words. Paper's is ink, where white would vanish | |
| `line.flow` | `#ffffff` | The dashes running along a focused 2D wire, as the World's `flow` runs on its wires; apart from `ground.sheen` since 2026-12-02, when Paper's sheen became ink. White in every palette | |
| `line.border` | `#2f2f34` | A panel's border and dividers | 1.33 |
| `line.membrane` | `#3d3d45` | An opened directory's outline on the 2D map | 1.65 |
| `line.interactive` | `#3f3f46` | A control's border, and a 2D card's border (`styles/view-shared.css:65`) | 1.70 |
| `line.hover` | `#777777` | A control's border under the pointer | 3.96 |
| `scene.ground` | `#000011` | The 3D map's space | 1.17 |

**Rule: a lighter surface is a higher one (tonal elevation).** On a dark ground, height is told by lightness: the nearer the viewer, the lighter. This is called **tonal elevation**.

- **Why.** Principle: a shadow barely reads on a near-black ground. Material's dark theme, Carbon's layering model ("one step lighter with each added layer") and Atlassian's elevation guidance all carry height this way.
- **Where.** The tokens are named in that order: deep, page, surface, raised, card, card under the pointer, control.
- **Checked by.** Nothing.
- **Status.** *Broken*, widely. The things that float highest stand on the darkest ground: the pin tray (`styles/local.css:337`), the history finder, step panel and step dialog (`styles/history.css:21, 66, 87`), the ancestry popover (`local.css:352`), the scrubber (`history.css:7`), the perspective controls (`local.css:307`), the item menu (`styles/shell.css:406`) and the narrow reader (`shell.css:442`) are all `ground.deep`, darker than the map's `ground.surface` beneath them. The sidebar is `ground.raised` (`shell.css:4`). Surface and raised stand 1.01 to 1 apart, two tokens the eye cannot tell apart. And the 2D cards, which stand *in* the map, cast a shadow (see [Layering](#layering-and-elevation)). So the product does not carry height by tone: a floating panel is told by its border, its shadow and its sinking below the map's tone, the opposite of this rule. Whether the rule or the product should change is a fork for the owner ([the findings](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md#the-owners-forks)).

**Rule: a region is ground, a card is figure.**

- **The terms.** **Figure and ground** is the perceptual split between what is looked at and what it stands on.
- **What the rule says.** An opened directory's outline is seen against the map but is no stronger than a card's border, so that the directory is seen without competing with its cards. The outline is `line.membrane` (`#3d3d45`); a card's border is `line.interactive` (`#3f3f46`), not `line.border`. Against the map's ground (`ground.surface`, `#1e1e1e`) they stand at 1.55 and 1.60 to 1, the figures the Explorer design records; against the page ground in the table above, 1.65 and 1.70.
- **Why.** Measured and decided by the root on 2026-11-15: the outline had stood at 1.25 to 1 ([the Explorer design, "Tone on the 2D map"](../architecture/live-documentation-explorer.md)).
- **Checked by.** `tests/e2e/local-map-tone.spec.ts`, "an opened directory's outline can be seen against the map, is no stronger than a card's border, and is no filled box": it reads both colours from the page and holds the outline at 1.5 or more and no higher than the border.
- **Status.** Holds.

**Rule: bright outside, dark inside.** The World Map defaults to its light form and the Local Maps are dark. A person may set the two apart.

- **Why.** Owner, 2026-09-29: "the world map is bright and the local map is dark by default. I think that is a wonderful juxtoposition and gives one the feeling of inside-versus-outside" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)).
- **Where.** `palette.ts`, `world.light` and `world.dark`.
- **Status.** Holds. The owner turned down a single theme page for every view on 2026-11-16: a view's light or dark is that view's own. Since 2026-12-27 both are in sight at once: the bright board lies round the dark plan and the dark room.

### Text tones

From `palette.ts`, `text.*`. All seven palettes pass every text contrast floor (`>= 4.5:1` on `card`, `cardHover`, and `state.selected`; `shortfalls(p) === []` in `palette.test.ts`). Ratios below are against `Legacy`'s card (`#232326`) as a dark-interior baseline; Paper inverts the value scale to dark ink on warm paper.

| Token | Legacy (`today`) | Ratio (on card) | Uses | Meaning |
| --- | --- | --- | --- | --- |
| `text.strong` | `#ffffff` | 15.67 | | Headings and strong names in panels |
| `text.normal` | `#e4e4e4` | 12.33 | | Body text |
| `text.secondary` | `#cccccc` | 9.76 | | Secondary text |
| `text.cardFileName` | `#f2f2f2` | 14.00 | | A 2D card's file name |
| `text.cardSymbolName` | `#ededed` | 13.39 | | A symbol's name on a card |
| `text.cardProse` | `#b0b0b0` | 7.23 | | Purpose and descriptions on a card |
| `text.cardUnconnected` | `#97979e` | 5.40 (`>= 4.54` on hover) | | Dimmed globally unconnected symbol rows on a card (2026-11-25; replaces WCAG-failing `opacity: 0.5`) |
| `text.panelMuted` | `#9ca3bc` | 6.25 | 26 | Quiet panel text, and the search's Ctrl+P hint on its keycap |
| `text.muted` | `#939393` | 5.10 | 31 | Paths, counts, metadata; sidebar section labels, search placeholder, "Nothing found", search clear × |
| `text.subtle` | `#8a8a8a` | 4.54 | 2 | Quieter still |
| `text.panelSubtle` | `#828a9a` | 4.52 | 19 | The panels' quietest text |
| `text.disabled` | `#666666` | 2.73 | 0 | Disabled controls only (exempt from contrast; enforced by `palette.test.ts`) |
| `text.onSelected` | palette-matched | `>= 4.5:1` on `state.selected` | 3 | Words on a selected fill (`button.action-btn`, active pills) |

**Rule: words stand at 4.5 to 1 or better (text contrast).**

- **The rule.** Every word a person must read stands at 4.5 to 1 against what is behind it, or 3 to 1 if it is large (at least 24 px, or 18.66 px bold).
- **Why.** Principle: WCAG 2.2 SC 1.4.3 Contrast (Minimum), level AA. Disabled controls are exempt.
- **Checked by.**
  - Unit level: `palette.test.ts` ("a valid palette") holds every text tone at `>= 4.5:1` on a card and `text.onSelected` at `>= 4.5:1` on `state.selected` across **all seven palettes** (`shortfalls(p) === []`), and restricts `text.disabled` strictly to disabled-control selectors.
  - Page level: `local-map-tone.spec.ts`, `labels-and-controls.spec.ts`, and `shell-accessibility.spec.ts` via `tests/e2e/contrast.ts`.
- **Status.** Holds across all seven palettes since 2026-11-25 (`button.action-btn` and `Legacy` were upgraded so `text.onSelected` on `state.selected` clears `>= 4.5:1` everywhere; `text.muted` still dips slightly on hover/control fills at 4.34 / 4.11 in Legacy). Receding unsupported cards intentionally lower secondary text while keeping the filename at `>= 4.5:1` and restoring full contrast on hover/focus.

**Rule: hierarchy by value on a card.** On a 2D card, rank is told by lightness because the sizes are fixed by the card's fits:

- the file's name is brightest;
- a symbol's name is a step below;
- the prose is a clear step down.

**Value**, in the designer's sense, is lightness. See [Typography](#typography) for the rest of the hierarchy.

- **Why.**
  - Owner, 2026-11-15: they named "font hierarchy" among the nits.
  - Measured by the root the same day: every text was then one grey, and a 12 px description stood larger than its 11 px name ([the designer's reading, item 1](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/designer-eye/README.md)).
- **Where.** `text.cardFileName`, `text.cardSymbolName` and `text.cardProse`.
- **Checked by.** `local-map-tone.spec.ts`.
- **Status.** Holds.

### Identity colours: a connection's role, a file's kind, and doorway lighting

From `palette.ts`. **Identity colours** are hues that tell one category from another. `Proposed` and `Vivid kinds` were retired on 2026-11-25; all seven live palettes (`Graphite Vivid` default, `Moonlit Ink`, `Slate Structure`, `Legacy`, `Aurora Night`, `Rosewood Jade`, `Paper`) carry zero `secondValues` drift and pass every contrast and perceptual separation floor (`shortfalls(p) === []`).

| Meaning | Token | Graphite Vivid (default) | Legacy (`today`) | Drawn as |
| --- | --- | --- | --- | --- |
| What offers | `role.offers` | `#38bdf8` | `#38bdf8` | 2D wire's start, 2D pin & closed-folder hip pin, marble's offering vein, World door |
| What uses | `role.uses` | `#34d399` | `#34d399` | 2D wire's end, 2D pin & closed-folder hip pin, marble's using vein, World door |
| Implementation | `kind.implementation` | `#0c84fa` | `#0091ff` | 3D sphere or marble glass, 2D cell, keys |
| Test | `kind.test` | `#80b83a` | `#28a745` | 3D sphere or marble glass, 2D cell, keys |
| Asset | `kind.asset` | `#db547e` | `#e83e8c` | 3D sphere or marble glass, 2D cell, keys |
| Document | `kind.document` | `#a95ec9` | `#9966cc` | 3D sphere or marble glass, 2D card/cell, 3D doc wires |
| Directory | `kind.directory` | `#e9984d` | `#e9984d` | 3D hub and containment line |
| Unsupported | `kind.other` (hollow) | neutral outline | neutral outline | Receding 2D card, hollow 2D cell (`data-kind="unsupported"`), unlit hollow 3D sphere (`HOLLOW_SPHERE_FRAGMENT`) |
| Has tests (2D & 3D) | `hasTests.mark` | `#80b83a` | `#46c320` | 2D outer ring + wash + glow + chip; 3D outer ring |
| Documented (2D & 3D) | `hasDocs.mark` | `#a95ec9` | `#b395d7` | 2D card's own 2 px edge (no halo/glow); 3D silhouette rim |
| Changed in this commit | `history.changed` | `#ffe638` (solar gold) | `#ffe638` (solar gold) | 3D Fresnel rim & 2D outer ring/glow (preserves kind colour and marble veins) |
| The 3D button's cue | `signal.cue` | `#f5a06f` (coral-amber) | `#e9b86d` | Amber rise on 3D button; returning laces/route & settled doubling 2D wires |
| Doorway sunlight / moonlight | `doorway.sun.*` / `doorway.moon.*` (`beam`, `wash`, `text`) | palette-matched | palette-matched | 2D doorway symbol row threshold beam, interior wash, and WCAG-AA route badge accent, switched by `html[data-world-sky="light"|"dark"]` synced to World Map theme (2026-12-06) |

The light World Map's pressed tool derives from the board's accent over the white board rather than using raw saturated fill behind a dark icon. Every palette defines its own `world.light` and `world.dark` forms (the dark board sits over a deep neutral page with no decorative sky glyphs; the earlier `.world-sky` moon and starlight were removed on 2026-12-18).

**Rule: one colour offers, another uses, at every scale; the palette chooses the two.** What an interface offers wears the palette's offering colour and what uses it the using colour, in every view and at every zoom. A 2D wire runs from the offering colour at its offering end to the using colour at its using end. The default palette's two are blue and green. The key shows the two; no sentence on the page and no code names or assumes a hue. Error, caution and change keep their hue families in every palette.

- **Changed 2026-12-02.** Until then the rule was "blue offers, green uses" in every palette. Asked whether a theme may choose its own two role colours, as an editor's theme chooses all its token colours, the owner answered: "Yes! No code should assume a hue." ([Turn 3 of the December 2 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-3)). What it bought, measured that day: the two role colours were the closest pair of identity colours in the default (15.5 apart against a floor of 15); freed, a palette can set them 25 to 37 apart.

- **Why.** Owner. The first use of the two hues was the owner's, on 2025-12-03: "We should see the green dots of symbols being connected back to their inbound dependencies and we should see blue dots of symbols connecting outward to their outbound dependencies." The same day they left the hues to the agent and asked only for consistency: "However you want to color code that (which is green versus which is blue) is A-okay by me, but stick to it: Input = left, Output = Right." On the word for what a thing exposes, 2026-09-29: "Offers!! I Like that!" All three are in [the colour record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/history.md). So the owner's reason is for one meaning per hue kept at every scale; which hue is which they delegated, and on 2026-12-02 gave to each palette.
- **Where.**
  - `role.*`.
  - The wire's gradient in `views/localView/connections.ts`.
  - Square offers and round uses in `styles/view-shared.css` (2D, its key, and the pair of references) and `views/worldMap/controller.ts` with `styles/world.css` (World Map and its key).
  - `--wire-opacity: 0.7` in `styles/theme.css:16`.
  - The marble's veins in `views/forceGraphAppearance.ts`.
- **Checked by.** `palette.test.ts` ("draws the 2D and World wires in the roles' colours"), and `spatial-legend.spec.ts` and `world-map.spec.ts` for the keys.
- **Status.** Holds.
- **Do and don't.**
  - *Do* carry the roles into the 3D map, while marbles are drawn (Tuning → Colour → Marbles → On; off by default since 2026-11-19), through the marble's veins, which are a file's own share of offering and using.
  - *Don't* colour a 3D wire by direction. That was tried on 2026-10-30 and withdrawn at the owner's eye the next day: on a dense web, "too many connectors drawn ... to confer any ability for the end user to understand what color means on any one connector".

**Rule: a file's kind is told by colour, in both maps.** In the 3D map and in a closed directory's cells in the 2D map, a file's colour is its kind.

- **Why.** Owner, 2026-11-17, weighing "drab", "loss of category information via color" and "mild color meaning collision": "I still aesthetically lean towards "mild color meaning collision" as the better of the 3 options" ([direction](../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner)). A 3D map without strong colour was refused.
- **Where.** `kind.*`, read by `spatialNodeStyles()` in `views/forceGraphAppearance.ts`.
- **Checked by.** `closed-directory-looks.spec.ts` ("a cell takes its file's kind's colour") and `spatial-legend.spec.ts`.
- **Status.** Holds.

**Rule: one hue answers one question.** No two meanings that can stand in one view share a colour or sit near one. This is semantic colour in the strict sense.

- **Why.** Principle: hue is the strongest channel for telling categories apart (Munzner's ranking of identity channels). It only works if each hue has one meaning to learn. This is also why the owner wants colours "colored by salient information that their eyes can learn and adjust to" ([the colour record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/history.md)).
- **Status.** Holds across all seven palettes (`shortfalls(p) === []` since 2026-11-25 / 2026-12-02), with two deliberate kin-meaning exceptions: `hasTests.mark` shares a hue family with `kind.test` and `hasDocs.mark` shares a hue family with `kind.document` (kin concepts), while every distinct identity pair clears the OKLab and CVD separation floors below. The owner accepts a *mild* likeness between a kind's colour and a role's as the least bad trade-off so far rather than adopting drab neutral spheres.

**Rule: identity colours clear the distance floors.**

- **The rule.** Any two identity colours that can stand in one view are at least **15 apart in OKLab × 100** for full colour vision, and at least **8 apart** under simulated protanopia and deuteranopia (full severity). Each also stands at **3 to 1** against the page, a card and the 3D ground.
- **The terms.** **OKLab** is a colour space whose distances follow perceived difference. **Protanopia** and **deuteranopia** are the two red-green colour blindnesses, which together affect about 8% of men.
- **Why.**
  - Principle: WCAG 1.4.11, Non-text Contrast (AA), asks 3 to 1 of graphics needed to understand content.
  - Distinguishability floors are practitioner heuristics, not a standard. Petroff's published sets use comparable minimum distances (CAM02-UCS 16 to 20).
  - Measured: the floors are the colour pass's proposal ([how distances were measured](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/README.md#how-distances-were-measured)).
- **Where.** `shortfalls()` in `palette.test.ts`.
- **Checked by.** `palette.test.ts`, "a valid palette".
- **Status.** Holds for all **seven** palettes (`shortfalls(p) === []` for `GRAPHITE_VIVID`, `MOONLIT_INK`, `SLATE_STRUCTURE`, `TODAY` / Legacy, `AURORA_NIGHT`, `ROSEWOOD_JADE`, and `PAPER`), including `signal.cue` vs `history.changed` (`>= 18` full, `>= 10` CVD), `signal.cue` vs `kind.directory` (`>= 15` full), `hasTests.mark` and `hasDocs.mark` vs roles and vs each other (`>= 15` full, `>= 8` CVD), `text.onSelected` on `state.selected` (`>= 4.5:1`), `text.cardUnconnected` on both `card` and `cardHover` (`>= 4.5:1`), `doorway.sun.text` / `doorway.moon.text` (`>= 4.5:1`), and zero `secondValues` drift.

**Rule: the interface wears no data colour (neutral chrome).**

- **The rule.** What is selected, active, pressed or focused is drawn in a neutral (or distinct non-data chrome accent), so that every data hue on the screen carries information.
- **The term.** **Chrome** is the interface around the data.
- **Why.** Principle: in a picture made of data, chrome in a data hue reads as data. Carbon's data-visualisation guidance and the colour pass both state it.
- **Where.** `state.selected` across the seven palettes.
- **Checked by.** Nothing.
- **Status.** *Proposed* as a strict invariant (Graphite Vivid, Moonlit Ink, Slate Structure, Aurora Night, Rosewood Jade, and Paper separate selection chrome from data hues; `Legacy` preserves historical blue selection chrome).

**Rule: solar gold is the event.**

- **The rule.** The changed file of the history step shown wears lemon-solar gold (`history.changed`: `#ffe638`/`#ffe438`/`#ffe848`, dark gold in Paper, `>= 18` OKLab from coral-amber `signal.cue`) as a crisp Fresnel rim in 3D and outer ring/glow in 2D (preserving underlying kind colours and marble veins since 2026-11-24).
- **Why.** Owner, 2026-10-31 and 2026-11-24: changed files must stand out immediately during history playback without erasing kind or marble identity, and must stay unambiguously distinct from amber backward-wire cues.
- **Status.** Holds across all **seven** palettes (`palette.test.ts` verifies `>= 18` full / `>= 10` CVD separation from `signal.cue`).
- **At the innermost thing drawn, in both maps.** A change is shown on the smallest thing the picture draws for the changed file: its sphere, dot, or card where one is drawn, else the bubble, skin, or closed box that holds it. In 2D a changed card wears the history's solar-gold ring/glow under Glow, and a closed directory holding a file the step changed or deleted wears it on its border or drawn outline (`styles/local.css`, the history block). The cells inside a closed box are not lit one by one; the box stands for them.
  - Why: owner, 2026-11-11, of the 3D bubbles: "I don't see any of the nodes deep inside the bubbles lighting up when they were affected by a commit" ([Turn 6 of the November 10 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-10/2026-11-10.1.record.md#turn-6)); carried into 2D when the history came to it ([Turn 34 of the November 18 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-34)).
  - Checked by: `tests/e2e/history-emphasis.spec.ts` (3D) and `tests/e2e/history-2d.spec.ts` (2D boxes).

**Rule: amber is the one warning hue the chrome keeps; availability wears a quiet neutral dot.**

- **The rule.** The 3D button's cue, that connections run backward in the 2D map (where left-to-right direction is meaningful; never in a folder's grid), is coral-amber (`signal.cue`), and so is each connection it counts where the 2D map draws it: a returning connection's laces and its route, and a settled forward wire whose route doubles back (never transient mid-move wires crossing as a pin rearranges the cards, 2026-12-05). Among what is held no line leads back since the evening of 2026-12-24, because one file of a circle stands twice, and the button stays quiet; with **Twins** off the whole returning line is amber, runs along the foot of the innermost folder that holds the circle, and the button counts it. Errors are red. By contrast, whenever **Show connections** is `Off` and hides resting connections among shown items — across the World Map, 3D Local Map (Structure or Flow), and 2D Local Map — the **Show connections** toolbar button shows a quiet 5 px neutral corner dot (`.has-unshown-connections`, `var(--text-panel-muted)`, no border change, no glow, no pulse) with an exact hidden-count tooltip rather than warning amber or pressed chrome (originally on `Flow` from 2026-11-25, unified onto **Show connections** across all three views on 2026-12-15 to prevent alarm fatigue and mode ambiguity).
- **Why.** Owner, 2026-11-02: they asked for the 3D button to light on a file with many returning connections (the Explorer design, "The 3D button's cue"). Owner, 2026-11-19, of the button lit over a picture whose returning wires they could not find: "We should probably use that alert color to call attention to the specific wires which are violating the left/right arrangement rule." ([Turn 23 of the November 18 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-23)). Owner, 2026-12-04 (Turn 3): noticed the split-second amber flash when opening Flow or switching Structure to Flow and judged the cue "more useful in flow where direction is meaningful". The withdrawal of colour by direction on 3D wires (2026-10-31) was of a dense web; the 2D map draws few such connections.
- **Where.** `signal.cue` and `signal.error`; the laces' fill, and mid-move `.doubling` suppression in `views/localView/connections.ts`; `returningReferences` in `views/localView/returning-connections.ts`; `.thing-line--back` in `styles/things.css`; Flow-only gating in `index.ts`; the route's and a doubling wire's stroke in `styles/local.css`. The count and the marks share one test, so the button and the map cannot disagree.
- **Checked by.** `backward-cue.spec.ts`; `returning-connections.spec.ts` (the laces and the route); `local-map-branches.spec.ts` (a settled doubling wire); `returning-connections.test.ts` (what returns among what is held).
- **Status.** Holds.

### Strength: opacity that carries meaning

Each value below is a meaning, not decoration. Values are read from the files named.

| Where | State | Value | Source |
| --- | --- | --- | --- |
| 2D map | a wire at rest | 0.7 | `styles/theme.css:16` (`--wire-opacity`) |
| 2D map | rows and cards unrelated to the hovered symbol | 0.5 (Tuning, `hoverDimSymbols`) | `persistence/local-storage.ts:58`; `styles/local.css:178, 200, 211` |
| 2D map | wires unrelated to the hovered symbol | 0.1 (Tuning, `hoverDimConnections`) | `persistence/local-storage.ts:59`; `styles/local.css:195` |
| 2D map | a closed directory's cells at rest | 0.5, whole under pointer or focus | `styles/local.css:420, 430, 435` (`--cells-quiet`) |
| 3D map | a sphere outside the hovered file's reach | 0.2 | `views/forceGraphView.ts:1860` |
| 3D map | a sphere at the frontier, beyond the hops | 0.4 (a wrapper 0.6) | `views/forceGraphView.ts:1854, 1860` |
| 3D map | a document shown by the unified `Show Docs` switch, at any hop shown | 1: the switch asked for it, as a pop asks for what it releases (2026-11-27; unified 2026-12-06) | `views/forceGraphView.ts` (`atFrontier`) |
| 3D map | a reference wire: local, whole root, hovered, to the frontier, hidden, on a path | 0.3, 0.16, 0.5, 0.12, 0.025, 0.9 | `views/forceGraphView.ts:1895–1901` |
| 3D map | containment and document wires: shown, dimmed, hidden | 0.35, 0.15, 0.08 and 0.4, 0.15, 0.04 | `views/forceGraphView.ts:1891–1892` |
| 3D map | a reference wire in the Structure layout | 0.5 | `views/forceGraphView.ts:1896` |
| 3D map | a cited-by wire: shown, dimmed, hidden | 0.55, 0.2, 0.06 | `views/forceGraphView.ts:1894` |
| 3D history | an unchanged sphere or wire under Dim | loses 0.8 of its alpha | `views/forceGraphEmphasis.ts:26` |
| 3D history | a changed wire under Glow | 0.85 | `views/forceGraphEmphasis.ts:28` |

**Rule: nothing is drawn above rest.**

- **The rule.** A hover or a pin fades what is unrelated. Nothing related is raised above how it stands at rest.
- **Why.** Owner, under principle 2. Measured by the root on 2026-11-15: a wire's bloom came from its glow, not its opacity, and lighting a hovered wire broke the oldest rule of the 2D map ([the Explorer design, "Tone on the 2D map"](../architecture/live-documentation-explorer.md)).
- **Checked by.** `local-map-tone.spec.ts`.
- **Status.** Holds in the 2D map.
- **The two exceptions the owner asked for.**
  - A path's wires at 0.9 in 3D: owner, 2026-10-30, a path reads over its web.
  - The glow on a pinned row or file (`--offers-pin-glow`).

### Glow, as distinct from shadow

**Rule: a shadow says height, a glow says meaning.** A shadow is offset and black. A glow is centred (`0 0 Npx`) and wears a meaning's colour. The two are never used for each other's job.

- **Why.** Principle: one visual variable, one job (Bertin). Here a glow is a meaning's halo, never a depth cue.
- **Where.**
  - Glows: `--offers-pin-glow` and `--uses-pin-glow` (`styles/theme.css:10–11`), `--has-tests-glow` (`theme.css`), and `--backward-glow` (`styles/local.css:321–324`). (`hasDocs` uses the card's own edge with no halo or glow; the Backing Marks → Rings trial lever was retired on 2026-12-06.)
  - Shadows: see [Layering](#layering-and-elevation).
- **Checked by.** Nothing.
- **Status.** *Broken.*
  - A glow is not always centred. The has-tests glow is offset, `0 12px 24px` (`styles/view-shared.css:102`) and `0 3px 6px` (`:309`), and the subject card wears an offset blue one, `0 12px 30px` in the selected colour (`:86`). These are coloured shadows: they do a shadow's job and a glow's at once.
  - More things glow than the two the owner asked for (principle 2): besides those three, `0 0 6px currentColor` (`view-shared.css:511`), the Internals pin (`:533`), the legend's samples (`0 0 5px`) and the 3D button's cue.
  - For the has-tests glow the record gives no reason (see the findings).

**Rule: on a light ground a mark is printed, not lit.** Whether a palette's page is light or dark is read from its colours (`groundKey` in `palette.ts`: the page's relative luminance over a half), never declared and never named, and the page's root says which (`data-ground`, written by `applyPalette` in `dom.ts`). On a light ground a 2D pin is its role's colour whole, with no glow (`styles/view-shared.css`, after the pins' own declarations), and the legend's samples with it.

- **Why.** Paper, 2026-12-02. On a dark ground a translucent fill with a glow reads as a small light, brighter than the card it stands on; on paper the same fill read as a pale pastel, weaker than the wire that ends at it, and its glow as a smudge. No code should assume a dark ground, as no code should assume a hue (the owner, 2026-12-02: "No code should assume a hue").
- **Checked by.** `palette.test.ts` ("finds a palette's ground light or dark by its page, never by its name"), and by eye in the Paper trial's pictures.
- **Status.** Holds for the pins. The other glows are drawn on paper as tinted soft shadows and halos still: the pinned row's, the test-backed ring's, the documented ring's under Rings, and the history's Glow emphasis, each listed in the Paper trial's README.

---

## Typography

### What is in use: type

Counted from the stylesheets on 2026-11-18. Every word on screen is set in CSS; no canvas draws text in its own font.

- **Families:** 5 `font-family` values, one of them `inherit`, and three more stacks written inside `font` shorthands in `styles/world.css` (`:35, 285, 438, 469, 538, 750`). So three proportional stacks and four monospace ones:
  - `"Segoe UI", sans-serif` is the body and the symbol labels (`styles/theme.css:33`, `styles/view-shared.css:137`);
  - the World Map's `system-ui, -apple-system, "Segoe UI", sans-serif` (`world.css:35`) and `system-ui, sans-serif`;
  - `"Fira Code", "Consolas", monospace`: Knowledge Center;
  - `'SF Mono', Consolas, 'Liberation Mono', Menlo, monospace`: the symbol badge;
  - bare `monospace`: the type badge, the search shortcut and the Tuning readouts;
  - the World Map's `ui-monospace, Consolas, monospace`.
- **Sizes:** 16 distinct values in 172 declarations, from 8 to 28 px (recounted 2026-11-19, after the reader's headings became relative).
  - 13 px: 43; 12 px: 40; 11 px: 33; 10 px: 17. These four carry 133 of the 172.
  - 14 px: 10; 15 px: 7; 16 px: 3; 18 px: 4; 9 px: 3; 22 px: 2.
  - 8, 17 and 28 px: 1 each.
  - The rest are relative: `1em`, `0.9em`, `0.95em`, and `calc(1em + 1px)` to `calc(1em + 3px)` for the reader's headings.
- **Weights:** 4 values. 600 in 23 places, 500 in 9, 400 in 5, `bold` (700) in 4.
- **Line heights:** 22 distinct values. The commonest are 1.5 (8), 1.4 (4), 1.65 (4), 1.55 (3) and 1.6 (3); the rest are fixed pixel lines on the 2D map, set from its layout.
- **Letter spacing:** 10 distinct values, in em and in px.
- **Case and style:** `uppercase` in 15 places, all section labels; `italic` in 6.

### Rules for type

**Rule: rank is told by value first, then weight, then size (type hierarchy).**

- **The term.** **Type hierarchy** is the order in which the eye meets text.
- **The rule.** Where sizes are fixed by layout, as on a 2D card, rank is carried by value. Weight comes next. Size is used only where the layout leaves it free.
- **Why.**
  - Owner, 2026-11-15, "font hierarchy".
  - Measured: the card's sizes are held by its fits, so value is the free channel ([the designer's reading](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/designer-eye/README.md)).
- **On the 2D map at unit scale.** The file name uses 15 px type, the symbol name 13 px and the path and short description 12 px. Keep names brighter than their prose in each palette.
- **As the map zooms out.** The file name grows on its card from scale 0.63, so that it stays about 9.5 px on the screen while its card has room (principle 5). It was 17 px from December 19 to 22, to meet the labels that then took over at 0.65.
- **Checked by.** `local-map-tone.spec.ts` for contrast and the motion sheet for the painted title through zoom.

  The reader's headings are sized from the prose they head since 2026-11-19: `calc(1em + 3px)`, `+ 2px`, `+ 1px` and `1em` for h1, h2, h3 and h4 to h6 (`styles/shell.css`, `.reader-prose`). In the panel beside the map that is 16, 15, 14 and 13 px over a 13 px body, as before; in the reading dialog, 18, 17, 16 and 15 px over 15 px. Until then the dialog's h3 stood at 14 px, smaller than the body under it. Checked by `shell-accessibility.spec.ts` ("no heading in the reading dialog is smaller than the prose it heads"). The headings still step by one pixel, which is the type scale's open question below.

**Rule: keep the directory name at least as legible as the files inside it wherever the handle fits.**

- **The rule.** An open folder's handle grows as the view steps back, up to 2.9 times, inside its 60 px strip, and gives up its parents before its own name. A closed folder's name grows as a file's does.
- **Why.**
  - Principle: a map sets a country's name larger than its cities'.
  - Measured by the root on 2026-11-15: an opened directory's label had shrunk to 6 px beside file names held at 13 px ([the Explorer design, "A directory's handle, at every zoom"](../architecture/live-documentation-explorer.md)).
  - The owner's remark of that day, that directories in the 2D map "still aren't exceptionally _useful_ (interaction-wise) at high zoom-outs because there are no buttons to interact with at that distance" ([Turn 1 of the November 15 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)), is about controls, not the size of a name; it is the reason for the handle's target below, not for this rule.
- **Where.** `views/localView/directory-handle.ts`, `styles/local.css` and `styles/things.css`.
- **Checked by.** `closed-directory-looks.spec.ts` and `directory-handle.test.ts`.
- **Status.** Holds.

**Rule: held sizes step by 1.2 and stay within four fifths *(superseded 2026-12-11 by pure-GPU monotonic zoom, Principle 5)*.**

- **Historical rule (retired 2026-12-11).** Earlier 2D zoom held text sizes at 20 % discrete zoom steps (`STEP_RATIO = 1.2` in retired `views/localView/ladder-steps.ts`). On 2026-12-11 one continuous `translate3d + scale` transform replaced the steps, so that zooming never makes text jump or lays the page out again.
- **Why.** Owner, 2026-11-06 ("Clamps as in "prevent runaway goofy rendering results that emerge from extreme inputs"", [Turn 19 of the November 5 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-19--november-6)), superseded on 2026-12-11 by pure-GPU monotonic zoom ("Perf and smoothness of experience across zooms is what I'm looking for here").
- **Checked by.** `tests/e2e/pure-gpu-zoom.spec.ts` and `tests/e2e/card-ladder-boxes.spec.ts`.
- **Status.** *Superseded 2026-12-11* (see Principle 5).

**Rule: a 3D name appears at the last second, then keeps its size.**

- **The rule.** A file's name in the 3D map is drawn when its sphere is drawn at 12 px (Name At, a Tuning lever; 18 px until 2026-11-24), on hover, or for things the person asked about. At zero hops, what stands alone one step from what was asked about is named at rest whatever size it draws: a lone file, and since the evening of 2026-11-27 a document a Display switch shows, where the picture holds a handful of things. A drawn name keeps its reading size.
- **Why.** Owner, 2026-11-02: "we don't draw a node's name (unless hovered over) until _the very last second_ ... our current system is overexcited to draw text". Lowered from 18 px to 12 px on 2026-11-24 after the Tuning defaults sweep showed primary nearby spheres remaining unlabeled at ordinary 3D orbit distances.
- **Where.** `persistence/local-storage.ts` (`nameAt: 12`) and `views/forceGraphLabels.ts`.
- **Checked by.** `forceGraphLabels.test.ts`.
- **Status.** Holds.

**Rule: italic stands for what is not drawn.**

- **The rule.** Italic marks text that speaks of something not itself on screen:
  - a placeholder (`.pin-tray-absent`);
  - a summary of more (`.search-row--apart`, the destination's files no path connects; the search's counts of what its limits leave out left italic words for an arrow and a number on 2026-11-21, `.search-fold`);
  - a status (`.loading-indicator`);
  - where a file lives (`.node-directory`);
  - in the reader, a reason the file's reader drew no line for names it read (`.dep-unlinked`, since 2026-12-04), its words italic and its edge dashed, beneath the true lines' solid ones; the names it opens to are the code's and stay upright.
- **Why.** Owner, 2026-11-07, of the "dashed, italic quiet" of the row that gathers the references no name owns, Internals (off the card for the one day of 2026-12-22): "'As Built' is by far the most aesthetically pleasing so far" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)). The other uses fit the same reading. No source states the general rule.
- **Checked by.** Nothing.
- **Status.** *Proposed*, as the reading that makes its uses one rule.

**Proposed rules, not yet the product's.**

- **A named type scale.** The product's sizes step by single pixels: 10, 11, 12, 13, 14, 15 and 16. Steps that close make no scale the eye can learn. A type scale gives each step a role (caption, label, body, title, heading) and a ratio between steps.
  - **Why.** Principle: hierarchy is read from differences, and a difference the eye cannot see is no difference (Tufte's smallest effective difference, applied to size). Material 3 and Carbon each publish a named scale with its roles.
  - **What to do.** The findings give the roles the product's sizes already fall into, and a scale that keeps the map's held sizes.
- **Two weights for words, three at most.** Regular (400) for reading and semibold (600) for names and headings. 500 only where a third step is defended. `bold` and 600 are not both used for one role.
  - **Why.** Principle: Carbon ships three weights and keeps semibold off long text.
  - **Today.** `.node-title` is `bold` while a closed directory's name is 600 (`styles/view-shared.css:107`, `styles/local.css:484`).
- **The smallest word is 11 px in the chrome.** No word a person must read is set under 11 px. A decorative marker may be smaller.
  - **Why.** WCAG sets no minimum size. Material's smallest role is 11 px and Carbon's 12 px.
  - **Today.** 9 px words exist: the type badge (`view-shared.css:470`) and the search row badge (`search.css:244`).
- **One family stack for each voice.** One proportional stack that reads well on every platform, and one monospace stack.
  - **Why.** Measured: off Windows, `"Segoe UI", sans-serif` falls to whatever generic sans the system has. The 2026-11-15 pictures had to borrow Segoe UI's metrics to judge widths.
  - **Today.** Three proportional stacks and four monospace ones (above). The World Map already uses a system stack, `system-ui, -apple-system, "Segoe UI", sans-serif` (`styles/world.css:35`), so the product holds both answers at once.

---

## Shape

### What is in use: shape

The values of `border-radius` in the stylesheets on 2026-11-18: 14 distinct values in 107 declarations.

| Value | Uses | Where, by role |
| --- | --- | --- |
| 4px | 35 | Buttons and inputs; badges; the pinned row's highlight |
| 6px | 16 | The 2D file card (`.node-card`, `view-shared.css:66`); toolbars of controls; the search input; World tools |
| 50% | 15 | Circles: anchor dots, legend samples, the history thumb, round buttons |
| 8px | 11 | Floating surfaces: menus, search results, the pin tray, the history panels, World help and tour |
| 3px | 9 | Small inline controls: a row's Pin and More, the directory handle, `kbd`, the type badge |
| 2px | 4 | Hairline marks: a slider track, a checkbox tick, a legend sample |
| 12px | 4 | Large containers: the reading card, the closed directory box, the directory ancestor preview, the Knowledge Center panel |
| 5px | 3 | A focus outline's shape round a 4px thing; a directory cell; the reading counts |
| 999px | 3 | Pills: the view toolbar, the filter toggles; the ring around a cell under the pointer |
| 10px | 3 | The reading dialog; the tests' ring round a card; the closed directory's tab shape |
| 0, 9px, 24px, `7px 7px 3px 7px` | 1 each | A cell; the ancestry bar; the round closed shape; the ancestor tab |

### Rules for shape

**Rule: a card's corners are rounded.** A 2D file card has rounded corners.

- **Why.** Owner, 2026-11-04: "I cannot stress enough how "Card" really does carry the semantics of trading/playing cards" ([Turn 15 of the November 3 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-15--november-4)). A playing card's rounded corner is part of how it is recognised; that reading is the author's, not the owner's.
- **Status.** Holds at 6px.

**Rule: a circle is a thing, a pill is a choice.** `50%` draws a circle, which is a mark standing for a thing: an anchor dot, a cell, a legend sample. `999px` draws a pill, which is a control holding a set of choices: the view toolbar, the filter toggles.

- **Why.** Principle: shape similarity groups like with like (Gestalt similarity). The owner's "bags of cells" made the round mark the file's sign.
- **Status.** *Broken.* Controls are drawn as circles too: the zoom buttons (`styles/view-shared.css:324`) and the World Map's help button (`styles/world.css:461–464`) are `50%`, and the shape table above counts "round buttons" among its circles. The ring drawn around a cell in a handle under the pointer is `999px` (`styles/local.css:440`), which on a cell's square box is a circle; a directory's cell has a 5px ring (`local.css:441`). The product's practice may be the simpler statement: a single round thing, mark or button, is a circle, and a row of choices is a pill. Which statement the product keeps is in the findings.

**Proposed rules, not yet the product's.**

- **A radius scale of five steps and full.** Hairline 2, control 4, surface 8, container 12, and full (a circle or a pill). Each surface takes the step of its role, not of its size.
  - **Why.** Principle: Material 3 and Atlassian each publish a short named scale. A role-based scale makes the corner itself say "control", "panel" or "container".
  - **Today.** Four values sit outside that scale: 3, 5, 6 and 10 px.
- **Nested corners are concentric.** Where a rounded thing sits inside another with padding *p*, the outer radius is the inner radius plus *p*, and the inner radius is never larger than the outer.
  - **Why.** Principle: concentric corners keep the gap between two edges even (practitioner convention, as Cloud Four writes it up). Uneven gaps are "work for the eye" under principle 1.
  - **Checked by.** Nothing.

---

## Spacing and sizing

### What is in use: spacing and sizing

Counted from the stylesheets on 2026-11-18:

- **padding:** 82 distinct values in 180 declarations.
- **margin:** 50 in 167.
- **gap:** 24 in 92 by the first count; 22 in 85 by a second count of `gap` alone, which suggests the first also counted `row-gap` and `column-gap`. The two counts were not reconciled; until a check holds them, take the gap figures as approximate.

The gaps, by frequency in the first count: 6 (16), 4 (14), 12 (12), 8 (11), 10 (10), 2 (5), 14 (3), 24 (2), 20 (2), 3 (2), 28 (2), then single uses of 0, 1, 5, 7 and 18 px, and three compound or variable values.

**The 2D map's own geometry is a separate system.** It is measured in map units and held by the layout's unit tests. It is not the chrome's spacing. Its values:

- the column unit, `LAYOUT_UNIT = 64` (`views/localView/branch-renderer.ts:762`);
- the routing lanes, `LANE_PITCH = 7`, `LANE_PADDING = 6` and `LANE_MARGIN = 10` (`views/localView/branch-routing.ts:7–13`);
- the directory handle's line, air and indent, 15, 6 and 16 (`views/localView/directory-handle.ts:17–41`);
- the gap between a name and its controls (`4 px`, formerly `CONTROLS_GAP` in retired `views/localView/held-lines.ts`).

### Rules for spacing and sizing

**Rule: a box never changes size with the zoom.** On the 2D map, a card's and a closed directory's box in map space is fixed. Inside it, each part is bounded by the room of the box it belongs to. Where that room runs out, the part follows the map or leaves the picture.

- **Why.**
  - Owner, 2026-11-05: "keep the card the same size".
  - Owner, 2026-11-06: "things exceeding boundaries at very distant zoom-outs" ([the Explorer design, "The far and overview bands"](../architecture/live-documentation-explorer.md)).
- **Checked by.** `card-ladder-boxes.spec.ts`, `closed-directory-looks.spec.ts` and the design audit.
- **Status.** Holds.

**Rule: a card is portrait.** The default card composition is taller than wide.

- **Why.** Owner, 2026-11-04: "Prefer portrait in general if the aim is to have Live Documentation look good on many many different screen sizes. Plus, a Card is more portrait." ([Turn 2 of the November 4 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2)).
- **Status.** Holds.

**Rule: a directory's handle is at least 24 px tall where it is pressed.** Through the reading and connections looks, a directory's handle is pressable over the strip's whole height, at least 24 px on screen.

- **Why.** Principle: Fitts's law. Also WCAG 2.2 success criterion 2.5.8, Target Size (Minimum), level AA, which asks 24 by 24 CSS px. Owner, 2026-11-15: directories "still aren't exceptionally _useful_ (interaction-wise) at high zoom-outs because there are no buttons to interact with at that distance" ([Turn 1 of the November 15 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)).
- **Status.** Holds through the reading and connections looks. At the overview look the handle is 21 to 12 px tall, held as tall as the strip allows. Target sizes as a whole belong to the interaction half.

**Proposed rule: one spacing scale for the chrome.** Every padding, margin and gap in the panels, toolbars and dialogs takes a step of 0, 2, 4, 6, 8, 12, 16, 24, 32 or 40 px.

- **Why.** Principle: a constrained scale makes equal relationships look equal, and it is what Carbon (2, 4, 8, 12, 16, 24, 32, 40, …), Atlassian (which includes 6) and Polaris publish.
- **Today.** Measured on the gaps: most already fall on this scale (69 of 92 by the first count, 59 of 85 by the second). The rest are 10, 14, 18, 20, 28, 1, 3, 5 and 7.
- **Not covered.** The map's own geometry, above, is not under this rule.

---

## Layering and elevation

### What is in use: layering

**`z-index`:** 22 distinct values in 44 declarations, falling into two bands:

| Band | Values | What stands there |
| --- | --- | --- |
| Inside a view | −1, 1, 2, 3, 4, 5, 6, 20, 28, 30 | Highlights under their rows; the 3D label layer; the wires layer; anchor dots and hubs; the World's HUD, help, evidence and tour |
| The application | 100, 104, 105, 106, 110, 160, 200, 300, 999, 1000, 1200 | The sidebar and controls (100); the 2D-to-3D transition and the history step panel (104, `styles/history.css:66`); the history scrubber and the perspective controls (105); the pin tray (106); the scrubber while its finder is open (110, `history.css:10`); the view toolbar (160); the detail panel and search results (200); the search bar (300); the reading dialog and its backdrop (1000 and 999), and the narrow reader (1000); a card's menu (1200) |

There are ties at 100: the sidebar, the controls, the path report and the directory ancestor preview. Whether any two of them overlap in one stacking context was not checked. The detail panel is declared at 200 (`styles/shell.css:301`) and again at 1000 (`shell.css:440`); the second is inside the narrow-screen media query, where the reader becomes the full-screen modal, so it is deliberate, not a conflict.

**Shadows:** 36 distinct `box-shadow` values in 44 declarations. Of those, 16 are elevation shadows: offset, black at 0.2 to 0.6. The others are glows and stacked-card edges.

**Frosted panels:** backdrop blur at three values: 8, 10 and 14 px.

### Rules for layering

**Rule: elevation is told by tone first, shadow second.** See the tonal elevation rule under [Grounds and lines](#grounds-and-lines-dark-interior). A shadow is added only to what floats over the map (menus, panels, dialogs), never to what stands in it.

- **Why.** Principle: Material's dark theme and Carbon's layering. On `#18181a` a black shadow has little room to read.
- **Checked by.** Nothing.
- **Status.** *Broken*, in both halves. Tone does not carry height (the floating panels stand on `ground.deep`, under [tonal elevation](#grounds-and-lines-dark-interior)), and a map card casts an elevation shadow at rest: `.node-card` has `0 2px 6px` black at 0.28 (`styles/view-shared.css:70`), never overridden (the only `box-shadow: none` rules are at `styles/local.css:518` and `styles/reading.css:227`). The stacked closed-directory look draws its under-cards as offset solid edges, which are a shape, not a shadow.

**Proposed rule: named layers, not numbers.**

- **The rule.** Every `z-index` is one of a short list of named layers, each a custom property in `styles/theme.css`:
  - `map` (0 to 30, inside a view);
  - `map-overlay` (the controls, the tray, the scrubber);
  - `chrome` (the sidebar, the toolbar);
  - `panel` (detail and search results);
  - `search`;
  - `modal` (the backdrop and the dialog);
  - `menu` (above all).
- **Why.** Principle: Atlassian publishes exactly such a list (card, navigation, dialog, popup, blanket, modal, flag, tooltip). Named layers make "what stands over what" a decision, not a race of numbers.
- **Today.** Measured: ties at 100, and one component at two layers.

**Proposed rule: three elevation shadows.**

| Level | Shadow | For |
| --- | --- | --- |
| raised | `0 2px 6px` black 0.3 | small floating controls |
| floating | `0 8px 24px` black 0.4 | menus, results, the tray |
| modal | `0 12px 40px` black 0.5 | dialogs and panels over the map |

Only the middle one is today's: `0 8px 24px` at 0.4 recurs three times (`styles/history.css:21, 66`; `styles/local.css:337`). The nearest to "raised" is the card's `0 2px 6px` at 0.28 (`view-shared.css:70`), and the nearest to "modal" the step dialog's `0 12px 40px` at 0.6 (`history.css:87`); neither level's value exists as written. Today there are 16 elevation shadows across nine offsets and eight strengths. Among them the World Map's are `0 12px 40px` at 0.22, `0 8px 30px` at 0.18 and `0 2px 10px` at 0.12 (`styles/world.css`).

---

## Iconography

### What is in use: icons

**SVG line icons.** 16 SVG icons on a 24-unit grid (`viewBox="0 0 24 24"`), stroked in `currentColor` with round caps and joins. Their drawn sizes are:

| Size | Where |
| --- | --- |
| 18 px | `iconButton` (`panels/icon-button.ts:7`); the search marker (`shared/template.html:512`) |
| 20 by 16 px | the three view icons (`shared/template.html:28–34`) |
| 14 px | a card's Pin, More, Close, Recentre and Read (`views/localView/card-factory.ts:194–227, 327`; `card-reading.ts:71`; `branch-renderer.ts:687`) |
| 13 px | a symbol row's Pin and More (`card-factory.ts:890, 900`), at stroke 1.7; a directory's controls are held at 13 px by CSS (`styles/local.css:447`) |
| 12 px | the pin a pinned file's 3D name carries after its words (`pinGlyph` in `views/forceGraphView.ts`, `.force-graph-pin` in `styles/graph.css`), at stroke 2, since 2026-11-27 |
| 11 px | the reveal-connections mark (`branch-renderer.ts:1713`) |
| variable | the disclosure chevron (`directory-handle.ts:53`) |

Their strokes are 1.5 (most), 1.6 (the view icons), 1.7 (a symbol row's Pin and More; the reveal mark), 2 (the pin on a pinned 3D name, where 1.5 at 12 px drew a line under a pixel) and 2.5 (the chevron). More is a filled glyph of three dots. Pin is drawn in four places, and the pin tray's toggle draws a different pin from the other three (`panels/pin-tray.ts:62`, against `PIN_ICON`, which the 3D actions and since 2026-11-27 a pinned 3D name draw, and `PIN_GLYPH`, the cards', the same path written twice).

**Text glyphs used as icons.** These render in whatever font the system gives (`template.html` is `packages/explorer/src/shared/template.html`):

- `←` and `→` for Back and Forward (`template.html:20–21, 567–568`);
- `◀` and `▶` for Collapse and Open navigation (`:22`, and `index.ts:1220`, which swaps them);
- `⟲` for Return to reading size (`:560`);
- `+` and `-` for Zoom In and Zoom Out (`:558–559`);
- `×` for Close details (`:571`) and for the search's clear (`:519`);
- `?` for the World Map's help (`views/worldMap/controller.ts:296`);
- `▶` and `▼` in the bundled tree (`panels/sources-view.ts:327, 453`).

**Drawn in CSS.** The history dialog's disclosure is drawn with borders (`styles/history.css:99`), and so is the sidebar's summary marker (`styles/shell.css:1004`).

### Rules for icons

**Rule: a repeated action is an icon with a name.** An action that recurs (Pin, More, Close, Read, Recentre) is drawn as an icon, not a word. It carries an accessible name and a tooltip saying what it does.

- **Why.**
  - Owner, 2026-10-01: "There is no reason for "Release", "Pin All", and "Read" to be buttons with text instead of interactible elements whose aria attributes yield a proper accessible textual equivalent for those who are visually imparied or those who wish to hover for a tooltip." ([Turn 44 of the September 30 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-44)).
  - Owner, 2026-10-30: "If you look at a piece of software like Microsoft Teams, you see that everything is an icon ... hovering over any icon gives you a good idea of what it is with a tooltip."
  - Principle: WCAG 4.1.2, Name, Role, Value.
- **Where.** `iconButton` sets `title` and `aria-label` from one label.
- **Checked by.** `labels-and-controls.spec.ts`.
- **Status.** Holds for `iconButton` and the card's controls. The text-glyph buttons are covered in the interaction half and the findings.

**Rule: a directory's sign is a disclosure chevron.** A closed directory's handle is led by a chevron pointing right. An opened one's points down. This is the sign a file tree draws, a **signifier**: the mark that tells a person what an object lets them do.

**What came out of a card says how it goes back in** (2026-12-23), by the same sign. A name that holds something has a chevron at the end of its line, which comes with the pointer. Once it is open that chevron stays and points down, and another stands before the title of the card that came out. A press on either puts it back. So does the cross at the card's corner, which comes with the pointer as a file card's own does.

- **Why.** Principle: Norman's signifier, and convention. The occasion was the owner's finding of 2026-11-15 that there were "no buttons to interact with at that distance" ([the designer's reading, item 4](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/designer-eye/README.md)).
  - The owner, 2026-12-23, of the cards that names open into, which had no sign: "it wasn't clear how to make them go away" ([the day's record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-0149-utc)).
- **Where.** `chevronMarkup` in `views/localView/directory-handle.ts`; `openSign` and `closeButton` in `views/localView/thing-card.ts`.
- **Checked by.** `closed-directory-looks.spec.ts`, `held-picture.spec.ts`.
- **Status.** Holds on the map. The bundled tree draws `▶` and `▼`, and the history dialog draws a CSS chevron: three signs for one act.

**Rule: the 3D map's two arrangements each have one name and one icon.** The 3D map is arranged by **Structure** (its folders) or **Flow** (the connections among its files): Structure a calm 2×2 grid of rounded squares, Flow two open-ring pins joined by a horizontal-tangent S-curve Bézier wire (2026-12-05, owner Turn 5, Candidate 3; replacing the stepped directional streams tried earlier that day and the 1-to-2 Share-like fan of 2026-12-04). Structure stands first, as the default. The 2D map had the same two buttons from 2026-12-05 to 2026-12-22, when what is pinned took their place.

- **Why.** The owner, 2026-12-04 ([Turn 1 of the day's record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)): "take our 2D "Flow"/"Folder Grid" and 3D "Connections"/"Structure", and simply give them both the same icons in booth views and call them "Structure" and "Flow", with "Structure" as the default"; and on 2026-12-05 ([Turn 3](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/2026-12-05.1.record.md#turn-3) and [Turn 5](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/2026-12-05.1.record.md#turn-5)): "I think the older 3D structure icon of a grid layout was reasonable, and I think a single wire with two connecting pins, moving at some bezier-like angle is a reasonable "flow" icon", then choosing Candidate 3 from the matched toolbar sheets (`Screenshots/icon-candidates/grid-and-wire-{graphite,paper}.jpg`). Principles: consistency (Nielsen's fourth heuristic, one meaning to a sign) and semantic affordance (avoiding collision with universal platform icons like Share).
- **Where.** `STRUCTURE_ICON` and `FLOW_ICON` in `panels/icon-button.ts`; the buttons in `index.ts`.
- **Checked by.** `panels/icon-button.test.ts`; `labels-and-controls.spec.ts` ("the toolbar's groups stand parted by rules…"): each name is one button, and the two are drawn apart.
- **Status.** Holds since 2026-12-05; in 3D alone since 2026-12-22.

**Rule: one Show connections toggle governs resting connectors across every view (2026-12-15, World Map default updated 2026-12-18).** Resting connector visibility is orthogonal to spatial arrangement (`Structure` vs. `Flow`) and lives on one unified **Show connections** icon toggle (`CONNECTIONS_ICON` in `panels/icon-button.ts`, wearing the quiet 5 px `.has-unshown-connections` neutral dot and exact hidden-count tooltip whenever `Off` hides connectors among shown items) across the **World Map** (default `Off`, replacing World Map's road-only `Structure`/`Flow`), **3D Local Map** (default `Off` in both Structure and Flow, replacing retired `Tuning → Structure Lines`), and **2D Local Map** (default `Off`, where the pins' own connections still draw; `On` draws everything the opened folders and pins hold). Explicit `From → To` paths always draw regardless of the toggle.

- **Why.** Owner, 2026-12-14 ([Turn 19](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-14/2026-12-14.1.record.md#turn-19-2026-12-14t200019z)) and 2026-12-15 ([Turn 3](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-3-2026-12-15t002207z)): coherent hop-by-hop connection reveal across every scale that stays approachable at rest while preserving full structural mastery for practiced readers (*"Sekiro"*). World Map returned to default `Off` on 2026-12-18 ([Turn 8](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#turn-8-2026-12-18t040756z)) so connectors are discovered hop by hop on hover, focus, or pin rather than crowding the resting board.
- **Where.** `CONNECTIONS_ICON` (`panels/icon-button.ts`), `isShowConnectionsEnabled` (`types.ts`), `showConnectionsButton` (`index.ts`), `views/worldMap/controller.ts`, `styles/local.css`, `styles/world.css`.
- **Checked by.** `panels/icon-button.test.ts`, `tests/e2e/labels-and-controls.spec.ts`, `tests/e2e/pinning-asks.spec.ts`, `tests/e2e/world-map.spec.ts`.
- **Status.** Holds since 2026-12-15 (World Map default `Off` since 2026-12-18; one switch for the 2D map since 2026-12-22).

**Rule: in 2D, what is pinned is what is drawn.** An opened folder stands as a quiet grid with no wires. A pin leaves the pinned thing in the middle, what it uses on one side and what uses it on the other, gathered into their folders when they are many, with a line from name to name. Every folder that something here lies in goes round all of its own, and one goes round everything. A name's chevron opens a sheet of what it is made of, and a sheet's own names open the same way. Nothing dimmed is left standing behind them, and releasing the pin brings the folder back as it was.

**Rule: in 2D, cards that are pinned together share one measure** (2026-12-24). Every card is 288 units wide, 12 rows of 24, with 144 between columns, or 72 in a window too narrow for three. Every height is a whole number of rows, so that a name on one card stands level with a name on the next. A folder's name takes one row along its whole edge. Outlines lie 12 outside what is in them at the sides and 8 below, so that edges as far out as each other lie on one line.

- **Why.** The owner, [December 24](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md), of uneven card widths: "keeping it tight to just 1-2 quanta of width is going to serve us better for interpretability of the frame at a glance", and of folders: "All the better if you're enforcing harder squaring/grid-like constraints on how they get laid out". It costs the middles of long names.
- **Where.** `STEP`, `CARD`, `LANES`, `SIDE`, `FOOT` and `HEAD` in `views/localView/held-layout.ts`; `styles/things.css`.
- **Checked by.** `views/localView/held-layout.test.ts`, on 150 pictures made at random; `tests/e2e/held-picture.spec.ts`.

**Rule: a resting card is quiet.** With a mouse, a card at rest shows its name, its path, what it says of itself and its marks. Its buttons and, in a folder's grid, its counts come with the pointer or the keyboard's focus. A pressed pin stays, and so do the badges of what a name takes, gives, extends or implements: a wire tells only that two names meet, not that one *is* the other. On touch nothing is hidden, because nothing hovers. A file pinned whole has one ring, round the card.

- **Why.** The owner, [December 18](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#L1303): "letting 'Flow' emerge automatically as a result of pinning interactions built up one at a time". On [December 22](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md) they asked for a card's fields to occupy "a periphery around their parent card as virtual cards nearby", and called three pins in columns "still hella busy". Pinning one file of this repository's client folder left 62 files and folders on the page before that day and a handful after it ([the pictures](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/Screenshots/README.md)). It costs the sight of the folder's other files while a pin is held; a press on the folder's name brings them out under it. The badges were hidden at rest from December 22 to 23, until the owner missed them: "I see that we've lost symbol reference badges which helped us determine whether something took on an inheritance-like pattern?" ([December 23](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-1907-utc)).
- **Where.** `views/held-list.ts` (`drawnFrom`), `views/pin-state.ts` (`askedByPins`), `views/localView/things.ts` (`gather`), `views/localView/held-layout.ts`, `views/localView/sheets.ts`, `views/localView/thing-renderer.ts`, `styles/things.css`.
- **Checked by.** `views/held-list.test.ts`, `views/pin-state.test.ts`, `views/localView/things.test.ts`, `views/localView/held-layout.test.ts`, `views/localView/sheets.test.ts`, `views/localView/line-ways.test.ts`, `tests/e2e/pinning-asks.spec.ts`, `tests/e2e/labels-and-controls.spec.ts`.
- **Status.** Holds since 2026-12-22, replacing the pinned folder grid of 2026-12-05.

**Proposed rules, not yet the product's.**

- **One icon family.** Every icon is a 24-grid line drawing in `currentColor` at one stroke weight, and is drawn from one module. No text glyph stands in for an icon.
  - **Why.** Principle: icons of one family read as one system, by Gestalt similarity. A text glyph changes its look with the platform's font.
  - **Today.** More is drawn in five places, Pin in three (with two different drawings), Close in two; ten different text glyphs stand in for icons.
- **Icon sizes on a short scale.** 14 px on the map's cards (held with the card's controls) and 18 px in the chrome, each with the 1.5 stroke. Any other size is stated with its reason.
  - **Today.** Sizes of 11, 13, 14, 18 and 20 by 16 px, and strokes of 1.5 to 1.7, for icons of one family.

---

## Motion

### What is in use: motion

**CSS.** Durations of 100, 120, 150, 160, 180, 200, 250, 300, 400 and 450 ms for transitions, written sometimes in `s` and sometimes in `ms`. Loops of 1.2 s (loading), 1.4 s (the World's flow), 1.6 s (the 3D map building) and 1.8 s (the 3D button's cue, once). Easings are `ease`, `ease-out`, `ease-in`, `ease-in-out`, `linear`, the default, and `cubic-bezier(0.25, 0.8, 0.25, 1)` once (`styles/shell.css:295`).

**TypeScript.**

| Motion | Duration | Source |
| --- | --- | --- |
| 3D zoom step | 180 ms | `views/forceGraphView.ts:712` |
| A wrapper's burst | 250 ms | `views/forceGraphWrappers.ts:329` |
| 2D pan and zoom, eased out cubic | 350 ms | `views/localView/pan-zoom.ts:97` |
| 2D re-layout | 450 ms (Tuning `moveMs`) | `persistence/local-storage.ts:67` |
| World orbit | 520 ms | `views/worldMap/controller.ts:1131` |
| The 2D picture mirrored: its turn (under reduced motion, the cut fades everything but the held card out and in, 207 ms each) | 620 ms | `views/localView/mirror-turn.ts`, `MIRROR_TURN_MS` |
| 3D focus | 650 ms | `views/forceGraphView.ts:753` |
| The change between 2D and 3D | 1,400 ms | `views/perspectiveTransition.ts:265` |

### Rules for motion

**Rule: a transition explains a change of place.** Following a connection, changing scale, opening evidence and returning are animated, so that the person keeps their bearings. A change that is not spatial is not animated for its own sake.

- **Why.**
  - Owner, 2026-09-30: "As modern models iterate with screenshots, they cannot feel the sudden hop from connection to connection which could otherwise be mediated with a great transition. Consistency of view -- the ability to keep one's bearings as they click around." ([Turn 16 of the September 30 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-16)).
  - Principle: object constancy in animated transitions (Heer and Robertson, 2007).
- **Checked by.** The orientation specs of the interaction half; motion is judged by eye (AGENTS.md, "Look, then protect").
- **Status.** Holds.

**Rule: a mirrored picture is reached by turning the picture's plane (settled 2026-12-06; trial since 2026-11-22).**

- **The rule.** A mirror image is what a flat drawing looks like from behind, so the change between the 2D picture as laid out and mirrored is drawn as what it is: the picture's plane turns half way round about the upright axis through the card that holds still (the card last acted on, else the subject, else the newest pin; with none, the middle of the view), its right side going away from the viewer and its left coming toward them, the same way round in both directions. Every card and every directory's line faces the viewer the whole way, so no name is seen from behind, and the pins change sides at the instant the plane stands edge-on. At that instant every card is on one line: everything but the held card is faded, the wires with it, and the held card alone keeps its strength and its place. Under reduced motion it is always the cut (in which everything but the held card fades out and in with no travel and the held card never leaves). The earlier Slide and Cut Tuning choices were retired on 2026-12-06.
- **Why.**
  - Owner, 2026-11-22: "I bet invoking the third dimension to do the flip around a single node card in 2D would look sick (having the other nodes spin around the focused node)"; "rotating the right side into the forward z-direction away from the viewer and rotating the left side into the reverse z-direction toward the viewer (before continuing that rotation to the other side)"; "It's risky in terms of visual continuity but it seems like something we'll have to solve anyway."
  - The rule above it: a transition explains a change of place. A cut between a picture and its mirror image moves every card but one with nothing to say where it went.
  - Faded, never boosted: the legibility rule of AGENTS.md ("Fade the irrelevant rather than boosting the relevant"). Seen without the fade, the card swinging nearest the viewer covered the subject whole at the edge-on instant.
- **Where.** `views/localView/mirror-turn.ts` (the axis, the angle, the fade, the motion as keyframes), `views/localView/mirror-motion.ts` (the page's half), `views/localView/reading-direction.ts` (`effectiveReads`, uniting the viewer's persisted preference with transient `pathReads` for routes asked from the using end, 2026-11-24). The motion is written once, as animations on the boxes that move, which the browser runs between frames by itself; the stylesheet has no rule for it. The real cards and wires move; nothing is copied and no wire is rewritten while it runs.
- **Checked by.** `tests/e2e/local-map-mirror.spec.ts` (the turn turns the picture's plane, the held card never dims while another does, reduced motion takes the cut, a second press never leaves the picture between its states); `views/localView/mirror-turn.test.ts`. The motion itself is judged by eye, from [the strips](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/mirror/README.md).
- **Status.** Settled on the turn (retired from Tuning on 2026-12-06). **The owner played with it and chose it by eye**: on 2026-11-22, on that morning's build, where the turn was the default in its first and slowest form, they wrote "The mirror icon and interaction is _AWESOME!!!!!_ It is SO FUN and SO USEFUL!!" ([Turn 12 of the day's record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-12)). The turn was their idea and in a question of a picture their eye decides; a person who asks their system for reduced motion always gets the cut. With a held card a person keeps their place. With none the whole picture fades at the edge-on instant and returns mirrored, which the owner foresaw ("when we have no idea what we're supposed to be focused on, flipping is gonna probably look like trash"). The wires read only in the first and last quarter.
- **What it costs, said honestly.** On a heavy picture (86 cards, 220 wires) the turn puts about a dozen frames on screen with one hitch of about a fifth of a second where the page is composited on the processor; composited on a graphics card it stalled once in each of the two runs measured, three quarters of a second in the first (three frames on screen) and four tenths in the second (twelve), while the slide, which has no depth, did not stall. A light picture was not measured.
- **What was learned on the way.** The first form, one angle written on the map's layer each frame, drew 5 to 7 frames with three quarters of its time in the page restyling itself: an inherited custom property restyles every row of every card. Written once as animations it still did, because a rule under an attribute of the layer restyles the same rows each time the attribute comes and goes; with what the turn needs written on the boxes themselves the page's own work in the motion fell from 931 ms to about 400, the cut's. The numbers are in the strips' record.
- **Next steps, named and not built.** Holding each card's drawing at one size while it turns (`will-change` on the turning cards), the likeliest cause of the stall on a graphics card, since only the form with depth stalls there; and leaving the pins' exchange until rest, the one restyle still inside the motion.

**Rule: what enters decelerates, what leaves accelerates.**

- **The rule.** An appearing thing eases out (fast, then settling). A leaving thing eases in. A thing moving within the view eases out.
- **Why.** Principle: Material's emphasized and standard easing, and Carbon's entrance and exit curves. Motion that settles reads as arriving, and motion that speeds up reads as going.
- **Where.**
  - The 2D camera: `easeOutCubic`.
- **Status.** Holds where stated. Elsewhere `ease` is used without a stated reason.

**Rule: 2D zoom never stalls the main thread or breaks wire attachment (settled 2026-12-11).**

- **The rule.** Zooming the 2D map (wheel, pinch, toolbar buttons, `Fit`, `⟲ Reset`) moves `#map-viewport` by one `translate3d + scale` and reads nothing back from the page. Every card's height and every line's ends stay as they are across the whole range.
- **Why.** Replaces the retired 3-look CSS breakpoint + `morphLook` frame-clock fade (which froze wheel zoom up to 948 ms and caused backwards size inversions and wire detachment).
- **Where.** `views/localView/controller.ts` (`updateMapTransform`).
- **Checked by.** `npm run motion:sheet -- --only zoom-out-near,zoom-in-near,zoom-out-far,zoom-in-far,zoom-wheel-sweep,fit-and-reset --check` and `tests/e2e/pure-gpu-zoom.spec.ts`.
- **Status.** Holds.

**Rule: reduced motion is honoured.**

- **The rule.** When the person asks their system for less motion, a camera move, a re-layout, the transition between maps and the decorative loops arrive at their end state without travel.
- **Why.** Principle: WCAG 2.2 success criterion 2.3.3, Animation from Interactions (AAA), and the `prefers-reduced-motion` media query.
- **Where.**
  - `views/forceGraphView.ts:523, 712, 753`.
  - `views/localView/branch-renderer.ts:435`.
  - `views/perspectiveTransition.ts:90, 188`.
  - `views/forceGraphWrappers.ts:322`.
  - `styles/graph.css:121`, `styles/local.css:325`, `styles/shell.css:215, 451`, `styles/world.css:153`.
  - `styles/reading.css:637` adds motion only under `no-preference`.
- **Checked by.** The interaction half's specs.
- **Status.** Holds across 2D, 3D, and the World Map (World Map camera tweens, turning, and top-down/up arrive immediately under `prefers-reduced-motion: reduce` since 2026-11-19, checked by `tests/e2e/world-map.spec.ts`; see [Interaction and Accessibility](interaction-and-accessibility.md#63-reduced-motion)). Small hover lifts such as `.control-btn:hover`'s 2 px were not traced.

**Proposed rule: four durations, named by what they carry.**

| Name | Range | For |
| --- | --- | --- |
| feedback | 100 to 150 ms | hover and press |
| state | 160 to 200 ms | a thing appearing, leaving or changing tone |
| move | 350 to 450 ms | a place within one view |
| journey | 650 to 1,400 ms | a camera's flight, a change of map |

Each motion takes its band's one value, and one unit (ms).

- **Why.** Principle: Material 3 and Carbon each publish named duration tokens by distance and purpose. Measured: today's 17 durations already cluster into these four bands.

---

## Data encodings in the maps

**Visual encoding** is the mapping from a fact to a visual **channel**: position, size, hue, lightness, shape or enclosure. Each channel is good at some kinds of fact and bad at others. Position is best for order and magnitude. Hue is good for categories and poor for amounts. These rankings are Munzner's, after Mackinlay. This table is the product's encoding contract.

| Fact | Channel | Where | Why (source) |
| --- | --- | --- | --- |
| A connection's role, offers or uses | The palette chooses `role.offers` and `role.uses`. At a 2D pin or a World door the square offers, the circle uses. In 2D a pin is filled while a line ends at it and hollow otherwise, and no other mark on a card is a dot. The keys and the small wire beside a reference use the same shapes. Internals has its own neutral mark. | 2D wires, pins, closed-folder hip pins, and the key; 3D marble veins & hover/path highlights; World doors and roads | Owner, 2025-12-03, 2026-09-29, and 2026-12-02 ("No code should assume a hue") |
| A connection's direction in 2D | Position, in the way the picture reads: as laid out, uses enter on the left and offerings leave on the right; mirrored by the toolbar's button, uses enter on the right and offerings leave on the left. Never a mixture: one picture reads one way, and its key is drawn the same way round. Colour does not change with it | `views/localView/reading-direction.ts`; the stylesheet's `data-reads`; `judgments.ts`, `usesLeftOfferingsRight` and `routesForward`, which judge across the picture the way it reads; `tests/e2e/local-map-mirror.spec.ts` | Owner, 2026-09-28; checked by the scenario suite. Owner, 2026-11-22: "So long as we keep the color coding consistent, it should be okay to run in reverse"; "a mirroring button in the 2D local map will actually be very useful" |
| A file's kind | Hue | 3D sphere and marble glass; 2D cells; both keys | Owner, 2026-11-17 |
| How much a file offers and uses | The share of each vein on the marble, from `marbleAmount` (1 user is a third, 3 two thirds, 7 or more all) | `views/forceGraphAppearance.ts` | Owner, 2026-11-16: "Something that sends more is more blue. Something that receives more is more green"; drawn by default on 2026-11-18 and 19, and since then only with Marbles → On |
| A file's exposed interface & weight | Size of the 3D sphere via median-normalized L3 envelope (`DEFAULT_NODE_SCALE_CURVE = "envelope"`, blending exposed symbols and `fileBytes` with a soft `tanh` ceiling); a folder and a document, which offer no symbols, take one uniform base size, and the key says so | the 3D map; `views/forceGraphNodeScale.ts` | Owner, 2026-10-13, quoting back the agent's "position suggests coupling, size suggests exposed interface" and answering "Phenomenal. Yeah, we're aligned. Please implement." ([the October 13 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md)). The folders' one size: the October 24 comparison, reaffirmed November 1. The documents' (2026-11-27): sized as a file with no symbols, the least sphere there is, the seven documents of `types.ts` could not be found by eye ([the probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/documents-in-3d/README.md)) |
| How many files use a file | The cloud round its 3D sphere, denser and wider the more there are | `views/forceGraphClouds.ts` | Owner, 2026-12-22: "easily distinguish between an excess of inbound dependencies (heavy electron density) and an excess of _size_" |
| Coupling between files | Distance in the 3D layout | the 3D map | The same exchange |
| A reference's weight | Wire width, `1 + 0.375 log2(count)`, at most 3×; a path's wires twice as wide | `views/forceGraphView.ts:1906–1907` | No owner word found; see the findings |
| Containment & connectivity wraps | Enclosure ([Visual Vocabulary Authority Table](design-system.md#visual-vocabulary-authority-table)): `Directory Contour` in 2D; `Directory Skin`, `Inner Chamber`, `Flow Tunnel`, and `Veiled Leaf` in 3D; closed directory box with cells in 2D | both maps | Principle: Gestalt common region. Owner, 2026-11-07: "cells in an embryo"; 2026-12-14 concave electron-density skins & `Veiled Leaf` pods |
| A file a closed directory holds | A round cell, one size everywhere | 2D cells | Owner, 2026-11-15: "there's a bit in the visuals here that I struggle to understand the meaning of (likely folders in folders)", of smaller marks for inner directories ([Turn 2 of the November 15 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-2)); "one kind of mark at one size" is the Explorer design's wording of the remedy ("How a closed directory looks") |
| Tests cover this file | A ring outside the 2D card, with its wash and glow, in the tests' colour (green in Graphite Vivid) | `hasTests.*`; `.node-card.test-backed::before` | No owner word found for the hue; it is the test kind's colour in every palette. The ring is the tests' alone: the owner, 2026-11-27, chose one mark for each fact (below) |
| Hand-authored documentation cites or links to this file | The 2D card's own edge in the documentation's colour (purple in Graphite Vivid), 2 px at reading size | `hasDocs.*`; `.node-card.doc-backed::after` | Owner, 2026-11-27, choosing the root's form C over the split halo of 2026-11-25 (below) |
| Attention, the frontier, beyond | Lightness and opacity | the table of strengths above | Principle 2 |
| Changed in the commit shown | Lightness and solar-gold rim/ring: the others dim (Dim, the default), or the changed wear solar gold (`history.changed`) preserving kind colour and marble veins (Glow) | `views/forceGraphEmphasis.ts`, `styles/local.css` | Owner, 2026-10-31, 2026-11-01, and 2026-11-24 |
| External doorway opening on a 2D symbol row | Threshold light beam, soft interior wash, and route badge (`doorway.sun.*` in light World sky, `doorway.moon.*` in dark World sky via `html[data-world-sky]`) | `palette.ts`, `styles/local.css`, `views/worldMap/controller.ts` | Third Way symbol-attached openings & sky-synced doorway lighting (2026-12-06) |
| How near a place is to the outside | Lightness of the walls, floor and files of a 3D room, and of the ground about a 2D card: bright in a system with many openings, dark in one with none. Round the room and round the 2D map lies the board's own page, by day or by night. None on Paper | `views/roomLight.ts`, `views/localView/daylight.ts` | Owner, 2026-12-12 (more doors, brighter inside) and [2026-12-26](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-26/2026-12-26.1.md#L475) ("true lighting from 'outside' to 'inside'") |
| File unsupported by any reader | Receding 2D card (`Not supported yet`), hollow uncoloured 2D cell (`data-kind="unsupported"`), unlit hollow 3D sphere outline (`HOLLOW_SPHERE_FRAGMENT`) | `views/localView/card-factory.ts`, `views/containedSphere.ts`, `views/forceGraphBatches.ts` | Owner, 2026-12-03 ("Receding" + "Unsupported") and 2026-12-05 (hollow 3D twin) |
| World Map dark board | Deep neutral page behind the dark board with no decorative sky glyphs (`data-world-sky="dark"`; earlier `.world-sky` moon/stars removed 2026-12-18) | `views/worldMap/controller.ts`, `styles/world.css` | Owner, 2026-12-05 (dark-mode sky synced with `data-world-sky="dark"`), updated 2026-12-18 |
| World Map doors | Square offers, circle uses, both hollow. Dashes around the port and a short stub mark an unmatched use or an unused declaration. The role gradient remains when reduced motion stops the moving dashes. | `views/worldMap/controller.ts`, `styles/world.css` | Redundant encoding for readers who cannot distinguish the two hues, including on still wires. The owner liked the motion on 2026-09-28. |
| Evidence on the World Map | A still dashed wire at full opacity is a declaration. A dotted line on the ground shows a code dependency. Alternating dots and dashes distinguish references involving tests or samples within a larger system. A filled dot marks the using end on the ground. | `views/worldMap/controller.ts`, `styles/world.css` | The [World Map](../architecture/world-map.md) distinguishes authored claims and evidence in files. At 62% opacity, the [declared endpoints](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/colour-roles/README.md) fell below 3 to 1 on every light palette in the test. |
| Piece without a folder in the scan | Hollow with dashed edges. The outline uses `drumEdge` so it remains visible against both the floor and the sky. | `views/worldMap/controller.ts` | The piece can represent another system outside the scan or a plan. The [December review](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/2026-12-12.1.record.md#turn-24) found the outline all but invisible at night. |

**Rule: a card's backing is two marks of two kinds.** Two yes-or-no facts about one 2D card, that tests use its file and that hand-authored documentation cites it, are each told by a mark of its own kind, so that either is read without the other. The ring outside the card is the tests' alone, with its wash and glow; its line is 2 px at reading size in `--has-tests-line`. The card's own edge is the documentation's alone: a line 2 px strong at reading size in `hasDocs.mark`, drawn over the card's border, with no halo, wash or glow. A card with both wears both, and there is no third look to learn. The two marks are equals at every look: lines of one width on screen and of one strength, the ring's line standing 3.8 to 1 against its wash as the edge stands 3.8 to 1 against the card under Graphite Vivid. The term is **separable channels**: two facts read fastest when each has its own visual variable (one visual variable, one job; Bertin).

- **Why.** Owner, 2026-11-27, of the split halo of 2026-11-25, purple over a card's top half and green over its bottom: "I'm not 100% sure I love the green-to-purple or purple-to-green card backing ... (I thought we might just end up with an additional border or something)". Shown four forms on the real page ([the probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/glows-and-zero-hops/README.md)), they chose the root's form C and asked to see the two rings beside it ([Turn 4 of the November 27 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-4)): "Let's go with C but I admit I'd like to see what 'B' looks like ... the instant-but-_neutral_ understandability you propose with C rings to me as an option which doesn't imbue so much of my own opinions into the visuals."
- **The subject.** The selection keeps the card's own border, 2 px in `state.selected` with its ring; the documentation's edge stands just inside it, so the subject that is documented shows both, side by side, each its own colour.
- **Far out.** Both marks keep a clean constant 2 px card-space stroke (`--backing-line: 2px`, `--backing-ring: -8px`) scaling smoothly with the GPU camera transform without inflating or colliding with adjacent cards or directory outlines, while pinned cards surface constant-size screen-space pin pills in `#map-hud` below `k = 0.65` so pinned salience never fades below visual threshold.
- **When a hover fades a card**, both marks fade by their opacity alone, with the card (`styles/local.css`).
- **Whatever kinds are switched on (2026-11-27).** A file's backing marks do not depend on which kinds the sidebar's switches show: a tested file's card wears its ring with Show Tests off, and only the row naming its tests waits on the switch. Owner, 2026-11-27: "those rings are exactly what should make the user _want_ to enable 'Show Tests' or other checkboxes. Those should be visible. The test-backed and doc-backed nodes are things which are somehow 'truer' than others, insofar as there are many 'things' which vouch for their existence." A mark is never a door: pressing a marked card or sphere brings no file of a switched-off kind on screen. Until that day the ring was drawn only while Show Tests was on.
- **The 3D twin (settled 2026-12-06; trial since 2026-11-27).** Each mark has a twin on a 3D sphere in the same place: the card's own edge is the sphere's own edge, a rim on its silhouette in `hasDocs.mark`; the ring outside the card is a ring outside the sphere, turned to the viewer, in `hasTests.mark`, 1.5 lines off its silhouette with the tests' wash between and a soft glow outside reaching 2 lines (the earlier Backing Marks → Rings trial lever was retired on 2026-12-06). **A mark never outweighs what it marks** (the root's review of the first build, the same day): a line is 2 px on a sphere 12 px in radius or more and a sixth of the radius below, never under 1 px, so the rim takes at most 31% of the disc and the kind's colour, the sphere's first fact, keeps the larger part; the marks come in linearly between 5 and 6.5 px of radius, none below, full above, so that they do not pop in while the camera moves (`backingLine`, `backingStrength`). The first build's quarter of the radius gave the rim 44% of a 6 px sphere, "purple with a blue heart", and its ring and glow reached twice the sphere's radius ([the matched pictures](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md#a-mark-never-outweighs-what-it-marks-as-built-and-proportional)). The history's change rim wins the sphere's edge; at a moment before today nothing is drawn; with Group Wrappers Off no ring of backing is drawn, since a ring there says "more is connected", and the documented keep their rim: an open question. The marks take no pointer. [The pictures](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md).
- **Where.** `styles/view-shared.css` (the marks and the legend's samples), `styles/local.css` (the fades), the 2D legend in `shared/template.html`; the 3D twins in `views/forceGraphBackingMarks.ts` (which sphere wears which), `views/containedSphere.ts` (the rim) and `views/forceGraphBatches.ts` (the rings), their key in `panels/spatial-legend.ts` and `styles/shell.css`.
- **Checked by.** `tests/e2e/backing-marks.spec.ts`; the legend's samples by `local-map-tone.spec.ts`; the fades also by `pinning-asks.spec.ts`; the 3D twins by `forceGraphBackingMarks.test.ts`, `forceGraphBatches.test.ts` and `tests/e2e/force-graph-backing-marks.spec.ts`.
- **Status.** Holds under Graphite Vivid, Legacy and Slate Structure. *Broken* under Moonlit Ink for the documented subject: its documentation's colour `#fef4e1` stands 6.5 (OKLab × 100) from its selection's `#dfe5ef`, so the two edges read as one; the other palettes stand 28.9, 15.4 and 17.0 apart. The remedy is a palette's colour, not yet chosen.

**Rule: an encoding is judged at an ordinary scene's density.** An encoding carried by one wire or one mark is judged on the whole web with nothing pinned, not on the few marks a hover isolates.

- **Why.** Owner, 2026-10-31: "there are simply too many connectors drawn in the average 3D local map scene to confer any ability for the end user to understand what color means on any one connector". And: "we still need to be thinking about how to make this graph more legible. If we want a user to be able to find what they're looking for." ([Turn 1 of the October 31 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-1)).
- **Checked by.** The owner's eye, from pictures of the ordinary scene.
- **Status.** Holds.

**Rule: the picture must not lie about the shape.** A reduction that hides a reference says so and leaves a way back. Any sign of "more" counts only the kinds that are switched on.

- **Why.**
  - Owner, 2026-10-01: "I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not."
  - Owner, 2026-11-18: the switches set what a picture counts ([direction](../../AI-Agent-Workspace/Memory/direction.md)).
- **Checked by.** `forceGraphScope.test.ts`, the closed-directory specs ("veil"), and the design audit.
- **Status.** Holds.

**Rule: what a 3D picture cannot afford to draw it veils as a 3D kind-density `Veiled Leaf`, never the start's main body while anything else can go, and a veil says how many files it hides.** A *veil* is a below-budget leaf cluster drawn as a **3D concave SDF `Veiled Leaf` pod** inside `"Spatial shell balloons"` (carrying spatially localized inverse-distance-weighted 4-channel archetype lobes `aKindWeights` mixed against live palette kind uniforms and Tuning's **Membrane Frost** `veilFrost` / `uFrost`, default `0.65`; superseded the 2026-12-06 2D frosted-marble atlas `marbleAtlas` on 2026-12-14 so veiled groups preserve true 3D orbit parallax and `0 ms` palette switching). A picture allocates up to **`DRAWN_FILES = 4096`** drawn files across its skins using a scene-wide outside-in fair allocator (`allocatePictureUnits` in `views/forceGraphShells.ts`, upgraded from 2,048 on 2026-12-06). Past that budget, bodies farthest from what was asked about veil first (largest first among ties), while an unsplit start archipelago's main body is preserved in the top priority sub-tier. Every veiled group's name carries its file count.

- **Why.**
  - Owner, 2026-11-22 ("Oh man I know that annoys the heck out of me", seeing the main body veiled blank), 2026-12-06 (upgrading budget to 4,096 and encoding internal kind composition honestly), and 2026-12-14 (replacing flat 2D marble atlases with all-in 3D concave SDF `Veiled Leaf` pods).
  - Principle: *the map does not lie*; what is veiled carries both its count and its spatially localized kind composition.
- **Where.** `views/forceGraphShells.ts` (`DRAWN_FILES = 4096`, `allocatePictureUnits`, `pictureVeils`, `veiledUnits`, `innerChamberSdf` `axis = 10`), `views/forceGraphWrappers.ts` (`computeKindWeights`), `views/forceGraphBatches.ts` (`"Spatial shell balloons"`), `views/forceGraphView.ts`, Tuning → 3D Layout → Appearance → `Membrane Frost` (`veilFrost`).
- **Checked by.** `views/forceGraphShells.test.ts`, `tests/e2e/force-graph-wrappers.spec.ts`.
- **Status.** Holds since 2026-12-14 (`DRAWN_FILES = 4096` + 3D kind-density `Veiled Leaf` SDF pods + `uFrost`). Bodies exceeding 4,096 files on their own (such as DNN Platform's main body at ~10k files) veil as spatially localized 3D kind-density pods until drilled into.

**Rule: never by colour alone (redundant encoding).**

- **The rule.** Any fact told by hue is also told by a second channel wherever a person is expected to read it.
- **Why.** Principle: WCAG 2.2 success criterion 1.4.1, Use of Color (A).
- **Status by fact.**
  - **Role** has a shape in 2D and World Map. It also has a position in 2D. Mirror swaps the sides, keeping the shapes. The 3D marble’s veins still use hue alone.
  - **Kind:** partly holds. A file's own name usually says its kind: `.test.ts`, `.spec.ts` and `.md` are the reader's own words. Where no name is drawn (a far 3D map, a closed directory's cells), kind is told by hue alone, with the name on hover.
  - **Has tests:** holds. The card's ring comes with a chip that names the tests.
  - **Documented:** told by colour and by position alone, the card's own edge where the tests' mark is a ring outside it; no chip names the documents on the card. The card's tooltip lists them (`card-factory.ts`).

  The findings weigh what this means without proposing a drab map, which the owner refused.

---

## Keeping this document true

Proposed, not built:

- **A token check.** Extend the existing "no colour outside the palette" test (`palette.test.ts`) into one for each property this document tables:
  - radius;
  - font size and weight;
  - z-index;
  - duration;
  - icon size and stroke.

  Each check reads the stylesheets and the TypeScript and fails on a value outside its named list. Each list is defined once, beside the palette, and written into the page as custom properties as the palette is.
- **Generated tables.** The tables in this document would be generated from those lists, in a marked region that only the generator writes, as the Live Docs do. They are hand-kept until then, dated 2026-11-18.

[The findings](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md) give the order in which these would pay.
