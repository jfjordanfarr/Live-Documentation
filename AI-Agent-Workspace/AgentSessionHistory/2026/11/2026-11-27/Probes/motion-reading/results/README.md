# Can this model line read motion from frames? The blind trial's result

Historical: scored by root on 2026-11-27 for [Turn 1 of the day's record](../../../2026-11-27.1.record.md#turn-1), where the owner asked whether motion questions should go to another model. The clips are in [clips](../clips/README.md), what was planted in [the key](../key/README.md) and `key/key.json`, and each judge's verdicts beside this file as it wrote them.

## What was done

A builder captured sixteen real transitions of the Explorer as sixteen frames each, with the page's clock stepped by hand so that every frame's time is known. Nine clips carry one planted fault and seven are untouched; each kind of transition that carries a plant has an untouched clip of its own kind. Two judges that had never seen the key, working from a copy of the clips alone, said for each clip whether a designer would call something wrong, where, and what. They could crop and enlarge frames; they could not measure positions or difference images. One judge was Fable 5.2 and one Opus 5.5, both at extra-high effort. Root scored them against the key.

## The score

| | Fable 5.2 | Opus 5.5 |
| --- | --- | --- |
| Planted clips called faulty | 7 of 9 | 9 of 9 |
| Of those, the planted fault itself named, with its frames | 7 of 7 | 7 of 9 |
| Untouched clips called clean | 6 of 7 | 7 of 7 |

By plant:

| Clip | Planted | How plain | Fable 5.2 | Opus 5.5 |
| --- | --- | --- | --- | --- |
| `c-0d09` | The finished map shown for one frame mid-transition | obvious | named | named |
| `c-20f5` | One card held still, then jumped 254 px | obvious | named | named |
| `c-c796` | The history ring red for one frame | obvious | named | named |
| `c-3078` | One card turning 192 ms behind the rest | moderate | named | named |
| `c-9592` | File names hidden, then all shown in one frame | moderate | named | named |
| `c-d68e` | The camera stalled 256 ms, then jumped | moderate | named | named |
| `c-8565` | One card dipping 16 px and returning | moderate | not seen | not seen; called faulty for a real wire snap |
| `c-466e` | The move's easing made linear | subtle | named | not seen; called faulty for a real wire drawn over the card |
| `c-7e1a` | A label moved 10 px after the picture came to rest | subtle | seen and described, but called clean | named |

The one untouched clip called faulty, `c-e790` by Fable 5.2, was called for something real that Opus 5.5 also wrote down and that root then checked: see the third fault below.

Root's own look, at three contact sheets only and before opening the key (`c-466e`, `c-d2de`, `c-c488`), named no plant, and one of the three carried one. The judges opened full frames, cropped, and compared each clip with its sibling; both said the comparison did most of the work.

## What it says

- **Events are read reliably.** A flash, a pop, a jump, a stall, a thing out of step or arriving late: all six such plants were named by both judges, with the right frames, and with one false alarm in fourteen clean calls.
- **Curves are not.** A 16 px dip and return was seen by neither. A linear ease and a 10 px shift were each called by one judge only. The capture builder said the same of its own eye, and confirmed those three from logged positions.
- **So the method for this model line is frames for events and numbers for curves**: contact sheets and full frames, with an untouched sibling to compare against, for what appears, vanishes, jumps or stalls; logged positions per frame for easing, overshoot, wobble and where a thing ends.
- **Feel was not tested and should not be claimed.** Whether a transition is pleasant, too fast or too busy is not in sixteen stills 32 to 160 ms apart.
- **No gap between the two lines showed here.** Sixteen clips and one judge of each are too few to say more, and nothing here can tell which model answered the Opus route.

## What weakens it

Sixteen clips. One maker's models as judges, and a builder of the same maker choosing the plants. Every planted clip had a clean sibling, which a real review often will not. Times were stamped on every frame. The page ran on a stepped clock, so slow-machine effects are absent.

## Real faults the judges found that nobody planted

Each was written down by at least one judge. The first three are not in the key; root looked at the frames for the first and third.

1. **A wire is drawn across the subject card's text while the map rearranges.** `c-466e`, frames 3 to 6 (96 to 240 ms): the wire to `pipeline.test.ts` runs through the description of `main.ts`. Both judges; root saw it in frame 4.
2. **A card that unfolds its rows grows in one frame and stands outside its directory's box until the box catches up.** `c-8565`, frames 2 to about 12; folding leaves an empty band the same way. Both judges.
3. **Folding does not undo unfolding.** After `−2 unconnected` the map keeps the arrangement the unfolded card made: `c-e790`'s last frame differs from `c-8565`'s first, the same card folded, in where the Contracts column, `GatewaySettings.cs` and the Wcf box stand and in a wire's route. Both judges; root compared the two frames. Whether the map is meant to return is the owner's rule that interactions be reversible; not investigated.
4. A wire changes route in one frame at an unfold (`c-8565`, frame 2). Both judges.
5. A newly pinned row is hidden for a frame by the row sliding over it, and the subject card ends with its top edge under the top bar (`c-d2de`). Fable 5.2, and root's own look.
6. Already in the key as the product as built: amber wires for about 100 ms after a pin press, wires drawn broken in mid-move, doubled names for one frame at the look's cross-fade, and the cut between the transition's picture and the live 3D picture.
