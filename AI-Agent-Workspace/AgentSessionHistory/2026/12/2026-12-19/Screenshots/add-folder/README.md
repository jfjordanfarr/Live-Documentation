# Adding a folder after visiting 3D

Open the standalone scanner from disk. Scan Portal from the C# estate example. Switch to 3D and wait for it to draw. Add Gateway. At first the [board with both folders](first.png) appears. [Two seconds later](delayed.png), it was replaced by an empty Local Map. There were no page errors.

[First observation](first-miss.txt) and [repeat](remount.txt). The second visit counted 121 more invocations of one animation callback after its original graph had left the document. The old 3D view also still heard the release of the old canvas. The normal recovery for a real graphics failure took over the new Explorer after its two-second grace period. [The three frames](before.jpg) cover the first second, the switch and the result after five seconds.

[With cleanup](repaired.txt), the two pieces stayed visible and no callback from the old map kept repeating. The first, middle and last pictures [matched byte for byte](captures.sha256). All three show the [same board](first.png). The 3D view now stops its work, releases its renderer and removes its handlers before the old canvas goes away. The 2D key stops listening for palette changes as well. A failed attempt to add a folder leaves the first Explorer in place.

## Replay

Build the scanner first. The [script](remount.cjs) writes alongside itself. From the repository root, run the following.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Screenshots/add-folder
out=$(mktemp -d)
cp "$d/remount.cjs" "$out"
node scripts/browser-lane.mjs --label add-folder --max-seconds 66 -- node "$out/remount.cjs"
```

The script counts callback identities by reference and reports those called more than once after removal. Its window and document listener counts include the new map. It cannot establish the absence of every leak. The Playwright case in `scanner-page.spec.ts` also verifies actual context loss and checks the board after the grace period. `force-graph-context-lost.spec.ts` covers genuine loss and recovery.
