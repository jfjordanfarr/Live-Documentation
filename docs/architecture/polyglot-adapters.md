# Polyglot Language Adapters

_Current as of 2027-01-01. Canonical specification for all language adapters, AST/tree-sitter rules, oracle contracts, census benchmarks, and known reader blind spots._

## Purpose

Language adapters turn source, markup, configuration, SQL, designer, and manifest files into public symbols, dependencies, documentation comments, entry points, and openings without shelling out to external language toolchains at scan time. All adapters live under `packages/engine/src/live-docs/adapters/` and implement `LanguageAdapter` (`analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex })`), dispatched by `adapters/index.ts`. TypeScript and JavaScript are handled in `core.ts` via the TypeScript compiler API.

Every file in a scan is read **at most once** through `FileHost` (`WorkspaceFiles`), and per-file parsed facts are cached per-run on the run's `fileIndex` (modification-time caches were removed on 2026-11-22 so the browser and Node hosts run identically without `stat` calls).

## Adapter Inventory

| Adapter | Module(s) | Extensions / Files | Parsing & Extraction |
| --- | --- | --- | --- |
| **TypeScript / JavaScript** | `tsFileFacts.ts`, `dependencies.ts`, `tsConfig.ts`, `heuristics/routes.ts`, `heuristics/dom.ts`, `heuristics/writtenText.ts` | `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs` | TypeScript compiler API, JSDoc, imports, re-exports, literal `import()`, script HTTP route calls, DOM links |
| **C#** | `csharp.ts`, `csharp.dependencies.ts`, `csharp.minimalApis.ts`, `csharp.xmldoc.ts` | `.cs` | `web-tree-sitter`; compiler-order type/inheritance/alias resolution, XML docs & compiler-verified `cref` doc references, config/WCF/reflection/Hangfire links, Web API / MVC / Minimal API / SignalR endpoints, LINQ to SQL & EF attributes, SQL string & bare stored-procedure bindings |
| **ASP.NET Markup & Services** | `aspnet.ts` | `.aspx`, `.ascx`, `.master`, `.cshtml`, `.razor`, `.asmx`, `.svc` | Code-behind (`CodeBehind` / `CodeFile`), `<script src>` (`~/` from project root or ASP.NET Core `wwwroot`), element IDs, ASMX `[WebService]` bindings, `.svc` `Service=` / `Factory=` WCF host resolution, comment stripping |
| **.NET Config** | `dotnetConfig.ts` | `.config` | `appSettings` keys, connection strings, EF `.edmx` metadata links, WCF service/client endpoints (including IIS empty-address bindings), the classes that providers, modules, handlers and section readers name through `type` (since 2027-01-01), `packages.config` |
| **.NET Designers** | `designers.ts` | `.xsd`, `.dbml`, `.edmx` | Typed DataSets (`IsDataSet`), LINQ to SQL models, and Entity Framework storage models wired to SQL tables/views/procedures/functions |
| **.NET Projects & Solutions** | `project.ts`, `solution.ts`, `dotnetProjects.ts`, `dotnetSolutions.ts` | `.csproj`, `.vbproj`, `.fsproj`, `.sln`, `.slnx` | Project kind (`library`/`program`/`web`), project/package/assembly references, solution-to-project scoping |
| **SQL (T-SQL, SQLite, PL/SQL)** | `sql.ts`, `sqlDatabases.ts` | `.sql`, `.sqlproj` | Procedures, tables, views, functions, types, sequences (`CREATE [OR ALTER]`, `IF NOT EXISTS`), T-SQL schema binding order, `.sqlproj` database scoping, linked-server contracts |
| **PowerShell** | `powershell.ts`, `powershell.builtins.ts` | `.ps1`, `.psm1`, `.psd1` | `web-tree-sitter` (patched grammar in `packages/engine/grammars/powershell`); functions/filters/workflows/classes/enums, comment-based help, `Export-ModuleMember`, dot-sources, `Import-Module`, `#requires`, loaded-else-unique function calls, SQL strings & `CommandType.StoredProcedure`, module manifests |
| **Python** | `python.ts`, `python.docstring.ts` | `.py` | `web-tree-sitter`; classes/functions/members, NumPy/Google/reST docstrings, package & `__init__.py` re-export resolution, `TYPE_CHECKING` |
| **Java** | `java.ts`, `java.javadoc.ts` | `.java` | `web-tree-sitter`; types/nested types/members, Javadoc (`@param`, `@return`, `@throws`, `@see`, `{@link}`), javac-order package/import resolution |
| **Go** | `go.ts` | `.go` | `web-tree-sitter`; exported declarations/methods/fields, doc comments, `go.mod` module resolution into the file's own module and into a required module the workspace holds (by `replace`, or by the path its own `go.mod` gives; since 2027-01-01), same-package file sharing |
| **Rust** | `rust.ts`, `rust.rustdoc.ts` | `.rs` | `web-tree-sitter`; public items/impls/traits/variants, rustdoc (`# Arguments`, `# Returns`, `# Errors`, `# Panics`), Cargo crate-root module tree from the targets a manifest names (`[[bin]]`, `[[test]]`, `[lib]`) and the conventional ones, `use` re-exports, `extern crate` under the name it is given (since 2027-01-01), and a `use` of the 2015 edition from the crate root |
| **C / C++** | `c.ts` | `.c`, `.h`, `.cpp`, `.cc`, `.cxx`, `.hpp`, `.hh`, `.hxx`, `.inl` | `web-tree-sitter` (C++ grammar); non-`static` file-scope declarations, class members, Doxygen, measured `#include` resolution (`include/` and `src/` ancestors, and for a path with a folder in it the one library of the scan that offers it) |
| **Ruby** | `ruby.ts` | `.rb` | Hand-written scanner; classes/modules/methods, `require` / `require_relative` (comment-guarded) |
| **HTML / CSS / JSON** | `html.ts`, `css.ts`, `webPaths.ts`, `json.ts` | `.html`, `.htm`, `.css`, `.json` | Asset/script references & element IDs (comment-guarded), `@import` / `url()`, each address read as a browser reads it and found without regard to case or escapes, JSON key paths (`:`), `package.json` manifest & entries |
| **Markdown** | `markdown.ts` | `.md`, `.markdown` | CommonMark (`markdownLinks.ts`, `githubSlugger.ts`); headings as public symbols, opening prose as file description, section prose as symbol summaries, and relative links resolved to workspace files, assets, and `#anchor` targets |
| **reStructuredText** | `restructuredText.ts`, `restructuredText.inline.ts` | `.rst` | Hand-written, block by block and mark by mark as docutils reads them; titles as symbols at the level their marks came in, docutils' ids as their addresses, the first settled paragraph as file description, and the files that its directives, `:doc:`, `:download:` and relative addresses name. A `toctree` entry and `:doc:` name a document without its ending, looked for as `.rst`, `.md`, `.txt`, `.markdown`, `.ipynb`; `:glob:` takes `.rst` alone. A path from `/` is read from the folder with `conf.py`. |
| **AsciiDoc** | `asciidoc.ts` | `.adoc`, `.asciidoc` | Hand-written, line by line as Asciidoctor reads them; titles of one line and of two, attributes the document sets, `include::` even inside a listing (it is how AsciiDoc shows a file of code), pictures under `imagesdir`, and the addresses of a module of Antora |
| **Plain-Text Documents** | `plainText.ts` | `README`, `LICENSE`, `COPYING`, `NOTICE`, `CHANGELOG`, `AUTHORS`, `CONTRIBUTING`, with no extension or `.txt`, and with a suffix (`LICENSE-MIT`) | The first paragraph that says something; no symbols and no links |
| **Package Manifests** | `manifest.ts`, `cargo.ts`, `pyproject.ts`, `gomod.ts`, `pom.xml` (`pom.ts`) | `Cargo.toml`, `pyproject.toml`, `go.mod`, `pom.xml` | Workspace & external dependency declarations as Live Docs |

What the readers of documents share, what a title becomes, where a path leads and when a file is said to be missing, is in [`documents.ts`](../../packages/engine/src/live-docs/adapters/documents.ts).

## What does a document name?

A guide in reStructuredText names files in more ways than a link, and the scan follows those the text settles by itself. Requests' `docs/api.rst` holds `.. autoclass:: requests.adapters.HTTPAdapter`, and a line leads from there to the class in `src/requests/adapters.py`: the Python reader is asked where an import of that name would lead, from each folder above the document and its `src`, the nearest first ([`pythonOriginOf`](../../packages/engine/src/live-docs/adapters/python.ts)). A module that is not found there is somebody else's, and nothing is said of it.

Not followed, and so no line: a label that another document defines (`:ref:`, `<<place>>`), a name that Sphinx looks up among what documents describe (`:class:`, `:c:func:`), what `autosummary` lists, what stands in a directive that only a project's own extension knows, and an address with a substitution or an attribute that the document does not set. A paragraph with such a substitution in it is no description either, since what it says is not in the text.

Held to docutils and Sphinx, and to Asciidoctor, by [`documents.oracle.test.ts`](../../tests/integration/live-docs/documents.oracle.test.ts) over the [documents kept for it](../../tests/integration/fixtures/documents/SOURCES.md), and by `npm run oracle:documents` over any folder. On January 1, 2027 it was run over the documents of seven projects (`automodule` left out, which Sphinx answers only by running the code):

| Documents | Files | Titles | Links | Differences |
| --- | --- | --- | --- | --- |
| Requests, libuv, bedtools | 110 | 741 | 245 | 0 |
| Flask | 78 | 462 | 193 | 0 |
| Python 3.14 | 525 | 5,143 | 630 | 0 |
| Sphinx 9.1 | 154 | 1,143 | 248 | 1: a title inside what a directive describes |
| docutils | 60 | 1,384 | 86 | 0 |
| Git 2.51 (AsciiDoc) | 920 | 3,864 | 264 | titles of 4 documents, no link: one stands under a condition, one behind an include that the comparison leaves empty, and two documents are in an older AsciiDoc, which Asciidoctor itself reads otherwise than it was meant |

## Script imports

For a bare import such as `@app/model`, the scanner asks TypeScript to resolve the name if the nearest visible `tsconfig.json` supplies `paths` or `baseUrl`. TypeScript follows `extends` and chooses between exact names, wildcards and ordered alternatives. The same reader supplies compiler options to the package manifest adapter. Only files kept in the scan can answer these queries. A later scan resolves imports again even when it reuses a source file's cached syntax.

The scanner does not infer aliases from common folder names or run bundler configuration. A project selected only through a custom build command may differ from the nearest visible configuration. Relative imports still use the scanner's filename and index-file rules.

An import by the name of another package of the same workspace is followed through that package's `package.json`, and from the built file it names back to the source ([nodePackages.ts](../../packages/engine/src/live-docs/nodePackages.ts)). Since 2027-01-01 that includes packages built once for each kind of module (`dist/esm`, `dist/cjs`). Where only a build writes the file, as with a parser generated from a grammar, the import leads to the `package.json` itself. Before, such an import was listed as a package from elsewhere, and a repository's own packages could look unrelated.

## Do the packages that name each other have a line between their files?

A manifest says which packages of a repository use which. The readers of the code find the same uses on their own, so each checks the other. On January 1, 2027 the comparison found four gaps in five repositories: ripgrep's library `grep`, which consists of six `extern crate` lines, was connected to none of the six crates it joins. [The comparison and what it mended](../../AI-Agent-Workspace/AgentSessionHistory/2027/01/2027-01-01/Research/packages/README.md) has the script and the counts.

## Which page does a script read?

A script names an element of its page by id: `document.getElementById("Total")`, `document.querySelector("#Total")`, or jQuery's `$("#Total")`. The scan links the script to the page near it that holds the id, on the row of that element.

Old pages rarely write the id in that call. In the [WebForms sample](../../tests/integration/programs/csharp/webforms/src/Scripts/appConfig.js), a function `readHidden(id)` makes the call and the script writes `readHidden('ClientConfigHidden')`. [writtenText.ts](../../packages/engine/src/live-docs/heuristics/writtenText.ts) follows the string back inside the file, through a function's parameter, a name never written again, text put before it (`"#" + id`), and a choice between two strings. Where the text leaves a choice open, the reader stops and names what stands there under "ids of page elements the script's text does not fix". That covers a computed id, a parameter written again, and a function another file can call.

Several pages can hold the same id. Then the link goes to those that load the script by name, in a `src` or a `ScriptReference`'s `Path`. If none does, the id is listed under "ids of page elements several pages hold" and no line is drawn. Before 2026-12-23 a line went to every holder, so the script of one dialog was drawn to all its neighbours. [The count over ten real sites](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/Research/the-year-again/peer-notes.md#reading-an-id-through-a-helper-what-changed-on-real-sites) has the lines gained and lost.

Not followed yet:

- A function kept in another file. An imported one is listed as unread in its own file. One shared by classic scripts through the page is listed there too, but a path from the calling script does not mention it, because [the scan draws no lines between classic scripts](../../tests/integration/live-docs/classic-scripts-oracle.test.ts).
- An id ASP.NET rewrites as it renders the page (`ctl00_Main_Total`), and the script inside a page, including one that loads other scripts with a function call.
- An id that no nearby page holds. Nothing is said, since scripts often make such elements themselves.

## Which file is missing?

A reader that looks for a file by its path and finds none says so ([`missingFiles.ts`](../../packages/engine/src/live-docs/missingFiles.ts) gathers what they say). It says it only where the text names a file, so that a red line on the map is worth looking at:

- **It says it of** a relative address in a page, a style sheet or a document whose last part has a file's ending (`css/gone.css`), a script's relative import, a project that a project or a solution names, a page directive's path, and a PowerShell load from the script's own folder.
- **It does not say it of** what a server answers for (`/contact`, `help/`, `about`), what a template fills in (`{{ url }}`, `$(Shared)`), a path that leaves the scanned folder, an ASP.NET handler (`WebResource.axd`), a C or C++ `#include` (the compiler's search path is not in the text), or a package.
- **An address from the top of a site** (`/vendor/jquery.js`) is looked for in each folder above the page and in the usual roots (`public`, `wwwroot`). Where it is not found it counts as a value known at runtime, since no file here says where the top is.
- **A document named without its ending** (`toctree`, `:doc:`) is said to be missing by the path Sphinx looks for first, `guide/gone.rst`. In reStructuredText and AsciiDoc a page (`api.html`) that is not there is one of the site made from the documents, and is not said to be missing; nor is a picture of an AsciiDoc document that does not say where its pictures lie (`imagesdir`).
- **Case and escapes.** `Images/Logo.PNG` finds `images/logo.png` where one file matches, and `my%20logo.png` finds `my logo.png`. Where two files differ by case alone, neither is linked.
- **A path that the leave-out list leaves out** is counted and never named, as everywhere.

What it means is only that no file stands there now. A build may make it later (`_framework/blazor.webassembly.js`). [What this found in public projects](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-28/Research/missing-files/README.md).

## Which C# method reads a setting?

In the [estate controller](../../tests/integration/programs/csharp/estate/Portal/Controllers/PaymentsController.cs), `Post` reads `Globals.PaymentsEnabled`. `Get` has no such read. A field initializer independently names `Globals`, so the scan keeps that class reference too. [Page_Load](../../tests/integration/programs/csharp/estate/Portal/Pages/Default.aspx.cs) also reads the switch. A line shows a reference written in the method body. It cannot establish which branches run.

The C# reader can connect a method with a symbol row to a readable static property declared on a type in another file. The method's declaration position distinguishes overloads. The receiver must resolve to one type declaration and the property to one heading in that file. Repeated reads in the same method give one line. Assignment targets, `nameof`, nested functions and lambdas give no such line. A variable hiding the type, competing imports or a missing heading can also prevent a match.

An inherited property can share a type's name. For `PortalSettings PortalSettings`, the reader checks which type the declaring file means before linking a static read in a derived class. A different or unresolved type leaves the read unlinked. Each namespace block has its own imports. A `using` alias can see imports and aliases from enclosing blocks, but cannot borrow directives beside it. [Examples from three projects](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/csharp-members/public/README.md) show why these distinctions matter.

The [compiler comparison](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/csharp-members/README.md) found 403 distinct method and property pairs across eShop and Subtext. The scan connects 263 of them. The other 140 start in private methods, which have no row. [Regression cases](../../tests/integration/live-docs/csharp-members.test.ts) move the check between methods and read the resulting stored forms.

## Program Entry Points, Test Classification, and Author Doc References

- **Program entries (`Entry: program`):** every language adapter detects its language's entry point (`main` in C/Go/Rust/Java, static `Main` or top-level statements in C#, `if __name__ == "__main__"` in Python, `__FILE__ == $0` in Ruby, non-library `.ps1` scripts in PowerShell).
- **Per-language test classification (`archetype.ts`):** keyed per language rather than one global regex (landed 2026-11-22 after measuring **21,128 files across 17 codebases** against each language's own test runner; reader-assisted facts agreed `127/127`, `127/127`, and `366/367` against independent oracles; [record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/test-rules/README.md)). Known pinned miss: helpers outside test roots such as `src/test-utils.tsx`.
- **Documentation comment references (`documentation` / `documentedBy`):** C# resolves XML `cref` references (`<see>`, `<seealso>`, `<exception>`, `<inheritdoc>`, `<permission>`) through the type table and keeps them in a separate graph relation from code dependencies so comments never falsify reachability or dead-code analysis. Measured on DNN Platform (`8,453` crefs → `1,312` compiler file pairs / `294` comment-only): the reader drew `1,313` vs. the compiler's `1,312` (`1,259` common, `283/294` comment-only; `53` compiler-only mostly on private/enum members with no public doc symbol; `54` reader-only mostly in inactive `#if` branches or unfollowed projects; [record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/authors-word/README.md)).

## Oracle Verification and Census Measurements

Every adapter is held to an independent oracle that shares no code with the analyzer, plus the **nine-language Rosetta parity suite** (`tests/integration/live-docs/rosettaParity.test.ts`). Disagreements are held in strict ledgers (`tests/integration/programs/compiler-differences.json`, `knownDifferences.ts`, and per-fixture `hand-verified-misses.json`) that fail CI on unlisted regressions or silent fixes.

Key empirical benchmarks (migrated from retired `Work/readers-on-main.md`, 2026-12-07):
- **C# compiler oracle (`npm run oracle:csharp`, Roslyn + MSBuild):** DNN Platform `20,971` reader pairs vs. `24,837` compiler (`20,392` common); mojoPortal `7,061` vs. `8,299` (`7,023` common).
- **26-sample compiler-differences ledger (`compiler-differences.json`):** `33` missing C/C++ implementation-file calls (gap), `6` missing transitive C/C++ headers (gap), `3` missing type-inference calls in Go/Python/Rust (gap), `7` Go package-file grain differences, `1` extra Python `__init__.py` grain, `2 extra / 1 missing` Rust crate-root grain.
- **ASP.NET Core `wwwroot` census:** eShopOnWeb `+2` links; nopCommerce `+81` links (notices dropped `87 → 5`); product-specific conventions left unlinked honestly (Orchard Core `252` module scripts, nopCommerce `4` plugin scripts).
- **PowerShell hand-judged oracle (`powershell-judged.test.ts`, 222 wires across 4 public corpora):** `211/222` exact match, **`0/81` false positives**, `6` missed true wires all from duplicate-definition ambiguity where the caller loads neither file ([record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/powershell-extract/README.md)).
- **Comment guard & SQLite/review batch (2026-11-21):** `187` comment-guard cases (`44` initially red, mended cleanly; removed `58` CSS / `67` id / `4` config comment lines on mojoPortal and `86` C# comment pairs on DNN); SQLite mojoPortal schema rose `0/40 → 40/40`; independent review brought `64` edge cases (`33` mended, `31` ledgered across `10` causes, including PostgreSQL's `0` vs. `517` declarations awaiting dialect detection).

## What tells two rows of one name apart

A row's address is its file and its name, and where another row of the file has the same name, whichever of its kind, its holder, the opening it serves and its parameter types tells it apart ([address.ts](../../packages/engine/src/live-docs/address.ts): `Orders.cs#Get(string)`, `Orders.cs#Order.OrderId`). It holds no position, so an overload added above another does not rename it. Two of those facts come from the readers, and the scan keeps them only on rows that share a name ([the stored form](stored-form.md), section 4.3).

| Reader | Holder | Parameter types |
| --- | --- | --- |
| C# | the enclosing types, without the namespace | every member with a parameter list; `<T>` on a generic type |
| Java | the enclosing types, without the package | methods and constructors; `<T>` on a generic type |
| TypeScript and JavaScript | from the qualified name, where a row has one | functions, an untyped parameter as `_`; `<T>` on a class, interface or type alias |
| C and C++ | the enclosing types, without namespaces (innermost qualifier for out-of-line members) | functions and methods |
| Ruby | the enclosing classes and modules (final segment of compact `A::B` declarations) | none: the language declares none |
| PowerShell | the enclosing named functions | none |
| Go, Rust, Python | the receiver, the enclosing scope or the class | none yet |
| Markdown | the enclosing headings' stateless GitHub slugs, joined by `.` (non-positional) | none |
| reStructuredText and AsciiDoc | the enclosing titles' addresses as docutils and Asciidoctor make them, joined by `.` (non-positional) | none |
| SQL and the other readers | none | none |

Parameter types are kept reduced, never as written: type names and their shape (array, generic arguments, optional, pointer or reference), the last segment of a qualified name, a literal as its base type, an inline object as `{}`, a function type as `function`. A dot stands only as the three of a variable tail (`String...`); a list holding any other dot is not kept, so no reader can hand on a qualified name or a module path by mistake. No parameter name, default, attribute, comment or module path is kept, and a list is never cut short or stood for by a hash; [row-facts.test.ts](../../packages/engine/src/live-docs/adapters/row-facts.test.ts) holds each reader to it and [the left-out fixture](../../tests/integration/live-docs/left-out-fixture.ts) plants an overload typed by an import of a left-out file.

Rows that nothing recorded tells apart have no address of their own and are named only as a group; `live-documentation:lint` prints their exact number. Measured on 2026-12-16 over 26 fresh scans (this repository, the estate sample, the nine Rosetta programs and fifteen public repositories: 227,843 rows, 21,206 of them sharing a name), 505 rows have none, and none of those are in this repository, the estate or the Rosetta programs:

- 287 Markdown headings repeated in one document, such as a changelog's `Bug fixes` under each release; holding each nested heading by its enclosing headings' stateless GitHub slugs (joined by `.`, matching the non-positional holder contract without altering `#anchor` slugs) reduces this to the 58 repeated headings that share an identical parent heading chain.
- 102 PowerShell functions defined again inside a test's script blocks, which have no name to hold them.
- 47 C# members: 21 declared twice in the branches of an `#if`, 11 in types of one name in two namespaces of one file (the holder leaves the namespace off), 11 with a parameter list longer than the 160 characters kept, and 4 overloads whose parameter types differ only by a qualifier (`Stripe.Customer`, `Braintree.Customer`), which is never kept.
- 46 SQL objects created twice in one script, and 23 JavaScript names assigned again in one file.

## What a symbol is made of

A person opens a data model to see what is in it, then opens what that is made of, down to the last plain type. For that a reader gives each public symbol its **parts** ([the stored form](stored-form.md), section 4.3): a name, the type in names and shape, whether it may be missing, whether it holds many, and the symbol of the scan that declares the type. Until 2026-12-22 a field's type was kept nowhere: of this repository's 2,093 fields the scan knew one.

| Reader | What it gives |
| --- | --- |
| TypeScript and JavaScript | the members of an interface or a class, an object type's fields, the choices of a union or an enumeration, what a function or a method takes and gives, the keys of an exported object |
| C# | properties, fields, methods with what they take and give, a record's positions, an enumeration's names, nested types |
| SQL | a table's columns with their types, each foreign key leading to the other table; what a procedure or a function takes and gives; a view's named columns; the fields of a type and the words an enumeration allows |
| JSON | each key and the kind of its value; a list's entries together as one thing, a key that only some of them have as optional |
| Java, Go, Python, Rust, C++ | the fields, choices and methods a type shows other files, what a function or a method takes and gives, the type an alias stands for |
| C | a structure's fields, an enumeration's choices, what a function takes and gives, the type an alias stands for |
| PowerShell | each parameter with its type, the words a `ValidateSet` allows, optional unless marked mandatory; what `OutputType` says a function gives; a class's properties and methods |
| HTML and ASP.NET pages | the values that a form with an id sends: each `input`, `select` and `textarea` by the name it is sent under, or else by its id, with the `type` an input has. So a value can be followed from the page where a person types it (2026-12-28) |
| Ruby | what a method takes, a `Struct`'s fields, what a class or a module holds; names only, since Ruby writes no types |

Not read yet: the base a C++ or a PowerShell class builds on, and the variables a page's own markup declares, a form without an id, the server controls of a Web Forms page as fields of its form, and what Razor makes of `asp-for`.

Four rules hold for every reader. It keeps names and shapes and never a value, a default or a line of source. What a type is made of stands once, on the symbol that declares it, and every other place names that symbol. A type the source leaves to be inferred is left unsaid, never guessed. A type's name leads only to a type the file declares, or to one in a file it uses by that name: `time.Time` leads nowhere when no file scanned declares it, whatever else is called `Time` ([compose.ts](../../packages/engine/src/live-docs/compose.ts)). One rule says where a part leads, for the maps and for `live-documentation inspect --made-of` alike ([madeOf.ts](../../packages/engine/src/live-docs/madeOf.ts)).

The TypeScript reader sees one file's syntax and the TypeScript checker binds every name in the program, so the two agree only where each is right: [parts.oracle.test.ts](../../tests/integration/live-docs/parts.oracle.test.ts) holds the reader to the checker over the engine and stored-form packages, for 1,562 members and 1,067 things functions take.

## Known Blind Spots and Open Reader Work

_Migrated from retired `Work/readers-on-main.md` and `Work/proven-on-real-repositories.md` (2026-12-07)._

**Real-corpus blind spots (exposed by `npm run proof:real-repositories`):**
1. **Oracle package/type extensions:** `411/589` files in utPLSQL use `.pks`, `.pkb`, `.tps`, `.tpb` — currently marked `unsupported` (earlier PL/SQL grading had renamed them to `.sql`).
2. **Non-`.sql` SQL Server scripts:** DNN Platform keeps `299` scripts as `.SqlDataProvider` (unsupported), and mojoPortal keeps `1,780` SQL install scripts as `.config` (parsed by `dotnetConfig.ts`, which finds no XML root).
3. **Visual Basic (`.vb`):** `87` files in DNN Platform are currently unsupported.
4. **PowerShell memory floor:** the PowerShell grammar/adapter incurs `~300 MiB` initialization overhead before scanning its first file.

**Open reader work items:**
1. **Explorer rendering of `documentation`/`documentedBy` + non-C# doc links:** render C# author references in the Explorer ("named, not used") and extend doc-reference extraction to JSDoc/Javadoc `{@link}`, rustdoc intra-doc links, and PowerShell `.LINK`.
2. **Single C# oracle:** retire `scip-dotnet` (which lacks generic arity) once the Roslyn compiler oracle (`oracle:csharp`) also emits indexed document/project lists.
3. **Cross-scan SQL dialect & WCF binding metadata in `scan.fpk` (beyond v4):** single-scan 3-part SQL isolation (`OtherDb.dbo.Proc`, `SisterDb..Orders`), token-stream SQL dialect/C# provider scoping, inline C# `.svc`, and WCF binding/multi-match honesty landed on 2026-12-14 (keeping `OPENQUERY` / 4-part linked-server bridges intact); carrying SQL dialect and WCF binding metadata into `scan.fpk` for cross-scan `estateGraph.ts` enforcement awaits a future layout bump.
4. **Stop-mending structural pass & history-key hygiene:**
   - Replace pattern-over-text scanning in markup (script/style/server blocks), Ruby (tree-sitter), and CSS with true parses, and add SQL dialect/database awareness (the comment-guard guarantee was broken twice by review, triggering the stop-mending rule).
   - Move `knownDifferences.ts` (test-only review ledger) out of `packages/engine/src/live-docs/adapters/` so ledger edits stop re-keying the entire history cache; consider narrowing the history key to modules reachable by summarization; clean up stale history-key comments.
5. **Unbuilt measurements before rules:** conditional `<ProjectReference Condition="...">` (`8` in `mojoPortal.Business.csproj`), library config reads against host files, `#if` branch declarations, and detecting which Pester version a test file targets.
6. **Three hand-verified estate misses (intentional gaps without honest static signal):** `Hub/PaymentHub.cs → Hub/App.config` (runtime-concatenated endpoint name), `Default.aspx.designer.cs → Default.aspx` (field-to-control-id binding), and `PostPaymentRow.cs → dbo.usp_PostPayment.sql` (result-column projection).
