# Tracing Impact with Live Documentation

_Updated 2026-12-12. Example outputs are snapshots._

When you change a file, what else moves? Live Documentation answers with dependency pathfinding: the shortest chain between any two artifacts, every direct neighbour, or everything reachable from a file or from the system's entry points.

---

## Tracing from the Command Line

`live-documentation:inspect` runs the engine's graph walk headlessly. Bracketed Live Doc paths in the examples below are shortened to `[…]`. For the complete flag catalog (including `--communities`, `--groups`, `--at`, and `--between`), see [CLI Reference](cli-reference.md#live-documentationinspect).

### Find the path between two files

```bash
npm run live-documentation:inspect -- --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts
```

```text
Path from scripts/live-documentation/generate.ts to packages/engine/src/live-docs/core.ts, 2 hop(s): each file uses the next.
  1. scripts/live-documentation/generate.ts […] uses packages/generator/src/generator.ts […]
  2. packages/generator/src/generator.ts […] uses packages/engine/src/live-docs/core.ts […]
```

Without `--direction`, `inspect` searches `outbound` first and then `inbound`, telling the shortest route from `--from` to `--to` (`uses` or `is used by`).

### Symbol-level pathfinding

Ask about specific public symbols with `path#Symbol` or `path:Symbol`.

```bash
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts#generateLiveDocs --to packages/engine/src/live-docs/core.ts#analyzeSourceFile --json
```

**Check the first and last references before attributing a path to a symbol.** If a reference identifies only the starting file, the CLI can accept any starting symbol in that file. At the other end it can miss a real reference when the displayed name contains spaces or punctuation. In that case try the stored anchor, such as `#symbol-design-philosophy` for the heading “Design philosophy”.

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

Lists every file reachable within `--max-depth` (default 25), nearest first, separated by `outbound` (what it depends on) and `inbound` (what depends on it). This is the exact walk backing the Explorer's **Path to** destination list.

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

Choose a file, symbol, or directory in the search bar to make it the newest pin, then use **Path to** to pick a destination. Reachable matches display their hop count; unreachable matches sit behind a disclosure fold.

- **Shared report:** both 2D and 3D render a clickable hop strip above the map reading from your chosen start to your chosen destination, naming the relation between hops (`uses` or `is used by`). Each hop button and **Clear** are keyboard-accessible (`Tab`, `Enter`/`Space`); long routes scroll horizontally with fade indicators to keep the focused hop visible.
- **Transient 2D route mirroring:** at rest, 2D places offerings on the left and consumers on the right. When you ask for a path starting from the consuming end, 2D **transiently mirrors** the canvas so the path reads left-to-right from your start card while keeping offering and using colours intact — without altering your saved Mirror preference. Clearing the destination restores your normal orientation.
- **What the route proves.** The Explorer searches between files, then marks any symbols you selected. A path can exist between two configuration files even if the setting you picked has no connection to the other file. Look at where the 2D wire actually ends. In 3D the line represents the file pair.
- **Search order.** The Explorer checks provider-to-consumer first and then consumer-to-provider. The CLI defaults to the opposite order for files and uses a separate search when you supply a symbol.
- **Persistence:** inspecting a hop, switching between 2D and 3D, reloading, or sharing a link preserves the active path. Visiting **World Map** or **Knowledge Center** hides the strip without discarding the question.

---

## Complete CLI Options

All `live-documentation:inspect` flags (`--from`, `--to`, `--reachable`, `--groups`, `--communities`, `--at`, `--words`, `--between`, `--direction`, `--max-depth`, `--json`, `--verbose`) live in one canonical place: [CLI Reference — `live-documentation:inspect`](cli-reference.md#live-documentationinspect).

---

## Related Guides

- [Getting Started](getting-started.md)
- [Visualizing Your Codebase](visualizing-codebase.md)
- [CLI Reference](cli-reference.md)
