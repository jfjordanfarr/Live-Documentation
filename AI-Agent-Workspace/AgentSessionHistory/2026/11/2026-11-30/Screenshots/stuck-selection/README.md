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
- **A selection begun on a card stays in that card.** A mouse or pen press on a card makes it the selection's home: `selection-home` on the card, `selection-held` on the body. While the button is held, `html body.selection-held *` is `user-select: none` and the home's own elements are `user-select: text`, so the browser itself can carry the selection to the card's edge and no farther. Letting go removes both classes. A Shift-press takes the card the selection stands in as its home, so it extends within that card and, on another card, leaves the selection as it stood. A press on a card's control (Pin, More, a disclosure) holds nothing, as a page's button leaves a selection alone. The hold had to cover the whole page: held on the cards' container alone, a drag that reached an exit portal's name (after the cards in the page) or the sidebar (before them) still selected every card between, measured on rosetta `main.ts`. Its cost is a style recalculation of the page at each press on a card and at its release, of the same kind as the pan's `dragging`.
- **Rejected.** A clamp on `selectionchange` that rewrote the range as it grew would fight the browser's own drag. `user-select: contain` is in no browser today. Leaving names as buttons that cannot begin a selection would have left the owner's main copy unmendable. Making a double click on a name select its word would have meant delaying a name's click to tell a single click from a double, which every click would pay for.

## What stands, and what is doubtful

- A double click on a name does not select its word: its clicks act on the name (opening or folding its descriptions, or opening the reader). A name is selected by a drag.
- At the connections and overview looks a file's name is a held copy and cannot be selected. Its words are generated content and would need to become text to be copied there.
- Ctrl+A and a drag begun in the sidebar select across the cards in the page's order, as a page does. The press on the ground ends either.
- After the mend, a drag from a card's text onto the ground sometimes ends with nothing selected (connections, one run), where a page keeps the text up to the edge. At reading size it kept 542 ch.
- While the button is held after a press on a card where it lands on no text (seen once at the overview, a press meant for More), the rest of a standing selection is not painted and is not in its text (228 of 8,082 ch). On release the classes go and, the range being untouched, it should paint again. The release itself was not read, so this is the mechanism's promise, not a measurement.

## Pictures

- `owner-2236.png`: the owner's picture.
- `before-drag-across.png`: the build before the mend, after a press on `staticBuilder.ts`'s path dragged over four cards onto the ground and released. 10,620 ch across 17 cards and 7 directory labels are selected. The highlight shows on the subject's name and on the words of the card to its left, while the subject's path, where the press began, and its description and rows are not highlighted: the range runs in the page's order, not the eye's, and most of what it holds is off the frame.
- `before-ground-click.png`: then a click on the ground. The selection stands, unchanged.
- `after-drag-across.png`: the mended build, the same gesture. The subject card's text is selected, from its path to its last disclosure (542 ch), and nothing outside it is.
- `after-ground-click.png`: then a click on the ground. Nothing is selected.

The tables' rows came from these probe parts: `plain`, `begin`, `end`, `copy`, `slow`, `owner` and `picture`, on both builds and at all three looks. A run's rows print to standard output as JSON and to standard error as lines.
