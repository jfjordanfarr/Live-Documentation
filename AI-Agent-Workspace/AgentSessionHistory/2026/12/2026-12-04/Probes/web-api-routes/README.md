# A page's call to its own API, and the Web API 2 controller that answers it

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `routes`) for the root (Claude Fable 5.2), on a worktree reset to `196213b4a`. It answers the brief of [the day's record, turn 1](../../2026-12-04.1.record.md#turn-1): a census of how .NET Framework projects declare Web API 2 and MVC 5 routes, the rules that are certain from the text with an oracle committed before the mend, the sibling of the morning's prototype-lookup defect, and an independent review. It continues [the wild and legacy record](../wild-and-legacy/README.md), whose BlogEngine section found `LookupsController.cs` carrying only the route "PUT " and a script's call to `api/lookups` landing nowhere.

No source text of another repository is in this folder: paths, names, counts and line numbers only. The oracle's cases are made code.

## What changed, in one paragraph

**Where it ended (the root's ruling, the owner's to reverse): no convention routes are drawn.** For most of the day a Web API 2 controller with no attribute routes served the routes its project registers by convention (`GET api/Lookups`, `PUT api/Lookups/Update/{id}`). Two independent reviews broke that rule by different means, because what a convention route serves depends on every registration before it, including ones the text does not show, so it can only be a presumption, and a presumption drawn as a fact is the owner's to decide. **The convention reading, its tests and its oracle cases stand in history at commit `7456bfd8c`**; a later builder starts from there, not from nothing. What stays is certain from the text: the untrue "PUT " is gone with its cause (a bare `[HttpPut]` was read as an attribute route of an empty path, or of the `RoutePrefix` alone, and Web API 2 answers neither); attribute routes follow the cut-back rule below; a script's method is read only where written; a URL to another host is never joined to its own site; and four readers and the leave-out list no longer find names through a prototype. The sections on the convention rule below are its record at `7456bfd8c`; the oracle's `shelves`, `registrations` and `controllers` cases measure that reading, and `prefixed` and `review` the attribute rule.

## The oracle: Web API 2 itself, in memory

[oracle/](oracle/) is a .NET 10 console program hosting ASP.NET Web API 2 (`Microsoft.AspNet.WebApi.Core` 5.3.0, the estate's version) in memory with `HttpServer`: each case under `oracle/cases/` is made C# (controllers and a `Registration.Register(HttpConfiguration)`), and its `.requests` file lists `METHOD path` lines. It records the controller Web API 2's own selector chose and the action that answered, or the status and message. Nothing of anyone's project is built or run; the framework is the ground truth, the cases are ours.

- `node oracle/run.mjs <build folder outside the repository> [case]` builds and runs each case, writing `oracle/results/<case>.jsonl`.
- `node oracle/judge.mjs` holds the reader's routes to the answers: the lines of a `.requests` file before `# What the reader gives no route` are the routes the reader gives (each a value for each parameter), and each must reach a controller and not be refused as no resource (404) or no such method (405). The lines after are what the reader leaves, so a miss shows as a miss.
- Result at the last run: **every route the reader gives reaches its controller** (cases `shelves`, `prefixed`, `registrations`, `controllers`, `review`); two given routes reach it with a 500 because two actions fit (said below).

Each case mirrors a test of `packages/engine/src/live-docs/adapters/csharp.test.ts` ("Web API 2 convention routes"); the test's expectations were written from the oracle's answers.

## The census

Read by hand and by an independent count (regular expressions over the text, comments blanked; not the product), on the standing run's repositories that have controllers and three of my choosing. `aspnet/samples` is Microsoft's own samples (how Microsoft writes Web API 2), Rock RMS is a .NET Framework Web Forms application with Web API 2 and jQuery (the owner's shape at scale), MVCForum is MVC 5.

| Corpus | Web API 2 controllers | of them by convention only / attribute only / both | through a base of the project's own | `MapHttpRoute` calls (of them the plain form) | MVC controllers | `MapRoute` calls |
| --- | ---: | --- | --- | --- | ---: | ---: |
| BlogEngine (`95c84261ed94`) | 27 | 27 / 0 / 0 | 0 | 22 (22): 2 in the web project, 20 inside the test project's test methods | 0 | 0 |
| eShopModernizing (`63bc9ec4414d`) | 2 | 2 / 0 / 0 | 0 | 1 (1) | 9 (5 attribute-routed) | 3 |
| mojoPortal (`ecbaf7f406ad`) | 7 | 3 / 2 / 2 | 0 | 5 (1): the other 4 name the controller in their defaults | 4 | 2 |
| DNN Platform (`9bc6b06f4f15`) | 62 | all by DNN's own `MapHttpRoute(moduleFolder, name, url, namespaces)` | 62 (`DnnApiController`) | 30 (0): DNN's mapper, not Web API's | 4 | 3 |
| Rock RMS (shallow, `develop` of 2026-12-04) | 304 classes | attribute routes with `RoutePrefix` on 324 classes; convention routes with the action fixed in defaults | all (Rock's own `ApiController<T>`, `ApiControllerBase`) | 18 (0): every one fixes the action in its defaults, constrains the method, or builds its template | 0 | 0 |
| aspnet/samples, `samples/aspnet` (shallow, `main` of 2026-12-04) | 50 | 37 / 7 / 6 | 0 | 34 (28) | 44 (7 attribute-routed) | 25, 5 areas |
| MVCForum (shallow, `master` of 2026-12-04) | 1 | 0 / 1 / 0 | 0 | 1 (1) | 43 | 10, 1 area |
| BugNet, Appleseed (standing run) | 0 | | | 0 | 0 and 24 | 0 and 35 (portable areas) |

"The plain form" is a `MapHttpRoute` whose template is a plain string holding `{controller}` and whose defaults only make parameters optional, with no constraints or handler. Of the 61 registrations outside BlogEngine's tests and DNN's own mapper, **33 are plain**; every other one names a controller or an action in its defaults (mojoPortal 4, aspnet/samples 6), constrains the method (Rock), or builds its template at run time (Rock).

**What the scripts write**, counted over every non-vendor `.js` and markup file: each string beginning `api/` or `/api/`, by the call it stands in.

| Corpus | Strings naming `api/` | a call the reader reads, with the URL written from its start | the same, after a base the script computes | through a function of the project's own | in a variable or data object first |
| --- | ---: | ---: | ---: | ---: | ---: |
| BlogEngine | 134 | 0 | 6 (`SiteVars.ApplicationRelativeWebRoot + "api/posts/"`) | 106 (`dataService.getItems('/api/lookups')`) | 22 |
| Rock RMS | 57 | 1 | 54 (`Rock.settings.get('baseUrl') + 'api/…'`) | 1 | 1 |
| aspnet/samples | 11 | 1 (inline in `TouristAttractions/Views/Home/Index.cshtml:16`, which no reader reads for routes) | 0 | 0 | 10 |
| DNN Platform | 5 | 0 | 2 | 0 | 3 |
| MVCForum | 1 | 0 | 1 | 0 | 0 |

So on real code the served side was where the convention rule earned its keep: **the symbols became true and pinnable**, and a colleague sees what each controller answers. The join itself reaches almost no real call today, and the reason is not the server side: the scripts write their URL after a base they compute (61) or through a wrapper of their own (107). Both are said below as forks, not built.

### What each plain rule would get wrong

Measured on the oracle; each is a clause of the rule now, or a miss said:

- **Shadowing.** Web API 2 takes a URL by the first registration that matches it and does not try the next, even when no controller then answers (`api/admin/Values` after `api/{controller}/{id}` is "No type was found that matches the controller named 'admin'"). The order across files is not in the text (`Global.asax` calls `WebApiConfig.Register` and `RouteConfig.RegisterRoutes` by name). So a path another registration of the project could also take is left. On BlogEngine's two templates (`api/{controller}/{id}` optional, `api/{controller}/{action}/{id}` required) no path is shared and nothing is lost; on eShopModernizing's legacy MVC project the MVC route `{controller}/{action}/{id}` (all defaulted) could take every `api/…` path, so its two Web API controllers now serve nothing the docs can see (in truth `WebApiConfig` registers first, but that is only in the order of two calls in `Global.asax.cs`).
- **Parameters.** An action is selected only if each parameter of a simple type with no default and no `[FromBody]` is among the route values (`[HttpPut] Update(string item)` answers no `PUT api/Shelves`; `[FromUri]` and `[ModelBinder]` do not exempt a value); a value given only in the query string is a miss. A parameter of a type of the project's own may be an enum, bound from the URI: such an action is not read.
- **The method.** Attribute first, else the one the method's name starts with in any case (`Header` answers HEAD, `Getall` GET), else POST; `[ActionName]` renames the action but not this (`[ActionName("renamed")] Original` answers POST).
- **What is a controller.** Public, not abstract, not generic, named `…Controller` in any case and longer than the suffix (`lowercasecontroller` is one); a nested one is visible only if every enclosing type is public, and a partial one may be made abstract by another part (neither is read); a name two controllers of the loaded assemblies share is refused with a 500 (so any name two classes of the scan bear as `…Controller` serves nothing).

## The rules, each in a sentence

1. **Web API 2 convention routes** (history: `adapters/csharp.ts` at `7456bfd8c`, `webApiConventionRoutes`; no longer drawn): *A Web API 2 controller serves each route its own project registers with `MapHttpRoute` as a plain string, `{controller}` read as its name less `Controller` and `{action}` as each action's name, and each action answers the HTTP method its attribute names, or the one its name starts with, or else POST; a path another registration of the project could also take is left.* The fine print is in [the design](../../../../../../../.mdmd/layer-3/openings.mdmd.md), each clause measured above.
2. **Attribute routes**: *an action's routes are its own `[Route]` templates under the prefix, or the class's `[Route]` when it has none; a bare verb attribute is no route.* As it ends the day (the cut-back rule, after the review below): Web API 2's and MVC 5's joining (the area and route prefix first, an action's own route replacing the class's) only where a `RoutePrefix` or `RouteArea` stands, or the base is written `ApiController` while no type of the scan is named so; ASP.NET Core's elsewhere, and only there are `[controller]` and `[action]` replaced; only a public, concrete, non-generic class whose enclosing types are public, and only its public instance actions, serve.
3. **A script's call** (`heuristics/routes.ts`): the method is upper case, GET where an options object written whole names none, and unknown where the script computes it.

The mend of the untrue symbol, as the convention reading at `7456bfd8c` showed it: `LookupsController` carried `GET api/Lookups`, `GET api/Lookups/{id}`, `GET api/Lookups/Get/{id}`, `PUT api/Lookups`, `PUT api/Lookups/{id}`, `PUT api/Lookups/Update/{id}`; BlogEngine's 27 controllers carried 201 routes on 26 files, none of an empty path (`SetupController` serves none: its one action needs `version`, which no route gives). Read with [routes-in-scan.mts](routes-in-scan.mts). Under the ruling, BlogEngine's controllers carry no route symbol at all, and none of an empty path.

## The sibling defect: names looked up through a prototype

The route reader threw on `$.hasOwnProperty(…)` this morning because jQuery's verbs were an object literal. Swept, with a test that failed first for each before its mend (commit `e294b653d`):

- `adapters/csharp.ts`: `HTTP_VERB_ATTRIBUTES[attribute.name]` (a `[constructor]` attribute on a controller's action threw "toUpperCase is not a function") and `name in HTTP_CLIENT_METHODS` (`http.toString("api/x")` threw the same): both Maps.
- `adapters/aspnet.ts`: `FILE_ATTRIBUTES[directive.name]`: `<%@ constructor %>` threw "function is not iterable", so the page went unmapped. A Map.
- `adapters/pom.ts`: `ENTITIES[entity]`: `&constructor;` decoded to the source text of `Object`. A Map.
- `adapters/csharp.ts`: `TYPE_KEYWORDS[last]` a Map too, though no wrong outcome could be shown (the garbage was the same on both sides of the comparison).
- `packages/engine/src/tooling/leaveOut.ts`, `CLASSES[name]` for a glob's character class: `[[:constructor:]]` found `Object` and matched any character, where git's wildmatch aborts the pattern (`git check-ignore` ignores nothing by it, asked on a scratch repository). A Map, behind a test that failed first, in the second milestone. Tree-sitter node types looked up by `in` (`TYPE_KINDS`, `MEMBER_KINDS`, Java's `TYPE_DECLARATIONS`, Rust's `ITEM_KINDS`) come from the grammar, not the code, and are safe.

## The independent review

One subagent of the builder's tier, given the code, the rules' sentences and the oracle, none of the builder's conclusions, told to draw a false line in made code and find one in real code.

**First round** (on `c93520cbb`): 13 false lines or untrue symbols, two of them new in that commit; all but one proved on the oracle. Mended in `213c71877`, each now a test: a class `[Route]` under `[RoutePrefix]` (it lost the prefix and gave `GET {id}`, matching any one-segment call; found too in aspnet/samples `WebApiAttributeRoutingSample/.../Controllers/Api/OrdersController.cs` lines 19-21), an action's own `[Route]` joined to the class's, a class-level route on a class not named `…Controller` (eShopModernizing `eShopLegacyMVC/Controllers/Api/CatalogController.cs`), shadowing by an earlier registration (two shapes), `[FromUri]`/`[ModelBinder]` values, nested and partial controllers, a name shared through a project's own base or across projects, MVC 5's `HttpGet` taken for Web API's, Web API 2 attribute routes with no verb matching any method, inline constraints in a convention template, files no project holds sharing one table, and a script's computed method read as GET. MVC 5's `RouteArea` prefix and `{action=Index}` were found by the builder's own scan of aspnet/samples after the round and mended in the same commit.

**Not mended, said:**

- **Two actions that both fit.** BlogEngine's `PUT api/Comments` (and the same on ten more of its controllers) is answered by Web API 2 with a 500, "Multiple actions were found", since `Put`, `ProcessChecked` and `DeleteAll` all answer PUT from the body. The request reaches the file the line is drawn to; the symbol sits on the first action's line. A defect of the code read, shown truly at the file.
- **Whether a project maps its attribute routes at all.** Web API 2 serves `[Route]` only after `config.MapHttpAttributeRoutes()`. The estate fixture's portal and gateway carry attribute routes and never call it, so the estate, as code, serves none of its routes; reading the call would take the estate's hand-verified script-to-controller edge away. A fork for root: mend the estate (a `WebApiConfig.cs` each), then read the call.

**Second round** (on `213c71877`): every first-round case mended held, and eight new false lines were drawn, by other means. By the brief's rule (broken twice by different means: stop mending), they are recorded here and **not mended**:

- **The convention rule needs a guarantee the text cannot give: that the reader sees the whole route table.** A route added by `config.Routes.Add(…, CreateRoute("api/legacy/{*path}", …, new ProxyHandler()))` takes `api/Legacy` first (Web API 2 answers 202 from the handler); so does a registration in a referenced project, called through a helper (`Shared.CommonRoutes.Register(config)` mapping `api/{controller}/{action}` makes `GET api/Values/5` a 404); and an attribute route of another HTTP method takes the URL whatever the method (`[HttpPost][Route("api/reports/{name}")]` answers `GET api/Reports/weekly` with 405). Each can be patched; the next unseen registration (`RouteTable.Routes.Add(new Route(…))`, OData, SignalR, a helper of the project's own) breaks it again.
- **The framework choice of the attribute rule guesses.** An ASP.NET Core project whose own base class is named `ApiController` is read as Web API 2, so `[Route("api/[controller]")]` is dropped from `[HttpGet("{id}")]` and a whole-path `GET {id}` is drawn (a regression of `213c71877`); a file whose namespace comes from a `global using` reads as Core, so Rock's Web API 2 `Get…` actions in `Rock.Rest/Controllers` (`CategoriesController.Partial.cs` lines 44 and 140, `FinancialBatchesController.Partial.cs` 88, `MergeFieldsController.cs` 43 and 57, `PagesController.Partial.cs` 43, `WorkflowActionTypesController.Partial.cs` 39) lost their GET and now take any method (a regression); `[System.Web.Mvc.HttpGet]` written whole on a Web API controller is still read as GET (Web API answers POST).
- **A `RoutePrefix` held in a constant** is dropped rather than leaving the route unknown, giving `GET {id}` and `GET recent` (before today too; no real instance found).
- **A browser script's absolute URL to another host** (`fetch("https://partner.example.com/api/Legacy/5")`) is joined to a local controller, because `chooseServers` falls back to home when nothing away serves it (before today too).
- **Cost measured:** any `MapRoute` or `IgnoreRoute` in the project now removes every convention route, which is the stock Web API 2 + MVC template: 63 convention symbols of aspnet/samples' Web API samples, and eShopModernizing's `BrandsController` and `FilesController`.

**The ruling, and the cut-back rule.** The root chose to draw no convention routes, and to cut the attribute rule back to what the text settles: Web API 2's and MVC 5's joining only where a `RoutePrefix` or `RouteArea` stands, or the base is written `ApiController` while no type of the scan is named so; the method by Web API 2's naming rule only for that last class, else by the name as a word (`GetAll`, as the reader took it before the day), else any; a prefix that is not a plain string leaves its routes unknown. Each of the second round's false lines under it:

| | Still drawn? | Why |
| --- | --- | --- |
| R1, a `RoutePrefix` in a constant dropped | No | the prefix is now unknown, and every route under it with it (test "draws nothing under a prefix or area that is not a plain string") |
| R2, a Core project's own base named `ApiController` read as Web API 2 | No | a type of the scan named `ApiController` means the base is not surely Web API 2's, and no `RoutePrefix` stands, so Core's joining applies (test "joins the class's route before an action's own, as ASP.NET Core does…") |
| R3, R4, R5, shadowing by a registration unseen, in another project, or of another method | No | no convention route is drawn |
| R6, `[System.Web.Mvc.HttpGet]` written whole on a Web API 2 action | **Yes** | attributes are read by their last name; left, since telling which `HttpGet` a name is would follow names through `using` and aliases |
| R7, a Web API 2 action through a project's own base | Partly | `Get…` actions keep their GET by the name as a word (Rock's eight are mended); an action whose name says no method (`Run`) is open to any method while Web API 2 answers POST. Left: the base is not surely Web API 2's, and guessing it is the fault R2 showed |
| R8, a script's absolute URL to another host joined to a local controller | No | mended in one sentence: *a URL with a host of its own is never joined to the script's own site* |

**Third round** (on the cut-back rule; a fresh reviewer with a generator of cases, 619 made cases against Web API 2's own route table): no new false line in real code. In made code, plain faults, each mended behind the reviewer's case as a test: a member that is no action (internal, protected, static, `[NonAction]`) kept its own `[Route]`; a class no framework takes for a controller (abstract, generic, internal, nested in a non-public type) served routes, a generic CRUD base giving a whole-path `GET {id}`; ASP.NET Core's `[controller]` and `[action]` were replaced under Web API 2's joining, which keeps them literally (and not replaced in a Core action's own template); Core's `[AcceptVerbs(…, Route = "…")]` and a template beginning `/` were misread; a C# client's absolute URL fell back to its own project; jQuery's `method` was read after `type`. By new means, handed back and not mended: a partial controller whose `RoutePrefix` or base is written on another part (gives `GET {id}`; held as a known failing test); a cache's `GetStringAsync` read as an HTTP call (held as a known failing test); a Web API 2 class with a class `[Route]` through a project's own base, or beside a type named `ApiController` elsewhere in the scan, joined Core's way; an MVC 5 class `[Route]` with an action's own `[Route]` joined Core's way; an action open to any method that Web API 2 answers by one (R7); ASP.NET Core's precedence of a literal segment over a parameter, so a call can join two files where Core answers from one. No real instance of any of these was found in DNN, mojoPortal or aspnet/samples. **Rock has the partial one**, found by the builder's scan of `Rock.Rest` (shallow, `develop` of 2026-12-04; 387 files serving 3,289 routes): 15 route symbols in four partial parts that write their own `[Route]`s while another part writes the `RoutePrefix`, so each is drawn without its prefix: `v2/Models/PeopleController.cs` ("POST " at line 62, an empty path, and `GET findperson`), `v2/Models/EventItemsController.cs` ("POST "), `v2/UtilitiesController.ContextEntities.cs` (3) and `v2/UtilitiesController.PersonPreferences.cs` (9). The rule that would need no guarantee, in a sentence: *a part of a partial class draws no route unless it writes the class's route attributes itself, or no part does* (the parts are in the type table). Handed back, not mended. Rock's eight Web API 2 `Get…` routes of the second round's R7 carry GET again. The standing run on BlogEngine and eShopModernizing after the cut-back: no true line lost, nothing out of date (BlogEngine 7 true, 13 false, 2 expected; eShop 20 true, 0 false, 4 expected).

## The third milestone: the framework from the text, partial parts, and only an `HttpClient`'s calls

Asked for in [the brief of the evening](../../2026-12-04.1.record.md#turn-1) (the root's third milestone for `routes`): the three things the third review handed back, each by a rule that needs no guarantee.

**Measured first** ([census3.mjs](census3.mjs), an independent count: regular expressions, comments blanked). Of the C# files that carry route attributes (`[Route]`, `[RoutePrefix]`, `[RouteArea]`, or a verb attribute with a template):

| Corpus | Files | One framework by `using`s | None by `using`s | of them settled by the attribute's written namespace | More than one |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rock `Rock.Rest` and the rest of Rock | 389 | 69 (Web API 2) | 6 | 5 | 314, every one in `#if NETFRAMEWORK` / `#else` sections that alias Web API 2's attributes or open ASP.NET Core's |
| eShopModernizing | 6 | 6 (4 MVC 5, 2 Core) | 0 | | 0 |
| mojoPortal | 4 | 4 (Web API 2) | 0 | | 0 |
| aspnet/samples `samples` | 31 | 31 (14 Web API 2, 5 MVC 5, 12 Core) | 0 | | 0 |
| BlogEngine, DNN | 0 | | | | |

So outside Rock's dual-targeted files the text settles the framework for 115 of 116 files; Rock's 314 are settled by neither branch alone, and there the rule draws only what both give.

**The rule**, in the C# reader's words: *whose rules join an action's routes is the framework whose namespace its route attributes are read from (written on them, through an alias, or opened by a `using` in scope, a project's `global using`s among them), and where that is not one, a route is drawn only where every framework the text leaves open would give the same path, its method open.* The guess from a base named `ApiController` is gone. An attribute the scan's own types answer to, or written in another namespace, routes nothing (from the fourth review). Of the second and third rounds' cases: R2 falls (the Core project opens `Microsoft.AspNetCore.Mvc`); R6 falls (`[System.Web.Mvc.HttpGet]` on a Web API 2 action is no Web API 2 verb: POST, as Web API 2 answers); R7 falls where the attribute's namespace is written or opened (Rock's `[System.Web.Http.Route]` gives `GET …/GetChildren` and `POST …/Run`) and stays open where the text settles nothing; E falls where the file's `using`s settle it (a Web API 2 class `[Route]` through an own base, beside another `ApiController` of the scan, and MVC 5's class route replaced by an action's: all oracle case `usings`); F, an action open to any method, stands only where nothing settles the framework, which is now the rule's own clause.

**A partial class**: *a part draws no route while another part writes route attributes of the class* (stricter than the brief's sentence after the fourth review found a part writing a class `[Route]` while another wrote the prefix). Rock: 15 untrue symbols gone (383 files, 3,274 routes, none of an empty path); the hand-written `v2` parts draw nothing, a miss.

**An `HttpClient`'s calls**: *a call named like an `HttpClient` method is read only on `new HttpClient(…)` or on a name every declaration of which in the file writes `HttpClient`.* Census of 178 calls so named in the six corpora: 135 on a name declared `HttpClient` in the file; 12 on a name declared otherwise (mojoPortal's six on IdentityModel's `DiscoveryCache`, DNN's six on a `File` and a `Directory` wrapper); 31 on a name or expression the file does not declare (Rock's `CommunityKnowledgeBaseClient` and Elasticsearch's `Indices`, aspnet/samples' `HttpClient` property and a test's `var client = factory.CreateClient()`), now misses.

**Fourth review** (a fresh reviewer; 1,056 generated Web API 2 controllers, 960 routes drawn, none false against the oracle; an ASP.NET Core 10 oracle of its own). Plain faults, mended behind its cases: an attribute of the project's own taken for a framework's (four forms, and a shim `RoutePrefix` under Core); an alias's `::`; a partial part writing a class `[Route]` beside another part's prefix; a nested partial controller in a hidden type; Core's `[area]` token left in a path; a name declared as an `HttpClient` and as something else by a `foreach`, lambda, pattern, `out`, query, deconstruction or `catch` (the grammar's declaration and tuple patterns were not counted). New means, handed back and not mended: a class named `…Controller` with no base list (no Web API 2 or MVC 5 controller); ASP.NET Core takes no nested class, no class not named `…Controller` without `[Controller]`, no `[NonController]` class, no generic action; under Core each verb attribute with a template keeps its method to its own template (`[HttpGet("a")] [HttpPost("b")]` gives four routes where Core serves two); Core 3.0 and later drop `Async` from `[action]`; a field the call's class inherits from another file, or another class of the file, gives a name the rule cannot place; a project's own type named `HttpClient`. No real instance of any in Rock, aspnet/samples or eShopModernizing; 64 `HttpClient` calls read across nine corpora are all on real clients.

**The standing run, whole and strict** (`npm run proof:real-repositories -- --strict`, all seventeen corpora, on the commit after the fourth review's mends): exit 0; on every corpus held to hand-read lines or a procedure oracle, no true line lost and nothing broken; `websitepanel-svn` ran out of its 2 GiB heap after 1,569 s, as it did in the morning's record. The "false lines no longer drawn" it reports (BlogEngine 17, and smaller counts elsewhere) are the SQL builders' work of the day, already on `main`, not this milestone's.

## Misses, by size, and whether a plain rule closes them

| Miss | Where, how many | A plain rule? |
| --- | --- | --- |
| A URL written after a base the script computes | Rock 54, BlogEngine 6, DNN 2, MVCForum 1 | **A fork.** "A hole at the start of a script's URL is its own site's root" would join them, and is false exactly in the owner's architecture: the estate's portal script holds the gateway's base (`gatewayBaseUrl`), and its own site serves `api/payments` too, so the call would land on the portal. Not built. |
| A call through a function of the project's own | BlogEngine 106 | No: following a name through code, which the readers' rule forbids. Counted. |
| A script inline in markup (`.aspx`, `.ascx`, `.cshtml`) | aspnet/samples 1 of 1 direct call | Yes, by reading a markup file's `<script>` blocks with the script reader; the JavaScript reader's and the markup reader's (not this builder's files). |
| A registration that names its controller or action in its defaults | mojoPortal 4, aspnet/samples 6 | Yes: the default controller (or action) serves the path without its segment. Not built. |
| The MVC route of an MVC + Web API project shadowing every convention path | eShopModernizing's legacy project | Only by the order of two calls in `Global.asax`, which is following names. |
| A required value given in the query string | mojoPortal `FileServiceController` | Yes, by reading the call's query keys. Not built. |
| A controller in a library that another project hosts and registers | mojoPortal's plugins | Yes, with the reach of the hosting project. Not built. |

## Instruments

- [oracle/](oracle/): `Program.cs`, `Oracle.csproj`, `run.mjs`, `judge.mjs`, `cases/`, `results/`.
- [routes-in-scan.mts](routes-in-scan.mts): every route symbol and every route line of a stored form, from the facts the tool wrote.
- [census.mjs](census.mjs): the census's independent count, `node census.mjs <name>=<folder> ...`, printing JSON; the tables above were read from its output and checked by hand on BlogEngine, eShopModernizing, mojoPortal and Rock. The clones were removed.
