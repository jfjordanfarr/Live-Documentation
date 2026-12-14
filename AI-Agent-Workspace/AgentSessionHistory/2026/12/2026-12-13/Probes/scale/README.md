# How big is one system from the outside?

[The owner](../../2026-12-13.1.record.md#turn-17) wondered whether large systems needed more room for windows and more space underneath for dependencies. The [spacing test](../windows/README.md#light-and-spacing) counted frames on one wall. This comparison asks how much of the space a real scan would use.

On the first board [a request for equal width and height](../../../../../2025/11/2025-11-21/2025-11-21.md#L2318) was followed by [a request for more room than the viewport could fit](../../../../../2025/11/2025-11-21/2025-11-21.md#L2829). The owner wanted to leave space for connections and keep detail at the point of interest. On November 24 the owner [still wanted a roughly square arrangement](../../../../../2025/11/2025-11-24/2025-11-24.md#L404) and [asked that resizing leave it alone](../../../../../2025/11/2025-11-24/2025-11-24.md#L2185). The two needs can coexist. Only the camera reframes on resize in this study.

**Correction, December 14 UTC.** The original Scale and Sky studies below include a withheld DNN path counted as a dependency. [Checking each manifest](evidence/README.md) gives **252 labels and 1,026 pairs for DNN**, 1,543 pairs across all three. The omission remains visible on its file. The [new comparison](orbit/README.md) uses the corrected counts. The old measurements and pictures remain here for comparison.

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

## Which files mention a dependency?

A [comparison of the same joins](manifests.cjs) puts one manifest at a time through the board reader. Each label's first path agreed with the single-system join. Additional paths are common.

| Scan | Different labels | Files represented by the first path | Files with a declaration | Distinct pairs of file and label |
| --- | ---: | ---: | ---: | ---: |
| DNN | 253 | 48 | 85 | 1,027 |
| Bitwarden | 110 | 25 | 29 | 133 |
| WebsitePanel | 55 | 19 | 69 | 384 |

[By file](by-file.tsv), DNN would need 108 lower groups instead of 52 if every occurrence occupied its own slot. The study keeps one slot per label. Select **Declared**, pick an entry and expand the list of other files. For instance, [System.Web](dnn-platform-1240.jpg) has 50 sources and [System](websitepanel-trunk-320.jpg) has 69. [The replay](sources.cjs) recovered all 1,544 distinct pairs in their expected order at widths 1,240 and 320. The open list scrolls inside the panel. On narrow screens the name can scroll out of sight when you open the list.

## What can we follow?

A [board authored by a person](../../../../10/2026-10-09/2026-10-09.1.record.md#L462) can put a database in a room of its own. We tried that on two of the scans. Each time one piece owns the named database folder and one owns the remaining files. We supplied no wire or service names. These boundaries are examples. The folders alone cannot establish what runs where.

| Folder | Files in it | Distinct offers | Also offered outside | Named matches into it |
| --- | ---: | ---: | ---: | ---: |
| Bitwarden `src/Sql` | 786 | 784 | 783 | 0 |
| WebsitePanel Trunk `Database` | 2 | 489 | 0 | 207 |

[The joins](matched.tsv) count distinct offers by kind and name. The Bitwarden solution links to the database project as a file. The ambiguity is real. Other files including dated migrations also create almost all the same names. The [hand-checked calls](../../../../../../../scripts/real-repositories/expectations/bitwarden-whole.lines.json#L5) show why zero resolved crossings cannot mean nobody calls the procedures. The [previous trial](../../../2026-12-04/Probes/sql-database-bounds/README.md#L354) also shows why automatically taking the database project as authoritative can cross products.

WebsitePanel has 373 distinct procedures in one script. Two C# files account for all **199 procedure wires**. [A separate check](matched.cjs) extracted literal strings after `CommandType.StoredProcedure` in those files and names after `CREATE PROC[EDURE]` in the install script. It ignored case and a leading dbo qualification. The 69 distinct pairs involving DataProvider and 130 involving EcommerceProvider agree exactly with the board. For example, [the C# call](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Sources/WebsitePanel.EnterpriseServer/Code/Data/DataProvider.cs#L2087-L2096) and [the matching definition](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Database/install_db.sql#L2372-L2378) name AddExchangeAccountEmailAddress with the same two parameters.

That check is deliberately narrow. One literal, ecGetBillingCycles, did not have a matching definition in that script. A procedure without a match could be reached by other means. Eight more reported wires led to tables. At least [one of those is wrong](../../Research/sql-effects/README.md#which-database-is-that-window-in). The study limits the caller comparison to the procedures.

Open `dist/Scale/Start.html#calls`. Keep the whole building in view while switching between [DataProvider](first-1240.jpg), [EcommerceProvider](second-1240.jpg) and [neither](missing-1240.jpg). Choosing a caller dims the unrelated windows. Choosing a particular row brings it closer and [shows its source](linked-320.jpg). In a crowded group, switch back to either caller to see everything with a direct match from these two files.

[The replay](callers.cjs) compared all 373 names across [five selections at four widths](callers.tsv). The first draft moved the rows by two pixels on the phone. The phone now omits the duplicate system title and gives the controls enough height. The canvas and visible row rectangles stayed fixed when changing caller in every recorded view. [The 320 px view](either-320.jpg) starts with grouped frames, so you still need to move closer to see all the separate panes.

## What casts a shadow?

The [owner’s response](../../2026-12-13.1.record.md#turn-18) to the two wall proportions was about how much empty space a large system can occupy. The [September proposal](../../../../09/2026-09-27/2026-09-27.1.md#L1639) put the dependency mass on the underside. Earlier [floor wiring](../../../../09/2026-09-27/2026-09-27.1.md#L2351) made it hard to tell whether a library belonged to that mass.

In `dist/Scale/Sky.html` the ground shows where light falls. All three islands are at the same altitude. Nothing connects them. The terrain, distance between scans, materials and direction of the sun are for orientation. Shadows respond to the sunlight and the geometry. Shadow area measures neither project size nor risk.

The [scene](sky.js) puts one small pane per offer around stepped drums, including the far side. Unlike [entering Gateway](../follow/README.md), the panes in this size comparison are solid markers. The underside starts with one pendant per distinct pair of manifest and label. Switch to **Distinct labels** to collapse repeated declarations. DNN goes from 1,027 to 253 without moving the island. WebsitePanel goes from 384 to 55. Counts include occluded pieces. A reader cannot count the separate panes at this scale. Select one scan and choose **See names** to open the corresponding offer list, or use **Underneath** first for the declarations. The list has one entry per label with other files inside it.

In the [36 views](sky.tsv) on the [offline replay](sky-look.cjs), no two project labels overlapped and the page never overflowed horizontally. At four widths, selecting a project on the upper or lower side also opened the expected list in all twelve visits. The first pass had a worse fault than a colliding label. Fitting the three islands to a narrow screen put the camera below ground when looking up. The labels and counts still passed. Widening the field of view instead of moving backwards kept the [whole group in sight](under-390.jpg). A [narrow screen](first-320.jpg) opens on DNN. **All** fits all three, at the cost of much smaller features.

In the [recording](sun.cjs), follow [the shadows](first-1366.jpg) across [the river](west-1366.jpg), then watch DNN switch from [every declaration](under-1366.jpg) to [one per label](fewer-1366.jpg) at 7.3 seconds. The switch is immediate. The sun moves across the scene during the first sweep. Tilting is a continuous drag, while the two camera buttons go directly to their destinations. From below the mass reads well. At a distance the many lit windows blend together. This is a comparison of scale. It does not yet let a visitor enter one of these systems through an opening.

## Repeat locally

For these earlier runs use a built checkout of `7b2cfac88` with those saved public-project scans. The scan names in the table identify the inputs used. The three selected names must match when building the comparison.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/scale
out=$(mktemp -d AI-Agent-Workspace/tmp/walls-XXXXXX)
# The archived hashes here are from the morning reader. The local copy was saved before rescanning.
cache="$HOME/.cache/live-documentation/real-repositories"
root="$cache/dec13-original/runs"
node --import tsx "$p/census.cjs" "$out" "$root"/*/scan.fpk > "$out/counts.tsv"
diff <(sort "$p/counts.tsv") <(sort "$out/counts.tsv")
# Also test a fresh four-file copy against the same partition
sample=$(mktemp -d)
(cd "$cache/websitepanel-trunk/WebsitePanel/Trunk" && cp --parents Database/install_db.sql \
  Sources/WebsitePanel.Providers.DNS.PowerDNS/PowerDNS.cs \
  Sources/WebsitePanel.EnterpriseServer/Code/Data/{EcommerceProvider,DataProvider}.cs "$sample")
npm run -s live-documentation:generate -- --workspace "$sample" --stored-form "$out/control.fpk" --no-cache
node --import tsx "$p/matched.cjs" "$cache" "$out" "$out/control.fpk"
diff "$p/matched.tsv" "$out/matched.tsv"
node --import tsx "$p/manifests.cjs" "$root" "$out" > "$out/by-file.tsv"
diff "$p/by-file.tsv" "$out/by-file.tsv"
node --import tsx "$p/build.cjs" "$out"
node scripts/browser-lane.mjs --label daylight --max-seconds 220 -- node --import tsx "$p/sky-look.cjs" "$out/sky"
node scripts/browser-lane.mjs --label sky-film --max-seconds 260 -- node --import tsx "$p/sun.cjs" "$out/light"
cat "$out/light/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
  -c:v libvpx -b:v 3550k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "$out/Sky.webm"
node scripts/browser-lane.mjs --label wall-sources --max-seconds 150 -- node --import tsx "$p/sources.cjs" "$out" "$out/sources"
node scripts/browser-lane.mjs --label wall-callers --max-seconds 150 -- node --import tsx "$p/callers.cjs" "$out" "$out/callers"
node scripts/browser-lane.mjs --label walls --max-seconds 150 -- node --import tsx "$p/look.cjs" "$out/pics"
node scripts/browser-lane.mjs --label wall-rows --max-seconds 150 -- node --import tsx "$p/every.cjs" "$out"
node scripts/browser-lane.mjs --label wall-film --max-seconds 150 -- node --import tsx "$p/film.cjs" "$out/film"
```
