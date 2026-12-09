# `packages/engine/src/live-docs/adapters/csharp.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/csharp.ts`
- File Bytes: 243562
- Generated At: 2026-12-09T00:01:19.648Z

## Authored
### Purpose
Harvests public symbols, XML doc comments, and dependency edges from C# sources, fulfilling the Nov 12 language-adapter initiative and the C# rollout that wired fixtures and polyglot tests into the Live Docs pipeline <../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L330-L372> <../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L626-L715>.

### Notes
- Backed by the `polyglot-fixtures` integration harness and manual inspection scripts created during the C# deployment, so changes here should re-run those checks <../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L554-L715>.
- Extends Hangfire heuristics to capture scheduled and recurring jobs, mirroring the LD-402 queue-worker fixture coverage.
- The program's entry point is reported on the analysis result since 2026-10-15 ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)), from which the doc carries `- Entry: program`: a static `Main` of any accessibility and return type, with its line, or top-level statements (`global_statement` under the compilation unit), which take precedence over a `Main` as the compiler gives it; a type merely named `Main`, as the rosetta sample's `static class Main { Run }`, is none.
- Since 2026-11-19 ([the .NET probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/dotnet-gaps/README.md#fourth-leg-type-names-within-the-projects-reach)) a type name resolves within what the file's project can see (`dotnetProjects.ts`), in C#'s own lookup order, by the number of type arguments a use writes, with a project's `global using` directives applied to all its files, and a partial type's halves link through `this.member` as through a bare name; measured against the compiler's own edges on DNN and mojoPortal.
- Since the joining of 2026-11-21 ([the work item](../../../../../../../AI-Agent-Workspace/Work/readers-on-main.md)) why a type name has no link is handed to the run as a notice ("type names several projects in reach declare, left unlinked", "type names declared only outside the project's reach, left unlinked"), its subject the name as written, since the run names the file; until then the reader worked the reasons out and kept them.
- Since the same day a simple name inside a type is looked up in that type's members and then in the types it inherits members from, up the chain as far as the project's reach shows it, before any namespace or `using`, as C# does: an independent review found `Options` inside `class Derived : Base` linked to a `using`'s namesake instead of `Base.Options` (the `names` sample, `tests/integration/programs/csharp/names`). A base is the name the base list writes, resolved where the declaration stands; a class inherits from its base class and not from the interfaces it implements, an interface from its base interfaces, as the compiler showed on the test's cases. Measured by `oracle:csharp`: on DNN one edge the compiler binds and the reader lacked is drawn (`GrayscaleQuantizer.cs` to `Quantizer.cs`) and none is lost; on mojoPortal nothing moves.
- Since the same day a `using` alias is read from its syntax, its target's identifiers with the type arguments each writes, so `using H = Lib.Helper;` names the type with no type parameters and `using HT = Lib.Helper<int>;` the one with one, as the compiler binds them; the alias had been read as text, its arity unknown, so `H` linked `Helper.cs` and `HelperOfT.cs` both (the review's case, in the `names` sample). No edge moves on DNN or mojoPortal. Still open: a type nested in a generic type has the same qualified name as one nested in its non-generic namesake (`Lib.Helper.Part`), so `H.Part` is taken for an ambiguity and links nothing where the compiler binds `Helper.cs`.
- Since the same day a SQL name in a C# string binds by T-SQL's order of search, the SQL reader's `bindSqlName` in `openings.ts`: a name in a string is no module's, so a one-part name binds as a loose script's does, to `dbo`'s object and to none in another schema, and a two-part name to its own schema's. Until then a one-part name linked its namesake in every schema. Generated before and after, nothing moves on the estate sample (its two names are two-part) or on DNN (3 edges from C# to SQL files, none one-part names with a namesake in another schema).
- Known and not mended (2026-11-21): a member hides a type of its name where an expression is read, and the reader does not tell where an expression is read from where a type is, for a type's own members or its inherited ones. So `Gadget * 2` inside `MemberOverUsing : Base`, `Base`'s property, is taken for the class a `using` brings in (the `names` sample's `MemberOverUsing.cs`, listed in both oracle tests as a known miss). On mojoPortal it is 3 edges, three pages drawn to `Controls/SkinSetting.ascx.designer.cs` by a control field `SkinSetting` their own designer half declares; the 2 namesake edges on DNN are of other causes, a member name in an anonymous object's initializer (`BrowserTypes = …`) read as a type, and an interface two projects declare.
- Since 2026-11-21 ([the comment guard](./commentGuard.test.ts.mdmd.md), [its record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)) the facts of a file carry where its comments lie, found by the grammar, and the patterns of `csharp.dependencies.ts` run over the text with them written over in spaces. A string's text is what the program holds: a regular string's escapes are the characters they stand for, so `"-- note\nSELECT …"` holds a line break that ends SQL's line comment; a verbatim string's doubled quote is one quote. No string in DNN's, mojoPortal's or the Core repositories' C# holds SQL so; one string of nopCommerce's prose, `… delete \"browscap.crawlersonly.xml\" …`, is now read as SQL naming `browscap.crawlersonly.xml`, since a string that holds `from` is read as SQL.
- Since the evening of 2026-11-21 a section an `#if false` or `#elif false` skips is written over before the syntax tree is read, a nested conditional counted, since C# lexes none: on DNN, six such sections, one the whole of `DotNetNuke.Web/Common/DotNetNukeSecurity.cs`, whose 11 C# pairs and 2 symbols are gone, none a pair the compiler binds. A condition on a symbol is read in every branch, as before. An interpolated string's escapes, nodes of their own in the grammar, are decoded too, and a test holds each form decoded ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md#the-second-round-after-an-independent-review)).
- On 2026-12-03 rules were built here to draw a line to a stored procedure named by its bare name, where the syntax made the name a procedure's (a command's own text, `SqlHelper`'s and a workspace helper's arguments). They were taken out the same evening, after two independent reviews each broke "no false line" in made code by new means, each borrowing the compiler's work: folding a constant, following a helper, judging a type. A design that reads only a whole literal where a command's text is set joined 47 of 174 hand-read calls and was not built. The same evening a base type came to be bound by its name as written, whole and with its arity, as every other signature type is ([the record, sections 10 and 11](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#11-the-procedure-rules-taken-out-and-the-literal-design-measured)).
- Later that night the owner agreed to a line only for what the text literally holds ("Shallow but at least reliable"), a rule a colleague can be told in one sentence and write their code toward. The by-name rule was built (`procedureNamePlaces`): *a C# file is joined to a stored procedure when the procedure's name stands as a plain string where a command's text is set, or is the whole value of a string constant.* The constant's line stands in the file that declares it, so BugNET's tidy `SqlDataProviderConstants.cs` is joined, and inlining a name pays nothing more.
- Later still, after the gate of that night, the folding came out but for one place ([section 14](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).
  - A string of SQL is read from its own text by `sqlStringObjects` in `openings.ts`, the function the PowerShell reader shares, and so are configuration keys, routes and `Table` attributes.
  - A string constant whose whole value is a setting, connection string or WCF endpoint the scan declares is that key where it is declared: across the ten repositories all six such constants were keys by intent.
  - A route held in a constant is a known miss.
  - The one place: *inside a string of SQL, a constant the same class declares is read with its value* (`ownConstantValue`). It is a single identifier, a `const string` of the innermost enclosing type's own body, and nothing else in the file declares that identifier. It was kept so that the estate scanned in parts still joins its data context to `dbo.usp_PostPayment`, a true line that removing all folding lost.
- The same night, before that, the constant folding went back to what it was before the rules, keeping only the stop at a same-named member that is no constant. A `using` inside a namespace came to name its namespace from there outward, as C# looks it up ([section 12](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#12-the-by-name-rule-a-procedures-name-as-a-plain-string)).
- Since 2026-12-04 the by-name rule's places where a command's text is set grew by a census of how real code, legacy code included, names SQL ([the census](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)): any plain string given to a call that also passes `CommandType.StoredProcedure`, wherever it stands (Dapper's `commandType:`, a helper given the name before the type), where before only the argument written right after it was read; and the argument of Enterprise Library's `GetStoredProcCommand`. Across the 483 calls passing the type in the census's C#, none gives two plain names, so reading every plain string of the call reads the same strings as reading its one name. The binding moved to `procedureByName` in `openings.ts`, shared with the PowerShell reader. A file's top-level statements are now read as the one method they compile into: the census met a minimal web program of SQL Server's samples whose `new SqlCommand("usp_PlaceBet", …)`, set to run a stored procedure, stood outside every member and was not read.
- Since 2026-12-04 a procedure named where the code says it runs one (not a constant) and created by nothing of the scan is kept as written, so that a scan of code without its database still says which procedures it calls ([the census, section 10](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md#10-a-procedures-name-kept-where-the-code-says-it-runs-one)); from a call that passes the type, only when it is the call's one plain string. A concatenation is read once, whole: an adversarial review found its strings read again one by one, so that `"EXEC dbo.usp_Report" + period` drew a line to `usp_Report` (section 11).
- Since 2026-12-04 a controller's routes are read from its route attributes alone, by a rule measured against ASP.NET Web API 2 itself and three independent reviews ([the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-api-routes/README.md), asked for in [the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)): *an action's routes are its own `[Route]` templates (or ASP.NET Core's `[HttpGet("t")]`), or, with none, the class's `[Route]`; a bare verb attribute is no route; whose rules join them is the framework whose namespace the route attributes are read from (written on them, through an alias, or opened by a `using` in scope, a project's `global using`s among them), and where that is not one, a route is drawn only where every framework the text leaves open would give the same path, its method open* (`attributeRoutes`, `actionPaths`, `routeContext`). Until that day a bare `[HttpPut]` gave a route of an empty path (BlogEngine's `LookupsController` carried "PUT "), and a class `[Route]` under a `[RoutePrefix]` lost the prefix. Web API 2's convention routes (`MapHttpRoute`) were read for part of the day and taken out by the root's ruling, since what one serves depends on registrations the text may not show; the reading stays in history at commit `7456bfd8c`. Only a public, concrete, non-generic class whose enclosing types are public serves, and only its public instance actions; a part of a partial class draws no route unless it writes the class's route attributes itself, or no part does (Rock's dual-targeted `v2` controllers gave fifteen routes without their prefix). A call named like an `HttpClient` method is read only on something the file declares as an `HttpClient` (`clientOf`, `httpClientNames`), or on `new HttpClient()`; a URL with a host of its own is joined only away from the caller's home.

- Since the evening of 2026-12-04 ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/what-a-file-sees/README.md), the lines a C# file draws held to the compiler on five corpora, and four independent reviews), two roads that went around a project's reach no longer do. A type named as text (a string reflection loads, `Type.GetType("…")` or a dotted name in a string literal; a configuration's `service name` or `contract`) is drawn only where the text places it (`nearestFor`): read by its full name, from the assembly it names where it names one (`"DotNetNuke.Common.Globals, DotNetNuke"`), else from the file's own project (for a configuration's type, also from the projects its output holds, where WCF loads it); one only another project declares is said, since where else a program loads a name from is not in the text. Until then such a name linked every declaration of the scan: in Microsoft's WCF samples 25,845 lines from each sample's generated resource class to the others', and 1,864 from configurations to every sample declaring their contract. And a name standing as a value (a member access's first name, an identifier anywhere but a type's place, `isTypePlace`) that the file also declares as a variable of any kind is said and not drawn ("names that may be the file's variable or a type, left unlinked"), unless the variable is typed by the name itself (C#'s "Color Color"): WebsitePanel's `site.Version = "7"` no longer runs to the CRM proxy's class `site`, nor mojoPortal's field `layout` to the page class `layout`. Two readings of each that went further, the compiler's tiers and the output for the first and the variable in scope for the second, were each broken twice by review; these are the stop rule's readings, and what each gives up is in the record: DNN's factories loaded by bare name from beside the library are said, not drawn.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
C# adapter, built on tree-sitter.

Symbols are every type declaration and every member that is public, protected
or internal (or any member of an interface), with their XML documentation and
the type references in their signatures.

Dependencies are the workspace files that declare the types this file names.
A type the file uses without naming it, inferred through `var`, a lambda's
parameter or a method's or property's return, is not a dependency: of 40
links the compiler binds and this reader lacks, drawn on DNN Platform in
November 2026, 31 were of that kind, and they are a choice, not a fault.
A name is searched for in the compiler's order: the enclosing types from the
innermost out, each followed by the types it inherits members from (a
class's base classes up the chain, an interface's base interfaces); then
each namespace declaration from the innermost out, its members and then the
`using` directives written inside it; last the global namespace with the
compilation unit's `using` directives and the project's `global using`
directives; and among the declarations of a name, the one with as many type
parameters as the use writes type arguments. Only what the file's project
can see is linked (`dotnetProjects`). Members of a
partial class that live in a peer file count as well. Configuration keys,
reflection targets and Hangfire jobs are handled by `csharp.dependencies`.

Openings are the file's business too. A controller's route attributes become
route symbols. An HTTP client call, a stored procedure or table named in a
SQL string or a `Table` attribute, and a data context's connection name are
matched, through the workspace symbol index, to the file that serves them;
those edges are observed from a contract, and the ones nothing serves stay
as the opening's name. A WCF service contract and an ASMX service are
openings by their name in their namespace, and a generated proxy (a WCF
service reference's contract, an ASMX proxy's binding) is joined to the one
file that declares the contract it names (`recordServiceContracts`). A string of SQL with a verb names what its own text
holds, read by the function the PowerShell reader shares
(`sqlStringObjects`), and a name its holes touch is no name. One name is
read, and only there: inside a string of SQL, a constant the same class
declares is read with its value (`ownConstantValue`; a single identifier, a
`const string` the innermost enclosing type's own body declares, and
nothing else in the file declaring that identifier). A configuration key, a
route and a `Table` attribute are read from their own text. Otherwise a
line is drawn for what a plain string of the file's own names. A string constant whose whole value is a setting or connection
string the scan declares is that key where the constant is declared, as a
procedure's name in a constant is.

The by-name rule, in one sentence a colleague can write their code toward:
a C# file is joined to a stored procedure when the procedure's name stands
as a plain string where a command's text is set, or is the whole value of a
string constant (`procedureNamePlaces`). A command's text is set by a
command's constructor, by `CommandText`, by a call that also passes
`CommandType.StoredProcedure` (Dapper's and `SqlHelper`'s among them), and
by Enterprise Library's `GetStoredProcCommand` (the census of 2026-12-04,
AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
sql-naming-census/README.md). Its claim is of the text, not of the run:
"this file holds that procedure's name there". No constant is folded into
it, no use followed, no name resolved; a string that names no procedure, or
several, draws nothing (`procedureByName`, shared with the PowerShell
reader). Where the code says outright that it runs a procedure (all but the
constant), a name nothing of the scan is called is kept as written
(`procedureNameKept`), for a map of several scans to match; from a call that
passes the type, only its one plain string. A concatenation is read once,
whole; the shared reading of a string of SQL takes it as SQL only where it
holds a statement where a statement begins, or a query's fragment. Rules that proved a call from the syntax were taken out
on 2026-12-03 after two independent reviews (AI-Agent-Workspace/
AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/
README.md, sections 11 and 12). A signature's type, a
base's among them, links only to the one type its name as written finds
from where it is written, else stays text.

The program's entry point is reported too: a static `Main`, or the file's
top-level statements.

Nothing here grades itself: `npm run oracle:compare` measures this adapter
against scip-dotnet on the C# fixtures, and `npm run oracle:csharp` against
the C# compiler's own binding on any folder.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TYPE_NAME_REASONS` {#symbol-type_name_reasons}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L3101)

##### `TYPE_NAME_REASONS` — Summary
Why a type name has no link although the workspace declares it.

#### `VARIABLE_OR_TYPE_REASON` {#symbol-variable_or_type_reason}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L3111)

##### `VARIABLE_OR_TYPE_REASON` — Summary
Why a name with a type of its name in reach has no link: the file also declares a variable of that name, and the
name stands where a value may (a review of 2026-12-04 broke two readings of which one C# takes; the reader does not
work out a variable's scope).

#### `SERVICE_CONTRACT_REASONS` {#symbol-service_contract_reasons}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4044)

##### `SERVICE_CONTRACT_REASONS` — Summary
Why a service contract a proxy names has no link although the scan declares it.

#### `AsmxService` {#symbol-asmxservice}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4094)

##### `AsmxService` — Summary
What one `.asmx` file's `WebService` directive names, and what the scan made of it ({@link asmxServicesOf}).

#### `ASMX_REASONS` {#symbol-asmx_reasons}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4106)

##### `ASMX_REASONS` — Summary
Why the class an `.asmx` names gives no door.

#### `asmxServicesOf` {#symbol-asmxservicesof}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4194)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `asmxServicesOf` — Summary
What each `.asmx` file of the scan names, by the file's path, and what the scan made of each: the C# file and the
contract of the class that gives its door, or why it gives none. For the readers of other kinds of file, as the
ASP.NET reader of the `.asmx` itself; read once per run, as the C# reader's own ASMX doors are.

#### `SvcService` {#symbol-svcservice}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4205)

##### `SvcService` — Summary
What one `.svc` file's `ServiceHost` directive names, and what the scan made of it ({@link svcServicesOf}).

#### `WCF_SERVICE_REASONS` {#symbol-wcf_service_reasons}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4217)

##### `WCF_SERVICE_REASONS` — Summary
Why a WCF service a host names gives no door.

#### `svcServicesOf` {#symbol-svcservicesof}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4346)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `svcServicesOf` — Summary
What each `.svc` file of the scan names, by the file's path, and what the scan made of each: the C# file of the class
it hosts and the contracts that class answers, or why it gives none. For the ASP.NET reader of the `.svc` itself; read
once per run, as the C# reader's own WCF doors are.

#### `wcfServiceContracts` {#symbol-wcfservicecontracts}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4357)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `wcfServiceContracts` — Summary
Resolves a WCF `<endpoint contract="…">` name written in a `.config` file to the SOAP contract name(s)
(`{namespace}Name`) declared on the matching workspace interface/class; returns an empty list when no workspace
`[ServiceContract]` type answers to that name in reach.

#### `resolveWorkspaceTypes` {#symbol-resolveworkspacetypes}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4380)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `resolveWorkspaceTypes` — Summary
The workspace files that declare a qualified type name a file of another kind names (a configuration file's `type`
or `contract`), the declaration a running program loads from where that file stands ({@link nearestFor}); `reason`
the notice's reason where the scan declares the name and none is given.

#### `csharpAdapter` {#symbol-csharpadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L4410)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `csharpAdapter` — Summary
Language adapter for C# (`.cs`): tree-sitter symbols and compiler-style name resolution across the workspace.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`aspnet.readDirectives`](./aspnet.ts.mdmd.md#symbol-readdirectives)
- [`aspnet.resolveDirectivePath`](./aspnet.ts.mdmd.md#symbol-resolvedirectivepath)
- [`csharp.dependencies.ConfigReference`](./csharp.dependencies.ts.mdmd.md#symbol-configreference) (type-only)
- [`csharp.dependencies.DynamicFileFacts`](./csharp.dependencies.ts.mdmd.md#symbol-dynamicfilefacts) (type-only)
- [`csharp.dependencies.ResolvedTypeTarget`](./csharp.dependencies.ts.mdmd.md#symbol-resolvedtypetarget) (type-only)
- [`csharp.dependencies.extractDynamicFacts`](./csharp.dependencies.ts.mdmd.md#symbol-extractdynamicfacts)
- [`csharp.dependencies.resolveDynamicDependencies`](./csharp.dependencies.ts.mdmd.md#symbol-resolvedynamicdependencies)
- [`csharp.minimalApis.ComposedEndpoint`](./csharp.minimalApis.ts.mdmd.md#symbol-composedendpoint) (type-only)
- [`csharp.minimalApis.ComposedHub`](./csharp.minimalApis.ts.mdmd.md#symbol-composedhub) (type-only)
- [`csharp.minimalApis.EndpointFacts`](./csharp.minimalApis.ts.mdmd.md#symbol-endpointfacts) (type-only)
- [`csharp.minimalApis.composeEndpoints`](./csharp.minimalApis.ts.mdmd.md#symbol-composeendpoints)
- [`csharp.minimalApis.readEndpointFacts`](./csharp.minimalApis.ts.mdmd.md#symbol-readendpointfacts)
- [`csharp.xmldoc.buildDocumentationFromLines`](./csharp.xmldoc.ts.mdmd.md#symbol-builddocumentationfromlines)
- [`csharp.xmldoc.crefName`](./csharp.xmldoc.ts.mdmd.md#symbol-crefname-function)
- [`dotnetProjects.ProjectReach`](./dotnetProjects.ts.mdmd.md#symbol-projectreach-interface) (type-only)
- [`dotnetProjects.projectReach`](./dotnetProjects.ts.mdmd.md#symbol-projectreach-function)
- [`dotnetSolutions.SolutionIndex`](./dotnetSolutions.ts.mdmd.md#symbol-solutionindex-interface) (type-only)
- [`dotnetSolutions.solutionIndex`](./dotnetSolutions.ts.mdmd.md#symbol-solutionindex-function)
- [`dotnetXml.xmlAncestor`](./dotnetXml.ts.mdmd.md#symbol-xmlancestor)
- [`dotnetXml.xmlElements`](./dotnetXml.ts.mdmd.md#symbol-xmlelements)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`spaces.inSpaces`](./spaces.ts.mdmd.md#symbol-inspaces)
- [`treeSitter.SyntaxNode`](./treeSitter.ts.mdmd.md#symbol-syntaxnode) (type-only)
- [`treeSitter.joinedSpans`](./treeSitter.ts.mdmd.md#symbol-joinedspans)
- [`treeSitter.rangesOf`](./treeSitter.ts.mdmd.md#symbol-rangesof)
- [`treeSitter.readTree`](./treeSitter.ts.mdmd.md#symbol-readtree)
- [`treeSitter.unreadLines`](./treeSitter.ts.mdmd.md#symbol-unreadlines)
- [`treeSitter.writtenOver`](./treeSitter.ts.mdmd.md#symbol-writtenover)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.SymbolDocumentation`](../core.ts.mdmd.md#symbol-symboldocumentation) (type-only)
- [`core.SymbolDocumentationTarget`](../core.ts.mdmd.md#symbol-symboldocumentationtarget) (type-only)
- [`core.TypeReference`](../core.ts.mdmd.md#symbol-typereference) (type-only)
- [`coreTypes.LineSpan`](../coreTypes.ts.mdmd.md#symbol-linespan) (type-only)
- [`coreTypes.ProgramEntry`](../coreTypes.ts.mdmd.md#symbol-programentry) (type-only)
- [`coreTypes.SourceNotice`](../coreTypes.ts.mdmd.md#symbol-sourcenotice) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](../coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`openings.DATABASE_OBJECT_KIND`](../openings.ts.mdmd.md#symbol-database_object_kind)
- [`openings.DEFAULT_SERVICE_NAMESPACE`](../openings.ts.mdmd.md#symbol-default_service_namespace)
- [`openings.ROUTE_KIND`](../openings.ts.mdmd.md#symbol-route_kind)
- [`openings.SERVICE_CONTRACT_KIND`](../openings.ts.mdmd.md#symbol-service_contract_kind)
- [`openings.SQL_STRING_VERB`](../openings.ts.mdmd.md#symbol-sql_string_verb)
- [`openings.SqlObjectName`](../openings.ts.mdmd.md#symbol-sqlobjectname-interface) (type-only)
- [`openings.bindSqlName`](../openings.ts.mdmd.md#symbol-bindsqlname)
- [`openings.chooseServers`](../openings.ts.mdmd.md#symbol-chooseservers)
- [`openings.homeOf`](../openings.ts.mdmd.md#symbol-homeof)
- [`openings.matchRoute`](../openings.ts.mdmd.md#symbol-matchroute)
- [`openings.matchSqlObject`](../openings.ts.mdmd.md#symbol-matchsqlobject)
- [`openings.procedureByName`](../openings.ts.mdmd.md#symbol-procedurebyname)
- [`openings.procedureCreatedBySeveral`](../openings.ts.mdmd.md#symbol-procedurecreatedbyseveral)
- [`openings.procedureNameKept`](../openings.ts.mdmd.md#symbol-procedurenamekept)
- [`openings.routeSegments`](../openings.ts.mdmd.md#symbol-routesegments)
- [`openings.routeSymbolName`](../openings.ts.mdmd.md#symbol-routesymbolname)
- [`openings.serviceContractDeclarers`](../openings.ts.mdmd.md#symbol-servicecontractdeclarers)
- [`openings.serviceContractName`](../openings.ts.mdmd.md#symbol-servicecontractname)
- [`openings.soleCreator`](../openings.ts.mdmd.md#symbol-solecreator)
- [`openings.sqlObjectName`](../openings.ts.mdmd.md#symbol-sqlobjectname-function)
- [`openings.sqlSeveralNotice`](../openings.ts.mdmd.md#symbol-sqlseveralnotice)
- [`openings.sqlStringObjects`](../openings.ts.mdmd.md#symbol-sqlstringobjects-function)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`extractionCache.FactCodec`](../../tooling/extractionCache.ts.mdmd.md#symbol-factcodec) (type-only)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.requireDiskFallback`](../../tooling/workspaceFiles.ts.mdmd.md#symbol-requirediskfallback)
<!-- LIVE-DOC:END Dependencies -->
