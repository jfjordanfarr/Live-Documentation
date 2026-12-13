# Which copy owns the change?

[Two pages side by side](../../../2026-12-11/2026-12-11.1.record.md#L976) should keep their own work. [Reopening the same board](../../../../11/2026-11-21/2026-11-21.1.record.md#L2982) should preserve a layout.

In offline Chromium, save a Portal + Gateway workbench and duplicate it in another directory under the same filename. In the first, move Portal, change the layout and sky, and add a folder. Type `App.config` into the exclusion list and turn off case folding. Leave the scan unfinished. Open the second file and add Hub.

| Second file | [Earlier build](before/evidence.tsv) | [Repaired build](after/evidence.tsv) |
| --- | --- | --- |
| Landing | [Inherits the move and Structure](before/b-shared.jpg) | [Starts in Flow at its authored positions](after/b-shared.jpg). The sky is still dark. |
| Hub | 3 of 4 files offered | 4 of 4 |
| Whole scan | 19 files, 31 references | 20 files, 33 references |
| Pin Gateway in Flow | [Unmatched address](before/hub-map.jpg) | [Uses Hub](after/hub-map.jpg) beside the additional wire |

Bare copies opened fresh in both runs. The old reader also **wrote** its navigation to shared storage on the way out. The second file and a read-only copy now leave the hosted place alone. A view supplied in the address wins. Replacing the first file with an updated scan of the same folders preserved its layout and exclusions. Replacing Gateway with Hub cleared both. The [folder order test](../../../../../../../packages/explorer/src/client/persistence/storage-scope.test.ts) explains how the first of two similar folder names can inherit the same piece name.

The [hosted replay before](before/hosted.tsv) shows another collision. Opening the repository and moving a piece erased the sample's Portal move from [1,1] to [2,4]. The [repeat](after/hosted.tsv) preserved [2,4] through both the sample address and the site's `?data=` route, without giving the repository its layout or remembered view. These runs used a local server with both bundles on one origin.

See [storage and sharing](../../../../../../../docs/architecture/explorer-shell.md#2-persistence-shared-links-s-and-viewer-isolation) for the scope. The browser has no way to tell an update from unrelated content saved at the same address with identical root names in the same order and the same board. Former shared entries stay on disk and are ignored. Browser policy can prevent retention altogether.

## Repeat

Use bundles built with `npm run e2e:bundles` on the version under test. Compare a build before the changes, such as `3120040b6`, with `352a1b528`. The comparison scripts use the checkout's tracked estate files. Each run creates new copies, so their timestamps, hashes and storage keys can change. The automated [file checks](../../../../../../../tests/e2e/scanner-copies.spec.ts) and [site checks](../../../../../../../tests/e2e/explorer-navigation.spec.ts) also exercise these cases.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/copies
out=$(mktemp -d AI-Agent-Workspace/tmp/copies-XXXXXX)
for check in probe hosted; do
  node scripts/browser-lane.mjs --label copies --max-seconds 180 -- node "$study/$check.cjs" "$out"
done
```
