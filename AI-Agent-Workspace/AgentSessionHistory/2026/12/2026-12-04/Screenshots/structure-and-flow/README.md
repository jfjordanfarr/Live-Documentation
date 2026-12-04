# Structure and Flow: one pair of names in both maps, and Structure the default

_Historical evidence, 2026-12-04, builder `layouts` for that day's root. Taken on the branch that renamed the arrangements (`93ea1f23a` and after), on this repository's bundle and on the estate sample, at a fresh browser's defaults (the suite's storage: nothing saved but the 2D search's starts), 1280 by 800, through the browser lane on the host's graphics card._

The owner, that day ([Turn 1 of the record](../../2026-12-04.1.record.md#turn-1)): "take our 2D "Flow"/"Folder Grid" and 3D "Connections"/"Structure", and simply give them both the same icons in booth views and call them "Structure" and "Flow", with "Structure" as the default." The pictures set the new default, Structure, beside Flow for four acts, so that the owner can judge what a default of Structure costs against what they said of Flow at zero hops on 2026-11-27 ("**0 hops is SO MUCH BETTER!** ... No matter what, this should be the new default.").

## The four acts, each in Structure and in Flow

Each name is `<sample>-<layout>-<act>.jpg`, where sample is `repo` (this repository) or `estate`, and layout is `structure` or `flow`. Each act's measures were read from the buffers drawn. A "partner" here is a file the subject is wired to by a drawn reference.

| Act | Files | What the act is |
| --- | --- | --- |
| 1. A fresh visit | `*-1-fresh.jpg` | `?view=local&mode=3d`, nothing asked about. Flow is reached by `&layout=flow`. |
| 2. A plain link to one file | `*-2-link.jpg` | The link the command writes for one pinned file in 3D: `packages/explorer/src/client/types.ts` here, `Portal/Services/GatewayClient.cs` in the estate. |
| 3. A pin made in 3D from the fresh start | `*-3-pinned.jpg` | Ctrl+P, the same file's name, its row pressed, which pins it. |
| 4. The amber 3D button pressed | `*-4a-2d.jpg`, then `*-4b-pressed.jpg` | A 2D link to a file in a cycle, `branch-renderer.ts` here (9 connections back, "many") and `PaymentService.cs` in the estate (1, "some"). The 3D button carries the amber cue, and is pressed. |

The measures:

| Picture | Hops | Spheres, hubs | Reference wires | Subject on screen, radius px | Its partners drawn |
| --- | --- | --- | --- | --- | --- |
| repo, Structure, fresh | 1 | 11, 6 | 0 | — | — |
| repo, Flow, fresh | 0 | 250, 0 | 0 | — | — |
| repo, Structure, link | 1 | 30, 10 | 0 | yes, 10 | 0 |
| repo, Flow, link | 0 | 5, 0 | 4 | yes, 18 | 4 |
| repo, Structure, pinned | 1 | 30, 10 | 0 | yes, 10 | 0 |
| repo, Flow, pinned | 0 | 5, 0 | 4 | yes, 18 | 4 |
| repo, Structure, amber pressed | 1 | 107, 2 | 0 of the 9 the cue counted | yes, 4 | 0 |
| repo, Flow, amber pressed | 0 | 2, 0 | 1 | yes, 8 | 1 bubble |
| estate, Structure, fresh | 1 | 1, 7 | 0 | — | — |
| estate, Flow, fresh | 0 | 2, 0 | 0 | — | — |
| estate, Structure, link | 1 | 1, 2 | 0 | yes, 16 | 0 |
| estate, Flow, link | 0 | 4, 0 | 3 | yes, 18 | 3 |
| estate, Structure, pinned | 1 | 1, 2 | 0 | yes, 12 | 0 |
| estate, Flow, pinned | 0 | 4, 0 | 3 | yes, 18 | 3 |
| estate, Structure, amber pressed | 1 | 3, 3 | 0 of the 1 the cue counted | yes, 7 | 0 |
| estate, Flow, amber pressed | 0 | 4, 0 | 3 | yes, 9 | 3 |

What the builder saw, judging as an impatient first visitor:

- **A fresh visit: Structure is better, in both repositories.** Structure shows the repository's top folders as named bags of cells around the scan root. Flow on this repository is 250 unnamed seeds scattered on black, and nothing says where to begin. On the estate, Flow shows two seeds; Structure shows its seven folders by name.
- **A link or a pin to one file: Flow is better, in both.** In Flow at zero hops the file is the figure, the largest sphere at the centre, with each file it uses or that uses it named and wired to it (4 here, 3 in the estate). In Structure the file is a small sphere hanging from its folder's hub. Here it is one of 30 spokes of `client`'s star; in the estate it stands alone with its folder off at the frame's corner. No reference is drawn, so what uses the file cannot be found without hovering it.
- **The amber press: Structure breaks the cue's promise.** The cue says "9 connections run backward in 2D. Explore this scope in 3D." The press then enters a Structure picture that draws none of the 9: `branch-renderer.ts` is a 4 px dot on the rim of `localView`'s star of 107 files. Flow is no triumph either at zero hops on this repository: one wire runs to one bubble that holds its partners. In the estate, Flow draws the file's three partners.

## The icons

| File | What it shows |
| --- | --- |
| `toolbar-2d-default-x3.jpg`, `toolbar-3d-default-x3.jpg` | The toolbar in the default palette at three times its size, in 2D and in 3D: Structure (pressed) and Flow, with the dot on Flow while Structure leaves connections among the shown files undrawn. |
| `toolbar-2d-paper-x3.jpg`, `toolbar-3d-paper-x3.jpg` | The same in Paper. |
| `sheet-x1.jpg`, `sheet-x3.jpg` | Three candidates for Flow beside Structure, at the toolbar's own size and at three times it, in the default palette (top three rows) and in Paper (bottom three). In order: **fan**, which was chosen and was the 2D Flow icon since November; **stairs**; **zigzag**. |

The builder's judgement:

- **Structure** is a file tree's elbows. It reads as "by folder" at 18 px in both palettes, and it is the 3D map's Structure icon kept.
- **Fan** is the most legible Flow icon at 18 px, and one the owner has met on the 2D toolbar since November. Its risk is that it resembles the common Share glyph: three nodes, one fanning to two. The product draws no share icon.
- **Stairs** is smaller, and descends as the tree does.
- **Zigzag** reads as a line chart.

Fan was kept; the resemblance to Share is for the owner's eye.

## The cue's press now enters Flow (later the same day)

Root ruled from the amber-press pictures above that the lit 3D button, pressed while the 3D choice is Structure, enters Flow: chosen and remembered as a press of Flow is, with the subject kept. Taken on `day/2026-12-04` after the first round's merge (`05684bbf1`), with the change on top.

| File | What it shows |
| --- | --- |
| `cue-estate-before-2d.jpg` | The estate's `PaymentService.cs`, pinned by a 2D link that carries Structure, as the link command writes one. The 3D button is lit: "1 connection runs backward in 2D. Explore this scope in 3D." |
| `cue-estate-after-3d.jpg` | The same press, now. The picture is Flow with Flow pressed: the file's partners, `Contracts` and `Data`, are drawn with their wires. Before the change, the same press showed `estate-structure-4b-pressed.jpg`, Structure with no reference drawn. |

On this repository the same link to `branch-renderer.ts` no longer lights the cue on the merged state, so its press stays in Structure, as it should. The likely cause, not yet confirmed: Pin That Many Use became the 2D default (`369bbc402`), and the pinned picture now draws no returning connection.

## One press, both layouts: `tests` opened (evening)

The owner's picture: `tests` opened, one hop, every Display switch on, at 1440 by 900 on the host's graphics card, each still at rest. Taken on the branch with the settle's draws mended (`a94857e4d`), through the lane, on this repository's bundle.

| File | What it shows |
| --- | --- |
| `owner-press-tests-structure.jpg` | Structure, at rest in 6.8 s: 27 spheres and 13 files. `tests` stands under the scan root on its containment line, its children drawn as bubbles (`integration · 894` the largest) and its own loose files beside it; `packages · 584` and `AI-Agent-Workspace · 219` stand by the root. |
| `owner-press-tests-flow.jpg` | Flow, at rest in 30.4 s (45.8 s in the settle's own probe on a busier lane): 1,308 spheres, 1,152 files. Every file under `tests` and each file one hop from them, drawn as a cloud of references; no body and no name in the picture says `tests` (only the search field above it does), and no file is named. |

A person who opens `tests` in Structure asked what `tests` holds and was shown that: the folder in its place in the tree with what it holds. The same press in Flow was answered as every file inside `tests` and every file one reference from them, a picture of a thousand files in which the folder they opened cannot be found.
