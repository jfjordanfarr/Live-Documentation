# Zero hops in the 3D Local Map, a trial, then the default

Historical: pictures of 2026-11-27, made by the zero-hops builder for [Turn 3 of the day's record](../../2026-11-27.1.record.md#turn-3), to be compared with the root's [probe of what zero hops drew before](../../Probes/glows-and-zero-hops/README.md). Each was taken at 1440 x 900 through the browser lane, the first table's on the Explorer built after the two mends of the root's review (below), the other modes' on the trial's first commit, with the defaults (Connections, Group Wrappers at Skin, Beyond the Hops at Next step, Shell Depth 2) unless the row says otherwise. Counts are read from the scene's own buffers: free spheres are spheres drawn as themselves, bubbles are directory shells (the directory asked about among them), wires are every wire drawn.

The rule built: what was asked about is drawn as itself (a file as its sphere, a directory as one bubble of its files); what is one step away from it as a bubble for each directory at the Shell Depth, or as a lone dimmed file where a directory has only one; one wire to each; nothing else.

## The three subjects of the probe, and the estate

| Picture | Zero hops: free spheres, bubbles, wires | One hop, as today | Judged uncharitably |
| --- | --- | --- | --- |
| [The directory `packages/explorer/src/client`](client-directory-0-hops.png) | 3, 7 (its own bubble of 276 files and six neighbours: `e2e` 79, `layout-lab` 18, `engine/src` 18, `explorer` 8, `generator/src` 2, `Scan root` 2), 9 | 410, 10, 1,573 | Readable at a glance: one bright named bubble, its subdirectories as bubbles inside it, the neighbours dimmed and named around it. A newcomer may read `explorer · 8` as the directory that holds `client`; it holds the eight files of `packages/explorer` one step away that are not in `client`. The three lone files, `contact-sheet.ts`, `visualize-history-sample.ts` and `parity-ledger.json`, are named dimmed at rest. The wires carry 367, 238 and 199 references to `e2e`, `explorer` and `engine/src` and are drawn at the wire's widest, so they rank the neighbours only roughly. Every wire now runs into the skin it reaches; seen flat, a wire to the near or far side of a skin appears to end inside the bubble's outline. |
| [The same, after one click on its bubble](client-directory-0-hops-popped.png) | 33, 13 (its subdirectories `views` 170, `history` 24, `panels` 19, `persistence` 12, `styles` 11, `search` 6, `bootstrap` 4, and the six neighbours as before), 152 (48 hidden at rest by the rule that hides peer wires) | | This is the shell pop's picture, and it is busy again: 30 files of `client` (its own, and the one file of each subdirectory that holds only one) stand free with every wire among them and to every bubble. The neighbours are unchanged, as built, and the three lone files keep their names. The popped directory's name, `client`, stands dimmed where its files are, a click on which wraps it again. |
| [The hub `packages/engine/src/config/liveDocumentationConfig.ts`](config-hub-file-0-hops.png) | 3, 6 (`tests/integration/live-docs` 29, `engine/src` 24, `scripts/live-docs` 14, `generator/src` 12, `explorer/src` 7, `scripts/oracle` 2), 8 | 94, 8, 365 (93, 8, 364 before the day branch's new files) | The probe drew this as one bubble of the whole main group; now it is the file at the centre, named, and its 90 partners: 88 in six bubbles and two lone test files, `knowledge-sources.spec.ts` and `fixtures.test.ts`, named dimmed. The clearest of the five. The hub sits in the middle of a star, so nothing is in front of it. |
| [`packages/explorer/src/client/pathfind.ts`](pathfind-file-0-hops.png) | 3, 1 (`explorer/src` 6), 3 | 10, 6, 38 | The same as the probe's third row, and still the weakest picture: the subject stands on top of its neighbours' bubble. That is the camera's side, not the forces: in the picture's units the subject's centre is 223.5 from the bubble's against 63.1 for their radii summed, so some 160 apart, and 254.9 from the camera against the bubble's 475.2, so it stands in front of the bubble on the line of sight. The neighbour `live-docs/pathfind.ts` is still drawn larger than the subject (radius 9.5 to 6.4, its public surface) but now dimmed as the frontier (it was graded 0.95 as a strong partner); the subject is the brightest thing and carries the full name. |
| [The estate's directory `Portal`](estate-portal-directory-0-hops.png) | 2, 1 (`Portal` 11), 2 | 16, 2, 25 | Two lone files one step away, `Estate.sln` and the gateway's `PaymentsController.cs`, both named dimmed (`Estate.sln`, a small sphere far from the camera, went unnamed before the mend). Nothing on the estate is held as a neighbour bubble since no directory has two files one step from `Portal`. Both wires run into the skin; the one from `Estate.sln` appears to reach a cell, since it meets the skin on its far side in depth. |
| [The estate's `Portal/Services/GatewayClient.cs`](estate-gateway-file-0-hops.png) | 3, 1 (`Portal/Models` 2), 3 | 9, 1, 12 | Plain and legible. The bubble `Models · 2` holds two cells, the least a bubble may. |

## The two mends of the root's review

**A wire reaches the skin it runs to.** A wire ended on the sphere that holds a bubble's whole body (the shell's radius in the field), and a skin is the convex hull of the bubble's padded units, which stands well inside that sphere wherever the packing does not fill it; so a wire stopped in empty space short of the skin, worst across a narrow bubble. A wire to a bubble now ends where the ray from the bubble's centre toward its other end leaves the hull (`hullExit` in `forceGraphWrappers.ts`, used by the wire's trims in `forceGraphBatches.ts`), at every hop count. Measured from the scene, each wire's end against the drawn skin's faces (`wireEndsAtSkins` in `tests/e2e/force-graph-observation.ts`), the farthest a wire's end stood outside its skin:

| Picture | Before | After |
| --- | --- | --- |
| The directory at zero hops (15 ends at skins) | 43.5 px, the wire from `client` to `engine/src` (48.8 units); 14 of 15 ends outside by more than half a pixel | 0 of 15 |
| The same, popped (126 ends) | 39.2 px | 0 |
| The directory at one hop (164 ends) | 3.9 px | 0 |
| The hub at zero hops (6 ends) | 19.9 px | 0 |
| The hub at one hop (182 ends) | 52.9 px, to `generator/src` | 0 |
| `pathfind.ts` at zero and one hop (1 and 28 ends) | 4.1 and 38.8 px | 0 and 0 |
| The estate's `Portal` at zero hops (2 ends) | 52.1 px from `PaymentsController.cs`, 24.6 from `Estate.sln` | 0 |
| The estate's `GatewayClient.cs` at zero and one hop (1 and 2 ends) | 17.7 and 22.1 px | 0 and 0 |

**A lone file one step away is named at rest at zero hops.** A file past what was asked about is named only when its sphere draws at Tuning's Name At (12 pixels), the disclosure by nearness of 2026-11-02; framed from far off around a 276-file bubble, the three lone files drew smaller and went unnamed, while around `pathfind.ts` the camera stands close and they drew large enough. Neither a budget of names nor the names' collisions was the cause. At zero hops a lone file one step away is now given its name whatever its size (`namedAtRest` in `forceGraphView.ts`), dimmed as the bubbles' names are; the names' placing may still find no room for one in a frame, as for a bubble's (at the browser spec's 1280 x 800 the directory's bubble stands in front of `parity-ledger.json` and of `e2e`'s bubble). At one hop or more nothing changed.

## Zero hops as the default (the owner's word, 2026-11-27)

The owner, having seen the trial: "**0 hops is SO MUCH BETTER!** ... No matter what, this should be the new default." These four were taken from plain links that carry no hop count, each in a fresh browser context with nothing saved, so that they show what a newcomer lands on.

| Picture | Link | Lands at | Free spheres, hubs, bubbles, wires | Judged uncharitably |
| --- | --- | --- | --- | --- |
| [The directory](client-directory-plain-link.png) | `/?view=graph&dir=packages/explorer/src/client` | 0 hops, nothing saved | 3, 0, 7, 9 | The rule's picture, from a different side than the trial's: arriving at zero frames it at once, where the trial came down from one hop. From this side the `client` bubble stands in front of `e2e · 79` and `Scan root · 2`, whose skins and names are hidden behind it, and of `parity-ledger.json`'s name; the camera's side again, as with `pathfind.ts`. |
| [The hub](config-hub-file-plain-link.png) | `/?view=graph&node=packages/engine/src/config/liveDocumentationConfig.ts` | 0 hops, nothing saved | 3, 0, 6, 8 | As in the first table. |
| [`pathfind.ts`](pathfind-file-plain-link.png) | `/?view=graph&node=packages/explorer/src/client/pathfind.ts` | 0 hops, nothing saved | 3, 0, 1, 3 | As in the first table, the subject still in front of its neighbours' bubble. |
| [The Structure start](structure-start-plain-link.png) | `/?view=local&mode=3d&layout=structure` | 0 hops, nothing saved | 11, 1, 5, 17 | The start kept its children: the scan root's hub with its own eleven files, `tests · 701`, `packages · 543`, `scripts · 131` and the smaller folders as bubbles, the picture it drew at one hop. Without the guard on the start (`startHops`) it would have been the root alone. |

## The other modes at zero hops (the smallest true thing; no new behaviour)

| Picture | Free spheres, bubbles, wires | What it shows |
| --- | --- | --- |
| [Group Wrappers Off, `pathfind.ts`](off-file-0-hops.png) | 143, 0, 0 | The file, wearing the ring that says more is connected, and the dimmed seed of every other group, which Off stands at every hop count so that each group is one click away. No wire. |
| [Group Wrappers Off, the directory](off-directory-0-hops.png) | 416, 0, 727 | The directory's 276 files with the 727 wires among them, and the dimmed seeds of the other groups: what was asked about and nothing one step away. Still the web the owner disliked, since Off has no bubble to hold it. |
| [Structure, `pathfind.ts`](structure-file-0-hops.png) | 2, 0, 1 | The file and its folder's hub, which the Structure layout asks about with a file (2026-11-24), joined by its containment line. |
| [Structure, the directory](structure-directory-0-hops.png) | 0, 2, 0 | `client · 276` as one bubble, and the scan root's bubble of the other 1,105 files, since Structure stands its start with an opened directory. No wire. Since zero became the default the start keeps at least one level, so an opened directory in Structure stands as it did at one hop, the root with its children beside it. |
| [A path, `client/pathfind.ts` to `liveDocumentationConfig.ts`](path-0-hops.png) | 5, 6, 16 | The path's three files at full strength with its two wires, and the same rule around it: the bubbles and lone files one step from the path, faded behind the path. |
| [History, the history sample's `src/app/main.ts`](history-file-0-hops.png) | 5, 1, 5 | The same rule over the moment shown (step 6): the file, four lone dimmed files and `engine · 2`. |

## What the command line offers

`npm run live-docs:inspect -- --from packages/explorer/src/client` refuses a directory without `--to` or `--reachable`. `--from packages/explorer/src/client --reachable --max-depth 1 --direction both` lists the files one step away, outbound and inbound apart, one per line: the set the picture holds, but not grouped by directory at the Shell Depth and without the count each wire carries. So there is no twin of this picture on the command line yet.
