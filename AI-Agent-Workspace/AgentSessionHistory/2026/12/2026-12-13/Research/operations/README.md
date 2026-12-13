# Does the recipient see the question they were sent?

A [support question](../../Probes/lookup/README.md) about looking up a payment led to [a change in what the scan remembers](../csharp-members/README.md#what-changed-in-the-reader). In the sample Portal, Post reads PaymentsEnabled. Get has no such read in its body. [Page_Load](page.jpg) reads the same property when the page loads.

With that scan, ask for a path from Get to PaymentsEnabled. The CLI answers `symbol-not-found`, with `found: false`, `unproved: ["from"]` and a separate file path. The reference on that path names Post. A missing path says nothing conclusive about indirect effects or the availability of a running service.

| Same [shared view](absent.link) and stored form, 1366 × 640 | What changed |
| --- | --- |
| [Before](before.jpg) | The report said “Start row unconfirmed”. The controller had just Post in sight. |
| [After](after.jpg) | The recipient can see Get just below Post. Only Post is wired. |
| [Reverse](reverse.jpg) | Get remains on the last card, with the report naming the unconfirmed end. |
| [Two requests outside the answer](pair.jpg) | Get and PaymentsEnabledKey remain in sight along with both references the files actually share. |

The [request to pin both ends for sharing](../../../../../2025/12/2025-12-17/2025-12-17.2.md#L2577) and the [rejection of misleading paths](../../../../../2025/12/2025-12-18/2025-12-18.3.md#L1142) can coexist. A unique heading that really belongs to the card may be shown independently of the wire filter. A stale name does not create a row. Only proven ends constrain the wires. The [tests](../../../../../../../tests/e2e/follow-reference-3d.spec.ts#L86) failed before the repair in each direction and with two unsupported rows. The status, strip and wire pairs match across [ten observations](replay.tsv), including Mirror, Clear and the staging configuration. See [the original measurements](before.tsv) and [the repeat](after.tsv). The fourth column records the row, any requested mark and the name’s left, top, width and height in CSS pixels.

## Reopen the example

Use a built checkout. From the repository root, copy the estate as in [the controlled comparison](../csharp-members/contrast.cjs). Supply its absolute folder as `sample` and a separate writable output folder as `out`. The links were made with `live-documentation:link -- --without-tuning --pin <path>#<method> --to Portal/App_Code/Globals.cs#PaymentsEnabled` and the same scan arguments. The [Post view](full.jpg) also sets `--show-symbols all Portal/Controllers/PaymentsController.cs`.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/operations
npm run -s live-documentation:generate -- --workspace "$sample" --stored-form "$out/estate.fpk" --no-cache
scan=(--workspace "$sample" --from-stored-form "$out/estate.fpk")
npm run -s live-documentation:visualize -- "${scan[@]}" --single-file dist/Operations/Payments.html --read-only --history none --board board.md
python3 "$study/start.py"
mkdir -p "$out/paths"
node scripts/browser-lane.mjs --label paths --max-seconds 160 -- node --import tsx "$study/requested.cjs" dist/Operations/Payments.html "$out/paths"
node scripts/browser-lane.mjs --label answers --max-seconds 160 -- node --import tsx "$study/open.cjs" "$out/recipient"
```

[The first replay](requested.cjs) changes the path using the same snapshots as the test suite. Run it before and after the display change, with the same stored form. [The second](open.cjs) goes through the [index](start.py) a colleague would open from the downloaded copy. Both run offline.

[All six views](open.tsv) opened from the index offline at 1366 × 640 and 390 × 844. The [phone](phone.jpg) frames one file per step. On the controller both actions remain readable. There were no name collisions or cuts.
