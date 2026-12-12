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
import { ADDRESS_KIND, SERVICE_CONTRACT_KIND } from "../openings";
import { resolveWorkspaceTypes, wcfServiceContracts } from "./csharp";
import { projectReach } from "./dotnetProjects";
import { xmlAncestor, xmlElements, xmlRoot, type XmlElement } from "./dotnetXml";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";

/** An attribute's value by its name in any case, as this reader has always read a configuration file's attributes. */
function attribute(element: XmlElement, name: string): string | undefined {
  const wanted = name.toLowerCase();
  for (const [written, value] of element.attributes) if (written.toLowerCase() === wanted) return value;
  return undefined;
}

/** Follow a .NET configuration section's exact path, ignoring prefixed elements. */
function section(parent: XmlElement, ...names: string[]): XmlElement[] {
  let here = [parent];
  for (const name of names) here = here.flatMap(element => element.children.filter(child => child.prefix === undefined && child.name === name));
  return here;
}

const TRANSPORT_SCHEMES = new Map([
  ["httpTransport", "http"], ["httpsTransport", "https"], ["tcpTransport", "net.tcp"],
  ["namedPipeTransport", "net.pipe"], ["msmqTransport", "net.msmq"]
]);

/** The configuration's name is arbitrary. Only a unique binding with one transport establishes the scheme. */
function customSchemes(model: XmlElement): Map<string, string | undefined> {
  const named = new Map<string, string | undefined>();
  for (const binding of section(model, "bindings", "customBinding", "binding")) {
    const name = attribute(binding, "name") ?? "";
    const transports = binding.children.filter(child => child.prefix === undefined && child.name.endsWith("Transport"));
    named.set(name, !named.has(name) && transports.length === 1 ? TRANSPORT_SCHEMES.get(transports[0].name) : undefined);
  }
  return named;
}

/** Never let declaration order choose between two addresses, even when their schemes agree. */
function baseAddressFor(bases: string[], endpoint: XmlElement, custom?: ReadonlyMap<string, string | undefined>): string | undefined {
  if (bases.length === 0) return undefined;
  const binding = attribute(endpoint, "binding");
  let schemes: string[];
  switch (binding) {
    case "customBinding": {
      const scheme = custom?.get(attribute(endpoint, "bindingConfiguration") ?? "");
      if (!scheme) return undefined;
      schemes = [scheme];
      break;
    }
    case "netTcpBinding": case "mexTcpBinding": case "netTcpContextBinding": schemes = ["net.tcp"]; break;
    case "netNamedPipeBinding": case "mexNamedPipeBinding": schemes = ["net.pipe"]; break;
    case "netMsmqBinding": case "msmqIntegrationBinding": schemes = ["net.msmq"]; break;
    case "mexHttpBinding": schemes = ["http"]; break;
    case "basicHttpsBinding": case "netHttpsBinding": case "mexHttpsBinding": schemes = ["https"]; break;
    case "basicHttpBinding": case "netHttpBinding": case "basicHttpContextBinding":
    case "webHttpBinding": case "wsHttpBinding":
    case "wsHttpContextBinding": case "wsDualHttpBinding": case "wsFederationHttpBinding":
    case "ws2007HttpBinding": case "ws2007FederationHttpBinding": schemes = ["http", "https"]; break;
    default: return undefined;
  }
  const matched = bases.filter(base => schemes.some(scheme => base.toLowerCase().startsWith(`${scheme}://`)));
  return matched.length === 1 ? matched[0] : undefined;
}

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
      if (seen.has(key)) return false;
      seen.add(key);
      symbols.push({ name, kind, location: { line, character: 1 } });
      return true;
    };

    const serviceSymbols  = new Map<XmlElement, PublicSymbolEntry>();
    const hostedContracts = new Map<XmlElement, Set<string>>();
    const serviceNames    = new Set<string>();
    const contractNames   = new Set<string>();
    const clients = new Map<string, Set<string | undefined>>();
    const repeatedNames = new Set<string>();
    const models          = new Map<string, EntityModelName>();
    const packages: DependencyEntry[] = [];
    // Bindings and bases can follow the endpoints that name them. Keep them local to their section and host.
    const serviceBases = new Map<XmlElement, string[]>();
    const bindings = new Map<XmlElement, Map<string, string | undefined>>();
    const notices: SourceNotice[] = [];
    for (const element of elements) {
      if (element.prefix !== undefined) continue;
      if (element.name === "system.serviceModel") bindings.set(element, customSchemes(element));
      if (element.name === "service") {
        const bases = section(element, "host", "baseAddresses", "add").map(item => attribute(item, "baseAddress"));
        serviceBases.set(element, bases.filter((base): base is string => Boolean(base)));
      }
    }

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
          }
          break;
        }
        case "service": {
          const name = attribute(element, "name");
          if (name && under("services")) {
            publish(name, "service", element.line);
            serviceNames.add(name);
            const entry = symbols.find((candidate) => candidate.kind === "service" && candidate.name === name);
            if (entry) serviceSymbols.set(element, entry);
          }
          break;
        }
        case "endpoint": {
          const name     = attribute(element, "name");
          const address  = attribute(element, "address");
          const contract = attribute(element, "contract");
          if (contract && under("system.serviceModel")) contractNames.add(contract);
          if (under("client")) {
            // publish coalesces repeated headings. They cannot identify a particular client declaration.
            if (name && !publish(name, "endpoint", element.line)) repeatedNames.add(name);
            if (address && /^[a-z][a-z0-9+.-]*:\/\//iu.test(address)) {
              const parent = element.parent;
              const client = parent?.name === "client" && parent.prefix === undefined
                && (parent === root || (parent.parent?.name === "system.serviceModel" && parent.parent.prefix === undefined));
              const names = clients.get(address) ?? new Set<string | undefined>();
              names.add(client && name?.trim() ? name : undefined);
              clients.set(address, names);
            }
          } else {
            const service = xmlAncestor(element, "service");
            if (!service) break;
            const bases = serviceBases.get(service) ?? [];
            const model = xmlAncestor(element, "system.serviceModel");
            const listening = address !== undefined
              ? absoluteAddress(address, baseAddressFor(bases, element, model && bindings.get(model)))
              : undefined;
            if (listening) {
              publish(listening, ADDRESS_KIND, element.line);
            } else if (bases.length > 0) {
              if (address !== undefined) notices.push({
                reason: "WCF endpoints without a unique matching host address, left unlinked",
                subject: address || name || attribute(element, "bindingConfiguration") || `line ${element.line}`
              });
            } else if (contract && !/^(?:System\.ServiceModel\.Description\.)?IMetadataExchange$/u.test(contract.trim())) {
              // IIS-hosted WCF services use a relative or empty address (`address=""`) with no `<baseAddresses>`: the
              // host base URI comes from the `.svc` / virtual directory, so attach the served contract directly as an
              // opening on the `<service>` symbol (skipping WCF's built-in `IMetadataExchange` mex endpoint).
              const set = hostedContracts.get(service) ?? new Set<string>();
              set.add(contract.trim());
              hostedContracts.set(service, set);
            }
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
    const noticedKeys = new Set<string>();
    const resolveConfigTypes = async (names: Iterable<string>, role: "service" | "contract") => {
      for (const typeName of names) {
        const { targets, reason } = await resolveWorkspaceTypes(workspaceRoot, fileIndex, typeName, thisFile, role);
        if (reason) {
          const key = `${reason}\u0000${typeName}`;
          if (!noticedKeys.has(key)) {
            noticedKeys.add(key);
            notices.push({ reason, subject: typeName });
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

    // Attach IIS-hosted empty/relative-address WCF endpoint contracts as openings on their `<service>` symbol so the
    // configuration itself is an honest server door even when the service class lives in an external assembly or VB.
    for (const [serviceElement, contracts] of hostedContracts) {
      const symbol = serviceSymbols.get(serviceElement);
      if (!symbol) continue;
      for (const contractName of Array.from(contracts).sort(compareText)) {
        const soapNames = await wcfServiceContracts(workspaceRoot, fileIndex, contractName, thisFile);
        const openings = (symbol.openings ??= []);
        for (const soapName of soapNames) {
          if (!openings.some((opening) => opening.name === soapName && opening.kind === SERVICE_CONTRACT_KIND)) {
            openings.push({ name: soapName, kind: SERVICE_CONTRACT_KIND });
          }
        }
      }
    }
    const dependencies: DependencyEntry[] = Array.from(byFile.entries())
      .sort(([left], [right]) => compareText(left, right))
      .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const }));

    dependencies.push(...listenersOf(clients, repeatedNames, thisFile, symbolIndex));
    const modelsRead = await entityModelsOf([...models.values()], thisFile, workspaceRoot, fileIndex);
    dependencies.push(...modelsRead.dependencies);
    dependencies.push(...packages.sort((left, right) => compareText(left.specifier, right.specifier)));

    symbols.sort((left, right) => left.location!.line - right.location!.line || compareText(left.name, right.name));
    notices.push(...modelsRead.notices);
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
async function entityModelsOf(models: EntityModelName[], thisFile: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<{ dependencies: DependencyEntry[]; notices: Array<{ reason: string; subject: string }> }> {
  if (models.length === 0 || !fileIndex) return { dependencies: [], notices: [] };
  const reach = await projectReach(workspaceRoot, fileIndex);
  const inReach = new Set(reach.outputOf(thisFile) ?? []);
  const candidates = [...fileIndex].filter((file) => /\.edmx$/iu.test(file)).flatMap((file) => {
    const project = reach.projectOf(file);
    if (project === undefined || !inReach.has(project)) return [];
    const inProject = project === "" ? file : file.slice(project.length + 1);
    return [{ file, project, resource: inProject.replace(/\.edmx$/iu, "").split("/").join(".").toLowerCase(), stem: inProject.replace(/^.*\//u, "").replace(/\.edmx$/iu, "").toLowerCase() }];
  });
  const linked = new Set<string>();
  const notices: Array<{ reason: string; subject: string }> = [];
  for (const model of models) {
    const wanted = model.name.toLowerCase();
    const assemblyProjects = model.assembly === undefined ? undefined : new Set(reach.projectsBuilding(model.assembly));
    const answers = candidates.filter((candidate) => (model.resource ? wanted === "" || candidate.resource === wanted : candidate.stem === wanted)
      && (assemblyProjects === undefined || assemblyProjects.has(candidate.project)));
    if (answers.length === 1) linked.add(answers[0].file);
    else notices.push({ reason: answers.length > 1 ? ENTITY_MODEL_REASONS.several : ENTITY_MODEL_REASONS.none, subject: model.resource ? `res://${model.assembly ?? "*"}/${model.name}` : model.name });
  }
  const dependencies = [...linked].sort(compareText).map((file): DependencyEntry => ({ specifier: file, resolvedPath: file, symbols: [], kind: "import", basis: "configuration" }));
  return { dependencies, notices };
}

/** Keep the client beside its address, even if only a later join of scans can find the listener. */
function listenersOf(clients: Map<string, Set<string | undefined>>, repeated: Set<string>, thisFile: string, symbolIndex: WorkspaceSymbolIndex | undefined): DependencyEntry[] {
  const dependencies: DependencyEntry[] = [];
  for (const [address, names] of clients) {
    const listeners = (symbolIndex?.get(address) ?? []).filter((location) => location.kind === ADDRESS_KIND && location.sourcePath !== thisFile);
    const sources = new Set([...names].map(name => name && !repeated.has(name) ? name : undefined));
    for (const name of sources) {
      const source = name ? { fromSymbol: { name, kind: "endpoint" } } : {};
      if (listeners.length === 0) {
        dependencies.push({ specifier: address, symbols: [], kind: "import", basis: "configuration", ...source });
      }
      for (const { sourcePath } of listeners) {
        dependencies.push({ specifier: sourcePath, resolvedPath: sourcePath, symbols: [address], kind: "import", basis: "configuration", opening: ADDRESS_KIND, ...source });
      }
    }
  }
  return dependencies;
}
