# Where the next day starts: light, and words beside the map

Written at the close of December 26, 2026. Nothing here is built. It holds what the owner answered that night, what they had said of the same things before, what the code does today, and what to try first.

## 1. Light that comes in from outside

We had said that a story flips between a light board and dark file maps, and proposed a dark board. The owner, that night: this is so "_specifically_ because of (in my opinion) the lack of continuity of true lighting from "outside" to "inside". We should have glowing nodes, sunlight/moonlight beaming in, the works! There should be ambient light as a result of all those bounces". Worked out cheaply, "more crudely/rarely", as Enshrouded or The Sims seem to do it. "[B]eing able to intuitively feel the ambience brought about by things distant in the software is a worthy goal." And of entering a building: "I've seen better, I've seen worse. … plan to improve it. The paragraph I said above should trouble you greatly."

**They have asked for this since the first week of December.**

| | |
| --- | --- |
| [Dec 5](../../../2026-12-05/2026-12-05.1.record.md#L355) | "The World Map is filled with sunshine. The Local Map is the dark interior. An external route/contract is **where the light actually shines in from the world map**." [By night, moonlight](../../../2026-12-05/2026-12-05.1.record.md#L391). |
| [Dec 6](../../../2026-12-06/2026-12-06.1.record.md#L688) | "[A] bright big cluster inadvertently helps light a dim small cluster that happens to be somewhat nearby it" |
| [Dec 12](../../../2026-12-12/2026-12-12.1.record.md#L2443) | "[A] system with more doors/windows should necessarily carry substantially more ambient lighting on its interior." Said again [on December 13](../../../2026-12-13/2026-12-13.1.record.md#L1559). |
| [Dec 12](../../../2026-12-12/2026-12-12.1.record.md#L3044) | "I want sunlight/moonlight to haunt you on that 2D-to-3D transition and world map-to-local-map transition." |
| [Dec 15](../../../2026-12-15/2026-12-15.1.record.md#L1723) | The painted top of a lit ball "looks very phony"; what the light strikes should glow. Of the trials, "Fluorescent + Reach + POST line was my very favorite". Light palettes do not work inside; one is for paper. |
| [Dec 16](../../../2026-12-16/2026-12-16.1.record.md#L923) | "Clear Glass + Bounce On was superior". |

**What the product does with it.** [The payments estate at noon](one-estate-at-noon.jpg): the board, the portal's room with its one window, a database's room, and a file in 2D.

- The three inside pictures are equally dark. One would not know that it is noon, nor which room has a window.
- In 3D the walls and the floor grow lighter with the number of doors, `n / (n + 3)`, by at most a third of the way to a sky colour that is itself nearly black (`forceGraphChamber.ts`, `uOpeningLight`). **The files do not:** the light they stand in is one fixed number for every room (`forceGraphLighting.ts`, `ambientIntensity`). So the wish of December 12 is half built, and the half that shows is missing.
- In 2D there is no light but the amber behind a doorway's row.
- The way in from the board changes the picture's shape and not its light. Since December 26 it leads into 2D, past the one view that has windows.

**First trial.** One field of light for a room, worked out when the files have come to rest and not at every frame. Divide the room into a coarse grid, a few thousand cells. Every window pours in the sky's light, by its size. Every lit thing passes some on. After a few rounds keep the result as a small texture, and let the files, the skins, the walls and the floor all read it. Look up how the two games do it before writing it.

1. The same four pictures again, with it. If the room with a window and the room without still look alike, stop and find out why.
2. Then the same field from above, under the cards of 2D: brighter where the doors are. The words on a card keep their contrast wherever it stands.
3. Then the way in. As one steps from sun into a room, it is dark at first with the window blazing, and then the eye gets used to it.

**What would make it wrong.** Light nobody can read: it must say one thing, how near this is to the outside, and stand in the key. A sealed room too dim to work in. A picture on paper with any of it. A weak machine that waits: one working-out after rest, measured without the graphics card as well.

## 2. Words beside the map, not on it

We had asked where a story's words should stand. The owner turned it into a larger question: what if the text of a file or a name stood **only** in the panel? Would that save height on the cards, spare us sizes of type at every zoom, "and enable the same cumulative information to be ultim[a]tely understood with the maximum amount of intuition?"

They had been near it before. On [December 10](../../../2026-12-10/2026-12-10.1.record.md): "I am personally in favor of having a toggle for all detail text or no detail text across the entire scene", and the waffling on descriptions and on the detail panel "are actually related to one another". In November the wish behind it was that authored words be seen without a panel; what they turned down then was [a card that grows under the pointer](../../../../11/2026-11-05/2026-11-05.1.record.md).

**What we found.** The small panel, new on December 24, already says the words of a file and of a name. So the words on the card are a second copy, and this is a removal.

| Picture | Cards | Their height added up, without the words |
| --- | ---: | ---: |
| `PaymentsController.cs` held | 6 | the same: it has none |
| `story.ts` held | 8 | 3% less |
| Three files of the engine held | 24 | 3% less |
| Two panels of the page held | 14 | 8% less |

Height is not the reason to do it: names make a card tall, not words. The reasons are one place to look, one size of type, and cards that are the same height with or without comments. What it costs: a map at rest says nothing about purpose until something is pressed, and paper has no panel, so print must keep them.

**First trial.** Words off every card, in the panel at the size a story's words have, in 2D, 3D and on the board alike. Two pages, before and after, on the same link.

**Words for a connection.** The owner: "there really isn't, in my mind, any way of extracting that from code text". Two things we have not used:

- **A story's step may stand on a connection, and its sentence is exactly that:** "Through the tunnel, from the cloud to our own machines." Whoever presses that wire on the board could read it there, with no story running.
- What the used name says of itself, at the other end of the wire. And the comment a person wrote above the call, where there is one: count how often there is before building anything on it.
