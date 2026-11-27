# Calmer colours for the card's two backing marks

Historical: a probe of 2026-11-27, made by root for [Turn 6 of the day's record](../../2026-11-27.1.record.md#turn-6). Nothing here changed the product. [probe.ts](probe.ts) opens the Explorer as built at `4b730210b` and overrides the page's own colour variables from outside; no colour here has been held to the palette's checks of contrast and of distinctness under colour-vision deficiencies.

The owner, of "Edge and ring" as built in Graphite Vivid: "Looks very good. Better than B2. The only thing I wish is that the emergent color pallette didn't come off so halloween-ey when these semantic colors are in place."

## Why it reads that way

Four things together, each measured from the palette (`packages/explorer/src/client/palette.ts`, in lightness, colourfulness and hue angle):

- a yellow-leaning green for tests, `#80b83a` (0.72, 0.17, 130°);
- a red-leaning purple for documentation, `#a95ec9` (0.61, 0.17, 315°);
- both at high colourfulness on a near-black ground, with the directory's burnt orange `#c66a08` and the returning cue's coral amber `#f5a06f` elsewhere in the same palette;
- a soft glow under the test ring.

Green, purple and orange are the three secondary colours, and at full strength on black they are the costume-shop set.

## Six colourings of the same cards

- [Zoomed out](compare-colours-zoomed-out.png)
- [At reading size](compare-colours-reading-size.png)

The dots of the test and document kinds and the cards' test chips take the same colours, as they do in the product.

| | Tests | Documentation | Glow | Root's reading, uncharitably |
| --- | --- | --- | --- | --- |
| A | `#80b83a` | `#a95ec9` | yes | As built. The glow makes the green look lit from within. |
| B | `#80b83a` | `#a95ec9` | no | The single largest gain for the smallest change: the lines are crisp and nothing glows. The two hues still clash. |
| C | `#89b95f` (0.73, 0.13, 132°) | `#ac7acc` (0.66, 0.13, 311°) | no | The same hues with about a quarter less colour. Plainly green and purple, and calmer. The safe choice. |
| D | `#93b876` (0.74, 0.10, 132°) | `#a987c8` (0.68, 0.10, 308°) | no | Quieter still. Zoomed out, the green ring begins to read as a pale grey beside the selection's silver. |
| E | `#71b96d` (0.72, 0.13, 143°) | `#9f82da` (0.67, 0.13, 298°) | no | The hues themselves moved: the green away from yellow, the purple away from red. The pair reads as a garden, not a costume. The risk is nearness to colours that already mean something: this green to the mint of "uses" (`#50f2a8`, 159°), this violet to the blue of an implementation (`#008dfe`, 253°). |
| F | `#95bf8b` (0.76, 0.085, 140°) | `#9e9ce1` (0.72, 0.10, 285°) | no | Fails: the documented edge reads as blue, and blue here means what offers. |

A seventh, pale green `#b8daa5` and lilac `#cfb8ec`, was captured and dropped: both read as near-white frames and could not be told apart at a glance.

Root's recommendation: drop the glow whatever else is chosen, which also mends a standing breach of the design system's own limit on what may glow; then E if the palette's checks pass it, and C if they do not. The designer's terms: hue is which colour, and chroma, here called colourfulness, is how much of it; a palette reads as a costume when two or three far-apart hues are all at high chroma on a dark ground.
