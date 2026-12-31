/**
 * The estate's graph: several scans, one graph.
 *
 * @remarks
 * A board may name things whose docs come from scans of their own, each a
 * folder scanned alone with nothing of the others in sight. This module merges
 * those graphs into one, keyed by each file's path from the estate's root, and
 * then does what no single scan could: it matches what a file names under a
 * basis, a route, an address or a database object, and what a manifest names
 * as a project, or a file imports by a package's name, against the doors,
 * projects and packages the other scans publish, and links the edge there,
 * keeping its basis. A scan is never changed by it; what
 * it adds is only ever a link from one scan into another, and a name no scan
 * serves stays as it was, a ghost. Nothing here reads the file system.
 *
 * What the join adds is kept apart from what each scan found (since
 * 2026-12-16). Every edge it makes carries a mark (`across`) and is listed in
 * `joined`; the scans it was given are listed in `scans` with what each says of
 * itself; and the graphs handed in are never written to. It is the one join:
 * the command line and the page both call it. Until that day the page joined
 * for itself, wrote each match into a file's own dependencies inside one
 * combined scan, kept only the first scan's head and dropped the names several
 * folders answer.
 *
 * A name is held against the doors that could answer it, found by an index
 * ({@link indexCrossScanTargets}), not against every door of the estate: two
 * scans of a few thousand names each would otherwise cost the product of the
 * two, enough to stop a page.
 *
 * A route call a scan has already linked is matched too, since a server's
 * client that calls a route its own project also serves is linked at home when
 * the scan holds no server away, and the server away may be in another scan.
 * A browser script's call stays at home, as the generator keeps it: a script
 * calls its own site. The generator tells the two apart by language, and so
 * does this module, by the caller's extension.
 *
 * It also gives the copy its tag ({@link scanTagOf}): eight characters a link
 * carries to say which scans it was made on. The tag is made from the scans'
 * own names and never from the graph, and nothing is decided by it.
 *
 * @module
 */

import { sha256Hex, type LeftOut, type NestedRepository } from "@live-documentation/stored-form";

import type { LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { doorLandedOn, symbolDoors } from "./board";
import { symbolName } from "./document";
import { type EdgeBasis, type GraphEdge, graphFilesByPath, type LiveDocGraph, type StoredReference } from "./graph";
import { ADDRESS_KIND, ASSEMBLY_REFERENCE_REASON, DATABASE_OBJECT_KIND, PACKAGE_KIND, PROJECT_KINDS, ROUTE_KIND, SERVICE_CONTRACT_KIND, SQL_OBJECT_KINDS, doorKindsOf, parseRouteSymbol, routesMatch, sqlNameMatches, sqlObjectName, type RoutePattern, type SqlObjectName } from "./openings";

// ============================================================================
// The model
// ============================================================================

/** One scan of the estate: the folder it covers, the graph its docs derive, and what its own head says of it. */
export interface EstateScan {
  /** The scan's root as a path from the estate's root, with forward slashes; empty for the estate's root itself. */
  folder: string;
  graph: LiveDocGraph;
  /** The tool that made the scan, as its head says; absent for a graph that came from no stored scan. */
  scanner?: string;
  /** What the scan says it left out: a reason and a count each, never a path. */
  leftOut?: readonly LeftOut[];
  /** Non-ignored nested repositories recorded in the scan's head; omitted when empty. */
  nestedRepositories?: readonly NestedRepository[];
  /**
   * The scan's content name, 64 lower-case hexadecimal characters, as the stored form's reader gives it; absent for a
   * graph that came from no stored scan. It goes into the estate's tag ({@link scanTagOf}) and nowhere else: the join
   * never copies it into {@link EstateScanFacts}, which is published.
   */
  name?: string;
}

/** A scan as the joined graph accounts for it: its folder, how many files it names, and what its head says. */
export interface EstateScanFacts {
  folder: string;
  files: number;
  scanner?: string;
  leftOut?: readonly LeftOut[];
  nestedRepositories?: readonly NestedRepository[];
}

/** A link the join made: from a name a file of one scan kept, to what a file of another scan publishes. */
export interface EstateJoin {
  /** The file that kept the name, a path from the estate's root, and the symbol of it the line stands under, if any. */
  from: string;
  fromSymbol?: string;
  label: string;
  basis?: EdgeBasis;
  /** The kind of opening the name's line says, when it says one. */
  opening?: string;
  /** The file of another scan it was joined to, and the symbol there. */
  to: string;
  toSymbol?: string;
}

/** A file of the browser's languages, whose route calls are its own site's. */
const BROWSER_SCRIPT = /\.(?:[cm]?[jt]s|[jt]sx)$/iu;

/** The manifests whose packages other scans may name, and the import of a file that names one of them. */
const PACKAGE_JSON = "package.json";
const PACKAGE_MANIFESTS: ReadonlySet<string> = new Set([PACKAGE_JSON, "Cargo.toml", "pyproject.toml"]);
/** What Node loads for these names is its own, whatever package is called the same. */
const NODE_MODULES: ReadonlySet<string> = new Set("assert async_hooks buffer child_process cluster console constants crypto dgram diagnostics_channel dns domain events fs http http2 https inspector module net os path perf_hooks process punycode querystring readline repl stream string_decoder sys timers tls trace_events tty url util v8 vm wasi worker_threads zlib".split(" "));

/** A package's name as its ecosystem compares it: Python takes `My_Lib` and `my-lib` for one. */
const packageKey = (manifest: string, name: string): string => `${manifest}\u0000${manifest === "pyproject.toml" ? name.toLowerCase().replace(/[-_.]+/gu, "-") : name}`;

/**
 * The package a line without a link names, and the manifest that publishes such a one: `name@version` in a manifest
 * asks for another manifest of its own kind, and an import in a script for the `package.json` of what it begins with.
 */
function packageAsked(file: string, label: string): string | undefined {
  const own = file.slice(file.lastIndexOf("/") + 1);
  if (PACKAGE_MANIFESTS.has(own)) {
    const name = /^@?[^@\s]+/u.exec(label)?.[0];
    return name ? packageKey(own, name) : undefined;
  }
  const name = BROWSER_SCRIPT.test(file) ? /^(?:@[^/\\:\s]+\/)?[^./\\:@#\s][^/\\:\s]*/u.exec(label)?.[0] : undefined;
  return name && !NODE_MODULES.has(name) ? packageKey(PACKAGE_JSON, name) : undefined;
}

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

/**
 * The estate's graph: the scans' graphs as one, the scans it was made of, each link the join made between them, and
 * what the join left unjoined for the readers' rule of one creator.
 */
export interface EstateGraph extends LiveDocGraph {
  /** The scans joined, in the order of their folders. */
  scans: EstateScanFacts[];
  /** Each link the join made, sorted; the same links carry `across` in the graph. Absent when it made none. */
  joined?: EstateJoin[];
  /** Each kept name two or more files of the other scans serve, joined to none; absent when there is none. */
  unjoined?: EstateUnjoined[];
  /** The tag of the scans joined ({@link scanTagOf}): 8 lower-case hexadecimal characters. Absent when any scan came with no name. */
  scanHash?: string;
}

// ============================================================================
// The tag of a copy's scans
// ============================================================================

/** A scan's content name as the stored form writes it: a SHA-256 in 64 lower-case hexadecimal characters. */
const SCAN_NAME = /^[0-9a-f]{64}$/u;

/** How many characters of a hash a tag is. Never more: the tag is a hint of which scans a link was made on, not a means of telling what they hold. */
const SCAN_TAG_LENGTH = 8;

function compareBytes(a: Uint8Array, b: Uint8Array): number {
  const shared = Math.min(a.length, b.length);
  for (let at = 0; at < shared; at += 1) {
    if (a[at] !== b[at]) return a[at] - b[at];
  }
  return a.length - b.length;
}

/**
 * The tag a link carries to say which scans it was made on: 8 lower-case hexadecimal characters.
 *
 * @remarks
 * - **One scan whose paths start at its own root** (`folder` is empty): the first 8 characters of its content name.
 * - **Anything else** (several scans, or one whose paths begin with a folder's name): the first 8 characters of the
 *   SHA-256 of these bytes, for each scan in the order of its folder's name as UTF-8 bytes: the folder's name in
 *   UTF-8, one zero byte, the scan's 64-character name in ASCII, one line-feed byte.
 * - **No scan, or a scan without a name of that shape:** no tag.
 *
 * The folder's name is in it because an address begins with it: the same scans under other names are another set of
 * addresses, and a link made on one finds nothing on the other. The order is of the names, so the tag does not depend
 * on the order the scans were added in.
 *
 * Nothing may be decided by a tag: not whether a link is read, and not whether a name it asks for is here. It is 32
 * bits of a hash of the whole of the scans, which lets someone who holds everything else in them check a guess about
 * the rest, at the cost of a scan for each guess. That is why it stays at 8 characters, is one for the whole copy and
 * never one for a file or a folder, and why a scan's full name is never published beside it.
 *
 * @param scans - Each scan's folder as the estate's paths begin with it (empty for a scan at the root) and its content name.
 * @throws When a folder's name holds U+0000, which no path of a scan and no folder a page names can.
 */
export function scanTagOf(scans: ReadonlyArray<{ folder: string; name: string }>): string | undefined {
  if (scans.length === 0 || scans.some((scan) => !SCAN_NAME.test(scan.name))) {
    return undefined;
  }
  if (scans.length === 1 && scans[0].folder === "") {
    return scans[0].name.slice(0, SCAN_TAG_LENGTH);
  }
  const encoder = new TextEncoder();
  const lines = scans.map((scan) => {
    if (scan.folder.includes("\u0000")) {
      throw new Error("a scan's folder name holds a zero character");
    }
    return { folder: encoder.encode(scan.folder), name: encoder.encode(scan.name) };
  }).sort((a, b) => compareBytes(a.folder, b.folder));
  const bytes = new Uint8Array(lines.reduce((sum, line) => sum + line.folder.length + line.name.length + 2, 0));
  let at = 0;
  for (const line of lines) {
    bytes.set(line.folder, at);
    at += line.folder.length;
    bytes[at] = 0x00;
    at += 1;
    bytes.set(line.name, at);
    at += line.name.length;
    bytes[at] = 0x0a;
    at += 1;
  }
  return sha256Hex(bytes).slice(0, SCAN_TAG_LENGTH);
}

/** A count a caller hands in to learn what a join cost: how many doors and projects names were held against. */
export interface JoinMeasure {
  compared: number;
}

/** How a join is made, where a test or a measurement asks for other than the default. */
export interface JoinOptions {
  measure?: JoinMeasure;
  /**
   * Hold every name against every door and project, as the join did before it had an index. The answer must be the
   * same: this is what the index is checked against.
   */
  withoutIndex?: true;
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

/**
 * The doors and projects published across a collection of scans, and for a name the ones that could answer it. Each
 * lookup gives every true answer and may give more: the rule itself ({@link matchCrossScanTargets}) is applied to what
 * comes back, in the order the doors were indexed.
 */
export interface CrossScanIndex {
  doors: CrossScanTarget[];
  projects: CrossScanTarget[];
  /** Doors of a kind with exactly this name. */
  doorsNamed(kind: string, name: string): readonly CrossScanTarget[];
  /** Database objects whose own name, the last part of what they are called, is the last part of this one. */
  sqlObjectsNamed(object: SqlObjectName): readonly CrossScanTarget[];
  /** Routes a call could reach, segment by segment: a written segment by itself or a parameter, and any catch-all passed on the way. */
  routesFor(call: RoutePattern): readonly CrossScanTarget[];
  /** Projects called this, or whose file is, without regard to case. */
  projectsNamed(label: string): readonly CrossScanTarget[];
  /** Packages that answer what a file asks for ({@link packageAsked}). */
  packagesNamed(key: string): readonly CrossScanTarget[];
}

/** A place in the tree of served routes: what follows by a written segment or a parameter, and the routes that end or open out here. */
interface RouteNode {
  written: Map<string, RouteNode>;
  parameter?: RouteNode;
  ends: CrossScanTarget[];
  catchAll: CrossScanTarget[];
}

function routeNode(): RouteNode {
  return { written: new Map(), ends: [], catchAll: [] };
}

/** De-duplicate the same landing while keeping different clients of one address. */
export function landingKey(dep: { label: string; from?: string; to?: string; toSymbol?: string }, target?: CrossScanTarget): string {
  const to = target ? target.file : dep.to;
  const slug = target ? target.slug : dep.toSymbol;
  return `${to ?? ""}\u0000${slug ?? ""}\u0000${dep.from ?? ""}\u0000${dep.label}`;
}

/**
 * Indexes every door and .NET project symbol published by `files` so cross-scan edges can be matched in one pass, each
 * name against the few doors that could answer it.
 *
 * @param withoutIndex - Every lookup gives every door or project: the rule with nothing narrowed, for a check of the index.
 */
export function indexCrossScanTargets(files: Iterable<CrossScanFileLike>, scanOf: ReadonlyMap<string, number>, withoutIndex = false): CrossScanIndex {
  const doors: CrossScanTarget[] = [];
  const projects: CrossScanTarget[] = [];
  const packages: CrossScanTarget[] = [];
  for (const file of files) {
    const manifest = file.codePath.slice(file.codePath.lastIndexOf("/") + 1);
    const scan = scanOf.get(file.codePath)!;
    for (const symbol of file.symbols) {
      const slug = symbol.slug ? { slug: symbol.slug } : {};
      for (const door of symbolDoors(symbol)) {
        doors.push({ scan, file: file.codePath, name: door.name, kind: door.kind, ...slug });
      }
      if (PROJECT_KINDS.has(symbol.kind)) {
        projects.push({ scan, file: file.codePath, name: symbolName(symbol), kind: symbol.kind, ...slug });
      } else if (symbol.kind === PACKAGE_KIND && PACKAGE_MANIFESTS.has(manifest)) {
        packages.push({ scan, file: file.codePath, name: packageKey(manifest, symbolName(symbol)), kind: symbol.kind, ...slug });
      }
    }
  }
  if (withoutIndex) {
    return { doors, projects, doorsNamed: () => doors, sqlObjectsNamed: () => doors, routesFor: () => doors, projectsNamed: () => projects, packagesNamed: () => packages };
  }

  // Where each stands among its own, so that what several lists give together comes back in the order indexed.
  const place = new Map<CrossScanTarget, number>();
  doors.forEach((door, at) => place.set(door, at));
  projects.forEach((project, at) => place.set(project, at));
  const together = (...lists: Array<readonly CrossScanTarget[] | undefined>): readonly CrossScanTarget[] => {
    const held = lists.filter((list): list is readonly CrossScanTarget[] => list !== undefined && list.length > 0);
    if (held.length <= 1) return held[0] ?? [];
    return [...new Set(held.flat())].sort((a, b) => place.get(a)! - place.get(b)!);
  };
  const listed = (table: Map<string, CrossScanTarget[]>, key: string, target: CrossScanTarget): void => {
    const list = table.get(key);
    if (list) list.push(target);
    else table.set(key, [target]);
  };

  const byKindAndName = new Map<string, CrossScanTarget[]>();
  const sqlByOwnName = new Map<string, CrossScanTarget[]>();
  // The served routes as a tree of their segments, a written segment by its letters without regard to case and every
  // parameter down one branch, so that a call walks only the routes that agree with it so far. (Routes kept by their
  // length and first segment were tried first, and a test of 500 routes that all begin `api` showed each call still
  // held against all 500.)
  const routes = routeNode();
  for (const door of doors) {
    listed(byKindAndName, `${door.kind}\u0000${door.name}`, door);
    if (SQL_OBJECT_KINDS.has(door.kind)) {
      const parts = sqlObjectName(door.name).parts;
      listed(sqlByOwnName, parts[parts.length - 1] ?? "", door);
    }
    if (door.kind === ROUTE_KIND) {
      const segments = parseRouteSymbol(door.name).segments;
      const catchAll = segments[segments.length - 1] === "{*}";
      let node = routes;
      for (const segment of catchAll ? segments.slice(0, -1) : segments) {
        if (segment.startsWith("{")) {
          node = node.parameter ??= routeNode();
        } else {
          const key = segment.toLowerCase();
          let next = node.written.get(key);
          if (!next) node.written.set(key, next = routeNode());
          node = next;
        }
      }
      (catchAll ? node.catchAll : node.ends).push(door);
    }
  }
  const projectsByName = new Map<string, CrossScanTarget[]>();
  for (const project of projects) {
    const name = project.name.toLowerCase();
    const file = stem(project.file).toLowerCase();
    listed(projectsByName, name, project);
    if (file !== name) listed(projectsByName, file, project);
  }
  const packagesByName = new Map<string, CrossScanTarget[]>();
  for (const each of packages) listed(packagesByName, each.name, each);

  return {
    doors,
    projects,
    doorsNamed: (kind, name) => byKindAndName.get(`${kind}\u0000${name}`) ?? [],
    sqlObjectsNamed: (object) => sqlByOwnName.get(object.parts[object.parts.length - 1] ?? "") ?? [],
    routesFor: (call) => {
      const found: CrossScanTarget[][] = [];
      // Walked with a list of its own and not by a function calling itself: a route may have any number of segments.
      const ahead: Array<[node: RouteNode, at: number]> = [[routes, 0]];
      for (let step = ahead.pop(); step !== undefined; step = ahead.pop()) {
        const [node, at] = step;
        // A catch-all answers whatever follows the segments before it.
        if (node.catchAll.length > 0) found.push(node.catchAll);
        if (at === call.segments.length) {
          if (node.ends.length > 0) found.push(node.ends);
          continue;
        }
        const segment = call.segments[at];
        // A call's parameter is answered only by a route's parameter; a written segment by itself or a parameter.
        const written = segment.startsWith("{") ? undefined : node.written.get(segment.toLowerCase());
        if (written) ahead.push([written, at + 1]);
        if (node.parameter) ahead.push([node.parameter, at + 1]);
      }
      return together(...found);
    },
    projectsNamed: (label) => projectsByName.get(label.toLowerCase()) ?? [],
    packagesNamed: (key) => packagesByName.get(key) ?? []
  };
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
  index: CrossScanIndex,
  measure?: JoinMeasure
): { targets: CrossScanTarget[]; several: CrossScanTarget[] } {
  const none = { targets: [], several: [] };
  // What a name is held against is counted, for a measurement that asks.
  const among = (candidates: readonly CrossScanTarget[]): readonly CrossScanTarget[] => {
    if (measure) measure.compared += candidates.length;
    return candidates;
  };
  if (dep.basis === undefined) {
    if (dep.isLinked) {
      return none;
    }
    if (!dotnetProject) {
      // The same rule of one creator for a package: joined where no manifest of its own scan publishes that name (one
      // that does and was not linked is a copy kept for reading) and exactly one manifest of the other scans does.
      const asked = packageAsked(file.codePath, dep.label);
      const published = asked === undefined ? [] : among(index.packagesNamed(asked)).filter((each) => each.name === asked);
      if (published.some((each) => each.scan === scan)) return none;
      return new Set(published.map((each) => each.file)).size <= 1 ? { targets: [...published], several: [] } : { targets: [], several: [...published] };
    }
    // A project or assembly a .NET project file names by name (a project reference whose file is not in its scan, an
    // assembly reference no project of its scan builds) keeps the readers' rule of one creator: joined across scans
    // only when no project of its own scan builds that name (neither published by a project symbol nor already noted
    // in this file's own `Left Unlinked` under `ASSEMBLY_REFERENCE_REASON`, as a conditional `AssemblyName` is) and
    // exactly one project file of the other scans does; said in `unjoined` when several of the other scans do.
    const label = dep.label.toLowerCase();
    const matchesProject = (project: CrossScanTarget): boolean => project.name.toLowerCase() === label || stem(project.file).toLowerCase() === label;
    const called = among(index.projectsNamed(label)).filter(matchesProject);
    if (called.some((project) => project.scan === scan)) {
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
    const named = called.filter((project) => project.scan !== scan);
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
    const listeners = among(index.doorsNamed(ADDRESS_KIND, name)).filter((door) => door.scan !== scan && door.kind === ADDRESS_KIND && door.name === name);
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
  const elsewhere = (door: CrossScanTarget): boolean => door.scan !== scan && allowed.has(door.kind);
  const routesToo = dep.to === undefined || !BROWSER_SCRIPT.test(file.codePath);
  const route = parseRouteSymbol(name);
  const routes = routesToo && allowed.has(ROUTE_KIND) ? among(index.routesFor(route)).filter((door) => elsewhere(door) && door.kind === ROUTE_KIND && routesMatch(route, parseRouteSymbol(door.name))) : [];
  const object = sqlObjectName(name);
  const created = kind === SERVICE_CONTRACT_KIND
    ? among(index.doorsNamed(SERVICE_CONTRACT_KIND, name)).filter((door) => elsewhere(door) && door.name === name)
    : among(index.sqlObjectsNamed(object)).filter((door) => elsewhere(door) && SQL_OBJECT_KINDS.has(door.kind) && sqlNameMatches(object, sqlObjectName(door.name)));
  if (dep.to !== undefined || new Set(created.map((door) => door.file)).size <= 1) {
    return { targets: [...routes, ...(dep.to === undefined ? created : [])], several: [] };
  }
  return { targets: routes, several: created };
}

// ============================================================================
// The merge
// ============================================================================

/**
 * Joins the scans of an estate into one graph, and says what it joined.
 *
 * No graph handed in is written to: each file is copied under its folder's name, and only the copies are linked. The
 * answer is the same whatever order the scans come in: files are taken in path order, so which of two servers of a
 * route a kept name is joined to first does not depend on which scan was named first.
 *
 * @param scans - The scans, none inside another. One scan at the estate's root gives its own files back, unjoined.
 * @param config - Where the docs are, within each scan; the merged graph carries the same.
 * @throws When two scans share a folder or one lies inside another, which the reader refuses before it comes here.
 */
export function deriveEstateGraph(scans: readonly EstateScan[], config: Pick<LiveDocumentationConfig, "root">, options: JoinOptions = {}): EstateGraph {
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
  const facts: EstateScanFacts[] = [...scans]
    .sort((a, b) => compare(a.folder, b.folder))
    .map((scan) => ({
      folder: scan.folder,
      files: Object.keys(scan.graph.files).length,
      ...(scan.scanner !== undefined ? { scanner: scan.scanner } : {}),
      ...(scan.leftOut !== undefined ? { leftOut: scan.leftOut.map((entry) => ({ ...entry })) } : {}),
      ...(scan.nestedRepositories !== undefined && scan.nestedRepositories.length > 0
        ? { nestedRepositories: scan.nestedRepositories.map((entry) => ({ ...entry })) }
        : {})
    }));
  // The tag is of the scans' own names. A scan that came with none (a graph built from docs) leaves the copy without one.
  const named = scans.flatMap((scan) => (scan.name === undefined ? [] : [{ folder: scan.folder, name: scan.name }]));
  const scanHash = named.length === scans.length ? scanTagOf(named) : undefined;
  if (scans.length === 1 && scans[0].folder === "") {
    // One scan at the root is its own graph: the same files, with nothing joined.
    return { ...scans[0].graph, scans: facts, ...(scanHash !== undefined ? { scanHash } : {}) };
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

  // In path order, so that the index, and with it the order in which a name's answers are taken, is the same whatever
  // order the scans were given in.
  const fileList = Object.values(files).sort((a, b) => compare(a.codePath, b.codePath));
  const filesByPath = new Map<string, CrossScanFileLike>(fileList.map((file) => [file.codePath, file]));
  const crossIndex = indexCrossScanTargets(fileList, scanOf, options.withoutIndex === true);

  const joined: EstateJoin[] = [];
  const unjoined: EstateUnjoined[] = [];
  for (const file of fileList) {
    const scan = scanOf.get(file.codePath)!;
    // Only .NET project manifests (`library`, `program`, `web`) resolve bare project/assembly names against `.NET`
    // projects in other scans; package manifests of other ecosystems (`package.json`, `Cargo.toml`, `pyproject.toml`)
    // link to their own kind and never to a `.csproj`.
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
        crossIndex,
        options.measure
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
        // The edge is this graph's own copy (made above), so the scan's graph keeps its name unlinked.
        if (edge.to === undefined) {
          edge.to = target.file;
          if (target.slug !== undefined) edge.toSymbol = target.slug;
          else delete edge.toSymbol;
          edge.across = true;
        } else {
          additions.push({ ...baseEdge, to: target.file, ...(target.slug !== undefined ? { toSymbol: target.slug } : {}), across: true });
        }
        joined.push({
          from: file.codePath,
          ...(edge.from !== undefined ? { fromSymbol: edge.from } : {}),
          label: edge.label,
          ...(edge.basis !== undefined ? { basis: edge.basis } : {}),
          ...(edge.opening !== undefined ? { opening: edge.opening } : {}),
          to: target.file,
          ...(target.slug !== undefined ? { toSymbol: target.slug } : {})
        });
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
  joined.sort((a, b) => compare(a.from, b.from) || compare(a.label, b.label) || compare(a.to, b.to) || compare(a.toSymbol ?? "", b.toSymbol ?? "") || compare(a.fromSymbol ?? "", b.fromSymbol ?? ""));
  unjoined.sort((a, b) => compare(a.file, b.file) || compare(a.label, b.label) || compare(a.opening ?? "", b.opening ?? ""));
  return {
    root: config.root,
    files: sorted,
    scans: facts,
    ...(joined.length > 0 ? { joined } : {}),
    ...(unjoined.length > 0 ? { unjoined } : {}),
    ...(scanHash !== undefined ? { scanHash } : {})
  };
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
