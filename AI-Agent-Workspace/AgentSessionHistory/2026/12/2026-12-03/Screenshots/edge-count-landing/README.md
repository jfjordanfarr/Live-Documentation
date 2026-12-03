# A count at the 2D frame's edge, pressed, before and after its mend

Historical: stills of 2026-12-03, taken by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2). The worktree was reset to `9f33af2ad` and carries the oracle commit and the mend on top. Every still is 1,280 by 800, JPEG at quality 90, from the suite's own browser at the end of the camera's ease.

## What was wrong

Blind testers on dbatools chose a file in the search, pressed "‹ 15" at the left edge, and were shown an empty map ([their record](../../Probes/strangers-on-code-like-theirs/README.md)).

**The cause.** The first picture's count, added on 2026-12-01, watches the scanned folder's top level. It keeps the boxes of that level's cards as they were measured on that first picture.

- A file chosen in the search with Enter lays the picture out again. The path it takes (a focus asked for) returns before the one place that measured the cards anew.
- So both the counts and a press went on using boxes where the cards no longer stood.

**Not the 2026-11-21 fault.** That one was in `cutPan`'s arithmetic, a pan along one axis to every cut card at once. It was mended before the trial merged.

**The same kind of fault as one of 2026-11-22.** That day a sign went on counting where a directory had stood before the mirror. It was mended for the mirror alone.

**The mend, at the cause** (`controller.ts`, `cut-signs.ts`):

- The cut's cards are measured again from the picture as drawn whenever it has been laid out since they were last measured. `drawConnections`, which runs after every layout, counts the layouts.
- A move's frames wait for its end.
- A press measures once more, then pans to the nearest card it then finds past its edge. The control hands back only its edge.
- How the camera travels is unchanged.

## The oracle's numbers

The oracle is `tests/e2e/cut-sign-landing.spec.ts`: the estate sample's first picture, then `PaymentsContext.cs` chosen in the search with Enter.

| | Before the mend | After |
| --- | --- | --- |
| Counts said | left 2, top 5 | equal to the drawn cards past each edge |
| Watched cards drawn past each edge | left 2, top 1, right 1, bottom 1 | the same as said |
| The top count pressed | camera `y` −500.4 → −154.1 (346 px down); the one card drawn past the top, `PaymentService/App.config`, still cut; the count then 2 with none drawn past the top | `App.config` whole in the frame |

On this repository's map, by the same road with `camera-intent.ts`:

- **Before.** "‹ 13" and "^ 3", from 16 top-level boxes measured on the first picture, where 13 are drawn now. The left press moved the camera 358 px and brought no card into view, and the count fell to 10.
- **After.** "‹ 1", "› 4", "^ 1" and "˅ 7", each what is drawn there. The left press lands on `types.ts`, whole.

## The stills

- [repo-before-1-counted.jpg](repo-before-1-counted.jpg): `camera-intent.ts` chosen in the search, before the mend. "‹ 13" at the left and "^ 3" at the top, counted from boxes measured on the first picture.
- [repo-before-2-pressed.jpg](repo-before-2-pressed.jpg): after "‹ 13" is pressed. The left half of the frame is empty, the subject has slid right, and the count now says "‹ 10" and "^ 5". This is what the testers met.
- [repo-after-1-counted.jpg](repo-after-1-counted.jpg): the same view after the mend. "‹ 1", "› 4", "^ 1" and "˅ 7" round the same card.
- [repo-after-2-pressed.jpg](repo-after-2-pressed.jpg): after "‹ 1" is pressed. `types.ts`, the card it counted, stands whole at the left of the frame, and the left count is gone.
  - The far side of the frame is empty, because the card stood far from the subject. That is the known "long flat jump" of the work item [The view frames what was asked for](../../../../../../Work/stranger-follows-a-request.md#the-view-frames-what-was-asked-for), not this fault.
- [estate-before-2-pressed.jpg](estate-before-2-pressed.jpg): the estate after its "^ 5" is pressed, before the mend. `PaymentsContext.cs` stands lower, nothing new stands whole above it, and the top still says 2.
- [estate-after-2-pressed.jpg](estate-after-2-pressed.jpg): the estate after its top count is pressed, after the mend. `App.config`, the card it counted, stands whole at the top.

## Seeing it on this repository's map

1. Open the Explorer's first picture of this repository at `/?view=local`, on the owner's preview.
2. Type `camera-intent.ts` into the search and press Enter.
3. Press the count at the left edge.

The address of a pinned file opens a fresh subject, which carries no count. So the road through the first picture is the one that shows it.
