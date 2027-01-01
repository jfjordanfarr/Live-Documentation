# Signs that cried wolf, packages under the wrong house, and C read in part

_January 1, 2027. The maps that the examples' own workflow had built were looked at by somebody who had not made them ([what they found](../strangers/README.md)). Three of their findings were faults of the engine and not of a picture. All three are mended; counted on fresh copies of the same projects, read with the engine before and after._

## Signs on the ground

Of each project: how many uses stand under an amber triangle (something is called that nobody offers) and under a red disc (a file is named that is not there).

| | Before | After | What the false ones were |
| --- | ---: | ---: | --- |
| utPLSQL, amber | 322 | 17 | Oracle's own packages, views and types (`dbms_output`, `all_objects`), and methods of collections and of variables (`l_items.count`), which look like a procedure of a package |
| tSQLt, amber | 30 | 15 | SQL Server's own views and procedures, and names inside statements that are built as text |
| dbatools, amber and red | 24 and 17 | 2 and 8 | The same views, and scripts that load a file from wherever one stands (`. .\x.ps1`): which file that is, no text says |
| Commons Lang, red | 147 | 1 | Links in reports that a tool had written, to pages that the tool writes beside them |
| BugNET, amber | 56 | 45 | The rest is true: upgrade scripts call procedures that later scripts took away, and ASP.NET's membership database is not in the repository |

**The rule.** What belongs to the database engine or to a tool is known by its maker's own list ([`sqlEngineOwn.ts`](../../../../../../../packages/engine/src/live-docs/sqlEngineOwn.ts)) or by the sign that the tool leaves in its file. Nothing is left out because it was troublesome: where a use cannot be settled from the text it is listed in the Knowledge Center under that reason, and is no longer an alarm.

## Packages

A manifest often lies at the root and serves many buildings. Until today each package stood under the house in which the manifest lies. So ripgrep's `rg` stood on 2 packages, and the whole library of Requests on none, while "workshop" had them all. Now a package stands under **those whose files name it**; what no file names stays with the manifest. `rg` stands on 10, the library of Requests on 7, and its workshop keeps the 8 tools that nobody names.

"A file left out" is no longer shown as a package. It had been drawn under twelve of BugNET's thirteen buildings: a DLL that the board's own rules leave out.

## C and its macros

| | Files read in part, before | After |
| --- | ---: | ---: |
| SAMtools | 152 | 24 |
| libuv | 58 | 19 |
| bedtools | 48 | 4 |
| dbatools (PowerShell) | 43 | 41 |
| NVDA (C++ and Python) | 18 | 15 |

The grammar reads C as it stands before the preprocessor. `KHASH_MAP_INIT_STR(name, type)` at the top of a file, `#if` in the middle of an `else`, or a macro that stands for a keyword broke the reading of everything after it. What a macro stands for is now read in the file itself ([`c.macros.ts`](../../../../../../../packages/engine/src/live-docs/adapters/c.macros.ts)) and the places are made readable with the line numbers kept. Names that disappeared were looked at one by one: fields of a macro's body, `if` taken for a function, and functions that had been called methods.

**A file of which a few lines are unread keeps its kind.** Since December 8 such a file was drawn in the grey of files nobody can read, so a colleague could "come across" it. In SAMtools that was half the map. It keeps its colour now and its card says **Not read · line 12**. Grey is a file most of whose lines could not be read. This turns a decision of December 8 round, and is the owner's to overrule.

## What is left

- dbatools' 41 files are PowerShell that the grammar does not know (`<# … #>` between the parts of a pipeline, mostly).
- A package that a board leaves out by a pattern (`*.dll`) and that is a real dependency is no longer said anywhere. Whoever finds one: the agreement of December 3 about what is left out would have to be narrowed.
