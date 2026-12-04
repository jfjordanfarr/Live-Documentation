# Openings

## Metadata

- Layer: 3
- Audience: Contributors

_Current as of 2026-09-28; the row on a procedure named from C# by a bare name as of the night of 2026-12-03, when the by-name rule was built, and it and the PowerShell row as of 2026-12-04, when the rule's positions grew by a census._

## Authored

### Purpose

Describe how the Live Docs carry what the World Map needs beyond imports: the openings a file serves, the openings a file calls, what a project stands on, and, on every edge that crosses a process boundary, the basis on which it was observed. This landed on 2026-09-28 as the first of the five growths the vision's step 3 lists. The estate program under `tests/integration/programs/csharp/estate/` is its measure.

### The model

- **An opening is a public symbol** of the file that serves it, and the symbol's kind says which: `route` (`GET api/payments/{paymentId}`), `address` (`net.tcp://hub.onprem.example:8731/PaymentHub`), `procedure`, `table`, `view`, `sql-function`. It sits in the Public Symbols section beside the file's types and members, so that a link can land on it, exactly as a configuration file's keys and endpoint names already did.
- **A call is a dependency line** that links to that symbol, as an import links to a symbol, with one addition: a qualifier that says how the edge was observed. `(contract)` when both sides carry the same name, a route, a procedure, a table. `(configuration)` when both sides carry the same address in configuration. No qualifier means observed from source, as every edge inside a folder is. The graph index carries the same fact as `basis` on the edge. The vision calls these the tiers of an edge; in the docs and the index the word is basis.
- **A file that serves an opening is an entry point.** Its caller is outside the scan, so since 2026-10-15 its doc carries one `- Entry: opening` line per opening served, linking the symbol, beside the other reasons a file is an entry ([the decision](architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)). The walk `reachable` runs from these files among the others.
- **A call nothing in the workspace serves** stays on the doc as the opening's name with its basis, an external dependency like an unresolved import: `` - `DELETE api/nothing/1` (contract) ``. A map can draw a door to something outside from it, which is what a database whose scripts are not in the estate looks like.
- **What a project stands on is the Live Doc of its manifest.** A `.csproj` publishes the project as a symbol of kind `library`, `program` or `web`, links each project reference to the project file it names, and lists package references as `name@version` and assembly references by name. A `packages.config` lists its packages. A `package.json` publishes its package, links workspace packages by name, and lists the rest as `name@range`; since 2026-10-16 a `Cargo.toml`, `pyproject.toml`, `go.mod` and `pom.xml` do the same for their ecosystems, a workspace manifest linked by the path it is written with or the name it publishes ([the decision](architectural-decisions.mdmd.md#the-manifests-of-rust-python-go-and-maven-read-as-live-docs-toml-by-a-library-recorded-2026-10-16)). Reading manifests at render time would be a side channel; the documentation rules forbid one.

### How each kind is observed

| Fact                         | Where it is read                                                                                                                                                                                                                                          | Module                                                                | Becomes                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| A route served               | `[RoutePrefix]`, `[Route]` on the class; `[HttpGet]` and the other verbs, `[AcceptVerbs]`, `[Route]` on the action; the verb from the action's name when no attribute gives one; `[controller]` and `[action]` tokens; a `~/` template ignores the prefix | `adapters/csharp.ts`                                                  | a `route` symbol at the attribute                                             |
| A route called from C#       | `HttpClient` methods from `GetAsync` to `DeleteFromJsonAsync`, `new Uri(base, relative)`, `new HttpRequestMessage(HttpMethod.X, url)`; the URL read from its own text, each name or expression in it `{}` (no constant folded since the night of 2026-12-03; a URL of holes alone names no route)                                                     | `adapters/csharp.ts`                                                  | a dependency, `contract`                                                      |
| A route called from a script | `fetch`, `axios`, jQuery's `$.ajax` family and `XMLHttpRequest.open`, over the TypeScript syntax tree; template literals and concatenations, computed parts as `{}`                                                                                       | `heuristics/routes.ts`                                                | a dependency, `contract`                                                      |
| An address served            | `<service><endpoint address>`, a relative address joined to `<host><baseAddresses>`                                                                                                                                                                       | `adapters/dotnetConfig.ts`                                            | an `address` symbol                                                           |
| An address called            | `<client><endpoint address>`, absolute addresses only                                                                                                                                                                                                     | `adapters/dotnetConfig.ts`                                            | a dependency, `configuration`                                                 |
| A database object served     | `CREATE [OR ALTER] PROCEDURE`, `TABLE`, `VIEW`, `FUNCTION` in a `.sql` script, brackets and quotes off                                                                                                                                                    | `adapters/sql.ts`                                                     | a `procedure`, `table`, `view` or `sql-function` symbol                       |
| An object named from SQL     | `EXEC`, `INSERT INTO`, `DELETE FROM`, `UPDATE`, `FROM`, `JOIN`, `MERGE INTO`, `TRUNCATE TABLE`, `ALTER TABLE`, outside comments and strings                                                                                                               | `adapters/sql.ts`                                                     | a dependency: `contract` through a linked server, source in the same database |
| An object named from C#      | a string of SQL with a verb, read from its own text: a literal, an interpolation or a concatenation, each name or expression in it a hole that is never resolved and a name it touches no name (`sqlStringObjects` in `openings.ts`, shared with PowerShell). The one place a name is read: *inside a string of SQL, a constant the same class declares is read with its value*, a single identifier naming a `const string` of the innermost enclosing type's own body, which nothing else in the file declares; a qualified name, an outer type's or a base's constant is not read (since the night of 2026-12-03); `[Table("Payment", Schema = "dbo")]`                                                                                                                                                 | `adapters/csharp.ts`                                                  | a dependency, `contract`                                                      |
| An object named from PowerShell | *A PowerShell script is joined to a procedure, table or view when a string of its own holds SQL with a verb naming it*: any string, single- or double-quoted or a here-string, a variable or sub-expression in it a hole; read by the function C# shares. A bare name is read in one place, the C# reader's by-name position (since 2026-12-04): *a PowerShell script is joined to a stored procedure when the procedure's name, whole, is a command's text (`$cmd.CommandText = 'usp_X'`) where the same function, or the script's own level, sets a command to run a stored procedure* (`[System.Data.CommandType]::StoredProcedure`, or `CommandType` given the string `'StoredProcedure'`), bound by the function C# shares (`procedureByName`). Anywhere else a bare name is not read, and a name no script declares draws nothing. [The census, section 13](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#13-no-folding-at-all-measured-and-the-same-question-asked-of-powershell), [the census of 2026-12-04](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md) | `adapters/powershell.ts` | a dependency, `contract` |
| A procedure named from C# by a bare name (the by-name rule) | *A C# file is joined to a stored procedure when the procedure's name stands as a plain string where a command's text is set, or is the whole value of a string constant.* The first: a whole string literal (regular, verbatim or raw) as the first argument of `new …Command(…)` or `new …DataAdapter(…)`, the value given to `CommandText`, or any argument of a call that also passes `CommandType.StoredProcedure` (by place or by name, as Dapper's `commandType:`; before 2026-12-04 only the argument written right after it), in a member that writes `CommandType.StoredProcedure`; or the argument of Enterprise Library's `GetStoredProcCommand`, in any member (since 2026-12-04, [the census of that day](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md)). The second: a `const string` (field or local) or `static readonly string` field whose initializer is one whole string literal, the line drawn from the file that declares it. The claim is of the text, not of the run: no constant folded into it, no use followed, no name resolved. A string naming no procedure, or several, draws nothing and keeps no name. It joins 106 of 174 hand-read calls: 47 from the calling file, and 59 through the constants file, which the calling file reaches by a C# line. On the ten repositories no constant equals a procedure's name without meaning it. Rules that proved a call from the syntax were taken out on 2026-12-03 after two independent reviews. [The measurement, sections 11 and 12](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#12-the-by-name-rule-a-procedures-name-as-a-plain-string), [the first review](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md) and [the second](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md) | `adapters/csharp.ts` | a dependency on a `procedure` symbol, `contract` |
| A connection name            | a `DbContext` subclass's `base("name=X")` read from its own text; and a string constant whose whole value is a setting, connection string or WCF endpoint a configuration file declares, read where the constant is declared (no constant folded since the night of 2026-12-03)                                                                                                                                                                                       | `adapters/csharp.ts`                                                  | a dependency on the nearest configuration file, source                        |
| What a project stands on     | `ProjectReference`, `PackageReference`, `Reference`, `OutputType`, `Sdk`, `ProjectTypeGuids`; `packages.config`; `package.json` dependency blocks                                                                                                         | `adapters/project.ts`, `adapters/dotnetConfig.ts`, `adapters/json.ts` | a project or package symbol; links and externals                              |

The shared vocabulary, the route grammar, the object-name rules and the home of a file live in `openings.ts`. Adapters receive the workspace symbol index on the main pass, which is how a call finds the file that serves it; on the pass that builds the index they run without it.

### Matching rules

- **Routes.** The method must match when both sides know it. Segments match one by one: a served `{param}` takes any segment, a caller's computed `{}` cannot stand for a literal, and a served `{*}` takes the rest. Case does not matter.
- **Home and away.** A file's home is the directory of the nearest manifest above it among the workspace's files. A browser script calls its own site, so a server at home wins; a C# client calls other systems, so a server away from home wins. When only one side serves the route, it is taken, and several servers on the chosen side are all kept, since the files alone cannot say which answers. This is a presumption, and it decides the estate's one ambiguity: `api/payments` is served by both the portal and the gateway, the portal's script reaches its own controller and the portal's client reaches the gateway's. The survey's alternative, confirming the host from configuration, is a gap below.
- **Addresses** match by string equality.
- **Database objects** match on schema and object when both are written, on the object alone otherwise; server and database qualifiers are dropped; case does not matter.

### Measured against

`npm run oracle:compare -- tests/integration/programs/csharp/estate` on 2026-09-28: 37 of 37 compiler edges, unchanged; 17 of 20 hand-verified edges, from 8 that morning; 3 of 3 project references, a bucket the comparison gained the same day. The three hand-verified edges still missing are the ones no scan of the files honestly gives: a designer file's fields to the page's control ids, endpoint names the hub builds by concatenation at run time, and a row type matched to a procedure by its result columns.

### Not covered

- Convention routing (`MapHttpRoute` templates expanded per controller) and minimal APIs (`app.MapGet`); a Web API without attribute routing serves nothing the docs can see.
- WCF contracts by name as a fallback when the addresses in two configuration files differ, and hostnames in configuration to confirm an HTTP match instead of the home-and-away presumption.
- Contract files as a second source of served openings: OpenAPI, WSDL, gRPC, GraphQL, AsyncAPI. The survey names maintained parsers for all but WSDL 2.0.
- Lockfiles for resolved versions; SBOM files (CycloneDX, SPDX), which the owner named as the first iteration of the built-on layer; infrastructure files (ARM, Bicep, Terraform) for districts, tunnels and identities.
- A folder's kind beyond what its project file says: a folder of `.sql` scripts is a database, and nothing says so yet.
- What a person declares landed the same evening as the board text; see [Boards](boards.mdmd.md).

### From the survey

[The survey](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Research/system-scale-facts.md) found that every static tool matches an HTTP verb and a normalised path template and takes hosts from service names, that none reads .NET Framework configuration, and that none records how it knew. It recommends a small T-SQL scanner over the available parsers, whose support for `CREATE PROCEDURE` is undocumented, with SQL Server's ScriptDom as a possible oracle. Its vocabulary to borrow when the declared block is designed: CycloneDX's `component.type`, `services[].endpoints` and `dependencies[]`, Backstage's relation names, CALM's node types.

## System References

### Components

- [packages/engine/src/live-docs/openings.ts](../layer-4/packages/engine/src/live-docs/openings.ts.mdmd.md)
- [packages/engine/src/live-docs/heuristics/routes.ts](../layer-4/packages/engine/src/live-docs/heuristics/routes.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/csharp.ts](../layer-4/packages/engine/src/live-docs/adapters/csharp.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/dotnetConfig.ts](../layer-4/packages/engine/src/live-docs/adapters/dotnetConfig.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/sql.ts](../layer-4/packages/engine/src/live-docs/adapters/sql.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/project.ts](../layer-4/packages/engine/src/live-docs/adapters/project.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/json.ts](../layer-4/packages/engine/src/live-docs/adapters/json.ts.mdmd.md)
- [packages/engine/src/live-docs/compose.ts](../layer-4/packages/engine/src/live-docs/compose.ts.mdmd.md)
- [packages/engine/src/live-docs/graph.ts](../layer-4/packages/engine/src/live-docs/graph.ts.mdmd.md)
- [scripts/oracle/compare.ts](../layer-4/scripts/oracle/compare.ts.mdmd.md)

### Related

- [Polyglot Language Adapters](polyglot-adapters.mdmd.md)
- [Architectural Decisions](architectural-decisions.mdmd.md), under "Openings and the Basis of an Edge"
- [The vision](../layer-1/vision.mdmd.md), under "Where edges come from"

## Evidence

- [packages/engine/src/live-docs/openings.test.ts](../layer-4/packages/engine/src/live-docs/openings.test.ts.mdmd.md)
- [packages/engine/src/live-docs/heuristics/routes.test.ts](../layer-4/packages/engine/src/live-docs/heuristics/routes.test.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/csharp.test.ts](../layer-4/packages/engine/src/live-docs/adapters/csharp.test.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/dotnetConfig.test.ts](../layer-4/packages/engine/src/live-docs/adapters/dotnetConfig.test.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/sql.test.ts](../layer-4/packages/engine/src/live-docs/adapters/sql.test.ts.mdmd.md)
- [packages/engine/src/live-docs/adapters/project.test.ts](../layer-4/packages/engine/src/live-docs/adapters/project.test.ts.mdmd.md)
- [tests/integration/live-docs/oracle.test.ts](../layer-4/tests/integration/live-docs/oracle.test.ts.mdmd.md)
