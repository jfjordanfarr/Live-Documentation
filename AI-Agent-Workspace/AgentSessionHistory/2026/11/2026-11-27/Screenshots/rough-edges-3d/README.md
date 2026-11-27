# Rough edges of the 3D Local Map the owner met on the day's links

Historical: pictures of 2026-11-27, taken by the 3D rough edges builder after [Turn 10 of the day's record](../../2026-11-27.1.record.md#turn-10), where the owner, on two of the day's links, met documents they could not find, a press that made "no visible change" and a second press that "makes it all disappear". The root's measurements of each are in [its probe](../../Probes/documents-in-3d/README.md).

They show the product on this repository's own bundle at 1440 × 900, one device pixel to a CSS pixel, Graphite Vivid unless said, with defaults unless said. The script is [capture.ts](capture.ts), run through the browser lane after `npm run build` and `npm run live-docs:visualize`; what each picture drew, read from the buffers the page submits, is in [measurements.txt](measurements.txt) (the "before" lines were read from that run's console, before the file was started again). "Before" is the page as it stood at `e3fec5a52`; "after" is the page as built in this work.

## A document a switch shows can be seen

The owner, of `types.ts` wearing its Documented rim: "no combination of 'Display' checkboxes show me any document node when I'm on that link. No idea why."

**What was wrong, in two parts.** At one hop the documents were drawn and could not be seen: a sphere's size is its count of public symbols, and a document has none, so it was the least sphere there is; it stood at the last hop, so it was dimmed as the frontier; and so small, it was under Name At and never named. At zero hops, the default since that morning, no document was drawn at all, whatever the switches said: what is one step away stands as a bubble for each directory or as a lone file, and a shell holds files and never a document, so nothing stood for one.

**What was built.** Every document is the folders' one size, four units of volume (`spatialNodeValue`), and the key's size sentence says so ("Documents are all one size.", or "Folders and documents are all one size." when both are drawn). A document a switch shows is never dimmed for standing at the last hop (`atFrontier`): the switch asked for it, as a pop asks for what it releases. At zero hops each document one step from a sphere asked about stands as itself one step away, as a lone file does, on its one wire (`documentsBesideAsked`). Names follow Name At unchanged.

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
| After, zero hops | [Show Related Docs](documents-after-0-hop-related.png) ([close](documents-after-0-hop-related-close.png)) | 11 | 7, one wire each | 4.6 to 5.5 px, 0.94, unnamed | 0.94, 13.9 px |
| After, zero hops | [Both](documents-after-0-hop-both.png) | 11 | 7, ten wires (three cite it back) | 4.6 to 5.5 px, 0.94, unnamed | 0.94 |

Under Moonlit Ink, which the owner is using: [one hop](documents-after-1-hop-related-moonlitInk.png) ([close](documents-after-1-hop-related-moonlitInk-close.png)), [one hop, both](documents-after-1-hop-both-moonlitInk.png), [zero hops](documents-after-0-hop-related-moonlitInk.png) ([close](documents-after-0-hop-related-moonlitInk-close.png)), [zero hops, both](documents-after-0-hop-both-moonlitInk.png); and as they stood, [one hop](documents-before-1-hop-related-moonlitInk.png) and [zero hops](documents-before-0-hop-related-moonlitInk.png).

[The matched pair at one hop](documents-matched-1-hop-close.png), the same rectangle of both frames about `types.ts`:

![Before and after at one hop, close](documents-matched-1-hop-close.png)

**Read uncharitably.** Before, I could not find the seven documents in the left half without being told where they were: specks a few pixels across at a third of full strength, the colour of the ground more than of a document. After, each is a violet dot I find at once, at the edge of the cloud where documents stand, since they cite few of the files around them. They are still small: 4 to 6 px in radius at this framing, the size of a file with three symbols, among the smaller things on screen, and a person learns they are documents only from the key's colour, or by resting on one, which names it, or by pressing it, which opens it in the reader. Under Moonlit Ink the documents' colour is a pale cream and the dots read as clearly against the ink. At zero hops the seven stand around `types.ts` on thin violet wires, plainly a different kind of thing from the three bubbles. Two smaller faults the pictures show: at one hop, the `e2e · 71` shell's name, placed in the before picture, finds no room in the after one beside a document; and the folders' size, borrowed for documents, says nothing of how much a document says.

### The documents' names: still unnamed at the page's framing, and a proposal

At both framings the page chooses, no document is named: each draws at 4 to 6 px in radius, under Name At's 12 px. At zero hops the lone files one step away are named at rest whatever size they draw (the root's review of the morning), and a document one step away is as much a neighbour. So the proposal is the same rule for documents: at zero hops, a document one step from what was asked about is named at rest. A build of my own drew it beside the page as built, the same link and framing (the proposed side's bundle was built after this work's Live Docs were generated, three files more; `types.ts`'s picture is the same):

![As built and proposed, close](naming-matched-close.png)

[As built](naming-built.png) names `types.ts` and the three bubbles. [Proposed](naming-at-rest.png) names five of the seven documents beside them: `architectural-decisions.mdmd.md`, `2026-10-19.1.SUMMARIZED.md`, `change-over-time.mdmd.md`, `live-documentation-explorer.mdmd.md`, `directory-flow-trial/README.md`. **Read uncharitably,** the proposal says at a glance which documents these are, in the person's own file names, and costs five long names at rest where there were none, and two of the seven still find no room, so the rule does not even name them all. Not built; the owner's eye decides.
