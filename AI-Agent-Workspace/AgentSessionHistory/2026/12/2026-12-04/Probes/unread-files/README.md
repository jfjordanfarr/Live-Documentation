# Files the readers could not read: the census, the reader that says so, and the C# grammar mended

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `parse`) for the root (Claude Fable 5.2), on a worktree reset to `3f071bf8a`. It answers a fault another builder found that morning ([the service proxies' record](../service-proxies/README.md)): in WebsitePanel's trunk, `EnterpriseServer.Client/BackupProxy.cs` holds a parameter named `async`; the C# grammar the engine loaded gave a tree whose root was an error, and **the whole file read as no C# at all, 0 symbols, and nothing anywhere said so.** The brief asked for three things, in this order: a census with an oracle that does not share the reader's eyes; the reader saying when it could not read; and the grammar mended at its cause.

## How it was measured

- **The corpora**: every corpus of `scripts/real-repositories/corpora.json`, fetched by the standing run's own fetch (`fetch.ts`) into a cache of this builder's, and this repository's samples (`tests/integration`). `websitepanel-svn` is the same checkout as `websitepanel-trunk`, read whole.
- **[census.mts](census.mts)**: for every file of a tree-sitter language, decoded by the engine's own `decodeSourceText`, the tree's account (whether its root is an error, the outermost error nodes, the supposed tokens) and the lines the engine's `unreadLines` gives; the plain-text count of its declarations by [the oracle](../../../../../../../scripts/oracle/declarations.ts) (comments and strings written over by a lexer of each language's own, then a pattern; no parser); what the reader drew for it in the corpus's scan (the standing run's stored form); and, for C#, Roslyn's own parse. It parses the text as the file holds it, where the C# reader first writes `#if false` sections over: two files differ by that, both named below. `--grammar c-sharp=<wasm>` measures a candidate grammar in the engine's place.
- **[roslyn-declarations.cs](roslyn-declarations.cs)**: Roslyn 4.12's parser over every `.cs` file, its syntax errors and its type declarations, with no preprocessor symbol. **It found no syntax error in any of the 31,660 C# files of the corpora**: every file the grammar could not read is C# the compiler reads.
- **[scan-diff.mts](scan-diff.mts)**: two stored forms of each corpus compared file by file, symbols and dependency lines, for what a change did to the scans.

To run again (from the repository root, with a cache the standing run has fetched, `npm run proof:real-repositories -- --cache <cache> --output <out>`):

```
dotnet run AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/roslyn-declarations.cs -- <folders…> > roslyn.jsonl
npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/census.mts --cache <cache> --roslyn roslyn.jsonl [--languages csharp] [--corpora a,b] [--grammar c-sharp=<wasm>] > census.json
npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/scan-diff.mts <runs-before> <runs-after> [corpus…]
```

## The census of C#

Files with lines the grammar could not read, files read as no C# at all (the root an error), and the lines lost, with the C# grammar the engine loaded until today (`@vscode/tree-sitter-wasm` 0.3.0, tree-sitter-c-sharp 0.23.1) and with the one it loads now (below):

| Corpus | C# files | Unread before: files | whole | lines | Unread now: files | whole | lines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dnn.Platform | 3,973 | 117 | 3 | 3,700 | 29 | 0 | 1,946 |
| mojoPortal | 1,900 | 52 | 0 | 96 | 1 | 0 | 2 |
| BugNET | 810 | 5 | 1 | 3,859 | 0 | 0 | 0 |
| Appleseed | 845 | 1 | 0 | 1 | 0 | 0 | 0 |
| Subtext | 871 | 5 | 0 | 5 | 0 | 0 | 0 |
| WebsitePanel's trunk | 2,040 | 11 | 2 | 1,211 | 0 | 0 | 0 |
| WebsitePanel's whole export | 23,446 | 133 | 22 | 13,333 | 0 | 0 | 0 |
| eShopModernizing, BlogEngine, tSQLt | 653 | 0 | 0 | 0 | 0 | 0 | 0 |
| This repository's samples | 152 | 1 | 0 | 1 | 1 | 0 | 1 |
| **All** | 34,690 | **325** | **28** | **22,206** | **31** | **0** | **1,949** |

No file read whole before has an unread line now. In the scans with the old grammar, 12 files whose text declares 20 types were drawn with no symbol at all (Dnn 9 files, 11 types; WebsitePanel's trunk 3 files, 9 types: `BackupProxy.cs`, `ImportProxy.cs`, and `ImportController.cs`, 200 of its 235 lines unread); the whole export's scan ran out of heap before and after (2,048 MiB, as [this morning's wild and legacy scans](../wild-and-legacy/README.md) found), so its stored form holds nothing to count.

### The causes, each with its smallest reproduction

Each reproduction is in [the held test](../../../../../../../scripts/oracle/unreadLines.test.ts), read by hand, and parsed by Roslyn with no error.

| Cause | Files | Whole | Lines | Where | Mended by |
| --- | ---: | ---: | ---: | --- | --- |
| A contextual keyword written as a name: `bool async` passed on (`new object[] { async, … }`, `Run(async)`), `required.Checked`, `await` as a name | 99 | 25 | 18,353 | WebsitePanel (trunk 8, the export 88: every `wsdl.exe` proxy with a `Backup` or `Import` method), BugNET 3 (LumiSoft's `SmartStream.cs` whole) | the patch |
| A directive on a file's last line with no line break after it (`#pragma warning restore 1591`, as Visual Studio ends a web reference or a designer file; `#endregion`) | 53 | 0 | 53 | WebsitePanel 48, BugNET 2, Subtext 2, Appleseed 1 | the patch |
| A semicolon after a type's closing brace and a space (`} ;`) | 3 | 0 | 3 | Subtext | the patch |
| A collection expression (`Links = [];`, C# 12) | 124 | 0 | 369 | Dnn 74, mojoPortal 50 | upstream 0.24.0 |
| A null-conditional assignment (`item?.Selected = true;`, C# 14) | 6 | 0 | 19 | Dnn | upstream 0.24.0 |
| An interpolated verbatim string with a doubled quote (`$@"""version"": ""{v}"""`): the scanner loses its way and the root is an error | 3 | 3 | 545 | Dnn (`SetPackageVersions.cs`, `DnnFormComboBoxItem.cs`, `SiteSettingsController.cs`) | upstream 0.24.0 |
| Others upstream mended between 0.23.1 and 0.24.0 | 6 | 0 | 919 | Dnn 5, mojoPortal 1 | upstream 0.24.0 |
| **A conditional section inside a declaration or an expression**: `#if` between a class's name and its base list, around attributes, inside an argument list, splitting a `try` from its `catch` | 30 | 0 | 1,948 | the log4net Dnn holds 29 (`LoggingEvent.cs` 1,249 of its 1,520 lines, `OptionConverter.cs` 609 of 639), mojoPortal's `ModuleWrapper.ascx.cs` | **not mended**: each line is said unread, and the readers' ledger keeps the cause |
| A line separator (U+2028) C# takes for a line break, before `#if false` | 1 | 0 | 1 | the sample `LineSeparatorDirective.cs`, written to test exactly that | not mended; said unread |

Two files the census counts differently from the reader: `TriCheckedState.cs` (Dnn) and the sample `LineSeparatorDirective.cs` hold `#if false`, which the reader writes over before parsing; the census parsed the text as written.

### The other tree-sitter languages

| Language | Files | With unread lines | Whole | Lines | Files drawn with fewer declarations than their text makes |
| --- | ---: | ---: | ---: | ---: | --- |
| PowerShell (the engine's own grammar) | 2,274 | 101 | 1 (AL-Go's `WorkflowInitialize.Test.ps1`) | 2,313 | 5, 20 functions (dbatools' `Find-DbaInstance.ps1`, AzureStack's `asdk-prechecker.ps1` and `InternalBackupUtils.psm1`, AL-Go's `DetermineProjectsToBuild.psm1` and `TelemetryHelper.psm1`) |
| Python, Ruby, C and C++, Go, Java, Rust | 200 (the samples and a few corpus files) | 0 | 0 | 0 | none |

PowerShell's unread lines are now said like C#'s. Its causes were not grouped here; the PowerShell grammar is held to PowerShell's own parser by [the November 19 probe](../../../../11/2026-11-19/Probes/powershell-wires/README.md), and is the next grammar to read this way.

## What the reader says now, and where

A reader that draws from a tree hands on the lines its grammar could not read (`unreadLines` in `treeSitter.ts`: each outermost error node's lines; the line of each token the grammar had to suppose; where that token is one the grammar hides, as C#'s identifier token is, the line of the node that holds it; a root that is itself an error, every line). C#, Java, Go, Rust, C and C++, PowerShell and Python do; Ruby takes only comments from its tree and draws by patterns.

- **The Live Doc**: a Metadata line after the `Entry` lines, `- Unread Lines: 1-349` or `- Unread Lines: 553, 575-576, 1632`. What the doc's generated sections say holds for the other lines only. In this repository: `scripts/oracle/sql-scriptdom.cs` and `csharp-compiler.cs` (their `#:package` directives) with the old grammar, `Tools.Tests.ps1` and `LineSeparatorDirective.cs` with any.
- **The stored form**: the file record's mark bit 4 and a list of runs; in the text form `[path,"unread-lines",[[from,to],…]]` (`.mdmd/layer-3/stored-form.mdmd.md`, sections 4.3 and 8). The page's graph (`graphOf`) and the command line's (`deriveLiveDocGraph`) both carry it.
- **The command line, at the end of a run**: `[live-docs] Partly read, so their docs name the lines their reader could not read: scripts/oracle/csharp-compiler.cs (1-4); …`, every file by name with its lines (the sentence as first written, "Lines a reader could not read, of which the docs say nothing", read as though the docs did not say so; reworded the same day).
- **`inspect --reachable`**: a file nothing reaches with unread lines is listed as **partly read**, apart from the unreachable and from the kinds no reader handles: what its unread lines declare or use is unknown, so it is not dead code.
- **The standing run's table**: a column of files with lines not read for every corpus, a list of them, and a column by kind (`scripts/real-repositories`).
- **The Explorer's Knowledge Sources**, since the evening of 2026-12-04: a list "Partly read" beside "Unsupported", apart from the unreachable, each file with its unread lines ("lines 12"), and the same list with its lines in the panel's JSON (`reach.partlyRead`); the panel and `inspect --reachable` call the one walk (`reachability`) and the one wording of the lines (`lineSpansWords`), and agree file for file on this repository (315 unreachable, 24 unsupported, 1 partly read, 46 reached only from tests). Its first form left the files out of every list, and `knowledge-sources.spec.ts` caught it; the spec now holds the list too. [The still](knowledge-sources-partly-read.png).
- **Not yet**: the Explorer's cards (a fork for the root, below); the history's summaries (`history/summary.ts`), which carry no such field, so a past commit's reachability cannot tell a partly read file.

## The grammar: candidates and choice

Measured over the 325 files the old grammar could not read whole (and, for the chosen one, over all 34,690 C# files, for anything read before and not now):

| Candidate | Still unread: files | whole | lines | Bytes | Gzip (-9) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `@vscode/tree-sitter-wasm` 0.3.0 (tree-sitter-c-sharp 0.23.1), the engine's until today | 325 | 28 | 22,206 | 5,103,332 | 302,840 |
| upstream 0.23.5 (npm) | 198 | 28 | 21,830 | 5,350,581 | 316,572 |
| upstream 0.24.0 (npm; the same bytes rebuilt with this repository's `tree-sitter-cli` 0.27.1) | 186 | 1 | 12,461 | 7,252,213 | 396,986 |
| **0.24.0 with this patch** (`packages/engine/grammars/c-sharp`) | **31** | **0** | **1,949** | **7,352,243** | **406,952** |

Upstream had not mended contextual keywords as names: 0.24.0 still reads `{ async, taskId }` as an error. The patch (`grammar.patch`, 194 lines of `grammar.js` and `src/scanner.c`) adds `async`, `await`, `required` and `with` to the names the grammar allows (`with` after the census: this repository's own `scripts/oracle/sql-scriptdom.cs` names a pattern's designation so); keeps `async x => x` and `async () => { }` the async lambdas C# reads (a lambda's return type stands only before a parenthesized parameter list, C#'s own rule, and `async` before a lambda is a modifier of higher dynamic precedence); ends a directive at the end of the file through an external token; and lets the optional semicolon after a type follow a space. Upstream's 193 corpus trees all still pass; this folder's six fail on unpatched 0.24.0 and pass patched. The census was run again over all 34,690 C# files with the committed build, `with` among its names: the same 31 files and 1,949 lines, and no file read whole by the build before it or by the bundled grammar has an unread line.

**What it costs**: the page carries the grammar gzipped in base64, so the scanning page grows by about 139 KB (104 KB gzipped). Loading it into `web-tree-sitter` took a median of 23 ms against 13 to 15 ms (seven loads each, Node, the same machine, twice). Parsing every C# file of the census took 883.6 s against 866.5 s, the two run side by side at a load of 10 to 25 (2 % more). No measurement was made on a weak Windows machine.

**What the change of today did to the standing run's scans**, measured by [scan-diff.mts](scan-diff.mts) over the scans before (this morning's code, the old grammar) and after (the committed code and grammar), every corpus but WebsitePanel's whole export, whose scan runs out of heap either way:

| Corpus | Files changed | Symbols gained | lost | Dependency lines gained | lost | Files with lines not read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dnn.Platform | 38 | 182 | 17 | 18 | 3 | 29 |
| BugNET | 35 | 110 | 4 | 38 | 34 | 0 |
| WebsitePanel's trunk | 7 | 86 | 0 | 19 | 0 | 0 |
| mojoPortal | 3 | 9 | 0 | 0 | 0 | 1 |
| eShopModernizing, Appleseed, tSQLt | 0 | 0 | 0 | 0 | 0 | 3, 1, 3 (PowerShell) |
| dbatools, AL-Go, AzureStack-Tools, LazyWinAdmin | 0 | 0 | 0 | 0 | 0 | 46, 30, 9, 8 (PowerShell) |
| Subtext, BlogEngine, News Articles, utPLSQL, Bitwarden's SQL | 0 | 0 | 0 | 0 | 0 | 0 |

**One real loss, said nowhere:** log4net's `RollingFileAppender.cs` (Dnn) loses 11 methods (`OpenFile`, `GetNextOutputFileName`, `ExistingInit`, `ActivateOptions`, `RollOverTime` and six more). An `#if !NETCF` opens a `try {` whose `} finally { … }` stands in a second `#if`; reading both branches, 0.24.0's grammar matches the braces otherwise than 0.23.1 did and takes the methods after it for local functions of the method before, with no error on their lines, so they are neither drawn nor said unread. It is the unmended cause (a conditional section inside a declaration); the held test counts types, not members, and does not see it. Every other symbol "lost" was read by hand: it is the same symbol under a new heading, `Dispose (method overload 1)` where a file now draws a `Dispose` in each branch of an `#if`, or `class SmartStream (class)` where the file gained a constructor of its name, and a dependency line "lost" is a line into it whose anchor moved with it. In detail: files the old grammar lost gained their symbols and lines (WebsitePanel's two proxies, LumiSoft's `SmartStream.cs`, Dnn's three root errors); a symbol's anchor changed where a file gained an overload, and the lines into it moved with it. One shape changed under the reader: 0.24.0 gives a named attribute argument (`[ServiceContract(Namespace = "…")]`) a `name` field of its own, which the reader read as positional, so the estate sample's two WCF contracts fell back to `http://tempuri.org/`; `attributesOf` in `csharp.ts` reads the new field (the estate sample's tests caught it).

## The independent review, and what came of it

One reviewer of this builder's tier (`parse-review`), given the code, the corpora and the four guarantees and none of these conclusions, asked to break them:

| Found | Kind | Now |
| --- | --- | --- |
| A type, or a member, inside `#if` / `#elif` / `#else` around declarations was never drawn and never said unread: the reader's walk took the grammar's `preproc_if` for an expression. 15 declarations in 10 corpus files (log4net's `InterProcessLock` under `#if !NETCF`, mojoPortal's `Net35IOHelper` under `#if NET35`). Old, the old grammar the same | silent miss | **mended**: the reader walks every branch of a conditional section among declarations (`sectionedChildren` in `csharp.ts`), as its other rules read every branch; two reproductions in the held test, one ledgered (a type's header split across branches, whose lines are said unread) |
| `deriveLiveDocGraph` copied a doc field by field and left `unreadLines` out, so `inspect` called a partly read file unreachable | a field dropped | mended, with a test |
| The Explorer's Knowledge Sources lists reachability's `unread` under "Unsupported", "No reader handles these kinds of file yet": false for a C# file once its unread lines joined that list | mislabel | reachability now keeps such files apart, as `partlyRead`; the Explorer does not yet show that list (the fork below) |
| `withoutFalseSections` takes a `#if false` line inside a verbatim string for a directive and hides a real type after it, with no unread line | silent miss, old | not mended; the reader's own comment states the limit |
| The patched optional semicolon skips white space, so a type's node now ends at the next token; the held test stripped no `@` from drawn names; the oracle counts `foreach (var record in …)` as a record; the doc accepts a line number past what the stored form takes | small | the `@` mended; the others noted |

What held, in the reviewer's words: over all 32,481 C# files of eight corpora, a digest of the reader's whole answer under the old grammar and the new differed in 52 files, every one a file the old grammar could not read whole; 0 newly unread. 3,000 random mutations across Python, C#, PowerShell and C and C++: every tree with an error reported a line, every error node overlapped one, every reported line lay inside one.

## Decided here, and open

- **Decided: one fact, runs of lines.** Whether a file was read "in whole" or "in part" is not a second fact: a root that is an error spans every line, and a file with one bad statement says that one line. A tree-sitter tree recovers around a local error, so a reader's sections still hold what the rest of the file declares.
- **Decided: a Metadata line, not a section, and not the authored note.** Unsupported kinds keep their path-derived rule and their authored note; a file of a supported kind that could not be read is a generated, changing fact, so it is generated.
- **Decided: 0.24.0 with a patch,** over a patched 0.23.1, which would have needed every fix of upstream's year backported, and over unpatched 0.24.0, which keeps the WebsitePanel fault. One build script for every grammar of the engine's own, `packages/engine/grammars/build.sh <name>`, in place of PowerShell's own copy; it rebuilt PowerShell's committed wasm byte for byte.
- **Open, for the root and the owner: how the Explorer shows it.** The engine and the command line carry it; the page does not yet say it. Three forms, in words: (1) a file whose unread lines span it whole recedes as an unsupported file does, with the sentence "Live Documentation could not read this file's C#" in place of "cannot read .yml files yet", and a part-unread file shows the lines in its reader panel only; (2) a mark of the caution hue on the card's corner for any unread line, its lines under the pointer; (3) no sign on the card: a list "Partly read" in Knowledge Sources beside "Unsupported", and the lines in the reader panel. Recommended: (3) now and (1) for the whole-file case, since it reuses the sign the owner chose for "nothing of this is on the map"; (2) adds a sign of our own for a rare state. Whether a doc's runs cover the whole file needs the file's line count, which the doc does not carry; the reader knows it, and could write the runs as `all` when the root is an error, if the picture wants it.
- **Next** (as written at the second milestone; the first item was done at the third, below): the remaining cause (a conditional section inside a declaration), which besides its said lines cost `RollingFileAppender.cs`'s 11 methods said nowhere, and a held test of members as well as types; the PowerShell census grouped by cause, as C#'s is here; the history's summaries carrying the field; the Explorer's form (above); offering the patch upstream with its corpus tests.

## The third milestone, the evening of 2026-12-04: the silent loss mended, the reader panel, and two forms for the owner

Made by the same builder on a worktree reset to `1074dad90`, on the root's brief of that evening.

### The conditional sections the grammar cannot read

The grammar reads a section `#if` … `#endif` as one construct of its own, so it cannot read one that splits a statement or a declaration. log4net's `RollingFileAppender.cs` puts a `try {` in one `#if !NETCF` and its `} finally { … }` in a second. The grammar paired the braces otherwise than any build does and took the eleven methods after them for local functions: neither drawn nor said unread, the one silent loss of the census.

A grammar cannot mend this. C# compiles one branch of each section; a grammar that reads every branch at once cannot pair braces that each branch pairs differently. So the reader reads such a section as a build does (`withoutSplitSections` in `csharp.ts`):

- **Which sections.** One that a branch leaves a brace, a parenthesis or a bracket open in, or closes one it did not open. Also one the grammar could not read a line of: a class's header in `#if NETCF` … `#else`, with no bracket in it. Brackets are counted, and directives found, outside comments, strings, characters and the holes of interpolations (`codeLines`).
- **Which branch.** The one a build compiles that defines only the file's own `#define`s (`conditionInBuild`). That is `#if !NETCF` and not `#if NETCF`; an `#else` where no condition before it holds; none where none does. This is the build Roslyn reads with no symbol given, which the oracles read too.
- **The first branch was tried and given up.** log4net writes `#if NETSTANDARD` before branches only an older build compiles. Read alone, the first branch left a `using {` open and lost a method of `XmlConfigurator.cs`, which the member measure below found.
- **What is said.** The section's directives and its other branches are written over in spaces, their lines kept. The other branches' lines that hold anything are said unread, beside the grammar's own.
- **Everything else is as before.** A section whose every branch closes what it opens, and that the grammar reads, is read in every branch. A file with no `#if` is parsed once and its text is unchanged.

**The member measure** is `roslyn-members.cs`, the compiler's own list of the members the reader draws, and `members-held.mts`, which holds each corpus's scan to it. In the standing run of that evening, every member Roslyn sees with no symbol given is drawn on its own line:

| Corpus | Members Roslyn sees | Drawn on their line | On a line said unread | Neither |
| --- | ---: | ---: | ---: | ---: |
| Dnn.Platform | 32,918 | 32,918 | 0 | 0 |
| mojoPortal | 25,317 | 25,317 | 0 | 0 |
| BugNET | 6,857 | 6,857 | 0 | 0 |
| Appleseed | 9,221 | 9,221 | 0 | 0 |
| Subtext | 6,159 | 6,159 | 0 | 0 |
| WebsitePanel's trunk | 38,529 | 38,529 | 0 | 0 |

**The standing run, strict, all seventeen corpora** ([the table](table-strict-third-milestone.md), at `1074dad90` with this change, beside [this morning's](../standing-run/table-at-b45f5264e-strict.md)). Every row is unchanged but two, and every hand-read line and procedure row is unchanged:

- **Dnn.Platform**: 20 files with lines not read, not 29; 144 lines, not 1,946. Files with symbols go from 3,898 to 3,899 (`OptionConverter.cs`), dependency lines from 23,843 to 23,848, and those linked to a file from 22,019 to 22,024. Among the files the morning's table names, seven leave the list: `RollingFileAppender.cs`, whose `#if !NETCF` sections the build with no symbol compiles whole, and `AppenderCollection.cs`, `AppenderSkeleton.cs`, `LevelCollection.cs`, `ExceptionPatternConverter.cs`, `PluginCollection.cs` and `Logger.cs`. It names only 20 of its 29, so the other two that left cannot be named from it. `LoggingEvent.cs` goes from 1,249 lines to 8. `SmtpAppender.cs` now says lines 396 to 461 unread, its `#else` branch of a split `#if NET_2_0`, where it said 403 and 540 before.
- **mojoPortal**: 0 files with lines not read, not 1. `ModuleWrapper.ascx.cs` is read whole in the branch that build compiles.
- websitepanel-svn ran out of heap at 2,048 MiB, as it did before, and as the morning's table records.

The held test (`scripts/oracle/unreadLines.test.ts`) now counts members as well as types, in reproductions read by hand and by Roslyn. They are the statement split across sections, a split section inside another, the header in each branch, and the review's shapes below. It also holds the runs of unread lines in order and apart.

### The independent review of it (`parse-review-2`), and what came of it

| Found | Kind | Now |
| --- | --- | --- |
| The second pass took the reader's own unread lines for the grammar's. A section around a split one was read in one branch, and `SmtpAppender.cs`, all under `#if NET_2_0 …`, was written over whole | regression | mended: the second pass reads the grammar's lines alone; a reproduction |
| A string in an interpolation's hole (`$"{string.Join("[", items)}"`) was counted as brackets | regression | mended: holes are lexed, their strings and characters with them; a reproduction |
| A directive-like line inside a verbatim string or a block comment was taken for a section | regression | mended: a directive must begin in code; a reproduction |
| Lines were counted at a lone carriage return, which is no row to the grammar | position mismatch | mended: lines are counted at line feeds alone, as the grammar's rows are; a reproduction |
| A `#if false` branch, already written over, was said unread | nit | mended: a line of nothing is no line unread |
| `#define` was not read when choosing the branch | nit | mended: the file's own `#define`s and `#undef`s choose; a reproduction |

What held, in the reviewer's words: over the 145 files of Dnn and mojoPortal with a `#if`, all 1,540 Roslyn members and 182 types were drawn. 30 files changed from before, every one a file the grammar could not read whole. RollingFileAppender went from 23 symbols to 34 with no unread line, LoggingEvent from 15 to 52, OptionConverter from 0 to 8.

### A file's unread lines in its reader panel

Built. A person who opens a file sees, under its path, "Unread lines:" and the lines, in the doc's own words (`detailPanel.ts`). The node carries them (`unreadLines` in `shared/graph.ts`). `knowledge-sources.spec.ts` holds the panel to the index for a file read whole and for a partly read one.

### Two forms for the card, for the owner's eye, built in no file

[The stills](stills/) are on AL-Go's real scan, in the default palette and on Paper, beside the panel and the reader as built:

- **Form 2, a caution mark** (`*-form2-context.png`). A small triangle in the signal hue before the file's name, with its lines under the pointer: "Line 1175 could not be read", for `Actions/AL-Go-Helper.ps1`. The mark is drawn in `--signal-cue`, the coral-amber cue; the palette has no caution token of its own. One would be added if this form is chosen, as "Error, caution and change keep their hues in every palette" asks.
- **Form 1, the whole-file case receding** (`*-form1-receding.png`, `*-form1-context.png`). `Tests/WorkflowInitialize.Test.ps1`, whose root the PowerShell grammar reads as an error (lines 1 to 128), recedes as an unsupported file does. It says "Not read" where an unsupported file says "Not supported yet", with "Live Documentation could not read this file's PowerShell." under the pointer.

Both were mocked by a script in the page on the real cards, and nothing of them is in the product. The builder's reading: the mark is legible at the card's reading size and costs one sign. The receding card keeps the owner's one sign for "nothing of this is on the map", and needs to know a file is unread whole, which the doc does not yet say (its runs do not carry the file's length).

### Not done in this milestone

- **"Unsupported" as a kind the doc carries** (the owner's proposal, `direction.md` item 6): done in the fourth milestone, below.
- PowerShell's unread lines grouped by cause, and unread lines carried into the history's summaries.

## The fourth milestone: "unsupported" as a kind the doc carries

Made the same night by the same builder, on a worktree reset to `c42a30d9e`, on the root's brief.

### The fact, and where each surface takes it

- **The doc.** The archetype `unsupported` (`UNSUPPORTED_ARCHETYPE`, `isUnsupported`). `resolveArchetype` says it after the overrides and the binary rule and before the rule of tests, as the cards' builder proposed and root took as written on 2026-12-03. It covers two cases: a kind no reader handles (`noReaderHandles`), and a file its kind's reader found none of its own (`SourceAnalysisResult.unsupported`). The stored form needed no change for it: the archetype is a string, so every other doc's bytes are the same.
- **What the readers' extensions claim.**
  - `.xsd` with no DataSet: unsupported (a plain XML schema).
  - `.dbml` whose root is no `<Database>`: unsupported.
  - `.edmx` whose root is no `<Edmx>`: unsupported.
  - `.config`: unsupported unless its root is `<configuration>`, `<packages>`, or a section the reader reads kept in a file of its own (`<appSettings>`, `<connectionStrings>`, `<system.serviceModel>`, `<client>`, `<services>`). On the corpora that day these were mojoPortal's 1,850 SQL scripts named `.config`, its HTML help pages, its feature and provider lists, log4net's own file, NuGet's `<repositories>` and Dnn's JSON `Serilog.default.config`. A `NuGet.config` (root `<configuration>`) is read, and holds nothing the reader names.
  - `.xml`: already unsupported by its extension, since no reader claims it. `pom.xml` is read by its name.
  - `.json`: every well-formed document is the JSON reader's. A malformed one is now said unread, every line. Until then it returned an empty analysis, which was said nowhere.
- **A file its reader read none of** is a fact apart (`unreadWhole`): `- Unread Lines: 1-128 (the whole file)`, the runs holding every line that holds anything (`everyLineUnread`). The stored form carries it as file mark bit 5 and as the fourth value `"whole"` on the text form's `unread-lines` line. The card form the owner is choosing can stand on it. That form is not built.
- **Who reads the archetype.** The reachability walk (`unsupported`, renamed from `unread`), `live-docs:generate`'s summary ("Unsupported, so their docs hold no symbols or links: …"), `inspect --reachable`, Knowledge Sources (its list "Unsupported", grouped by kind), the 2D cards and cells and the 2D key, the search, Show Unsupported Files, and the 3D picture and its key. In 3D such a file wears the palette's neutral, where it wore the implementation colour.
- **Who still reads the extension.** Only the scanning page's leave-out screen, which speaks before any doc exists.

### The strict standing run

[The table](table-strict-fourth-milestone.md), at `c42a30d9e` with this change, beside [the third milestone's](table-strict-third-milestone.md). Exit 0. No hand-read line was lost and no procedure row broke; websitepanel-svn ran out of heap, as before. The column "No reader" is now "Unsupported", counted from the docs:

| Corpus | Before | Now | What moved |
| --- | ---: | ---: | --- |
| azurestack-tools | 208 | 73 | 133 `.dll` and 2 `.xlsx`, binary, are assets |
| tsqlt | 119 | 109 | binary `.cab`, `.pfx`, `.doc`, `.docx`, `.xlsx` |
| dnn-platform | 1,624 | 1,632 | +15 `.config`, +7 `.xsd`; −14 binary files |
| mojoportal | 525 | 2,736 | +2,399 `.config`, +49 `.xsd`; −237 binary files (230 `.dll`) |
| utplsql | 477 | 478 | +2 `.xsd`; −1 `.jar` |
| bugnet | 951 | 950 | +2 `.config`; −3 binary |
| appleseed | 1,414 | 1,148 | +1 `.config`; −267 binary (195 `.dll`, 32 `.nupkg`, 26 `.pdb`) |
| subtext | 400 | 210 | +18 `.config`, +1 `.xsd`; −209 binary (168 `.dll`) |
| websitepanel-trunk | 719 | 675 | +14 `.config`; −58 binary |
| news-articles | 539 | 512 | +1 `.xsd`; −28 binary |
| eshop-modernizing | 273 | 266 | +6 `.config`, +4 `.xsd`; −17 binary |
| blogengine | 217 | 199 | −18 binary |
| lazywinadmin-powershell | 8 | 7 | −1 `.xlsx` |

Every other row is unchanged.

- **Two lies, mended.** A binary file of an unread kind was counted beside the unsupported files by the summary's own rule of extensions, though its doc called it an asset. And a file of a claimed extension that its reader read nothing of was called read.
- **"Lines not read" is unchanged in every corpus.** No malformed JSON document is in them.
- **The dependency counts by kind moved by a line or three** in four corpora (`.cs`, `.js`, `.sql`). Thirteen commits of other builders stand between the two tables. This change touches no C#, script or SQL reader, so these lines are not measured as its own.

The independent review (`parse-review-3`) and what came of it are in the handback to root. Its findings were mended: the lab's selector, a JSONC file of comments alone, the saved switch's old name, the picker's root count, Knowledge Sources' note, stale comments and words, the guard's self-grading rows, and a floor for the neutral on the 3D ground. One finding was left as a fork for root: a file unread whole was listed under "Partly read". Root's answer the same night was "a file read not at all is not 'partly read'", so such a file now has a list of its own, "Not read" (`NOT_READ` in `document.ts`, beside `PARTLY_READ`). The list appears in Knowledge Sources (drawn only when it holds a file), in `inspect --reachable` and in the run's last lines. That is a heading made true, not the card form.

The stills and the caution token's proposal are in [`Screenshots/unsupported-kind/`](../../Screenshots/unsupported-kind/README.md).
