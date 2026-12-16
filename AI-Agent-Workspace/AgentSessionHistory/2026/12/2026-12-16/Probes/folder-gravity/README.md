# A weak pull between files that share a folder, measured without a browser

A read-only measurement, 2026-12-16. No product file was changed: the pull is added to the shipped 3D field in memory.

## The question

The owner, the same day: there could be "a set of forces which attempt to minimize the differences between 'Structure' and 'Flow''s representations, or put another way, forces which attempt to break distance ties", the first of them "common directory membership (brings two nodes with common directory bounds closer together, with a stronger force for more common directories that they are contained within)".

The team agreed to try it only as a weak tie-breaker: strengths 0, 0.005 and 0.02, no pull between files of separate connected groups, and no file feeling more than 0.02 in all. In Phase 2 I set the test it had to pass: the median distance a file moves when Structure is switched to Flow must fall clearly, and wire length must not rise by more than a few percent.

## What was run

- **The pull.** The same one the visual prototype stages. Inside one connected group of the Flow picture, every folder level that two or more files share pulls each of them toward the mean place of the files it holds. The strength is split evenly over the levels, so the file under the most shared levels feels the stated strength in all.
- **The pictures.** Each scan's whole Flow picture as loose files, eased with the shipped field, start placement, motion and default tuning, by the page's rule for a layout switch: Structure eased to rest; Flow let go from where Structure left each file, held once calm, ended when still.
- **What this is not.** Not the picture a person sees on opening the page: no folder shells, no reveal in pieces, no related documents. It is a controlled comparison between strengths, everything else equal.
- **Runs.** Three runs at each strength (five on the estate), started a quarter of a radius apart, to show how much of a difference is the arrangement's own chance. The spread between such runs was small everywhere (a few units).
- **The scans.** The estate sample (93 files); this repository's working files of the day (2,020 files); DNN Platform's core library folder at `9bc6b06f` (1,413 files, C#).

## What was measured

| | Strength | Median move, Structure to Flow | Mean wire length | Nearest file is wired to it | Nearest is unwired, same folder | Nearest is unwired, other folder | Of a file's five nearest, were among its five in Structure | Of its five nearest, share its folder | Unwired pairs within the skin's reach |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Estate** | 0 | 491.7 | 293.2 | 21 | 37 | 35 | 39.9% | 30.6% | 0 |
| 93 files | 0.005 | 480.7 | 292.4 | 23 | 35 | 35 | 39.4% | 30.2% | 0 |
| | 0.02 | 466.1 | 290.1 | 24 | 41 | 28 | 40.4% | 31.0% | 0 |
| **This repository** | 0 | 2,976.0 | 455.4 | 814 | 665 | 541 | 22.2% | 49.1% | 13 |
| 2,020 files | 0.005 | 2,940.1 | 450.3 | 813 | 698 | 509 | 22.3% | 49.6% | 14 |
| | 0.02 | 2,985.1 | 438.3 | 779 | 722 | 519 | 22.4% | 50.0% | 20 |
| **DNN library** | 0 | 2,910.6 | 715.1 | 324 | 324 | 765 | 14.6% | 30.0% | 11 |
| 1,413 files | 0.005 | 2,886.1 | 711.8 | 328 | 329 | 756 | 14.8% | 30.4% | 9 |
| | 0.02 | 2,867.4 | 700.7 | 346 | 347 | 720 | 15.2% | 31.6% | 8 |

Distances are in layout units; a file's radius is about 6. The pictures are 2,640, 14,345 and 11,348 units across. In Structure itself, 64%, 79% and 90% of a file's five nearest share its folder.

## What the numbers say

1. **Structure and Flow are far apart, and the pull does not close the gap.** Switching layouts moves the median file about a fifth to a quarter of the picture's width (19%, 21%, 26%). At the agreed cap that changes by −5% on the estate, −1.5% on the DNN library and +0.3% on this repository. On this repository the change is smaller than how far a picture already counted as still creeps when it is simply eased again (a median of 46 units).
2. **Who stands around a file barely changes.** The share of a file's Structure neighbours that are still its neighbours in Flow moves by half a point or less. The share of neighbours from its own folder rises by about one point, against 64% to 90% in Structure.
3. **It does break some ties.** Files whose nearest file is neither wired to them nor from their folder fall by 20% on the estate (35 to 28), 4% on this repository (541 to 519) and 6% on the DNN library (765 to 720). This is the one thing the pull visibly does.
4. **On this repository it also costs a little.** 35 fewer files (4%) have a file they are wired to as their nearest. On the other two scans that number rose.
5. **Wires get shorter, not longer:** −1%, −4%, −2%. The Phase 2 worry did not happen.
6. **It is not free of the false-nearness risk.** The skin joins two unlinked files once their centres are within about 4.9 radii (read from `forceGraphMembraneSdf.ts`, not drawn here). On this repository unlinked pairs that close went from 13 to 20. On the other two scans they did not rise.
7. **It did not slow the easing.** Ticks to rest went 540, 456, 480 on this repository and 759, 505, 373 on the DNN library.

## Hiding a kind of file

The owner's test for a tie-break, 2026-10-31: prefer the arrangement that surprises least "by toggling on and off other file types".

From each Flow picture at rest, the files of one Display switch were hidden and the picture eased again, held from where it stood. On this repository, hiding its 634 tests moved the 1,386 files that stay by a median of 467 units with no pull, 465 at 0.005 and 470 at 0.02: about 3% of the picture each time. The pull neither helps nor hurts.

**"Folder centres computed from all files regardless of Display switches" cannot be built as worded.** A centre is a mean of places, and a hidden file has no place. Two things can be built: which folder levels exist and how strong each is can be fixed once from every file of the scan, or taken from the files shown. I ran both. They gave the same number to the first decimal at both strengths. The centre itself necessarily moves when members are hidden.

The toggle here is a simplification: held from where the files stood by the ordinary tether, not the page's own choreography of a stronger staying tether and a glide.

## Would a stronger pull do it?

Outside the agreed strengths, to see whether the cap is what limits the effect. One to three runs each.

| | Strength | Median move | Mean wire | Nearest is wired | Folder-mates among five nearest | Unwired pairs within skin reach |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Estate | 0.1 | 446.2 (−9%) | 284.2 | 23 | 31.5% | 0 |
| | 0.5 | 395.5 (−20%) | 279.7 | 21 | 34.4% | 5 |
| DNN library | 0.1 | 2,831.8 (−3%) | 669.3 | 324 | 32.7% | 17 |
| | 0.5 | 2,699.0 (−7%) | 623.9 | 264 | 38.1% | 37 |

At twenty-five times the cap, Flow is still far from Structure (folder-mates 34% against 64%, and 38% against 90%). By then 60 fewer DNN files have a wired file as their nearest, and unlinked pairs within the skin's reach have gone from 11 to 37. Closeness to Structure cannot be bought with this force without paying in files that look related and are not.

## Verdict against the test

- Wire length did not rise. That half passes.
- The median move fell 5% on a 93-file sample, 1.5% on one mid-sized folder and not at all on the other. That is not "clearly". **As a force that brings Flow toward Structure, at the agreed strengths, it fails the test I set.**
- As a tie-breaker in the narrow sense, it has one small measurable effect (item 3). Whether a few percent fewer unexplained neighbours makes a picture read better is not something these numbers can say. The matched pictures can, and they should be judged knowing that the positions differ by this little.

From the numbers alone I would not add the force for the aim it was proposed for.

## What this does not cover

- Folder shells, which are what a whole scan shows on the page. A shell already gathers a folder's files; the pull acts on loose files only.
- Any picture. Nothing was drawn or looked at.
- DNN Platform whole (10,854 files). One easing of that many loose spheres takes several minutes; the core library stands in for it.
- The way back. Returning to Structure from Flow left the median file about as far from where it began as the switch to Flow had taken it (3,270 units on this repository with no pull). This probe lets the folder hubs enter anew on the way back, which the page may not, so I report it as seen and not explained.

## To run it again

```bash
npx tsx --tsconfig ./tsconfig.base.json folder-pull.mts <scan.fpk> <out.json> [--replicates 3] [--hide tests] [--gains 0,0.1,0.5]
```

This repository took 17 minutes for the full set and the DNN library 8.5. Every number above is in the result files beside this one: [estate](estate.result.json), [this repository](this-repository.result.json), [DNN library](dnn-library.result.json), and the stronger pulls for the [estate](estate.stronger.result.json) and the [DNN library](dnn-library.stronger.result.json).
