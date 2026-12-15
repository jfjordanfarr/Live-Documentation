# Open either end of a crossing

[The proposal](../../Research/unification/proposal.md) · [Controlled edits and the original experiments](../../Research/relations/README.md) · [The existing Explorer trial with a moving pane](../threshold/README.md)

This is a small, offline drawing made to answer one question. Can you learn enough from one side of a crossing to predict what will happen when the other side opens, even after the scan changes?

## Start in a single room

Open `dist/OpenEnds/Inside.html`. Start with the controller in Gateway. POST is already selected. Its thin line ends at the glass. The broad light identifies the receiving file. Click the lit window.

![Inside Gateway the thin line leads from the controller to the window](Inside.jpg)

Portal now comes into view. The client’s wire reaches the same glass from outside. Try **Cards** on either side. Then **Isolate** draws each match directly between the cards. One client and two matching implementations look different at these two distances.

![The client in Portal reaches the other side of that same pane](Through.jpg)

Go back to **Inside Gateway** and **Remove POST use**. The same glass now opens the declaration alone. Check **GET** to find the route that still has a client. The [client](../../../../../../../tests/integration/programs/csharp/estate/Portal/Services/GatewayClient.cs#L24-L36) and [controller](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs#L13-L24) belong to different systems in one estate. Hiding Portal here is a choice of scope. The scan still contains both systems.

## Start with the whole crossing

Open `dist/OpenEnds/Start.html`.

1. Start with both buildings closed. Open Gateway once, leaving Portal in place. Keep watching **POST**. Open Portal, then Gateway again. Press **Isolate** to see the two file ends together.
2. Press **Remove POST use**. The client file is still there. The offer is still there. Only the wire between them should go away. Try **GET**, then **POST**.
3. Alternate **Add client** and **Add provider**. Each has two contract matches. The fork moves from one side to the other. With two providers in view, pick the lower Post row or its short branch. The upper declaration recedes. Press the POST window to see both again.
4. Open the count and pick the match to OtherController.cs. Choose **Original**. That chosen reference should go missing even though the ordinary payment wire still exists. **Back** returns to it.

## What to look at

Open Portal to its room and Gateway to its cards. The file on the left is the most precise caller this scan can name. The other end reaches a particular method.

![The wire runs from the file in Portal to the Post row on a card in Gateway](Mixed.jpg)

Remove the use. Portal still contains the file. The declaration in Gateway retains its separate branch to the window.

![The long wire has gone away and the short branch remains](Gone.jpg)

Compare the ends of the two wires. With **Add client**, both wires end on the same square.

![Two client files share a declaration](Clients.jpg)

With **Add provider**, both wires leave the same circle. Two declarations share the same named contract. There is no evidence of two executed calls.

![One client file matches two declarations](Providers.jpg)

The source of the drawing is [scene.html](scene.html). The [builder](build.mts) takes the two [recorded operations](../../Research/navigation/connections.json) and four entries of the [rescan results](../../Research/relations/sever.json). It checks that the selected GET match survives in each and takes the POST providers and contract matches from that scan. Each alternative is an independent edit of the original. No request was executed. A matched contract does not establish the deployed destination. The short branch belongs to the declaration. The two-colour line links the client file to the row that offers the operation. An old selection can go missing even while a different line remains.

This is a deliberately framed illustration of a single crossing, with fixed space for a second participant. It omits unrelated files, uses a drawn room and does not move the real 3D camera. The role colours come from the recorded dark palette. Try the existing [light and outside studies](../outside/README.md) for WebGL. Controls for opening each end separately expose the experiment. They are not a proposal to add toolbars to the Explorer. At small widths the drawing scrolls horizontally.

## Repeat

From the repository root, build both starting points. They have no network dependencies. The optional [browser check](check.mts) saves a film, stills and endpoint measurements beside the pages.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/open-ends
npx tsx "$study/build.mts"
node scripts/browser-lane.mjs --label opening-ends --max-seconds 110 -- npx tsx "$study/check.mts"
```

## The camera can hide a caller

The [owner's observation](../../2026-12-15.1.record.md#turn-53-2026-12-15t224859z) prompted a check on the real WebGL comparison. In the controller close-up, the sphere in Portal was outside the frame. The same two files occupied exactly the same 3D coordinates after changing only the camera. The Portal sphere now appears at upper right. In the guided POST visit both centres were in frame from the start. An offscreen neighbour, a deliberately one-system view and a missing second scan call for three different responses.

![Controller on arrival with the client beyond the frame](LookArrival.jpg)
![Widening the camera brings GatewayClient into the top right](LookWide.jpg)

[The two camera positions and node coordinates](scope.json) came from [this browser check](scope.mts). Rebuild the [unpinned controller](../outside/README.md) and [guided visit](../threshold/README.md) first, then run the following from the repository root.

```bash
node scripts/browser-lane.mjs --label rooms --max-seconds 140 -- npx tsx "$study/scope.mts"
```

[In the drawing](measurements.json), 19 two-system views kept the two panes in the same screen positions. The single-room view centres Gateway. Its line still reaches the glass after removal of the client use and the outward action is unavailable. The original POST and the surviving GET both open the other side. The two cards stay put as the selected row changes. A narrow touch and keyboard run checked reduced motion, a missing declaration and both ways a folded end can conceal a fork. These scripted visits check the drawing. Understanding it without instructions remains untested.
