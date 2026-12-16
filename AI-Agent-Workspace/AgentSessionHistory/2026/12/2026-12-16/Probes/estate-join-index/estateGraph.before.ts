/**
 * The estate's graph: several scans, one graph.
 *
 * @remarks
 * A board may name things whose docs come from scans of their own, each a
 * folder scanned alone with nothing of the others in sight. This module merges
 * those graphs into one, keyed by each file's path from the estate's root, and
 * then does what no single scan could: it matches what a file names under a
 * basis, a route, an address or a database object, and what a manifest names
 * as a project, against the doors and projects the other scans publish, and
 * links the edge there, keeping its basis. A scan is never changed by it; what
 * it adds is only ever a link from one scan into another, and a name no scan
 * serves stays as it was, a ghost. Nothing here reads the file system.
 *
 * A route call a scan has already linked is matched too, since a server's
 * client that calls a route its own project also serves is linked at home when
 * the scan holds no server away, and the server away may be in another scan.
 * A browser script's call stays at home, as the generator keeps it: a script
 * calls its own site. The generator tells the two apart by language, and so
 * does this module, by the caller's extension.
 *
 * @module
 */

import type { LiveDocumentationConfig } from "/workspaces/Live-Documentation/packages/engine/src/config/liveDocumentationConfig";
import { doorLandedOn, symbolDoors } from "/workspaces/Live-Documentation/packages/engine/src/live-docs/board";
import { symbolName } from "/workspaces/Live-Documentation/packages/engine/src/live-docs/document";
import { type GraphEdge, graphFilesByPath, type LiveDocGraph, type StoredReference } from "/workspaces/Live-Documentation/packages/engine/src/live-docs/graph";
import { ADDRESS_KIND, ASSEMBLY_REFERENCE_REASON, DATABASE_OBJECT_KIND, PROJECT_KINDS, ROUTE_KIND, SERVICE_CONTRACT_KIND, SQL_OBJECT_KINDS, doorKindsOf, parseRouteSymbol, routesMatch, sqlNameMatches, sqlObjectName } from "/workspaces/Live-Documentation/packages/engine/src/live-docs/openings";

// ============================================================================
// The model
// ============================================================================

/** One scan of the estate: the folder it covers and the graph its docs derive. */
export interface EstateScan {
  /** The scan's root as a path from the estate's root, with forward slashes; empty for the estate's root itself. */
  folder: string;
  graph: LiveDocGraph;
}

/** A file of the browser's languages, whose route calls are its own site's. */
const BROWSER_SCRIPT = /\.(?:[cm]?[jt]s|[jt]sx)$/iu;

/** A name a file of one scan keeps, that two or more files of the other scans serve, and so joined to none. */
export interface EstateUnjoined {
  /** The file that keeps the name, a path from the estate's root. */
  file: string;
  label: string;
  /** The kind of opening the name's line says, when it says one. */
  opening?: string;
  /** The files of the other scans that declare or create it, sorted. */
  candidates: string[];
}

/** The estate's graph: the scans' graphs as one, and what its join left unjoined for the readers' rule of one creator. */
export interface EstateGraph extends LiveDocGraph {
  /** Each kept name two or more files of the other scans serve, joined to none; absent when there is none. */
  unjoined?: EstateUnjoined[];
}

/** Something a scan publishes that another scan's edge may land on. */
export interface CrossScanTarget {
  scan: number;
  file: string;
  name: string;
  kind: string;
  slug?: string;
}

/** Minimal file shape needed to index cross-scan doors and projects (satisfied by both `GraphFile` and `StoredFile`). */
export interface CrossScanFileLike {
  codePath: string;
  symbols: ReadonlyArray<{
    name: string;
    slug?: string;
    kind: string;
    openings?: Array<{ name: string; kind: string }>;
    contracts?: Array<{ name: string; kind: string }>;
  }>;
  leftUnlinked?: ReadonlyArray<{ reason: string; names: readonly string[] }>;
}

/** Minimal dependency shape matched across scans (satisfied by both `GraphEdge` and `StoredDependency`). */
export interface CrossScanDependencyLike {
  label: string;
  basis?: "contract" | "configuration";
  opening?: string;
  to?: string;
  toSymbol?: string;
  /** True when the dependency already carries a link target (including a dangling link outside this scan). */
  isLinked: boolean;
}

/** Indexed doors and projects published across a collection of scans. */
export interface CrossScanIndex {
  doors: CrossScanTarget[];
  projects: CrossScanTarget[];
}

/** De-duplicate the same landing while keeping different clients of one address, in both join paths. */
export function landingKey(dep: { label: string; from?: string; to?: string; toSymbol?: string }, target?: CrossScanTarget): string {
  const to = target ? target.file : dep.to;
  const slug = target ? target.slug : dep.toSymbol;
  return `${to ?? ""}\u0000${slug ?? ""}\u0000${dep.from ?? ""}\u0000${dep.label}`;
}

/** Indexes every door and .NET project symbol published by `files` so cross-scan edges can be matched in one pass. */
export function indexCrossScanTargets(files: Iterable<CrossScanFileLike>, scanOf: ReadonlyMap<string, number>): CrossScanIndex {
  const doors: CrossScanTarget[] = [];
  const projects: CrossScanTarget[] = [];
  for (const file of files) {
    const scan = scanOf.get(file.codePath)!;
    for (const symbol of file.symbols) {
      const slug = symbol.slug ? { slug: symbol.slug } : {};
      for (const door of symbolDoors(symbol)) {
        doors.push({ scan, file: file.codePath, name: door.name, kind: door.kind, ...slug });
      }
      if (PROJECT_KINDS.has(symbol.kind)) {
        projects.push({ scan, file: file.codePath, name: symbolName(symbol), kind: symbol.kind, ...slug });
      }
    }
  }
  return { doors, projects };
}

/**
 * The doors or projects of other scans a cross-scan dependency may land on, by the name it carries; and, where the
 * readers' rule of one creator leaves it joined to none, the doors or projects it was not joined to (`several`).
 */
export function matchCrossScanTargets(
  dep: CrossScanDependencyLike,
  file: CrossScanFileLike,
  scan: number,
  dotnetProject: boolean,
  filesByPath: ReadonlyMap<string, CrossScanFileLike>,
  index: CrossScanIndex
): { targets: CrossScanTarget[]; several: CrossScanTarget[] } {
  const none = { targets: [], several: [] };
  if (dep.basis === undefined) {
    if (!dotnetProject || dep.isLinked) {
      return none;
    }
    // A project or assembly a .NET project file names by name (a project reference whose file is not in its scan, an
    // assembly reference no project of its scan builds) keeps the readers' rule of one creator: joined across scans
    // only when no project of its own scan builds that name (neither published by a project symbol nor already noted
    // in this file's own `Left Unlinked` under `ASSEMBLY_REFERENCE_REASON`, as a conditional `AssemblyName` is) and
    // exactly one project file of the other scans does; said in `unjoined` when several of the other scans do.
    const label = dep.label.toLowerCase();
    const matchesProject = (project: CrossScanTarget): boolean => project.name.toLowerCase() === label || stem(project.file).toLowerCase() === label;
    if (index.projects.some((project) => project.scan === scan && matchesProject(project))) {
      return none;
    }
    const flaggedInOwnScan = (file.leftUnlinked ?? []).some((group) => group.reason === ASSEMBLY_REFERENCE_REASON
      && group.names.some((name) => {
        const lower = name.toLowerCase();
        return lower === label || lower.startsWith(`${label} (`);
      }));
    if (flaggedInOwnScan) {
      return none;
    }
    const named = index.projects.filter((project) => project.scan !== scan && matchesProject(project));
    return new Set(named.map((project) => project.file)).size <= 1 ? { targets: named, several: [] } : { targets: [], several: named };
  }
  const landed = dep.to === undefined ? undefined : doorOf(filesByPath.get(dep.to), dep.toSymbol, dep.label);
  const name = dep.to === undefined ? dep.label : landed?.name;
  if (name === undefined) {
    return none;
  }
  if (dep.basis === "configuration") {
    if (dep.to !== undefined) {
      return none;
    }
    const listeners = index.doors.filter((door) => door.scan !== scan && door.kind === ADDRESS_KIND && door.name === name);
    return new Set(listeners.map((door) => door.file)).size <= 1 ? { targets: listeners, several: [] } : { targets: [], several: listeners };
  }
  // Like to like: a name kept without a link lands only on doors of the kind its line says, a linked one only on doors
  // of its own door's kind, and a kept line of the old form, which says no kind, on a route or a database object as
  // before (the third milestone of `Probes/service-proxies/README.md`, 2026-12-04: before, `{namespace}name` was read as
  // a route of three segments). A route lands on every server of it, as within a scan. A service contract and a database
  // object keep the readers' rule of one creator (root's ruling of 2026-12-04, which the census builder's review found
  // the join did not keep): joined where exactly one file of the other scans declares or creates it, else to none, and
  // the files it was not joined to are kept to be said (`EstateGraph.unjoined`). A name a scan joined at home stays
  // there: another scan's creator of it would make two, and the rule joins none of two.
  const kind = dep.to === undefined ? dep.opening : landed?.kind;
  const allowed = kind === undefined ? new Set([ROUTE_KIND, ...SQL_OBJECT_KINDS]) : doorKindsOf(SQL_OBJECT_KINDS.has(kind) && dep.to !== undefined ? DATABASE_OBJECT_KIND : kind);
  const elsewhere = index.doors.filter((door) => door.scan !== scan && allowed.has(door.kind));
  const routesToo = dep.to === undefined || !BROWSER_SCRIPT.test(file.codePath);
  const route = parseRouteSymbol(name);
  const routes = routesToo && allowed.has(ROUTE_KIND) ? elsewhere.filter((door) => door.kind === ROUTE_KIND && routesMatch(route, parseRouteSymbol(door.name))) : [];
  const object = sqlObjectName(name);
  const created = kind === SERVICE_CONTRACT_KIND
    ? elsewhere.filter((door) => door.name === name)
    : elsewhere.filter((door) => SQL_OBJECT_KINDS.has(door.kind) && sqlNameMatches(object, sqlObjectName(door.name)));
  if (dep.to !== undefined || new Set(created.map((door) => door.file)).size <= 1) {
    return { targets: [...routes, ...(dep.to === undefined ? created : [])], several: [] };
  }
  return { targets: routes, several: created };
}

// ============================================================================
// The merge
// ============================================================================

/**
 * Joins the scans of an estate into one graph.
 *
 * @param scans - The scans, none inside another. One scan at the estate's root is returned as it is.
 * @param location - Where the docs are, within each scan; the merged graph carries the same.
 * @throws When two scans share a folder or one lies inside another, which the reader refuses before it comes here.
 */
export function deriveEstateGraph(scans: EstateScan[], config: Pick<LiveDocumentationConfig, "root">): EstateGraph {
  for (const [index, scan] of scans.entries()) {
    for (const other of scans.slice(index + 1)) {
      if (scan.folder === other.folder) {
        throw new Error(`two scans cover ${scan.folder || "the estate's root"}`);
      }
      if (contains(scan.folder, other.folder) || contains(other.folder, scan.folder)) {
        throw new Error(`a scan lies inside another: ${scan.folder || "the estate's root"} and ${other.folder || "the estate's root"}`);
      }
    }
  }
  if (scans.length === 1 && scans[0].folder === "") {
    return scans[0].graph;
  }

  const files = graphFilesByPath();
  const scanOf = new Map<string, number>();
  for (const [index, scan] of scans.entries()) {
    const prefixed = (p: string): string => (scan.folder ? `${scan.folder}/${p}` : p);
    const mapRefs = (refs: readonly StoredReference[]): StoredReference[] =>
      refs.map((ref) =>
        ref.role === "Parameters"
          ? {
              role: "Parameters" as const,
              parameters: ref.parameters.map((param) => ({
                name: param.name,
                types: param.types.map((t) => (t.to !== undefined ? { ...t, to: prefixed(t.to) } : { ...t }))
              }))
            }
          : {
              role: ref.role,
              types: ref.types.map((t) => (t.to !== undefined ? { ...t, to: prefixed(t.to) } : { ...t }))
            }
      );
    for (const file of Object.values(scan.graph.files)) {
      const key = prefixed(file.codePath);
      files[key] = {
        ...file,
        codePath: key,
        entries: file.entries.map((entry) => ({
          ...entry,
          ...(entry.symbol ? { symbol: { ...entry.symbol } } : {}),
          ...(entry.declarer !== undefined ? { declarer: prefixed(entry.declarer) } : {})
        })),
        symbols: file.symbols.map((sym) => ({
          ...sym,
          references: mapRefs(sym.references)
        })),
        dependencies: file.dependencies.map((dep) => (dep.to !== undefined ? { ...dep, to: prefixed(dep.to) } : { ...dep })),
        ...(file.citedBy !== undefined ? { citedBy: file.citedBy.map(prefixed) } : {}),
        ...(file.reExports !== undefined
          ? {
              reExports: file.reExports.map((entry) => ({
                ...entry,
                ...(entry.from ? { from: { ...entry.from, to: prefixed(entry.from.to) } } : {})
              }))
            }
          : {}),
        edges: file.edges.map((edge) => (edge.to === undefined ? { ...edge } : { ...edge, to: prefixed(edge.to) })),
        outbound: [],
        inbound: []
      };
      // A documentation reference lands within its own scan; only its paths move.
      if (file.documentation) files[key].documentation = file.documentation.map((reference) => ({ ...reference, to: prefixed(reference.to) }));
      if (file.documentedBy) files[key].documentedBy = file.documentedBy.map(prefixed);
      scanOf.set(key, index);
    }
  }

  const fileList = Object.values(files);
  const filesByPath = new Map<string, CrossScanFileLike>(fileList.map((file) => [file.codePath, file]));
  const crossIndex = indexCrossScanTargets(fileList, scanOf);

  const unjoined: EstateUnjoined[] = [];
  for (const file of fileList) {
    const scan = scanOf.get(file.codePath)!;
    // Only .NET project manifests (`library`, `program`, `web`) resolve bare project/assembly names against `.NET`
    // projects in other scans; package manifests of other ecosystems (`package.json`, `Cargo.toml`, `pyproject.toml`)
    // never link across ecosystems to a `.csproj`.
    const dotnetProject = file.symbols.some((symbol) => PROJECT_KINDS.has(symbol.kind));
    const landed = new Set(file.edges.map(edge => landingKey(edge)));
    const additions: GraphEdge[] = [];
    for (const edge of file.edges) {
      if (edge.leftOut || (edge.kind !== "import" && edge.kind !== "re-export")) continue;
      const { targets, several } = matchCrossScanTargets(
        {
          label: edge.label,
          basis: edge.basis,
          opening: edge.opening,
          to: edge.to,
          toSymbol: edge.toSymbol,
          isLinked: edge.to !== undefined || edge.unresolved === true
        },
        file,
        scan,
        dotnetProject,
        filesByPath,
        crossIndex
      );
      if (several.length > 0) {
        const opening = edge.opening ?? (edge.basis === "configuration" ? ADDRESS_KIND : undefined);
        unjoined.push({ file: file.codePath, label: edge.label, ...(opening ? { opening } : {}), candidates: [...new Set(several.map((door) => door.file))].sort(compare) });
      }
      // Snapshot before mutating `edge` so a `toSymbol` written on target[0] (or on a home-linked route) never leaks
      // onto subsequent targets that have no symbol slug.
      const baseEdge: GraphEdge = { ...edge };
      delete baseEdge.to;
      delete baseEdge.toSymbol;
      for (const target of targets) {
        const key = landingKey(edge, target);
        if (landed.has(key)) {
          continue;
        }
        landed.add(key);
        if (edge.to === undefined) {
          edge.to = target.file;
          if (target.slug !== undefined) edge.toSymbol = target.slug;
          else delete edge.toSymbol;
        } else {
          additions.push({ ...baseEdge, to: target.file, ...(target.slug !== undefined ? { toSymbol: target.slug } : {}) });
        }
      }
    }
    file.edges.push(...additions);
  }

  for (const file of Object.values(files)) {
    file.outbound = [...new Set(file.edges.map((edge) => edge.to).filter((to): to is string => to !== undefined && to !== file.codePath))].sort(compare);
  }
  for (const file of Object.values(files)) {
    for (const to of file.outbound) {
      files[to].inbound.push(file.codePath);
    }
  }
  for (const file of Object.values(files)) {
    file.inbound.sort(compare);
  }

  const sorted = graphFilesByPath();
  for (const key of Object.keys(files).sort(compare)) {
    sorted[key] = files[key];
  }
  return { root: config.root, files: sorted, ...(unjoined.length > 0 ? { unjoined } : {}) };
}

/** The door a linked edge lands on, its name and kind, from the target's symbol and the line's label ({@link doorLandedOn}). */
function doorOf(target: CrossScanFileLike | undefined, slug: string | undefined, label: string): { name: string; kind: string } | undefined {
  if (!target || slug === undefined) {
    return undefined;
  }
  const symbol = target.symbols.find((candidate) => candidate.slug === slug);
  return symbol ? doorLandedOn(symbol, label) : undefined;
}

/** True when `inner` is the same folder as `outer` or lies inside it; the empty folder is the root and contains everything. */
export function contains(outer: string, inner: string): boolean {
  return outer === "" || inner === outer || inner.startsWith(`${outer}/`);
}

function stem(file: string): string {
  const base = file.slice(file.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot === -1 ? base : base.slice(0, dot);
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
