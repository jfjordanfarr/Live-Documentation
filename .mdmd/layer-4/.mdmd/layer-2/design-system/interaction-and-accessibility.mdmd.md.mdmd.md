# `.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md`
- File Bytes: 141997
- Generated At: 2026-12-08T22:05:34.789Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current, authored. As of 2026-12-07 (originally audited 2026-11-18 from code at `4856acf3` and updated through 2026-12-07; entries requiring a screen reader or axe-core pass still say "not tested")._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Interaction and Accessibility` {#symbol-interaction-and-accessibility}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L1)

##### `Interaction and Accessibility` — Summary
_Current, authored. As of 2026-12-07 (originally audited 2026-11-18 from code at `4856acf3` and updated through 2026-12-07; entries requiring a screen reader or axe-core pass still say "not tested")._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L5)

#### `How to read an entry` {#symbol-how-to-read-an-entry}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L14)

##### `How to read an entry` — Summary
Each rule has:

#### `1. Principles` {#symbol-1-principles}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L29)

##### `1. Principles` — Summary
Ten rules that everything below applies. Each is the owner's, made precise.

#### `2. The interaction grammar` {#symbol-2-the-interaction-grammar}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L48)

##### `2. The interaction grammar` — Summary
*Interaction grammar*: the small set of acts a person can perform and the fixed meaning each act has. A good grammar is learned once and works everywhere; where one act means two things in two places, a person must remember which place they are in (*mode error*).

#### `2.1 What each act means, by surface` {#symbol-21-what-each-act-means-by-surface}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L52)

#### `2.2 The rules of the grammar` {#symbol-22-the-rules-of-the-grammar}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L71)

##### `2.2 The rules of the grammar` — Summary
**Hover indicates; it never rearranges.** A hover may light, dim or name; it never opens text, moves a card or changes the layout.

#### `2.3 Where the same act means different things` {#symbol-23-where-the-same-act-means-different-things}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L210)

##### `2.3 Where the same act means different things` — Summary
These are stated so a builder does not mistake them for accidents. Each is in the findings with the choices it leaves the owner.

#### `3. The states of every control` {#symbol-3-the-states-of-every-control}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L223)

##### `3. The states of every control` — Summary
*State*: a condition a control is in that the person must be able to see and that assistive technology must be told. A design system names each state once, gives it one look, and maps it to one ARIA attribute.

#### `3.1 The states and their one look` {#symbol-31-the-states-and-their-one-look}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L227)

#### `3.2 Which states each component has` {#symbol-32-which-states-each-component-has}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L249)

##### `3.2 Which states each component has` — Summary
"Yes" means the state exists and is shown; "gap" means the component can be in that state and does not show or say it; "—" means the state does not apply.

#### `4. The keyboard` {#symbol-4-the-keyboard}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L275)

#### `4.1 Tab order` {#symbol-41-tab-order}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L277)

##### `4.1 Tab order` — Summary
**Rule: the tab order follows the reading order of the screen, top to bottom and left to right: the sidebar, the search, the map's contents, the floating controls, the open reader, then the map's toolbar at the bottom.** The DOM order is that order (`shared/template.html`; the toolbar is appended last to `#main`, `index.ts:600`); nothing sets a positive `tabindex`. Under the Bare frame's trial (2026-11-19, `panels/frame.ts`) the sidebar is not drawn and the order is the crumbs with Back and Forward, the search, the map's contents, the floating controls, the strip, then the key or the Tuning sheet the strip opened, which stand straight after it in the DOM.

#### `4.2 Shortcuts` {#symbol-42-shortcuts}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L288)

#### `4.3 Escape, in order` {#symbol-43-escape-in-order}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L311)

##### `4.3 Escape, in order` — Summary
*Dismissal order*: when several surfaces are open, Escape closes the topmost one only.

#### `4.4 Where focus goes` {#symbol-44-where-focus-goes}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L321)

##### `4.4 Where focus goes` — Summary
**Rule: focus moves into what opens and returns to what opened it when it closes; never to a text field, never lost to the page.**

#### `5. Assistive technology` {#symbol-5-assistive-technology}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L351)

#### `5.1 Landmarks` {#symbol-51-landmarks}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L353)

##### `5.1 Landmarks` — Summary
*Landmark*: a region a screen reader lists so that its user can jump to it (main, navigation, search, complementary, region).

#### `5.2 Names and descriptions` {#symbol-52-names-and-descriptions}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L361)

##### `5.2 Names and descriptions` — Summary
*Accessible name*: what a screen reader says a control is. *Accessible description*: the extra sentence it reads after.

#### `5.3 Roles in use` {#symbol-53-roles-in-use}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L377)

##### `5.3 Roles in use` — Summary
Counted in the client source and the template on 2026-11-18: 236 `aria-` attributes of 22 kinds, 31 explicit roles of 21 kinds.

#### `5.4 Toggles: state or name, not both` {#symbol-54-toggles-state-or-name-not-both}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L392)

##### `5.4 Toggles: state or name, not both` — Summary
**Rule: a toggle either keeps its name and says `aria-pressed`, or changes its name and says nothing; never both.**

#### `5.5 Live regions and busy` {#symbol-55-live-regions-and-busy}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L398)

##### `5.5 Live regions and busy` — Summary
*Live region*: a part of the page whose changes a screen reader speaks without the person moving to it.

#### `6. Feedback and orientation` {#symbol-6-feedback-and-orientation}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L419)

#### `6.1 The product says it is working` {#symbol-61-the-product-says-it-is-working}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L421)

##### `6.1 The product says it is working` — Summary
**Rule: work longer than a moment shows a sign; no sign flashes for work shorter than that.**

#### `6.2 Transitions explain spatial change` {#symbol-62-transitions-explain-spatial-change}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L446)

##### `6.2 Transitions explain spatial change` — Summary
*Transition*: animation between two states that shows where each thing went, so the eye need not search again.

#### `6.3 Reduced motion` {#symbol-63-reduced-motion}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L456)

##### `6.3 Reduced motion` — Summary
**Rule: under `prefers-reduced-motion: reduce`, every animation that moves the picture ends at once at its destination, and every decorative animation stops; a still sign replaces a moving one.**

#### `7. WCAG 2.2, level AA, criterion by criterion` {#symbol-7-wcag-22-level-aa-criterion-by-criterion}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L467)

##### `7. WCAG 2.2, level AA, criterion by criterion` — Summary
*WCAG 2.2*: the W3C's Web Content Accessibility Guidelines, version 2.2 (2023), the standard most laws and procurement rules point to. Level AA is the usual target; it includes every level A criterion.

#### `8. Targets` {#symbol-8-targets}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L531)

##### `8. Targets` — Summary
*Target*: the area a pointer or finger must land on. *Fitts's law*: the time to reach a target grows with its distance and shrinks with its size, so small, far targets are slow and missed.

#### `8.1 What the standards and platforms ask` {#symbol-81-what-the-standards-and-platforms-ask}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L535)

#### `8.2 What the owner decided` {#symbol-82-what-the-owner-decided}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L544)

#### `8.3 What the product has` {#symbol-83-what-the-product-has}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L550)

#### `9. Responsiveness` {#symbol-9-responsiveness}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L580)

##### `9. Responsiveness` — Summary
*Responsive design*: one page that rearranges for the room it has. *Breakpoint*: a viewport width or height at which the arrangement changes.

#### `9.1 What the product is built and tested for` {#symbol-91-what-the-product-is-built-and-tested-for}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L584)

##### `9.1 What the product is built and tested for` — Summary
**Rule: the Explorer is designed for a desktop or laptop window from 1280×800 up, with a mouse or trackpad and a keyboard.** Below that it must remain usable for reading (the reader fills the screen), not for exploring.

#### `9.2 What changes when the window is small` {#symbol-92-what-changes-when-the-window-is-small}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L590)

#### `9.3 Deferred by the owner` {#symbol-93-deferred-by-the-owner}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L604)

##### `9.3 Deferred by the owner` — Summary
The phone and touch pass (2026-10-20): in-map target sizes, collapse into More by tap distinction, what a zoomed-out map can show, the World Map's board at phone size (an outsider found it a clump with piled names at 390×844, first visit finding 11). Not a defect of this standard; a pass not yet run.

#### `10. Portability` {#symbol-10-portability}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L610)

#### `10.1 The self-contained page` {#symbol-101-the-self-contained-page}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L612)

##### `10.1 The self-contained page` — Summary
**Rule: the page loads only its own script, styles, images, fonts and data, from its own site; it sends nothing anywhere.**

#### `10.2 Browsers, rendering and fonts` {#symbol-102-browsers-rendering-and-fonts}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L624)

##### `10.2 Browsers, rendering and fonts` — Summary
**Rule: the Explorer runs in a current evergreen browser; it is tested in Chromium only.** The 3D map draws with WebGL and runs in software rendering (SwiftShader) too, slowly; everything else needs no WebGL.

#### `10.3 What is saved in the browser` {#symbol-103-what-is-saved-in-the-browser}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L645)

##### `10.3 What is saved in the browser` — Summary
All browser storage is `localStorage`, every read and write inside `try`, so a blocked store degrades to defaults.

#### `10.4 What a shared link carries` {#symbol-104-what-a-shared-link-carries}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L656)

##### `10.4 What a shared link carries` — Summary
**Rule: a link carries the exploration (what is looked at and how it is laid out), never the viewer's look.**

#### `10.5 Exports` {#symbol-105-exports}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L665)

#### `11. The words on screen` {#symbol-11-the-words-on-screen}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L678)

#### `11.1 Ours and theirs` {#symbol-111-ours-and-theirs}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L680)

##### `11.1 Ours and theirs` — Summary
**Rule: the words drawn on screen are the authors' (file names, symbol names, Purpose, Notes, commit subjects) or counts; ours are control names in tooltips and accessible names, and a sentence of ours appears only where nothing else can say it: a refusal, an absence, a path's result.**

#### `11.2 Tooltips` {#symbol-112-tooltips}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L689)

##### `11.2 Tooltips` — Summary
**Rule: an icon's tooltip is its name, a verb phrase in sentence case, at most one short sentence; it says what pressing does, not how the control works.**

#### `11.3 How the product speaks` {#symbol-113-how-the-product-speaks}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L699)

##### `11.3 How the product speaks` — Summary
**Rule: sentence case for every name we write** ("Return to reading size", "Export layout settings").

#### `11.4 Trust, security guarantees, and scan progress` {#symbol-114-trust-security-guarantees-and-scan-progress}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L712)

##### `11.4 Trust, security guarantees, and scan progress` — Summary
The owner carved out one deliberate exception to *Their words, not ours* on 2026-11-21 (Turns 11–13): calm, non-corny security guarantees shown *"when the app is _doing hard work for you_"* and at trust boundaries — without ever rendering a "0 bytes sent" network counter (*"feels weird and invasive"*; the point is *"everything happening now is happening on _your_ machine"*).

#### `12. Glossary` {#symbol-12-glossary}
- Type: heading
- Source: [source](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#L736)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`visual-foundations.mdmd`](./visual-foundations.mdmd.md.mdmd.md)
- [`architectural-decisions.mdmd`](../../layer-3/architectural-decisions.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](../../layer-3/explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](../../layer-3/explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](../../layer-3/explorer-shell.mdmd.md.mdmd.md)
- [`live-documentation-explorer.mdmd.Independent exploration`](../../layer-3/live-documentation-explorer.mdmd.md.mdmd.md#symbol-independent-exploration)
- [`world-map.mdmd`](../../layer-3/world-map.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
