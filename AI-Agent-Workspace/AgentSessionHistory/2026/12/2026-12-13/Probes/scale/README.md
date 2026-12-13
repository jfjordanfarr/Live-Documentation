# How big is one system from the outside?

[The owner](../../2026-12-13.1.record.md#turn-17) wondered whether large systems needed more room for windows and more space underneath for dependencies. The [spacing test](../windows/README.md#light-and-spacing) counted frames on one wall. This comparison asks how much of the space a real scan would use.

On the first board [a request for equal width and height](../../../../../2025/11/2025-11-21/2025-11-21.md#L2318) was followed by [a request for more room than the viewport could fit](../../../../../2025/11/2025-11-21/2025-11-21.md#L2829). The owner wanted to leave space for connections and keep detail at the point of interest. On November 24 the owner [still wanted a roughly square arrangement](../../../../../2025/11/2025-11-24/2025-11-24.md#L404) and [asked that resizing leave it alone](../../../../../2025/11/2025-11-24/2025-11-24.md#L2185). The two needs can coexist. Only the camera reframes on resize in this study.

The [counts](counts.tsv) use the [same 20 inputs](../../Research/gate-time/readers.md) as the Linux reader run. The [comparison](census.cjs) puts each scan on its own board as a single piece. These are separate projects, some covering different parts of the same repository. We have no evidence they form an estate together. There are no wires between them.

| Example | Files | Different openings | Groups above | Dependency labels | Groups below |
| --- | ---: | ---: | ---: | ---: | ---: |
| DNN | 10,854 | 51 | 5 | 253 | 52 |
| Bitwarden | 8,810 | 1,632 | 105 | 110 | 27 |
| WebsitePanel trunk | 3,965 | 542 | 37 | 55 | 19 |

**What is a window?** For this question it is a distinct kind and name on the offered side of the board. These include tables, views and procedures as well as routes. One project can publish the same name in different places. The [board join](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L250) keeps one file as evidence. Test files are set aside. This exercise shows capacity for offers, including those with no known caller. The [Windows trip](../windows/README.md) through the estate only drills through a wall for matched calls. The count from one study cannot stand in for the other.

**What belongs underneath?** The join keeps the first manifest for each distinct label. Some labels include a version. They do not establish which packages were installed, the transitive closure, usage, or exposure. There is no SBOM import in this experiment. A configuration reference that found no match also cannot supply a package or a window.

The [facades](scene.js) group up to sixteen names at a time. Above the divide a group keeps one kind of opening, ordered by file. Below it each group keeps a single manifest. The small unfilled groups matter. DNN's 253 labels have 48 different source manifests, yielding 52 groups. Dividing the count by 16 and rounding up would yield only 16. A larger area can reflect how many different files supplied evidence as well as how many names they supplied. One group has the same area in either arrangement. Framing the whole scene changes its scale on the screen.

## What changes with distance?

[Wide](wide-1240.jpg) and [Tall](tall-1240.jpg) hold the same groups. At less than 24 screen pixels per group one lit pane stands for up to sixteen entries. Move closer to see each occupied slot. The two sizes use the same underlying positions. A selected group shows its rows in the side panel. Select one to locate its window and read the supporting path. Fit returns to that building. All scans returns to the three. The distant facades stand for the contents of the scan. They are solid markers. Use [Windows](../windows/README.md) for actual openings and interior light.

The [December 2 request](../../../../../2025/12/2025-12-02/2025-12-02.md#L197) made the underlying distinction explicit. Set aside enough virtual space for the contents, then fit the camera to a particular screen. The [owner’s response](../../../../../2025/12/2025-12-02/2025-12-02.md#L944) judged the same amount of space differently on the board and in Local.

On a desktop, [Bitwarden’s route](one-1240.jpg) is easier to place within Wide. Tall makes the contrast with [DNN’s lower floors](libraries-1240.jpg) particularly visible. On a [320 px screen](tall-320.jpg) even a full building is too small for picking individual panes. Use the [group control](routes-320.jpg) or move in first. The [manifest](manifest-320.jpg) stays visible when selecting the dependency. Long names and paths wrap and can be scrolled within the list.

[Every label and path](every.tsv) from the three inputs was retrieved through the controls in Chromium. The comparison uses the generated input tables, so it tests the grouping and retrieval, not the original scan. Across [32 layouts](look.tsv), the labels and controls stayed on screen without overlapping. Touch used emulation. The first draft had a label collision at 320 px and scrolled the whole panel away when an entry was selected.

## Repeat locally

Use a built checkout with those saved public-project scans. The scan names in the table identify the inputs used. The three selected names must match when building the comparison.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/scale
out=$(mktemp -d AI-Agent-Workspace/tmp/walls-XXXXXX)
root="$HOME/.cache/live-documentation/real-repositories/runs"
node --import tsx "$p/census.cjs" "$out" "$root"/*/scan.fpk > "$out/counts.tsv"
diff <(sort "$p/counts.tsv") <(sort "$out/counts.tsv")
node --import tsx "$p/build.cjs" "$out"
node scripts/browser-lane.mjs --label walls --max-seconds 150 -- node --import tsx "$p/look.cjs" "$out/pics"
node scripts/browser-lane.mjs --label wall-rows --max-seconds 150 -- node --import tsx "$p/every.cjs" "$out"
node scripts/browser-lane.mjs --label wall-film --max-seconds 150 -- node --import tsx "$p/film.cjs" "$out/film"
```
