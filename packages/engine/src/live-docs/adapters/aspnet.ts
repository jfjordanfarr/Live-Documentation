/**
 * Extracts dependencies, element IDs, and hosted service endpoints from Web Forms
 * (`.aspx`, `.ascx`, `.master`, `.ashx`, `.asmx`, `.asax`, `.svc`) and Razor
 * (`.cshtml`, `.razor`) markup.
 *
 * Resolves directives, `<script src>`, and server `ScriptManager` paths against
 * the workspace file index rather than probing disk: `~/` maps to the owning web
 * project (or `wwwroot` for ASP.NET Core apps), while ambiguous multi-project or
 * site-root (`/`) paths stay unlinked with a notice. Server and HTML comments are
 * blanked before reading scripts or IDs, except for directives, which ASP.NET
 * evaluates even inside HTML comments.
 */

import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult } from "../core";
import type { SourceNotice } from "../coreTypes";
import { ADDRESS_KIND, SERVICE_CONTRACT_KIND } from "../openings";
import { asmxServicesOf, svcServicesOf } from "./csharp";
import { folderOf, isProjectFile, joinWorkspacePath, lookUpWorkspaceFile, nearestProjectFolder, workspaceFile } from "./dotnetPaths";
import { extractElementIds, withoutHtmlComments } from "./html";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { projectKind, projectSdk } from "./project";
import { inSpaces } from "./spaces";

const SCRIPT_SRC_PATTERN = /<script[^>]*?src\s*=\s*"([^"]+)"[^>]*?>/gi;
const SERVER_COMMENT = /<%--[\s\S]*?--%>/gu;
const DIRECTIVE = /<%@([\s\S]*?)%>/gu;
const DIRECTIVE_NAME = /^\s*([A-Za-z]+)\b(?!\s*=)/u;
const DIRECTIVE_ATTRIBUTE = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'%>]+))/gu;

/**
 * The directive a file's unnamed `<%@ … %>` stands for, by its extension, and
 * so the files this adapter reads: Web Forms pages, user controls and master
 * pages, HTTP handlers, ASMX web services, the application file and WCF
 * service files. Razor files have no directives of this kind.
 */
const DEFAULT_DIRECTIVE: Record<string, string> = {
  ".aspx":   "page",
  ".ascx":   "control",
  ".master": "master",
  ".ashx":   "webhandler",
  ".asmx":   "webservice",
  ".asax":   "application",
  ".svc":    "servicehost"
};

/**
 * The attributes of each directive that name a file, from Microsoft's
 * documentation of the ASP.NET and WCF directives. `Inherits`, `Class`,
 * `Service` and `TypeName` name a type rather than a file and are not read
 * here.
 */
const FILE_ATTRIBUTES: ReadonlyMap<string, readonly string[]> = new Map(Object.entries({
  page:             ["codebehind", "codefile", "src", "masterpagefile"],
  control:          ["codebehind", "codefile", "src"],
  master:           ["codebehind", "codefile", "src", "masterpagefile"],
  application:      ["codebehind", "codefile", "src"],
  webhandler:       ["codebehind"],
  webservice:       ["codebehind"],
  servicehost:      ["codebehind"],
  register:         ["src"],
  reference:        ["page", "control", "virtualpath"],
  mastertype:       ["virtualpath"],
  previouspagetype: ["virtualpath"],
  assembly:         ["src"]
// A Map, not the object literal itself: a directive written `<%@ constructor %>` must not be found through a prototype.
}));

/**
 * Language adapter for ASP.NET markup: Web Forms pages (`.aspx`), user controls
 * (`.ascx`), master pages (`.master`), handlers (`.ashx`), web services
 * (`.asmx`), the application file (`.asax`), WCF service files (`.svc`) and
 * Razor (`.cshtml`, `.razor`). Its dependencies are the files its directives
 * name (code-behind, master page, registered user controls, referenced pages),
 * a Razor file's code-behind, its `<script src>` references, and the scripts and
 * services a Web Forms page's ScriptManager names by `Path`; its public
 * symbols are element ids, server controls and plain HTML alike.
 */
export const aspNetMarkupAdapter: LanguageAdapter = {
  id: "aspnet-markup",
  extensions: [".aspx", ".ascx", ".master", ".ashx", ".asmx", ".asax", ".svc", ".cshtml", ".razor"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const content = await readSourceText(absolutePath, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const extension = path.extname(absolutePath).toLowerCase();
    // Each `notices` says why each path left unlinked has no link, for the run to count at its end.
    const razor = RAZOR_EXTENSIONS.has(extension);
    // What a browser is sent and builds a page of: no script runs and no element is made inside a comment.
    const markup = withoutMarkupComments(content, razor);
    const scripts = await resolveScriptDependencies(markup, razor, thisFile, workspaceRoot, fileIndex);
    const directives = await resolveDirectiveDependencies(content, thisFile, extension, workspaceRoot, fileIndex);
    const managed = SCRIPT_MANAGER_PAGES.has(extension) ? await resolveScriptManagerReferences(content, thisFile, workspaceRoot, fileIndex) : { dependencies: [], notices: [] };
    const dependencies: DependencyEntry[] = [
      ...scripts.dependencies,
      ...directives.dependencies,
      ...managed.dependencies
    ];
    const notices = [...scripts.notices, ...directives.notices, ...managed.notices];

    if (razor) {
      const codeBehind = workspaceFile(`${thisFile}.cs`, fileIndex);
      if (codeBehind) dependencies.push(fileDependency(codeBehind));
    }
    // An ASMX service's file names its class: a line to the C# file whose class gives the service its door, or the
    // class kept by name, and said, where the scan finds none to give it (the C# reader's `asmxServicesOf`).
    if (extension === ".asmx") {
      for (const service of (await asmxServicesOf(workspaceRoot, fileIndex)).get(thisFile) ?? []) {
        if (service.file) {
          dependencies.push(fileDependency(service.file));
        } else {
          dependencies.push({ specifier: service.className, symbols: [], kind: "import" });
          notices.push({ reason: service.unlinked!, subject: service.className });
        }
      }
    }
    // A WCF service file names its class in `Service` (and optionally a custom `Factory`), with or without a
    // code-behind: a line to the C# file of the class it hosts, whose class gives the service its doors, plus an
    // opening on the `.svc` file itself when hosted cleanly (so the `.svc` file is an entry point in IIS hosting, and
    // carries any factory-only host as a door), or the class kept by name, and said, where the scan finds none to give it.
    const svcSymbols: PublicSymbolEntry[] = [];
    if (extension === ".svc") {
      const seenSvc = new Set<string>();
      const services = (await svcServicesOf(workspaceRoot, fileIndex)).get(thisFile) ?? [];
      const hasHostedService = services.some((s) => (s.contracts?.length ?? 0) > 0);
      for (const service of services) {
        if (service.file) {
          if (service.file !== thisFile) dependencies.push(fileDependency(service.file));
        } else {
          dependencies.push({ specifier: service.className, symbols: [], kind: "import" });
        }
        if (service.unlinked) notices.push({ reason: service.unlinked, subject: service.className });
        if (!seenSvc.has(service.className)) {
          seenSvc.add(service.className);
          const openings = (service.contracts ?? []).map((name) => ({ name, kind: SERVICE_CONTRACT_KIND }));
          if (openings.length > 0) {
            svcSymbols.push({ name: service.className, kind: "service", location: { line: service.line ?? 1, character: 1 }, openings });
          } else if (!hasHostedService && service.file && !service.unlinked && !seenSvc.has(`address:${path.basename(thisFile)}`)) {
            // Custom Factory-only `.svc` (no `Service="..."` attribute) still hosts an IIS endpoint at this `.svc` path.
            seenSvc.add(`address:${path.basename(thisFile)}`);
            svcSymbols.push({ name: path.basename(thisFile), kind: ADDRESS_KIND, location: { line: 1, character: 1 } });
          }
        }
      }
    }

    const result: SourceAnalysisResult = {
      symbols: [
        ...svcSymbols,
        ...(extension === ".svc" ? [] : extractElementIds(markup).map((id) => ({ name: id, kind: "variable", exportType: "named" })))
      ],
      dependencies: dedupeDependencies(dependencies)
    };
    if (notices.length > 0) result.notices = notices;
    return result;
  }
};

/**
 * The markup with every comment written over in spaces, its line breaks kept, so that positions keep: first the
 * comment the server removes before it parses anything else, Web Forms' `<%-- … --%>` or Razor's `@* … *@`, wherever
 * it stands; then each HTML comment of what is left, as HTML reads one ({@link withoutHtmlComments}), which no browser
 * runs a script inside, a conditional comment's content among them since Internet Explorer 10, and in which it makes
 * no element. A directive is not read from this text: the page parser reads one inside an HTML comment, which is only
 * literal text to it ({@link readDirectives}).
 */
export function withoutMarkupComments(text: string, razor: boolean): string {
  const server = razor ? { open: "@*", close: "*@" } : { open: "<%--", close: "--%>" };
  let result = "";
  let at = 0;
  for (;;) {
    const start = text.indexOf(server.open, at);
    if (start === -1) return withoutHtmlComments(result + text.slice(at));
    const close = text.indexOf(server.close, start + server.open.length);
    const until = close === -1 ? text.length : close + server.close.length;
    result += text.slice(at, start) + inSpaces(text.slice(start, until));
    at = until;
  }
}

/** The extensions of the markup this adapter reads that are Razor's, whose server comment is `@* … *@`. */
const RAZOR_EXTENSIONS: ReadonlySet<string> = new Set([".cshtml", ".razor"]);

/**
 * A markup file's text with its comments written over, by its kind: Web Forms' and Razor's markup by
 * {@link withoutMarkupComments}, any other (`.html`) by HTML's rule alone. For a reader that looks into markup it does
 * not read itself, as the DOM heuristic looks for an element's id.
 */
export function markupWithoutComments(fileName: string, text: string): string {
  const extension = path.extname(fileName).toLowerCase();
  if (RAZOR_EXTENSIONS.has(extension)) return withoutMarkupComments(text, true);
  return aspNetMarkupAdapter.extensions.includes(extension) ? withoutMarkupComments(text, false) : withoutHtmlComments(text);
}

function fileDependency(file: string): DependencyEntry {
  return { specifier: file, resolvedPath: file, symbols: [], kind: "import" };
}

/** Razor code in an attribute's value: `@` followed by a name, a parenthesis or a brace. */
const RAZOR_CODE = /@[\p{L}_({]/u;

/** An address with a scheme or a host of its own (`https://…`, `//cdn…`): served from elsewhere, never a file here. */
const REMOTE_ADDRESS = /^(?:[a-z][a-z\d+.-]*:)?\/\//iu;

/**
 * The files a markup file's `<script src>` names, by the directives' rule
 * (`resolveDirectivePath`): relative to the markup's folder, `~/` from the web
 * application that holds the file, and no link from the site's root, each path
 * without a link said with its reason. A query or fragment names no file, so
 * `dnn.js?ver=<%= … %>` is `dnn.js`. A remote address is not read, nor a path
 * the page computes as it runs (a server expression or Razor's), which the
 * markup does not write; no constant one, `<%= ResolveUrl("~/…") %>`, was found
 * in DNN's or mojoPortal's markup on 2026-11-21.
 */
async function resolveScriptDependencies(
  content: string,
  razor: boolean,
  thisFile: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<{ dependencies: DependencyEntry[]; notices: SourceNotice[] }> {
  const dependencies: DependencyEntry[] = [];
  const notices: SourceNotice[] = [];
  for (const match of content.matchAll(SCRIPT_SRC_PATTERN)) {
    const written = match[1]?.trim();
    if (!written || REMOTE_ADDRESS.test(written)) continue;
    const bare = written.replace(/\\/gu, "/").replace(/[?#].*$/su, "");
    // Razor's code starts at `@` followed by a name or a parenthesis, anywhere in the value: `summernote-@(language).js`.
    if (!bare || bare.includes("<%") || (razor ? RAZOR_CODE.test(bare) : bare.startsWith("@"))) continue;

    // A script named without an extension is its `.js` file when there is one.
    const asScript = path.extname(bare) ? undefined : await resolveDirectivePath(`${bare}.js`, thisFile, workspaceRoot, fileIndex);
    const resolved = asScript && "file" in asScript ? asScript : await resolveDirectivePath(bare, thisFile, workspaceRoot, fileIndex);
    if ("file" in resolved) {
      dependencies.push(fileDependency(resolved.file));
    } else {
      dependencies.push({ specifier: written, symbols: [], kind: "import" });
      // The generator names the file before each subject, so the subject is the path as written.
      notices.push({ reason: resolved.reason, subject: written, path: written });
    }
  }
  return { dependencies, notices };
}

/** One `<%@ … %>` directive: its name, lowercased, and its attributes by lowercased name. */
export interface Directive {
  name: string;
  attributes: Map<string, string>;
}

/** The directives of a markup file, by Microsoft's documented syntax; a directive with no name is the file type's own. Server-side comments are skipped. */
export function readDirectives(content: string, defaultName: string): Directive[] {
  const directives: Directive[] = [];
  for (const match of content.replace(SERVER_COMMENT, "").matchAll(DIRECTIVE)) {
    const body = match[1];
    const named = DIRECTIVE_NAME.exec(body);
    const attributes = new Map<string, string>();
    for (const attribute of (named ? body.slice(named[0].length) : body).matchAll(DIRECTIVE_ATTRIBUTE)) {
      attributes.set(attribute[1].toLowerCase(), attribute[2] ?? attribute[3] ?? attribute[4] ?? "");
    }
    directives.push({ name: named ? named[1].toLowerCase() : defaultName, attributes });
  }
  return directives;
}

async function resolveDirectiveDependencies(
  content: string,
  thisFile: string,
  extension: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<{ dependencies: DependencyEntry[]; notices: SourceNotice[] }> {
  const dependencies: DependencyEntry[] = [];
  const notices: SourceNotice[] = [];
  const defaultName = DEFAULT_DIRECTIVE[extension];
  if (!defaultName) return { dependencies, notices };
  for (const directive of readDirectives(content, defaultName)) {
    for (const attribute of FILE_ATTRIBUTES.get(directive.name) ?? []) {
      const written = directive.attributes.get(attribute)?.trim();
      if (!written) continue;
      const resolved = await resolveDirectivePath(written, thisFile, workspaceRoot, fileIndex);
      if ("file" in resolved) {
        dependencies.push(fileDependency(resolved.file));
      } else {
        dependencies.push({ specifier: written, symbols: [], kind: "import" });
        // The generator names the file before each subject, so the subject is the path as written.
        notices.push({ reason: resolved.reason, subject: written, path: written });
      }
    }
  }
  return { dependencies, notices };
}

/** The markup files a ScriptManager stands in: pages, user controls and master pages. A handler's or service's file holds code after its directive. */
const SCRIPT_MANAGER_PAGES: ReadonlySet<string> = new Set([".aspx", ".ascx", ".master"]);

/** A server ScriptManager or proxy's start tag, and the tags of its references, read without regard to case as the page parser reads them. */
const SCRIPT_MANAGER_START = /<asp:(ScriptManager|ScriptManagerProxy)\b([^>]*)>/giu;
const SCRIPT_MANAGER_REFERENCE = /<asp:(ScriptReference|ServiceReference)\b([^>]*)>/giu;
const COMPOSITE_SCRIPT = /<CompositeScript\b([^>]*)>([\s\S]*?)<\/CompositeScript\s*>/giu;

/** A tag's attributes by name in lower case, each its value as written, read attribute by attribute. */
function tagAttributes(text: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of text.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/]+))/gu)) {
    attributes.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attributes;
}

/**
 * The scripts and services a Web Forms page's server ScriptManager (or `ScriptManagerProxy`) names by `Path`: *a page,
 * user control or master page is joined to the service its server ScriptManager names by `Path`, and to the script it
 * names by `Path` alone, resolved as a directive's path is* (`~/` the web application's root). A `ServiceReference` is
 * the page's word that its script calls that ASMX or WCF service through the proxy ASP.NET AJAX makes of it, which is how
 * WebsitePanel's skins and Appleseed's masters reach their services; a `ScriptReference` a script the page loads. As
 * ASP.NET's own source gives it (System.Web.Extensions, read by the independent review of 2026-12-04):
 * - a script reference with a `Name`, or a `ScriptMode` other than `Auto` or `Release`, may be fetched as its debug
 *   version (`app.debug.js`), so it is not read; nor one inside a `CompositeScript` with a `Path` of its own, which is
 *   fetched alone;
 * - a reference counts only inside a ScriptManager or proxy marked `runat="server"` (the page parser sends any other as
 *   text), and not inside a server comment, a code block (`<% %>`) or a server `<script>`, which hold code; an HTML
 *   comment does not hide a server control, which still writes its scripts at the form's start;
 * - a path the server writes (`<%= … %>`) is not read
 * (the census: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-forms-doors/README.md).
 */
async function resolveScriptManagerReferences(
  content: string,
  thisFile: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<{ dependencies: DependencyEntry[]; notices: SourceNotice[] }> {
  const dependencies: DependencyEntry[] = [];
  const notices: SourceNotice[] = [];
  // Server code written over: comments and server scripts in spaces, code blocks in NULs, so that a value the server writes
  // (`Path="<%= Root %>/app.js"`) is seen to hold one.
  const markup = content
    .replace(/<%--[\s\S]*?--%>/gu, inSpaces)
    .replace(/<%[\s\S]*?%>/gu, (block) => block.replace(/[^\r\n]/gu, "\u0000"))
    .replace(/<script\b[^>]*\brunat\s*=\s*["']?server["']?[^>]*>[\s\S]*?<\/script\s*>/giu, inSpaces);
  const references: string[] = [];
  for (const start of markup.matchAll(SCRIPT_MANAGER_START)) {
    if (tagAttributes(start[2]).get("runat")?.toLowerCase() !== "server" || /\/\s*$/u.test(start[2])) continue;
    const from = start.index + start[0].length;
    const close = markup.slice(from).search(new RegExp(`</asp:${start[1]}\\s*>`, "iu"));
    if (close === -1) continue;
    // What a CompositeScript with a Path of its own lists is not fetched.
    const inside = markup.slice(from, from + close).replace(COMPOSITE_SCRIPT, (whole, attributes: string) => (tagAttributes(attributes).has("path") ? inSpaces(whole) : whole));
    for (const reference of inside.matchAll(SCRIPT_MANAGER_REFERENCE)) {
      const attributes = tagAttributes(reference[2]);
      const written = attributes.get("path")?.trim();
      if (!written || written.includes("\u0000")) continue;
      const mode = attributes.get("scriptmode")?.toLowerCase();
      if (reference[1].toLowerCase() === "scriptreference" && (attributes.has("name") || (mode !== undefined && mode !== "auto" && mode !== "release"))) continue;
      references.push(written);
    }
  }
  for (const written of references) {
    const resolved = await resolveDirectivePath(written, thisFile, workspaceRoot, fileIndex);
    if ("file" in resolved) {
      dependencies.push(fileDependency(resolved.file));
    } else {
      dependencies.push({ specifier: written, symbols: [], kind: "import" });
      notices.push({ reason: resolved.reason, subject: written, path: written });
    }
  }
  return { dependencies, notices };
}

/** Why a directive's path has no link. */
export const DIRECTIVE_REASONS = {
  several:   "paths several projects hold, left unlinked",
  none:      "paths no file in the workspace holds, left unlinked",
  caseTwins: "paths two files match without regard to case, left unlinked",
  siteRoot:  "paths from the site's root, left unlinked"
} as const;

/** A directive's path, resolved to a workspace file or left unlinked for a reason. */
export type DirectivePath = { file: string } | { reason: string };

/**
 * The workspace file a directive's path names. A relative path is read from
 * the markup's own folder. `~/` is the root of the running web application,
 * which in a repository is a project's folder: the markup's own project (the
 * nearest folder above it with a project file), or a web project it is
 * deployed into, as a module or provider project is deployed into the web
 * application that hosts it. The path links to the one of these that holds a
 * file there. Where several hold it, the own project among them, there is no
 * link: a feature project may keep a copy of its host's master page only so
 * that it compiles, and which copy is served depends on how the build deploys
 * the project, which is not read here (mojoPortal's feature pages, measured on
 * November 19, 2026). Where none holds it there is no link either. A path from
 * the site's root (`/…`) names a deployed location no repository folder stands
 * for, and has no link.
 *
 * An ASP.NET Core application serves its web root instead, `wwwroot` by
 * default (Microsoft's "Static files in ASP.NET Core"), and `~/` names it: so
 * the root of a web project whose project file names the SDK
 * `Microsoft.NET.Sdk.Web` and that has a `wwwroot` beside it is that folder.
 * A view of such a project reads `~/` and `/` from its own web root alone,
 * since it is the application; a module or plugin project's view reads `~/`
 * from the web roots of the applications it may be deployed into, as above.
 */
export async function resolveDirectivePath(
  written: string,
  thisFile: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<DirectivePath> {
  const slashed = written.replace(/\\/gu, "/");
  const ownProject = fileIndex ? nearestProjectFolder(thisFile, fileIndex) : undefined;
  const applications = fileIndex ? await webApplications(workspaceRoot, fileIndex) : new Map<string, WebApplication>();
  const own = ownProject === undefined ? undefined : applications.get(ownProject);
  if (own?.core && (slashed.startsWith("/") || slashed.startsWith("~/"))) {
    const lookup = lookUpWorkspaceFile(joinWorkspacePath(own.root, slashed.replace(/^~?\//u, "")), fileIndex);
    return "file" in lookup ? lookup : { reason: "ambiguous" in lookup ? DIRECTIVE_REASONS.caseTwins : DIRECTIVE_REASONS.none };
  }
  if (slashed.startsWith("/")) return { reason: DIRECTIVE_REASONS.siteRoot };
  if (!slashed.startsWith("~/")) {
    const lookup = lookUpWorkspaceFile(joinWorkspacePath(folderOf(thisFile), slashed), fileIndex);
    return "file" in lookup ? lookup : { reason: "ambiguous" in lookup ? DIRECTIVE_REASONS.caseTwins : DIRECTIVE_REASONS.none };
  }
  if (!fileIndex) return { reason: DIRECTIVE_REASONS.none };
  const fromRoot = slashed.slice(2);
  const roots = new Set(Array.from(applications.values(), (application) => application.root));
  if (ownProject !== undefined) roots.add(own?.root ?? ownProject);
  const holders: string[] = [];
  for (const root of roots) {
    const lookup = lookUpWorkspaceFile(joinWorkspacePath(root, fromRoot), fileIndex);
    if ("file" in lookup) holders.push(lookup.file);
  }
  if (holders.length === 1) return { file: holders[0] };
  return { reason: holders.length > 1 ? DIRECTIVE_REASONS.several : DIRECTIVE_REASONS.none };
}

/** A web application project: whether it is an ASP.NET Core one, and the folder it serves `~/` from. */
interface WebApplication {
  core: boolean;
  root: string;
}

const webApplicationsCache = new WeakMap<WorkspaceFileIndex, Promise<Map<string, WebApplication>>>();

/** The workspace's web application projects, by folder. */
function webApplications(workspaceRoot: string, fileIndex: WorkspaceFileIndex): Promise<Map<string, WebApplication>> {
  let pending = webApplicationsCache.get(fileIndex);
  if (!pending) {
    pending = (async () => {
      // The folders that hold a `wwwroot`, read once from the index: what is beside a project file is a fact of the files.
      const webRoots = new Set<string>();
      for (const file of fileIndex) {
        const at = `/${file}`.toLowerCase().lastIndexOf("/wwwroot/");
        if (at !== -1) webRoots.add(file.slice(0, Math.max(at - 1, 0)));
      }
      const applications = new Map<string, WebApplication>();
      for (const file of Array.from(fileIndex).filter(isProjectFile).sort()) {
        try {
          const text = await readSourceText(path.join(workspaceRoot, file), fileIndex);
          if (projectKind(text) !== "web") continue;
          const folder = folderOf(file);
          const core = projectSdk(text).toLowerCase() === "microsoft.net.sdk.web" && webRoots.has(folder);
          applications.set(folder, { core, root: core ? joinWorkspacePath(folder, "wwwroot") ?? folder : folder });
        } catch (error) {
          // A failure of the machine's is thrown on, to the generator's catch, which names it; a project file that
          // cannot be read for a cause of its own says nothing about what it builds.
          throwIfMachineFailure(error);
        }
      }
      return applications;
    })();
    webApplicationsCache.set(fileIndex, pending);
  }
  return pending;
}

function dedupeDependencies(entries: DependencyEntry[]): DependencyEntry[] {
  const seen = new Map<string, DependencyEntry>();
  for (const entry of entries) {
    if (!seen.has(entry.specifier)) {
      seen.set(entry.specifier, entry);
    }
  }
  return Array.from(seen.values());
}
