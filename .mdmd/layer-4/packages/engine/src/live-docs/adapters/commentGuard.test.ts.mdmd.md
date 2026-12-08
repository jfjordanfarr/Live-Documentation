# `packages/engine/src/live-docs/adapters/commentGuard.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/commentGuard.test.ts`
- File Bytes: 44571
- Generated At: 2026-12-08T20:42:21.254Z

## Authored
### Purpose
The standing guard against a reader taking what a comment holds for real code. For every reader of the engine, each construct it reads and each comment form of that construct's language, it writes the construct once inside the comment and once live beside it, and asks that only the live one yields its fact; where a comment's marker stands inside a string, an attribute's value or a script's text, it asks that what follows is still read. Built on 2026-11-21 after a commented-out `<ProjectReference>` was found read as real, a fault the project file's reader and its grader shared because both matched a pattern over the raw text ([the record of the batch that built it](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)).

### Notes
- The table is meant to grow: a reader added to the engine, or a construct added to a reader, gets its rows here, with the comment forms of its language taken from the language's own definition.
- A form can be a comment to one reader and not to another of the same file: the ASP.NET page parser reads a directive inside an HTML comment, which is only literal text to it, so that row expects the fact (`hides: false`).
- A construct a file can hold only once (Ruby's guard that runs a file as the program) is held in `ALONE`: live it yields the fact, commented it yields none.
- Each case writes a small workspace of its own and reads it as the generator does, the symbol index first, so that links resolve as in a scan.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The standing guard against reading what a comment holds.

Every reader that finds a construct by a pattern over text, and every reader that walks a syntax tree, is asked the
same question for each construct it reads and each comment form its language has: the construct written inside the
comment yields no fact, while the same construct written live beside it still yields its own, so that a case cannot
pass by reading nothing. Where a comment marker stands inside a string or an attribute's value, it starts no comment,
and what follows it is still read. Where a form is a comment to one reader of a file and not to another (an HTML
comment hides an element from the browser, but the ASP.NET page parser still reads a directive inside one), the case
says so and expects the fact.

Each comment form is the language's own, from its specification; the cases where the specification is subtle say
where. The table is the generator of failing cases: a reader added to the engine gets its rows here.

The guard was built on 2026-11-21, after a commented-out `<ProjectReference>` was found read as real: the project
file's reader matched a pattern over the raw text, and its grader matched the same kind of pattern, so the two
agreed (the record `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:os`
- `node:path`
- [`aspnet.withoutMarkupComments`](./aspnet.ts.mdmd.md#symbol-withoutmarkupcomments)
- [`css.withoutCssComments`](./css.ts.mdmd.md#symbol-withoutcsscomments)
- [`dotnetXml.withoutXmlComments`](./dotnetXml.ts.mdmd.md#symbol-withoutxmlcomments)
- [`html.withoutHtmlComments`](./html.ts.mdmd.md#symbol-withouthtmlcomments)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`knownDifferences.heldToLedger`](./knownDifferences.ts.mdmd.md#symbol-heldtoledger)
- [`knownDifferences.listedButNotRun`](./knownDifferences.ts.mdmd.md#symbol-listedbutnotrun)
- [`treeSitter.writtenOver`](./treeSitter.ts.mdmd.md#symbol-writtenover)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`discovery.buildWorkspaceIndexes`](../discovery.ts.mdmd.md#symbol-buildworkspaceindexes)
- [`sourceAnalysis.analyzeSourceFile`](../sourceAnalysis.ts.mdmd.md#symbol-analyzesourcefile)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
