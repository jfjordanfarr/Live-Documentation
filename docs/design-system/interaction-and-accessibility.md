# Interaction and Accessibility

_Updated 2026-12-19. The original audit on 2026-11-18 used code at `4856acf3`. The guide records code and browser checks, known gaps and work still needing a screen reader or an axe-core pass. It makes no claim of WCAG conformance for the whole page._

This half of the Explorer’s design system covers interaction, accessibility, portability and feedback. [Visual Foundations](visual-foundations.md) covers colour, type, shape, spacing, layering, iconography, motion curves and data encodings.

It states rules. Per-view behavior lives in [Explorer Shell](../architecture/explorer-shell.md), [2D Local Map](../architecture/explorer-2d-local-map.md), [3D Local Map](../architecture/explorer-3d-local-map.md), and [World Map](../architecture/world-map.md); how a rule came about lives in [Architectural Decisions](../architecture/architectural-decisions.md) and [owner.md](../../AI-Agent-Workspace/Memory/owner.md); open forks and unchosen ideas live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md) and [ideas.md](../../AI-Agent-Workspace/Memory/ideas.md). Dated audit findings from the initial pass live in [the findings of 2026-11-18](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md) and [interaction.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/interaction.md).

### How to read an entry

Each rule has:

- **its name in a designer's words**, defined in a clause the first time it appears;
- **the rule**, as a plain sentence a builder can follow;
- **why**, of three kinds only: the owner's stated intent (their words, with the record), a named principle of interaction design or a criterion of a published standard, or a measurement on this product;
- **where** the product holds it (file and line at `4856acf3`);
- **checked by**: the test that would fail if it broke, or "nothing";
- **status**: *holds*; *broken* (where); or *proposed* (not yet the product's).

Paths are relative to `packages/explorer/src/client/` unless they start with `tests/` or `packages/`.

---

## 1. Principles

Ten rules that everything below applies. Each is the owner's, made precise.

| Principle | The rule | Why |
| --- | --- | --- |
| **Intent, not attention** | Hover and keyboard focus *indicate* (they name, light or dim); only a click, a tap, Enter or Space *changes* the picture. | Owner, 2026-09-28, of the World Map's systems: "clicks on any system should pin the popover and require dismissing (or change its contents when clicking on another system)" ([the black-boxes probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/black-boxes.md); `owner.md` heads it "A click pins, a hover peeks"); 2026-11-05: "text expansion does not occur on hover but instead on tap/click ... too difficult and finicky to actually work as a human end user with a computer mouse" ([the owner's rulings, Formatting and visual taste](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste)). Touch screens have no hover, so a meaning bound to hover does not exist for them. |
| **One grammar for every input** | Every meaning has a visible target, activated the same way by a tap, a click or Enter. A gesture (double activation, a drag, a hold, a key) may be a second route, never the only one. | Owner, 2026-10-15, taking the agent's proposal whole: "This sounds great! Let's go ahead and give it a go!" ([Turn 10 of the October 14 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-10); the [decision](../architecture/architectural-decisions.md), "Clicks Pin What They Name"). WCAG 2.2 SC 2.1.1 Keyboard, SC 2.5.1 Pointer Gestures and SC 2.5.7 Dragging Movements say the same of keyboards, multi-point gestures and drags. |
| **At least two ways** | Anything a person can do, and above all any move between places, has at least two routes. | Owner, 2026-09-29: "expect there to almost always be _at least two_ ways to do anything in the program (a stance I'd most strictly apply to navigation". |
| **Orientation is kept** (*object constancy*: a thing on screen stays recognisably the same thing through a change) | Following a connection, changing scale or perspective, opening evidence and coming back keep the subject recognisable and in place; a transition shows where things went. | Owner, 2026-09-30: "Consistency of view -- the ability to keep one's bearings as they click around" ([Turn 16 of the September 30 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-16)); AGENTS.md, "Orientation". |
| **A hidden door is the design's fault** (*discoverability*: whether a person can find that an action exists) | A thing a person can do is visible where they would look for it; if a newcomer does not find it, the door is changed, not the newcomer. | Owner, 2026-11-02 ([owner.md](../../AI-Agent-Workspace/Memory/owner.md)); Norman's principle of discoverability. |
| **Our words should do something** | Let the scanned materials speak. A phrase Live Documentation adds to the screen should normally be a control the reader can recognise and use. | [The owner on authorial neutrality](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-25). See [the rule and its exceptions](#111-ours-and-theirs). |
| **Every claim is a link** (*traceability*) | A panel that states a fact links to where the fact comes from. | Owner, 2026-09-29: "why is that not a hyperlink? My immediate instinct is to attempt to verify." |
| **The picture does not lie** | A reduction that hides something says so (a count, a ring, a fade) and leaves a way back. | Owner, 2026-10-01: "I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not." |
| **The page reads only its own site** | Nothing on the page fetches from or sends to another site; a link elsewhere opens only on a person's click. | Decision of 2026-10-21 ([decisions log](../architecture/architectural-decisions.md), "The Explorer Reads Only Its Own Site"); the owner's ask of 2025-12-14: "Tests proving that Live Documentation cannot and will not ever access the internet." |
| **Say what is happening** (*visibility of system status*, Nielsen's first heuristic) | While the product works it shows that it is working, and it never hands the person the browser's offer to kill the page. | Owner's decision of 2026-10-28 ([direction, Forces, motion and rest](../../AI-Agent-Workspace/Memory/direction.md#forces-motion-and-rest)); the building sign of 2026-11-15. |

---

## 2. The interaction grammar

*Interaction grammar*: the small set of acts a person can perform and the fixed meaning each act has. A good grammar is learned once and works everywhere; where one act means two things in two places, a person must remember which place they are in (*mode error*).

### 2.1 What each act means, by surface

| Act | 2D Local Map | 3D Local Map | World Map | Reader and panels |
| --- | --- | --- | --- | --- |
| **Hover** | In a folder's grid, pointing at a file draws its direct connections, including those to closed folders. Beside a pin, pointing at a name or a card lights its own lines and what they reach. A returning connection’s lace or its card’s foot reveals both laces, the route and both cards. Resting on a wire shows its answer. The pointer can enter and copy the text (2.2, *content on hover*). | At once, only the pointing hand (and a wrapper's rim) says a sphere can be pressed; once the pointer has rested, names the sphere, offers its actions and fades what it does not touch (see 2.2, *hover intent*); no hover while the map builds (save while the Scan Growth trial fills it, 2.2). | A pointing hand and subtle silhouette highlight at once (respecting `.dim-soft`). After a rest, previews the item's 1-hop graph and dims unrelated items (including unrelated pinned items when pinned, leaving an open pinned panel undisturbed); when no pinned panel is open, also shows a peek in a clear part of the board. | Tooltip (the native `title`) on controls. |
| **Keyboard focus** | Like hover, including a returning connection’s lace. A walk along wires keeps the camera still. The camera brings focused card controls into view. Each control names itself. | A name's button takes focus; focus previews as hover does. | Focus previews a piece at once and outlines it. | Focus ring. |
| **Click or tap on a name** | A file's or a symbol's name keeps its lines lit and raises the small panel, and moves nothing; the same press lets go. The pin beside it brings what it is joined to. The chevron at the end of its line opens what it is made of, beside its card. A folder's name shows everything in it, and a file named there comes out as its own card. | Same as a click on its sphere. | A piece, region, door or wire label pins what it names. In the panel a neighbour’s name visits it, a wire button shows the connection, a file link opens that file and a reference button follows that reference into the Local Map. | Follows the link inside the reader. |
| **Click or tap on a body** (card, sphere, piece) | In a folder's grid, a clean click or tap (at most 6 px of movement, outside controls and without selecting text) holds that file’s direct connections in view. To release the focus, press the same card, empty canvas or Escape. The pins stay. A closed folder opens. Beside what is held, a press on a card's body does nothing. | Pins the file and sets it as the active hop (dimming earlier pins' non-direct wires to a soft trail); clicking the active pin again takes back that pin alone, so the subject stays (2026-11-27; from 2026-12-17 to 2026-12-23 it opened the reader). Two clicks close together open the reader and leave the file held. On a file discovered through Inspect and not pinned, lets the discovery go. A directory toggles its discovery. | Multi-pin hop focus with 4-state emergent dimming (`hover > active pin > cumulative pins > rest`): adds or promotes the target as the active pin (framing 1-hop neighbours via `framePinSubjects()` and dimming earlier pins' non-direct roads to `.dim-trail`), opens its panel, and clicking the already-active item unpins it cleanly. Clicking empty canvas or the panel's `×` close button dismisses only the panel while keeping held pins and their 1-hop neighbours and roads undimmed (unrelated items dim; zero `.dim-trail`; pins remain in the Pin Tray). `Esc`, `Clear N pins`, or Pin Tray `Clear all` clears all pins and restores the pre-pin view. | — |
| **Pin** (the pin icon) | Holds a file or a row, and draws what it touches (2.2). Press again to release just that pin. | The same, from the sphere's actions. | — (the World Map has no Pin control; see 2.3) | The tray lists pins; each row can release or focus. |
| **More, right-click, a stationary hold of 550 ms, the ContextMenu key or Shift+F10** | One menu of the item's commands. | The same menu. | — | A tray entry's More holds Fold others away and Unpin others for that entry. |
| **Open / Close** (directory) | Discloses or withdraws a directory's contents; an opened directory is a pin. | Structure opens a level of the folder. Flow can show its files in groups. | Open enters the piece’s folder in the Local Map. The panel says when a piece has no folder in this scan. | — |
| **Centre** | Makes the item the map's subject. | The same. | — | — |
| **Double activation** | Nothing (omitted on purpose). | On an unpinned file, a rapid second primary click (`<= 450 ms`, `<= 5 px`) opens inspection in the reader even while the first click's pin triggers building/glide. | Enters the thing (a second route; `open` is the first). | — |
| **Drag** | From the ground, pans, and a press there ends a selection; with the mouse from a card, selects its text, within that card (2.2). | Pans the view; right-drag or Shift-drag orbits (moving right turns the view left, moving down raises it); dragging a selected/large sphere moves it. | Pans; right-drag or Shift-drag orbits; dragging a piece moves it. | Scrolls. |
| **Wheel** | Zooms about the pointer, and out past the whole picture into the room. | Zooms toward the sphere under the pointer and into its card, and out of the room to the board. | Zooms about the pointer, and into the room of a piece that already fills the window. | Scrolls. |
| **Escape** | Closes the surface on top (see 4.3). | Cancels a press; closes the surface on top. | Closes the top surface (4.3). | Closes the reader. |

Where each is held: the 2D press, hold and menu in `views/localView/controller.ts:1630-1720`; the 3D press in `views/forceGraphView.ts:2062-2147`; the World Map in `views/worldMap/controller.ts`; the menu in `panels/item-menu.ts`. Checked by `tests/e2e/pin-clicks.spec.ts`, `force-graph-focus.spec.ts`, `inspection.spec.ts`, `local-map-pins.spec.ts`, `world-map.spec.ts`.

### 2.2 The rules of the grammar

**In the 2D map, what you pin is what you see.** An opened folder alone shows no wires at rest. A pin leaves the pinned things, what they touch, gathered into folders where they are many, and a line from name to name for each reference. The rest goes, and returns when the pin is released. What was pressed stays under the pointer, cards change places only for good reason, and the same press again puts everything back exactly as it was.

**A name opens into what it is made of, beside its card, as far down as the code goes.** A small chevron at the end of its line opens it, and the same chevron, turned down, closes it. The sheets already open stay, each tied to the line it came out of, so that the way down can be read back up. Two more sheets behind one say that there are many of it. A type that holds itself leads back to where it is open.
- Why: owner, 2026-12-22: "it should theoretically be possible to just keep expanding open symbols", in "a periphery around their parent card as virtual cards nearby"; and, of lists, "a stack of these visual elements slightly offset".
- Where: `views/localView/sheets.ts`, `things.ts`, `thing-card.ts`.
- Checked by: `views/localView/sheets.test.ts`, `things.test.ts`; `tests/e2e/link-command.spec.ts`.
- Status: holds since 2026-12-22. By its own chevron since 2026-12-23.

**What is pressed keeps its light; what is pointed at borrows it.** A press on a name, a title, a line of a list or a wire holds the lines of that thing lit and moves nothing, so that a person can go out along them. Pointing elsewhere shows that instead, for as long as the pointer is there. One small panel says what is held and leads to its other ends, and one line at the lower left names whatever the pointer is on, in every view.
- Why: owner, 2026-12-24: "_keep the dang dimming fixed_ so I can go out and follow those connections"; and of the map they made at work, "leaving the mouse outside of those goes back to the dim states of the element whose _panel_ is shown. It was incredibly simple". On 2025-12-09 already: "strike their proverbial piton into a symbol and scroll around to find everything related".
- Where: `attention`, `hold` and `hop` in `views/localView/controller.ts`; `panels/small-panel.ts`; `panels/name-line.ts`; `lightNode` in `views/forceGraphView.ts`; `sayPoint` in `views/worldMap/controller.ts`.
- Checked by: `tests/e2e/follow-the-lines.spec.ts`; `panels/small-panel.test.ts`.
- Status: holds since 2026-12-24 ([how it was found](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/follow-the-lines/README.md)).

**A folder comes out by a press on its name, wherever that stands:** on the outline round its files, or as a line of another folder's list. What a person brought out stays while they hold more, and goes back in by a press on the same name.
- Why: one press means one thing, and a folder is one thing on the map. From 2026-12-22 to 23 it was named twice, beside a card's title and on a card of its own, each with a way of closing it.
- Where: `views/localView/thing-folders.ts` (`drawFolders`), `things.ts` (`foldersOut`), `thing-card.ts` (`createFolderThing`).
- Checked by: `views/localView/things.test.ts`, `held-layout.test.ts`; `tests/e2e/held-picture.spec.ts`, `back-steps.spec.ts`.
- Status: holds since 2026-12-24.

**What was pressed stays under the hand, and the view leaves it there unless nothing else would be known.** In both maps the view steps back round the pressed point first, no farther than what it is joined to needs, so that a second press there takes it back. It slides, by the least, only to show a pinned file's answer whole where it fits, to bring a list or a sheet into sight, or to keep in sight something that was held before. In 3D it also comes nearer, round the pressed ball, where the new picture would stand less than half as large as it can: as when one group is pressed among all of them. The same press again goes back as far.
- Why: the same press takes a thing back only if it is still there to be pressed. Against it stands the owner, 2026-12-11: they are "more open to shifting … _if we are good at keeping the camera centered on the subject(s)_". Counted on 123 presses in three scans: no pin, and one of 60 presses on a folder's name, left nothing held in sight.
- Where: `views/localView/things.ts` (`stepBack`), `thing-renderer.ts` (`viewAfter`), `held-layout.ts` (the prices of what leaves the window).
- Checked by: `views/localView/things.test.ts`, `held-layout.test.ts`; `tests/e2e/held-picture.spec.ts`, `pinning-asks.spec.ts`.
- Status: holds since 2026-12-24.

**Round what is held, a line stays in the innermost folder that holds both its ends.** It does not run along that folder's name or on an outline, and it goes round a folder that holds neither end, except across the empty room between two of that folder's columns. Where the folder leaves it no other way, as between two cards of one column, it passes between them.
- Why: an outline says what is inside it. A line that leaves its own folder or runs through another's says something that the code does not.
- Where: `views/localView/line-ways.ts` (`roomBetween`, `findWay`), `held-layout.ts` (the row at a folder's foot for a circle's way back).
- Checked by: `views/localView/held-layout.test.ts`, `line-ways.test.ts`; `tests/e2e/scenarios/judgments.ts` (`routesAtHome`, `routesForward`), read from the drawn outlines of nine small programs and this repository; `tests/e2e/held-picture.spec.ts` for a line that only pointing brings.
- Status: holds since 2026-12-24.

**A finger's press on a wire chooses nothing in the words it brings.** The words can come up under the finger, and the click a browser makes of the touch as it lifts is not taken.
- Where: `views/localView/wire-answers.ts` (`pointerUp`). Checked by: `tests/e2e/wire-answers.spec.ts`. Status: holds since 2026-12-24.

A pointer or keyboard preview temporarily shows one file’s connections. Leaving it returns to the file held by a click, or to all the pins if none is held. **Show connections** draws the rest. See [the map's specification](../architecture/explorer-2d-local-map.md#1-what-you-pin-is-what-you-see) and `tests/e2e/pinning-asks.spec.ts`.

**Hover indicates; it never rearranges.** A hover may light, dim or name; it never opens text, moves a card or changes the layout.
- Why: the owner's words of 2026-11-05 (principle *Intent, not attention*); hover does not exist on a touch screen; WCAG 2.2 SC 1.4.13 Content on Hover or Focus.
- Where: `views/localView/card-reading.ts` (descriptions open on a tap only); the decision "Descriptions Open on a Tap, Not on Hover".
- Checked by: `tests/e2e/card-reading.spec.ts`.
- Status: holds in 2D and 3D. The World Map’s peek and the 2D wire’s answer both wait for a rest and leave the layout in place.

**A moving pointer shows only that a thing can be pressed; words and fades wait until it rests** (*hover intent*: the pointer's pausing on a thing, read as the wish to know about it, as against its passing over on the way elsewhere; the pause it takes is the *dwell time*).
- Rule: what a moving pointer touches may show at once that it can be pressed, without a word and without changing the rest of the picture: the cursor, and a 3D wrapper's own rim. The hand is shown only where a press acts (2026-12-02); a thing a press does nothing to keeps the arrow, and its name says why (the 3D map's `isPressable`, after the owner's "An un-poppable steel bubble!", checked by `tests/e2e/force-graph-pressable.spec.ts`). A name, a sentence, a panel of words, a wire's words and the fading of everything else for the thing's sake wait until the pointer has rested on it for the dwell, 350 ms, within 4 px, and go at once when the pointer is on something else. Every thing waits afresh: a rest on one thing does not let the next show its words without a rest of its own (no "warm tooltip"). Only the pointer's own movement starts a rest again: a picture moving under a still pointer neither starts it again nor ends it, and what stands under the pointer when the dwell is reached is rested on (whether anything may begin while the 3D map builds, and in the drift after it until the pointer moves, is the building rule's). Keyboard focus and a tap are deliberate and wait for nothing. The one grace: a 3D sphere's actions stay while the pointer crosses the gap to them, over anything on the way.
- Why: the owner, 2026-11-19, after blind testers who were models wished that wires and boxes said more under the pointer: "Models live on text. It's natural for them to wish for there to be more. This is a bias we must account for. ... It is possible to take complex stuff and make it intuitive enough that words are only warranted on a modestly long hover or something of the like. What I don't want to have is an application which is shooting random text at me every which way as I scroll my mouse across the screen (which it most certainly does in the 3D local map ...)" ([Turn 22 of the November 18 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-22)); and 2026-11-02: "we don't draw a node's name (unless hovered over) until _the very last second_ ... our current system is overexcited to draw text". Their baseline, Microsoft Teams. *Fade the irrelevant rather than boosting the relevant* (AGENTS.md) is why the at-once sign is the touched thing's own and not a change to the rest. The dwell was chosen from 250, 350 and 500 ms ([the pictures and the frames](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Screenshots/rested-pointer/README.md)).
- Where: the rule, `views/pointerRest.ts` (`REST_DWELL`, `REST_TOLERANCE`), used by the 3D map (`views/forceGraphView.ts`, `updatePointerHover`, `settleRest`) and the World Map (`views/worldMap/controller.ts`, `lookAtRest`). It stands beside the building rule (`views/forceGraphBuilding.ts`), which says whether a hover may begin at all while the 3D map builds.
- Checked by: `views/pointerRest.test.ts`; `tests/e2e/force-graph-focus.spec.ts` ("a pointer crossing spheres shows only that they can be pressed …"); `world-map.spec.ts` ("a pointer crossing the board peeks at nothing …", "the keyboard on a piece peeks at once …"); the building rule's own `force-graph-building.spec.ts`.
- The 3D map, World Map and 2D wire answers wait for a rest (`views/localView/wire-answers.ts`, `tests/e2e/wire-answers.spec.ts`). When a 2D link first opens, a card or row arriving under a still pointer leaves the shared picture intact. The first movement in the map counts even inside the same row (`tests/e2e/shared-rows-3d.spec.ts`). **Open in 2D** — after movement, card and row hover still fade the rest immediately.

**Words shown for a rested pointer can be entered, sent away and relied on to stay** (*content on hover*: WCAG 2.1 success criterion 1.4.13, Content on Hover or Focus, level AA).
- Rule: a panel of words that a rested pointer or the keyboard's focus brings up is, in the criterion's three words, *hoverable*: the pointer can be moved onto it without its going, so its text can be read closely, selected and copied; *dismissible*: Escape takes it away without the pointer or the focus moving, and it stays away until the pointer has been elsewhere; and *persistent*: it stays until the pointer or the focus leaves, it is dismissed, or what it says is no longer true, and no clock takes it away. The way from the thing to its panel is forgiving: the words stay while the pointer is inside the smallest convex shape that holds the point they were asked at and the panel, widened by 10 px. That is the one grace beside the sphere's actions in the rule above, and it is a place, not a delay: a pointer outside that shape is on something else, and the words go at once. The panel stands beside what is pointed at and never on it. A press inside the panel is the panel's: it neither moves the map nor pins nor lets go.
- Why: the owner, 2026-11-22, of a 2D wire's words: "Works fine! Yeah the Wire Answers \"On\" is really awesome. I think the only thing it makes me wish I had is the ability to mouse into those popovers so I can copy some text out. But that's minor and that's just some goodies that only mouse/keyboard folks would really get to enjoy." The criterion asks the same for a reason of its own: a person who reads with the screen magnified must bring the pointer onto the words to see them, and words that come up unasked over what they were reading must be sendable away without moving. The owner's "we need to ensure that our interactions are reversible" is the dismissal.
- Where: the way to a panel, `views/pointerRest.ts` (`onTheWay`, `WAY_SLACK`); the 2D wire's panel, `views/localView/wire-answers.ts` (`keepsWords`, `dismiss`) and `styles/local.css` (`.wire-answer`).
- Checked by: `views/pointerRest.test.ts` ("the way from a thing to the panel of its words"); `tests/e2e/wire-answers.spec.ts` ("hoverable …", "dismissible …", "persistent …").
- Status: holds for the 2D wire's words since 2026-11-22. World Map peeks and tooltips take no pointer. Pin the subject to use the panel. The 3D wire tooltip still follows the pointer, takes none and lacks Escape (`views/forceGraphRenderer.ts`, `showWireAt`). A 3D sphere's name and actions are hoverable by the grace of the rule above and persistent; Escape does not send them away. A card's explanations on hover, a cell's file name, a cut's count and Tuning's sentences are the browser's own `title` tooltips, which the criterion leaves to the browser; what they say must also be reachable without a mouse (11.2).

**Everything of a 2D card takes the pointer before a wire's reach does** (a control is never lost to something that has no box of its own on the screen).
- Rule: a wire's reach for the pointer is wider than the wire, twelve of the screen's pixels at every zoom, so that a wire can be pointed at from far out. That reach holds the pointer only on the map's ground. Where a card, anything in a card, any control or the words' own panel stands at the pointer, it takes the pointer, the press and the hand, and the wire says nothing: a wire's words never cost a reader a control. Of two wires whose reaches hold the pointer, the nearer answers. The keyboard's way to a wire is unchanged: its band is still the wire's focusable, named element.
- Why: the gate of 2026-11-22. The wires are drawn above the cards, and a band that took the pointer took it wherever it lay: pulled back as the arrival leaves the picture, a reach is 36 of the map's units wide, and the More of one card lay under the band of a wire between two other files, so a press on it pinned that wire's words. The root's ruling of that day gives the rule in these words. A cap on the reach would have taken away what makes a wire easy to point at when zoomed out; a layer of bands under the cards would have touched every interactive thing on the map.
- Where: `views/localView/wire-reach.ts` (the wire at a point, by its route), `views/localView/wire-answers.ts` (`bandUnder`, the ground, the hand), `styles/local.css` (`.wire-band`, `.wire-hand`).
- Checked by: `views/localView/wire-reach.test.ts`; `tests/e2e/wire-answers.spec.ts` ("everything of a card takes the pointer before a wire's reach does…").
- Status: holds for the wires' bands since 2026-11-22. A returning connection's lace still takes the pointer itself, as it has since 2026-11-19, over eight units about the lace.

**You can read a connection without losing its place.** A diagram shows both filenames, the rows the scan identifies and the evidence joining them. Keep the ends in the same order as the map, including after Mirror. On narrow screens carry that order down the page. Keep the role colours and the verb together. A reference that the scan gives to no name ends at the file’s Internals, or at its title where a document mentions the file as a whole.
- **Why** — At Fit a file’s shape and neighbours can be clear long after its rows become too small to read. Two parameters with the same type can even share one line. Keep one diagram for the pair and give each reference its own **Open path**, named for the two ends and what joins them. Distinguish repeated filenames by the shortest folder suffix that separates them.
- **Where** — In the [2D map](../architecture/explorer-2d-local-map.md#2-layered-layout-pipeline), a press pins the answer. Enter or Space does the same. Tab reaches **Open path** for a verified reference, then the cards at the wire's two ends, then Close. Keep the actions clear of the map’s controls. Escape returns to the wire and a second Escape returns to the starting card. The arrows walk the wires without also panning the map.
- **Checked by** — `views/localView/wire-words.test.ts` and `tests/e2e/wire-answers.spec.ts`, including the two parameters and return type of `mergeDependencyEntries`.

**Going to the other end goes along the wire.** The answer to a pinned wire names the cards at its ends, the left one at the left and the right one at the right. A press on either takes the camera there by the line as it is drawn, corners and all, at the zoom the person had. What the answer said folds away from the card arrived at; its two ends stay where they were, so that the way back is under the same hand. While an answer is pinned its wire stays drawn whole, whatever name the pointer crosses. A press, a wheel or a key ends the ride where it stands. The arrow keys and a gamepad's cross walk the same way, and move the camera only for a card that is out of view.
- **Why** — The owner, [December 22](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-2218-utc--sent-while-claude-was-working): "I hope that whatever system we have at play to follow connector wires allows \"me\" (the camera) to automatically travel along that connector wire, following its full path from start to destination, in reasonable time". In the same message: "taking control away from the user is something I wish to minimize". A straight move passes over whatever lies between two cards and loses the wire on the way. *Object constancy*: the line under the eye stays under the eye.
- **Where** — `views/localView/wire-ride.ts` (the way and its timing), `views/localView/wire-answers.ts` (the two ends), `views/localView/controller.ts` (`goTo`, `walk`).
- **Checked by** — `views/localView/wire-ride.test.ts` and `tests/e2e/wire-answers.spec.ts`.

**An overlapping wire must still be selectable.** When a press on the World Map lands almost equally close to several wires, offer the others in the pinned panel. Keep every connection available from either piece, including when a piece covers the whole line. Give its button a name that identifies both ends and what establishes the connection. Separate a declaration from a scanned reference. Neither tells us what ran.
- **Why** — *One grammar for every input* and *The picture does not lie*. Before this change [a press on a direct dependency could open a different one](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/what-visitors-do/README.md#what-the-pointer-can-reach) all along the line.
- **Where** — [World Map](../architecture/world-map.md#shipped-view-and-interaction), `views/worldMap/controller.ts` and `views/worldMap/layout.ts`.
- **Checked by** — `tests/e2e/world-map.spec.ts` (hidden dependency by keyboard) and `tests/e2e/world-map-estate.spec.ts` (overlap, narrow panel and named controls).
- **Status** — Holds for connections between pieces. Standalone doors and crossings still lack their own keyboard stops.

**Make the ends of a connection distinguishable in a still picture without colour.** A square offers something and a circle uses it. The active palette gives each role its colour. A service offers an address even when the request carries data *to* that service.
- **World Map** — Look at the hollow doors and the key in Help. The shape describes the role. The line and panel tell whether a connection was declared or found in files. A dashed stub marks a declaration with no known users or a reference with no match. Ground dependencies have a filled dot at the using piece. A square token under **Built on** represents a shared dependency. The dot-and-dash links under **In tests and samples** can be followed without giving the host the sample’s doors.
- **2D Local Map** — The ports, legend and small diagram for a reference keep the same roles when the order reverses. Mirror exchanges sides. A line begins and ends at a pin, and nothing else on a card is a dot. A pin is filled while a line ends at it and hollow otherwise. A line that ends at Internals says that the file uses something, not which of its names does; it turns faint once one name of that file is pinned, since the scan cannot say whether it belongs to that name.
- **3D Local Map** — A bright line picks out the chosen file path. Read the steps for direction. A file’s colour identifies its kind, and light at a doorway marks where the board connects. Neither identifies the using end of a reference.
- **Checked by** — `tests/e2e/world-map.spec.ts` and `tests/e2e/local-map-tone.spec.ts` check the marks against their keys. At small scales a port may be hard to distinguish. The panel and path strip give the names.

**In 3D, what is seen under the pointer is what is pressed** (*the map does not lie*: a thing a person sees and cannot press is a hidden door).
- Rule: at a point of the 3D map, a press, a hover, a rest, a touch and a drag's grab all take the same thing: the nearest sphere the pointer's ray meets, drawn as itself, wherever a wrapper's translucent skin stands nearer the eye; a wrapper (a wrapped group or a directory shell) takes the point only where the ray meets no sphere, and acts there as its seed. A shell's own files are drawn as its cells, never as spheres, so a shell keeps the rest of its face.
- Why: the root's ruling of 2026-11-23 on the owner's first two values, "a person can see it" and "the map does not lie", and their standing words "A hidden door is the design's fault". A sphere is drawn before the skins and seen through them. Until that day the skin met first took the point: measured, a shell's edge swept before `graph.ts` as a person rested on it just after pressing it, took its actions and faded it under the still pointer, and at the end of the build the same file, plainly seen through the shell, could not be pressed at its centre ([the measurement](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/Probes/picking/README.md)). Of the alternatives weighed, keeping what a press took under a pointer that has not moved would have mended the first and not the second.
- Where: `views/forceGraphBatches.ts` (`pickedAt`), asked by `views/forceGraphRenderer.ts` (`nodeAt`), the map's one picker.
- Checked by: `views/forceGraphBatches.test.ts` ("what a press takes where a skin stands before a sphere"); `tests/e2e/force-graph-picking.spec.ts`.
- Status: holds since 2026-11-23.

**A thing's actions go with what they act on, except under the pointer or an open menu** (*common fate*, the Gestalt law that things moving together are seen as one: a control left behind seems to belong to whatever comes under it).
- Rule: a 3D sphere's actions (Pin, Centre, More) stand beside their sphere and move with it as the camera or the picture moves. Under the pointer, or while the menu they opened is open, they stand still on the screen, so that a settling sphere does not pull a control from under a hand aiming at it. Keyboard focus is no place on the screen: actions holding it go with their sphere, and are not hidden from under it. The grace of the rule above, that the actions stay while the pointer crosses the gap to them, stands beside this one.
- Why: *object constancy* (principle *Orientation is kept*) and *common fate*; *pointer cancellation*'s sense for the hold under the pointer, since a target moving under an aimed pointer is missed; focus "never lost to the page" (4.4). A measurement on this product: until 2026-11-20 keyboard focus held the actions still on the screen too, and after Centre on in the reader, which gives focus back to More, the camera's flight brought the centred file to rest under its own actions, which covered it and hid its name ([the run-down](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md#the-focus-case-run-down)). Why the rule of 2026-10-20 had named the keyboard beside the pointer was not recorded.
- Where: `views/forceGraphView.ts` (`positionActionStrip`).
- Checked by: `tests/e2e/force-graph-focus.spec.ts` ("a focused URL centers its node …", after Centre on, where the camera's flight carries the file); the pointer's grace by "a pointer crossing spheres …". Nothing checks a focused strip against its sphere's own settling: after its own Pin a sphere does not move on the screen (measured 0.0 px on the estate sample, 2026-11-20), so that journey cannot tell.
- Status: holds since 2026-11-20. The actions' own Centre pressed with the mouse leaves them under the pointer while their file flies to the centre, until the pointer leaves them; tracked under [the open-close-pin proposal](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/open-close-pin/README.md) in [direction.md](../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner).

**A click acts on what it names, and a second identical click undoes it** (*reversibility*).
- Why: the owner's decisions of 2026-10-15 and 2026-11-02, which [direction](../../AI-Agent-Workspace/Memory/direction.md#what-it-shows-discovery-groups-and-hops) heads "A click pins, a second releases" (a heading's words, not the owner's); Nielsen's heuristic *user control and freedom*.
- Where: `views/pin-state.ts`; `views/forceGraphView.ts` `activateNode`; a 2D card's `+N symbols` disclosure, which turns into `−N symbols` (accessible name `Fold N symbols`, keyboard focus kept) while expanded so folded rows fold back in one press (`views/localView/branch-renderer.ts`, since 2026-11-24); the World Map's Reset layout, whose second press puts back what the first discarded until a piece is next moved (`views/worldMap/controller.ts:2032-2059`); Tuning's Reset to defaults, the same act for the viewer's settings, whose second press puts them back as they were until a lever is next moved (`panels/tuning-reset.ts`).
- Checked by: `tests/e2e/pin-clicks.spec.ts`, `tests/e2e/unconnected-symbols.spec.ts` (expand and refold round-trip), `force-graph-focus.spec.ts` ("direct labels release independent pins"; "a second directory click withdraws discovery"), `force-graph-press-twice.spec.ts` (from the subject not pinned, from nothing asked about and from the subject pinned, press and press return), `world-map.spec.ts` ("a reset keeps what it discarded until a piece is next moved …"), `tuning-reset.spec.ts` ("… Reset to defaults puts them all back").
- Status: holds. The World Map's reset joined it on 2026-11-19; before, it threw every moved position away with no way back. Tuning's reset was built to it the same night. A 3D sphere joined it on 2026-11-27: the owner, on a link that selected a file without pinning it, found that "clicking again to unpin makes it all disappear", since the second press released the pin and dropped the subject with it, the picture becoming the Connections start ([Turn 10 of that day's record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10)). The second press now takes back the pin alone, as the 2D Pin pressed again does, and the sphere's Unpin the same. Its cost: a press never releases the subject; the tray's Clear all does, and is offered with no pin. One case does not return: a file discovered through Inspect and then pinned, whose first press takes back the pin and second lets the discovery go.

**Inspecting, pinning and moving the subject are three separate acts, each with its own control.** In 2D a click on a name keeps its light, its pin retains, the panel's book reads, and Centre moves the subject; none of them does another's work.
- Why: owner, 2026-10-19 and 2026-10-20 ([decision](../architecture/architectural-decisions.md), "Inspection, Pins and the Map Subject Are Separate"): to read one thing without moving the place being explored.
- Status: holds in 2D. A press on a symbol's name pinned it from 2026-10-02, opened its parts from the evening of 2026-12-22, pinned it again from 2026-12-23, and holds its light since the evening of 2026-12-24; a file's name opened the reader until then. In 3D a click on a sphere pins (dating from 2026-11-02) and raises the same panel, so **clicking a file moves nothing in 2D and pins it in 3D**. Whether to unify 2D and 3D click/open/close/pin semantics is an open design fork ([open-close-pin proposal](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/open-close-pin/README.md); [direction.md](../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner)).

**A press acts on release, and only if the pointer did not travel** (*pointer cancellation*).
- Rule: an action fires on the pointer's release over the target it was pressed on; a move beyond the slop (6 px in 3D, `SPATIAL_DRAG_SLOP` in `views/forceGraphRenderer.ts:13`; 6 px in 2D too, written as a literal in `views/localView/controller.ts:1642`), a second pointer, losing the window or Escape cancels it.
- Why: WCAG 2.2 SC 2.5.2 Pointer Cancellation (a press slid off can be abandoned).
- Checked by: `tests/e2e/force-graph-focus.spec.ts` ("dragging a sphere cancels a held action").
- Status: holds.

**Text on the 2D map is selected as on a page; a selection is the reader's own act, and stays in the card it began in** (*containment*: a selection begun in a table's cell or a text box stays there, however far the drag goes).
- Rule: on a card a drag over text selects it and Shift with a press extends what stands, as on any page; a file's or a symbol's name is selected by a drag too, while a click on that name opens the reader; Ctrl+C copies what is selected, as written. Once a press on a card's text becomes a drag, the card holds the pointer until the button is let go, so a drag that leaves the card, or a picture that moves or zooms under the held button, carries the selection to the card's edge and no farther, and what it selected in the card stays selected; a Shift-press extends a selection within its card, and on another card leaves it as it stood. A press whose release never comes is let go at the next press anywhere, at a loss of the window's focus and when the page is hidden. Holding a selection costs a press nothing a press did not cost before. A pan, a pinch and the wheel never begin a selection or extend one, on a quick page or a slow one. A press on the map's ground ends a selection, as a press on a page's blank part does, whether or not it becomes a pan. Everywhere else, a card's controls, the top bar, the fields, Escape and Ctrl+A, the browser's own behaviour stands. No selection is left that a reader cannot end.
- Why: the owner, 2026-11-30, after finding every card's text on the map selected, during "a period of slowness when zooming out and panning at the same time", in a way that "could not be unselected after": "We should commit to either letting the user select text like normal or not letting them select text (I favor selecting text. I am a copy-paste monster in most of my work, and it saves me tons of typo grief)." The containment is the map's own need: the cards' order in the page is not the order a reader sees, so a drag from one card over another selected, in the page's order, text the reader never pointed at. Measured that day ([the tables](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/stuck-selection/README.md)).
- Where: `views/localView/controller.ts` (the press handler in `bindPointerEvents`, `beginSelectionPress`, `holdSelectionDrag`, which gives the card the pointer with `setPointerCapture` once the press moves past 6 px, `endSelectionPress`, `handleWindowPointerUp`); `styles/local.css` (a card's names, which are buttons, `user-select: text`, since a button by itself begins no selection); `styles/theme.css` (`body.dragging`, which keeps a pan's press from beginning a selection). The first form of 2026-11-30 made every other text of the page unselectable while the button was held, and restyled the whole page at each press and release (some 100 to 250 ms on this repository's map, measured that day); capture costs what a press cost before.
- Checked by: `tests/e2e/local-map-selection.spec.ts`.
- Status: the mouse and pen checks date to 2026-11-30. Touch selection uses the browser's long press and still needs a check by hand. At reading size drag over a name to select text. A double click activates the name twice.

**Copy a name without selecting it. Keep ordinary text selection.**
- **Ctrl+C or ⌘+C** — A selection or focused field keeps the browser’s copy. Otherwise copy the item reached by keyboard focus, then the item under the pointer if there is no such focus, then the focused item as a fallback. The sign above the item and the page’s status region confirm what was copied without moving focus.
- **Files and folders** — Copy the workspace-relative path, `path#Symbol` for a named row and `.` for the scan root. This works across maps, pins, path steps, reader links, history files and Knowledge Center. The file, symbol and directory menus offer the same text and **Copy name** where it differs. If both clipboard methods fail the menu reports “Not copied”.
- **World Map** — The book copies the board path. A piece copies its folder or, if it has none, its board name. A region copies its name. A wire with a named door, its caption and its panel button copy the full door name, even a long address. A door copies that name when its wires agree. An unmatched or unused door copies its label. A file or symbol link in the panel still copies the file or symbol.
- **Limits** — An ambiguous door, an unnamed wire, a crossing or a shared token must never copy the piece behind it. Select text in the pinned panel for a passage. Search results leave copy to the focused search field.
- **Why** — The owner called this [“copypaste heaven”](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-2). A path someone can [paste without retyping](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-5) also works at the command line.
- **Where** — `copy/subject.ts`, `copy/keyboard.ts`, `copy/clipboard.ts`, `views/worldMap/controller.ts` and [the original audit](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/copying/README.md).
- **Checked by** — `copy/subject.test.ts` and `tests/e2e/copy.spec.ts` in Chromium, including a card on a page opened from disk.

**Contextual commands are one list, reached five ways.** More, right-click, a stationary hold of 550 ms, the ContextMenu key and Shift+F10 open the same menu of the item's commands. A mouse press that has begun to select text is no hold, however still it stands.
- Why: *At least two ways*; the platform conventions for a context menu (Windows: ContextMenu and Shift+F10; touch: long press); WAI-ARIA Authoring Practices, Menu Button pattern.
- Where: `views/localView/controller.ts:1639` and `views/forceGraphView.ts:2084` (the 550 ms hold); `panels/item-menu.ts` (the menu).
- Status: holds in 2D and 3D.

**What releases the others stands in the menu of the thing that stays** (the editor's *Close Others* convention): Fold others away (what is open elsewhere closes, pins stay), then Unpin others (every other pin goes too), beside the thing's own Pin. An item is present only when it would release something, never greyed out; each is one step Back takes back, is said once in the page's status region, and leaves the focus on the control it was chosen from.
- Why: the owner, 2026-11-19: "release everything _except_ what I'm interacting with now"; two strengths of one gesture approved the same night. A step that releases many selections at once must be reversible (*user control and freedom*), and a change made away from the focus is told (WCAG 2.2 SC 4.1.3).
- Where: `views/held-list.ts` (`releaseOthers`, both strengths); `index.ts` (`othersCommands`, `releaseOthersOf`); `persistence/history.ts` (`stepWithinPlace`, the one entry within a place); `panels/pin-tray.ts` (an entry's More, shown only when it has something to offer).
- Checked by: `views/held-list.test.ts`, `persistence/history.test.ts`, `tests/e2e/others.spec.ts`.
- Status: Back restores the retained selection. Shared views also carry the opened 3D directory bubbles (10.4).

**Double activation is never the only route.**
- Why: a double click has no equivalent on a keyboard and a double tap often zooms on a phone; the decision of 2026-10-15 removed it from the Local Map.
- Status: a World Map piece with a folder opens by double-click or **Open** in its pinned panel. On a 3D file two clicks close together open the reader, which its menu does too.

**A dragged sphere carries what is tied to it while the hand moves; let go, the picture comes to rest as it does after any change.** (*Direct manipulation*: what a hand moves, and what follows from it, move with the hand and not after a wait.)
- Rule: while a hand holds a sphere of the 3D map the forces run, a frame taking as many whole ticks of the motion as its budget holds, up to eight, so that the files and shells tied to the sphere follow it as it moves; and those tied files and shells, by a pulling wire or a chain of them, let go of where they stood for as long as it is held, following by their ties alone, while every other sphere is still held toward where it stood. The picture is never said to be at rest while a sphere is held; on release it settles as after any change, from where it lies.
- Why: the owner, 2026-11-22: "I notice that the 3D graph stops simulating rather quickly. It's efficient, which is awesome, but the one place I would want that responsiveness back is when I'm clicking and dragging an item and swinging the graph around with me." Measured that day on this repository's map with its most connected file pinned and dragged ([the drag's folder](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/drag-live/README.md)): a moving hand moves its sphere at every frame, and every such frame was held to one evaluation of the field, as a frame is when a new piece of the picture arrives, so the tied files had come about a third of their way when the hand arrived. The swing was tried from the same day as Tuning's Drag beside holding every sphere toward where it stood ([the two side by side](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/drag-swings/README.md): the group's shells came 0.75 of the hand's way holding ground and 0.87 swinging, and swinging the group arrives as one thing with the hand); the owner, 2026-11-23, having tried both: "I like \"Swings\" a little bettter", and the lever went. Holding ground, the sphere let go was pulled back by its tied files to 0.489 of the hand's way; swinging, it keeps 0.70 ([the measurement](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/Probes/landing/README.md)).
- Where: `views/forceGraphLayout.ts` (`motionForce`, `HAND_TICKS`, `tiedTo`); the drag itself, `views/forceGraphRenderer.ts`; `views/forceGraphView.ts` (`onDrag`, `onDragEnd`).
- Checked by: `views/forceGraphLayout.test.ts` ("lets a paced call reach through a tick's substeps while a hand carries a sphere …", "lets what is tied to a held sphere let go of where it stood and swing after the hand …"); `tests/e2e/force-graph-drag.spec.ts`.
- Status: holds since 2026-11-22 for a dragged file's sphere, measured with the files and directory shells tied to it, and swings what is tied to it since 2026-11-23. A wrapped group or a veiled body under the hand was not looked at. Settle Hold is unchanged: it takes hold only with no sphere in a hand. Eight ticks a frame is a starting value for the owner's hand to judge.

**After an act a person asked for, the 3D picture reaches its places at the pace the machine allows, not at a fixed ration.** (*Response time*: what a person asked for is seen done, and the picture keeps moving while it is done.)
- Rule: after a change of what is shown or of the forces, until the picture has arrived (the last tick's largest move under `ARRIVED_PACE` of its diagonal), the motion takes as much of each frame as the drawing does, and at least what keeps a quickly drawn picture at fifteen frames a second, never more than half a second; then back to ten milliseconds a frame for the last approach to rest. Never while a hand is on the picture, holding a sphere or turning the camera (since the evening of 2026-12-03: an orbit during the arrival drew 13.6 frames a second under the larger share against 23.9 once arrived, on a graphics card). The motion itself, its path and its turns, is unchanged.
- Why: the owner, 2026-12-03, of the toolbar's Whole: "it takes a while for things to properly move into their places", and of the motion: "I'm okay with the 3D emergent structure being always gently drifting, trying to reach its ultimate emergent shape". Rationed to ten milliseconds, their picture after Whole arrived in 41 to 46 s on a graphics card and would have taken some eleven minutes in software WebGL, the showing's machine ([the measurement and the strips](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Screenshots/pop-every-bubble/README.md)).
- Where: `views/forceGraphLayout.ts` (`motionFrameBudget`, `arrivingBudget`, `ARRIVING_FRAMES`, `ARRIVING_CEILING`, `ARRIVED_PACE`, `MotionForce.pace`); `views/forceGraphView.ts` (`afterAct`, `data-motion-arriving`).
- Checked by: `views/forceGraphLayout.test.ts` ("the motion's part of a frame while the picture arrives"); `tests/e2e/force-graph-arrival.spec.ts`.
- Status: holds since 2026-12-03. Fifteen frames a second and half a second are starting values for the owner's eye; on software WebGL the picture draws at about half its frames a second while it arrives.

**The 3D picture is drawn again for a move a person can see, and once more at rest.** (*Response time*, from the other side: a frame no one could tell from the last is time taken from the motion and from the hand.)
- Rule: while the motion runs, a change of the spheres' places is drawn once some sphere stands a quarter of a pixel or more on the screen from where it was last drawn, measured with the camera in force, so that small moves add up and none is lost; a smaller change is held back and counted. When the motion comes to rest the picture is drawn once more, so that it stands exactly where the motion left it. The camera, a hover, a fade and every other change draw as before.
- Why: the owner's picture with `tests` opened in Flow (1,307 spheres) moved under half a pixel in every half second from 53.6 s and was said at rest at 63.4 s, drawing some twelve times a second between, each draw of a change no one could see, on a machine where a draw costs most of a frame ([the measurement](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/3d-in-software/README.md)).
- Where: `views/forceGraphShown.ts` (`VISIBLE_SHIFT_PX`, `visiblyMoved`); `views/forceGraphView.ts` (`animateFocus`, `data-motion-undrawn`).
- Checked by: `views/forceGraphShown.test.ts`; `tests/e2e/force-graph-rest-draws.spec.ts` ("a settle draws a change of place only when a person can see it …").
- Status: holds since 2026-12-04. A file's name, placed each frame from where its sphere is, may stand up to a quarter of a pixel from the sphere drawn until the next draw.

**While the 3D map builds, its nodes take no hover and no click; a press made then is dropped, not kept.**
- Why: owner's decision of 2026-11-15 ([building measurements](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/building-map/README.md)): a click on a sphere that has moved under a still pointer acts on the wrong thing.
- Where: `views/forceGraphBuilding.ts`; `views/forceGraphView.ts:2072-2077`.
- Checked by: `tests/e2e/force-graph-building.spec.ts`.
- Status: holds, with one exception on trial since 2026-11-22. While Tuning's Scan Growth (off by default) fills the map, the rule is suspended: nodes take hover and press throughout, and the building sign is not shown, the scan's own sign standing in its place. Why: the owner, 2026-11-21: "I aspire to be able to let users do some exploring in 2D/3D local map _while the scan is happening_ ... I know I said we should ignore user inputs during 3D graph population when going from 2D to 3D, but I've never seen what it would look like to be in the 3D local map _as it is being built from scans_". The rule was made for a build of a few seconds; a scan lasts a minute or more, and a map that refused the pointer for its length would refuse the exploring asked for. What the rule guarded against is then possible again: a press acts on the sphere that stood under the pointer when the button went down (`views/forceGraphView.ts`, the press's own id), so a sphere that slid away before the press is missed, never mistaken; a rest ripens on whatever stands under the pointer when the dwell ends. Seen on this repository that day ([the trial's pictures](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/scan-growth/README.md)): a press pins the sphere pressed and a rest names it; framed whole, the picture moves under a still pointer slowly; zoomed in, a named sphere slid some 180 px between two frames four seconds apart, so what a person loses is their place, not their click. Whether the suspension stays is the owner's to decide with the trial. Where: `views/forceGraphView.ts` (`updateBuilding`, `arriving`). Checked by: `tests/e2e/scan-growth.spec.ts`.

**The camera's turn follows the hand inverted** (*orbit convention*): moving the pointer right turns the view left; moving it down raises the camera.
- Why: owner, 2026-09-28 and 2026-09-29: "moving mouse right = rotating left is more natural to end users".
- Status: holds in 3D (the renderer) and the World Map (`views/worldMap/controller.ts`). Checked by nothing named.

**The picture moves on intent, and at most once after it arrives on its own.**
- Zoom keeps each card’s box intact. A pin keeps the chosen row under the pointer. When framing the 2D map at reading size, align the destination to device pixels and leave animations and gestures free to move by fractions of a pixel. The continuing layout search may move a drawn picture once to a cheaper one.
- Open a shared 2D comparison on the pinned rows at a readable size. If they cannot all fit, favour the newest and let the reader reach the others from the pin tray. The tray marks which pins are outside the frame as the reader moves between them.
- When a later layout improvement rearranges pinned cards, keep the camera still if the group still fits. Otherwise bring the group back into view unless the person has taken control.
- Why: owner, 2026-11-05 ("I really would prefer that the cards don't _themselves_ resize when we zoom out") and 2026-11-16 ("I see the quick initial rearrangement and... no problem!").
- **Checked by** — `tests/e2e/held-picture.spec.ts`, `pure-gpu-zoom.spec.ts` and `shared-comparison.spec.ts`.
- Status: holds.

**A step from inside the map frames what it brought into view** (*visual momentum*: each new view carries the eye from the last, so the person never has to search for what they just asked for).
- Rule: after a press inside the 2D map adds to the picture (a cell pinning its file, a directory's skin or closed box opening, a neighbour pinned from a card), the camera holds what was pressed through the re-layout, then, once the picture has settled, frames the newcomer by Tuning's **Step** (*With Its Lines*, the default since 2026-11-24: framing the newcomer and the cards its lines reach down to the connections-look floor, falling back to *Whole* or *Least Pan* where the floor cannot hold it; *Least Pan* was the default until 2026-11-24). Beside Step, each edge past which what was opened continues is marked with an arrow and card count that pans there on press (always on; Cut Counted lever retired 2026-12-06). Its outline is emphasised in the active colour and fades over about a second. Under reduced motion the pan/ease is a cut and the mark only fades. A fresh subject is not a step: it opens whole where it fits at a readable size, or from its title. A held file is not one either: its picture moves about the name that was pressed ([2D Local Map](../architecture/explorer-2d-local-map.md)).
- Why: owner, 2026-11-18 ("I might wish the camera followed the newly-opened one though, as I quickly lose it"); owner, 2026-10-02 ("if the user's eye is looking at a thing, that thing should stay relatively situated inplace while the world moves around it"), held for what was pressed until the newcomer needs the view.
- Where: `views/localView/camera-intent.ts` (`revealPan`, `STEP_MARK_MS`); `views/localView/controller.ts` (`capturePinChange`, `captureDirectoryChange`, `settleIntoFrame`, `newcomerOf`, `markNewcomer`); `styles/local.css` (`.local-step-mark`).
- Checked by: `tests/e2e/camera-intent.spec.ts`; `views/localView/camera-intent.test.ts`.
- Status: holds since 2026-11-19.

### 2.3 Where the same act means different things

These are stated so a builder does not mistake them for accidents. Each is in [the findings](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md#the-owners-forks) with the choices it leaves the owner.

| Act | Meanings | Recorded as |
| --- | --- | --- |
| A click on a file | In 2D a file's or a symbol's name keeps its lines lit, and in a folder's grid the card body does too. In 3D a press pins the file, and a second lets it go. Both raise the small panel. | 2026-11-02 and 2026-12-24. |
| The word "pin" | The Local Map retains a file or symbol. In 2D only the pins, what they touch and their connections are drawn. An opened folder is not a pin: the tray counts it apart. The World Map keeps several pins. While a panel is open, the active pin and its direct neighbours take precedence. Empty canvas or the panel’s × restores the connections of all pins. Esc or Clear all releases them. | Entering a piece opens its folder with the files that carry its connections pinned. The [World Map](../architecture/world-map.md#shipped-view-and-interaction) keeps the selection for the return trip. |
| The wheel | Zooms, and leads from one map into the next: out of a plan into its room and on to the board, into the room of a building that fills the window, and there into the card of the ball under the pointer. Every picture on the way shows both, and one can stop at any. A double-click on a building or **Open** in its panel does the same at once. | [One floor, one camera](../architecture/world-map.md) and `views/passageStage.ts`. Checked by `tests/e2e/passage-room-3d.spec.ts`, `passage-3d.spec.ts` and, where no 3D is offered, `passage.spec.ts`. |
| Enter or Space on a focused card body | 2D: toggles hop focus (`activeHopId` in `views/localView/controller.ts`), matching pointer click on a card body 1:1. `.local-file-name` is a native button and does the same; from there the keyboard goes on into the small panel, and `Esc` brings it back. | Unified 2026-12-15. |

---

## 3. The states of every control

*State*: a condition a control is in that the person must be able to see and that assistive technology must be told. A design system names each state once, gives it one look, and maps it to one ARIA attribute.

### 3.1 The states and their one look

| State | Meaning | Look (rule) | ARIA | Where | Status |
| --- | --- | --- | --- | --- | --- |
| **Rest** | Available, untouched. | Quiet: muted icon or text, no border. | — | each component's CSS | holds |
| **Hover** | The pointer is over it. | A subtle fill (`--selected-subtle`) or the border and icon in `--state-selected`. | — | e.g. `styles/local.css:244`, `styles/history.css:12` | holds; two looks (fill or border) by component |
| **Focus-visible** (*the focus ring*: the outline the browser draws only when focus came from the keyboard) | Keyboard focus is here. | A 2 px solid outline in `--state-selected`, offset 2 px. | — | `styles/view-shared.css:431-437` and 50 more `:focus-visible` rules | broken at more than ten places: a 1 px ring (`styles/shell.css:426`, `:1030`); an underline with no ring (`styles/history.css:106`, `styles/shell.css:702–704` the reader's section jumps, `styles/sources.css:139–145` the Sources tree); a border with no ring (`styles/local.css:356` the ancestry chooser's rows, `styles/sources.css:309–312` the export choice); a border with a 0.2 halo (`styles/search.css:56–58`); a 1.5 px shadow (`styles/local.css:444`); the World Map's ring in the offers colour (`styles/world.css:455`) |
| **Pressed** (*toggle button*: a button that stays on until pressed again) | A toggle is on. | Border and icon in `--state-selected` with the subtle fill. A 3D sphere's name, which presses as its sphere does, says its file is pinned by its border and, since 2026-11-27, the pin's glyph after its words in the same colour (`.force-graph-pin`), since the border alone was not seen: the owner, "Clicking to pin makes no visible change". | `aria-pressed="true"` | `styles/local.css:311`, `styles/graph.css:81`, `styles/history.css:14`, `styles/world.css:446` | holds in look; see 5.4 for names |
| **Current** | The view, the selected step of a path, or the reference followed from a wire. | The current breadcrumb names the place. The step and reference button gain a border and fill. In 2D the same mark surrounds just the file or symbol name. Keyboard focus surrounds the whole control. | `aria-current` with `location`, `step` or `true` respectively | `panels/frame.ts`, `search/search-bar.ts`, `views/localView/controller.ts`, `views/worldMap/controller.ts` | holds |
| **Expanded** | A disclosure is open. | The panel shown. | `aria-expanded` on its opener | pin tray, Knowledge Center, Tuning `<details>`, the World Map's help (`views/worldMap/controller.ts:310-313`, `:2120-2125`) | holds; the World Map's help since 2026-11-19, checked by `world-map.spec.ts` ("the help button says whether the help is open …") |
| **Disabled** | Not available now; or, for the 3D control where the browser refuses WebGL, not offered here (see 10.2). | Faded, default cursor. | `disabled`; `aria-disabled="true"` for a control that is not offered and keeps its focus stop to say why | five rules | broken: five different opacities, 0.3, 0.35, 0.45, 0.55, 0.65 (`styles/shell.css:59`, `styles/history.css:16`, `styles/local.css:335`, `styles/local.css:326`, `styles/reading.css:84`); and since 2026-11-19 Tuning's Reset to defaults draws its glyph in `text.disabled` at full opacity (`styles/shell.css`, `.tuning-reset:disabled`), the palette's tone for a disabled control in place of a fade, which makes a sixth form until one is chosen for all |
| **Building** | The 3D map is placing and framing; nodes refuse input. | After 300 ms a line sweeps along the map's top edge and the cursor waits; still under reduced motion. | none (see 6.4) | `views/forceGraphView.ts:525-537`; `styles/graph.css:99-123` | holds visually; not told to assistive technology |
| **Busy** | The 3D motion has not come to rest. | Nothing on screen. | `aria-busy="true"` on `#graph-svg` | `views/forceGraphView.ts:692`, `:1448`, `:2504`, `:2518`, `:2523` | inconsistent: see 6.4 |
| **Loading** | The bundle is loading. | Three dots over the map and “Loading…” in the Knowledge Center button. | `role="status"`, named "Loading" | `shared/template.html` | two signs for one state |
| **Empty** | Nothing to show. | Search: "Nothing found". Tray: "No retained selections." Reader: "Click on any node to view details." | — | `search/search-field.ts:116`; `panels/pin-tray.ts:53`; `shared/template.html:574` | words of ours; see 11; the search's "Nothing found" is `text.muted` at 5.35 to 1 and said in the page's status region since 2026-11-19 (it was the disabled grey at 2.86) |
| **Error** | The product cannot go on. | A refusal: one sentence where the map would be. A fault: its stack in the detail panel. | `role="alert"` (refusal, and a fault's message) | `errors.ts` | holds since 2026-11-19: a fault opens the reader reachable (not `inert`, not `aria-hidden`), under the heading "The Explorer stopped", its message an alert above its stack; checked by `tests/e2e/shell-accessibility.spec.ts` ("a fatal fault is shown in a reader a keyboard can reach…"). Before, the stack stood under "Select a Node" in a panel left `inert` and `aria-hidden` |

**Rule: one state, one look, one attribute.** A builder adding a control uses these looks and these attributes and adds no new ones.
- Why: *consistency and standards* (Nielsen's fourth heuristic); WCAG 2.2 SC 4.1.2 Name, Role, Value requires the state to be told, and SC 2.4.7 Focus Visible requires focus to be seen.
- Checked by: nothing checks the looks as a set. `tests/e2e/labels-and-controls.spec.ts` checks pressed state and focus on the 3D toolbar.
- Status: proposed as a rule; broken at the places named in the table.

### 3.2 Which states each component has

"Yes" means the state exists and is shown; "gap" means the component can be in that state and does not show or say it; "—" means the state does not apply.

| Component | Hover | Focus ring | Pressed or current | Disabled | Busy or building | Empty | Error | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Places in the top bar | yes | yes | current | — | — | — | — | `shared/template.html`, `panels/frame.ts` |
| Back and Forward | yes | yes | — | yes | — | — | — | `styles/shell.css` |
| Display filters (checkboxes) | browser | browser | checked | — | — | — | — | `shared/template.html:41-58` |
| Map toolbar (2D, 3D, Structure, Flow, Show connections, Fit, Connected group, Whole, History) | yes | yes | yes | yes (0.55) | gap: the toolbar does not say the map is building | — | — | `styles/local.css`, `index.ts` |
| Zoom controls | yes | yes | — | — | — | — | — | `styles/view-shared.css:321-437` |
| Search fields | — | a border and soft ring | — | — | — | "Nothing found" via page status | absence sentence, by `aria-describedby` | `styles/search.css:56`, `search/search-bar.ts:205-209` |
| Path strip | yes | yes | current step | Previous and Next at the ends | — | — | path status | `search/search-bar.ts`, `styles/search.css` |
| Pin tray | yes | yes | expanded | yes (0.45) | — | "No retained selections." | — | `panels/pin-tray.ts`, `styles/local.css:328-335` |
| Card actions and symbol rows | yes | yes | pressed, current step | — | — | — | — | `styles/local.css`, `styles/search.css` |
| Directory handles and closed boxes | yes | yes (three different forms) | — | — | — | — | — | `styles/local.css:443-455` |
| Tuning controls | browser | browser | — | — | — | — | — | `shared/template.html:91-491`, `panels/tuning.ts` |
| Item menu | yes | 1 px ring | — | — | — | — | — | `styles/shell.css:412-427` |
| Reader | — | yes | — | Back/Forward (0.3) | — | placeholder | fault stack | `shared/template.html:564-579` |
| Keys (legends) | tooltip | — | — | — | — | rows hide | — | `shared/template.html:62-88`, `panels/spatial-legend.ts` |
| History scrubber | yes | yes | play, details, authors | yes (0.35) | — | — | notice line | `history/scrubber.ts`, `styles/history.css` |
| History step panel | yes | yes | — | — | — | "changed nothing the docs could see" | — | `history/step-panel.ts` |
| World Map tools | yes | yes (offers colour) | yes | — | — | — | — | `styles/world.css` |
| World Map pinned panel | yes | yes | current reference | — | — | — | — | `views/worldMap/controller.ts`, `styles/world.css` |

---

## 4. The keyboard

### 4.1 Tab order

**The tab order follows the reading order of the screen.** The [top bar](../architecture/explorer-shell.md#1-views-navigation-and-bootstrap) contains Places, search and actions. The path report and map follow. **Skip to the map** bypasses the top bar. See `shared/template.html` and `panels/frame.ts`.
- Why: WCAG 2.2 SC 2.4.3 Focus Order.
- Above 760 px, Tab and Shift+Tab reveal every folder behind the ellipsis in Places. The path scrolls sideways as needed to keep the focused folder in view. On smaller screens **Out** goes up one level. See the [keyboard walk](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/keyboard/README.md#after-the-keyboard-repairs) and `tests/e2e/shell-accessibility.spec.ts`.
- An outsider counted 18 stops before the first map content on the World Map ([first visit](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 17). Since 2026-11-19 the World Map’s toolbar takes one stop in place of nine (see 5.3).

**Rule: a group of like items is one stop, and the arrow keys move inside it** (*roving tabindex*: only the current item of a group has `tabindex="0"`, the others `-1`, and the arrows move that zero).
- Where: the menu (`panels/item-menu.ts:34-45`); search results by `aria-activedescendant` (`search/search-field.ts:173-200`); the scrubber's slider (`history/scrubber.ts:272-283`); the World Map's toolbar (`views/worldMap/controller.ts:275`). Since 2026-12-01, a directory's hidden-file cell cluster is one stop (`.local-directory-cells-trigger`, ≥24 px) that opens an anchored fan-out picker dialog (`.local-cells-picker`, arrow-navigable, Escape restores focus to the trigger).
- Why: WAI-ARIA Authoring Practices, "Developing a Keyboard Interface"; it keeps the tab order short.
- Status: holds where used. Cards and their actions are each a stop (Tab walks every card and each action), which a large map makes long; tested by `tests/e2e/local-map-keyboard.spec.ts`.

### 4.2 Shortcuts

| Key | Where | Does | Source |
| --- | --- | --- | --- |
| Ctrl+K, ⌘+K, or `/` | everywhere (outside inputs for `/`) | Focuses the search bar (freed `Ctrl+P` / `⌘+P` back to browser-native Print / Save as PDF on 2026-12-16) | `search/search-bar.ts` |
| Ctrl+P, or ⌘+P | 2D Local Map or World Map | Opens the browser's native Print / Save as PDF dialog using the same formatted `@page local-map` sheets | `panels/print-map.ts` |
| Enter, Space | a focused control | Activates it; on a World Map piece, pins it and moves focus into its panel | `views/worldMap/controller.ts:1842-1850` |
| Arrows, Home, End | menu, search results, scrubber, cells | Move within the group | 4.1 |
| Page Up, Page Down | the scrubber's slider | The next and previous marked commit, as the coarse buttons beside play do, so that hand and keyboard agree (since 2026-11-19); the arrows, as the fine buttons, a commit; both pass the range's ends, which slide to hold the step | `history/scrubber.ts` |
| Plus, Minus (and `=`, `_`) | the scrubber's slider | Narrow and widen the track's range about the step shown, as the wheel and a pinch do about the pointer (since 2026-11-19), so that what the pointer can do the keyboard can | `history/scrubber.ts`, `history/zoom.ts` |
| Ctrl+C or ⌘+C | map target, book, pin, path step, crumb, reader title or link | Copy the path, reference, name or address (2.2). A selection or field keeps the browser’s own copy. | `copy/keyboard.ts` |
| ContextMenu, Shift+F10 | a map item | Opens its commands | `views/localView/controller.ts:1670-1679`, `views/forceGraphView.ts:2139-2147` |
| Escape | everywhere | See 4.3 | |
| Q, E, T, F, U, G, D, R, ? | World Map, while focus is inside the board and not in a field; never with Ctrl, ⌘ or Alt held | Turn left, right, top-down, fit, built on, snap, dark, reset the layout (and, pressed again before a piece is moved, put it back), help | `views/worldMap/controller.ts:1771-1799` |
| Arrows, W/A/S/D, `+`/`-`, `F`, `[`/`]`, `Alt+ArrowLeft/Right` | 2D Local Map (`#view-map`) and 3D Local Map (`#graph-svg`), while focus is on the map canvas and not in a field; never with Ctrl or ⌘ held | 2D: pan, zoom, fit, and step active path hops (`[`/`]`, `Alt+ArrowLeft/Right`). 3D: orbit (`Arrow`/`WASD`), pan (`Shift+Arrow`/`Shift+WASD`), zoom, fit/re-track subject, and step active path hops (2026-12-11) | `views/localView/controller.ts`, `views/forceGraphView.ts` |

**Rule: a shortcut of one printable character works only while focus is on the surface it acts on, or can be turned off; and a letter with Ctrl, ⌘ or Alt held is the browser's, not ours.**
- Why: WCAG 2.2 SC 2.1.4 Character Key Shortcuts (level A): speech-input users trigger single letters by speaking words. The browser's own shortcuts are Ctrl or ⌘ with a letter.
- Where: the World Map's letters listen on the board's own element, not the window, and pass over Ctrl, ⌘ and Alt and any field (`views/worldMap/controller.ts:1771-1799`, `isField` at `:2303`). The board takes focus from a press on it (`tabIndex = -1`, `:272`), so a person who clicked it finds them working; a press on a tool or a link keeps the focus it gives. Escape alone stays page-wide while the map is the view (`:1750-1765`).
- Checked by: `tests/e2e/world-map.spec.ts` ("the board's letters act only while the keyboard is on the board, never with Ctrl, Meta or Alt …").
- Status: holds since 2026-11-19. Before, the World Map's letters acted whenever it was the active view, from any focus outside an `input` or `textarea`, with Ctrl, ⌘ or Alt held as well: Ctrl+R reloaded the page and also reset and saved the layout, and R discarded every moved position without undo.

**Rule: a shortcut is announced** with `aria-keyshortcuts` and named in its control's tooltip.
- Status: holds for the World Map's tools (`views/worldMap/controller.ts:283-284`), whose help panel also lists every key (`:2018`); and for the search: its hint (a `<kbd>` hidden from screen readers) shows the platform's key (`⌘K` on Apple systems, `Ctrl+K` elsewhere) and its field carries `aria-keyshortcuts` (`Control+K Meta+K /`) to match (`search/search-bar.ts`), leaving `Ctrl+P` / `⌘+P` free for native Print / Export to PDF; checked by `tests/e2e/shell-accessibility.spec.ts`.

### 4.3 Escape, in order

*Dismissal order*: when several surfaces are open, Escape closes the topmost one only.

**Rule: one Escape closes one surface, the one on top: a rested pointer's words (the 2D wire's, since 2026-11-22: they stand where the pointer is, over everything), then the search's results, then a menu, then a popover (the ancestry chooser), then a modal dialog or the reader, then the pin tray.** A surface that used an Escape marks it used (`preventDefault`) and those beneath leave it alone.
- Why: WAI-ARIA Authoring Practices for menus, comboboxes and dialogs; the platform's own behaviour for popovers and `<dialog>`.
- Where: `search/search-field.ts:174`, `panels/item-menu.ts:37`, `index.ts:1421-1428`, `panels/pin-tray.ts:83-89`, `history/step-panel.ts:241`; on the World Map close the More menu, walkthrough, help, tooltip, held pins (with or without the panel open, restoring the pre-pin view), bundle selection, and peek in that order (`views/worldMap/controller.ts`).
- Checked by: `tests/e2e/inspection.spec.ts`, `search-bar.spec.ts`, `local-map-pins.spec.ts`, `world-map.spec.ts`.
- Status: holds.

### 4.4 Where focus goes

**Rule: focus moves into what opens and returns to what opened it when it closes; never to a text field, never lost to the page.**
- Why: WAI-ARIA Authoring Practices, Dialog (Modal) and Menu Button patterns; WCAG 2.2 SC 2.4.3 Focus Order.

| Opens | Focus goes to | On close, focus returns to | Source | Checked by |
| --- | --- | --- | --- | --- |
| Item menu | its first command | the opener | `panels/item-menu.ts:46-91` | `force-graph-focus.spec.ts` ("keyboard More ... until Escape restores focus") |
| Reader, modal (narrow, or the reading dialog) | its Close | the opener, or the opener rebuilt by a render, else the map | `index.ts:1645-1662`; the Explorer design, "evidence reader" | `inspection.spec.ts` |
| Reader, beside the map (wide) | not traced in the code | the opener | `index.ts:1567` | `inspection.spec.ts:141-145` |
| Pin tray | stays on the toggle | the toggle, if focus was inside | `panels/pin-tray.ts:64-68` | `local-map-pins.spec.ts` |
| 2D wire answer pinned by keyboard | stays on the wire, then Tab reaches the first action | the wire on Escape | `views/localView/wire-answers.ts` | `wire-answers.spec.ts` |
| World Map piece or wire pinned by keyboard | its panel | the piece on Escape, or the source piece for a wire | `views/worldMap/controller.ts` | `world-map.spec.ts` |
| History step dialog | the native `<dialog>`'s rule | its opener | `history/step-panel.ts:164-241` | `history-panel.spec.ts` |
| World Map help | stays on "?" | — | `views/worldMap/controller.ts:2027-2031` | nothing |
| A 2D Pin or a description opened | stays on the control used | — | the Explorer design, "Native portrait reading" | `card-reading.spec.ts` |
| Centre on a 2D file by keyboard | the file name when Centre disappears | — | `views/localView/controller.ts` | [keyboard walk](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/keyboard/README.md#after-the-keyboard-repairs) |

**Rule: a modal surface traps the Tab key inside it and makes the rest of the page `inert`; a non-modal one does neither.** The reader is modal below 760 px wide or 480 px tall and as the reading dialog at every size; beside the map otherwise (`index.ts:267`, `:1645-1662`, `:1429-1441`).
- Why: WCAG 2.2 SC 2.1.2 No Keyboard Trap allows a trap that Escape and Close leave; ARIA's `aria-modal`.
- Status: holds.

**Rule: a view put away is kept and not drawn, and is made inert only once it is not drawn; a view still drawn is never made inert to put it away** (2026-11-22). A view leaves the screen in two steps, the same for every view and one way of doing it (`settleViews` in `dom.ts`, `content-visibility` in `shell.css`): while it is still drawn, fading out or held as the still picture under a change of perspective, it is hidden from assistive technology (`aria-hidden`), takes no pointer (the stylesheet, and the hold's cover) and is given no focus; when its fade is over and no hold keeps it, the stylesheet takes it out of drawing and only then is it made `inert`. The way back mirrors it: a view is made not inert while it is still not drawn, and only then shown (the sidebar's way back to a map of 14,534 elements came to its next frame in 137 to 159 ms so, and in 358 ms shown first).
- Why: making a drawn view inert has the browser work out the style of every element in it again, about 180 ms of each press of 3D on a map of 14,810 elements and as much of a sidebar switch, paid at the next read of a box; a view not drawn costs 3 ms. Measured 2026-11-22, in the session's `Screenshots/arrival-default` record.
- **Keep keyboard focus with the visible view.** If a view closes while it has focus, move focus to the current breadcrumb or Knowledge Center. If switching perspective disables the initiating control, return focus to it after the change unless the reader moved focus in the meantime. See `dom.ts` (`setActiveView`) and `index.ts` (`changePerspective`).
- Status: holds, by `force-graph-focus.spec.ts` (a view leaving is not inert while drawn; a Tab during a hold). Not held: focus offered to a held view from outside the page, which has nowhere to be given back to, and a top bar whose controls cannot take focus.

**Rule: the keyboard can reach and operate everything a pointer can** (WCAG 2.2 SC 2.1.1 Keyboard, level A).
- Status: **partly broken**. The Local Map shortcuts in 4.2 work with the canvas focused. From a World Map piece, Enter opens its panel. Tab to a connection and press Enter to see its references. Each can be followed by keyboard. The drawn doors and crossings still lack direct stops. A 3D sphere is reachable only once its name is drawn, or through search.

---

## 5. Assistive technology

### 5.1 Landmarks

*Landmark*: a region a screen reader lists so that its user can jump to it (main, navigation, search, complementary, region).

**Rule: the page has one `main`, one `navigation` for the views, the `search`, and a `complementary` reader.**
- Why: WCAG 2.2 SC 1.3.1 Info and Relationships and SC 2.4.1 Bypass Blocks (landmarks are one accepted way to bypass).
- Status: `shared/template.html` provides `main`, the **Places** navigation, search and reader. The reader becomes a dialog when modal. The first keyboard stop, **Skip to the map**, moves focus to the views without changing the address. Knowledge Center opens over the map. **Key** and **Tuning** are non-modal dialogs. See `tests/e2e/shell-accessibility.spec.ts` for the landmarks and skip link.

### 5.2 Names and descriptions

*Accessible name*: what a screen reader says a control is. *Accessible description*: the extra sentence it reads after.

**Rule: every control has a name; an icon-only control's name is its tooltip, set once by `iconButton`** (`panels/icon-button.ts`).
- Why: WCAG 2.2 SC 4.1.2; the owner, 2026-10-01: "There is no reason for "Release", "Pin All", and "Read" to be buttons with text instead of interactible elements whose aria attributes yield a proper accessible textual equivalent for those who are visually imparied or those who wish to hover for a tooltip." ([Turn 44 of the September 30 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-44)).
- Status: holds across the `aria-label`s written; the zoom buttons have carried a tooltip as well as a name since 2026-11-19 (`shared/template.html`; checked by `tests/e2e/shell-accessibility.spec.ts`). A glyph drawn by CSS `content` joins the name unless it is given empty alternative text (`content: "▶" / ""`): Tuning's heading was named "▶ Tuning" until 2026-11-19 (`styles/shell.css`, `.sidebar-details > summary::before`; checked by `tests/e2e/tuning-reset.spec.ts`).

**Rule: the name contains the words drawn on the control** (*label in name*).
- Why: WCAG 2.2 SC 2.5.3 Label in Name (level A): a speech user says what they see.
- Status: holds for cards ("Open scripts", "+21 connections outside this view", the 4-case symbol disclosure pills in `views/localView/unconnected-symbols.ts`, checked by `unconnected-symbols.test.ts` since 2026-11-25, and off-screen exit portals in `views/localView/exit-portals.ts`, checked by `exit-portals.test.ts` since 2026-11-25) and, since 2026-11-19, for the pin tray's "Clear all", named "Clear all pins" (`panels/pin-tray.ts`; it was "Clear exploration pins"). Checked by `tests/e2e/shell-accessibility.spec.ts` ("a small control keeps 24 by 24 px to press, and a name holds the words a person sees").

**Rule: a description is given by `aria-describedby` pointing at text in the page.**
- Why: `aria-description` is in the ARIA 1.3 draft, not in the ARIA 1.2 recommendation, and screen readers support it unevenly.
- Status: not followed at 7 places that use `aria-description`. This is a choice for robustness across screen readers, not a WCAG failure: the description is still given where the attribute is supported. The places: the legend rows, `shared/template.html:67-85`; `panels/spatial-legend.ts:108`; `views/localView/branch-renderer.ts:662`; `views/localView/card-factory.ts:317`. Tuning does it the standard way (`panels/tuning.ts:453-472`).

### 5.3 Roles in use

Counted in the client source and the template on 2026-11-18: 236 `aria-` attributes of 22 kinds, 31 explicit roles of 21 kinds.

| Pattern (WAI-ARIA Authoring Practices) | Where | Conforms |
| --- | --- | --- |
| Combobox with listbox | the two search fields, `search/search-field.ts` | yes. The empty result is announced separately (5.5). |
| Menu button and menu | More, `panels/item-menu.ts` | yes |
| Toolbar | World Map tools (`views/worldMap/controller.ts:275`) | yes for the World Map since 2026-11-19: one Tab stop, the arrows (wrapping), Home and End inside it, the tool last used the stop (`views/worldMap/controller.ts:302`, `:1824-1842`); checked by `world-map.spec.ts` ("the toolbar is one Tab stop …") |
| Slider | the scrubber's track, `history/scrubber.ts:131` | yes, with `aria-valuetext` |
| Dialog (modal / anchored popover) | reader, step panel (`<dialog>`), scrubber's finder, ancestry chooser, hidden-file cell fan-out picker (`views/localView/card-factory.ts`) | yes |
| Disclosure | Tuning (`<details>`), pin tray, World Map help | yes |
| Toggle button | toolbars, Pin, Play | see 5.4 |
| Tooltip | 3D wire and World Map controls, including the book | Custom tooltips in `views/forceGraphRenderer.ts` and `views/worldMap/controller.ts`. Many other controls use native `title`. |

### 5.4 Toggles: state or name, not both

**Rule: a toggle either keeps its name and says `aria-pressed`, or changes its name and says nothing; never both.**
- Why: WAI-ARIA Authoring Practices, Button pattern: "the label on a toggle does not change when its state changes". With both, a screen reader says "Unpin `index.ts`, toggle button, pressed", which reads as a contradiction.
- Status: **broken** at the 2D file and symbol Pin (`views/localView/card-factory.ts:191-192`, `:886-888`) and the 3D actions (`views/forceGraphView.ts:1170-1171`, `:1179-1180`). Play and Authors hold it since 2026-11-19 (`history/scrubber.ts`): Play shows Play or Pause, so its name changes and it says no `aria-pressed`; Authors shows one drawing, so its name stays "Authors" and its `aria-pressed` speaks (checked by `history-scrubber.spec.ts` and `history-panel.spec.ts`). The pin tray's toggle changes its name and says `aria-expanded` (`panels/pin-tray.ts:66-67`). The former sidebar toggle followed Play’s rule in the 2026-11-19 audit. Its name changed between "Collapse navigation" and "Open navigation" with no `aria-expanded` (`syncSidebarToggle` in `index.ts` at that time). The Authoring Practices' rule is for toggle buttons, not disclosures, so the pin tray's is not the same fault; whether a disclosure's name should also stay fixed is left open.

### 5.5 Live regions and busy

*Live region*: a part of the page whose changes a screen reader speaks without the person moving to it.

| Message | How it is told | Status |
| --- | --- | --- |
| Loading | `role="status"`, named "Loading" | holds |
| A refusal, such as a folder bundle opened from disk | `role="alert"` | holds |
| A path's result | `role="status"`, `aria-atomic` on `#pathfind-status` | holds |
| The selected step | The counter is `aria-live="polite"`. The current button names its position, file path and any displayed row. | holds in markup, untested with a screen reader |
| Copy path, name, reference or address | `#page-status` reports “Copied” or “Not copied” with the text (`copy/clipboard.ts`). | `tests/e2e/copy.spec.ts` checks the feedback |
| Copied as a declaration | `aria-live="polite"` (`panels/sources-view.ts:198`) | holds |
| Tuning reset to defaults, and put back | "Tuning reset to defaults" and "Tuning put back as you had it", each said once in `#page-status` (`panels/tuning-reset.ts`); checked by `tests/e2e/tuning-reset.spec.ts` | holds since 2026-11-19 |
| No search results | "Nothing found", said once in the page's one polite status region, `#page-status` (`announce.ts`, `search/search-field.ts`); checked by `tests/e2e/shell-accessibility.spec.ts` | holds since 2026-11-19 |
| Others folded or unpinned | What went, counted, said once in `#page-status` ("Unpinned 4 others, folded 2 directories away"; `views/held-list.ts` `othersReleasedWords`); checked by `tests/e2e/others.spec.ts` | holds since 2026-11-19 |
| A pinned file absent at a historical moment | `aria-describedby` on the field; spoken only on focus | partial |
| The 3D map is building and refuses clicks | `aria-busy` covers layout and settling. No status message announces when input becomes available. | gap (SC 4.1.3) |
| A story's next step | `aria-live="polite"` on the card's words (`panels/story.ts`) | holds |

**`aria-busy` and `data-building` say two different things.** `data-building` ("begun", then "shown" after 300 ms) means *the map refuses input*: a body is being packed, the reveal is bringing spheres in, the perspective is changing, or the 650 ms framing flight runs. `aria-busy="true"` on `#graph-svg` means *the motion has not come to rest*, which outlasts building by seconds (1,309 frames against 2 on the estate's seed click, [measured 2026-11-15](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/building-map/README.md)). `aria-busy` on a container that is not a live region tells a screen reader to hold its updates and announces nothing; nothing tells a non-sighted person that the map is refusing clicks. Five places write `aria-busy`, and one of them leaves out the packing that two others count (`views/forceGraphView.ts:2504` against `:692`). Tests read `aria-busy` as "settled" and `data-building` as "built" (`tests/e2e/force-graph-building.spec.ts`). Proposal in the findings.

---

## 6. Feedback and orientation

### 6.1 The product says it is working

**Rule: work longer than a moment shows a sign; no sign flashes for work shorter than that.**
- Where: the loading dots, gone before the first view draws (`shared/template.html:533-536`); the 3D building sign, shown only after 300 ms, a lull under 200 ms not ending it (`views/forceGraphBuilding.ts`); since 2026-12-11, the 2D folder handle hairline chevron spinner (`aria-busy="true"` on `.local-directory-handle.is-busy`, delayed 100 ms so fast folders never flicker) and the bottom-dock **Flow** button's quiet pulsing refinement cue (`data-refining="true"`, still under `prefers-reduced-motion`, click-to-stop) while off-thread Flow optimization runs (`views/localView/controller.ts`, `views/localView/branch-renderer.ts`, `styles/local.css`).
- Why: *visibility of system status*; the 2026-11-15 measurement that a quick update should not flash the sign, and the owner's 2026-12-11 ask for clear feedback on heavy folder opens while remaining interactive. A common guideline (Nielsen, *Response Times*) gives 0.1 s as instant, 1 s as the limit of uninterrupted flow and 10 s as the limit of attention.
- Status: holds in 2D and 3D. In 2D, off-thread refinements defer adoption while a pointer is actively moving or dragging over `#map-container` (`350 ms` anti-yank guard, never starving when still) and hold the subject anchored during layout glides. A scan is work of a minute, past the limit of attention, so its sign is the one that counts: under the Scan Growth trial (2026-11-22) the 3D map's top edge says the scan's phase and its counts in the owner's words (11.1) for as long as the picture is partial, and the status region is told each phase once, not each count.

**Rule: a count still growing leans, and its line says why once.** While the scanning page's leave-out screen walks the folder, it is drawn and used as it goes. Its counts are of the folders walked so far: every count on the screen is set in italic, and the totals line keeps "Listing Files... (n)" at its head. At the walk's end the italic and the words go, and the counts stand upright as final. A suggestion taken, a line typed or an undo while the walk goes applies to the rest of the walk, which never enters what the list now leaves out.
- Where: `scanner-ui.ts` (`renderLeaveOut`, `layout.dataset.walk`), `styles/scanner.css` (`[data-walk="going"]`); the walk's parts are `onPartial` in `packages/engine/src/tooling/leaveOutModel.ts`.
- Why: *visibility of system status*, and "almost no text of our own on screen": one sentence for the line, not one on every number. Root, 2026-12-03: the owner's folders take minutes to list, most of them in folders the first suggestion leaves out, and the screen stood empty under "Listing Files..." for 110.6 s at their scale on the weak profile.
- Checked by: `packages/engine/src/tooling/leaveOutModel.test.ts` (the walk edited while it goes ends as the whole walk with the final list); `tests/e2e/scanner-leave-out-early.spec.ts`.
- Status: added 2026-12-03. The road builder has looked at it on DNN Platform slowed four times; root and the owner have not yet judged it (stills `m7-dnn-x4-*` in `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/stills/`). Since 2026-12-04 rows no longer re-sort as their counts grow (the next rule). A part waits at least four times its own cost, so parts take at most a fifth of the walk. The italic form is the road builder's choice; Scan pressed while the walk goes stands pressed (`aria-pressed`) and the line says "Listing Files... (n)" until the scan starts.

**Rule: nothing a person can press moves under their hand while a list grows.** While the leave-out screen's walk goes, each list keeps the order its rows were first drawn in, a new row comes after the rows already drawn, and only counts change; a row's button stays the same button from one part to the next, so a press held down or a keyboard's focus survives a part. Will Be Read shows a folder's row as soon as its parent is listed, by name as a file explorer orders them, faded and with no count until the walk reaches it, so no row comes in among the rows drawn. A list takes its order by size, largest first, only once the walk has ended and the hand is away from its column (the pointer not over it, no keyboard focus in it); its rows then glide to their places (240 ms; none under reduced motion). Late-appearing status banners (`#scanner-size-banner` and `#scanner-found`) sit below `.scanner-columns` above the trust footer (pinned below the scrollable columns even at `<= 900 px`), causing `0 px` vertical top-row shift across all three columns; any remaining in-column height change above the pointer is absorbed by scrolling that column. When keyboard `Enter`/`Space` activates a row action (`Leave out`, `Remove rule`, `Remove block`, `Keep`) and removes that row, focus moves cleanly to the neighbor row's matching action button (next sibling, then previous, then column fallback) rather than dropping to `document.body`.
- Where: `scanner-ui.ts` (`drawInto`, `inPlace`, `holdFor`, `drawGliding`, `keepUnderHand`), `styles/scanner.css` (`.scanner-will-read .scanner-counts` keeps the counts' room).
- Why: a control that moves between aiming and pressing acts on what the person did not choose; Shneiderman's *support internal locus of control*: the screen changes because the person acted, not under them. Root, 2026-12-04: "The folder rows re-sort as their counts grow, so a row can move under your pointer, and each row has a control that leaves its folder out."
- Checked by: `tests/e2e/scanner-rows-hold.spec.ts` (a press aimed at a named row while counts grow lands on it, by mouse and by keyboard; no button moves between parts with the hand away; the order by size waits for the hand to leave).
- Status: added 2026-12-04 by the listing builder; not yet judged by root or the owner. A row that the person's own press leaves out goes, and the rows below it move up into its place.

**Rule: the main thread never blocks long enough for the browser to offer to kill the page.** Heavy work runs in slices across frames, or off the page's thread where one piece of it cannot be sliced.
- Why: the owner's decision of 2026-10-28 ([direction, Forces, motion and rest](../../AI-Agent-Workspace/Memory/direction.md#forces-motion-and-rest)).
- Where: the scanning page's scan runs in a worker made from the page's own script (`scan-worker.ts`, since 2026-12-04): one file is read in one piece, and a bundled script of a few megabytes held the page for 5.5 s on a slowed machine in "Connecting Files...", between the turns the engine gives between files.
- Checked by: `tests/e2e/scanner-answers.spec.ts` bounds the scanning page's longest task while a large bundled script is scanned, slowed four times; the 3D specs bound time.
- Status: holds for scans and (since 2026-12-11) for 2D Local Map folder opens and Flow layout optimization: `shapeOfDirectories()`, multi-start restarts, and continuing search run off the main thread in one unified inline Blob Worker (`layout-worker-entry.ts` / `layout-worker-client.ts`, `worker-src blob:` covered by the main executable `<script>`'s SHA-256 CSP hash across Hosted, Portable Workbench, and Read-Only HTML), while lazy hidden `.symbol-row` omission, card DOM reuse, and 0-wire Structure fast paths keep initial renders responsive. Since 2026-12-04 the stored form read back, its graph and the Explorer's projection of it ("Opening Map...", and a saved scan opened) run on the page's thread in slices of 50 ms with a turn between them (`stored-scan.ts`, `explorerGraphInTurns` in `shared/graph.ts`).

### 6.2 Transitions explain spatial change

*Transition*: animation between two states that shows where each thing went, so the eye need not search again.

**Keep the subject recognisable as the view changes.** Move what persists from its old place to its new one, fade what leaves and bring new detail into view around a landmark.
- When switching Local Map perspectives, turn the whole wired map together. Keep the selected file’s name upright as the card folds, carry the emphasis on a path through the moving file pairs and let the room appear behind them. A file that offers an external opening keeps the light of the active sky. Following a wire to a file does not by itself light that file.
- Why: *object constancy*; the owner, 2026-09-30: "As modern models iterate with screenshots, they cannot feel the sudden hop from connection to connection which could otherwise be mediated with a great transition." ([Turn 16 of the September 30 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-30/2026-09-30.2.record.md#turn-16)); AGENTS.md, "Orientation" and "Judge motion and whole journeys".
- Where: `views/perspectiveTransition.ts` (2D to 3D and back), `views/localView/branch-renderer.ts` and `pan-zoom.ts` (2D moves), `views/forceGraphReveal.ts` (3D reveal).
- Checked by: `tests/e2e/local-map-motion.spec.ts`, `perspective-zoom.spec.ts`.
- **Limit** — The Local Map animates the change of perspective. The World Map still cross-fades into the Local Map, with [no continuous spatial transition](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md). A shared selection helps identify where the person landed.

**On the World Map, move the camera on a choice, never on a peek.** A pinned panel docks at the lower left. Pan to bring the chosen piece or the ends of a wire clear of it. Pull back if needed to keep the other pieces in view. A press eases into place over 200 ms. A shared pin opens directly there. A deliberate pan, turn or zoom takes over.
- As the board turns, keep names on the same side of their pieces while they fit. Let secondary text give way. A door can keep its port and its full name in the panel even when that name would obscure something on the drawing. Pieces can still hide a wire at some angles (2.2).
- **Checked by** — `tests/e2e/world-map.spec.ts` and `tests/e2e/world-map-design.spec.ts` exercise `views/worldMap/controller.ts` at several angles and widths.

**Entering a piece opens its folder, with the question still asked.** The files that carry its wires are pinned, as if one had come in by all its doors at once (the default since 2026-12-26). When `From: .` refers to the scan root, land at the normal overview with **Whole** off. A more specific folder opens in place. Entry routing (`resolveWorldThingEntry` in `views/worldMap/way-down.ts`) is decoupled from whether World Map **Show connections** is on or off: the files that carry its wires come held in 2D, and whoever last looked at a system in 3D enters in 3D, on the folder alone. Following a door to its file and any known row lands in 2D. A reference button follows the specific connection (10.4).
- **Checked by** — `tests/e2e/explorer-navigation.spec.ts`, `force-graph-chamber-doors.spec.ts` and `way-down.spec.ts`.

**Connected group opens the neighbourhood out in 3D Flow.** Start at the subject, pins, open folders and discoveries. Follow references and citations in both directions under the current filters. Unfold the reachable files, leaving unrelated groups out. A folder can bring in several groups or isolated files. Press again to restore the same selection and previously opened bubbles.
- The button reports `aria-pressed`. It is disabled without a selection, in Whole or on a From → To path, and absent in other layouts. Opening the scan root alone gives it no starting file.
- Keep a single centred subject in the centre as the camera frames the group from the current direction. During an orbit another file can pass behind its name. When motion ends, let the name move around the sphere to a clear spot where possible.
- **Checked by** — `tests/e2e/connected-group-3d.spec.ts` follows the programs around `rosetta-manifest.json` through expansion, sharing and return. See [3D Local Map](../architecture/explorer-3d-local-map.md) for layout and label placement.

**Follow the selected reference through the change of view.** When someone follows one reference, keep both ends and its distinguishing detail through 2D, 3D, sharing and return to the board. For example, an import and a parameter may share one line between two files in 3D. The report must still say which one was chosen. Bring that reference back into view on the board and mark it as current.
- **Evidence** — The fields keep the question. The strip names only rows supported by the references. A named path needs the same row where one reference ends and the next begins. If only the files connect in answer to a named question, show **File path only** and say where the evidence stops. A historical file connection cannot establish a row. A repeated file gets a step for each visit, even when those visits share one card.
- **Navigation** — Previous, Next and the canvas shortcuts frame the selected step. A 2D edge button also selects the step when the route visits that file once. Keep the counter, strip and marked file or symbol in sync. The reader follows if already open. A step’s own button opens its evidence.
- **Bearings in 2D** — Stay at reading size and keep the preceding card in view wherever it fits, including after Mirror. In a narrow window keep a way to the other end clear of the row being read. In the [Payments journey](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/arrival/steps.md), two consecutive files share the name `App.config`. The current step needs to be visible even when no camera motion is needed.
- **Why** — *Object constancy* and *traceability*. In [the staging example](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-a-connection/staging-settled.jpg), the strip used to name the wrong row even though the drawing reached the real address.
- **Where** — `index.ts`, `reference.ts`, `pathfind.ts`, `search/search-bar.ts`, `views/localView/layout-measure.ts` and [the shared link](#104-what-a-shared-link-carries).
- **Checked by** — `tests/e2e/follow-reference-3d.spec.ts`, `tests/e2e/camera-tracking-and-stepping.spec.ts` and [the two directions of a return to the same file](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/routes/README.md#returning-to-the-same-file).
- **Status** — Holds on the tested journeys. When the same card stands for several steps, use the strip to choose the visit.

### 6.3 Reduced motion

**Rule: under `prefers-reduced-motion: reduce`, every animation that moves the picture ends at once at its destination, and every decorative animation stops; a still sign replaces a moving one.**
- Why: WCAG 2.2 SC 2.3.3 Animation from Interactions (level AAA, adopted here because the product's motion is large and frequent: a whole map flies); vestibular disorders.
- Where (holds): `views/perspectiveTransition.ts:90`, `:188`; `views/localView/controller.ts:1497`; `views/localView/branch-renderer.ts:435`; `views/localView/pan-zoom.ts:247`; `views/forceGraphView.ts` (6 places); CSS in `styles/shell.css:215`, `:451`, `styles/graph.css:121`, `styles/local.css:325`, `styles/reading.css:637`, `styles/world.css:153`.
- The one fade in its place: the 2D picture mirrored (`views/localView/mirror-motion.ts`) changes behind a fade out and in, with no travel, checked by `tests/e2e/local-map-mirror.spec.ts` ("reduced motion takes the cut whatever the lever says").
- Checked by: 11 cases across `tests/e2e/backward-cue.spec.ts`, `force-graph-focus.spec.ts`, `force-graph-building.spec.ts`, `local-map-motion.spec.ts` and four more.
- **Scope** — On the World Map camera moves finish at once and moving dashes stop. In 2D, wire pulses disappear and an exit portal goes straight to its partner. In 3D, Connected group skips the camera glide. The simulation can still move files as the layout settles. See `tests/e2e/world-map.spec.ts` and `connected-group-3d.spec.ts`.

---

## 7. WCAG 2.2, level AA, criterion by criterion

*WCAG 2.2*: the W3C's Web Content Accessibility Guidelines, version 2.2 (2023), the standard most laws and procurement rules point to. Level AA is the usual target; it includes every level A criterion.

How each was judged: **code** means read from the source here, which can show a fault but rarely prove a pass; **tested** names the spec that holds it; **not tested** means a browser and, where said, a screen reader or a person is needed. "Fails" is written only where the code alone shows it.

| Criterion | Level | Verdict | Where, and how judged |
| --- | --- | --- | --- |
| 1.1.1 Non-text Content | A | Partly | Icons are `aria-hidden` inside named buttons (code). The 2D wires are `role="img"` (`views/localView/connections.ts:614`); the 3D canvas has no text alternative beyond its drawn names. Not tested with a screen reader. |
| 1.2.1–1.2.5 Media | A/AA | Not applicable | No audio or video. |
| 1.3.1 Info and Relationships | A | Meets (code, tested) | Lists, headings, combobox and dialog roles hold (code); `main` and the views' `nav` stand since 2026-11-19 (5.1; `tests/e2e/shell-accessibility.spec.ts`). |
| 1.3.2 Meaningful Sequence | A | Meets (code) | DOM order is reading order. |
| 1.3.3 Sensory Characteristics | A | Partly | The keys name the roles and match the shapes on the World Map and 2D Local Map (2.2). The 2D legend mirrors with the map. Other instructions still need review. |
| 1.3.4 Orientation | AA | Meets (code) | Nothing locks orientation; `tests/e2e/inspection.spec.ts:295` opens the reader at 390×844 and 844×390. |
| 1.3.5 Identify Input Purpose | AA | Not applicable | No field asks for personal data. |
| 1.4.1 Use of Color | A | Partly | A square offers and a circle uses even when motion stops. The panel and path strip name the ends. Other cues, including marks on 3D files, need separate checks. |
| 1.4.2 Audio Control | A | Meets (code) | Nothing sounds before Sound is pressed, and the same button stops it; the desk has its loudness ("makes no sound before it is asked to" in `tests/e2e/one-scene-3d.spec.ts`). |
| 1.4.3 Contrast (Minimum) | AA | Partly tested | `palette.test.ts` checks specified text and background pairs against 4.5:1 across seven palettes. `tests/e2e/contrast.ts` samples rendered text. Legacy muted text on hover and control fills has measured 4.34:1 and 4.11:1. |
| 1.4.4 Resize Text | AA | Not tested | Text at 200% zoom has not been tried. |
| 1.4.5 Images of Text | AA | Meets (code) | All text is text; 3D names are DOM buttons. |
| 1.4.10 Reflow | AA | Partly tested | The map is two-dimensional content. The top bar, search and reader still need a full reflow check. At 390 px the estate tests cover the board’s wire controls and the shared path’s selected step (`world-map-estate.spec.ts`, `follow-reference-3d.spec.ts`). |
| 1.4.11 Non-text Contrast | AA | Partly tested | `palette.test.ts` checks role colours on the plain day and night boards against 3:1. `shell-accessibility.spec.ts` checks the search clear button. A colour pair alone says nothing about the full wire over tints, outlines or other pieces. Focus rings and control borders need separate checks. |
| 1.4.12 Text Spacing | AA | Not tested; at risk | Fixed-slot cards cut text with an ellipsis by design; wider spacing cuts more. Whether the full text stays reachable (the reader) is the test. |
| 1.4.13 Content on Hover or Focus | AA | **Fails** in places (code) | The 2D wire answer can be entered and dismissed (2.2). World Map peeks and tooltips, and the 3D wire tooltip, do not accept the pointer. The 3D tooltip also lacks Escape. The browser handles native `title` tooltips. |
| 2.1.1 Keyboard | A | Partly (code, tested) | Canvas navigation and stepping (`tests/e2e/camera-tracking-and-stepping.spec.ts`) and World Map wire selection via each piece (`tests/e2e/world-map.spec.ts`) are covered. See 4.4 for gaps. |
| 2.1.2 No Keyboard Trap | A | Meets (tested) | The modal reader's trap leaves by Escape and Close (`tests/e2e/inspection.spec.ts`). |
| 2.1.4 Character Key Shortcuts | A | Meets (tested) | World Map, 2D (`#view-map`), and 3D (`#graph-svg`) single-letter shortcuts act only while focus is inside the map canvas and never in fields or with Ctrl/⌘/Alt held (`views/worldMap/controller.ts:1771-1799`, `views/localView/controller.ts`, `views/forceGraphView.ts`; 4.2). |
| 2.2.1 Timing Adjustable | A | Not applicable | No time limits. |
| 2.2.2 Pause, Stop, Hide | A | **Fails** (code) | Moving dashes on scanned World Map connections continue while **Show connections** is on (or while a piece is pinned). Reduced motion stops them. There is no pause control on the board. History playback has Pause. |
| 2.3.1 Three Flashes or Below Threshold | A | Partly tested | In the one scene, 45 seconds each of three histories at their fastest: at most 1.1% of any piece of 341 by 256 points flashed more than three times in a second, where 25% is the limit ([measured 2027-01-01](../../AI-Agent-Workspace/AgentSessionHistory/2027/01/2027-01-01/Research/flashing/README.md)). The playback in the World Map, 2D and 3D, at up to 10 steps a second (`shared/template.html`), is not measured. |
| 2.4.1 Bypass Blocks | A | Meets (tested) | Since 2026-11-19 a skip link, "Skip to the map", is the first stop of the keyboard, and `main`, `navigation` and `search` are landmarks (`tests/e2e/shell-accessibility.spec.ts`). |
| 2.4.2 Page Titled | A | Meets (code) | "Live Documentation"; it does not change with the view or subject. |
| 2.4.3 Focus Order | A | Meets (tested in 2D) | `tests/e2e/local-map-keyboard.spec.ts`; 4.4. |
| 2.4.4 Link Purpose (In Context) | A | Meets (code) | Links are names of files, symbols and things. |
| 2.4.5 Multiple Ways | AA | Not applicable as written | A single page. The product still aims for *At least two ways*. |
| 2.4.6 Headings and Labels | AA | Meets (code) | |
| 2.4.7 Focus Visible | AA | Meets with exceptions (code, partly tested) | 3.1: more than ten focus looks are thinner, of another colour, an underline or a border. Back and Forward have a 2 px outline (`styles/shell.css`). An outsider found focus visible on every stop tried (first visit, finding 17). |
| 2.4.11 Focus Not Obscured (Minimum) | AA | Meets in 2D (tested) | `tests/e2e/local-map-keyboard.spec.ts` keeps every focused card command inside the unobstructed frame. Not tested in 3D, the World Map or under the open reader. |
| 2.5.1 Pointer Gestures | A | Partly | Pinch has the zoom buttons in 2D (code); 3D is reached by wheel, pinch and Fit. Not tested on touch. |
| 2.5.2 Pointer Cancellation | A | Meets (tested) | 2.2. |
| 2.5.3 Label in Name | A | Meets (code, tested at its one known failure) | "Clear all" is named "Clear all pins" since 2026-11-19 (`panels/pin-tray.ts`; `tests/e2e/shell-accessibility.spec.ts`); it had been "Clear exploration pins". |
| 2.5.4 Motion Actuation | A | Not applicable | |
| 2.5.7 Dragging Movements | AA | Partly (code, tested) | 3D camera orbit and pan now have keyboard equivalents when `#graph-svg` is focused (2026-12-11) and `Fit` / path stepping frame targets without dragging; moving a World Map piece still requires a drag. |
| 2.5.8 Target Size (Minimum) | AA | Shortfalls | Some 2D actions sit 21 or 22 px apart centre to centre. The spacing exception needs 24 px. On a map, even large enough hit areas can overlap. See 8.3 for measurements and limits. |
| 3.1.1 Language of Page | A | Meets (code) | `lang="en"`. |
| 3.1.2 Language of Parts | AA | Not applicable | Code identifiers are not a human language. |
| 3.2.1 On Focus | A | Meets (code) | Focus previews and brings a control into view; it changes nothing. |
| 3.2.2 On Input | A | Meets (code) | A Tuning control changes the picture it tunes, which is its purpose, not a change of context. |
| 3.2.3 Consistent Navigation | AA | Meets (code) | One top bar for every view. |
| 3.2.4 Consistent Identification | AA | Partly (code) | The top bar Back button and the reader Back button both say "Back" (`shared/template.html`), with only the top bar tooltip saying "Back to the last place"; the reversibility audit noted that reader history and browser history are conceptually one navigation mechanism (open consolidation fork in [direction.md](../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner)). A card's close says "Close this expansion" while other close controls say "Close". |
| 3.2.6 Consistent Help | A | Partly | Help exists in the World Map only (`?`). |
| 3.3.1 Error Identification | A | Meets (code) | The path report says what failed; a refusal says why. |
| 3.3.2 Labels or Instructions | A | Meets (code) | Fields have names and placeholders. |
| 3.3.3 Error Suggestion | AA | Partly | The report distinguishes a file-only answer, no route either way, an absent endpoint and a missing reference. An empty search suggests nothing. |
| 3.3.4 Error Prevention (Legal, Financial, Data) | AA | Not applicable | |
| 3.3.7 Redundant Entry | A | Meets (code) | |
| 3.3.8 Accessible Authentication (Minimum) | AA | Not applicable | |
| 4.1.2 Name, Role, Value | A | Partly | 5.2 to 5.4: the 2D and 3D Pin controls state twice (Play and Authors no longer, since 2026-11-19). The fault panel is reachable, and the World Map's help says whether it is open, since 2026-11-19. |
| 4.1.3 Status Messages | AA | **Fails** (code) | 5.5: the 3D map's building is not told. "Nothing found" is, since 2026-11-19, through the page's status region (`announce.ts`), and a story's steps through its own card. |

*Not tested with assistive technology at all.* No screen reader (NVDA, JAWS, VoiceOver) and no automated checker (axe-core) has been run against the Explorer. The second milestone should run axe-core in Playwright on each view's states, and one screen reader by hand over the journeys of [the first visit](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md).

---

## 8. Targets

*Target*: the area a pointer or finger must land on. *Fitts's law*: the time to reach a target grows with its distance and shrinks with its size, so small, far targets are slow and missed.

### 8.1 What the standards and platforms ask

| Source | Minimum |
| --- | --- |
| WCAG 2.2 SC 2.5.8 Target Size (Minimum), AA | 24×24 CSS px, or a 24 px circle around it that touches no other target, or an equivalent control elsewhere that meets it |
| WCAG 2.2 SC 2.5.5 Target Size (Enhanced), AAA | 44×44 CSS px |
| Apple's Human Interface Guidelines | 44×44 pt |
| Material Design | 48×48 dp |

### 8.2 What the owner decided

- **Anything interactive must be reasonably clickable or tappable** (2026-12-01, Turn 1: *"Anything which can be interacted with should not be so small or thin that it cannot be reasonably clicked or tapped. (Therefore you might have to get creative with bundling elements, zooming up and separating them on click, or some other clever interaction -- things can get smaller than hair-thin)."*). This lifts the 24×24 CSS px target floor into active interactive surfaces across the top bar, 2D reading-look controls, bundled hidden-file cell clusters (fanned out into a ≥34 px picker popover rather than 7 px per-cell micro-buttons), 3D sphere hit radii (≥28 px screen diameter), and World Map wire/door hit areas (24 px stroke/port hit targets).
- **Collapse a card's actions into More only when two buttons on a card cannot be told apart by a tap**; keep a direct Pin wherever actions remain separately tappable (2026-10-20, [direction, The card](../../AI-Agent-Workspace/Memory/direction.md#the-card-its-box-its-rows-and-its-text)).
- **The phone and touch pass is a pass of its own**, deferred (2026-10-20, Turn 7), widened to what a heavily zoomed-out map can show legibly.

### 8.3 What the product has

| Control | Size | Source | Against 24×24 |
| --- | --- | --- | --- |
| Zoom controls | 36×36 | `styles/view-shared.css` | meets |
| 3D sphere actions | 32×32 | `styles/graph.css` | meets |
| 3D sphere pointer hit radius | ≥ 14 px screen radius (28 px diameter) via screen-space nearest-sphere picking | `views/forceGraphView.ts` | nearby spheres can compete for the same point |
| Map toolbar | 34 wide, ≥ 32 tall | `styles/local.css` | meets |
| Path stepper (`‹ 1 / N ›`) | ≥ 32×32 buttons pinned left of `#pathfind-path` | `search/search-bar.ts`, `styles/search.css` | meets since 2026-12-11 |
| World Map tools, book and help | 32×32 | `styles/world.css` | meets |
| World Map wires and doors | 24 px stroke width and 24 px circular hit area across each door, including square ones | `styles/world.css`, `views/worldMap/controller.ts` | hit areas can overlap, see 2.2 |
| World Map wire and reference buttons | at least 28×24 and 30×30 respectively | `styles/world.css` | meets |
| Scrubber buttons | 32 wide | `styles/history.css` | meets |
| Back and Forward in Places | Minimum 32×32, rising to 44×44 at widths up to 980 px | `styles/shell.css` (`.sidebar-toggle-btn`, `.frame-crumbs .history-btn`) | meets |
| Search's clear | 24×24, its glyph 14 px | `styles/search.css` (`.search-clear`) | meets since 2026-11-19 (`tests/e2e/shell-accessibility.spec.ts`) |
| Card header actions | 20×20 drawn, 2 px apart; pressed over 20×24 at map scale 1 (an out-of-flow press area); from the far look out More alone, pressed 5 px round it | `styles/local.css` | 24 px tall and clear of every other control by a 24 px circle since 2026-12-03 (`tests/e2e/map-targets.spec.ts`); 2 px short of WCAG's spacing exception across, a pitch of 22 where it asks 24; from 2026-12-01 to 2026-12-03 the box itself was 24, which moved every card's measurement |
| Symbol Read, Pin and More; type badges | 17×17 drawn, 4 px apart (a badge 14 tall, 3 px apart); pressed over 24 px tall at map scale 1 (an out-of-flow press area) | `styles/local.css` | 24 px tall and clear of every other control by a 24 px circle since 2026-12-03 (`tests/e2e/map-targets.spec.ts`); the row's three controls 3 px short of WCAG's spacing exception across, a pitch of 21 where it asks 24; from 2026-12-01 to 2026-12-03 the boxes themselves were 24, which moved every card's measurement |
| A card's counts and "+N connections outside this view" (with every connection shown, and on a path) | wide, 12.6 px tall, 8 px apart; pressed over their box | `styles/local.css` | each clear of every other control by a 24 px circle; whether the two lines' own circles meet is not measured; a larger press area each (2026-12-01 to 2026-12-03) brought the two within reach of each other |
| Directory controls (More, Ancestry) | 24 across and the line's 15 down, 2 px apart, at every look; pressed over 24 × `--dir-hit-h` (24 px where the strip holds it about the line, less where it does not), laid out of flow | `styles/local.css` | 24×24 where the strip holds it since 2026-12-03 (`tests/e2e/map-targets.spec.ts`; `tests/e2e/directory-boxes.spec.ts` holds the boxes); at 17 across (to 2026-12-01) the two stood at a pitch of 19 and a 24 px circle about either met the other; from 2026-12-01 to 2026-12-03 their box took `--dir-hit-h` as its height, which follows the label's held scale, and went from 24 to 18 px at the overview |
| A closed directory's box, its name and More | The box is pressed anywhere and opens the directory, as its name does; More 20×20 at the box's top right, pressed over 24×24, laid out of flow | `styles/local.css`, `views/localView/card-factory.ts` (`createClosedDirectory`) | the box meets by its size at the reading and connections looks; the name is the same act through the box (WCAG 2.5.8's equivalent), its handle for the keyboard, and has no press area of its own since 2026-12-03, where from 2026-12-01 a padding taken back by margins grew its box with the look (76×25 to 260×81 layout px on this repository's `bootstrap`) |
| A closed folder's side pins | Where wires join a closed folder on a path or with every connection shown, `.folder-hip-pin` marks its Uses on one side and its Offers on the other, which Mirror exchanges. They take no press | `styles/local.css`, `views/localView/directory-conduits.ts` | nothing to press |
| Hidden-file cells | One bundled cluster trigger (≥ 24×24; ≥ 28×24 under name) opening a fan-out picker with ≥ 34 px tall rows | `views/localView/card-factory.ts`, `styles/local.css` | meets since 2026-12-01 (`tests/e2e/hidden-file-cells.spec.ts`) |
| Under `(pointer: coarse)` | counts 44 tall; card actions 32; symbol actions 26 | `styles/reading.css` | meets on touch, in the reading look |

**Rule: every interactive control in screen space and at 2D reading scale meets at least 24×24 CSS px, or, where controls stand closer than 24 px, stands clear of every other control by a 24 px circle about its press area; dense micro-marks (such as hidden-file cells) bundle into one ≥24 px cluster trigger that fans out into a spacious picker rather than exposing sub-10 px per-mark buttons.**
- Why: WCAG 2.2 SC 2.5.8; Fitts's law; owner's 2026-12-01 standing constraint.
- How a press area is made on the 2D map: never by enlarging the control's box. An empty box laid out of flow over the control (`::after`, absolutely placed) enlarges what a press lands on, and no layout, card reading, `--foot-gap`, held scale or layout lab capture sees it, since each reads the control's own box; a box grown to 24 px with negative margins (2026-12-01 to 2026-12-03) moved every card's measurement and broke two rules of [Visual Foundations](visual-foundations.md), that a box never changes size with the zoom and (before 2026-12-11 pure-GPU monotonic zoom) that held sizes step by 1.2. The press area never covers a neighbouring control and never takes a drag that begins on words a person can select (a name's own area lies under its text, in its own stacking context); where controls stand closer than 24 px it reaches no further across than the box, and the measure is that a 24 px circle about each meets no other control. That is the first clause of WCAG 2.5.8's spacing exception and not the whole of it: the second, that the circles of two undersized targets not meet each other, asks a pitch of 24 px, which the boxes of 2026-12-01 kept by growing each control 7 px across, out of the row's room for its name, and which the row's controls at 21 and a card's at 22 do not keep. Whether the row gives its names' room for that pitch is the owner's to choose and has not been put to them.
- Checked by: `tests/e2e/map-targets.spec.ts`, from the browser's own hit test, on this repository's client directory opened, the estate's file pinned whole and the estate's PaymentService opened, at the reading and connections looks; that no directory's box, label or control changes size with the look, by `tests/e2e/directory-boxes.spec.ts`. On the estate's PaymentService on 2026-12-03 the case counted 0 directory controls unpressable on the stylesheet of 2026-12-01 and 0 with the mend; the mend's gain there is that no box changes with the zoom. Counted on 2026-12-03 in that case's pictures: 4 controls the boxes of 2026-12-01 left unpressable by this measure (a card's counts within reach of "+N connections outside this view", and a header's More within reach of its name at the connections look), 0 with the mend; drawn boxes under 24 px, the 2026-12-01 audit's measure, which cannot see a press area outside a box, 20 at the repository's reading look then and 45 now.
- **Limits** — The reading-size checks measure the space around each control. They still leave the 2D spacing shortfall above. Zooming far out trades individual controls for grouped targets. A door’s hit diameter or a sphere’s picking radius cannot guarantee a clear target when objects overlap.

---

## 9. Responsiveness

*Responsive design*: one page that rearranges for the room it has. *Breakpoint*: a viewport width or height at which the arrangement changes.

### 9.1 What the product is built and tested for

**Rule: the Explorer is designed for a desktop or laptop window from 1280×800 up, with a mouse or trackpad and a keyboard.** Below that it must remain usable for reading (the reader fills the screen), not for exploring.
- Why: the owner's work is on a desktop; Tuning was accepted as usable at 1280×800 (2026-10-30, the Explorer design's "Tuning is usable at the available size"); the phone and touch pass is deferred by the owner.
- Measured: the browser suite's viewports, counted 2026-11-18 across `tests/e2e/*.ts` (a second, looser count found 1600×1000 38 times, 1280×800 28 and 390×844 7; the order holds): 1600×1000 (34 uses), 1280×800 (27), 1440×960 (20), 1440×900 (18), 1400×900 (8), 390×844 (6, with touch in two), 1800×1100 (5), 900×700 (3), and twelve others once or twice. The Playwright project is Desktop Chrome only (`tests/e2e/playwright.config.ts:64-68`).

### 9.2 What changes when the window is small

| Condition | What changes | Source |
| --- | --- | --- |
| `#main` width ≤ 1015 (≤ 1100 in bare frame) with reader open | zoom controls and pin tray lift above the map toolbar; wider windows keep all three on the bottom bar beside the reader | `styles/shell.css:416-442` |
| width ≤ 850 | the map's toolbar rises above the bottom controls | `styles/local.css:359-361` |
| width ≤ 768, ≤ 480 | Knowledge Center's padding narrows | `styles/sources.css:14-24` |
| width ≤ 760 | Only the last breadcrumb stays visible. **Out** returns to the enclosing place when available. | `styles/shell.css`, `panels/frame.ts` |
| width ≤ 760 or height ≤ 480 | the reader fills the screen, modal, with its own Back, Forward and Close | `styles/shell.css:434-449`; `index.ts:267` |
| width ≤ 600 | the map loses height for the zoom controls; reading cards and the reading dialog tighten | `styles/local.css:585-587`; `styles/reading.css:97-99`, `:769-772` |
| width ≤ 550 | World Map tools use two columns. Piece names lose their second line. The pinned panel uses at most 38% of the height: room for what the thing is for, in its author's words, above its wires. | `styles/world.css` |
| width ≤ 480 | the step controls and path buttons use less padding. Long names and addresses wrap within each button. | `styles/search.css` |
| `pointer: coarse` | larger reading-look controls | `styles/reading.css:101-106` |

**Proposed** — Name and share the breakpoints. The stylesheets currently set their own widths, sometimes only 8 px apart.

### 9.3 Deferred by the owner

The full phone and touch review remains open. It includes in-map targets, what goes into More and what remains usable when zoomed out. Narrow-window journeys now exercise the World Map and the two ends of a payment reference (`world-map-design.spec.ts`, `follow-reference-3d.spec.ts`). They do not establish how those actions feel on a touch screen.

---

## 10. Portability

### 10.1 The self-contained page

**The page loads its own resources only. Files a reader chooses stay on the reader’s machine, even when the site hosts the scanner.**
- Where: the Content-Security-Policy `<meta>` (`shared/template.html:9-10`): `default-src 'none'; script-src 'self'; worker-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'` (and `worker-src blob:` alongside `script-src 'sha256-...'` and `connect-src 'none'` on single-file HTML bundles in `shared/scannerBuilder.ts`, so the unified inline Blob Worker for off-thread 2D layout runs cleanly under the same SHA-256 script hash with zero network access). Listeners, never inline event attributes; a doc's raw HTML shown as text.
- Why: the decision of 2026-10-21; the owner's ask of 2025-12-14.
- **Checked by** — `tests/e2e/no-network.spec.ts` checks requests to other sites and policy violations. [Scanner navigation](../../tests/e2e/scanner-navigation.spec.ts) also checks the request to the scanner’s own site on reload. A local filename in the page address would reach that site.
- Status: holds. `style-src 'unsafe-inline'` remains for the Explorer's own computed positions; the libraries that first needed it are gone (decision update of 2026-10-29). Since 2026-11-19 the comment beside the policy (`shared/template.html`) gives that reason, the Explorer's own style attributes, in place of the libraries that left.

**A single HTML snapshot opens from disk. The folder bundle needs a web server.**
- `index.ts` reads an embedded scan first. When a folder bundle opened as a file would have to request data beside the page, `OPENED_AS_FILE` in `errors.ts` explains how to serve it. The message has `role="alert"`.

### 10.2 Browsers, rendering and fonts

**Rule: the Explorer runs in a current evergreen browser; it is tested in Chromium only.** The 3D map draws with WebGL and runs in software rendering (SwiftShader) too, slowly; everything else needs no WebGL.
- Status: Firefox and Safari are untested; the reader's `:popover-open` and `<dialog>` and the CSS `:has()` used in `styles/local.css:455` need current engines.

**Rule: a view the browser cannot draw is not offered; its control stays and says why; and a request for it shows the subject in a view the browser can draw** (*graceful degradation*: where a capability is missing, the product keeps every part that does not need it, and says what is missing rather than failing whole).
- Rule: where the browser refuses WebGL (a policy, a driver on its blocklist, a machine without graphics), a request for the 3D map, by a link (`mode=3d` or a shared `?s=`), by the remembered choice, by Back or Forward or by the 3D control, shows the same subject in the 2D map, and the current history entry records 2D. [Local scans keep this change in the tab](#104-what-a-shared-link-carries). The 3D control stays on the toolbar, not pressed and unavailable by `aria-disabled` (not `disabled`, which would take its focus stop and with it the explanation a keyboard reaches), its label faded as the toolbar's disabled buttons are but by its colour, so that its focus ring is not faded with it (5.84 to 1 on the toolbar's ground in Legacy's palette, where the faded ring measured 2.52); its name stays "3D" and its tooltip, which is its accessible description, says "3D needs WebGL, which this browser does not offer" (not "has turned off": a browser may simply have no WebGL to give). Tuning's 3D Layout group is not offered in the same way and with the same words: its heading stays where it stands, a focus stop marked `aria-disabled`, faded by its colour, and a press or Enter opens nothing; its stored settings are left as they are. Tuning's History group, which drives the scrubber both maps share, stays offered. The 2D map's amber cue to the 3D control is not lit there. The remembered choice of 3D in the browser's storage is left as it was, so that the same person still arrives in 3D on a browser that draws it. The 3D-only controls are absent, as they are in 2D everywhere. Nothing that needs WebGL is created. Asking the browser costs nothing on a 2D arrival: it is asked at the start only when 3D is asked for at the start, at a press of 3D, or once the page is idle after its first picture (within three seconds), and the 3D control and Tuning's group become unavailable then, without a press.
- Why: owner, 2026-11-21, of the machine the tool will be shown on: "Absolute crap VM. No idea on graphics card ... We want this to be able to run on absolute garbage"; 2026-11-02, "A hidden door is the design's fault, not the user's" (principle *A hidden door is the design's fault*: the control stays so that a person can tell that 3D exists and why it is not here); 2026-11-02, "are we confident that doing something the user didn't ask for, silently, should be our default?" (so the fall-back is said, on the control); 2026-09-30, orientation (principle *Orientation is kept*: the person asked for a subject and is shown that subject); 2026-10-30, "We should strive heavily to avoid _text authored by us onscreen_" (so the reason is the control's tooltip and description, never a banner). Measured: on 2026-11-21, in Chromium launched with `--disable-3d-apis`, a link to the 3D map opened "The Explorer stopped" with Three's "Error creating WebGL context." over an empty map, while the 2D map of the same subject worked ([the probe, finding 3](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/weak-machine/README.md)); the mended page in that browser is [pictured](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Screenshots/webgl-refused/README.md).
- Why it is asked late: the root's ruling of 2026-11-21, that the question should cost a 2D visit nothing. Measured that day: asking alone cost the first page of a browser with a graphics card 731 ms (its graphics process starting) and about 50 ms after; on the Explorer's own 2D arrival, asking late brought the first picture about 90 ms sooner on the card and made no measurable difference in software, by the numbers in [the pictures' README](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Screenshots/webgl-refused/README.md#what-the-question-costs-a-2d-visit).
- Where: `views/webgl-support.ts` (`webglOffered`, asked once and held for the page's life, with the context attributes the renderer asks with; `webglKnown`; `perspectiveShown`; `perspectiveRemembered`; `whenIdle`); `index.ts` (the initial perspective, `changePerspective`, `restoreFromUrl`, the remembered navigation, the 3D control in `syncPerspectiveControls`); `styles/local.css` (`.perspective-controls button[aria-disabled="true"]`); `panels/tuning.ts` (`withholdThreeDLayout`) and `styles/shell.css` (`details.tuning-subsection > summary[aria-disabled="true"]`) for Tuning's 3D Layout group.
- Checked by: `views/webgl-support.test.ts`; `tests/e2e/webgl-refused.spec.ts`, which launches its own Chromium without WebGL and walks a 3D link, the remembered choice, Back to a 3D address, a 3D link to a moment of the history, a 2D arrival answered when idle and Tuning's 3D Layout group, on the estate sample, this repository's map and the history sample.
- Status: holds since 2026-11-21.
- Rule, since 2026-12-04: **a 3D drawing the browser takes back in the middle of a session is not shown, takes no press, and is not offered until it is given back** (`webglcontextlost`: a remote desktop session that disconnects, a driver reset, a browser that takes the context from a tab it put away). At the loss, the picture and its names are hidden (`#graph-svg[data-context-lost]`), and the 3D control is unavailable as above, its tooltip saying "The browser has taken back 3D's drawing; 3D returns when the browser gives it back". A person in 3D waits two seconds for the browser (`LOST_GRACE_MS`), since a driver that resets gives the context back within about one; past that they are shown the 2D map of the same subject. When the browser gives the context back (`webglcontextrestored`), Three builds every buffer again and the next frame draws the picture whole; 3D is offered again; and a person whom the loss moved to 2D, who has not pressed 2D or 3D since, is shown 3D again where they were, their remembered choice kept as 3D throughout.
- Why: measured before the mend on 2026-12-04, on the card and in software alike (`WEBGL_lose_context` on the page's own context): while lost the picture was blank with its names floating over it, and a press where a sphere had stood pinned that file unseen; never given back, the 3D map stayed blank without a word, and 2D and back to 3D showed a white page with a broken image and the names ([the stills](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Screenshots/3d-in-software/README.md)). The owner, of the showing's machine reached by remote desktop: "I'd rather have it correct and robust and versatile." A picture that silently stays blank is the worst outcome; the 2D map is always there.
- Where: `views/forceGraphView.ts` (the canvas's two listeners, `onContextLost`); `index.ts` (`threeDLost`, `movedByLoss`, the remembered perspective); `views/webgl-support.ts` (`WEBGL_LOST`, `LOST_GRACE_MS`); `styles/graph.css`.
- Checked by: `tests/e2e/force-graph-context-lost.spec.ts`, given back within the grace and never given back, on the estate sample.

**Rule: layout that a shared link reproduces does not depend on the viewer's fonts.** The app's text is `"Segoe UI", sans-serif` (`styles/theme.css:33`); the World Map's is `system-ui, -apple-system, "Segoe UI", sans-serif` (`styles/world.css:35`). No font is bundled. The 2D cards are measured from the page's own fonts, so one picture can differ between machines; the opened directory's shape is chosen on nominal card sizes so that a link shows two people the same arrangement (2026-11-13, the Explorer design).
- Why: the owner's machine draws Segoe UI and this container's headless browser does not ([owner.md](../../AI-Agent-Workspace/Memory/owner.md), 2026-11-13).
- Status: holds for the shape; the pixel picture is the viewer's.

### 10.3 What is saved in the browser

Filters, Tuning and the sky belong to the viewer. Piece positions and **Show connections** belong to each board. A hosted map remembers the reader’s place for that data file. Each standalone copy opens fresh unless given a view, and remembers its own exclusions. If browser storage is blocked, start with defaults. See [Explorer storage and sharing](../architecture/explorer-shell.md#2-persistence-shared-links-s-and-viewer-isolation).

### 10.4 What a shared link carries

**Keep local navigation in the tab.** After someone chooses a folder or opens a local `.fpk`, Back and Forward still work. Keep the places visited out of the page URL, including after **Add Folder**. The scanner’s address cannot reopen a file on someone else’s machine. Offer **View code** for someone who has the same scan. The code can name files and symbols.

**Keep ordinary site links working.** When the site supplies the map, update its address as the reader moves so a bookmark can reopen that view. A saved HTML copy can also open at a supplied view. See [Explorer storage and sharing](../architecture/explorer-shell.md#2-persistence-shared-links-s-and-viewer-isolation), `tests/e2e/scanner-copies.spec.ts` and `tests/e2e/share-view-code.spec.ts`.

**Let the sender choose what to share and the recipient return to their own display.**
- **Share view** opens with **Include how I arranged it** checked. The link and View code carry the same [Format 4 fields](../architecture/explorer-shell.md#2-persistence-shared-links-s-and-viewer-isolation). Unchecking it omits the entire `look` group from both copies. The starting view, the 3D layout, pins, open folders, file filters and path still travel. The page address, Back history and paste field stay unchanged. The CLI’s `--without-tuning` omits only layout settings.
- Sharing the arrangement includes **Show connections** for the board and the active Local Map layout, even at their defaults. When a link omits a switch, the recipient’s own choice applies.
- **Card rows** — Revealing or folding symbols updates the current history entry. The Connected or All choice (`look.rows`) travels with the arrangement. Opening a different view replaces these choices. A choice never pins a file or opens a folder. When a shared folder has no other focus, keep the revealed fields in view wherever they fit at reading size. See `tests/e2e/shared-rows-3d.spec.ts`.
- **Step or place** — Stepping updates the current history entry, including an already open reader. A new reference or opening the reader adds a place. Back returns to the previous place in one press, however many steps someone took.
- **3D Flow** — Opening or folding Connected group changes place. The history entry records the choice (`ask.group`), so Back and Forward can restore it. A recipient’s map determines which files connect. The command uses `--3d --layout flow --connected` with a file or folder. Opening an individual bubble (`--pop`) is independent.
- **On arrival** — Recompute the route and check the saved position, file and row together. If the step has changed, start at the beginning. If the selected reference has disappeared, report it missing. A nearby line cannot stand in for it. The same rules apply to a View Code. Checked by `tests/e2e/follow-reference-3d.spec.ts`.
- **Appearance** — The palette, marbles, World Map theme and board positions stay local.
- **A neutral dot on Share view** appears only while a shared view overrides a personal display choice. The tooltip, accessible description and dialog identify the affected groups. **Use my settings** restores the viewer’s file filters, layout settings, descriptions and connection switches. It keeps the same question, starting view, 3D layout, open rows and individual reading choices. Back restores the shared display.
- **Persistence** — A link, View code or history entry applies its choices over the viewer’s own settings. Neither opening it nor choosing **Use my settings** writes preferences. Each control saves only what the viewer changed. Reset and Undo apply to their own settings too.
- **Why** — The owner asked to [let the sender decide](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#L677) which layout settings to share and [make an override visible and easy to reverse](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#L1476).
- **Checked by** — `tests/e2e/link-settings-not-saved.spec.ts`, `tests/e2e/share-view-code.spec.ts` and `tests/e2e/link-command.spec.ts`.

### 10.5 Exports

**Save Copy includes the whole scan.** Filtering a view or folding a card changes only the picture. [Tell the reader what the copy contains](#114-trust-security-guarantees-and-scan-progress) before they choose a format.

**Choose what to leave out before scanning.** [Count connections to excluded files without naming their paths](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#L1772). A kept file can still name a symbol declared in an excluded file. [The exclusion test](../../tests/e2e/scanner-left-out-names.spec.ts) checks both cases and verifies that the list itself stays out of the scan and its HTML copies.

| Export | From | Source |
| --- | --- | --- |
| **Lightweight Share** and **Portable Workbench** carry the same scan and any accompanying board and history. Only the workbench includes the scanner. | Save Copy | [stored-scan.ts](../../packages/explorer/src/client/stored-scan.ts) |
| **Stored Scan** (`.fpk`) holds the scan alone. **Blank Copy** saves an empty scanner. The separate **Leave-Out List** holds the patterns used for this scan. | Save Copy | [scanner-ui.ts](../../packages/explorer/src/client/scanner-ui.ts) |
| A doc as Markdown | the reader's footer | `shared/template.html:577`, `download.ts` |
| Layout settings | Tuning | `shared/template.html:490` |
| The panel as JSON; the whole as Markdown | Knowledge Center | `panels/sources-view.ts` |
| The board text with moved positions | World Map, save board | `views/worldMap/controller.ts:1976-1985` |

All are built in the page and saved through a `blob:` link: no network. Why: owner, 2026-10-03: "just have a JSON export button in the UI ... readily available to the humans with great ease rather than leaving security doors open for agents".

---

## 11. The words on screen

### 11.1 Ours and theirs

**Make the words we add to the screen interactive by default.** Names, notes, commit subjects and other text from the materials belong to their authors. Leave that text readable and selectable. It needs no invented action.

- **Why** — The owner wants a [measurement device](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-25). Let people examine their own materials without having to read our interpretation first. Prefer [familiar icons](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#L117) with accessible names and short explanations on hover and focus. [The legend](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#L655) is subject to the same restraint.
- **Try removing the words first.** If a reader still needs them, what can they do here? Open the evidence, reveal what a count includes, follow a wire or change a setting. Use one target for the whole phrase. Cut redundant captions. A tooltip that repeats the text or a link to generic Help gives no reason to keep it.
- **Make the action apparent.** A *signifier* is a visible clue to how something works. The [outline around “+138 symbols”](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-24/2026-11-24.1.record.md#L1375) tells the reader the count opens the hidden rows. Check that a tap, click and keyboard activation reach the same result.
- **When silence would mislead** — Keep the shortest necessary statement visible if a reader needs it before acting or while waiting. Examples include what granting folder access permits, what a saved copy contains, [progress during a scan](#114-trust-security-guarantees-and-scan-progress) and “File path only” when the requested symbol could not be confirmed. In review, explain what misunderstanding the exception prevents. Offer a remedy where one exists.
- **World Map** — The book opens the exact board document and its links when available. Its accessible name is “Read” followed by the title. Hover or focus shows the title and counts of pieces, regions and crossings. Without that document the author’s title stands alone. “N wanting” opens the issues in Help. In the client’s list, “over HTTPS” selects that connection.
- **Partial** — In the [pinned panel](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/door-meaning/repair/alternatives.jpg), “declared on the board” identifies the source but cannot yet open the declaration. Try taking the reader straight to that statement when available. The top bar, key, reader placeholder, search, pin tray, Help and walkthrough also have wording to review.
- **Checked by** — `tests/e2e/world-map.spec.ts` and `explorer-history.spec.ts` cover connection choices, the book and the trip into a linked document. `tests/e2e/design-audit.ts` checks collisions. Deciding whether a phrase earns its place requires seeing the page and trying the action.

### 11.2 Tooltips

**Rule: an icon's tooltip is its name, a verb phrase in sentence case, at most one short sentence; it says what pressing does, not how the control works.**
- Why: the owner's model, Microsoft Teams, "everything is an icon ... hovering over any icon gives you a good idea of what it is with a tooltip" (2026-10-30); Tuning's sentences, which are its descriptions, were accepted on 2026-10-30.
- Status: mostly holds. Long tooltips: "Internal/private implementation — data flows in but isn't exposed as public symbols" (`views/localView/card-factory.ts:864`); "Close this expansion; keep symbols needed by other pins" (`:215`).

**Rule: what a tooltip says is also reachable without a mouse.** A native `title` shows only to a mouse resting on the control, never on keyboard focus or touch; so a tooltip may only repeat the accessible name or description, never carry a fact found nowhere else.
- Why: WCAG 2.2 SC 1.4.13 and SC 2.1.1; the owner, 2026-11-05: "text expansion does not occur on hover but instead on tap/click" ([the owner's rulings](../../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#formatting-and-visual-taste); [direction](../../AI-Agent-Workspace/Memory/direction.md#the-2d-local-map) sums it up as "a tap, never hover, opens text").
- Status: holds where `iconButton` sets both, and for the World Map's tools, whose keys are also in its help panel. The book’s counts appear on hover and keyboard focus. Access by touch alone is unverified. *Broken* where a fact lives only in a `title`: the 3D seed's group size and a shell's file count (`views/forceGraphView.ts:844-853`), which a screen reader receives as the description but a sighted keyboard or touch user never sees; a card's test coverage beyond the three test names drawn as chips (`views/localView/card-factory.ts:252-265`); and the legend's sentences. See the findings.

### 11.3 How the product speaks

**Rule: sentence case for every name we write** ("Return to reading size", "Export layout settings").
- Why: one case reads as one voice; sentence case is the convention of most current design systems (Material, Polaris, Carbon).
- Status: proposed; broken at "Zoom In", "Zoom Out", "Show Tests" and its siblings, "Download Markdown", "Select a Node" (Title Case).

**Rule: an absence or error says what is so and what to do, in one sentence, without blame and without the word "click"**, since the person may tap or press a key.
- Where it holds: "The Explorer cannot load its data when opened as a file; serve its folder with a web server and open that address." (`errors.ts:21`).
- Where it does not: "Click on any node to view details." (`shared/template.html:574`); "Nothing found" offers nothing to do.
- Why: Nielsen's heuristic *help users recognize, diagnose, and recover from errors*; WCAG 2.2 SC 3.3.3 Error Suggestion.

**Rule: one ellipsis, the character `…`.** Holds since 2026-11-19, when "Loading..." (`shared/template.html`) became "Loading…", like "Path to…"; checked by `tests/e2e/shell-accessibility.spec.ts`.

### 11.4 Trust, security guarantees, and scan progress

During [long operations and before granting access](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-11), say plainly what this page does on the reader’s machine. The owner [rejected a network meter](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#L3717) because it could itself suggest invasive monitoring.

**Owner-approved progress wording (with `…`):**
- `Listing Files… ({fileCountSoFar})`
- `Reading File Text… ({scannedCount}/{listedCount})`
- `Saving… (% if available)`

The 3D Scan Growth trial shows only the first two progress lines while it plays (`views/scanGrowth.ts`, `progressWords`, `views/scanGrowthPlay.ts` and `styles/graph.css`, `.scan-progress`). They tell the reader how much of the picture is still missing.

**The five placement sites for security guarantees (one plain line each):**
1. **Loading a large saved scan:** where there is natural waiting time to read (owner's original site).
2. **Permission priming before folder selection:** just before the browser asks for folder access, stating what this page will do with it.
3. **Blank scanner first screen:** the single calm orientation line a newcomer sees before taking action.
4. **Before saving or sharing** — Explain that paths, symbols, comments, links and service addresses can be present beyond the current view. Distinguish these from source code bodies, which the scanner omits. Identify the board and history that can travel with an HTML copy.
5. **Opening someone else's saved scan (`.fpk` or saved HTML data block):** stating that it is read purely as data and nothing inside it executes.

**Standing verification rules:**
- Every guarantee line shown on screen must be strictly true of the built page and backed by a gate test (e.g., `no-network.spec.ts`, stored-form pure-data bounds), or it must not be shown.
- Scope claims to this page. A saved scan’s origin and a snapshot’s read-only mode are useful to identify. Checking stored data cannot establish that the scan describes current files accurately or that an author’s board is correct.
- The CLI twin of these guarantees is the explicit coverage and non-network contract in scan outputs and stored-form headers.
- **Status** — All five statements appear in `scanner-ui.ts`. Keep `TRUST_SAVE_COPY` visible above the format choices so the reader can [judge what to share](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-48-2026-12-15t211052z). [Scanner page tests](../../tests/e2e/scanner-page.spec.ts) check the notice and sample source lines. [Board tests](../../tests/e2e/scanner-board.spec.ts) verify that a board and history stay with their original scan when saving another copy.

---

## 12. Glossary

| Term | Meaning here |
| --- | --- |
| Accessible name, description | What a screen reader says a control is, and the extra sentence it reads after. |
| Affordance, signifier | What an object lets a person do; the visible cue that tells them so (Norman). |
| Breakpoint | A viewport size at which the arrangement changes. |
| Discoverability | Whether a person can find that an action exists. |
| Disclosure | A control that shows and hides a region (a fold, `<details>`). |
| Dismissal order | Which open surface one Escape closes: the topmost. |
| Fitts's law | Time to reach a target grows with distance and falls with size. |
| Focus ring, focus-visible | The outline drawn when focus came from the keyboard. |
| Inert | Unreachable by keyboard, pointer and assistive technology. |
| Landmark | A page region a screen reader can list and jump to. |
| Live region | A region whose changes a screen reader speaks unprompted. |
| Modal | A surface that blocks the rest of the page until it closes. |
| Mode error | Doing the right act in the wrong mode, because one act means two things. |
| Object constancy | A thing on screen stays recognisably the same through a change. |
| Roving tabindex | One tab stop for a group; the arrows move among its items. |
| Toggle button | A button that stays on until pressed again; its state is `aria-pressed`. |
| Target | The area a pointer or finger must land on. |
