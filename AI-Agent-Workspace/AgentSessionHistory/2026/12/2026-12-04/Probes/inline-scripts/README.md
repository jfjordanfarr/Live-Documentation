# A page's own `<script>` blocks, read by hand before the script reader reads them

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `scripts`, second milestone) for the root (Claude Fable 5.2), on a worktree reset to `1074dad90`. It answers the brief's second item: pages with inline scripts that call something, read by hand and committed before the reader is touched. It follows [the classic scripts probe](../classic-scripts/README.md), whose review named a page's inline script as the largest cause the `.js` files alone cannot show, and [the Web API routes probe](../web-api-routes/README.md), which found the one literal call of nine repositories inline in a `.cshtml`.

## How the places were found

[census.mts](census.mts), sharing nothing with the product: every `.html`, `.htm`, `.cshtml`, `.aspx`, `.ascx` and `.master` file, its HTML, Web Forms and Razor comments blanked; each `<script>` element with no `src`, no `runat="server"` and a script type (none, a JavaScript MIME type, or `module`); in it each `fetch(`, `$.ajax(`, `$.get(`, `$.post(`, `$.getJSON(`, the same on `jQuery`, `axios`, and `.open("METHOD"`. Rock RMS is `SparkDevNetwork/Rock` at `802445360a66` (`develop`, shallow), `RockWeb/Blocks`, `RockWeb/Scripts/Rock` and `Rock.Rest` only; the others are the standing run's pinned commits.

| Corpus | Markup files | With a script block | Blocks | With a call | Calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| BlogEngine.NET | 135 | 39 | 46 | 2 | 2 |
| DNN Platform | 394 | 171 | 182 | 7 | 8 |
| WebsitePanel trunk | 582 | 23 | 23 | 0 | 0 |
| mojoPortal | 427 | 54 | 78 | 1 | 1 |
| Appleseed | 356 | 162 | 228 | 17 | 61 |
| Rock RMS (blocks and REST) | 157 | 66 | 80 | 6 | 10 |

## Every call, read by hand

Grouped by what the URL is, as written in the page. "Served by" is the code that answers the call, found by reading the controllers, services and routes.

**A literal URL, fixed by the page's text (11 calls).**

| Page | Line | Call | Served by |
| --- | --- | --- | --- |
| Appleseed `Projects/PortableAreas/PageManagerTree/Views/PageManagerTree/Module.ascx`, and its copy under `WebSites/Appleseed/Portals/_Appleseed/MVCTemplates/Views/` | 252, 516 | POST `/PageManagerTree/PageManagerTree/Create` | `PageManagerTreeController.cs` `create`, line 386, by the portable area's MVC route |
| Appleseed `…/MemberRegistrationRequests/Views/MemberRegistrationRequests/Index.cshtml`, and its copy | 58 | POST `/MemberRegistrationRequests/ApproveUser` | `MemberRegistrationRequestsController.cs` line 60, by an MVC route |
| Appleseed `…/EvolutilityAdvanced.ModuleRenderer/EvolutilityAdvancedModuleRendererPage.aspx` | 45 | POST `…/EvolutilityAdvancedModuleRendererService.asmx/SelectAllData` | `EvolutilityAdvancedModuleRendererService.asmx.cs` line 44, an ASMX method |
| Appleseed `…/CoreModules/HTMLDocument/HtmlEdit.aspx` | 250 | POST `htmledit.aspx/SaveData` | its own code-behind `HtmlEdit.aspx.cs` line 428, a page method (already joined by the `CodeBehind` directive) |
| Appleseed `…/CoreModules/Pages/PageLayout.aspx` | 853, 888 | POST `/Appleseed.Core/PageLayout/DeleteModuleFromTree`, `…/MoveModule` | `Appleseed.Core/Controllers/PageLayoutController.cs` lines 434, 482, by the area's MVC route |
| Appleseed `aspnet_client/jQuery/jsTree/_demo/index.html` | 151, 172, 189, 205 | POST `./server.php` | nothing: a library's demo for a PHP server; no such file |

**A URL with a server expression in it (33 calls):** Appleseed's FileManager `Module.cshtml` (18, each `'@Url.Action("…")'`), PageManagerTree `Module.ascx` (6 `'<%= Url.Action(…) %>'` in each copy), Password's `Index.aspx` and `PasswordRecoveryIndex.cshtml`, UserManager's `Module.cshtml` (3 in each copy); DNN's `InstallWizard.aspx` 713 and `UpgradeWizard.aspx` 340 (`"<%= StatusFilename %>?"`), `admin/Skins/Toast.ascx` 10; mojoPortal's `_BetterImageGallery.cshtml` 181 (`'@(siteRoot + siteFolderName)api/BetterImageGallery?moduleId=@Model.ModuleID…'`, answered by `BetterImageGalleryController.cs`); Appleseed's `PageLayout.aspx` 579 (`url: <%= urlToLoadModules %>`). Every one calls something real; none is fixed by the text the browser receives before the server writes it, so by the brief none is joined.

**A URL written after a base the script computes (22 calls):** DNN's Groups `GroupView.ascx` 62 and `List.ascx` 75 (`sf.getServiceRoot('SocialGroups') + "ModerationService/" + method`), `EditUser.ascx` 82 (answered by `ProfileServiceController.cs` 96), ContactList's `Index.cshtml` 40 and 57 (`siteRoot + "DesktopModules/MVC/ContactList/Contact/GetJsonResult"`, answered by `ContactController.cs` 119 and 134); Rock's `RestActionDetail.ascx` (4), `Welcome.ascx`, `GroupMemberList.ascx`, `HtmlEditorFileBrowser.ascx`; Appleseed's `PageLayout.aspx` (4), `Pages.ascx`, `PageManagerTree` 226 (2 copies), `SelfUpdater` and its copy (`window.location.href`); BlogEngine's two SyntaxHighlighter test pages (`'brushes/' + name…`, files, not routes).

**A template the server fills (2 calls):** Rock's `Rock.Rest/Swagger/CustomAssets/index.html` 171 and 174, `'%(RootUrl)' + '/api/RestControllers/EnsureRestControllers'` and `…/RestControllerNames?…`, answered by `Rock.Rest/Controllers/RestControllersController.partial.cs` lines 44 and 71. The string `%(RootUrl)` is literal to the browser's script and is replaced by Swashbuckle before it is served: the text does not say so.

## Held in the standing run

Before the reader was touched, the lines a colleague expects were added as `expected` to `scripts/real-repositories/expectations/`: seven in a new `appleseed.lines.json` (the literal calls above, and FileManager's server-built ones), two in a new `dnn-platform.lines.json` (ContactList's and EditUser's computed bases), one in `mojoportal.lines.json` (the gallery's server-written base). Each says why it may stay undrawn.

## What the reader then gave, and why it is not on the branch to merge

**Built** (`354ac1d71`, kept on the branch `scripts-inline-blocks-comparison`): each `<script>` block a browser runs, in `.html`, `.htm`, Web Forms and Razor markup, parsed at the page's lines as the page's own script, its calls joined by the `.js` rule of `heuristics/routes.ts`; what the server writes into a block held as a hole (`<%= %>`, `<%: %>`, `<%# %>`, `<%$ %>`, Razor's `@Model.X`, `@Url.Action(…)`, `@(…)`), code blocks as nothing; blocks with `src`, `runat="server"`, or a type that is not script not read; one reading of `<script>` elements shared by the HTML and ASP.NET readers (`markupText.ts`).

**Lines gained on the six repositories, by the product's own functions ([gained.mts](gained.mts)): none.** Seventeen routes kept by name, each the route as the page writes it, none joined to a file:

| Corpus | Routes kept by name | What they are |
| --- | ---: | --- |
| Appleseed | 8 | the literal calls above: MVC area and conventional routes, an ASMX method, a page method; no reader serves these as routes |
| DNN Platform | 5 | `{}ModerationService/{}`, `{}ProfileService/UpdateVanityUrl`, `{}DesktopModules/MVC/ContactList/Contact/…` (2): after a computed base |
| Rock RMS | 3 | `GET %(RootUrl)/api/RestControllers/…` (2), a server template the text cannot know; `POST {}&getSelectedFileResult=true`, after `window.location` |
| mojoPortal | 1 | `GET {}api/BetterImageGallery`, after a server-written base |
| BlogEngine.NET, WebsitePanel trunk | 0 | |

Every hand reading's `expected` line stays undrawn, as its `why` says.

**The independent review** (a subagent of the builder's tier, given the code and the rule's sentence only) drew 17 false lines in made code and lost 4 true calls:
- **server code holding a `<script>`**: in a `<% %>` code block's C# comment, in a Razor `@{ }` comment, in `@functions` and `@("…")` strings (HTML-encoded by Razor), split across two C# strings, and in an `.ashx` handler's C# comment;
- **server output not held as a hole**: `<% = ApiRoot %>` (ASP.NET reads `<%\s*=` as output) and `<% Response.Write(…); %>` before `/api/orders`, leaving a literal URL;
- **text a browser never runs as script**: `<script for="…" event="…">`, Annex B's HTML-like comments (`<!--` anywhere, `-->` at a line's start) inside a block, `<xmp>`, `<iframe>`, `<noscript>`, a `<?` bogus comment, the double-escaped state of `<!--<script>` in a string, an SVG comment, an unquoted server expression ending a start tag early;
- **Razor's grammar**: `<text>` read as JSX, `@:` inside `@{ }` erased, an apostrophe or a brace in a C# comment unbalancing the hole, `@(…)` after a letter, `@await`.

The guarantee the rule rests on, that no server code and nothing HTML does not run is read as script, was broken by more than two different means in one round. By the guide's stop rule, mending stopped: the reading was taken out of the branch to merge (`6f3435a00`), and the simplest design that does not need the guarantee is handed back, with this measurement:

- **Web Forms pages only (`.aspx`, `.ascx`, `.master`) and `.html`, not Razor.** Every `<% … %>` region written over as a hole before anything else is read, so no server code is scanned for `<script>` and no output is erased; `for`/`event` blocks not read. What it still needs: an HTML tokenizer that follows WHATWG's raw-text elements and comment states, which `markupText.ts` does not (the same tokenizer already decides ids and `src` for every page). Razor needs Razor's own parser.
- **Or nothing**, until the owner's own pages show the shape: on these six repositories no page's own block holds a literal call a reader joins.

## The TypeScript reader's false link by a bare type name

[typelinks.mts](typelinks.mts) holds every type link of this repository's Live Docs (`Returns`, `Parameters`, `Extends`, `Implements`, `Constraints` of `.ts` and `.tsx` docs) to the TypeScript compiler's checker over the same files.

| | Links | Agree with the compiler | Differ |
| --- | ---: | ---: | ---: |
| Before (`1074dad90`) | 1,935 | 1,929 | 6: three to a namesake another file exports while the file declares its own (`scripts/windows-proof/digests.ts` `Level`, `scripts/oracle/powershell-compare.ts` `Reading` twice), three to the file an import names, which re-exports the compiler's declaration |
| After (`6f3435a00`) | 1,933 | 1,930 | 3: the re-exports only |

The rule now: a type the file declares, exported or not, links within the file or nowhere, and wins over an import of the same name (which then brings only a value, the schema idiom the review found); in a module, a name neither imported nor declared links nowhere (it is the language's or an ambient declaration's); a class's own type parameters are not in scope in its `extends` expression. A local type that shadows a built-in name (`tests/integration/programs/typescript/rosetta/src/models.ts`'s own `Record`) is now kept and linked to itself. The review's other cases are losses, not false links, and are left: `import X = require(…)` and `import X = A.B` link nowhere, a type in `declare global` links nowhere (it is no symbol of the file), a local value in `extends` (a mixin) links nowhere, and a `.d.ts` beside a `.js` links to the `.js`.

## The classic scripts' uses, with pages' blocks as declarers

Asked for the comparison branch's rule (a script's use of a name goes to the one other classic script that declares it): would counting what pages' own blocks declare at their own level change its numbers? [inline-declarers.mts](inline-declarers.mts), over the 106 lines of [the classic scripts' answers](../classic-scripts/answers/): **no line and no name of them is also declared by any page's own block** on any of the nine repositories. The four false lines and the arguable one stay as they were (their causes were a script's own undeclared global and alternative builds, not inline scripts); the made case of the first review stands as a risk real code here does not show.
