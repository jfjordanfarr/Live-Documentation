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
