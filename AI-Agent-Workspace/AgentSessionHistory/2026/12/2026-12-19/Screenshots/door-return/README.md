# Back to the question about a payment

In the Payments estate sample, start on the World Map and use the default arrival setting. At 1366 × 768, show connections (708,727), point to the door (407,245), press, then open Get (124,726). Take Back (29,25) and Forward (61,25). A white ring marks the pointer and fills on the downstroke. The hand waits 95 ms before releasing.

| Visit | Before | After |
| --- | --- | --- |
| The open GET door | [Gateway](gateway.jpg) | [Gateway](gateway-kept.jpg) |
| Get in the controller | [Local Map](symbol.jpg) | [Local Map](symbol-kept.jpg) |
| Back | [Whole estate, 0 pins](back.jpg) | [Same door, panel and pin](back-kept.jpg) |
| Motion | [Frames](steps-before.jpg) | [Frames](steps-after.jpg) |

The board unpinned the door before recording the move into the file. That rewrote the place the person expected Back to recover. Recording the departure before releasing the pin keeps that entry. On the way down there is one file pin, `Gateway/Controllers/PaymentsController.cs#Get`. [Forward](forward-kept.jpg) returns to that same pin. Both restored addresses were byte-for-byte identical to the places we left. Chromium played the 16.36 s recording with 406 frame callbacks and no reported frame drops. This checks the visible return on one screen, without asserting a particular camera pose for every entry.

Following the same operation from the [system’s list of offers](offers/README.md) exposed another loss. Restoring the system pin left the list folded and the keyboard had nowhere to return to. The page remembers the departure link and scroll for the return to that history entry. A colleague opening the shared view gets the selected system with the list closed.

## Repeat

Build the test bundles and serve `dist/explorer` on loopback first. The [walk](walk.mjs) takes the World Map question from the repository README. Run from the checkout root. The paired history checks in `tests/e2e/way-down.spec.ts` cover the links, pins and entry count.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Screenshots/door-return
node scripts/browser-lane.mjs --label payment --max-seconds 60 -- node --import tsx "$d/walk.mjs" http://127.0.0.1:18741 "$(mktemp -d)"
```
