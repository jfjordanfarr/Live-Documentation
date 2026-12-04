# What a file left unlinked, said by its doc

Historical: a record of 2026-12-04, made by a builder (Claude Opus 5.5, label `census`) for the root (Claude Fable 5.2), on a worktree reset to `33da6034d`. The root's brief: every reader built that day says what it could not join only at the command line's last lines, so the page (the showing in a few days is the page alone, on legacy .NET code) is silent about everything it declined to draw. "The map does not lie ... what was unread, left out or hidden is said", and "Everything the Explorer or CLI shows must be derivable from the Live Docs ... never add a private side channel": the doc says what its file left unlinked and why, and every consumer takes it from the doc.

## 1. The notices, sorted

Every notice a run prints is a `SourceNotice` one reader gives of one file's own text, so every one is placed on that file's doc. Twenty-one reasons, each one constant:

| Where | Reasons |
| --- | --- |
| `aspnet.ts`, `DIRECTIVE_REASONS` | paths several projects hold; no file in the workspace holds; two files match without regard to case; from the site's root |
| `csharp.ts`, `ASMX_REASONS` (said on the `.asmx`) | no code-behind of the scan; no class of the name; two classes of the name; partial without `[WebService]`; no contract of its own |
| `csharp.ts` | `TYPE_NAME_REASONS`: several projects in reach declare; declared only outside the project's reach. `SERVICE_CONTRACT_REASONS.several` |
| `openings.ts`, `SQL_SEVERAL_CREATORS` | names several scripts create (given by the C#, PowerShell, SQL and designer readers) |
| `dotnetConfig.ts`, `ENTITY_MODEL_REASONS` | several `.edmx` files in reach answer; none does |
| `dotnetProjects.ts`, `ASSEMBLY_REFERENCE_REASON` | a HintPath that names no one project's build |
| `powershell.ts` | loads whose path the text does not fix; loads whose fixed path no file holds |
| `sourceAnalysis.ts` | TypeScript imports, and re-exports of everything, of a path where the scan finds no file |
| `leftOutPaths.ts`, `LEFT_OUT_NOTICE` | connections to files the scan left out |

- **Left out** is not written twice: the doc already says it, each such line `` `a file left out` (left out) ``. The reader no longer gives the notice; the run counts it from those lines.
- **Not this section, and left to their owners:** the `Not read` counts and files whose bytes are not text (`parse`'s "unsupported"); `Partly read` (the doc's `Unread Lines`, already).
- **Owed, not this milestone:** which rule read a file's bytes (UTF-16, Windows-1252), per file and in no doc; a Metadata line, as the root ruled.
- **Not placeable on a file:** "Could not map N files". No doc stands for such a file, so it stays the run's.

## 2. The form

The root's change to the proposal, weighed and taken: the names grouped under their reason, the reason written once as the parent item.

```
<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- names several scripts create, left unlinked
  - `rb_GetSearchableModules`
- type names several projects in reach declare, left unlinked
  - `PortalSecurity.GetRoles`
<!-- LIVE-DOC:END Left Unlinked -->
```

- After the Dependencies, before Cited By. Absent when there is nothing to say, so every other doc keeps its bytes.
- The reason is the reader's constant unchanged; the reasons in the order of their words, the names in theirs, each once. A reason is words on one line, with no control character and no half of a surrogate pair; the writer refuses any other, and a reason with no name.
- The nested list cost nothing elsewhere: the grammar's own reader reads it; the merge tool for Live Docs splits at the first marker and regenerates; the lint reads docs through the grammar; the history's rows do not carry the section (nor `Unread Lines`), so `--at` cannot show it yet.
- Room for the trial of the morning (`ca359f0d2`, unmerged): a name's candidates after a colon on its own line (`` - `dbo.usp_Purge`: one of [...], [...] ``), with no third level.
- A name a later reader learns to join is simply not written; a reason with no name left goes with it.
- The heading is reserved, so that no symbol's heading takes its anchor.
- The graph holds it on the file as `leftUnlinked`, apart from edges and neighbours: no walk, path, reach, unreachable answer or view reads it. A map of several scans carries it as it is.
- The stored form carries it: file mark bit 5 *(moved to bit 6 on 2026-12-04 at the merge onto `day/2026-12-04`, because `parse`'s `unreadWhole` took bit 5)*, `reason:sid list(name:sid)`, a reason held once in the scan's table; text form `[path,"left-unlinked",[{"reason","names"},…]]`. A scan with no notice keeps its bytes exactly.

**Decided, and why.** A broken path a reader keeps as a dependency line with no link (TypeScript's missing import, a directive's path) is also named under its reason, so the doc says it twice. Kept so: the line is the code's use as written, and the reason, which the line does not carry, is what this section adds ("left unread and labelled as written" points at that line). Left out is the one reason whose line carries its own why, and is not repeated.

## 3. Cost, measured

The proposal's form, one line a name, measured before building from the run's notices (`notice-cost.mts`, its first version, the commit's parent):

| Scan | Files | Lines | Bytes | Share of the docs |
| --- | --- | --- | --- | --- |
| Appleseed | 214 | 535 | 61,421 | 0.65 % of 9,433,832 |
| BugNET | 74 | 823 | 72,562 | 1.36 % of 5,343,292 |
| WebsitePanel trunk | 374 | 1,352 | 155,883 | 0.97 % of 16,010,834 |

As built, grouped (`notice-cost.mts`: the docs' sections summed; the stored form written as it is and with every section taken away):

| Scan | Files | Reasons | Names | Docs: bytes | Share | Stored form: bytes | Share |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Appleseed | 214 | 217 | 535 | 47,162 | 0.50 % of 9,480,994 | 1,991 | 0.31 % of 640,584 |
| BugNET | 74 | 74 | 823 | 39,761 | 0.74 % of 5,383,053 | 2,935 | 0.77 % of 379,370 |
| WebsitePanel trunk | 374 | 374 | 1,352 | 91,479 | 0.57 % of 16,102,313 | 6,730 | 0.63 % of 1,068,771 |
| WebsitePanel branches | 1,211 | 1,220 | 5,187 | 328,925 | 0.62 % of 52,713,861 | 17,030 | 0.72 % of 2,365,048 |
| WCF samples | 41 | 41 | 131 | 10,380 | 0.11 % of 9,238,884 | 933 | 0.28 % of 327,536 |

Grouping saved a quarter to a half of the docs' bytes (BugNET's 788 names under one reason most).

**Kinds met on a real scan**, by the run's last lines: names several scripts create, type names several projects declare, type names outside the reach, paths several projects hold, paths no file holds, paths from the site's root, an assembly reference's HintPath (WebsitePanel's branches, 1), service contracts two files declare (the WCF samples, 2). **Not met on any scan here:** the five ASMX reasons, paths two files match without regard to case, the two Entity Framework model reasons, PowerShell's two load reasons, TypeScript's two. Each is held by its reader's cases.

## 4. The independent review

A subagent of the builder's tier, given the code and the conditions and none of these readings: 40,000 random docs read back as written; the stored form's bytes without a notice identical under the old and new code on 31 scans; no line by the back door; counts that agree; escaping whole. Mended, each now a case:

- **High:** a path the scan left out was written into the doc wherever a reader named it only in a notice: a PowerShell load that names no file, and a project's HintPath. A notice that names a path now hands the path's text apart (`SourceNotice.path`), and the one rule for paths left out (`withholdLeftOutPaths`) looks at each word of it; such a notice is counted as a connection to a file left out (`leftOutPaths.test.ts`).
- A reason's rule matched its words badly at its ends (U+0085), let a control character through, and let the doc take a half surrogate the stored form refused; one rule now, in both (`document.test.ts`, `storedForm.test.ts`).
- The stored form's specification linked this record before it existed.

Not mended, and said: the reader's names of the PowerShell reason whose path the text does not fix carry the line (`line 3: …`), so an edit above moves them; `--from --json` lists names where `--reachable --json` counts them. The review's point that Knowledge Sources held the section inside the walk's, which the reach choice does not change, was borne out by the browser case of the "Reachable from" field, whose headings it changed: it is a section of its own now, after the walk's.

## 5. Where it is said now

- **The doc**, and so the graph, the stored form, the scanning page and the facts download.
- **The run's last lines**, counted from the docs written (`generator.notices.test.ts`).
- **`inspect --from`**: the file's own, by reason, after its neighbours; `leftUnlinked` in `--json`. **`inspect --reachable`**: the scan's names by reason, with their files in `--json` (`inspect-cli.test.ts`, the `left-unlinked` fixture).
- **Knowledge Sources**: "Left unlinked", a section of its own after the walk's (the brief put it beside Unsupported and Partly read, inside the walk's section; see section 4), its names counted, each reason folded with its count, opening to its files, each file to its names.
- **The reader**: each reason folded beneath the file's true lines, its count in a dashed pill and its words italic (the design system's rule that italic stands for what is not drawn, its edge dashed as the Internals row's), opening to the names. The stills and what is seen in them: [`Screenshots/left-unlinked/`](../../Screenshots/left-unlinked/README.md).
- **The map**: nothing, as the brief asked; a sign on a card is the owner's to choose.

## Commands

- `npx tsx --tsconfig ./tsconfig.base.json notice-cost.mts <workspace>…` over pinned copies of the standing run's corpora.
- `npm run live-docs:visualize -- --workspace <copy> -o <bundle>`, then `node scripts/browser-lane.mjs --label census -- npx tsx --tsconfig ./tsconfig.base.json left-unlinked-stills.mts <bundle> <out> <file> graphiteVivid paper`.

**Commands refused** by the harness, none worked around: a byte dump of one line piped from `sed` to `od`, with a `grep` after it, to see whether a pattern held raw line separators (the file was read instead, and the pattern written with escapes).

**Not shown:** WebsitePanel's branches, the scan holding the most kinds, closes the page in a headless browser within five seconds of loading its 98 MB bundle, before the map settles; the stills are of Appleseed and the WCF samples instead. Whether the page itself fails at that size, outside the browser lane's launch, is not known.
