/**
 * Where a board meets the graph.
 *
 * @remarks
 * A board names things and where their docs come from; the graph holds every
 * doc of the workspace. This module joins them: which files each thing has,
 * the doors it serves, what it stands on, the wires between things that the
 * file-level edges imply, the declared connections as wires of their own, and
 * what the join found wanting. A wire is what Structurizr calls an implied
 * relationship: an edge between files of two things is a wire between the
 * things, grouped by the door it lands on and the basis it was observed with.
 * Nothing here reads the file system, so a host that holds a board and a
 * graph can draw the board wherever it runs.
 *
 * @module
 */

import { isDocumentArchetype } from "../config/liveDocumentationConfig";
import { doorLandedOn, safeBoardLinks, symbolDoors, type Board, type BoardIssue, type BoardLink, type Door, type Thing } from "./board";
import type { EstateGraph } from "./estateGraph";
import type { EdgeBasis, GraphEdge, GraphFile, LiveDocGraph } from "./graph";
import { namedIn, PackagesUnder } from "./packageNames";
import { under } from "./pathfind";
import { resolveStories, type ToldStory } from "./story";

// ============================================================================
// The model
// ============================================================================

/** How a wire is known: the basis of the edges it stands for, or `declared` for a connection a person wrote. */
export type WireBasis = "source" | "contract" | "configuration" | "declared";

/** A door a wire lands on; the kind is absent when a declared connection names a door nothing serves. */
export interface WireDoor {
  name: string;
  kind?: string;
}

/** One reference behind a wire. File paths and symbol anchors must remain distinct at both ends. */
export interface WireLine extends Pick<GraphEdge, "kind" | "label" | "toSymbol" | "parameter" | "typeOnly" | "basis"> {
  from: string;
  to: string;
  /** Only present when the source identifies which row uses the target. */
  fromSymbol?: string;
}

/** A dependency between files in the scan. The board and both maps identify its rows in the same way. */
export function wireLine(from: string, edge: GraphEdge): WireLine | undefined {
  if (edge.to === undefined) return undefined;
  const line: WireLine = { from, to: edge.to, label: edge.label, kind: edge.kind };
  if (edge.from !== undefined) line.fromSymbol = edge.from;
  if (edge.toSymbol !== undefined) line.toSymbol = edge.toSymbol;
  if (edge.parameter !== undefined) line.parameter = edge.parameter;
  if (edge.typeOnly) line.typeOnly = true;
  if (edge.basis) line.basis = edge.basis;
  return line;
}

/** One wire between two things. */
export interface Wire {
  from: string;
  to: string;
  door?: WireDoor;
  basis: WireBasis;
  /** At least one end of each reference here belongs to tests or a contained sample. */
  incidental?: true;
  /** How many file-level edges the wire stands for; one for a declared connection. */
  edges: number;
  /** The file-level edges behind the wire; empty for a declared connection. */
  lines: WireLine[];
  /** A dependency explicitly declared by the author. */
  dependency?: true;
  /** The technology a declared connection names. */
  over?: string;
  /** The author says it is not built yet. */
  proposed?: true;
}

/** Something a thing stands on that lives outside it: what a manifest names and no doc answers to. */
export interface StandsOn {
  /** The label as the manifest's doc writes it, `name@version` for a package. */
  label: string;
  /** The manifest file that names it. */
  manifest: string;
}

/** A ghost: what files of a thing name and nothing on the board serves, a route, an address or a database object, with the basis it was named under. */
export interface Ghost {
  /** The name as the doc writes it. */
  label: string;
  basis: EdgeBasis;
  /**
   * The kind of opening it names, as its line says (`KEPT_NAME_KINDS` in `openings.ts`): a route, a service contract, a
   * procedure, a database object. Absent on a line of the old form, which says none. One name kept as two kinds is two ghosts.
   */
  opening?: string;
  /** The files that name it, sorted. */
  files: string[];
}

/** A door a thing serves, with the file whose doc publishes it; no file when the board declares the door. */
export interface ServedDoor extends Door {
  file?: string;
}

/** Findings from the files, separated by their role in the system. */
export interface BoardEvidence {
  /** The doors the docs say the thing serves, each with its file, including the board declarations on the exterior. */
  doors: ServedDoor[];
  /** The packages its files name, wherever the manifest lies that asks for them, and those its own manifests ask for and no file names (`PackagesUnder`). */
  standsOn: StandsOn[];
  /** What its files name under a basis that nothing on the board serves, one ghost per name and basis. */
  ghosts: Ghost[];
}

/** A thing of the board with what the graph says about it. */
export interface BoardThing extends BoardEvidence {
  thing: Thing;
  /** The workspace-relative folder `From` resolved to, when it stays inside the workspace. */
  folder?: string;
  /** The files of the graph under that folder, minus those under a thing nested inside it, sorted. */
  files: string[];
  /** Safe external web links authored for this thing on the board (`http://` and `https://` only). */
  links?: BoardLink[];
  /** Evidence inside tests and samples. Files stay available for exploration and keep all actual references. */
  incidental?: BoardEvidence;
}

/** A board joined to the graph. */
export interface BoardGraph {
  things: BoardThing[];
  wires: Wire[];
  /** The board's stories, each step with what it stands on here; absent when the board tells none. */
  stories?: ToldStory[];
  /** What the join found wanting: a `From` with no docs, a declared door nothing serves, a step that stands on nothing. Reports, not refusals. */
  issues: BoardIssue[];
}

// ============================================================================
// The join
// ============================================================================

/**
 * Joins a board to the graph of the workspace it sits in.
 *
 * @param board - The parsed board.
 * @param graph - The graph derived from the workspace's docs.
 * @param boardPath - Workspace-relative path of the board file, with forward slashes. `From` paths resolve against its folder.
 * @param sampleRoots - Folders of examples. A piece in an example describes that example as a system in its own right.
 */
export function deriveBoardGraph(board: Board, graph: LiveDocGraph, boardPath: string, sampleRoots: readonly string[] = []): BoardGraph {
  const issues: BoardIssue[] = [];

  const things: BoardThing[] = board.things.map((thing) => {
    const links = safeBoardLinks(thing.links);
    const entry: BoardThing = {
      thing,
      files: [],
      doors: [],
      standsOn: [],
      ghosts: [],
      ...(links.length > 0 ? { links } : {})
    };
    if (thing.from !== undefined) {
      const folder = folderOf(thing.from, boardPath);
      if (folder === undefined) {
        issues.push({ message: `${thing.name} comes from ${thing.from}, which is outside the workspace` });
      } else {
        entry.folder = folder;
      }
    }
    return entry;
  });

  // A file belongs to the thing with the longest folder that contains it, so a thing nested inside another keeps its own files.
  const owners = things.filter((entry) => entry.folder !== undefined).sort((a, b) => b.folder!.length - a.folder!.length);
  const ownerOf = new Map<string, BoardThing>();
  const incidental = new Set<string>();
  for (const codePath of Object.keys(graph.files)) {
    const owner = owners.find((entry) => under(codePath, entry.folder!));
    if (owner) {
      owner.files.push(codePath);
      ownerOf.set(codePath, owner);
    }
  }
  for (const entry of things) {
    entry.files.sort();
    if (entry.folder !== undefined && entry.files.length === 0) {
      issues.push({ message: `${entry.thing.name} has no docs under ${entry.folder || "."}` });
    }
    const samples = sampleRoots.filter(root => root !== "." && !under(entry.folder ?? "", root));
    const inside: string[] = [], outside: string[] = [];
    for (const codePath of entry.files) {
      if (graph.files[codePath].archetype === "test" || samples.some(root => under(codePath, root))) {
        inside.push(codePath);
        incidental.add(codePath);
      } else {
        outside.push(codePath);
      }
    }
    Object.assign(entry, evidence(outside, graph, entry.thing.serves));
    if (inside.length) {
      const found = evidence(inside, graph);
      if (found.doors.length || found.ghosts.length) entry.incidental = found;
    }
  }

  const numbers = new Map(things.map((entry, i) => [entry, i])), packages = new PackagesUnder((codePath) => {
    const owner = ownerOf.get(codePath);
    return owner && `${numbers.get(owner)!} ${incidental.has(codePath) ? "aside" : "own"}`;
  });
  packages.turn(Object.entries(graph.files).map(([codePath, file]) => [codePath, namedIn(file)]));
  things.forEach((entry, i) => {
    const asked = (which: "own" | "aside"): StandsOn[] => [...packages.under(`${i} ${which}`).values()].map(({ label, manifest }) => ({ label, manifest }));
    entry.standsOn = asked("own");
    const aside = asked("aside");
    if (aside.length) entry.incidental = { doors: [], ghosts: [], ...entry.incidental, standsOn: aside };
  });

  const wires = new Map<string, Wire>();
  for (const entry of things) {
    for (const codePath of entry.files) {
      if (isDocumentArchetype(graph.files[codePath])) {
        continue;
      }
      for (const edge of graph.files[codePath].edges) {
        if (edge.to === undefined || isDocumentArchetype(graph.files[edge.to])) {
          continue;
        }
        const target = ownerOf.get(edge.to);
        if (!target || target === entry) {
          continue;
        }
        const door = edge.toSymbol && !incidental.has(edge.to) ? doorNamed(graph.files[edge.to], edge.toSymbol, edge.label, target.doors) : undefined;
        const basis: WireBasis = edge.basis ?? "source";
        const example = incidental.has(codePath) || incidental.has(edge.to);
        const key = [entry.thing.name, target.thing.name, door?.kind ?? "", door?.name ?? "", basis, example].join("\u0000");
        const line = wireLine(codePath, edge)!;
        const wire = wires.get(key);
        if (wire) {
          wire.edges += 1;
          wire.lines.push(line);
        } else {
          wires.set(key, { from: entry.thing.name, to: target.thing.name, ...(door ? { door } : {}), ...(example ? { incidental: true } : {}), basis, edges: 1, lines: [line] });
        }
      }
    }
  }
  for (const connection of board.connections) {
    const target = things.find((entry) => entry.thing.name === connection.to);
    let door: WireDoor | undefined;
    if (connection.door !== undefined) {
      const served = target?.doors.find((candidate) => candidate.name === connection.door);
      door = served ? { name: served.name, kind: served.kind } : { name: connection.door };
      if (!served) {
        issues.push({ message: `${connection.from} to ${connection.to}.${connection.door}: ${connection.to} serves no such door` });
      }
    }
    const wire: Wire = { from: connection.from, to: connection.to, ...(door ? { door } : {}), basis: "declared", edges: 1, lines: [] };
    if (connection.over !== undefined) {
      wire.over = connection.over;
    }
    if (connection.dependency) wire.dependency = true;
    if (connection.proposed) wire.proposed = true;
    wires.set(declaredWireId(wire), wire);
  }

  // A name the join of several scans left to none, two or more files of other scans serving it: said, as a reader says
  // within one scan what it leaves unlinked for the same rule (`EstateGraph.unjoined`). Its ghost stays on the board.
  for (const unjoined of (graph as EstateGraph).unjoined ?? []) {
    issues.push({ message: `${unjoined.file} names ${unjoined.label}${unjoined.opening ? ` (${unjoined.opening})` : ""}, which ${unjoined.candidates.length} files of other scans serve (${unjoined.candidates.join(", ")}): joined to none` });
  }

  const sorted = [...wires.values()].sort(compareWires);
  if (!board.stories) return { things, wires: sorted, issues };
  const stories = resolveStories(board, things, sorted, graph, (path) => folderOf(path, boardPath));
  for (const story of stories) {
    story.steps.forEach((step, index) => {
      if (step.fault !== undefined) issues.push({ message: `step ${index + 1} of ${story.title}: ${step.fault}` });
    });
  }
  return { things, wires: sorted, stories, issues };
}

/** The same scan evidence can describe a system or its examples. Only the former supplies its outside face. */
function evidence(files: readonly string[], graph: LiveDocGraph, declarations?: readonly Door[]): BoardEvidence {
  const doors: ServedDoor[] = [];
  /** Distinct code-backed doors by `(kind, name, file)` so multiple files serving the same route are all preserved. */
  const seenCodeDoors = new Set<string>();
  /** `(kind, name)` pairs already backed by at least one code file or declaration, preventing duplicate declared-only rows. */
  const seenDoorKeys = new Set<string>();
  const addCodeDoor = (door: Door, file: string): void => {
    const key = `${door.kind}\u0000${door.name}`;
    const fileKey = `${key}\u0000${file}`;
    if (!seenCodeDoors.has(fileKey)) {
      seenCodeDoors.add(fileKey);
      seenDoorKeys.add(key);
      doors.push({ ...door, file });
    }
  };
  const addDeclaredDoor = (door: Door): void => {
    const key = `${door.kind}\u0000${door.name}`;
    if (!seenDoorKeys.has(key)) {
      seenDoorKeys.add(key);
      doors.push({ ...door });
    }
  };
  const ghosts = new Map<string, Ghost>();
  for (const codePath of files) {
    const file = graph.files[codePath];
    for (const door of doorsOf(file)) {
      addCodeDoor(door, codePath);
    }
    for (const edge of file.edges) {
      if (edge.to !== undefined || edge.leftOut || (edge.kind !== "import" && edge.kind !== "re-export")) {
        continue;
      }
      if (edge.basis !== undefined) {
        const key = `${edge.basis}\u0000${edge.label}\u0000${edge.opening ?? ""}`;
        const ghost = ghosts.get(key) ?? { label: edge.label, basis: edge.basis, ...(edge.opening ? { opening: edge.opening } : {}), files: [] };
        if (!ghost.files.includes(codePath)) {
          ghost.files.push(codePath);
        }
        ghosts.set(key, ghost);
      }
    }
  }
  for (const door of declarations ?? []) addDeclaredDoor(door);
  const sorted = [...ghosts.values()].sort((a, b) => compare(a.basis, b.basis) || compare(a.label, b.label) || compare(a.opening ?? "", b.opening ?? ""));
  return { doors, standsOn: [], ghosts: sorted };
}

/**
 * The workspace-relative folder a `From` line names, resolved against the board's folder;
 * undefined when it leaves the workspace.
 *
 * This is the spelling's half of the rule that a board reads nothing outside its workspace, the half a page and a
 * command line share: a `From` that climbs out with `..` names no folder, and neither does one written with a
 * backslash, which is a separator on Windows and would climb out there (`..\..\x`) while reading as one odd name
 * here. The disk's half, a folder that is itself a link to another place, is asked where the disk is read
 * (`graphFiles.ts`, since 2026-12-16).
 */
export function folderOf(from: string, boardPath: string): string | undefined {
  if (from.includes("\\")) return undefined;
  const folder = normalizePath(`${dirname(boardPath)}/${from}`);
  return folder.startsWith("../") || folder === ".." || folder.startsWith("/") ? undefined : folder;
}

/** The doors a file serves: each of its public symbols' ({@link symbolDoors}). */
export function doorsOf(file: GraphFile): Door[] {
  return file.symbols.flatMap(symbolDoors);
}

/**
 * The door a wire lands on, by the symbol its line names: the symbol's own door ({@link doorLandedOn}); else, for a
 * symbol that declares a contract (a WCF interface a proxy is joined to), the door of that name the target thing serves
 * elsewhere, as the service class an `.svc` hosts serves it.
 */
function doorNamed(file: GraphFile, slug: string, label: string, served: readonly Door[]): WireDoor | undefined {
  const symbol = file.symbols.find((candidate) => candidate.slug === slug);
  if (!symbol) return undefined;
  const own = doorLandedOn(symbol, label);
  if (own) return own;
  const contract = (symbol.contracts ?? []).find((candidate) => served.some((door) => door.name === candidate.name && door.kind === candidate.kind));
  return contract ? { name: contract.name, kind: contract.kind } : undefined;
}

/** A declaration and its shared pin identify exactly what the author wrote. Door and transport are free text. */
export function declaredWireId(wire: Wire): string {
  return `${wire.from}>${wire.to}:${JSON.stringify([wire.dependency ? "depends on" : "to", wire.door?.name, wire.over])}`;
}

function compareWires(a: Wire, b: Wire): number {
  return compare(a.from, b.from) || compare(a.to, b.to) || compare(a.door?.name ?? "", b.door?.name ?? "")
    || compare(a.basis, b.basis) || Number(!!a.incidental) - Number(!!b.incidental)
    || Number(!!a.dependency) - Number(!!b.dependency) || compare(a.over ?? "", b.over ?? "");
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function dirname(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "." : path.slice(0, slash);
}

/** Collapses `.` and `..` segments of a forward-slash path, keeping a leading `..` that escapes the start. */
function normalizePath(path: string): string {
  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === ".." && segments.length > 0 && segments[segments.length - 1] !== "..") {
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return `${path.startsWith("/") ? "/" : ""}${segments.join("/")}`;
}
