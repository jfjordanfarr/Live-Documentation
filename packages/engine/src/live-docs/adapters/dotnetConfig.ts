/**
 * .NET configuration files (`Web.config`, `App.config`, `packages.config`).
 *
 * A configuration file's public symbols are the names code reaches into it by:
 * appSettings keys, connection string names, WCF client endpoint names and WCF
 * service names, and the addresses its services listen on. Its dependencies
 * are the workspace types its endpoints and services name through `contract`
 * and `service name`, and, observed from configuration, the file that listens
 * on the address each client endpoint points at. A `packages.config` lists the
 * packages the project stands on.
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, WorkspaceSymbolIndex } from "../core";
import type { SourceNotice } from "../coreTypes";
import { ADDRESS_KIND, PROJECT_KINDS } from "../openings";
import { resolveWorkspaceTypes } from "./csharp";
import { projectReach } from "./dotnetProjects";
import { xmlAncestor, xmlElements, xmlRoot, type XmlElement } from "./dotnetXml";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";

/** An attribute's value by its name in any case, as this reader has always read a configuration file's attributes. */
function attribute(element: XmlElement, name: string): string | undefined {
  const wanted = name.toLowerCase();
  for (const [written, value] of element.attributes) if (written.toLowerCase() === wanted) return value;
  return undefined;
}

/** Joins a service endpoint's address to its host's base address when the address is relative. */
function absoluteAddress(address: string, base: string | undefined): string | undefined {
  if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(address)) {
    return address;
  }
  if (!base) {
    return undefined;
  }
  const trimmed = base.replace(/\/+$/u, "");
  return address ? `${trimmed}/${address.replace(/^\/+/u, "")}` : trimmed;
}

/**
 * The root elements of the files this reader reads: a .NET configuration file's own (`<configuration>`), a
 * `packages.config`'s, and those of the sections it reads when a configuration keeps one in a file of its own
 * (`<appSettings file="...">`, `configSource="..."`: `<appSettings>`, `<connectionStrings>`, `<system.serviceModel>`,
 * `<client>`, `<services>`). Any other `.config` is none of its files: on the corpora of 2026-12-04, mojoPortal's 1,850
 * SQL scripts named `.config`, its help pages in HTML (`<p>`), its feature and provider lists, log4net's own
 * (`<log4net>`), NuGet's `<repositories>`, a JSON file (Dnn's `Serilog.default.config`). Read for a configuration, each
 * held nothing and was called read; each is unsupported now.
 */
const OWN_ROOTS: ReadonlySet<string> = new Set(["configuration", "packages", "appSettings", "connectionStrings", "system.serviceModel", "client", "services"]);

/** Language adapter for `.config` files: configuration names and service addresses as symbols; contracts, services and the files behind client addresses as dependencies. */
export const dotnetConfigAdapter: LanguageAdapter = {
  id:         "dotnet-config",
  extensions: [".config"],
  async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
    // An XML comment is no element (`dotnetXml.ts`, the .NET readers' one walker): its lines are kept, so lines count true.
    const { elements } = xmlElements(await readSourceText(absolutePath, fileIndex));
    const root = xmlRoot(elements);
    if (root === undefined || root.prefix !== undefined || !OWN_ROOTS.has(root.name)) return { symbols: [], dependencies: [], unsupported: true };
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const symbols: PublicSymbolEntry[] = [];
    const seen    = new Set<string>();
    const publish = (name: string, kind: string, line: number) => {
      const key = `${kind}:${name}`;
      if (seen.has(key)) return;
      seen.add(key);
      symbols.push({ name, kind, location: { line, character: 1 } });
    };

    const serviceNames    = new Set<string>();
    const contractNames   = new Set<string>();
    const clientAddresses = new Set<string>();
    const models          = new Map<string, EntityModelName>();
    const packages: DependencyEntry[] = [];
    let baseAddress: string | undefined;

    for (const element of elements) {
      // .NET's configuration system reads its own elements unprefixed; `<x:add>` is none of them.
      if (element.prefix !== undefined) continue;
      const under = (name: string) => xmlAncestor(element, name) !== undefined;
      switch (element.name) {
        case "add": {
          if (under("appSettings") && attribute(element, "key") !== undefined && attribute(element, "value") !== undefined) {
            publish(attribute(element, "key")!, "setting", element.line);
          } else if (under("connectionStrings") && attribute(element, "name") !== undefined && attribute(element, "connectionString") !== undefined) {
            publish(attribute(element, "name")!, "connection-string", element.line);
            for (const model of entityModelNames(attribute(element, "connectionString")!)) models.set(`${model.resource}:${model.assembly ?? "*"}:${model.name}`, model);
          } else if (under("baseAddresses") && attribute(element, "baseAddress")) {
            baseAddress = attribute(element, "baseAddress");
          }
          break;
        }
        case "service": {
          const name = attribute(element, "name");
          if (name && under("services")) {
            publish(name, "service", element.line);
            serviceNames.add(name);
            baseAddress = undefined;
          }
          break;
        }
        case "endpoint": {
          const name     = attribute(element, "name");
          const address  = attribute(element, "address");
          const contract = attribute(element, "contract");
          if (contract) contractNames.add(contract);
          if (under("client")) {
            if (name) publish(name, "endpoint", element.line);
            if (address && /^[a-z][a-z0-9+.-]*:\/\//iu.test(address)) clientAddresses.add(address);
          } else if (under("service") && address !== undefined) {
            const listening = absoluteAddress(address, baseAddress);
            if (listening) publish(listening, ADDRESS_KIND, element.line);
          }
          break;
        }
        case "package": {
          const id      = attribute(element, "id");
          const version = attribute(element, "version");
          if (id && under("packages")) {
            packages.push({ specifier: version ? `${id}@${version}` : id, symbols: [], kind: "import" });
          }
          break;
        }
        default:
          break;
      }
    }

    // A type or contract the file names is drawn only where the text places it (`nearestFor` in `csharp.ts`): the
    // declaration of its own project, else of the projects its output holds, where WCF loads it; one only another
    // project declares, or several, is said, not drawn.
    const byFile = new Map<string, Set<string>>();
    const typeNotices: SourceNotice[] = [];
    const noticedKeys = new Set<string>();
    const resolveConfigTypes = async (names: Iterable<string>, role: "service" | "contract") => {
      for (const typeName of names) {
        const { targets, reason } = await resolveWorkspaceTypes(workspaceRoot, fileIndex, typeName, thisFile, role);
        if (reason) {
          const key = `${reason}\u0000${typeName}`;
          if (!noticedKeys.has(key)) {
            noticedKeys.add(key);
            typeNotices.push({ reason, subject: typeName });
          }
        }
        for (const target of targets) {
          const symbolsForFile = byFile.get(target.file) ?? new Set<string>();
          symbolsForFile.add(target.name);
          byFile.set(target.file, symbolsForFile);
        }
      }
    };
    await resolveConfigTypes(serviceNames, "service");
    await resolveConfigTypes(contractNames, "contract");
    const dependencies: DependencyEntry[] = Array.from(byFile.entries())
      .sort(([left], [right]) => compareText(left, right))
      .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const }));

    dependencies.push(...listenersOf(clientAddresses, thisFile, symbolIndex));
    const modelsRead = await entityModelsOf([...models.values()], thisFile, workspaceRoot, fileIndex, symbolIndex);
    dependencies.push(...modelsRead.dependencies);
    dependencies.push(...packages.sort((left, right) => compareText(left.specifier, right.specifier)));

    symbols.sort((left, right) => left.location!.line - right.location!.line || compareText(left.name, right.name));
    const notices = [...typeNotices, ...modelsRead.notices];
    return { symbols, dependencies, ...(notices.length > 0 ? { notices } : {}) };
  }
};

/** A model an Entity Framework connection string's `metadata` names: an embedded resource's name (`res://`, any assembly, then `Models.Shop`, `""` for every resource of the assemblies, `res://` and any assembly alone), or a file's stem. */
interface EntityModelName {
  name: string;
  resource: boolean;
  /** The one assembly an embedded resource is looked for in, by its simple name; absent for `res://*`, every assembly. */
  assembly?: string;
}

/**
 * The models an Entity Framework connection string's `metadata=` names, each by its conceptual part (`.csdl`): the
 * designer writes `metadata=res://` then `*` and `/Model.csdl` (and the same for `.ssdl` and `.msl`) for a model embedded in an assembly, the
 * resource's name being the `.edmx`'s path in its project with dots for its folders, and the files' paths when the
 * model is copied to the output folder instead.
 */
export function entityModelNames(connectionString: string): EntityModelName[] {
  const metadata = connectionStringValue(connectionString, "metadata");
  if (!metadata) return [];
  const names: EntityModelName[] = [];
  for (const part of metadata.split("|").map((piece) => piece.trim())) {
    const resource = /^res:\/\/([^/]*)\/(.*)$/iu.exec(part);
    if (resource) {
      // `res://*/` searches every assembly; `res://Name/` the assembly of that simple name alone.
      const assembly = resource[1].split(",")[0].trim();
      if (resource[2] === "" || /\.csdl$/iu.test(resource[2])) names.push({ name: resource[2].replace(/\.csdl$/iu, ""), resource: true, ...(assembly !== "*" ? { assembly } : {}) });
    } else if (/\.csdl$/iu.test(part)) {
      names.push({ name: part.replace(/^.*[/\\]/u, "").replace(/\.csdl$/iu, ""), resource: false });
    }
  }
  return names;
}

/**
 * A connection string's value for a keyword, read as ADO.NET's connection string builder reads one: `keyword=value`
 * pairs parted by `;`, the keyword in any case, a value in double or single quotes holding `;` and its own quote
 * doubled, and the last of a keyword written twice winning (an independent review's cases of 2026-12-04: a quoted
 * `metadata`, and `metadata=` inside another keyword's quoted value).
 */
export function connectionStringValue(connectionString: string, keyword: string): string | undefined {
  let found: string | undefined;
  let at = 0;
  while (at < connectionString.length) {
    const equals = connectionString.indexOf("=", at);
    if (equals === -1) break;
    const key = connectionString.slice(at, equals).replace(/^[\s;]+/u, "").trim().toLowerCase();
    let index = equals + 1;
    while (index < connectionString.length && /\s/u.test(connectionString[index])) index += 1;
    let value = "";
    const quote = connectionString[index];
    if (quote === "\"" || quote === "'") {
      index += 1;
      while (index < connectionString.length) {
        if (connectionString[index] === quote) {
          if (connectionString[index + 1] === quote) { value += quote; index += 2; continue; }
          index += 1;
          break;
        }
        value += connectionString[index];
        index += 1;
      }
      const end = connectionString.indexOf(";", index);
      at = end === -1 ? connectionString.length : end + 1;
    } else {
      const end = connectionString.indexOf(";", index);
      value = connectionString.slice(index, end === -1 ? connectionString.length : end).trim();
      at = end === -1 ? connectionString.length : end + 1;
    }
    if (key === keyword.toLowerCase()) found = value;
  }
  return found;
}

/** What this reader says it left unlinked of a connection string's model. */
export const ENTITY_MODEL_REASONS = {
  several: "Entity Framework models several .edmx files in reach answer, left unlinked",
  none:    "Entity Framework models no .edmx file in reach answers, left unlinked"
} as const;

/**
 * The `.edmx` each model a connection string names stands for, by the rule: *a configuration file's connection string
 * is joined to the Entity Framework model its `metadata` names where exactly one `.edmx` answers that name in the
 * configuration's own project or a project it references, directly or not* (the assemblies of its output folder, which
 * `res://` searches for any assembly at run time: `dotnetProjects`' `outputOf`; a named assembly, `res://Name/`, is
 * searched alone, by the project whose assembly that is); where several answer, or none, nothing is drawn and the reader
 * says so. A file answers an embedded resource's name when its path in its project, folders joined by dots and its extension off, is
 * that name (`""`, every resource, is answered by every model in reach); a copied file's name, when its stem is.
 * Measured on Telerik Academy's 15 configurations and two `Model.edmx` (2026-12-04, Probes/designer-files/README.md):
 * counted in the whole scan none is joined, in the configuration's own project two, in its reach all 15, each to the
 * model its project references.
 */
async function entityModelsOf(models: EntityModelName[], thisFile: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, symbolIndex: WorkspaceSymbolIndex | undefined): Promise<{ dependencies: DependencyEntry[]; notices: Array<{ reason: string; subject: string }> }> {
  if (models.length === 0 || !fileIndex) return { dependencies: [], notices: [] };
  const reach = await projectReach(workspaceRoot, fileIndex);
  const inReach = new Set(reach.outputOf(thisFile) ?? []);
  const candidates = [...fileIndex].filter((file) => /\.edmx$/iu.test(file)).flatMap((file) => {
    const project = reach.projectOf(file);
    if (project === undefined || !inReach.has(project)) return [];
    const inProject = project === "" ? file : file.slice(project.length + 1);
    return [{ file, project, resource: inProject.replace(/\.edmx$/iu, "").split("/").join(".").toLowerCase(), stem: inProject.replace(/^.*\//u, "").replace(/\.edmx$/iu, "").toLowerCase() }];
  });
  const assemblies = assemblyNames(fileIndex, symbolIndex);
  const linked = new Set<string>();
  const notices: Array<{ reason: string; subject: string }> = [];
  for (const model of models) {
    const wanted = model.name.toLowerCase();
    const answers = candidates.filter((candidate) => (model.resource ? wanted === "" || candidate.resource === wanted : candidate.stem === wanted)
      && (model.assembly === undefined || (assemblies.get(candidate.project) ?? []).some((name) => name.toLowerCase() === model.assembly!.toLowerCase())));
    if (answers.length === 1) linked.add(answers[0].file);
    else notices.push({ reason: answers.length > 1 ? ENTITY_MODEL_REASONS.several : ENTITY_MODEL_REASONS.none, subject: model.resource ? `res://${model.assembly ?? "*"}/${model.name}` : model.name });
  }
  const dependencies = [...linked].sort(compareText).map((file): DependencyEntry => ({ specifier: file, resolvedPath: file, symbols: [], kind: "import", basis: "configuration" }));
  return { dependencies, notices };
}

/** The assembly names of each project folder: the name its project file publishes (its `AssemblyName`, else its stem), as the project reader gives it, else the file's stem. */
function assemblyNames(fileIndex: WorkspaceFileIndex, symbolIndex: WorkspaceSymbolIndex | undefined): Map<string, string[]> {
  const names = new Map<string, string[]>();
  const add = (projectFile: string, name: string) => {
    const folder = projectFile.includes("/") ? projectFile.slice(0, projectFile.lastIndexOf("/")) : "";
    names.set(folder, [...(names.get(folder) ?? []), name]);
  };
  const published = new Set<string>();
  for (const [name, locations] of symbolIndex ?? []) {
    for (const location of locations) {
      if (PROJECT_KINDS.has(location.kind)) {
        add(location.sourcePath, name);
        published.add(location.sourcePath);
      }
    }
  }
  for (const file of fileIndex) {
    if (/\.(?:cs|vb|fs)proj$/iu.test(file) && !published.has(file)) add(file, file.replace(/^.*\//u, "").replace(/\.[^.]+$/u, ""));
  }
  return names;
}

/** One dependency per file that listens on an address a client endpoint points at, and one external entry per address nothing listens on. */
function listenersOf(addresses: Set<string>, thisFile: string, symbolIndex: WorkspaceSymbolIndex | undefined): DependencyEntry[] {
  const byFile = new Map<string, Set<string>>();
  const unresolved: string[] = [];
  for (const address of Array.from(addresses).sort()) {
    const listeners = (symbolIndex?.get(address) ?? []).filter((location) => location.kind === ADDRESS_KIND && location.sourcePath !== thisFile);
    if (listeners.length === 0) {
      unresolved.push(address);
      continue;
    }
    for (const listener of listeners) {
      const names = byFile.get(listener.sourcePath) ?? new Set<string>();
      names.add(address);
      byFile.set(listener.sourcePath, names);
    }
  }
  const dependencies: DependencyEntry[] = Array.from(byFile.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const, basis: "configuration" as const }));
  for (const address of unresolved) {
    dependencies.push({ specifier: address, symbols: [], kind: "import", basis: "configuration" });
  }
  return dependencies;
}
