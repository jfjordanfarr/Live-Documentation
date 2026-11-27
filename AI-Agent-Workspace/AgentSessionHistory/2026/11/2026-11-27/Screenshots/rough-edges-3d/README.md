# Rough edges of the 3D Local Map the owner met on the day's links

Historical: pictures of 2026-11-27, taken by the 3D rough edges builder after [Turn 10 of the day's record](../../2026-11-27.1.record.md#turn-10), where the owner, on two of the day's links, met documents they could not find, a press that made "no visible change" and a second press that "makes it all disappear". The root's measurements of each are in [its probe](../../Probes/documents-in-3d/README.md).

They show the product on this repository's own bundle at 1440 × 900, one device pixel to a CSS pixel, Graphite Vivid unless said, with defaults unless said. The script is [capture.ts](capture.ts), run through the browser lane after `npm run build` and `npm run live-docs:visualize`; what each picture drew, read from the buffers the page submits, is in [measurements.txt](measurements.txt) (the "before" lines were read from that run's console, before the file was started again). "Before" is the page as it stood at `e3fec5a52`; "after" is the page as built in this work.

## A document a switch shows can be seen

The owner, of `types.ts` wearing its Documented rim: "no combination of 'Display' checkboxes show me any document node when I'm on that link. No idea why."

**What was wrong, in two parts.** At one hop the documents were drawn and could not be seen: a sphere's size is its count of public symbols, and a document has none, so it was the least sphere there is; it stood at the last hop, so it was dimmed as the frontier; and so small, it was under Name At and never named. At zero hops, the default since that morning, no document was drawn at all, whatever the switches said: what is one step away stands as a bubble for each directory or as a lone file, and a shell holds files and never a document, so nothing stood for one.

**What was built.** Every document is the folders' one size, four units of volume (`spatialNodeValue`), and the key's size sentence says so ("Documents are all one size.", or "Folders and documents are all one size." when both are drawn). A document a switch shows is never dimmed for standing at the last hop (`atFrontier`): the switch asked for it, as a pop asks for what it releases. At zero hops each document one step from a sphere asked about stands as itself one step away, as a lone file does, on its one wire (`documentsBesideAsked`). Names follow Name At unchanged, but for the documents one step away at zero hops, which since the second round are named at rest by the lone file's rule (below).

`types.ts` pinned, its seven cited documents (three of which also cite it):

| | Switches | Spheres | Documents drawn | Each document | `types.ts` |
| --- | --- | --- | --- | --- | --- |
| Before, one hop | Neither | 96 | 0 | | |
| Before, one hop | [Show Related Docs](documents-before-1-hop-related.png) | 109 | 7 | 2.6 to 3.7 px in radius, opacity 0.34, unnamed | 0.94 |
| Before, one hop | [Both](documents-before-1-hop-both.png) | 109 | 7 | 2.8 to 3.9 px, 0.34, unnamed | 0.94 |
| Before, zero hops | [Neither](documents-before-0-hop-neither.png), [Show Related Docs](documents-before-0-hop-related.png), [both](documents-before-0-hop-both.png) | 4 | 0 | | |
| After, one hop | [Show Related Docs](documents-after-1-hop-related.png) ([close](documents-after-1-hop-related-close.png)) | 109 | 7 | 4.2 to 5.8 px, 0.94, unnamed | 0.94, 12.4 px |
| After, one hop | [Both](documents-after-1-hop-both.png) | 109 | 7 | 4.4 to 6.2 px, 0.94, unnamed | 0.94 |
| After, zero hops | [Neither](documents-after-0-hop-neither.png) | 4 | 0 | | |
| After, zero hops | [Show Related Docs](documents-after-0-hop-related.png) ([close](documents-after-0-hop-related-close.png)) | 11 | 7, one wire each | 4.6 to 5.5 px, 0.94; unnamed in the first round, 5 named at rest in the second | 0.94, 13.9 px |
| After, zero hops | [Both](documents-after-0-hop-both.png) | 11 | 7, ten wires (three cite it back) | 4.6 to 5.5 px, 0.94; 5 named at rest in the second round | 0.94 |

Under Moonlit Ink, which the owner is using: [one hop](documents-after-1-hop-related-moonlitInk.png) ([close](documents-after-1-hop-related-moonlitInk-close.png)), [one hop, both](documents-after-1-hop-both-moonlitInk.png), [zero hops](documents-after-0-hop-related-moonlitInk.png) ([close](documents-after-0-hop-related-moonlitInk-close.png)), [zero hops, both](documents-after-0-hop-both-moonlitInk.png); and as they stood, [one hop](documents-before-1-hop-related-moonlitInk.png) and [zero hops](documents-before-0-hop-related-moonlitInk.png).

[The matched pair at one hop](documents-matched-1-hop-close.png), the same rectangle of both frames about `types.ts`:

![Before and after at one hop, close](documents-matched-1-hop-close.png)

**Read uncharitably.** Before, I could not find the seven documents in the left half without being told where they were: specks a few pixels across at a third of full strength, the colour of the ground more than of a document. After, each is a violet dot I find at once, at the edge of the cloud where documents stand, since they cite few of the files around them. They are still small: 4 to 6 px in radius at this framing, the size of a file with three symbols, among the smaller things on screen, and a person learns they are documents only from the key's colour, or by resting on one, which names it, or by pressing it, which opens it in the reader. Under Moonlit Ink the documents' colour is a pale cream and the dots read as clearly against the ink. At zero hops the seven stand around `types.ts` on thin violet wires, plainly a different kind of thing from the three bubbles. Two smaller faults the pictures show: at one hop, the `e2e · 71` shell's name, placed in the before picture, finds no room in the after one beside a document; and the folders' size, borrowed for documents, says nothing of how much a document says.

### The documents' names: named at rest at zero hops

**First round.** At both framings the page chooses, no document is named: each draws at 4 to 6 px in radius, under Name At's 12 px. At zero hops the lone files one step away are named at rest whatever size they draw (the root's review of the morning), and a document one step away is as much a neighbour. So the proposal is the same rule for documents: at zero hops, a document one step from what was asked about is named at rest. A build of my own drew it beside the page as built, the same link and framing (the proposed side's bundle was built after this work's Live Docs were generated, three files more; `types.ts`'s picture is the same):

![As built and proposed, close](naming-matched-close.png)

[As built](naming-built.png) names `types.ts` and the three bubbles. [Proposed](naming-at-rest.png) names five of the seven documents beside them: `architectural-decisions.mdmd.md`, `2026-10-19.1.SUMMARIZED.md`, `change-over-time.mdmd.md`, `live-documentation-explorer.mdmd.md`, `directory-flow-trial/README.md`. **Read uncharitably,** the proposal says at a glance which documents these are, in the person's own file names, and costs five long names at rest where there were none, and two of the seven still find no room, so the rule does not even name them all. Not built in the first round; the owner's eye to decide.

**Second round, built.** The root's ruling on that pair: unnamed, the seven are anonymous violet dots and the switch's promise is half kept; named, they are the documents; and it is not a new rule, it is the lone file's rule applied to the other thing that stands alone one step away. So at zero hops each document one step from what was asked about is named at rest (`namedAtRest` in `forceGraphView.ts`); at one hop and beyond a document's name waits for Name At as before. The pictures are retaken on the build of this round: [zero hops, Show Related Docs](documents-after-0-hop-related.png) ([close](documents-after-0-hop-related-close.png)), [both switches](documents-after-0-hop-both.png), and under Moonlit Ink [one](documents-after-0-hop-related-moonlitInk.png) ([close](documents-after-0-hop-related-moonlitInk-close.png)) and [the other](documents-after-0-hop-both-moonlitInk.png); the one-hop pictures were retaken too and still name no document. Five of the seven stand named: `architectural-decisions.mdmd.md`, `2026-10-19.1.SUMMARIZED.md`, `change-over-time.mdmd.md`, `live-documentation-explorer.mdmd.md` and `directory-flow-trial/README.md`. The two the placing finds no room for, at this framing, are `descriptions-kept/README.md` and `descriptions-zoomed-out/README.md`, whose spheres stand close to `types.ts` and to the `layout-lab` bubble's name; each is named when the pointer rests on it, as any name is. The browser case found the same on its own picture of `types.ts` and `palette.ts` together: 7 of 9 named under Show Related Docs, 3 of 4 under Show Citing Docs, and none at one hop.

**Read uncharitably,** the picture now says which documents `types.ts` cites at a glance, in its own file names, and it is the busiest zero-hop picture there is: five long names around one file. The two left unnamed are unnamed for want of room, not for a rule, and nothing on screen says they are; a person sees five names and seven dots.

## A second press takes back exactly what the first did

The owner, on a link that selected `palette.ts` without pinning it: "Clicking to pin makes no visible change, and clicking again to unpin makes it all disappear."

**What was wrong.** A press on a pinned sphere went through the 2D card's close (`closePinnedNode`), which releases the file's pins and, where the file is the subject, the subject with them, by the policy that a subject losing its pin follows the remaining pins. The first press pinned a file that was already the subject; the second released the pin and the subject together, and with nothing left asked about the picture became the Connections start. The address cannot tell "selected, then pinned by a press" from "selected and pinned by a link", so no rule that releases the subject on a pinned file can take back a press that pinned a subject.

**What was built.** A press on a pinned file, and the sphere's Unpin, now take back that pin alone through the 2D Pin's own path (`unpinNode`), so the subject, a discovery and the reader stay, as 2D's "a Pin pressed twice leaves the map as it was". A press on a file discovered through Inspect and not pinned still lets the discovery go, the file's own contribution as the owner asked on 2026-11-01, and now nothing else (`releaseSpatialDiscovery`). Nothing was added to the address.

| Step | Before ([the root's probe](../../Probes/documents-in-3d/README.md)) | After |
| --- | --- | --- |
| As the link lands, `palette.ts` selected and not pinned, zero hops | [4 spheres, 0 pins](../../Probes/documents-in-3d/pins-as-the-link-lands.png) | [4 spheres, 0 pins](pins-after-1-lands.png), the address 647 characters |
| One press on it | [4 spheres, 1 pin](../../Probes/documents-in-3d/pins-after-one-press-pointer-away.png), nothing on the sphere says so | [4 spheres, 1 pin](pins-after-2-one-press.png), the subject kept |
| A second press | [142 spheres, 0 pins, no subject: the Connections start](../../Probes/documents-in-3d/pins-after-a-second-press-pointer-away.png) | [4 spheres, 0 pins, `palette.ts` still the subject](pins-after-3-second-press.png), the address the same 647 characters as it landed |

**Read uncharitably.** The second picture is the first again, which is the point, and so is the middle one: a press that pins a file already asked about changes nothing in the picture but the tray's count and the search field, which now names `palette.ts`; the sphere itself still does not say it is pinned (the next section). What this costs: a press never releases the subject now. From a link that pins its subject, press and press go "not pinned, pinned", and the picture stands throughout; to let the subject go, the tray's Clear all does it, and it is offered with no pin. One journey still does not return: a file discovered through Inspect and then pinned with its Pin button, where the first press takes back the pin and the second lets the discovery go.

## A pinned sphere says it is pinned

The owner: "Clicking to pin makes no visible change." After a press the tray's count read "1 pin" and the search field named the file, and on the sphere only the name's border changed, to the selection's colour, which under Graphite Vivid is a pale grey (`#c9ced8`) a shade from the border it replaced.

**What was built.** A pinned file's name carries the pin's glyph after its words (`writeName` and `pinGlyph` in `forceGraphView.ts`, `.force-graph-pin` in `styles/graph.css`): `PIN_ICON`, the glyph the sphere's actions draw, at 12 px and stroke 2, in `--state-selected`, the colour a pressed Pin wears in both maps. No new colour and no ring. The subject's own name, which stands in its own look (the larger, opaque chip), carries it only while the subject is pinned. The glyph is hidden from assistive technology, which already hears the name's `aria-pressed`. A name's words are unchanged, so every reader of its text reads the same file name.

`palette.ts` the subject, not pinned, beside `types.ts` pinned, at zero hops ([whole](pinned-subject-and-pin.png)), then after a press on `palette.ts`:

| | Graphite Vivid | Moonlit Ink |
| --- | --- | --- |
| The subject's name and a pin's | ![](pinned-subject-and-pin-close.png) | ![](pinned-subject-and-pin-moonlitInk-close.png) |
| Both pinned | ![](pinned-both-close.png) | ![](pinned-both-moonlitInk-close.png) |

The subject's name after one press on it, before the glyph and with it, three times its size ([the whole frames](pins-after-2-one-press.png) and [with the glyph](pins-glyph-2-one-press.png); a second press takes the glyph away, [as it lands](pins-glyph-1-lands.png) and [after the second press](pins-glyph-3-second-press.png)):

![One press, before the glyph and with it](pinned-matched-one-press.png)

The 2D card of `palette.ts` pinned, [Graphite Vivid](pinned-2d-card.png) and [Moonlit Ink](pinned-2d-card-moonlitInk.png):

![The 2D card's head](pinned-2d-card.png)

**Is it the card's twin?** Half of one. The glyph is the same drawing in the same pressed colour, and it follows the file's name as the card's Pin follows the card's name in its head. But on the card the Pin is a control of its own, always there among Read, More and Close, muted until pressed; on the sphere's name it is a mark that appears only once pinned, inside the name, which presses as its sphere does, with the strip's Pin the control. The card's head says "this can be pinned, and is"; the name says only "this is pinned".

**Read uncharitably.** At one to one the glyph reads as a pin, small, beside words of 13 and 14 px; at Graphite Vivid's and Moonlit Ink's pale selection colours it stands hardly apart from the words by colour, so it is the shape that says "pinned", and a person who has not met the pin in the strip or the tray has to learn it. A name that stands for the subject is told from a name that stands for a pin by the chip, larger and opaque for the subject, and by the glyph for the pin; a pinned subject wears both, which reads as "the subject, pinned". What it does not mend: a pinned file whose name finds no room is still not named, and so shows no glyph; and the tray's toggle draws a slightly different pin from this one and the strip's (`panels/pin-tray.ts`, already recorded in the design system), which I left alone as not mine.

## How strong the neighbours stand at zero hops: a matched pair, the product unchanged

The owner, of `palette.ts` at zero hops: "the neighbors only undim when I hover over palette.ts." At zero hops everything but what was asked about is one step away, and all of it is dimmed as the frontier is. This is a pair for the owner's eye, not a change: the left side is the page as built in this work; the right side is a build of my own, made to scratch and not committed, in which what is one step away is drawn at full strength at zero hops (the lone file's sphere as the subject's, the bubbles' skins and cells at full, and their names not faded as context), while the subject keeps its name, its pin and its marks. The same link (`palette.ts` selected and pinned, zero hops), the same settle and camera, the same rectangle of both frames; the pointer away.

| | `palette.ts` | `contact-sheet.ts`, a lone file one step away | The two bubbles, `explorer · 17` and `e2e · 5` | Their names |
| --- | --- | --- | --- | --- |
| As built ([whole](neighbours-built.png)) | 0.94 | 0.34 | skins at the wrappers' 0.38, cells dimmed with them | faded as context |
| Middle, the second round ([whole](neighbours-middle.png)) | 0.94 | 0.56 (asked 0.6) | skins and cells at 0.6 | at full |
| At full strength ([whole](neighbours-full.png)) | 0.94 | 0.94 | skins and cells at full | at full |

(The bubbles' own entries in the sphere buffer read 0.53 on every side; a bubble is drawn as its skin, which the buffer does not hold.)

The second round added the middle panel, the root's choice of what to draw between: the neighbours' names at full strength so that they are read, their bodies at about 0.6, the subject as it is; a third build of my own, the same link, settle, camera and rectangle. All three sides were taken again on this round's builds.

![As built, middle and full, Graphite Vivid](neighbours-matched.png)

Under Moonlit Ink ([as built](neighbours-built-moonlitInk.png), [middle](neighbours-middle-moonlitInk.png), [at full strength](neighbours-full-moonlitInk.png)):

![As built, middle and full, Moonlit Ink](neighbours-matched-moonlitInk.png)

**Read uncharitably, both sides.** As built, the dimming does separate one thing: the subject from all the rest. It separates nothing among the rest, and it costs the rest its legibility: `contact-sheet.ts`'s sphere is a dark dot, the cells in the `explorer` bubble are murky blue on murky skin, and the three names around the subject are faded to the point that `e2e · 5` is barely read. At full strength the neighbours read at once, their names as clearly as the subject's, and the `explorer` bubble's cells are as bright as the subject's own sphere; the subject is told from them by its name's chip, larger and opaque, by its pin and by its rim and ring, not by strength. The cost there: the brightest and largest thing in the picture is now the `explorer` bubble, not `palette.ts`, and an eye arriving goes to it first. Under Moonlit Ink the same: as built the neighbours sink into the ink; at full strength the pale blue cells and the bubble crowd the subject. **The middle, read uncharitably, beside the other two.** The names do what they were raised for: `contact-sheet.ts`, `explorer · 17` and `e2e · 5` read as clearly as `palette.ts`, where as built `e2e · 5` is nearly gone. `palette.ts` stays the brightest sphere: the `explorer` bubble's cells are plainly visible but a step down from it, so the eye still lands on the subject first, which the full side loses. What it costs: a name now reads brighter than the thing it names; `contact-sheet.ts`'s label is white over a sphere at 0.56, so the eye reads the name and then has to look for its dot. Under Moonlit Ink the bodies at 0.6 are still greyish against the ink, better than as built and short of legible as colour: the `e2e` bubble's cells read as dull mauve. Of the three, the middle is the only one in which both the neighbours can be read and the subject still leads.

## Links for the owner

Each pins its subject as a 3D press pins it (a whole-file pin), and was opened against this work's build (the `links` part of the script) before it was given:

- `types.ts` at zero hops with Show Related Docs: `/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgygBcMBXHeAKygpCCGrxABHKCGgATEPAB2U4oSwBrQgHMcNAPQ4AHsQSYcGXTWy6sCAJY4F7XewCexHQDp2deMSgBtUCVIEBV1LR19IxMMMwsrG3tHZzdPb3kQOhCAKhBGAF1GIA`. It drew 11 spheres, the seven documents among them; one pin; `types.ts` named with the pin's glyph, and the three bubbles named.
- `types.ts` at one hop with Show Related Docs, the owner's link of Turn 10, pinned: `/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgygBcMBXHeAKygpCCGrxABHKCGgATEPAB2U4oSwBrQgHMcNAPQ4AHsQSYcGXTWy6sCAJY4F7XewCexHQDp2deMSgBtUCVIEBV1LR19IxMMMwsrG3tHZzdPb3kQOhCAKhBGAF1GIA`. It drew 109 spheres, the seven documents among them; one pin; `client/types.ts` named with the glyph.
- `palette.ts` at zero hops: `/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgyhUIRp3gCt3O3eAEcoIaABMQ8AHZjihLAGtCAcxw0A9DgAexBJhwZNNbJqwIAljhkAXTQoQ5btnADpbdeMSgBtUHKQIArKahraegYYRiZmFtZ2DpzOrh5eIHRBAFQgjAC6jEA`. It drew 4 spheres; one pin; `palette.ts` named with the glyph. A press on it takes the pin and the glyph away and keeps the picture; a second puts them back.
