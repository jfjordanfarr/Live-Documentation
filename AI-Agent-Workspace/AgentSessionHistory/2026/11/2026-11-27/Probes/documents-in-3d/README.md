# Three things the owner met on the day's links

Historical: a probe of 2026-11-27, made by root for [Turn 10 of the day's record](../../2026-11-27.1.record.md#turn-10). Nothing here changed the product. [scope.ts](scope.ts) asks the page's own pure functions over the built bundle, without a browser; [look.ts](look.ts) opens the Explorer built from `9b08d2372` through the browser lane at 1440 x 900 and reads what the page drew.

## "no combination of 'Display' checkboxes show me any document node"

The owner, of `types.ts` at one hop: "the \"Documented\" ring is visible but no combination of \"Display\" checkboxes show me any document node when I'm on that link."

**The documents are drawn, and cannot be seen.** `types.ts` cites seven hand-authored documents and is cited by three. The data and the scope hold them one hop away once a switch is on ([scope.ts](scope.ts)), and the page draws them:

| Switches | Spheres | Documents drawn | Each document |
| --- | --- | --- | --- |
| Neither | 96 | 0 | |
| Show Related Docs | 109 | 7 | 3.0 to 4.6 px in radius, opacity 0.34, unnamed |
| [Both](documents-both-document-switches.png) | 109 | 7 | 3.0 to 4.8 px, opacity 0.34, unnamed |
| Show Citing Docs | 102 | 3 | 3.1 to 3.7 px, opacity 0.34, unnamed |

A sphere's size is its count of public symbols, and a document has none, so it is drawn at the least size; it stands at the last hop, so it is dimmed as the frontier is; and a sphere that small is under Tuning's Name At, so it is never named. Root looked at the picture with both switches on and could not find one of the seven. The key does say Document, Cites and Cited by, and 127 document wires are drawn.

## "Clicking to pin makes no visible change, and clicking again to unpin makes it all disappear"

The owner's link selected `palette.ts` and did not pin it (root's mistake: the guide says links arrive with their subjects pinned).

| Step | Spheres | Pins | What is drawn |
| --- | --- | --- | --- |
| [As the link lands](pins-as-the-link-lands.png) | 4 | 0 | The subject at 0.94; `contact-sheet.ts` at 0.34; the two bubbles at 0.53 |
| The pointer on the subject | 4 | 0 | All four at 0.94 |
| [After one press](pins-after-one-press-pointer-away.png), pointer away | 4 | 1 | As the link landed. Nothing on the sphere says it is pinned; only the count reads "1 pin". |
| [After a second press](pins-after-a-second-press-pointer-away.png) | 142 | 0 | The start of the Connections layout: every group's seed, no wire, the subject not drawn, the context "Scan root" |

So the second press does not take back the first: before the first press the file was the subject, and after the second nothing is asked about.

## "There is a bit of an earthquake in the scene"

The owner, of `types.ts` at one hop: "We've gotta preserve this link so Gemini 4 Neon or similar can take a slow-mo video of what happens when \"Show Tests\"  is clicked on and off. There is a bit of an earthquake in the scene."

Each sphere's place on screen, read every 50 ms for eight seconds after the switch ([quake.json](quake.json)). Places on screen mix the layout's motion with the camera's; the two were not told apart here.

| | Show Tests off | Show Tests on again |
| --- | --- | --- |
| Spheres before and after | 96, then 67; all 67 stay | 67, then 96; all 67 stay |
| The median staying sphere ends | 37 px from where it stood | 28 px from where it stood |
| The farthest staying sphere ends | 123 px away (the `src` bubble) | 97 px away |
| The fastest any sphere moved | 52 px in 50 ms, at about 260 ms | 77 px in 50 ms, at about 400 ms |
| At rest | by 1.8 s | by 1.9 s |

Frames: off at [0.5 s](quake-off-00477ms.png) and [1.5 s](quake-off-01518ms.png); on again at [0.5 s](quake-on-00472ms.png) and [1.7 s](quake-on-01653ms.png). Not measured: whether switching off and on again returns each sphere to where it began.

So every sphere that stays is moved, half of them by more than 30 px, with a jolt in the first half second. That is an event this harness reads from logged positions; whether it feels like an earthquake is the owner's eye's or a video-reading model's.
