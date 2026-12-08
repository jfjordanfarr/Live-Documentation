# `packages/explorer/src/client/views/localView/wire-answers.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/wire-answers.ts`
- File Bytes: 29942
- Generated At: 2026-12-08T20:42:24.471Z

## Authored
### Purpose
The page side of Tuning → 2D Wires → Wire Answers, a trial: a 2D wire's band takes a rested pointer, a press and the keyboard's focus; the wire is kept and the rest faded by [`symbol-highlight.ts`](symbol-highlight.ts.mdmd.md)'s `lightConnections`, as a returning lace's are; and its words ([`wire-words.ts`](wire-words.ts.mdmd.md)) stand beside it in the World Map wire panel's form, a peek on a rest and pinned by a press. [`connections.ts`](connections.ts.mdmd.md) draws the bands and gives each its answer; [`controller.ts`](controller.ts.mdmd.md) makes one per map, moves the words with the camera and keeps a band twelve of the screen's pixels wide.

### Notes
- Made on November 21, 2026, from the root's brief ([the probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/line-direction/README.md)), within the owner's words: "text expansion does not occur on hover but instead on tap/click" (2026-11-05) and "words are only warranted on a modestly long hover" (2026-11-19). So a pointer that passes over draws nothing; the rest is the product's one rule of hover intent ([`pointerRest.ts`](../pointerRest.ts.mdmd.md)), not a second.
- A drag begun on a wire still pans the map: the band takes the pointer only to be found, a press on it gives it no focus (its `mousedown` is cancelled), and a press counts only if it travelled no more than the 2D map's slop of 6 px. Escape and a press elsewhere let go of a pin; a pin's light is put back once another hover has ended (`relight`, from the controller's `clearSymbolHighlight`).
- The panel's side is the World Map's rule for a panel beside its subject (`panelBeside`), the wire's own two cards counted four times, chosen once and kept while the picture moves. The first pictures stood it below and right of the pointer, where it hid the very card it named.
- The keyboard: no wire is a stop of Tab (`tabindex="-1"`); from a focused card the arrows walk its wires, right to what uses it and left to what it uses, up and down along that side, on to the far card, Enter to pin, Escape back. A bundle's run is not a stop; its wires are. The pictures are [the line-direction evidence](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Screenshots/line-direction/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Wire Answers (Tuning's 2D Wires; a trial of 2026-11-21, on by default since 2026-11-22), on strangers' top-ranked
stumble: which way a line runs, and what it carries. With it on, every 2D wire, ordinary and gathered, and a bundle's shared run, answers
a pointer that rests on it, a press and the keyboard's focus. It stands out only by the others fading, as a returning
connection's lace makes it stand out (`lightConnections`): its own rows and its two cards keep their look, and nothing
is raised above rest. Its words (wire-words.ts) stand beside it in the World Map wire panel's form, so that one thing
is learned at both scales: a rested pointer shows them and they go when it leaves; a press pins them, with a close
control, until a press elsewhere or Escape. A pointer that only passes over draws nothing (`pointerRest.ts`, the
product's one rule of hover intent). A drag begun on a wire still pans the map: the answers only listen, and every
press goes on to the map's own pan.

The words can be entered (2026-11-22, the owner: "the ability to mouse into those popovers so I can copy some text
out"; WCAG 2.1, 1.4.13 Content on Hover or Focus). *Hoverable*: the panel takes the pointer, and the words stay while
the pointer is on the panel or on its way there from the point they were asked at (`onTheWay`), so no gap drops them;
their text can be selected and copied, and a press in the panel neither pans the map nor lets go of anything.
*Dismissible*: Escape takes a rested pointer's words away without the pointer moving, and they do not come back until
the pointer has been elsewhere. *Persistent*: nothing but the pointer's leaving, Escape or the wire's own going takes
them away; no clock does.

The wire's band is made by connections.ts, an undrawn stroke over the wire, which takes the focus (not a stop of Tab:
`tabindex="-1"`) and the wire's spoken name, the same sentence as its words. It takes no pointer (2026-11-22). The
wires stand above the cards, and a band that took the pointer took it from whatever it lay over: a card's More under
the band of a wire between two other files. The rule for a reader is that everything of a card takes the pointer
before a wire's reach does, and a wire's words never cost a reader a control. So the wire under the pointer is found
by its route (wire-reach.ts): within half its reach, twelve of the screen's pixels or the wire's own width and a
little, whichever is wider; the nearer of two; and only where the pointer's target is the map's ground, nothing of a
card, no control, no returning lace and not the words' own panel. The hand that says a wire can be pressed is a spot
a few pixels across that stands under the pointer while it is in a wire's reach (`.wire-hand`): a cursor written on
the view would be inherited by everything in it, and the style of the whole map brought up to date at every wire
(25 ms on a picture of 87 cards, measured that day).

The keyboard: from a focused card, the right arrow goes to the first wire leaving it on the right (to what uses it),
the left arrow to the first entering it on the left (what it uses); on a wire, up and down go to the card's next and
previous wire on that side, right and left go on to the card at that end, Enter or Space pins its words, and Escape
lets go of a pin, then goes back to the card the walk came from. Right and left are the page's: in a mirrored picture
(reading-direction.ts) what uses the card stands at its left, and the left arrow goes there.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `WireAnswer` {#symbol-wireanswer}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L51)

##### `WireAnswer` — Summary
What a wire's band answers with: its words, and the references it carries, which a rest or a press keeps lit.

#### `WIRE_LIT` {#symbol-wire_lit}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L57)

##### `WIRE_LIT` — Summary
The class that marks a highlight as the wire answers' own; the highlight's clearing takes it off (symbol-highlight.ts).

#### `setAnswer` {#symbol-setanswer}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L70)
- Parameters: `band`: `SVGElement`; `answer`: [`WireAnswer`](#symbol-wireanswer)

##### `setAnswer` — Summary
Gives a wire's band its answer, and its spoken name the same sentence, written only when it changes.

#### `answerOf` {#symbol-answerof}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L77)
- Returns: [`WireAnswer`](#symbol-wireanswer)

##### `answerOf` — Summary
The answer a band carries; undefined for anything else.

#### `WireAnswersHost` {#symbol-wireanswershost}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L88)

##### `WireAnswersHost` — Summary
What the wire answers need of the 2D map: its view and layers, the camera's scale, and whether they are on.

#### `WireAnswers` {#symbol-wireanswers}
- Type: class
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/wire-answers.ts#L101)

##### `WireAnswers` — Summary
The wires' answers on one 2D map: the panel, and the pointer, the press and the keyboard that ask for it.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`icon-button.CLOSE_ICON`](../../panels/icon-button.ts.mdmd.md#symbol-close_icon)
- [`icon-button.iconButton`](../../panels/icon-button.ts.mdmd.md#symbol-iconbutton)
- [`reading-direction.LayoutEnd`](./reading-direction.ts.mdmd.md#symbol-layoutend) (type-only)
- [`reading-direction.READS_ATTRIBUTE`](./reading-direction.ts.mdmd.md#symbol-reads_attribute)
- [`reading-direction.layoutEndAt`](./reading-direction.ts.mdmd.md#symbol-layoutendat)
- [`symbol-highlight.clearSymbolHighlightDOM`](./symbol-highlight.ts.mdmd.md#symbol-clearsymbolhighlightdom)
- [`symbol-highlight.lightConnections`](./symbol-highlight.ts.mdmd.md#symbol-lightconnections)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`wire-reach.Reach`](./wire-reach.ts.mdmd.md#symbol-reach) (type-only)
- [`wire-reach.reachOf`](./wire-reach.ts.mdmd.md#symbol-reachof)
- [`wire-reach.wireAt`](./wire-reach.ts.mdmd.md#symbol-wireat)
- [`wire-words.WireWords`](./wire-words.ts.mdmd.md#symbol-wirewords-interface) (type-only)
- [`wire-words.headText`](./wire-words.ts.mdmd.md#symbol-headtext)
- [`wire-words.listText`](./wire-words.ts.mdmd.md#symbol-listtext)
- [`wire-words.referencesText`](./wire-words.ts.mdmd.md#symbol-referencestext)
- [`wire-words.sentence`](./wire-words.ts.mdmd.md#symbol-sentence)
- [`pointerRest.NO_REST`](../pointerRest.ts.mdmd.md#symbol-no_rest)
- [`PointerRest`](../pointerRest.ts.mdmd.md#symbol-pointerrest) (type-only)
- [`pointerRest.onTheWay`](../pointerRest.ts.mdmd.md#symbol-ontheway)
- [`pointerRest.restAt`](../pointerRest.ts.mdmd.md#symbol-restat)
- [`pointerRest.restedOn`](../pointerRest.ts.mdmd.md#symbol-restedon)
- [`pointerRest.restsAt`](../pointerRest.ts.mdmd.md#symbol-restsat)
- [`layout.Avoid`](../worldMap/layout.ts.mdmd.md#symbol-avoid) (type-only)
- [`layout.panelBeside`](../worldMap/layout.ts.mdmd.md#symbol-panelbeside)
<!-- LIVE-DOC:END Dependencies -->
