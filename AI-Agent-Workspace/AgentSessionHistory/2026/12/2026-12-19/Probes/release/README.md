# December 19 local release candidate

Verified product and tests at `e75a76d19f098a6c2dae8b61de9cb3c029bb9b88` in the Linux devcontainer. Node 26.13.1, npm 11.21.1, Chromium with hardware WebGL. The candidate is ready for local review. A new Windows result and an owner decision about versioning and distribution are still outstanding.

## Open the actual files

Extract `dist/Live-Documentation-2026-12-19.zip` and open `Release-Ready/Open.html`. The index and film are review aids. Each of the three product HTML files works on its own. The repository map is a read-only snapshot with the authored board, 2,104 files, 71 documents and no history. The archive also contains a read-only two-file project, a blank scanner with eight grammars and the offline npm package. No public version was assigned.

ZIP SHA-256 `08fc58941c49e5d91f24be02f338702aa55424a5963bdb4ca249eac387c99b0f`. [Individual file hashes](SHA256SUMS) cover all eight payloads. Extracting into a new directory with spaces, checking the hashes and clicking all five index entries in Chromium reached the expected 27 cards, 54 cards, [World Map](board-open.png), two cards and folder input. Neither those visits nor the separate scan, save and reopen walk issued an HTTP request or raised a page error.

## What a person sees

Start on **Client folder** at 1366 × 768. [My first press](first-miss.png) at (446, 728), the Fit position in the served build, missed. Read-only chrome puts Fit at (470, 728). The repeat checked the camera scale before and after pressing. [Fit](folder-fit.png) took the scale from 1 to 0.495586. All 27 file names and nine folder names are visible.

Move over `palette.ts`, then press its body and move away. [The preview holds](leave.png). The three lines remain but the pin tray still contains only the folder. Roll closer and use the pin itself. Repeat on `dom.ts`. Click empty space. [Both sets of connections remain](all.png). Fitting [the two pinned files](pins-fit.png) takes the scale down to 0.139674. The expansion to 46 then 54 cards makes scanning neighbours much harder. Several filenames begin with the same few letters. Removing the two files in the tray brings [the folder back](home.png) to 0.495586 without another press on Fit.

The [final film](Pin-and-return.webm) records that file from disk. [Stepped playback](playback.jpg) covers 31 seconds, with 769 video frame callbacks in Chromium and zero reported dropped playback frames. [At 13 and 15 seconds](transitions.jpg) the map dims briefly as the pins change. Playback statistics say nothing about the speed of the original interaction. The white ring identifies the pointer and fills during a 95 ms press.

[Pointer coordinates and measurements](points.txt) record each intended target and the resulting tray count, card count, file wires and scale. [Direct arrivals](arrivals.txt) used the installed CLI's [folder](folder.txt) and [two-file](pins.txt) codes. Both resolved against scan `bfc9d5b0` with no missing or ambiguous addresses. Opening a view code does not promise a particular camera scale.

## Verification and limits

- [Gate results](results.txt) include the full non-browser check in 404.5 s and all three browser passes in 2,008.9 s. All 447 Vitest files passed, with 6,582 successes, 40 recorded expected failures and one platform skip. Chromium passed 624 DOM, 434 WebGL/history and 15 isolated cases. The same folder scenario was inapplicable on seven Rosetta maps. No unexpected failures remained.
- A fast second Enter could replace the previous Reader entry before a zero-delay timer ran. An actual failure in the full suite went back to the map and then out of the page. Six isolated repetitions behaved correctly. The [controlled replay](reader.cjs) keeps zero-delay callbacks queued for 900 ms to exercise the other ordering. [Before](before.txt), both instant and 95 ms presses replaced entry one. [After](after.txt), entry two is new and Back returns to GatewayClient.cs. Unit tests also cover pointer input.
- The CLI leaves an omitted connection preference to the reader. A reshared map records the choices actually displayed. Thirteen browser cases previously expected their serialized forms to be identical. The checks now verify the toolbar and both forms, including an explicit default against a contrary saved setting.
- The [installed package procedure](../installed-cli/README.md) ran again with an empty cache, offline and without install scripts. The 43-file archive contained all 40 relative references from its six Markdown files. In the two-file example, the import is established but the caller inside `receipt` remains unconfirmed. All 40 expected failures concern known C# analysis limitations, including [procedure discovery](../../../2026-12-03/Probes/csharp-to-procedures/README.md).
- The Linux skip exercises an actual Windows executable. Three Windows fixture failures on the previous main were addressed locally. Only the owner pushes. No successful Windows run on this tree is claimed.
- [Software WebGL](../weak-machine/README.md) can still stall for seconds in large scenes. [Wheel measurements](../map-details/audit/README.md) include a 204 ms gap against a 200 ms aim. [Printing](../printing/README.md) was verified through Chromium PDFs. A large office print still has sparse sheets. The checks include [keyboard navigation](../keyboard/README.md) and [returning to a specific door](../../Screenshots/door-return/README.md), without claiming formal accessibility conformance.

## Repeat

From the verified checkout run `npm run safe:commit`, then `npm run e2e:bundles`, then the browser gate below. The [installation script](../installed-cli/accept.sh) prints the path to the scratch installation. Use its `tools/node_modules/.bin/live-documentation` in the checkout to pack the repository map with the flags below. Further source changes can change the scan and view codes.

```bash
node scripts/browser-lane.mjs --label gate --max-seconds 5400 -- node scripts/e2e-passes.mjs
live-documentation pack --workspace . --from-stored-form .live-documentation/scan.fpk \
  --single-file dist/Release-Ready/Live-Documentation.html --read-only --board board.md --history none
live-documentation link --open packages/explorer/src/client --layout structure \
  --tests hidden --connections hidden --view-code > dist/Release-Ready/folder.txt
live-documentation link --open packages/explorer/src/client --layout structure \
  --tests hidden --connections hidden --view-code --pin packages/explorer/src/client/palette.ts \
  --pin packages/explorer/src/client/dom.ts > dist/Release-Ready/pins.txt
live-documentation inspect --view --json < dist/Release-Ready/pins.txt
```

With the distributed folder in place, [replay the mouse walk](walk.mjs) from the checkout. For the last command serve the test bundles from `dist/explorer` at the loopback address shown.

```bash
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/release
node scripts/browser-lane.mjs --label offline-map --max-seconds 150 -- node "$probe/walk.mjs" "$(mktemp -d)"
node scripts/browser-lane.mjs --label reader --max-seconds 120 -- node --import tsx "$probe/reader.cjs" http://127.0.0.1:18741
```
