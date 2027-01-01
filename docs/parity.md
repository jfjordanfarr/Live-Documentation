# Parity: the page, the command line and the pipeline

_Current, authored. As of 2026-12-16. The generated parity table below is held to the commands by `tests/integration/live-docs/parity.test.ts` (do not hand-edit between the table markers). The post-table summary tracks newer CLI parity additions awaiting ledger rows. Audience: the owner, the root agent ranking work, and builders adding to the page or the command line._

## Why it exists

The owner, 2026-11-21: "The primary user of the browser form is human users. The primary user of the CLI form is AI agents. Both need everything we give. They just enjoy it in different formats", and in the next message, that the command line "should also have an audience of _CICD pipelines_!" The guide's fourth value says each gets everything in its own form. Until this table nobody could say how far that is true. Each row is something a person can learn or do in the Explorer, set against the command, file or exported data that gives an agent or a pipeline the same fact or the same effect. Equivalent means the same fact, not the same gesture.

Each “yes” row checks the command against a recorded answer. [The original comparison](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/parity/README.md) includes the output, timing and 24 scored runs of agents given only the command line. The browser checks the addresses printed by `link` in `tests/e2e/link-command.spec.ts`. Run the commands as `npm --prefix <checkout> run live-documentation:<command> --`. The original comparison used a wrapper for the one-word form.

## The page against the command line

<!-- parity table: printed from tests/integration/live-docs/parity-ledger.json by scripts/doc-tools/parity-table.ts -->

| In the page | For an agent or a pipeline | Equivalent? |
| --- | --- | --- |
| **Knowledge Center** | | |
| Entry points by reason, what they reach, what nothing reaches, what is not read, what only tests reach | `inspect --reachable` (`--json`) | yes |
| The disconnected groups and the lone files | `inspect --groups` (`--json`) | yes |
| "Reachable from" a file | `inspect --from <file> --reachable` | yes |
| "Reachable from" a directory | `inspect --from <directory> --reachable`: what a path reaches from any of its files, its own not listed | yes |
| The counts: files, links, references, dependencies outside the scan | `inspect --groups` counts files; no command totals links or references | no: lacks part |
| Most used and most using files | none; `<root>/scan.fpk` holds each file's inbound and outbound, unranked | no: no command |
| Symbols nothing references | none | no: no command |
| What a file's authored words cite, and what cites it | `inspect --from <file> --json`, its `documents.cites` and `documents.citedBy` | yes, as JSON only |
| Download the docs as markdown or a zip | `export-markdown --output <dir>` (or `--file <path>`) | yes |
| Download the panel's facts as JSON | `inspect --reachable --json`, `inspect --groups --json` | yes |
| **World Map** | | |
| Things, regions, doors, wires with their basis, ghosts, what each stands on | `board <board.md>` | yes |
| A wire's evidence: which files make it | `board <board.md> --files`: under each wire the file that uses and the file it uses, at most 20, the rest counted | yes |
| Every reference behind a connection, down to named rows and parameters | `board <board.md> --json` includes each wire's full `lines` list | yes, as JSON only |
| A thing's files | `board <board.md> --files` lists up to 20 files per thing and counts the rest. `--json` gives all of them. | yes |
| **Local Map, 2D and 3D** | | |
| A file's direct users and uses | `inspect --from <file> --reachable --direction inbound` (or `outbound`) `--max-depth 1` | yes |
| A file's neighbourhood a few hops out | the same with `--max-depth <n>` | yes |
| Which rows carry each reference between two files | `inspect --from A --to B --json` lists each hop's `references` with the anchors and parameters the scan recorded | yes, as JSON only |
| A folder opened: its files and how they connect inside and out | `inspect --held <directory>/` lists every reference among its files, and counts the other files they use and are used by; `--beyond` lists those references | yes |
| Several pinned files with every reference among them | `inspect --held A --held B --held C#Symbol` lists every reference among the held files and symbols, and counts for each what joins it to other files. A held symbol also shows its file's references that name no symbol, each printed as the file; `--held internals:A` holds only those | yes |
| A name opened into what it is made of: its fields with their types, then theirs, down to plain types | `inspect --made-of <file#Symbol>` (or a file, for each of its symbols; `--json`); `link --made-of <file#Symbol/part/part>` hands over the map with it open | yes |
| A line of an open name pressed: everywhere the same name goes on along the uses between files, as a likeness | `inspect --follow <file#Symbol/part>` (`--json`) | yes |
| A file that others name and that is not there: the empty frame beside what names it, and the list of them all in the Knowledge Center | `inspect --from <where it would stand>` says who names it (`--json`); `inspect --stops` lists them all under `Unanswered` | yes |
| **Search and the path** | | |
| Find a directory, file or symbol by a few words | none; `grep` over exported Markdown or source | no: no command |
| The shortest path in the preferred direction, in the order asked, and how many others are as short | `inspect --from A --to B` (`shortestPaths` with `--json`) | yes |
| The path between two symbols | `inspect --from A#S --to B#T` follows references through the same row at each intermediate file | yes |
| A file route when the named connection cannot be established | `inspect --from A#S --to B#T` exits 2, names the missing evidence and gives the file route separately | yes |
| A path to or from a directory | `inspect --from A --to <directory>` (or a directory as `--from`): the nearest file under it answers | yes |
| A route asked against the direction of dependency, told as asked | `inspect --from A --to B` finds it either way and says each file uses, or is used by, the next; with `--direction` kept to one way, it gives the command for the other | yes |
| When the files use one another, follow what the first file uses | `inspect --from A --to B` tries outbound first. Use `--direction both` to ask for both answers. | yes |
| **The reader** | | |
| Purpose, symbols, dependencies, Notes | `export-markdown --file <path>` | yes |
| **The history** | | |
| A file at a moment: whether it stood, its symbols, lines and links | `inspect --at <commit> --from <file>` | yes |
| What changed between two moments | `inspect --between <a> <b>` | yes |
| Reach from the entries at a moment | `inspect --at <commit> --reachable` | yes |
| The words of a file at a moment | `inspect --at <commit> --from <file> --words` | yes |
| A path at a moment | `inspect --at <commit> --from A --to B` gives the links between the two, not a path | no: lacks part |
| Who made a step (the authors toggle) | none | no: no command |
| **Links** | | |
| Tell a story of the board, or share it at a step | `scan board` prints a board's stories, step by step; `link --story <title> --step <n>` opens one there | yes |
| Share a Local Map view with or without layout settings | `link --pin <file>` accepts pins, folders, subject, perspective, the 3D layout, Display switches, a destination and `--step`, and with `--made-of <file#Symbol/part/part>` the names that stand open. Add `--without-tuning` to use the recipient’s settings. | yes |
| Open or inspect a shared view link, `ld:` view code, or plain address against this scan | `inspect --view <link>` (or pipe via stdin; `--json`) decodes Format 4 links and plain addresses through the page's own gate, exiting 0 when complete, 5 when names are missing or ambiguous, and 1 on refusal | yes |
| **Only the command line, for now** | | |
| (not drawn yet) The declarations a file's documentation names, and the files whose documentation names it: the author's word, never counted as a use | `inspect --from <file>`, after the neighbours, under headings of their own (`--json`: `documentation.names`, `documentation.namedBy`) | the command line's own |

**33 of 40 rows have an equivalent**, including 3 available only as files or JSON. Of the 6 gaps, 4 have no command and 2 have a partial answer. The command line alone answers 1 more.

<!-- end of the parity table -->

## The gaps by cause

- **No command exists** (4): most used; symbols nothing references; search by words; the authors of a step. Two were mended on 2026-12-16 by `inspect --held`, which answers a folder and how its files connect, and the pinned set's references, from the rule the maps draw by (twenty seeded sets give the same connections as the page: `tests/integration/live-docs/held-parity.test.ts`). The seventh, an Explorer link for a view, was mended on 2026-11-29 by `link`, which prints the page's own share link with its pins, after links an agent handed the owner on 2026-11-27 opened with none (the owner that day: "Link loaded without the pin set though").
- **A command exists and lacks part** (2): the totals of links and references; a path at a moment. Five were mended on 2026-11-22: the reverse question, which became the answer itself when the owner chose that a route is told as asked; a wire's files and a thing's files, which `board --files` lists; and a directory as a path's start and end and as the start of a reach, by the engine's `under`, the rule the Explorer's path ends read, checked in the built page (Knowledge Center: "PaymentService reaches 8 of the other 30 files.", as `inspect --from PaymentService --reachable` counts 8).
- **Output not of a stable or bounded shape:** none now. Two were mended on 2026-11-22: `lint` printed its warnings in another order each run, and now reports in the order of the docs' paths; `inspect --from <file>` without `--to` or `--reachable` printed every terminal path whole (ten paths of up to eleven files for one estate file, limit 200), and now lists the file's direct neighbours, counted, at most 200 a way.
- **Asks a question mid-run or needs a network:** none found. Every command finished with its input closed, opened no network connection under `strace`, and gave the same exit in a namespace with no network.
- **Only a script of this repository** (1): the SlopCop audits (`slopcop:*`) remain this repository's own checks. Every user-facing command now runs through the compiled 5-verb `live-documentation` CLI (`dist/cli/live-documentation.cjs` beside its sibling `assets/` folder, exposed via root `package.json` `"bin"`, running standalone with Node 26 alone—no `tsx` and no `node_modules/`), with invocation-aware `--help` and reverse commands alongside the checkout `npm run live-documentation:*` aliases.
- **The command line can do what the page cannot** (5): since 2026-11-22, an author's documentation reference, which the page does not draw yet and which the table lists as the command line's own; `generate --check`, which fails when `<root>/scan.fpk` is missing or differs from source; `lint`; `--between` any two commits, where the page steps; and `--json` of every answer.

## Recent CLI additions (2026-11-25 to 2026-12-16, awaiting ledger rows)

These user-facing CLI equivalents landed after the 2026-11-29 ledger pass and are documented in full in [CLI Reference](guides/cli-reference.md); add ledger entries to `tests/integration/live-docs/parity-ledger.json` and regenerate the table with `parity-table.ts --write` when extending the test suite:

| In the page | CLI / Pipeline equivalent | Status |
| --- | --- | --- |
| Scanning page one-list leave-out screen | `live-documentation scan leave-out` (`--use-gitignore`, `--propose`, `--explain`, `--write`, `--json`) and `scan --leave-out` | equivalent shipped (2026-11-25) |
| Compact binary `.fpk` scan save/open and on-demand Markdown export | `live-documentation scan` (writes `<root>/scan.fpk`, or `--stored-form <file>`), `export`, `pack --from-stored-form <file> --single-file <html>`, `pack --blank` | equivalent shipped (2026-11-25; sole substrate 2026-12-09) |
| One scene: save the history as a song (MP3) or its notes (MIDI) | `live-documentation export song <map>` (`--speed`, `--output`) | equivalent shipped (2027-01-01; the same bytes) |
| 3D Flow emergent Leiden communities | `live-documentation inspect --communities` (`--json`) | equivalent shipped (2026-12-06) |
| Knowledge Center unified 8-reason reading-stop inventory | `live-documentation inspect --stops [--from <file\|dir>]` (`--json`) | equivalent shipped (2026-12-16) |
| Popped 3D directory shells, all 5 Display toggles, offline `ld:` codes, and `file://` links | `live-documentation link --pop <dir>`, `--code`, `--tests`, `--assets`, `--docs`, `--unsupported`, `--view-code`, `--base file://...` (`link --compare` is not yet a CLI flag) | equivalent shipped (2026-12-01 to 2026-12-16) |

When the two files use one another, the Explorer and `inspect` both prefer what the first file uses. A named question seeks a chain of references that identifies the requested rows, in either direction by default, before offering a file route. For example, the estate's `PaymentHub` implements `IPaymentHub`. The scan attributes the import of `IPaymentService` to the file alone. [The reference checks](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/routes/README.md) also cover the address and staging cases.

## What is the page's by nature

None of these is a fact; each is how a person sees facts, so the command line needs none.

- The camera: orbit, zoom, pan, fit and centre. A view has no camera in text.
- Motion between 2D and 3D, and the transitions of opening and following. They keep a person's bearings; text has none to keep.
- Layout and Tuning's levers, the palette and the frame. They place pictures.
- Hover peeks, focus rings and the key. They explain a drawing.
- Back and Forward. A shell's history is its own.
- Labels kept clear of each other, directory bands and membranes. They are drawing.
- Dragging a World Map piece. The effect worth keeping is the board's text, which is a file.

## For a pipeline

Each command run twice on the same input, with its input closed (2026-11-22, estate copies and a two-commit repository made from it).

| Command | Exit codes seen | Same input, same bytes? | Can it prompt? | Network? |
| --- | --- | --- | --- | --- |
| `generate` | 0 | yes (`<root>/scan.fpk` carries no wall-clock `generatedAt`) | no | no |
| `generate --check` | 0 current; 1 missing or different | yes | no | no |
| `generate --dry-run` | 0, stale or not | yes | no | no |
| `lint` | 0; 1 on a missing/invalid scan or link violation | yes, since 2026-11-22 (before, warnings in another order each run) | no | no |
| `inspect` (any, `--json`) | 0 on success. For a path asked with `--to`: 0 found at the precision asked, 2 a file path only where a symbol was asked, 4 no path found. 1 when the question could not be asked: an unknown name, a name several symbols share, the same two ends, an unreadable scan or invalid input | yes | no | no |
| `link` (`--json`; 2026-11-29, this repository) | 0; 1 on a name the docs do not hold, a symbol not exposed, Hops the layout does not draw or contradicting options | yes | no | no: its only sockets under `strace` were its runner's local pipe, and it gave the same bytes in a namespace with no network |
| `board <file>` | 0; 1 on a missing or malformed board, with the line | yes | no | no |
| `history` | 0 | yes, resumed and from nothing | no | no |
| `visualize` | 0 | yes | no | no |
| SlopCop audits | this repository's scripts; not run on another folder | | | |

## How the table is kept true

Decided by the root on 2026-11-22: a ledger and a test, as the oracles' registers of measured misses are held. Each row of the table is an entry of [the ledger](../tests/integration/live-docs/parity-ledger.json), and the table above is printed from it by `scripts/doc-tools/parity-table.ts --write`. [The test](../tests/integration/live-docs/parity.test.ts) runs every entry's command over the estate sample, or over a two-commit scripted repository with its history, and fails in three cases:

- **An equivalent stops answering** when it gives a different exit than expected (usually 0), or its standard output no longer holds what the row expects. The test reads the streams separately so an error message cannot pass for an answer.
- **A gap starts answering:** it exits other than 1, or its standard error no longer shows the symptom its entry names (a gap shown by an answer that lacks part names its own exit and stream), so the mend that closes it moves its row in the same commit. A gap with no command is probed by the option its smallest design would take, which is refused today.
- **The table here differs** from what the ledger prints.

It runs the commands four at a time. **Not held:** that every control of the page has a row. Until a cheap and honest definition of "a control" is found, a control added to the page without a row goes unnoticed, and so does a gap whose option takes another name.
