# What should one link teach?

[The owner learned from the six examples](../../2026-12-12.1.record.md#turn-25) and [asked for the longer history of this idea](../../2026-12-12.1.record.md#turn-26). The strongest precedent is [December 10](../../../2026-12-10/2026-12-10.1.record.md#L416). “A start point and a destination should be the big bulk of what someone needs to share a state story.” The example is a value entering a system, changing in processing and emerging more than one system away under another name. A temporal destination was a further possibility.

## Two readers

- **For review here**, put clickable Markdown links beside the claims, pin the subjects under discussion and show matched pictures where the judgment is visual. [October 31](../../../../10/2026-10-31/2026-10-31.1.record.md#L341) asked for a local launch command with the right port if needed. [November 18](../../../../11/2026-11-18/2026-11-18.1.record.md#L5957) asked for screenshots, links and any necessary instructions. [November 27](../../../../11/2026-11-27/2026-11-27.1.record.md#L1093) caught a missing pin. [Today](../../2026-12-12.1.record.md#turn-13) loopback servers were inaccessible. A local index beside working HTML files reached this reader.
- **For a colleague**, [December 10](../../../2026-12-10/2026-12-10.1.record.md#L51) asks how much of a nontrivial, source-checkable demonstration a mildly technical adult can get from ever fewer links, ideally one. The first frame should already teach something. [September 30](../../../../09/2026-09-30/2026-09-30.2.record.md#L1338) adds the return trip. They can explore, change the view and send back their own idea. [December 7](../../../2026-12-07/2026-12-07.1.record.md#L114) suggests live examples from the README. [December 10](../../../2026-12-10/2026-12-10.1.record.md#L271) supports a pasteable code where a link cannot travel, such as a local copy opened from Teams.

## One route can contain many views

[December 17, 2025](../../../../../2025/12/2025-12-17/2025-12-17.2.md#L2577) puts the route on the main map with the endpoint symbols pinned. [The next day](../../../../../2025/12/2025-12-18/2025-12-18.3.md#L162) asks for irrelevant symbols collapsed and relevant connectors lit on arrival. [Three lines later](../../../../../2025/12/2025-12-18/2025-12-18.3.md#L165) the owner withdraws automatic reversal. A missing path in the asked direction can itself be the point.

[November 3](../../../../11/2026-11-03/2026-11-03.1.record.md#L1009) imagines learning by zooming out from one readable 2D card or in toward a 3D pattern. A timed zoom was speculative. [November 22](../../../../11/2026-11-22/2026-11-22.1.record.md#L1998) imagines sharing one change with several places to inspect at the reader’s pace. [December 11](../../../2026-12-11/2026-12-11.1.record.md#L1375) supplies an actual comparison. Of four pinned modules and a route from the client entry to the layout worker, the owner singled out the route with its stepper.

[November 29](../../../../11/2026-11-29/2026-11-29.1.record.md#L980) favours retaining the meaning of a view when readability of a URL conflicts with what it can convey. A short question works because both copies can look up the intermediates. When two paths exist, a particular reference might be essential. If the scan changes, check that the route still supports the explanation. A chain of imports alone cannot show how a value changes at runtime.

## What the six examples carry

The actual relative addresses in `dist/Start.html` include the file name, question mark and escaped query. The last column repeats the encoding after removing only the layout block (`l`, 595 JSON characters in each). This is a size experiment. It can change the picture on a recipient’s machine.

| File | Question | Address length | Without layout |
| --- | --- | ---: | ---: |
| Live Documentation | What does the browser download? | 681 | 132 |
| Payments | Which routes does Gateway offer? | 671 | 123 |
| Payments | Where does Gateway find Hub? | 1,047 | 487 |
| Live Documentation | Which programs connect to the manifest? | 803 | 237 |
| Live Documentation | Which language has a different pattern? | 1,187 | 581 |
| BugNET | Which subscriptions feed one issue lookup? | 721 | 175 |

Only the third has a path destination. The fourth asks for a connected group from one pin. The fifth opens nine folders. Those queries yield [102 and 103 files respectively](../seeing-families/README.md), including one unconnected C# result in the latter. The sixth opens the [BugNET procedure](../notifications/README.md) as a subject. Fit brings both subscription tables into view at the cost of reading size.

The [worker and payment experiments](../path-choices/README.md) follow a single question across several files. A colleague could read the answer to the worker question within three clicks. They took many more to assemble the picture they wanted to send back.

## Rebuild

The six links opened offline in fresh Chromium profiles on the 1,991-file scan. The [rebuild script](build.cjs) collects the commands and [board codes](board-views.json) used for that brief. On December 12 we checked the new index byte for byte, all three embedded scans byte for byte and the three pages with the Explorer at `3c1d3492b` after setting aside only the export timestamps. BugNET used its own `.gitignore` as an explicit leave-out list. Scanning it as an ordinary Git checkout adds four tracked files that match its ignore rules, including two publishing profiles.

From the repository root after `npm run build` and `npm run live-documentation:generate`, run the following with an unmodified BugNET checkout at `cfab4aeacc7224425db86f0e1f94cf24e22acf2a`. The optional arguments are the output directory and checkout path. Open the resulting `Start.html` beside all three HTML files.

```sh
TSX_TSCONFIG_PATH=./tsconfig.base.json node --import tsx \
  AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/offline/build.cjs \
  dist "$HOME/.cache/live-documentation/real-repositories/bugnet"
```
