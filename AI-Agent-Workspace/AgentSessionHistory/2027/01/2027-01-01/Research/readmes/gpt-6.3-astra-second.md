# Live Documentation, second reading

Keep my project opening, Neon's directions, my demonstration and sharing instructions, and Neon's specific limits. Replace both gallery openings. I buried the best question in a table.

## What survives a check

I read both answers in full. `E/` means `live-documentation-examples/` and `History/` means `AI-Agent-Workspace/AgentSessionHistory/`. I decoded the working tree's README links, sampled frames of all five WebPs and opened local builds in Chromium. I didn't test the public deployment.

### Which files are we counting?

Neon looked inside the count I quoted. In scan `c381c4d6`, 1,163 of 2,312 paths start with `tests/`, 897 with `packages/`, 182 with `scripts/` and 36 with `docs/`. Tests occur in both large folders. Subtracting one doesn't measure program size.

```sh
node -e 'const f=Object.keys(require("./dist/explorer/explorer-data.json").graph.files); console.log(f.length, Object.entries(Object.groupBy(f,p=>p.split("/")[0])).map(([k,v])=>[k,v.length]))'
```

I built the CLI from `git archive f61fbe4a3` (local `main`) in a temporary directory. With the tracked paths indexed in Git, `node dist/cli/live-documentation.cjs scan` counted **1,058** files with root files, `packages` and `scripts`, **2,274** with everything except `AI-Agent-Workspace/`. Both paths work in the smaller copy. Neon's estimate was good. The public site needn't match the working tree.

I also get Neon's 472 using `git ls-tree -r --name-only c17adaf51 packages | grep -E '\.(ts|mts|js|mjs)$' | grep -Ev '\.test\.|\.d\.ts$' | wc -l`. All begin with comments. Four are under `stored-form/test/`. Extending that finding to “Every source file” fails at `packages/explorer/src/client/scene/sound/tune.test.ts:1`. “Every session transcript” also promises too much (`History/README.md:38–46`).

### The pictures and the clicks

Frames start at zero. See `scripts/readme-films/readme-films.ts:119–164`. I used `node dist/cli/live-documentation.cjs inspect --view "$url" --json` on the unshortened links. Even those tagged with the older scan `dfc7a42e` resolve.

| Film | What happens | Destination in the supplied README |
|---|---|---|
| `enter` | 2,229 files. Board → `dependencies.ts` → board (frames 0, 157, 229). Neon caught the return trip. My “ends at” was wrong. | `README.md:5,9` request the scene. I use `?scene=/` to specify the whole board as the film does (`packages/explorer/src/client/scene/address.ts:8,24–28`). The examples page uses this same film to open the gallery. |
| `touches` | 2,274 files. The pointer visits neighboring cards. Frame 27 picks out the line to `compareText`. | Line 15 holds `sameName.ts` in 2D. No hover is saved. |
| `path` | Frames 49 and 110 show `generate.ts → generator.ts → core.ts → compose.ts → graph.ts`. Four hops, five cards. | Lines 21 **and** 25 open `scanner-entry.ts → scanner-ui.ts → generatorCore.ts → adapters/index.ts → json.ts → json.parts.ts`. Five hops, six cards. `git show 6bbee7cd0:README.md`, lines 19 and 21, supplies the matching route. |
| `grow` | October 16, 2025 through December 31, 2026 (frames 0 and 203). | Lines 29 and 31 request the first day. Press Play to start. The separate saved link starts *How it came to be*, step 1 of 10 on the World Map (`board.md:79–121`). |
| `plant` | Gateway (5 files) joins Portal (21). Frame 85 shows `PaymentsController.cs`. | Lines 11 and 52 open a blank scanner. Neither folder comes with it. |

I ran the new README's `inspect` command twice, substituting `packages/explorer/src/client/scanner-entry.ts` and `packages/engine/src/live-docs/adapters/json.parts.ts` for the other pair.

Lines 41–44 open cards for `scene/arrange/grow.ts`, `tooling/gitRunner.ts` and `live-docs/pathfind.ts`, then **Knowledge Center** with no report selected, then `scene/sound/tune.ts`. My `?scene=<file>` addresses specify a place. A pinned card explicitly requests the neighbors.

Neon attributes all four headers to Opus. The record credits Fable agents with `gitRunner.ts` and the no-path work (`History/2026/12/2026-12-16/2026-12-16.1.record.md:1455`, `git blame -L 8,10 c17adaf51 -- packages/engine/src/live-docs/pathfind.ts`).

### The history needs two clocks

Neon spotted the second commit. `git log --reverse --format='%h %ci' | head -2` puts both on October 16 at UTC−4. The implementation arrived at 02:46 UTC on the 17th. The calendar uses UTC (`packages/engine/src/live-docs/history/sampling.ts:68–82`). Its first day shows **+30**. `git ls-tree -r --name-only f7a75fa7` gives **31** entries including PowerShell scripts and a chat record. “31 planning files” fails either way.

Of 146 February deletions, 73 were under `.mdmd` (`git diff --diff-filter=D --name-only e327a9dd9 b166889e3`). December makes a better demonstration. Run that diff for `986bff6c9^ 986bff6c9` and for `64d3ed814 f7f294142`. One commit removed 1,978 pages. Between daily snapshots 1,973 pages and 13 other paths disappeared. Five pages had arrived that same day. That explains **−1,986** in `dist/December-31/Our-whole-history.html`.

I cited the wait for better models. Neon also found the owner's account of burnout (`History/2026/09/2026-09-27/2026-09-27.1.md:2467` and `2026-09-26/2026-09-26.1.md:12`). Leave the personal explanation out.

### What Neon found in the gallery

Neon caught **Take the empty one** (`E/index.html:26`), disk use and the settings trap. `du -sh work/t3code/.git work/t3code` in E gives 2.8 GiB plus 796 MiB here. The gallery rounds that map to 33 decimal MB (`E/build.mjs:85`, `E/site/index.html:32`).

`E/build.mjs:58–77,85–93` forces checkout and supplies a board exclusion only without custom settings. It builds 17 entries here. The eighteenth links out, with no download or pinned revision (`E/examples.json:258–266`). Neon diagnosed that exception and then wrote “Each map” and “All maps are unofficial.” Its “only names, comments, and static connections” also loses documents, boards and history (`SECURITY.md:48–59`).

## The editorial choices

**Opening.** Keep my first sentence, indebted to `material/README.versions.md:2220`. “A folder of code” sets a boundary. “A map you can explore in a browser” tells a stranger what they'll get. Neon's “what the files do” could promise to show a program running. Its next sentence gives every folder a history. Its quotation puts a period after “bespoke diagrams” where the speaker continued “for XYZ questions from the business at work” (`History/2026/09/2026-09-26/2026-09-26.1.md:187`). Cut it.

**Demonstration.** Take Neon's “Right-drag to rotate” sentence whole and its wording for left and right, scoped to the pictured card. Keep my import. A newcomer can match one word to a line on screen. Both files call the sorter (`packages/engine/src/live-docs/dependencies.ts:14,157` and `sameName.ts:16,77`). Pinning `compareText.ts` shows both together. At 1,320 pixels wide the path opened with the last card offscreen. The film's final click, **Fit current scope**, matters.

Drop Neon's “shortest chain between any two” and the password test. `pathfind.ts:724–755` tries the two directions in order and can fail. `packages/explorer/src/client/scanner-ui.ts:43` and `packages/generator/src/generatorCore.ts:24` import types. Those links describe information without carrying it. `adapters/json.parts.ts:15–23` records keys and types, while `adapters/json.ts:5–22` uses some values. Neither a path nor a comment settles what a shared copy discloses.

**Sharing.** Keep my three choices before the terminal. Neon warns about sending the whole scan but never explains how to share one detail. The owner hoped that sharing a view would be the most common use (`History/2026/11/2026-11-12/2026-11-12.1.record.md:381`). Replace my vague “beside search” with the icon and say what the recipient does (`docs/guides/visualizing-codebase.md:125–129`).

**Limits.** Take Neon's specific Ruby and Oracle PL/SQL qualification and its warning about large maps. Drop “any modern browser” and “no wire is drawn.” The folder picker has alternatives (`scanner-ui.ts:9–10`), and the published comparison has discrepancies in both directions (`docs/architecture/polyglot-adapters.md:86`). My “a change to a file plays a note” overlooks muted files. Neon's “recognizable motifs” presumes a listener's reaction. Keep the listening experiment (`packages/explorer/src/client/scene/sound/piece.ts:29–36,62–70`).

**Examples.** Neon's count helps. Its catalogue makes the visitor choose among unfamiliar names. My haystack pun leads to code that leaves the ignore rules I ask about to another file (`E/work/ripgrep/crates/core/haystack.rs:1–9`). Lead with the unavailable Send button. A reader can understand all three spoken words and still wonder who chose their order. Step six names the file. Its code assembles the name, role and states in that order (`E/work/nvda/source/speech/speech.py:2028–2092`).

My drafts also ran long by byte count (8,844 and 4,316 against 8,647 and 4,297 with placeholders). Neon's fit.

## Proposed project README

````markdown
# Live Documentation

Live Documentation turns a folder of code into a map you can explore in a browser.

**[Explore Live Documentation itself](https://jfjordanfarr.github.io/Live-Documentation/?scene=/)** · **[Scan your own folder](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** · **[Explore other programs](https://jfjordanfarr.github.io/live-documentation-examples/)**

[![The view moves from the whole map into the white building, down to the file dependencies.ts and back out again.](docs/films/enter.webp)](https://jfjordanfarr.github.io/Live-Documentation/?scene=/)

Turn the mouse wheel over the white building to go inside. Each sphere is a file. Keep scrolling over one to see its connections. Turn the wheel the other way to come back out. Right-drag to rotate, or use search to jump to a file.

The white building contains this project's code, tests, sample programs and documents. The scanner found connections by reading those files. The dark shapes, [added by hand](board.md), show how the scanner reaches your browser.

## Which files use the same sorting rule?

Two computers can put the same names in different orders. That could make two copies of the same documentation look different. Live Documentation now has a [common rule for sorting names](packages/engine/src/tooling/compareText.ts).

Here's a line from [`dependencies.ts`, the file in the first film](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW).

```ts
import { compareText } from "../tooling/compareText";
```

The word `import` tells you this file gets the sorting rule, `compareText`, from another file. The scanner draws a line between the two.

[![A line from compareText.ts lights up as the pointer moves over the files connected to sameName.ts. Open this card on the map.](docs/films/touches.webp)](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW)

In the second film, the middle card is a different file, `sameName.ts`. Files it depends on sit to the left. Files that depend on it sit to the right. Look for `compareText` on the left.

Now [open the file that supplies the rule](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW). Can you find both files on the right? If you changed the sorting rule, these are two places to check.

## How far can you follow a connection?

[![Open the path from generate.ts through generator.ts, core.ts and compose.ts to graph.ts.](docs/films/path.webp)](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW)

Click the film to open the path. It runs from `generate.ts`, which starts a scan, to `graph.ts`, which [formats links in the documentation](packages/engine/src/live-docs/graph.ts#L341-L361). Each of the first four files uses something in the next. Choose **Fit current scope** to see all five cards.

To try another pair, pin a file and enter the second name in **Path to**. A path shows references in the files. It can't tell you which steps ran when someone used the program.

If there's no path, check **Knowledge Center**. It lists files the scanner couldn't read or could read only in part.

## Show someone what you found

Choose **Share view**, the up arrow on the top bar. On a published map like this one, copy the link. The other person can open your view and follow a different line.

If you both have a copy of the same map, send the view code. They can paste it into **Share view → Open shared view**. The code can include file names.

To give someone a map you made, choose **More → Save Copy → Lightweight Share**. They can open the HTML file offline. It contains the **whole scan**, including files you've hidden on screen. [Check what you're sending](SECURITY.md#local-scans-and-sharing), including paths, comments, documents, service addresses and any history.

## Map your own files

Open the [scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html) in Chrome or Edge. There's nothing to install. Choose a folder and review which files to include. The scanner reads them as text on your computer. It doesn't upload them, run the program or ask a language model. Scan again when the files change.

If two programs work together, [add a second folder](docs/guides/visualizing-codebase.md#one-scene) to look for connections between them. The roots beneath a building show the packages of code it uses.

## Why did a documentation project delete nearly 2,000 pages?

[![Play through the history of Live Documentation from October 2025. Folders grow and shrink as files appear, light up and disappear.](docs/films/grow.webp)](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16)

Live Documentation used to write a page for each file it scanned. Here's [the old page for `dependencies.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/2b258e2acabb09466892324f798b3ece24c94204/.mdmd/layer-4/packages/engine/src/live-docs/dependencies.ts.mdmd.md). A scan could add thousands of files to the folder you were trying to understand.

When the map has a calendar, compare [December 8](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-08) and [December 9, 2026](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-09). Watch the folder called `.mdmd`. The film shows 1,986 files gone since the previous day, including some code. [One commit alone removed 1,978 pages](https://github.com/jfjordanfarr/Live-Documentation/commit/986bff6c93a7ae23ae27417d35a4ed2e4406f971). Today the scanner saves its findings in one file. You can still ask for a page about any file in the scan.

Press **Play**, then **M** to turn on **Sound**. With the starting settings, larger files tend to sound lower and larger changes sound louder. Play the same stretch twice. Can you recognize a change by ear?

## At the command line

With Git and Node.js 26 you can build the tool, repeat the path search, print a page of Markdown and save a read-only map. This checkout omits the `tests` and `docs` folders, so its map has fewer files. Check that `../map.html` is free before you start.

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
git sparse-checkout add packages scripts
npm ci --ignore-scripts
npm run build
node dist/cli/live-documentation.cjs scan
node dist/cli/live-documentation.cjs inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/graph.ts
node dist/cli/live-documentation.cjs export --file packages/engine/src/live-docs/dependencies.ts
node dist/cli/live-documentation.cjs pack --from-stored-form .live-documentation/scan.fpk --single-file ../map.html --read-only
```

[Map another folder](docs/guides/getting-started.md#mapping-another-folder) · [Prepare a history from Git](docs/guides/cli-reference.md#live-documentation-scan-history) · [All commands](docs/guides/cli-reference.md)

## What can the map miss?

[Coverage varies by language](docs/guides/languages.md). The project compares its results with those of compilers, parsers and other tools on 27 sample programs in nine languages. Ruby and Oracle PL/SQL lack that independent check. On one large C# project, DNN Platform, the scanner reported 20,971 connections and the compiler found 24,837. They agreed on 20,392. [See the results and limitations](docs/guides/what-you-can-rely-on.md).

[Getting started](docs/guides/getting-started.md) · [Using the map](docs/guides/visualizing-codebase.md) · [Investigating a change](docs/guides/tracing-impact.md) · [Project history](AI-Agent-Workspace/AgentSessionHistory/README.md)

One person develops Live Documentation with AI coding agents. The project isn't open to contributions yet. [MIT license](LICENSE).
````

## Proposed examples README

````markdown
# Maps made with Live Documentation

“Send, button, unavailable.” How does a screen reader decide which words to say and in what order?

[Follow a button through NVDA](https://jfjordanfarr.github.io/live-documentation-examples/nvda.html?s=VIEW). Choose **Next** (the right arrow) in the story panel. Step six takes you to `speech.py`, which puts the words in order. Step eight shows where the same information goes for a braille display.

[![Open the NVDA map. Speech and braille have separate buildings.](nvda/picture.webp)](https://jfjordanfarr.github.io/live-documentation-examples/nvda.html)

## Two more stories

- [How does ripgrep find a word in a folder?](https://jfjordanfarr.github.io/live-documentation-examples/ripgrep.html?s=VIEW) The second stop, `ignore`, explains which files it skips.
- [Why did thousands of lines disappear from Requests?](https://jfjordanfarr.github.io/live-documentation-examples/requests.html?s=VIEW) In May 2017 this tool for fetching web pages dropped its copy of `urllib3`. It still needs that library, now installed separately.

**[Browse the gallery](https://jfjordanfarr.github.io/live-documentation-examples/)** for 17 unofficial maps of open-source projects and a link to Live Documentation itself.

## Explore a map

Open a map from the gallery. Turn the mouse wheel over a white building to go inside, then over a file to see what it uses and what uses it. Turn the wheel back to come out. Dark buildings represent things outside the scan.

The triangle beside a number at the top opens **Stories**. Press play at the bottom to see the project change over time. Turn on **Sound** to hear the changes. Send a link with **Share view**.

Large maps can be slow to open. Check the size beside **Keep the file** in the gallery. Click it to save an HTML copy for offline use. **Take the empty one** downloads a [scanner](https://jfjordanfarr.github.io/live-documentation-examples/live-documentation-scanner.html) instead. Open it in Chrome or Edge to map your own folder. Your files stay on your computer.

## Where the maps come from

[Live Documentation](https://github.com/jfjordanfarr/Live-Documentation) reads the public files without building or running the programs. [NVDA’s board](nvda/board.md) shows how the layout and stories are added. The gallery links to the source versions and lists their licenses.

## Build a map

Build the Requests map with Git, Node.js 26 and Bash.

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
git clone https://github.com/jfjordanfarr/live-documentation-examples.git
cd Live-Documentation
git sparse-checkout add packages scripts
npm ci --ignore-scripts
npm run build
cd ../live-documentation-examples
LIVE_DOCUMENTATION=../Live-Documentation node build.mjs requests
```

Open `site/requests.html`. The build can overwrite changes in `work/`. Omitting `requests` builds the whole collection and can use several gigabytes of disk space.

## Add a map

Copy the Requests entry in [examples.json](examples.json). Fill in the new project’s details, including its exact commit and `licence`. Set `history` to `day`, `week` or `month`, or omit it to map only that version. For several repositories, see `parts` under `samtools`.

A folder named after the entry can hold a [board.md](t3code/board.md) and [settings.json](t3code/settings.json). If you supply both, set `"board": "board.md"` and include `"board.md"` in `"exclude"` to keep it out of the file list.

Run the build with the new name. The [publishing workflow](.github/workflows/pages.yml) lists the maps that built successfully.

This repository is [MIT licensed](LICENSE). Each project keeps its own license.
````

## Saved views in reading order

The first four use 2D cards.

1. Hold `packages/engine/src/live-docs/dependencies.ts`.
2. Hold `packages/engine/src/live-docs/sameName.ts` (`touches.webp`).
3. Hold `packages/engine/src/tooling/compareText.ts`.
4. Hold `scripts/live-documentation/generate.ts` and trace to `packages/engine/src/live-docs/graph.ts` (`path.webp`, as in `6bbee7cd0`).
5. NVDA, *How a button is read aloud*, step 1 of 9. Start at `other-programs`, then Windows, through speech and braille to `source/logHandler.py` (`E/nvda/board.md:156–166`).
6. ripgrep, *How a word is found*, step 1 of 7. Start at `crates/core/main.rs` and finish at `crates/printer/src/standard.rs` (`E/ripgrep/board.md:123–131`).
7. Requests, *How it came to be*, step 5 of 7. Hold the `requests` building at the May 2017 explanation (`E/requests/board.md:97–125`).

For the three World Map stories, supply only title and step. CLI steps start at one (`docs/guides/cli-reference.md:414–418`). The NVDA picture opens the whole 3D map.

## Three things to distrust in this version

1. **“Can you find both files on the right?”** I could at 1,320 pixels. Mirror reverses the sides and crowded folders collapse. Try a smaller screen with ordinary saved settings.
2. **“The film shows 1,986 files gone”** relies on frame 170. At normal speed the whole day flashes past. The date links need a build with history (`.github/workflows/pages.yml:95–103`).
3. **“Send, button, unavailable.”** It is the story's example. Settings, context and language can change the announcement. The map doesn't play a recording of NVDA.
