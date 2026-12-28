# The wheel, notch by notch

December 28, 2026. The owner asked to be taught what "the wheel" does before judging it. This is the walk as it was measured, on the payments sample in a window of 1600 × 900 with a mouse whose notch is 100. Six turns to try are in `dist/December-28/Start.html`.

![Out of the 3D room, out of the 2D map, and from the World Map into a building](notch-by-notch.jpg)

| Way | Notches |
| --- | --- |
| Out of the 3D room | 3 of plain zoom; the neighbours grow in the window; walls of glass from the 8th; on the World Map at the 12th |
| Out of the 2D map | 2 of plain zoom; it leans from the 3rd; a glass building from the 7th; on the World Map at the 11th |
| Straight back in | 1 notch and one is on the way in; about 8 to a flat plan again |
| Into another building, from the whole board | 12 until it fills the window, a pause of a fifth of a second, 1 more. A fling of 40 stops close to it |

**There are two ways in, and that is on purpose.** Whoever has just come out goes back by the same way, bit by bit. Whoever comes to a building afresh has to fill the window with it, pause and turn again, and then it opens by itself in a second. A press, or a pointer moved off, ends the first.

## What walking it found

The walk was to be a lesson. It found four faults first, and all are mended, each with a browser case in `passage.spec.ts` or `passage-3d.spec.ts`.

- **The next building showed the last one's map.** Out of Portal by the wheel or by **World Map**, into Gateway: the bar said Gateway and Portal's plan stood there. It is older than the wheel: the page of the morning of December 27 did it too. A way down said that the map is to be shown, and not that it holds something else. The browser's own Back drew afresh and so hid it.
- **A press on a leaning plan opened a folder** and moved the plan aside. It was meant to bring the plan back and do nothing else; the folders took the pointer for themselves.
- **On the way out of 3D whatever passed under a still pointer was lit,** and the rest of the room went dark for it.
- **Whoever went farther out before turning back came in beside where they had been,** some 300 px to the left on the sample. The plan now stands where it stood.

One more thing was measured and left: the press on **3D** over this repository returns in 390 to 578 ms where its case allows 500, with today's change and without it. It went to [the handover on speed](../../../2026-12-27/Research/settle-ahead/README.md).
