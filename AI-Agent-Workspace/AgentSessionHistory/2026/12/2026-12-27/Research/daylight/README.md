# Daylight inside

December 27, 2026. What the owner asked for on the evening before: "true lighting from "outside" to "inside". We should have glowing nodes, sunlight/moonlight beaming in, the works!", worked out "more crudely/rarely", "keeping things _reasonably_ well lit", with paper left "pure lightless". [What they had said of it since December 5](../../../2026-12-26/Research/light-and-words/README.md#1-light-that-comes-in-from-outside).

## The same pictures, before and after

![Six views of the payments estate, each the evening before and then today: Portal, Gateway, Contracts, Oracle, a file in 2D, Hub](before-and-after.jpg)

Contracts, at the left of the second row, is the one system here without an opening. It is the only room that stayed as dark as all of them were.

One question is asked of every place in a room: **how near is this to the outside?** The answer is worked out once, when the files have come to rest, and everything in the room reads it.

- The sky stands behind every window. The sun that comes through one lands on the file that carries the opening, then on the floor or a wall. What is lit lights the rest, twice over.
- The answer is kept at 14 by 10 by 14 places, roughly one to a file, and drawn smoothly between them.
- Pointing, dimming and turning the camera never change it.

## What we found on the way

**Every room had the same windows.** The first try made all rooms equally bright, Contracts too, which has no opening of its own. A room had been given the openings of the whole scan, so it was lit by its neighbours' doors, and since December 7 its walls had borne windows that belong to other systems. Now a room has the openings of the system one stands in, and on a path from one system into another, of both.

**Six cluster lights and eight door lights are gone,** with the walls' own rule for brightness (`n / (n + 3)`). One light does their work.

**A circle in our own code.** Two of today's new files used a file that used them. Our own map counted it, in a browser case that failed. Both are gone.

## What it costs

| Without a graphics card, on four cores | December 26 | December 27 |
| --- | ---: | ---: |
| Frames a second in the portal's room | 6.7 to 7.3 | 6.4 |
| From the press on 3D until a file and its neighbours rest | 6.9 to 7.0 s | 7.2 to 7.3 s |
| Frames in 14 s with every file of this repository in the room | 142 | 139 |
| Working out the light, once at rest | – | 13 to 30 ms |
| Contrast of a resting line against the wall, 1 is none | 1.15 to 1.22 | 1.11 to 1.23 |

| Lightness of the picture inside the walls, 0 to 255 | December 26 | December 27 |
| --- | ---: | ---: |
| Contracts, no opening | 33 | 33 |
| Gateway, Hub, Portal, two windows each | 33 | 69, 70, 71 |
| Oracle, one window in a small round room | 33 | 75 |

In one and the same room, one window gives a quarter of full light, two not quite half, five three quarters, twelve nearly all. No room of the estate has more than two, so its lit rooms look alike.

The light is looked up at the corners of the drawing and not at every pixel. At every pixel it was 4.4 frames a second.

We could confirm neither Enshrouded's method nor The Sims'. The published relative of what we do is [Crytek's light propagation volumes](https://advances.realtimerendering.com/s2009/Light_Propagation_Volumes.pdf) of 2009: a coarse grid of places that each keep how much light there is and from where.

## The 2D map

The outline round everything is the wall of a room seen from above. Outside it lies the board's own ground, by day or by night, and inside it light falls about the cards that carry openings. Only the ground is lit, so words read the same wherever they stand. How strong it may be was computed for the six dark palettes: at the strongest place beside a card the names of folders keep 6 to 1 and a card's border 1.5 to 1. Half as strong again, as first tried, a card melted into its ground.

## The way in

![Entering Gateway from the board, twelve moments of 82 ms](entering.jpg)

On December 18 the owner said of it: "extremely sudden and surprising … wait how did they do that?" [What was found then](../../../2026-12-18/2026-12-18.1.record.md#L1132): a still picture was wiped open over a still board in 380 ms. Now the board draws near, the bar at the top turns from bright to dark along with it, the roof opens on the dark, the dark grows into the plan of the room, and the files come out of it as eyes get used to it. A database opens round. It takes 820 ms, and 620 ms back.

A door on the wall opens the same way since today. Its mark goes along through the dark and ends on the pin of the row that serves it.

![In by the door `POST api/payments`, twelve moments of 80 ms](entering-by-a-door.jpg)

Between 2D and 3D the plan tips over and becomes the floor its walls rise from. The day before, a dark map tipped over in a dark void.

![From 3D to 2D, twelve moments of a quarter second](between.jpg)

[**The whole way as a film**](in-and-out.webm), 29 seconds: in by the roof, 3D, 2D, out, in by a door, out. It was drawn without a graphics card, so 3D moves at about six pictures a second.

## Left the screen today

- The sun on balls of other systems, and the windows on the walls that led to them.
- The dark void round a room and round the 2D map, by day.
- The soft fade at the top of a room's walls. By day they end in an edge.
- The wire that was drawn over the crossing from the far building to the door one goes in by. The board's own wire draws near with its building instead.
- The four lights that lost on December 16, which only a developer could still switch on.

## Open

- **A room still holds the folders of the whole scan.** Inside Gateway's walls stand Hub, Database and the others, as closed skins. They were quiet before; between walls with windows of its own they look like things that belong there.
- **By day the 2D map has a bright margin.** It is the same outside as the board's, and it is also glare beside a dark plan.
- With many windows, as in this repository opened whole, the orange lines to the folders grow loud.
