# Unified `Show Docs` & All-Checked Display Defaults — Visual Evidence (2026-12-06)

Six screenshots verifying the unified Display section (`Show Code`, `Show Tests`, `Show Assets`, `Show Docs`, `Show Unsupported Files` — all five checked by default in both 2D and 3D), 2D Document cards and Detail Panel reading, `Documented` backing-mark persistence, and 3D Scan-root Structure & Flow with all five switches enabled.

| Screenshot | What it shows |
| --- | --- |
| `01-2d-default-all-checked-graphite.png` | 2D Local Map (Graphite) on `packages/explorer/src/client/types.ts` with all five Display checkboxes checked in exact sidebar order, `.mdmd` / `.mdmd/layer-3` connected folding (`Fold • 3 • 3`) with `Document` cells, 2D Document cards (`change-over-time.mdmd.md`, `architectural-decisions.mdmd.md`) with inset document-kind stripe, held titles/summaries and connection counts, `Document` kind in `#local-legend`, `Documented` edges preserved on documented code cards, and a calm unlit 3D button (mutual doc citations do not trigger false code-cycle cues). |
| `02-2d-default-all-checked-paper.png` | Exact same 2D Local Map view in the Paper palette, verifying all palette-driven `kind.document` and `hasDocs` tokens with zero hardcoded colours. |
| `03-2d-docs-unchecked-graphite.png` | Exact same 2D view after unchecking `Show Docs`: Document cards, docs-only folders (`.mdmd`), and the `Document` legend kind disappear cleanly while `Documented` edges remain intact on every documented source file. |
| `04-2d-doc-card-reader-graphite.png` | Clicking `change-over-time.mdmd.md` in 2D opens its bundled Markdown document in the Detail Panel reader beside the map while keeping the Document card in view. |
| `05-3d-structure-all-checked-graphite.png` | 3D Structure at `Context: Scan root` with all five Display checkboxes checked by default: frosted directory shells (`tests · 1,096`, `packages · 600`, `AI-Agent-Workspace · 225`) with nested document spheres. |
| `06-3d-flow-all-checked-graphite.png` | 3D Flow at `Context: Scan root` with all five Display checkboxes checked by default: the 8 emergent Leiden code communities (`coreTypes.ts`, `graph.ts`, `still-picture.ts`, `branches.ts`, `types.ts`, `real-repositories.ts`, `format.ts`, `powershell-edges.ts`) remain intact and readable with documents attached to their strongest-linked code community. |
