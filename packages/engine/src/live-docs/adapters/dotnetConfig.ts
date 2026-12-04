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
import { ADDRESS_KIND } from "../openings";
import { resolveWorkspaceTypes } from "./csharp";
import { projectReach } from "./dotnetProjects";
import { xmlAncestor, xmlElements, type XmlElement } from "./dotnetXml";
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

/** Language adapter for `.config` files: configuration names and service addresses as symbols; contracts, services and the files behind client addresses as dependencies. */
export const dotnetConfigAdapter: LanguageAdapter = {
  id:         "dotnet-config",
  extensions: [".config"],
  async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
    // An XML comment is no element (`dotnetXml.ts`, the .NET readers' one walker): its lines are kept, so lines count true.
    const { elements } = xmlElements(await readSourceText(absolutePath, fileIndex));
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const symbols: PublicSymbolEntry[] = [];
    const seen    = new Set<string>();
    const publish = (name: string, kind: string, line: number) => {
      const key = `${kind}:${name}`;
      if (seen.has(key)) return;
      seen.add(key);
      symbols.push({ name, kind, location: { line, character: 1 } });
    };

    const typeNames       = new Set<string>();
    const clientAddresses = new Set<string>();
    const models          = new Map<string, EntityModelName>();
    const packages: DependencyEntry[] = [];
    let baseAddress: string | undefined;

    for (const element of elements) {
      const under = (name: string) => xmlAncestor(element, name) !== undefined;
      switch (element.name) {
        case "add": {
          if (under("appSettings") && attribute(element, "key") !== undefined && attribute(element, "value") !== undefined) {
            publish(attribute(element, "key")!, "setting", element.line);
          } else if (under("connectionStrings") && attribute(element, "name") !== undefined && attribute(element, "connectionString") !== undefined) {
            publish(attribute(element, "name")!, "connection-string", element.line);
            for (const model of entityModelNames(attribute(element, "connectionString")!)) models.set(`${model.resource}:${model.name}`, model);
          } else if (under("baseAddresses") && attribute(element, "baseAddress")) {
            baseAddress = attribute(element, "baseAddress");
          }
          break;
        }
        case "service": {
          const name = attribute(element, "name");
          if (name && under("services")) {
            publish(name, "service", element.line);
            typeNames.add(name);
            baseAddress = undefined;
          }
          break;
        }
        case "endpoint": {
          const name     = attribute(element, "name");
          const address  = attribute(element, "address");
          const contract = attribute(element, "contract");
          if (contract) typeNames.add(contract);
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

    const byFile = new Map<string, Set<string>>();
    for (const typeName of typeNames) {
      for (const target of await resolveWorkspaceTypes(workspaceRoot, fileIndex, typeName)) {
        const names = byFile.get(target.file) ?? new Set<string>();
        names.add(target.name);
        byFile.set(target.file, names);
      }
    }
    const dependencies: DependencyEntry[] = Array.from(byFile.entries())
      .sort(([left], [right]) => compareText(left, right))
      .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const }));

    dependencies.push(...listenersOf(clientAddresses, thisFile, symbolIndex));
    const modelsRead = await entityModelsOf([...models.values()], thisFile, workspaceRoot, fileIndex);
    dependencies.push(...modelsRead.dependencies);
    dependencies.push(...packages.sort((left, right) => compareText(left.specifier, right.specifier)));

    symbols.sort((left, right) => left.location!.line - right.location!.line || compareText(left.name, right.name));
    return { symbols, dependencies, ...(modelsRead.notices.length > 0 ? { notices: modelsRead.notices } : {}) };
  }
};

/** A model an Entity Framework connection string's `metadata` names: an embedded resource's name (`res://`, any assembly, then `Models.Shop`, `""` for every resource of the assemblies, `res://` and any assembly alone), or a file's stem. */
interface EntityModelName {
  name: string;
  resource: boolean;
}

/**
 * The models an Entity Framework connection string's `metadata=` names, each by its conceptual part (`.csdl`): the
 * designer writes `metadata=res://` then `*` and `/Model.csdl` (and the same for `.ssdl` and `.msl`) for a model embedded in an assembly, the
 * resource's name being the `.edmx`'s path in its project with dots for its folders, and the files' paths when the
 * model is copied to the output folder instead.
 */
export function entityModelNames(connectionString: string): EntityModelName[] {
  const metadata = /(?:^|;)\s*metadata\s*=\s*([^;]*)/iu.exec(connectionString)?.[1];
  if (!metadata) return [];
  const names: EntityModelName[] = [];
  for (const part of metadata.split("|").map((piece) => piece.trim())) {
    const resource = /^res:\/\/[^/]*\/(.*)$/iu.exec(part);
    if (resource) {
      if (resource[1] === "" || /\.csdl$/iu.test(resource[1])) names.push({ name: resource[1].replace(/\.csdl$/iu, ""), resource: true });
    } else if (/\.csdl$/iu.test(part)) {
      names.push({ name: part.replace(/^.*[/\\]/u, "").replace(/\.csdl$/iu, ""), resource: false });
    }
  }
  return names;
}

/** What this reader says it left unlinked of a connection string's model. */
export const ENTITY_MODEL_REASONS = {
  several: "Entity Framework models several .edmx files in reach answer, left unlinked",
  none:    "Entity Framework models no .edmx file in reach answers, left unlinked"
} as const;

/**
 * The `.edmx` each model a connection string names stands for, by the rule: *a configuration file's connection string
 * is joined to the Entity Framework model its `metadata` names where exactly one `.edmx` answers that name in the
 * configuration's own project or a project it references* (the projects whose assemblies `res://` searches, for any assembly, at run
 * time, as `dotnetProjects` reads them); where several answer, or none, nothing is drawn and the reader says so. A file
 * answers an embedded resource's name when its path in its project, folders joined by dots and its extension off, is
 * that name (`""`, every resource, is answered by every model in reach); a copied file's name, when its stem is.
 * Measured on Telerik Academy's 15 configurations and two `Model.edmx` (2026-12-04, Probes/designer-files/README.md):
 * counted in the whole scan none is joined, in the configuration's own project two, in its reach all 15, each to the
 * model its project references.
 */
async function entityModelsOf(models: EntityModelName[], thisFile: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<{ dependencies: DependencyEntry[]; notices: Array<{ reason: string; subject: string }> }> {
  if (models.length === 0 || !fileIndex) return { dependencies: [], notices: [] };
  const reach = await projectReach(workspaceRoot, fileIndex);
  const inReach = new Set((reach.tiersOf(thisFile) ?? []).flat());
  const candidates = [...fileIndex].filter((file) => /\.edmx$/iu.test(file)).flatMap((file) => {
    const project = reach.projectOf(file);
    if (project === undefined || !inReach.has(project)) return [];
    const inProject = project === "" ? file : file.slice(project.length + 1);
    return [{ file, resource: inProject.replace(/\.edmx$/iu, "").split("/").join(".").toLowerCase(), stem: inProject.replace(/^.*\//u, "").replace(/\.edmx$/iu, "").toLowerCase() }];
  });
  const linked = new Set<string>();
  const notices: Array<{ reason: string; subject: string }> = [];
  for (const model of models) {
    const wanted = model.name.toLowerCase();
    const answers = candidates.filter((candidate) => (model.resource ? wanted === "" || candidate.resource === wanted : candidate.stem === wanted));
    if (answers.length === 1) linked.add(answers[0].file);
    else notices.push({ reason: answers.length > 1 ? ENTITY_MODEL_REASONS.several : ENTITY_MODEL_REASONS.none, subject: model.resource ? `res://*/${model.name}` : model.name });
  }
  const dependencies = [...linked].sort(compareText).map((file): DependencyEntry => ({ specifier: file, resolvedPath: file, symbols: [], kind: "import", basis: "configuration" }));
  return { dependencies, notices };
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
