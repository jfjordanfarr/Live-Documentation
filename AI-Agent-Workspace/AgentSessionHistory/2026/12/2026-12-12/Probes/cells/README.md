# Can a bag of files tell you what’s inside?

[The owner’s question](../../2026-12-12.1.record.md#turn-40) concerned a waist that might reveal the structure of a program. [Linked and Loose were the owner’s favourites](../../2026-12-12.1.record.md#turn-41). [Membranes are a promising direction](../../2026-12-12.1.record.md#turn-42). [Set aside](../../2026-12-12.1.record.md#turn-43) is a separate experiment introduced to check the answer.

Open `dist/Cells/Start.html` directly or extract `dist/Cells.zip`. Pick a group, drag to turn, scroll or pinch to zoom. Pop the skin and put it back. Arrow keys turn the focused canvas, Space lifts the skin, Home restores the initial view. The lab needs WebGL. These trials leave the shipping Explorer alone.

## Three things to try

**Go · Depot & Rosetta.** Start in Flow. [Loose](bridge.jpg) makes an uninterrupted tube between two groups. Switch to [Linked](two.jpg). The tube goes away. Select Trace split to see each program in turn. In the scan, 13 files of Depot and eight of Rosetta have 42 linked pairs altogether. No pair joins the programs. Loose joins nearby file centres into one tree because it needs something to stretch the skin over. Linked stretches over the reference pairs themselves. This matters more than how tightly the film hugs the files.

**C · Rosetta.** Keep Flow. Compare [Sphere](sphere.jpg), [Convex](convex.jpg) and [Tight](tight.jpg). Then try Linked → Trace split. Toggle between [Scan](trace.jpg) and [scip-clang](compiler.jpg). The files stay still. The highlighted paths fan out from the same file, `processor.c`. The narrowest point shifts from its right to its left. The footer keeps the original four/seven division in both views so you can compare like with like.

**Rust · Stockroom.** Try Structure. [Tight](rust-close.jpg) suggests several arms, with wires in open air. [Linked](rust-linked.jpg) fills in much of that space. Now return to [Flow](rust.jpg). This group has 24 of the 28 possible unordered pairs between eight files. Packing alone can imply a division even in a densely connected group.

My choice to take forward is Flow with Linked. I would keep Loose for comparison. The volume between files can make a shape recognizable at a distance. The danger is that an unbroken surface also suggests an unbroken chain of references. Even Linked has that problem when unrelated groups sit too close together. Among the 24 files under Explorer’s panels folder the scan has five groups of sizes 9, 6, 6, 2 and 1. With the same wires under Structure the Linked surface has just two parts.

## What the C shape found

[The implementation](../../../../../../../tests/integration/programs/c/rosetta/src/processor.c#L6) includes both `processor.h` and `helpers.h`. Counting local includes directly from the eleven files gives the same 15 file pairs as the scan. The [compiler index](../../../../../../../tests/integration/programs/c/rosetta/expected/compiler-edges.json) has 30 directed edges, 27 pairs without regard to direction, including all 15. A [test invokes run_processor](../../../../../../../tests/integration/programs/c/rosetta/src/test_processor.c#L38) across the division. The two counts answer different questions.

The single pair from `processor.c` to `processor.h` separates four files from seven in the include graph if we remove it. Of the 330 possible divisions of those sizes this is the only one with just one crossing. In the compiler index seven pairs cross it. Only five of 330 divisions have seven or fewer. That comparison is descriptive. The scan informed the placement, the opening angle and our choice to inspect this program.

**Every one of the seven compiler pairs across that division involves the same file.** In graph terminology `processor.c` is an *articulation point*. Removing the vertex separates the graph. That can remain true when no single edge is a bridge.

| Temporarily omit | Local includes | Compiler references |
| --- | --- | --- |
| `processor.c` | [7 + 3](scan-omit-c.jpg) | [7 + 3](compiler-omit-c.jpg) |
| `processor.h` | [6 + 4](scan-omit-h.jpg) | [10 stay together](compiler-omit-h.jpg) |

[Independent calculation](split.py) · [File lists, crossings and all divisions](split.txt)

To repeat, choose Linked, select the file below the map and press **Set aside**. Switch wire sources. Restore it or choose another file. This is a question about the displayed graph. We temporarily remove that file and the pairs touching it from the picture, leaving the other positions, camera and radii intact. Linked redraws around what remains. The geometric skins lift away. The files on disk and the scan remain intact. The exercise says nothing about whether the program could compile or run after a deletion.

The [October 3 alternatives](../../../../10/2026-10-03/2026-10-03.1.record.md#L63) included hiding a required neighbour. [The owner chose](../../../../10/2026-10-03/2026-10-03.1.record.md#L79) to keep the needed symbols visible when a pin is released. [November 1](../../../../11/2026-11-01/2026-11-01.1.record.md#L574) makes a similar qualification. Close and unpin should still respect the needs of other pins. A hypothetical removal would need to be an explicit, visible and reversible choice.

## What changed on opening

The [November 5 study](../../../../11/2026-11-05/Screenshots/group-wrappers/README.md#L47) describes the flat faces of the old wrapper. The [November 6 objection](../../../../11/2026-11-06/2026-11-06.1.record.md#L255) was that the contents differed too much from what emerged. [Starting with the leaves](../../../../11/2026-11-06/2026-11-06.1.record.md#L485) won [the Rosetta comparison](../../../../11/2026-11-06/2026-11-06.1.record.md#L1005). [Later crowding](../../../../11/2026-11-25/2026-11-25.1.record.md#L535) remained a problem.

Here Pop removes only the skin. Selecting a file lights its neighbours, then Enter frames them at the same bearing. The [first 390 px close-up](before.jpg) enlarged one file until both ends disappeared. [Framing the direct neighbours](390-inside.jpg) also tells you which two headers the file includes. This is the same rule used on [the World Map](../journeys/README.md#the-camera-rule). At 320 × 640 all three bodies fit but [one name disappeared](early-320.jpg). Allowing it to slide just past the nearby sphere while still spanning its own centre [recovers the name](320-inside.jpg).

[Browser checks](check.cjs) · [Reversible file comparison](aside.cjs) · [Recorded motion and framing](visits.json)

The sweeps select all 79 files of the six Flow scenes at three widths. At the home bearing all 921 spheres required by the 237 selections fit inside the canvas, including the selected file. None of those selected centres lay behind another sphere. Back restored the original view. The file centres stayed within 0.01 px of their starting positions across 767 samples of opening, wire changes, shape changes and tracing. This measures geometric visibility at one angle. Only a few filenames can be lit at a time. At other angles files can hide one another. A successful fit says little about reading the names in a dense group.

## What the numbers measure

[The build](build.cjs) reads the two stored scans embedded in the [earlier brief](../path-choices/README.md) and calls the Explorer’s actual layout solver on each selected set of files. Each line represents one pair in that set, even where the pair has several references or a reference each way. Each group excludes outside files. A separate project file, for example, may use another project elsewhere. The controls and rendering are a standalone comparison.

- **Flow** and **Structure** use native file positions with directory hubs hidden. [The experiment](form.mjs) rotates the long axis towards horizontal, tries 72 angles around it for a clear view and enlarges file radii together within the available space. The opening angle can favour a known division. **Spread** moves disconnected groups or the halves of a bridge apart by 1.15 typical nearest-neighbour distances each. Its strong shapes reflect an explicit choice.
- **Sphere** encloses the group. **Convex** stretches over the outermost points. **Loose** and **Tight** blend padded spheres with tubes along a minimum spanning tree of the centres. **Linked** uses the actual pairs instead of the tree. A 72 × 72 × 72 field becomes triangles via marching cubes. In the tables `close` means Tight. A compiler surface uses the compiler’s pairs in Linked and keeps the same file positions.
- [Geometry check](geometry.mjs) · [93 surfaces](geometry.tsv). For each file centre the sum of signed solid angles checks that it is inside. The nearest triangle clears the radius. All 1,218 file appearances passed. Counting triangles joined at vertices to six decimal places gives as many skin parts as connected groups on these six scanned Flow scenes and on Spread. Under Structure the panels, Hub and Portal examples each merge separate groups. Surface counts can also include a cavity.
- [Layout changes](travel.tsv). Straight interpolation produced interpenetrating spheres in 22 of 36 directed changes. A few passes separating approaching pairs during travel reduced that to zero at the 121 sampled instants per change. The film fades before the files move. The test measures 3D intersection, not overlap in projection.
- [Silhouette reader](waist.mjs) · [2,232 perspective views](waist.tsv) · [1,116 parallel projections](flat.tsv). Sample the mesh at 192 vertical slices, every 15° of rotation, with the landscape camera or no perspective. Use the deepest dip with at least two file centres on each side. Compare its height to the smaller of the tallest shoulders on either side. A gap gives 100%. This is a way to locate a dip. It does not establish that a person will notice it.

| Home view, Flow unless indicated | Narrowing | Pairs across that slice |
| --- | ---: | ---: |
| C · Loose | 51.1% | 1 scanned, 7 compiler |
| C · Tight | 77.3% | 1 scanned, 7 compiler |
| C · Linked using scan | 49.9% | 1 scanned, 7 compiler |
| C · Linked using compiler | 42.5% | 1 scanned, 2 compiler |
| Go · Loose | 83.1% | 0 |
| Go · Linked | gap | 0 |
| Rust · Structure · Tight | 57.6% | 11 |
| Rust · Structure · Linked | 0% | no dip |

Taking 20% simply as a reporting threshold, C in Flow with Loose has 17 dips that deep in 24 views. Sixteen separate the same 4 and 7. Tight has 21 such dips and only 14 match. Spread with Loose has 19 and all match, at the cost of deliberately pulling the halves apart. Sphere and Convex show no qualifying dip. The initial parallel projection gave the earlier 59% Rust reading. The perspective view above is what the desktop reader sees.

## Through the window

The [Payments trial](../journeys/README.md#what-is-inside-before-i-enter) uses the same Linked surface through the opening in the wall. It leaves the interior positions alone and fits the skin to the opening before names take over. Compare the moving view with [the Portal still](../journeys/skins/1280-uses.jpg).

The [current outer hull](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L124) assumes convexity in [its wire calculation](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L242). Nested bags are spherical. The study neither replaces those calculations nor tests intersecting nested bags at repository scale. A production version will need to keep openings and wire ends on the actual surface and control the cost of generating many groups.

## Repeat

Use the checkout at `5cbc4f1d9` for the Explorer sources and the earlier Repository and Estate pages in `dist/Branches`. The probes in this folder are later additions. Keep them available when reproducing.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/cells
out=AI-Agent-Workspace/tmp/cells-review
mkdir -p "$out"
export TSX_TSCONFIG_PATH=./tsconfig.base.json
CELL_DATA_OUT="$out/files.json" node --import tsx "$study/build.cjs" dist/Branches dist/Cells/Start.html
python3 "$study/split.py" > "$out/split.txt"
node "$study/geometry.mjs" "$out/files.json" "$out/geometry.tsv" "$out/travel.tsv"
node "$study/waist.mjs" "$out/files.json" > "$out/waist.tsv"
node "$study/waist.mjs" "$out/files.json" flat > "$out/flat.tsv"
for test in check aside; do
  node scripts/browser-lane.mjs --label "cells-$test" --max-seconds 300 -- node --import tsx "$study/$test.cjs" dist/Cells/Start.html "$out/$test" 320,390,1280
done
(cd dist && zip -q Cells.zip Cells/Start.html)
```
