# Can a colleague follow the same reference?

[Open the pictures](index.html) from disk, or try the [gateway crossing](http://127.0.0.1:8999/samples/estate/?s=N4IgbiBcDMA0IHcqIPYCcA2ATE8CeyAzgC5oCuAxsWWgKa4gBeRpl1dDCAtlKAA68QAa2RoUAQxzwAlsgDm44rQTi8APgAWZAEaQAdrWIA6YhT6QA9Ba3ajKPXzpcjtAB7iufDLUgAOAOzQAIwWAAqqXLR6xAASOpAU9gBm0nI0itL2IAC+8BjISRgoSNnZQA) on the local Explorer. Press the wire beside the two filenames in the panel. Switch to 3D. Send the link to another browser. From there, World Map should bring back the same connection with its specific reference marked. The other two links in the panel still open either file on its own.

The [vision](../../../../../../../docs/vision.md) uses this crossing for a reason. A person declared the tunnel. The scan matched an address in [Web.config](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Web.config) to a service in [App.config](../../../../../../../tests/integration/programs/csharp/estate/Hub/App.config). Neither tells us whether a payment travelled that way.

## What changed

| Question | What to look at |
| --- | --- |
| Can I find a dependency behind another one? | [Actual pointer hits, alternative curves and how much must move to clear the panel](board/README.md). The Inspector also lists each dependency under both pieces. |
| Can I identify one reference among many? | Compare [the parameter](pictures/parameter.jpg) and [the import](pictures/import.jpg). The former starts at `Post`, the latter at the file. In 3D the file pair shares a single line. The report identifies the selected reference. |
| Can I get a truthful partial answer? | [Staging before](../follow-a-connection/staging-settled.jpg), [staging now](pictures/staging.jpg), [unsupported starting row](pictures/environment.jpg). Read the search boxes as the question, the strip as the answer. The CLI returns the file evidence with exit 1. [Examples, measurements and limitations](routes/README.md). |
| Can I leave the path? | Open the connections outside it. [The wider neighbourhood](pictures/leave.jpg) appears. One Back press recovers the reference. |
| Can I share my place? | [The sender](pictures/address.jpg) and [a new browser](pictures/recipient.jpg) show the second step at 390 px. The step updates the current history entry. Opening the reader is a new place. |
| What if the evidence changes? | A reference is checked against the receiving scan. [A deliberately altered key](pictures/stale.jpg) gives no path strip. If a route still exists but the selected step changed, the recipient starts at the beginning. Historical file links do not supply yesterday’s symbol rows. |
| Should 2D preserve the camera view? | [Twelve real neighbourhoods](layout/README.md) with the actual wires, cards, groups and three strengths of preference for vertical order. This trial stays outside the product. |

## The two-click visit

Two fresh low-effort model sessions worked from screenshots and mouse input in the [same harness as the six earlier visits](../what-visitors-do/README.md#when-the-camera-moves-between-observations), with search hidden. They had no rationale or request to simulate a human reaction. These screens come from an intermediate build. The timing of the screenshots and the absence of the search fields can both affect what someone does.

The sender's task was the same as in the original trials. Show a colleague the gateway and hub files together, find the service address and identify which file uses which.

At 1280 × 800, the sender clicked the wire at (709, 329) and [the small button](pictures/sender.png) at (306, 751). They got [both files](pictures/pair.png), identified the service address and correctly said which file used which. In the six earlier runs the individual file links took people into a neighbourhood. The new result shows one successful discovery. It cannot estimate anyone else's chances.

The recipient had to interpret the link, identify the systems and the address, and send back a different view to help a colleague explain it.

At 390 × 800 the recipient clicked [Next](pictures/next.png) at (159, 89), found the address and the two systems, then [Fit](pictures/fit.png) at (104, 709). The cards were too small to read. After reopening the same link in a fresh window, they stepped again and pinned the address at (307, 393). [Both pins](pictures/pinned.png) survived, the path did not. They had noticed that their original Next click left the URL unchanged.

That last observation caused a change. Save the selected step within the path, including its file and row. A recipient can now [open on the address](http://127.0.0.1:8999/samples/estate/?s=N4IgbiBcDMA0IHsoG0TIDogA4EsB2msmA4gIYAuApgO6kCeA9AOqUBGAdAMYJ4BmOAc0KYAVJgC6IcfDpQQAZ3IAnAK6dyKpZRDwAXnN4AbBNR0g8cslVqMWHbn0FmsKUBcggrNeszZce-AJm8nIiIAC+0iAAHlBucgASKqwMAIJYWP6OQfAhHniU5OzknFiQDAwAFsnsPFhaALbslNGkDViGlJAAHADs0ACMDAAK9A2UeORJrBHwWrxyGJ4U3rZ+DoHCINNpGVmbOngqhoZECnQNrAiGALQF5CVY1Vd49ZTjre2dfYNYYxPkZ5bDaCTQUHA8LY4doIJTkLbpTL3YqlcpVGp1RrNT4dLo-IajC4A6aEI4nWC8UiGeSUSTwABWcRAOCgA3g7m2yV2mRBOQUcmRjzRz1qryxLTauJ6-QJ-0m01mIGoDSZLkgoAA1nIlAhSAATMwsjwCFY2AB8z0ggtRFRFmPe2MlnWlgxGcqmyUgvLB5AhFnC8EMBmMpnC4SAA) itself. The mobile check caught two more costs. A [return button](pictures/covered.jpg) covered the text it had led us to, then a restored strip said 2/2 while still showing the first button. The edge control now takes the visible card into account where there is room, and the strip scrolls to the selected step once it has a width.

The [six cold 3D openings](positions.json) placed all twelve file centres inside the canvas and clear of the measured controls. The address drew a file connection with one reference. The controller and request shared a connection with two. That check missed [a lost filename](pictures/lost.jpg) on the switch from the second step at 390 px. This is why the browser test also asks whether each name can be seen. [Both are now visible](pictures/recipient3d.jpg).

## A second handoff on this repository

I reopened the original two teaching links at 1280 × 800 in separate browsers. I gave a fresh low-effort reader [the first picture](pictures/lesson-1.jpg) and [the second](pictures/lesson-2.jpg) alongside the original question about the intended lesson, what they learned and what was unclear.

The reader identified both routes from Explorer to Engine, direct and through Generator. They also identified Scripts and Tests as users of both packages. The coloured dashes and the direction of the dependencies were unclear from the drawing alone.

On a separate question about what uses Explorer they named only Scripts and Tests, citing 276 and 515 references in that build. They omitted the imagined package. The [earlier recipients](../what-visitors-do/README.md#the-handoff) had treated it as real or missed the direct link. The whole panel and diagram changed together, and readers differ. The successful reader still relied on the panel to tell direction. In the drawing my eye goes first to the colourful declared connection. The pale dotted curve became easier to pick, especially up close. The role of the dot at its end is still hard to discover.

I then gave that reader the live first view with search hidden and asked for one concrete example of Explorer using Engine directly, a link and what to notice.

They clicked (575, 566), [scrolled 275 px](pictures/choices.png) and clicked (306, 568). They sent [this view](http://127.0.0.1:8999/?s=N4IgbiBcDMA0IHsoG0TIDogA4EsB2msmWAhgMYDWJA5gKYDOA9LQB5YA2CATrV4-VzKMy7HLTwAXRgCMECCfQlcSWRuxJ4AJvmoA6BYUzqtOgPIAzTAF0QV+AE8oIRVwCuZCa54h4ALyfmnADuPiB4TqSUNAzMbJw8fAJCImKSMnIKSipqGtp4egqhWCig4ZDY5FR0TKwc3Lz8gsKi4lKy8i7ZxnkF9KF95d1m5iAAvnYgLFClEZXRNfn4tI1ComC0ALSaCGRM1MpYABb6ffADIAAyOOsAIjsA4geHY-A8I+UYFVHVsXUJK81Um0Mp1VEN8idDF8qjFxNQlgC1pttrtGPsVMcDD5MPR7ABbWTsDbg6gISzY5z4wnE660FHoo6EPCudjsIgVZR42gSXhQq63B5PKEMw6Ecwkdj0Wg2eBBPHTbAKihOLgIEiaUI4Jy1eK8AB8cKWkEg9AQXjItBeIHYThc7k83lGoyAA) back.

They chose the line from `landingOf` in Explorer to `LiveDocGraph` in Engine and correctly singled out the `graph` parameter.

The [chosen view](pictures/chosen.png) and a [new browser with search visible](pictures/received.jpg) agree. I reopened both their original URL and the shorter one above. [The function](../../../../../../../packages/explorer/src/client/bootstrap/landing.ts) imports [this type](../../../../../../../packages/engine/src/live-docs/graph.ts) with `import type`. It does not call the type. The reader reported scrolling past test imports and waiting several seconds. The harness itself pauses three seconds to refresh the picture after a click, so this gives no estimate of product latency.

## Which name gets the space?

The first improvement at 390 px left a [harder case at 360 px](routes/README.md#keeping-the-two-filenames-in-3d). I tried giving `Web.config` first choice among names of equal priority. Across the same 6,400 translations of six pictures, this recovered all 44 missing pairs. Yet another name disappeared in 161 comparisons. Making the filenames readable can cost someone the names of the systems they belong to. That suggested looking for more places a name could fit before changing anyone's priority.

## Reproduce

From the repository root with built packages and fresh Explorer bundles, serve `dist/explorer` at port 8999. The [view codes](places.js) omit the display overrides. The shared build and these captures can differ as the repository changes. Pictures of choices made by participants are preserved observations, not scripted actions.

```bash
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference
out=AI-Agent-Workspace/tmp/follow-again
TSX_TSCONFIG_PATH=./tsconfig.base.json node --import tsx "$p/references.cjs"
node scripts/browser-lane.mjs --label follow --max-seconds 240 -- node "$p/follow.mjs" "$out"
node scripts/browser-lane.mjs --label frame --max-seconds 240 -- node "$p/frame.mjs" "$out"
```

To repeat the priority comparison against the first improvement, add this after the capture commands above.

```bash
git show 04fc75973:packages/explorer/src/client/views/forceGraphLabels.ts > "$out/slide.ts"
sed 's|a.id.localeCompare(b.id)|Number(b.id === "Gateway/Web.config") - Number(a.id === "Gateway/Web.config") \|\| a.id.localeCompare(b.id)|' "$out/slide.ts" > "$out/first.ts"
TSX_TSCONFIG_PATH=./tsconfig.base.json node --import tsx "$p/routes/edge-check.cjs" "$out/slide.ts" "$out/first.ts"
```

[Replay](follow.mjs) enters the real page and uses separate browser contexts for the recipient and the near misses. [3D measurement](frame.mjs) reads what the renderer submits to Three. [The browser tests](../../../../../../../tests/e2e/follow-reference-3d.spec.ts) exercise both the link and View Code. [The reference sweep](references.cjs) compares the board's lines against the pathfinder and the 2D drawing rules. These check agreement. [All 44 estate and 2,064 repository references matched](checked.txt). The final rebuild includes one more test import than the teaching pictures. Four repository references shared their pair of rows with another reference. The estate source files establish the expected address and the two uses of the type independently.
