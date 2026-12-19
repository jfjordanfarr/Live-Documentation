# When the leave-out list and the guide use different case

The [owner asked](../../../../2026-12-03/2026-12-03.1.record.md#L1688) that no node match an ignored pattern and [accepted a rule to keep the patterns themselves private](../../../../2026-12-03/2026-12-03.1.record.md#L1836-L1857). An [earlier check](../../../../2026-12-16/2026-12-16.1.record.md#L342) found omitted documents in the site even when the files had no nodes.

On December 19 I tried a made-up project with one source file. Its description links to `docs/Guide.md`. The configuration leaves `docs/**` out of the ordinary scan. The separate leave-out list names `docs/guide.md`. The preview and scan ran with `--ignore-case`.

The [before run](before.txt) shows the preview excluded the guide. Its last paragraph still appeared in five copies packed with the same leave-out list. These were the site with an explicit or inferred workspace, a site with an explicit scan and workspace, a read-only HTML file and a portable workbench. This build of `pack` took its case rule from the operating system and refused both case options. On this Linux system the capital G mattered.

The paragraph was absent when the list matched the actual case or the copy used only the scan. This distinction matters. The app’s own comment still contains the link. The check searches the output for the last paragraph of the separate guide, which the app never quotes.

The [decoded scan](before.txt#L7) records “1 pattern (case-insensitive)” in the detail of a count. It carries no pattern. When no files or folders are excluded, [there is no count to carry the detail](../../../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L1571-L1587). The script also asks `scan history` about each option. It does not generate or test a history.

## After the change

The [second run](after.txt) made the same scan, byte for byte. All five routes kept the guide out. Both the site and the read-only HTML made without repeating the list also kept it out. Each warned that the scan had used a list and how to supply it. This covers a scan with a recorded omission. It cannot reconstruct a list that left nothing out at scan time.

The new CLI lets the caller choose the rule. The table gives the results of watching successful file opens with Linux `strace` 6.13 and searching the finished copy for the guide’s final paragraph. “Yes” means both happened. “No” means neither happened.

| List supplied to pack | `--case-sensitive` | `--ignore-case` | Neither flag |
| --- | --- | --- | --- |
| `docs/guide.md` | Yes | No | No |
| `docs/*.md` followed by `!docs/guide.md` | No | Yes | No |

The second list puts a document back only when the exception matches. Giving it the exact spelling `!docs/Guide.md` also let the guide through without a flag. All 15 checks gave the expected result. The three “Yes” cases establish that the probe detected real reads and a real paragraph when permitted.

## Moving the list between the scanner and the CLI

[The owner wanted a reusable list](../../../../../11/2026-11-21/2026-11-21.1.record.md#L2196). On this build, a fresh browser [matches without case](../../../../../../../../packages/explorer/src/client/scanner-ui.ts#L707-L725) even on Linux. The [downloaded list](../../../../../../../../packages/explorer/src/client/scanner-ui.ts#L3409-L3428) contains just the patterns and comments. Loading it leaves the receiving page’s checkbox unchanged. The [worker](../../../../../../../../packages/explorer/src/client/scan-worker.ts#L153-L158) receives both settings separately. The [HTML copy](../../../../../../../../packages/explorer/src/client/stored-scan.ts#L667-L688) keeps each scan, and only copies the page’s extra documents when saving the original embedded map. These observations come from reading the source. This check ran the CLI only.

## Deleted names in history

The [two-commit example](history.sh) created and removed `Retired.ts`, scanned with `retired.ts` on a list and generated a local history. The 03:06 CLI allowed the history with exact matching. Both the default and `--ignore-case` refused one file, printed no name and left no old history beside the site. `--history none` succeeded. This checks the path table. Keep in mind that a commit message can mention a private file independently of the path table.

## Repeat

From a built checkout run the [fixture and comparison](compare.sh) in Bash on Linux. The second command needs `strace` and permission to trace the child process.

```sh
bash AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/installed-cli/leave-out/compare.sh
AFTER=1 bash AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/installed-cli/leave-out/compare.sh
```

I used private copies of the 02:23 and 03:06 UTC `dist/cli/` folders, including their assets, on Node 26.13.1. An optional first argument names the copied `live-documentation.cjs`. The first five lines identify the runtime, script SHA-256, CLI and Explorer builds, and SHA-256 of the sorted file checksums for the entire copy. Line eight identifies the scan. Each run creates and removes its own temporary project.
