# "Unsupported" as a kind the doc carries: stills, 2026-12-04

Historical: what the Explorer drew on the evening of 2026-12-04, on this repository's own scan, after the doc began to say "unsupported" as a file's archetype (the fourth milestone of the builder `parse` on unread and unsupported files; [the record of that work](../../Probes/unread-files/README.md#the-fourth-milestone-unsupported-as-a-kind-the-doc-carries)). Each still is a JPEG at quality 90, 1400 by 900, in the default palette (Graphite Vivid) and on Paper.

| Still | What it shows | What I see in it |
| --- | --- | --- |
| `*-2d-cards.jpg` | The 2D top level with Show Unsupported Files ticked | `.gitattributes`, `.gitignore` and `.nvmrc` recede and say "Not supported yet", as before; it is now their docs' archetype that says so, not their paths. `eslint.config.js`, read and offering nothing, says "No public symbols" at full strength beside them. |
| `*-2d-unticked.jpg` | The same with Show Unsupported Files unticked | "Scan root", three hollow cells and "3 unsupported" at the picture's head. In the folders' cells the hollow ones (`.github`'s workflows) are the unsupported files, and the key names the hollow mark "Unsupported". |
| `*-2d-reader.jpg` | `.gitattributes` opened in its reader panel | The archetype badge reads "Unsupported" with the hollow diamond the panel gives any archetype it has no sign of its own for, and the doc's note says no reader handles the kind. |
| `*-3d.jpg` | The 3D structure picture and its key | The key lists "Unsupported" beside Implementation and Test, in the palette's neutral grey. Unsupported spheres are few and small (about thirty files, with no symbols) and read as grey dots among the blue ones; until this change they were blue, as working code. On Paper the neutral (`#8a857c`) is hard to tell from the far tint of a veined implementation marble, which Paper's offers and uses mix toward a grey: many spheres read grey there that are read files. The neutral stands at 3:1 on the 3D ground in every palette (now held by `palette.test.ts`), but it is held apart from no other colour, by design, since it was "the colour of no kind". If an unsupported sphere should be told from a read one at a glance on Paper, the neutral needs a place among the identities, which is the 3D picture's builder's and the owner's call. |
| `*-knowledge-sources.jpg` | Knowledge Sources, the unreachable section | "Unsupported 30", grouped by kind (`.yml` 6, `.txt` 14, `.xsd` 1 and the rest), where it was one group named for an archetype. The `.xsd` is the designers sample's plain XML schema, the one file in this repository a reader's extension claims and its reader found none of its own. The note under it says "No reader read these files yet". |

## The caution token, prepared as a proposal and not a change

The owner is choosing between two forms for a partly read card: a caution mark, and a wholly unread card that recedes (the stills of the third milestone, `../../Probes/unread-files/stills/`). If the mark is chosen, "Error, caution and change keep their hues in every palette" asks for a caution token of its own. The mock drew it in `signal.cue`.

The hues below were measured as `palette.test.ts` measures a palette: OKLab distance × 100 from every identity colour (offers, uses, the five kinds, change) and from the cue, the error and the two backing marks; floors of 15 for full colour vision and 8 under simulated protanopia and deuteranopia; and at least 3:1 on the card and on the page. The script is [`caution-hue.mts`](../../Probes/unread-files/caution-hue.mts): a search over OKLCH lightness 0.30 to 0.95, chroma 0.06 to 0.25, and every hue, then the ambers alone.

**Amber, the conventional caution (OKLCH hue 40° to 100°), fits only Slate Structure at the floors.** Elsewhere change is yellow, the directory orange and the cue coral, and an amber stands too near one of them:

| Palette | Best amber | Nearest colour, full vision | Least, colour-blind |
| --- | --- | --- | --- |
| Graphite Vivid | `#806b45` | directory, 12.5 | 6.7 |
| Today | `#806b45` | directory, 12.5 | 6.7 |
| Moonlit Ink | `#d8af21` | change, 14.9 | 8.0 |
| Slate Structure | `#a4730c` | test, 17.7 | 9.5 |
| Aurora Night | `#826645` | directory, 13.5 | 7.2 |
| Rosewood Jade | `#ccb501` | cue, 14.8 | 8.1 |
| Paper | `#986655` | change, 10.4 | 5.7 |

**The hues that stand farthest, at every floor, are mostly violets**, which nothing on the map wears yet; Slate Structure's is its ochre and Aurora Night's a teal:

| Palette | Caution | Nearest colour, full vision | Least, colour-blind | On the card | On the page |
| --- | --- | --- | --- | --- | --- |
| Graphite Vivid | `#aaa0fb` | offers, 15.6 | 8.4 | 6.81:1 | 7.71:1 |
| Today | `#9e49b7` | asset, 18.2 | 10.0 | 3.05:1 | 3.45:1 |
| Moonlit Ink | `#604ef7` | test, 21.7 | 15.6 | 3.05:1 | 3.42:1 |
| Slate Structure | `#a4730c` | test, 17.7 | 9.5 | 3.06:1 | 4.02:1 |
| Aurora Night | `#407469` | directory, 22.1 | 9.2 | 3.00:1 | 3.40:1 |
| Rosewood Jade | `#7a47f3` | document, 20.2 | 11.1 | 3.00:1 | 3.41:1 |
| Paper | `#ad56ff` | document, 22.7 | 12.3 | 3.75:1 | 3.35:1 |

So the choice is the owner's:
- **(a) Let the triangle carry "caution" and give it each palette's farthest hue**, a violet in most, that no other fact wears. The shape says caution; the hue keeps it apart.
- **(b) Move another signal to make room for an amber**, for example the cue toward red. That changes a colour the owner already judged.
- **(c) Draw the mark in the card's text colour.** It is then a sign without a hue of its own, which "Error, caution and change keep their hues" does not ask of a sign that is no signal colour.

My recommendation is (a): the mark is read by its shape at the card's size, and the farthest hue costs no colour any other fact uses.
