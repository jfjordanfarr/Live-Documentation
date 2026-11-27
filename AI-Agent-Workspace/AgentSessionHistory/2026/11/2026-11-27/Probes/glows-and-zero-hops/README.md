# Two marks on one card, and what zero hops draws today

Historical: a probe of 2026-11-27, made by root for [Turn 3 of the day's record](../../2026-11-27.1.record.md#turn-3). Nothing here changed the product. Both parts open the Explorer as built at `1758d0373` (the product code of `632d4a70c`) and change only the page in the probe's own browser: [probe.ts](probe.ts), run through the browser lane.

## The owner's two complaints

- Of a card that is both test-backed and documented: "I'm not 100% sure I love the green-to-purple or purple-to-green card backing ... (I thought we might just end up with an additional border or something)."
- Of the 3D Local Map with one directory pinned: "no model has placed or attempted a "0 hops" option in the dropdown. Even 1 hop is super messy. There has got to be some better way of seeing these connections in 3D and knowing something exists at the outer frontier of those connections without drawing thousands upon thousands of lines and spheres onscreen when _one_ thing is pinned."

## Part 1: four ways to mark "tested and documented"

The same cards of `packages/explorer/src/client` in the folder grid, the page's own rendering, with a stylesheet added for B, C and D. Thirty cards stand in that directory: 8 both, 4 test-backed only, 6 documented only, 12 neither.

- [Zoomed out, as the owner's picture was](compare-glows-zoomed-out.png)
- [At reading size](compare-glows-reading-size.png)

| | The mark | Root's reading, uncharitably |
| --- | --- | --- |
| A | As built: one halo, purple over the top half and green over the bottom half | Two facts share one mark and are told apart only by where on the card they sit, so the card reads as half of each. Stacked, `graph-helpers.ts` over `palette.ts`, the column reads purple, green, purple, green, and the eye cannot tell one card's two halves from two cards. |
| B | Two rings: the test ring inside, the documented ring outside | The outer band wins. A card with both reads as "very documented"; the green is a hairline between the card and the purple. |
| C | The ring outside the card is the tests' alone; the card's own edge is the documentation's alone | Each fact has a mark of its own kind, and "both" is simply both marks, with no third look to learn. Calmer than A: six cards lose their halo. The purple edge is thin, and must not be taken for the selection's white edge. |
| D | The ring is the tests'; documentation is a folded corner on the card | The quietest, and the corner is apt for a page. At the zoomed-out scale the corner is a speck of about 8 px and is easily missed. |

Root's recommendation is C. The principle is the one designers call separable channels: two yes-or-no facts about one thing are read fastest when each has its own kind of mark, so that either can be read without the other. A puts both in one channel, the halo's colour. The choice is the owner's eye's.

The sheets were laid out and captioned outside the page, with ImageMagick, from the probe's captures at one crop.

### The owner chose C and asked to see B

[Turn 4](../../2026-11-27.1.record.md#turn-4): "Let's go with C but I admit I'd like to see what 'B' looks like. ... A file which has **two other files** backing it is very very justified to exist. Such files are probably more like "epic items" in a video game." So B was drawn again at its best, beside C, on the same cards:

- [Zoomed out](compare-two-rings-zoomed-out.png)
- [At reading size](compare-two-rings-reading-size.png)

| | The mark for a card with both | Root's reading, uncharitably |
| --- | --- | --- |
| C | The test ring, and the card's own edge in the documentation's colour | As above: two marks, neither louder than the other. |
| B | As first drawn: a hairline test ring inside a thick documented band | Reads "very documented", not "backed twice". |
| B2 | Two rings of equal, heavier weight, tests inside and documentation outside, with a glow round the whole | The only form of B that does what the owner hopes: both colours read, and the card with both is the loudest thing on the map. Where two such cards are stacked their outer rings nearly touch, and 8 of these 30 cards wear it. |
| B3 | Two rings at a lone ring's own weight, no added glow | Fails: the outer ring reads grey, and a card with both is quieter than a card that is only documented. |

## Part 2: what the 3D map draws at one hop and at zero

Zero hops is refused in two places, the control's range in the page's script (`hops: [1, 4, 1]` in `layout-presets.ts`) and in its markup (`min="1"`); the scope beneath, `spatialScope`, already takes zero. The probe changes both in transit for its own page and chooses "0 hops" in the dropdown. Counts are read from the scene the page drew.

| Asked about | One hop | Zero hops, as the code beneath draws it today |
| --- | --- | --- |
| The directory `packages/explorer/src/client` | [418 spheres, 1,557 wires](3d-client-directory-1-hop.png), 408 files | [284 spheres, 904 wires](3d-client-directory-0-hops.png), 278 files, and no sign of anything beyond |
| The hub `packages/engine/src/config/liveDocumentationConfig.ts` | [101 spheres, 364 wires](3d-config-hub-file-1-hop.png), 93 files | [1 sphere, no wire](3d-config-hub-file-0-hops.png): the whole main group as one bubble of every file |
| `packages/explorer/src/client/pathfind.ts` | [16 spheres, 38 wires](3d-pathfind-file-1-hop.png), 10 files | [4 spheres, 3 wires](3d-pathfind-file-0-hops.png): the file, one bubble of six files one step away, two lone files one step away |

What root reads from it:

- **The owner's picture is reproduced**, and the mess is not the hop. The directory holds 278 files with 904 wires among them; a pinned directory is drawn as 278 pinned files. One hop adds 130 files and 653 wires to a picture that was already unreadable.
- **The third row is close to what the owner asks for.** The file stands alone; what is one step away stands as one bubble for a directory, with one wire, or as a lone dimmed file. That is the existing "next step" horizon with nothing drawn inside it.
- **The three rows are three different rules.** The hub's row is the rule "a group shown only by its seed is one bubble of all its files", which the owner has called annoying at the start (2026-11-22). The directory's row has no bubble at all. So zero hops cannot be offered by changing the range alone.
- Faults in the third row itself: the subject stands on top of the bubble of its own neighbours, a file one step away is drawn larger and brighter than the subject, and nothing marks the subject as the figure but its label.
