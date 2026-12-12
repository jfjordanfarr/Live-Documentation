# Tracing Impact with Live Documentation

_Updated 2026-12-12. Example outputs are snapshots._

When you change a file, what else moves? Live Documentation answers with dependency pathfinding: the shortest chain between any two artifacts, every direct neighbour, or everything reachable from a file or from the system's entry points.

---

## Tracing from the Command Line

`live-documentation:inspect` runs the engine's graph walk headlessly. For the complete flag catalog (including `--communities`, `--groups`, `--at`, and `--between`), see [CLI Reference](cli-reference.md#live-documentationinspect).

### Find the path between two files

```bash
npm run live-documentation:inspect -- --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts
```

```text
Path from scripts/live-documentation/generate.ts to packages/engine/src/live-docs/core.ts, 2 hop(s): each file uses the next.
  1. scripts/live-documentation/generate.ts uses packages/generator/src/generator.ts
  2. packages/generator/src/generator.ts uses packages/engine/src/live-docs/core.ts
```

With no direction specified, both the Explorer and `inspect` look for what the start uses first. If that fails, they look for its users. You get a shortest route in the first direction that succeeds.

### Symbol-level pathfinding

Ask about public symbols with `path#Symbol` or `path:Symbol`. Try these two questions about the same function.

```bash
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts#generateLiveDocs --to packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions --json

npm run live-documentation:inspect -- --from packages/generator/src/generator.ts#generateLiveDocs --to packages/engine/src/live-docs/core.ts#analyzeSourceFile --json
```

The first succeeds. The scan identifies `options` as a parameter on `generateLiveDocs` and connects it to `GenerateLiveDocsOptions`. Look under `hops[0].references`.

The second exits 1. The file imports `analyzeSourceFile`, but the reference says nothing about which function uses it. The JSON gives you the import under `filePath` and lists `"from"` under `unproved`. A longer chain also needs evidence at every handoff. If one reference arrives at a row and the next leaves a different row, the two references alone cannot establish a path through those symbols.

For example, the [Payments hub](../../tests/integration/programs/csharp/estate/Hub/App.config#L12) names two WCF clients. Only `PaymentService.Consumer.Production` lists the address in [the payment service](../../tests/integration/programs/csharp/estate/PaymentService/App.config). You can follow that wire in either direction. Staging names a different address with no matching listener in this scan. The hub also offers its own address. A path through the file cannot tell you which client a running hub chooses.

### Direct neighbours (inbound or outbound)

```bash
# Who depends on this file?
npm run live-documentation:inspect -- --from packages/engine/src/config/liveDocumentationConfig.ts --direction inbound

# What does this file depend on?
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts --direction outbound
```

Without `--to` or `--reachable`, `inspect` lists direct neighbours (up to 200 per direction with any remainder counted), followed by `Left Unlinked` reasons, author documentation references (`documentation.names` / `documentation.namedBy`, never followed by paths or reachability), and related Markdown (`Cites:` / `Cited by:`).

### Everything a path reaches from one file

```bash
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts --reachable --direction both
```

Lists every file reachable within `--max-depth` (default 25), nearest first, separated by `outbound` (what it depends on) and `inbound` (what depends on it). The Explorer’s **Path to** field uses the same file walk without the default depth limit. A named starting row also lets it count steps along a supported sequence of rows.

### What the entry points reach

```bash
npm run live-documentation:inspect -- --reachable
```

Without `--from`, `--reachable` walks from every declared or inferred entry point (`program`, `command`, `module`, `opening`, `tooling`, `declared`, or `test`) and separates:

- **Reached:** reachable from non-test entries.
- **Unreachable from any entry:** potentially dead code, or loaded dynamically through a path static analysis cannot see.
- **Unsupported:** files no reader handles (`archetype: unsupported`) — reported apart so they are never mislabeled as dead.
- **Partly read / Not read:** files with `Unread Lines` where coverage is incomplete.
- **Reached only from tests:** code exercised solely by test files.

**Knowledge Center** displays this exact walk and exports the same JSON structure.

### Common task recipes

```bash
# Before refactoring a utility: see every inbound consumer as JSON
npm run live-documentation:inspect -- --from packages/engine/src/tooling/pathUtils.ts --direction inbound --json

# After adding a dependency: verify the chain
npm run live-documentation:inspect -- --from scripts/live-documentation/inspect.ts --to packages/engine/src/live-docs/graphFiles.ts

# Find tests covering a source file (tests import the code they exercise)
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts --to packages/generator/src/generator.test.ts --direction inbound
```

---

## Paths in the Explorer

Choose a file, symbol or directory, then ask **Path to** for a destination. The counts tell you how many files the answer visits, including both ends. Or choose a World Map connection and press the line icon beside one of its references. Each filename still opens its own neighbourhood.

Both 2D and 3D tell the story from your start, using the words **uses** or **is used by**. In 2D the cards turn to read in that direction for this path. **Clear** restores your usual orientation and keeps your pins.

- **Follow a reference.** In 2D, look for the wire on its actual rows. At an end with only file evidence the wire meets Internals. In 3D several references between the same files can share a line. Return to 2D for individual rows.
- **Check the claim.** If you see **File path only**, the search fields still tell you what you asked. The steps show only what the scan supports. A commit in history can show which files were joined at the time.
- **Send a step.** Use the arrows beside the counter to move along the path. Select a step to read its evidence. Open any extra symbol rows you want the recipient to see. Share the link or View Code. Clear **Include layout settings** for a shorter code that still carries the step and those rows. If you followed a World Map reference, your colleague can also return to that connection. If the reference is missing from their scan, the map says so.

---

## Complete CLI Options

All `live-documentation:inspect` flags (`--from`, `--to`, `--reachable`, `--groups`, `--communities`, `--at`, `--words`, `--between`, `--direction`, `--max-depth`, `--json`, `--verbose`) live in one canonical place: [CLI Reference — `live-documentation:inspect`](cli-reference.md#live-documentationinspect).

---

## Related Guides

- [Getting Started](getting-started.md)
- [Visualizing Your Codebase](visualizing-codebase.md)
- [CLI Reference](cli-reference.md)
