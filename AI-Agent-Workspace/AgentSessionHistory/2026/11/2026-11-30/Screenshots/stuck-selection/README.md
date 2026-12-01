# A selection of text on the map that could not be ended

This is a record of 2026-11-30. It is historical, not a current document.

## What the owner saw

The owner, 2026-11-30 ([Turn 5 of that day's record](../../2026-11-30.1.record.md#turn-5)), with `owner-2236.png`:

> I would really like for this situation to not be possible. During a period of slowness when zooming out and panning at the same time, all selectable onscreen text was selected, and in a way which it could not be unselected after. We should commit to either letting the user select text like normal or not letting them select text (I favor selecting text. I am a copy-paste monster in most of my work, and it saves me tons of typo grief).

In the picture every name, description, Internals label, `+N connections` pill and directory label of the cards in view stands highlighted, while the sidebar, the search fields and the toolbar do not, and the pointer is the open hand of the ground. Only the map's own text is selected, so it was not Ctrl+A, which takes the sidebar too (measured below).

## How it was measured

`probe.mjs` here drives a headless Chromium with Playwright's mouse, wheel and keyboard, which go through the browser's own input handling, not `dispatchEvent`. It runs on this repository's built Explorer with subject `packages/explorer/src/shared/staticBuilder.ts` at 1440 × 900, and on a plain page of absolutely placed blocks beside it for the "plain page" column. Each row starts with nothing selected and the button up, then reads `getSelection()`: whether it is collapsed, the length of its text (ch) and how many cards its range touches. "Before" is the build of `fd2ec0217`; "after" is the mended build. The arrival is held at reading size, where names and descriptions are text, and the connections and overview looks are reached by wheeling out from there. The continuing search is off, except in the owner's gesture, where it runs as it ships.

    npm run live-docs:visualize                       # outside the browser lane
    node scripts/browser-lane.mjs --label selection -- node <this folder>/probe.mjs begin+end+copy reading
    SELECTION_PROBE_SITE=<a copied build> node <this folder>/probe.mjs ...   # another build

The parts are `begin`, `end`, `copy`, `slow`, `owner`, `picture` and `plain`, joined with `+`. The second argument is the look (`reading`, `connections`, `overview`); for `picture` a third names the pictures' prefix. The look is what the map reports (`#map-container[data-look]`), and the same row can land on different cards in different runs, so a number says what one run measured, not a constant.

## How a selection begins

In the cells, "—" means nothing was selected, and "a / b" means a characters across b cards.

| Gesture | Plain page | Before: reading | Before: connections | After: reading | After: connections |
| --- | --- | --- | --- | --- | --- |
| Drag within one card's description | 29 / 1 | 9 / 1 | **739 / 3** (and 3,533 / 8 in an earlier run) | 9 / 1 | 51 / 1 |
| Drag across a name from its first letter | a button: —; with `user-select: text`: 9 / 1 | — | (no name as text) | 6 / 1 | (no name as text) |
| Press on a card's text, drag over four others onto the ground | 53 / 2 | **10,620 / 17**, plus 7 directory labels | **739 / 3** | 542 / 1 | — |
| The same, the wheel turned out while held | | **738 / 3** | **346 / 2** | — | 46 / 1 |
| The same at CPU ÷6 | | **1,167 / 3** | | — | |
| Double-click on a name | the word | 8 / 0: the clicks open the name, and land outside the cards | | the same | |
| Triple-click on a name | the line | 46 / 0, outside the cards | | the same | |
| Shift-press on a card, nothing standing | — | — | — | — | — |
| Shift-press on another card, 4 ch standing in the first | extends: 44 / 2 | **573 / 2** | **7,233 / 15** | stays 4 / 1 | stays 34 / 1 |
| Shift-press later in the same card | | 9 / 1 | — | 9 / 1 | — |
| Shift-press on another card, a caret standing in the first | | **569 / 2** (and **17,718 / 17** in the first run) | **7,233 / 15** | — | — |
| Ctrl+A with focus on a card's name | everything | 22,833 / 20, sidebar too | 19,557 / 20 | the same | 30,734 / 20 |
| Drag begun in the sidebar's text, over the map | extends | 11,382 / 18, sidebar too | 3,642 / 8 | the same | 8,049 / 8 |
| Drag begun in the search field, over the map | (the field's own) | — | — | — | — |
| Press on the ground and drag (a pan) | | — | — | — | — |
| A pan with the wheel turned while held | | — | — | — | — |
| A pan with the wheel held at CPU ÷6 and ÷20 | | — | | — | |

At the overview look, a description dragged within gave 48 / 1 on both builds. A press dragged over others gave **518 / 3** before and 76 / 1 after. A Shift-press on another card gave **1,435 to 1,460 / 3** before; after, it left the standing 25 / 1 as it stood. Ctrl+A and the sidebar's drag behaved as at the other looks. At the overview the probe often found no description text in the frame (6 of 9 runs, on both builds), because the look's own cross-fade was still running; the rows above come from the runs that found it.

The owner's gesture, `owner` (just after a landing, the continuing search on, CPU ÷6, six rounds of pressing at fixed points of the frame, then panning back and forth with the wheel turned out a notch at each swing), is chance-driven, because what lies under a fixed point on a slow page is what reproduces it. Before the mend, 2 of 5 runs left a selection across cards: round 2, pressed on a card, gave 4,366 ch across 11 cards, and in another run round 3 gave 5,714 ch across 13 cards with 6 directory labels. In both runs every later round pressed on the ground and a closing click on the ground left it standing. That is the owner's picture. After the mend (2 runs, on its first form, which held the cards' container), no round left a selection outside the one card pressed (512 / 1 at most), and the next press on the ground ended it. The deterministic form of the same state is the `picture` part below.

## How a standing selection ends

The standing selection is the map's whole text, set by script (12,678 ch across 20 cards at reading size, 9,402 to 20,579 at connections, 176 to 8,632 at overview). "Ends" means collapsed and "stands" means unchanged.

| Gesture | Plain page | Before (reading, connections, overview) | After (reading, connections, overview) | Before, without `body.dragging`'s `user-select: none` |
| --- | --- | --- | --- | --- |
| Click on the ground | ends | **stands**, at all three | ends, at all three | ends |
| Press on the ground and drag (a pan) | ends | **stands**, at all three (hidden while held) | ends, at all three | the pan **selects**: 130 ch from the ground into the sidebar |
| Click on a card's text | ends | ends at reading; **stands** at connections (one run) | ends, at all three | ends |
| Press on a card's More (released off it) | a button: stands | stands | stands | stands |
| Press on a card's `+N connections` | a button: stands | stands | stands | stands |
| Press on a directory's label | | stands | stands | stands |
| Press on a directory's frame | | hidden while held, then stands (connections) | ends (connections) | |
| Click on the sidebar's text | ends | ends | ends | ends |
| Escape | stands | stands | stands | stands |
| The wheel | stands | stands | stands | stands |

## What a copy gives

| What is copied (Ctrl+C, read from the clipboard) | Before | After |
| --- | --- | --- |
| A file's name, dragged from just left of it to past its end, at reading size | `staticBuilder.ts`, as written | the same |
| A file's name, dragged from its first letter (the spec, rosetta `main.ts`) | nothing: the name is a button, and a press in a button begins no selection | `main.ts`, as written |
| A symbol's name at reading size | `ExportedHistory`, as written | the same |
| A symbol's name wrapped at its seams over two lines (connections), from its first letter to the end of the second line | nothing (a button) | `HistorySelection`, as written, one line |
| A file's name at the connections and overview looks | not text: the name is drawn as a held copy (`.local-file-name-held`, generated content), and the layout's copy is hidden | the same |
| A whole card's text at reading size | the drawn words, with runs of empty lines where the controls stand; no hidden text, no accessible names | the same |

During a look's cross-fade, once before the mend, a whole card's text held its description twice, which is what the page itself drew at that moment.

## The cause, as measured

The root's four guesses, against the measurements:

- **(a) A drag across cards selects in the page's order: right, and worse than guessed.** At the connections look a press on a card's description often lands on the card's own box (its prose takes no pointer there), and a drag that never left the card selected 3,533 ch across 8 cards. At reading size a drag over four cards selected 17 cards' text and 7 directory labels. The wheel under a held button does not widen a selection by itself (the selection follows the pointer, not the picture), but it moves the cards under the pointer, so the next movement reaches others.
- **(b) Shift-press: right.** A Shift-press on another card extended from wherever the selection or the caret last stood, across every card between in the page's order: 17,718 ch across 17 cards from a caret. Shift-wheel pans the map, so Shift is held during a pan.
- **(c) A press on a slow page lands on a card moved under the pointer: right, as the way in.** The owner's gesture reproduced the picture only when a round's press landed on a card. On the ground, at CPU ÷6 and ÷20, a pan never selected.
- **Why it could not be ended: right.** A press on the ground adds `dragging` to the body in the press's own handler, before the browser handles the press, so the press lands on text that cannot be selected, and Chrome leaves a standing selection alone there. Without that `user-select: none`, a click on the ground ended the selection, as on a page, and a pan from the ground selected 130 ch into the sidebar. So the rule is what keeps a pan from selecting, and it stays. Presses on a card's controls leave a selection on a plain page too; that is the browser's own behaviour, not a fault.
- **Found besides.** A drag across a name from its first letter selected nothing before the mend, because names are buttons and a press in a button begins no selection. The owner's copying of names worked only from just outside the name.

## The mend

- **A press on the ground ends a selection.** In the press handler, before the pan starts, `getSelection().removeAllRanges()` does what a page's blank part does. This covers a click and a pan alike, and touch too (by the code; not measured with a finger).
- **A selection begun on a card stays in that card (the first form, replaced the same day: see the second round below).** A mouse or pen press on a card makes it the selection's home: `selection-home` on the card, `selection-held` on the body. While the button is held, `html body.selection-held *` is `user-select: none` and the home's own elements are `user-select: text`, so the browser itself can carry the selection to the card's edge and no farther. Letting go removes both classes. A Shift-press takes the card the selection stands in as its home, so it extends within that card and, on another card, leaves the selection as it stood. A press on a card's control (Pin, More, a disclosure) holds nothing, as a page's button leaves a selection alone. The hold had to cover the whole page: held on the cards' container alone, a drag that reached an exit portal's name (after the cards in the page) or the sidebar (before them) still selected every card between, measured on rosetta `main.ts`. Its cost is a style recalculation of the page at each press on a card and at its release, of the same kind as the pan's `dragging`.
- **Rejected.** A clamp on `selectionchange` that rewrote the range as it grew would fight the browser's own drag. `user-select: contain` is in no browser today. Leaving names as buttons that cannot begin a selection would have left the owner's main copy unmendable. Making a double click on a name select its word would have meant delaying a name's click to tell a single click from a double, which every click would pay for.

## What stands, and what is doubtful

- A double click on a name does not select its word: its clicks act on the name (opening or folding its descriptions, or opening the reader). A name is selected by a drag.
- At the connections and overview looks a file's name is a held copy and cannot be selected. Its words are generated content and would need to become text to be copied there.
- Ctrl+A and a drag begun in the sidebar select across the cards in the page's order, as a page does. The press on the ground ends either.
- After the mend, a drag from a card's text onto the ground sometimes ends with nothing selected (connections, one run), where a page keeps the text up to the edge. At reading size it kept 542 ch. (Explained in the second round: the press was on a description the look hides.)
- While the button is held after a press on a card where it lands on no text (seen once at the overview, a press meant for More), the rest of a standing selection is not painted and is not in its text (228 of 8,082 ch). On release the classes go and, the range being untouched, it should paint again. The release itself was not read, so this is the mechanism's promise, not a measurement. (Gone with the first form in the second round: nothing is made unselectable now.)

## Pictures

- `owner-2236.png`: the owner's picture.
- `before-drag-across.png`: the build before the mend, after a press on `staticBuilder.ts`'s path dragged over four cards onto the ground and released. 10,620 ch across 17 cards and 7 directory labels are selected. The highlight shows on the subject's name and on the words of the card to its left, while the subject's path, where the press began, and its description and rows are not highlighted: the range runs in the page's order, not the eye's, and most of what it holds is off the frame.
- `before-ground-click.png`: then a click on the ground. The selection stands, unchanged.
- `after-drag-across.png`: the mended build (taken again on the second round's form), the same gesture. The subject card's text is selected, from its path to its last disclosure (542 ch), and nothing outside it is.
- `after-ground-click.png`: then a click on the ground. Nothing is selected.

The tables' rows came from these probe parts: `plain`, `begin`, `end`, `copy`, `slow`, `owner` and `picture`, on both builds and at all three looks. A run's rows print to standard output as JSON and to standard error as lines.

## The second round: what the hold cost, a release that never comes, the farther looks

The root's review asked three things of the first form. These measurements were taken on the day's branch at `575bb5abb` (the search's new defaults and the fade's mend merged), with `hold-cost.mjs` here and the probe's new `farther` part.

### What the hold cost

`hold-cost.mjs` drives this repository's map with the link that retains `graph.ts` and `staticBuilder.ts`, held at reading size or wheeled out to the connections look, with the search off, at 1440 × 900. It makes five drags inside one card's description (a press on its first letter, then 50 px along it, then the release), then three drags out of the card onto the ground. From a Chrome trace it reads the style recalculations (`UpdateLayoutTree`) in the task that dispatched the pointerdown and in the task that dispatched the pointerup, with the number of elements restyled. The page has about 22,950 elements. Then it checks whether the hold held: a drag from the description over three other cards onto the ground. The cells give the range over the eight presses.

| Form | Reading: press | Reading: release | Connections: press | Connections: release | Over three cards onto the ground (reading) |
| --- | --- | --- | --- | --- | --- |
| `fd2ec0217`, the build before the mend | 0 to 0.4 ms (0 to 3 elements) | 0 ms | 0 to 2.9 ms | 0 to 0.7 ms | **14,726 ch across 22 cards** (22,393 / 33 in another run) |
| The first form, `html body.selection-held *` | **84 to 245 ms** (12,488 elements) | **93 to 122 ms** | **128 to 234 ms** (11,154) | **131 to 201 ms** | 1,065 / 1 |
| The body's `none` inherited, with the elements that declare their own `user-select` named | **91 to 228 ms** (12,488) | **96 to 106 ms** | **88 to 119 ms** (11,154) | **89 to 109 ms** | 1,065 / 1 |
| The card takes the pointer (`setPointerCapture`) once the press moves past 6 px: **the second form, built** | 0 to 0.2 ms (0 to 3) | 0 to 0.3 ms | 0 to 2.1 ms | 0 to 0.6 ms | 1,550 / 1 |

So the first form restyled the whole page at every press on a card and at every release, about six to fifteen frames each, and inheritance does not help: Chrome still restyles every element below the body. The pointer's capture costs what a press cost before. The browser, finding every point of the drag inside the card, carries the selection to the card's edge itself, with no class and no rule, so nothing of the page is made unselectable and no page-wide state is left to go stale.

With the names no longer made selectable by the hold's `user-select: text`, a drag from a name's first letter again selected nothing, as before the mend, because a button by itself begins no selection. `local.css` now gives a card's file and symbol names `user-select: text` as a fixed rule. It changes nothing at a press.

A Shift-press on a card other than the one the selection stands in now has its default prevented, so the selection stays as it stood, as the first form measured. A Shift-press within the card extends as on a page.

### A release that never comes

The first form's body class, left by a lost release, would have made every text outside the card unselectable until the next press on the map. The capture holds only one pointer's events, to one card, and the browser releases it with the button. To be sure it never outlasts the hand, the press is let go at the next press anywhere (a capture-phase `pointerdown` on the window, before the map's own handler), at the window's `blur`, and when the page is hidden.

The spec's case presses on a card's path and drags 40 px, so the card holds the pointer. It then sends the window a `blur` and no release, and expects no card to hold the pointer and the sidebar's context line to be selectable. It then drags along that line and expects its words. It is green on the second form. It is red on the first form: after the blur the sidebar's line was still `user-select: none`. It is red on `fd2ec0217`, which held nothing to begin with.

One mouse cannot press again without first letting go in Chrome, so "the next press anywhere" was not driven by real input. Two presses of one button send one pointerdown.

### The connections look and the overview

Measured with `farther` on the second form: a drag inside each kind of a card's text, from its first letter to the last on its first line, then the same drag carried out onto the ground, then over another card, then let go.

| Kind of text | Reading | Connections | Overview |
| --- | --- | --- | --- |
| What the look draws as text, of a symbol name / description / disclosure / Internals (visible / hidden, this map) | 230 / 250 / 42 / 20 visible | names 230 visible; **descriptions 0 visible, 250 hidden**; disclosures 42; Internals 20 | **names, disclosures and Internals hidden**; descriptions 20 visible of 250 |
| A symbol's name, dragged inside | `buildStaticExplorer`, 19 / 1, as written | `buildStaticExplorer`, 19 / 1, as written | not drawn as text |
| The same carried onto the ground, then over another card, let go | 345 / 1, then 218 / 1 | 224 / 1, then 152 / 1 | — |
| A description's line, dragged inside | 125 / 1 | hidden: not text there | 49 / 1 |
| The same carried out, let go | 496 / 1, then 67 / 1 | — | 209 / 1, then 209 / 1 |
| A disclosure's words (`+N connections`, `+N unconnected`) | nothing: a control's words, a press selects nothing, as on a page's button | the same | hidden |
| Internals, dragged inside | 9 / 1 | 9 / 1 | hidden |
| The same carried out, let go | 469 / 1 | 2 / 1 | — |
| A press where the description is hidden, then onto the ground | — | the card's own box takes the press, and the selection begins at the nearest text drawn: `Internals` 11 / 1, then `Internals +21 connections`, 26 / 1 | — |
| A file's name | text | **a held copy, not text** | **a held copy, not text** |

In every row the selection stays in its card. A drag carried back over another card can turn the selection's far end round to the card's top, so that what it holds is the text between its anchor and the card's start, as on a page when a drag passes back above where it began.

**Why a drag that left the card ended with nothing at the connections look.** It was the look's own text, not the hold. From the middle band out, a slot card's description, path, directory line, tests and counts are `visibility: hidden` (`reading.css`, the rule beginning `:is([data-lod="middle"], [data-lod="far"], [data-lod="overview"]) .local-slot-card :is(.local-reading-purpose, …)`). They keep their room, are not drawn, and are not text a hand can press. The first round's row pressed where a description lies there, so the press landed on the card's box, and under the first form the selection had nowhere to begin. Under the second form it begins at the nearest text drawn and is kept: 26 / 1, measured once. A drag that begins on drawn text (a row's name, Internals) and leaves the card keeps what it selected each time it was measured: 2 runs at connections, one on each form, with a row's name and Internals in each.

**Found besides, not mended.** On the rosetta sample's subject, `main.ts`, at reading size, a drag in the description moves a caret and selects nothing. Chrome logs `selectstart` and then a `selectionchange` with a collapsed selection at each move. It happens on `fd2ec0217` as on both forms of the mend. No handler prevents a default there and no node is replaced (logged). The cause was not found. On this repository's `graph.ts` and `staticBuilder.ts` a description drags normally. The spec's cross-card case begins on the card's path line instead.

### A file's name at the farther looks (a report; nothing built)

- **Where it is made.** `views/localView/card-factory.ts` builds the name as a button holding three spans: `.local-file-name-text` (the name's text, with `<wbr>` at its seams), `.local-file-name-room`, and `.local-file-name-held` (`aria-hidden`, with `data-name`). `views/localView/card-reading.ts`, `heldLineWrites`, writes the held name's lines as attributes for each band and step (`data-lines-<band>-<step>`) and for each look (`data-lines-look-<look>`), through `applyRoomWrite`. `styles/reading.css` draws them: from the middle band out, `.local-file-name-text { visibility: hidden }` and `.local-file-name-held::after { content: attr(data-lines-…) }`, one rule for each band and step (`middle`, `far` and `overview`, steps 0 to 10) and for each look. The look's cross-fade draws a `::before` the same way.
- **Why it is generated content.** The comments in `card-factory.ts` and `card-reading.ts` give three reasons. The text in the layout keeps the header's height at every band. It stays the name's one copy, for the page's find and for assistive technology (the button's label names the file). And a change of band or step changes only which attribute the stylesheet draws, so zooming writes nothing into the page.
- **What making it real text would touch.** Either the held lines become text nodes rewritten at each change of band or step, which are writes during a zoom that the attribute design avoids. Or every band's and step's lines stand in the page at once and are shown one at a time (some thirty copies a card). Either way, a second copy of the name stands in the page: find would meet it twice, a whole card's copy would carry it twice, and it would have to stay out of the accessibility tree. The look's cross-fade (`reading.css`, the `local-look-fading … ::before` rules) and the closed directory's held name (`.local-directory-closed__held::after`) are made the same way. A symbol's name cut at the connections look is drawn by `::after` over its own transparent text (`.symbol-row.local-name-cut`), so its copy gives the whole name.
- **Whether anything offers the name or path to copy today.** No. A card's More (`index.ts`, `showNodeActions`) holds Inspect, Pin or Unpin, Fold others away, Unpin others, (Wrap this group again,) and Centre. The client has no clipboard command. The words can be selected and copied by hand in four places: the reader that Inspect opens shows the path as text (`detailPanel.ts`, `<code class="path-value">`); the card's path line at reading size; the sidebar's `Context:` line; and the search field once a file is chosen.

### Runs, second round

- `hold-cost.mjs`: five forms, two looks.
- `probe.mjs farther`: three looks.
- The spec, seven cases. On the second form all seven pass. On `fd2ec0217` six are red (only the pan passes). On the first form only the release case is red. The pan's case was shown red last round against the mended build without `body.dragging`'s rule.
