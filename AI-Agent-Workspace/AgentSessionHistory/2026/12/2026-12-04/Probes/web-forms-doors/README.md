# The Web Forms doors a page's script calls: ASMX methods, page methods, generic handlers

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `routes`, fourth milestone) for the root (Claude Fable 5.2), on a worktree reset to `c42a30d9e`. It answers the root's brief for the evening (asked for in [the day's record](../../2026-12-04.1.record.md#turn-1)): whether the three Web Forms idioms by which a page's script reaches the server (`Service.asmx/Method`, `Page.aspx/Method`, `Handler.ashx`) are doors worth giving, census first. It follows [the inline scripts probe](../inline-scripts/README.md), whose eleven literal calls went to such doors, and [the Web API routes probe](../web-api-routes/README.md).

No source text of another repository is in this folder: paths, names, counts and line numbers only.

## The census

[census.mjs](census.mjs), sharing nothing with the product: regular expressions over the text, C#, script and markup comments blanked. On the server's side, each `.asmx` and the `[WebMethod]`s of the class its directive names, each `public static` `[WebMethod]` of a page's or control's code-behind, each `.ashx`. On the client's side, every string naming an `.asmx`, `.aspx` or `.ashx` in a `.js` file (libraries set aside by name) or in a page's own `<script>` block (no `src`, not `runat="server"`), sorted as the inline scripts probe sorted its calls, by how the URL is written and by what the string is for; and every `HttpClient`, `WebClient` or `WebRequest` call in C# whose argument names one. The standing run's pinned commits; Rock RMS shallow, `develop` of 2026-12-04.

| Corpus | `.asmx` | their `[WebMethod]`s | page methods | `.ashx` | strings naming a door in script | of them a call (Ajax) | of those written whole |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BlogEngine.NET | 1 | 0 | 0 | 0 | 15 | 7 | 0 (all `AppRoot + "setup/upgrade/Updater.asmx/…"`) |
| DNN Platform | 0 | 0 | 13 | 3 | 12 | 0 | |
| mojoPortal | 1 | 3 | 0 | 32 | 4 | 1 | 0 (Razor, `@Url.Content("~")Services/SiteMapJson.ashx`) |
| WebsitePanel trunk | 53 | 1,141 | 0 | 5 | 0 | 0 | |
| Appleseed | 3 | 4 | 1 | 2 | 49 | 5 | 5 |
| Subtext | 0 | 0 | 0 | 1 | 1 | 0 | |
| BugNET | 1 | 15 | 0 | 0 | 1 | 1 | 0 (`<%=ResolveUrl("~/WebServices/BugNetServices.asmx/GetCategories")%>`) |
| Rock RMS | 0 | 0 | 0 | 21 | 11 | 1 | 1 |

C#: no `HttpClient`, `WebClient` or `WebRequest` call on any of the eight names an `.asmx`, `.aspx` or `.ashx`; C# reaches ASMX through generated SOAP proxies, which `proxies` already joins by contract.

The strings that are no call are page navigations (`location.href = "/SearchResults.aspx?q=…"`, `window.open`), links a menu builds (`/logon.aspx`), selectors (`a[href*='EvoDoc.aspx']`), image sources (`GetImage.ashx?…`), and editor configuration.

### Every call, read by hand

| Call | URL as written | Answered by | Joinable from the text? |
| --- | --- | --- | --- |
| Appleseed `…/EvolutilityAdvanced.ModuleRenderer/EvolutilityAdvancedModuleRendererPage.aspx:47` (page block) | `/DesktopModules/CoreModules/EvolutilityAdvanced.ModuleRenderer/EvolutilityAdvancedModuleRendererService.asmx/SelectAllData` | the `.asmx` of that path under `WebSites/Appleseed` | **No**: root-relative. `/` is the web site's root, which is the application's only where it is deployed so, and the text does not say |
| Appleseed `aspnet_client/EvolutilityAdvanced/js/evolutility.js:5567`, `:5681` | the same `.asmx`, root-relative | the same | No, as above |
| Appleseed `aspnet_client/CKEditorV4.6.2/plugins/savebtn/plugin.js:33` | `/DesktopModules/CoreModules/HTMLDocument/AlohaHtmlEditorService.asmx/UpdateHtmlData` | that `.asmx` | No, as above |
| Appleseed `…/HTMLDocument/HtmlEdit.aspx:251` (page block) | `htmledit.aspx/SaveData` | `HtmlEdit.aspx.cs:428`, a page method of the page itself | Yes, page-relative, but the page already reaches its code-behind by its `CodeBehind` directive: no line to gain |
| Rock `RockWeb/Scripts/Rock/Controls/EmailEditor/videoComponentHelper.js:76` | `/GetVideoEmbed.ashx` | `RockWeb/GetVideoEmbed.ashx` | No, root-relative |
| mojoPortal `Web/Views/FileManager/Pages.cshtml:191` | `@Url.Content("~")Services/SiteMapJson.ashx` | `Web/Services/SiteMapJson.ashx` | Only by reading Razor's server code, which no reader does |
| BugNET `…/UserControls/ProjectCategories.ascx:91` | `<%=ResolveUrl("~/WebServices/BugNetServices.asmx/GetCategories")%>` | `Webservices/BugNetServices.asmx` | Only by reading a page's own `<script>` block with its server expression, which no reader on `main` does (the `scripts` builder's reading was taken out after its review) |
| BlogEngine `setup/upgrade/Updater.js:34` … `:170` (7) | `AppRoot + "setup/upgrade/Updater.asmx/Check"` … | `setup/upgrade/Updater.asmx` | No: after a base the script computes |

**Thirteen calls on eight repositories; one written so that the text fixes the door it reaches, and that one already joined.** By the brief's third clause, building the doors (a route symbol on each `[WebMethod]`, page method and handler) is not worth its cost: it would join nothing these repositories hold. Built: nothing of the three idioms.

## What the census found instead: the ASP.NET AJAX script references

The brief set the proxies ASP.NET AJAX generates out of scope "unless you find it settled". It is settled, and it is where the calls are. A page's `<asp:ScriptManager>` names, by path, the service whose proxy it hands the page's script, and the scripts it loads:

```
<asp:ServiceReference Path="~/DesktopModules/WebsitePanel/TaskManager.asmx" />
<asp:ScriptReference Path="~/Scripts/jquery.cookie.js" />
```

`~/` is the application's root, the folder of the page's project file, which the ASP.NET reader already resolves for directives (`resolveDirectivePath`). Read by hand and held as `expected` lines of the standing run before any reader code ([websitepanel-trunk.lines.json](../../../../../../../scripts/real-repositories/expectations/websitepanel-trunk.lines.json), [appleseed.lines.json](../../../../../../../scripts/real-repositories/expectations/appleseed.lines.json), a new [bugnet.lines.json](../../../../../../../scripts/real-repositories/expectations/bugnet.lines.json)):

| Corpus | References | Pages | Target |
| --- | ---: | ---: | --- |
| WebsitePanel trunk | 8 `ServiceReference` | the eight skins of `App_Skins/Default` | `DesktopModules/WebsitePanel/TaskManager.asmx` |
| Appleseed | 8 `ServiceReference` | the eight site masters of `Design/DesktopLayouts` and `Shared` | `DesktopModules/CoreModules/Admin/PortalService.asmx` |
| BugNET | 5 `ScriptReference` | `IssueSearch.aspx`, `ChangeLog.aspx`, `Roadmap.aspx`, `ProjectCategories.ascx` (2) | `Scripts/jquery.cookie.js`, `Scripts/jquery.jstree.js` |
| BlogEngine, DNN, mojoPortal, Subtext | 0 | | |

The rule, in a sentence: *a page is joined to the script or service its ScriptManager names by `Path`, resolved as a directive's path is.*

## Built, and reviewed

The ASP.NET markup reader (`packages/engine/src/live-docs/adapters/aspnet.ts`, `resolveScriptManagerReferences`) reads them; the 21 expected lines were then drawn, and brought level to `true` by the protocol `expectations.ts` describes.

**The independent review** (a subagent of the builder's tier, given the code and the sentence; it read Microsoft's reference source for System.Web.Extensions' `ScriptReference`, `ScriptReferenceBase`, `ServiceReference`, `ScriptManager`, `ScriptManagerProxy`, `CompositeScriptReference` and System.Web's `TemplateParser`) found the first sentence untrue of ASP.NET in five ways, every one in made markup, none in the 21 real references, which it read by hand and found all true:

- a script reference in debug mode is fetched as `….debug.js`: one with `ScriptMode="Debug"`, `Inherit` under a debug ScriptManager or `<compilation debug="true">`, or a `Name` beside its `Path` (Microsoft's own idiom for serving the framework's scripts from the site);
- a `CompositeScript` with a `Path` of its own is fetched from that path alone;
- a tag in no ScriptManager marked `runat="server"` is sent to the browser as text (`TemplateParser.ProcessBeginTag`), and one in a code block is code;
- an `.asmx` or `.ashx` holds code after its directive, never markup;
- `Path` was found inside another attribute's value.

All five mended, each behind the review's case as a test. The review also showed that an HTML comment hides no server control: a ScriptManagerProxy inside `<!-- -->` still writes its scripts at the form's start, so such a reference is now read (a true line the first version missed). The sentence as built: *a page, user control or master page is joined to the service its server ScriptManager names by `Path`, and to the script it names by `Path` alone, resolved as a directive's path is.* Not judgeable from the text, and said: an `OnResolveScriptReference` handler in the code-behind can rewrite a path. The fourth review's "new means" of the third milestone: no real instance among these.

**The standing run, whole and strict**, on the reviewed rule: exit 0; no true line lost and nothing broken on any held corpus; WebsitePanel trunk 34 true lines drawn of 38 (the 8 references among them), Appleseed 8 true of 15 (the other 7 are the `scripts` builder's expected inline calls), BugNET 5 of 5. `websitepanel-svn` ran out of its 2 GiB heap, as it does.

## The 31 `HttpClient` calls the third milestone's rule misses

Read by hand: 16 (aspnet/samples' Todo clients) stand on a property `HttpClient HttpClient { get; set; }` the file declares, which the rule already reads (the census of the third milestone missed the property form); their URLs are constants, so no route is named. 14 stand on something that is no `HttpClient` (DNN's `new GoogleCredentialDataStore(…).GetAsync<T>(…)` three times and its QuickIO `File` and `Directory` wrappers, Rock's own `CommunityKnowledgeBaseClient` eight times and Elasticsearch's `Indices`): their exclusion is right. One stands on `var client = server.CreateClient()` in a test: the name `CreateClient` does not settle the type (Azure's and others' clients are made by methods of that name), so it is left. Nothing more is settled by the text; nothing was built.

## The fourth review's new means

No real instance of any of them among the calls and doors above.
