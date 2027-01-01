# Tracing Impact with Live Documentation

_Updated 2026-12-19. Example outputs are snapshots._

When you change a file, what else moves? Live Documentation answers with dependency pathfinding: the shortest chain between any two artifacts, every direct neighbour, or everything reachable from a file or from the system's entry points.

---

## Tracing from the Command Line

Run these examples against a [scan of the Live Documentation checkout](getting-started.md#your-first-cli-session), or use paths from your own scanned project. The [CLI reference](cli-reference.md#live-documentation-inspect) lists all the options.

### Find the path between two files

```bash
live-documentation inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts
```

```text
Path from scripts/live-documentation/generate.ts to packages/engine/src/live-docs/core.ts, 2 hop(s): each file uses the next.
  1. scripts/live-documentation/generate.ts uses packages/generator/src/generator.ts: LiveDocGeneratorResult, generateLiveDocs
  2. packages/generator/src/generator.ts uses packages/engine/src/live-docs/core.ts: analyzeSourceFile
```

After the colon stand the names the first file uses in the second, or in an answer told the other way, those of the first that the second uses. They say what kind of path you were given. In our payments sample a script reaches `Web.config` through the request it sends, and the names `Post` and `Get` show that it is not the value on its page.

With no direction specified, both the Explorer and `inspect` look for what the start uses first. If that fails, they look for its users. You get a shortest route in the first direction that succeeds. Where several are equally short, both show the first one found and say how many there are ("One of 4 equally short paths").

### Symbol-level pathfinding

Ask about a public symbol with `path#Symbol`. Try these two questions about the same function.

```bash
live-documentation inspect --from packages/generator/src/generator.ts#generateLiveDocs --to packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions --json

live-documentation inspect --from packages/generator/src/generator.ts#generateLiveDocs --to packages/engine/src/live-docs/core.ts#analyzeSourceFile --json
```

The first succeeds and exits 0. The scan identifies `options` as a parameter on `generateLiveDocs` and connects it to `GenerateLiveDocsOptions`. Look under `hops[0].references`. Each end of the answer, and of every hop, is named by its address: `{ "address": "packages/generator/src/generator.ts#generateLiveDocs", "kind": "row", "path": "packages/generator/src/generator.ts" }`.

The second returns **File path only** and exits 2. The file imports `analyzeSourceFile`, but the reference says nothing about which function uses it. The JSON gives you the import under `filePath` and lists `"from"` under `unconfirmed`. A longer chain also needs evidence at every handoff. If one reference arrives at a row and the next leaves a different row, the two references alone cannot establish a path through those symbols.

For example, the [Payments hub](https://github.com/jfjordanfarr/Live-Documentation/blob/main/tests/integration/programs/csharp/estate/Hub/App.config#L12) names two WCF clients. Only `PaymentService.Consumer.Production` lists the address in [the payment service](https://github.com/jfjordanfarr/Live-Documentation/blob/main/tests/integration/programs/csharp/estate/PaymentService/App.config). You can follow that wire in either direction. Staging names a different address with no matching listener in this scan. The hub also offers its own address. A path through the file cannot tell you which client a running hub chooses.

### Symbols that share a name

A symbol's address is its file and its name. Where several symbols of one file share a name, the name alone names all of them, and `inspect` refuses it and lists each by the address that tells it from the others:

```text
…/Overloads.cs exposes 3 symbols named Mix: Mix(Mixer[]), Mix(ref Mixer), Mix(Mixer,Mixer); give one in full, as …/Overloads.cs#Mix(Mixer[]).
```

An address adds only what is needed: the kind (`#Widget~interface`), the type that holds the symbol (`#Order.OrderId`), or its parameter types (`#Get(string)`). It holds no position, so an overload added above another does not change what an address means. Put an address that holds a space in single quotes; a `#` in a path is written `%23`, a `'` `%27` and a `%` `%25`. A colon no longer names a symbol: `path:Symbol` is refused with the spelling to use.

### What joins the things you hold

`--held` answers what the maps draw for a set of pins and an opened folder: every reference among the things you name, and what joins them to other files.

```bash
live-documentation inspect --held packages/generator/src/generator.ts --held packages/generator/src/generatorCore.ts
```

```text
Held: 2 files.
  packages/generator/src/generator.ts
  packages/generator/src/generatorCore.ts
Among them: 9 references.
  packages/generator/src/generator.ts uses packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions  (import: generatorCore.GenerateLiveDocsOptions)
  …
  packages/generator/src/generator.ts#generateLiveDocs uses packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions  (parameter options: GenerateLiveDocsOptions)
Beyond them: 158 references to or from what is not held, in 93 files (--beyond lists them).
  packages/generator/src/generator.ts: uses 12 files, is used by 59 files
  packages/generator/src/generatorCore.ts: uses 21 files, is used by 10 files
Nothing reported unread on the 2 files held.
```

A held thing is a file, a directory (`packages/generator/src/`), a symbol (`path#Symbol`) or a file's internals (`internals:path`): references the scan cannot assign to a named row in that file. These can include calls inside public functions. A held symbol shows its own references and its file's references that name no symbol, each printed as the file, never moved onto the symbol. `--beyond` lists the references to and from other files; `--json` carries every reference with its ends, kind, label and parameter.

### Direct neighbours (inbound or outbound)

```bash
# Who depends on this file?
live-documentation inspect --from packages/engine/src/config/liveDocumentationConfig.ts --direction inbound

# What does this file depend on?
live-documentation inspect --from packages/generator/src/generator.ts --direction outbound
```

Without `--to` or `--reachable`, `inspect` lists direct neighbours (up to 200 per direction with any remainder counted), followed by `Left Unlinked` reasons, author documentation references (`documentation.names` / `documentation.namedBy`, never followed by paths or reachability), and related Markdown (`Cites:` / `Cited by:`).

### Everything a path reaches from one file

```bash
live-documentation inspect --from packages/generator/src/generator.ts --reachable --direction both
```

Lists every file reachable within `--max-depth` (default 25), nearest first, separated by `outbound` (what it depends on) and `inbound` (what depends on it). The Explorer’s **Path to** field uses the same file walk without the default depth limit. A named starting row also lets it count steps along a supported sequence of rows.

### What the entry points reach

```bash
live-documentation inspect --reachable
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
live-documentation inspect --from packages/engine/src/tooling/pathUtils.ts --direction inbound --json

# After adding a dependency: verify the chain
live-documentation inspect --from scripts/live-documentation/inspect.ts --to packages/engine/src/live-docs/graphFiles.ts

# Before moving a folder: every reference inside it, and what crosses its edge
live-documentation inspect --held packages/engine/src/live-docs/history/ --beyond

# Find tests covering a source file (tests import the code they exercise)
live-documentation inspect --from packages/generator/src/generator.ts --to packages/generator/src/generator.test.ts --direction inbound
```

---

## Paths in the Explorer

Choose a file, symbol or directory, then ask **Path to** for a destination. The counts tell you how many files the answer visits, including both ends. Or choose a World Map connection and press the line icon beside one of its references. Each filename still opens its own neighbourhood.

Both 2D and 3D tell the story from your start, using the words **uses** or **is used by**. In 2D the cards turn to read in that direction for this path. **Clear** restores your usual orientation and keeps your pins.

- **Follow a reference.** In 2D, look for the wire on its actual rows. Where the scan knows only the file, the wire ends at the card itself. In 3D several references between the same files can share a line. Return to 2D for individual rows.
- **Check the claim.** If you see **File path only**, the search fields still tell you what you asked. The steps show only what the scan supports. A commit in history can show which files were joined at the time.
- **Send a step.** Use the arrows beside the counter to move along the path. Select a step to read its evidence. Open any extra symbol rows you want the recipient to see. Share the link or View Code. Clear **Include how I arranged it** for a shorter code that keeps the step and leaves the arrangement to your colleague. If you followed a World Map reference, your colleague can also return to that connection. If the reference is missing from their scan, the map says so.

---

## Complete CLI Options

All `live-documentation inspect` flags (`--from`, `--to`, `--held`, `--beyond`, `--reachable`, `--stops`, `--groups`, `--communities`, `--at`, `--words`, `--between`, `--direction`, `--max-depth`, `--json`, `--verbose`) live in one canonical place: [CLI Reference — `live-documentation inspect`](cli-reference.md#live-documentation-inspect).

---

## Related Guides

- [Getting Started](getting-started.md)
- [Visualizing Your Codebase](visualizing-codebase.md)
- [CLI Reference](cli-reference.md)
