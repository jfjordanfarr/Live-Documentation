# `scripts/real-repositories/real-repositories.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/real-repositories.ts`
- Entry: command `proof:real-repositories` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 15359
- Generated At: 2026-12-08T20:42:25.791Z

## Authored
### Purpose
The standing run over real repositories, `npm run proof:real-repositories`: it fetches each corpus of the pinned list at its commit, scans each cold with this checkout's command line, one at a time, writing nothing into it, and writes one table as Markdown and JSON. It is the first task of [the work item](../../../../AI-Agent-Workspace/Work/proven-on-real-repositories.md), the evidence the owner asked for before running the tool at work: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others" (2026-11-19). Built on 2026-11-27; [the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md).

### Notes
- Its audience is a pipeline or an agent as much as a person: it asks nothing mid-run, prints one line per step (and goes on when a reader such as `head` closes the pipe, since the table is what it is for), and exits 0 whenever it wrote the table, whatever the corpora did. It exits 1 only when the run could not be made: a refused option, a list that breaks its rules, a table that cannot be written. A corpus that cannot be fetched, or whose scan crashes, is a row.
- The corpora are fetched into `~/.cache/live-documentation/real-repositories`, beside the PL/SQL oracle's cache, and each scan's own output (its two streams, its leave-out list, its stored form) is kept there under `runs/`, never in this repository, since a stored form holds a corpus's names and comments. The table goes to `dist/real-repositories` unless `--output` names a place.
- It is run before a landing of reader code and on a schedule, never on every push: a full run takes minutes and fetches from the network.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The standing run over real repositories: `npm run proof:real-repositories`.

Reads the pinned list (`corpora.json`), fetches each corpus at its commit into a cache outside this checkout, scans
each one cold with this checkout's command line as a stranger would, one at a time, and writes one table as
Markdown and as JSON. A corpus that cannot be fetched, or whose scan crashes, is a row of the table; the command
exits 0 whenever it wrote the table, and 1 only when the run itself could not be made (a refused option, a list
that breaks its rules, a table that cannot be written). With `--strict` it is a gate as well as a report: it exits 2
when it wrote the table and an oracle says a place broken or a true line read by hand lost (`strictFindings`), which
root runs before each landing of reader code (2026-12-04). It asks nothing mid-run.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:os` - `os`
- `node:path` - `path`
- `node:process` - `process`
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../live-docs/cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](../live-docs/cli.ts.mdmd.md#symbol-typedpath)
- [`child.SAMPLE_MILLISECONDS`](./child.ts.mdmd.md#symbol-sample_milliseconds)
- [`corpora.pinned`](./corpora.json.mdmd.md)
- [`corpora.Corpus`](./corpora.ts.mdmd.md#symbol-corpus) (type-only)
- [`corpora.CorpusList`](./corpora.ts.mdmd.md#symbol-corpuslist) (type-only)
- [`corpora.readCorpusList`](./corpora.ts.mdmd.md#symbol-readcorpuslist)
- [`expectations.LineOracle`](./expectations.ts.mdmd.md#symbol-lineoracle) (type-only)
- [`expectations.ProcedureOracle`](./expectations.ts.mdmd.md#symbol-procedureoracle) (type-only)
- [`expectations.strictFindings`](./expectations.ts.mdmd.md#symbol-strictfindings)
- [`appleseed.lines.appleseedLines`](./expectations/appleseed.lines.json.mdmd.md)
- [`appleseed.procedures.appleseedProcedures`](./expectations/appleseed.procedures.json.mdmd.md)
- [`bitwarden-sql.lines.bitwardenSqlLines`](./expectations/bitwarden-sql.lines.json.mdmd.md)
- [`bitwarden-whole.lines.bitwardenWholeLines`](./expectations/bitwarden-whole.lines.json.mdmd.md)
- [`blogengine.lines.blogengineLines`](./expectations/blogengine.lines.json.mdmd.md)
- [`bugnet.lines.bugnetLines`](./expectations/bugnet.lines.json.mdmd.md)
- [`bugnet.procedures.bugnetProcedures`](./expectations/bugnet.procedures.json.mdmd.md)
- [`dbatools.lines.dbatoolsLines`](./expectations/dbatools.lines.json.mdmd.md)
- [`dnn-platform.lines.dnnPlatformLines`](./expectations/dnn-platform.lines.json.mdmd.md)
- [`eshop-modernizing.lines.eshopModernizingLines`](./expectations/eshop-modernizing.lines.json.mdmd.md)
- [`lazywinadmin-powershell.lines.lazywinadminPowershellLines`](./expectations/lazywinadmin-powershell.lines.json.mdmd.md)
- [`mojoportal.lines.mojoportalLines`](./expectations/mojoportal.lines.json.mdmd.md)
- [`news-articles.lines.newsArticlesLines`](./expectations/news-articles.lines.json.mdmd.md)
- [`subtext.procedures.subtextProcedures`](./expectations/subtext.procedures.json.mdmd.md)
- [`tsqlt.lines.tsqltLines`](./expectations/tsqlt.lines.json.mdmd.md)
- [`wcf-samples.lines.wcfSamplesLines`](./expectations/wcf-samples.lines.json.mdmd.md)
- [`websitepanel-branches.lines.websitepanelBranchesLines`](./expectations/websitepanel-branches.lines.json.mdmd.md)
- [`websitepanel-svn.lines.websitepanelSvnLines`](./expectations/websitepanel-svn.lines.json.mdmd.md)
- [`websitepanel-trunk.lines.websitepanelTrunkLines`](./expectations/websitepanel-trunk.lines.json.mdmd.md)
- [`fetch.fetchCorpus`](./fetch.ts.mdmd.md#symbol-fetchcorpus)
- [`fetch.gitVersion`](./fetch.ts.mdmd.md#symbol-gitversion)
- [`fetch.headOf`](./fetch.ts.mdmd.md#symbol-headof)
- [`fetch.pathsChanged`](./fetch.ts.mdmd.md#symbol-pathschanged)
- [`scan.STRANGER_COMMANDS`](./scan.ts.mdmd.md#symbol-stranger_commands)
- [`scan.scanFolder`](./scan.ts.mdmd.md#symbol-scanfolder)
- [`table.CorpusResult`](./table.ts.mdmd.md#symbol-corpusresult) (type-only)
- [`table.RunReport`](./table.ts.mdmd.md#symbol-runreport) (type-only)
- [`table.cutMessage`](./table.ts.mdmd.md#symbol-cutmessage)
- [`table.renderTable`](./table.ts.mdmd.md#symbol-rendertable)
<!-- LIVE-DOC:END Dependencies -->
