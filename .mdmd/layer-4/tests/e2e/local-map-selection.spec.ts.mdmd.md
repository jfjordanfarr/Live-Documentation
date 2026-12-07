# `tests/e2e/local-map-selection.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/local-map-selection.spec.ts`
- File Bytes: 24062
- Generated At: 2026-12-07T05:04:57.361Z

## Authored
### Purpose
Protects the selection of text on the 2D Local Map, driven by the page's own mouse, wheel and keyboard: a file's name dragged across inside its card is selected and copied as written; a drag begun in a card and carried over other cards and the ground, with the wheel zooming the map out under the held button, selects in that card alone; a pan from the ground never selects, with the wheel turned while the button is held, on a quick page and one slowed six times; a press on the ground ends a standing selection, a whole map's selection among them, whether or not it pans; a press held on a card is let go when the window loses focus before its release arrives, leaving the sidebar's words selectable; and at the connections look a symbol's name dragged across inside its card reads back as written, and a drag that leaves the card, onto the ground or over another card, keeps what it selected there and nothing outside it.

### Notes
Written on 2026-11-30 after the owner found every card's text on the map selected "during a period of slowness when zooming out and panning at the same time", with no press that would end it, and chose selection over its absence: "I favor selecting text. I am a copy-paste monster in most of my work, and it saves me tons of typo grief" ([Turn 5 of that day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-5)). The rule it holds is in [Interaction and Accessibility](../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#22-the-rules-of-the-grammar); the measurements before and after the mend, the probe that drew them and the pictures are in [the stuck-selection folder](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/stuck-selection/README.md).

The picture is the rosetta sample's `main.ts` retained whole, arrived at reading size (`arriveAtReadingSize`) in a 1920 × 1080 window so that its neighbours stand beside it, since farther out a card draws its name as a held copy that is not the page's text. The standing selection of the ground's case is set by script, the owner's state; how a hand comes to it is the other cases'. The cross-card drag begins on the card's path line: a name was a button before the mend, which begins no selection, and on this sample's subject a drag in the description moved a caret and selected nothing, on the build before as after (not explained). Against the build of `fd2ec0217` six of the seven cases were red: the name's drag selected nothing (a name is a button; `local.css` now says the names' `user-select: text`); the path's drag over the other cards left nothing of the card it began in; a click on the ground left the whole selection standing; the release's case found no hold at all; and both connections cases selected nothing from a row's name, a button there too. The release's case was written against the mend's first form of the same day, a class on the body that made the rest of the page unselectable while a card was pressed, and is red there: after the blur the sidebar's words still could not be selected. The connections cases and the others pass on that first form, which went for its cost (a restyle of the whole page at each press and release, 84 to 245 ms on this repository's map) in favour of the card's capture of the pointer. The pan's case was green there, since that already held, and was shown red against the mended build with `body.dragging`'s `user-select: none` taken out: the pan then selected the sidebar's context line. That rule is what keeps a pan's press from beginning a selection.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `CDPSession`, `Page`, `expect`, `test`
- [`still-picture.arriveAtReadingSize`](./still-picture.ts.mdmd.md#symbol-arriveatreadingsize)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
- [`still-picture.localRetainUrl`](./still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->
