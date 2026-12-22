/**
 * Discloses the files, directories, and references visible in a 2D Local Map
 * scope (subject neighborhood, pins, opened directories, or explicit path) and
 * ranks them into left-to-right dependency columns.
 *
 * Pure graph model: breaks cycles into candidate orders without collapsing
 * members into one column, folds oversized hub neighborhoods past `HUB_LIMIT`
 * into counted closed folders, and separates disclosure from start ordering.
 */

import { UNSUPPORTED_ARCHETYPE } from "@live-documentation/engine/config/liveDocumentationConfig";

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { filePathOf } from "../../graph-helpers";
import { readingFiles, type ReadingChoice } from "../../reading-state";
import type { SymbolOrder } from "../../types";
import { fileShares, marbleCounts } from "../forceGraphAppearance";
import { getVisibleConnections, retainFile, type PinSet } from "../pin-state";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { rankAnchoredColumns } from "./anchored-ranking";
import { orderBranches, type BranchOrder, type ForwardReference, type OrderInput } from "./branch-order";
import type { ClosedContents, ClosedFile, NestedContents } from "./closed-looks";
import { constrainedFewestReturnsOrder, cycleCandidates } from "./cycle-order";
import { parentDirectory } from "./directory-bands";
import { computeDirectoryConduits, conduitKey, visibleDirectoryConduits, type DirectoryConduit } from "./directory-conduits";
import { balanceRanks, flowColumns, linksOf, NOMINAL_BOX, NOMINAL_CARD, NOMINAL_LABEL, pairLines, type FlowInput, type FlowShape, type ItemSize, type UndrawnLink } from "./directory-flow";
import { directoryState, NO_OPEN_DIRECTORIES, under, type OpenDirectories } from "./directory-state";
import { rankByNetworkSimplex, type Constraint } from "./network-simplex";
import type { PathResult } from "./state";
import { buildSelfLoopEdges, pathSteps } from "./subgraph-builder";
import type { LocalEdge, LocalSubgraph } from "./types";
import { NODE_HUB, referencesOf } from "./wire-gathering";

/** A disclosed exploration, with every connection between its retained files. */
export interface BranchGraph {
  subgraph: LocalSubgraph;
  /** The files of each column, left to right, each column top to bottom in the chosen order. */
  columns: ExplorerNodePayload[][];
  hiddenConnections: Map<string, number>;
  relevantSymbols: Map<string, Set<string>>;
  /** The keys of the references that read against the columns: each cycle's feedback, drawn as stubs. */
  back: Set<string>;
  /** The rows each card shows, top to bottom, in the chosen symbol order; Internals last. */
  rows: Map<string, string[]>;
  /** The bands, lanes and crossings of the chosen order. */
  order: BranchOrder;
  /** Whether the picture's opened directories stand in flow order, with pair lines (the directory flow trial, 2026-11-12). */
  flow?: boolean;
  /** Whether nothing is asked, so that the cards stand by folder with no wire at rest. */
  structure?: boolean;
  /** How many pairs of shown files are joined by a connection the picture does not draw; Show connections counts them. */
  unshownConnections: number;
  /** Those undrawn pairs, drawn for a card while it is pointed at. */
  unshownPairs: readonly LocalEdge[];
  /** The exploration's {@link Exploration.foldedAround}. */
  foldedAround?: ReadonlySet<string>;
  /** Ranked closed-directory conduits participating in Flow ordering and lane reservation. */
  conduits?: readonly DirectoryConduit[];
  /** Keys of cyclic closed-directory conduits reversed by Flow ranking (`conduitKey`). */
  conduitBack?: ReadonlySet<string>;
}

/** The ranking of retained files into columns, and the references the ranking reads backward. */
export interface BranchRanking {
  columns: ExplorerNodePayload[][];
  back: Set<string>;
  /** Each cycle of the picture and the orders its files may stand in, the greedy order first (`cycleCandidates`). */
  cycles: CycleOffer[];
}

/** A cycle of files and the orders the ranking offers for it, each a list of its files, left to right. */
export interface CycleOffer {
  /** The cycle's files and the references among them, which names the cycle wherever it appears. */
  key: string;
  candidates: string[][];
  /** The order the cycle stands in: the one given for it, else the greedy order. */
  order: string[];
}

/** The ranking's dials. */
export interface RankingOptions {
  /**
   * How strongly every file is pulled toward the last column, against the cost of the spans: zero ranks by the fewest
   * column spans alone; a weight above every pair's stands each file as far right as its consumers allow, which is the
   * longest-chain ranking the Local Map had before 2026-10-06.
   */
  pull?: number;
  /** Which column a file takes when several cost the same: the one with the fewest other cards (the rightmost among equals), the rightmost, or the leftmost. */
  tie?: "fewest" | "right" | "left";
  /**
   * The order each cycle's files stand in, by the cycle's key, one of its offered candidates; a cycle not named, or named
   * with an order of other files, stands in the greedy order. The continuing search tries the others (`cycle-trials`,
   * 2026-11-16).
   */
  orders?: ReadonlyMap<string, readonly string[]>;
  /**
   * Base column indices of already-placed files (an opened directory's unpinned Flow ranking) to hold steady: anchored
   * files keep their column grouping and strict relative order unless a forward-DAG conflict forces detaching a
   * minimum-size conflicting subset (Flow Option C, 2026-11-24).
   */
  anchors?: ReadonlyMap<string, number>;
  /** Where disconnected components align horizontally: "right" (default, chains end together) or "left" (used by Flow Ancestors "local"). */
  alignComponents?: "right" | "left";
  /** Additional node IDs (such as document-only closed folders) placed alongside code columns without perturbing code DAG ranks. */
  docNodeIds?: ReadonlySet<string>;
}

/** Where the order step begins and how long it looks. */
export interface OrderOptions {
  /** How many left-and-right sweeps the ordering tries; four when omitted. */
  sweeps?: number;
  /** A seed for a shuffled starting order of each column; the ranking's order when omitted. */
  seed?: number;
  /** A starting order of each column, as a previous picture stood its files; it outranks the seed. */
  start?: readonly (readonly string[])[];
}

/** The dials of the layout's first two steps. */
export interface BranchOptions {
  /** An explicit path restricts the picture to its files and forward references between adjacent hops. */
  path?: PathResult;
  /** How a card's rows stand; the layout's own order when omitted. */
  symbolOrder?: SymbolOrder;
  ranking?: RankingOptions;
  order?: OrderOptions;
  /**
   * How many levels of directory below the retained files' common directory are membranes: files deeper belong to the
   * membrane at that level, so that at zero no directory shapes the order or the placement and the cards interleave
   * freely; null, the default, keeps every level. A lever of the layout lab (2026-10-07).
   */
  membraneDepth?: number | null;
  /**
   * The directories the person has opened: every file directly inside one joins the picture as a compact, unwired card
   * unless it is retained, and every immediate subdirectory neither opened nor encasing joins as a closed box
   * (the owner's grammar, 2026-10-08).
   */
  openDirectories?: OpenDirectories;
  /** Explicit reading keeps those files available without disclosing their neighbors or changing pins. */
  reading?: readonly ReadingChoice[];
  /**
   * The directory flow trial (2026-11-12), beside the grid: given, every pair of file cards on screen where one uses the
   * other, and which no wire between symbols joins, is joined by one line between their hubs; the files of an opened
   * directory stand in the ranking's columns with the retained files, a file left of the files that use it; its closed
   * boxes head its columns; and its files that no line joins stand together after its last column. How many rows the
   * boxes take, how many columns the line-less files take and how a tall rank wraps are the price's to choose
   * (`arrangeExploration`, 2026-11-13). Omitted or false, the grid.
   */
  directoryFlow?: boolean;
  /**
   * What is pinned is what is drawn (2026-12-22): the wires are the pins' own, to and from the files and folded folders
   * they reach. What joins two files a pin brought in is counted in `unshownPairs`, for Show connections and the pointer.
   */
  onlyPinned?: boolean;
  /**
   * Nothing is asked: the opened folder's files and closed boxes stand in a calm grid inside its outline with no wire,
   * and every pair among them is kept in `unshownPairs` for Show connections' count and the wires a pointer draws.
   */
  structure?: boolean;
  /**
   * A pin on a file that many use (the hub trial, 2026-12-03): given, once the files joined to what the picture holds
   * unasked number more than `limit`, they are drawn as a file explorer collapsed around the pin would show them
   * ({@link foldHub}); omitted, every joined file is a card, as before.
   */
  hub?: HubOptions;
}

/**
 * Performance-backed ceiling for unasked connected cards when pinning a hub (updated 2026-12-06 from the arbitrary
 * `16` cap of 2026-12-04): measured on `dbatools` (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
 * pin-on-a-hub/README.md`) where 22–52 cards lay out in 0.9–1.4 s (and faster after inversion crossing counts and
 * simplex caching) while multi-second freezes begin past ~90–223 cards (3.8–6.6 s; 24.7 s at 706; 246.8 s on DNN
 * `Globals.cs`). At 48, ordinary 20–48 connection files render directly as cards without forcing users to dig through
 * closed folders, while true giant hubs still fold smoothly and instantaneously.
 */
export const HUB_LIMIT = 48;

/**
 * Direct-file ceiling for instant one-click folder unfolding: clicking a folded folder's connected control with at most
 * this many direct connected files unfolds them onto the map immediately, even past {@link HUB_LIMIT}; folders with
 * more direct connected files (e.g. a 120–706 file flat folder) open a connected-files picker with a clear "Show all N
 * connected cards" confirmation button so every visible control works and never freezes the browser unwarned.
 */
export const EXPLICIT_UNFOLD_DIRECT_LIMIT = 96;

/** The hub trial's dials: the most joined files drawn as cards unasked, and the directories whose joined files the person asked for. */
export interface HubOptions {
  /** N: the most joined files the picture draws as cards unasked, spent nearest the pin first, a directory all or none; {@link HUB_LIMIT} when not given. */
  limit?: number;
  /** The directories whose joined files the person asked for by pressing a closed directory's counts: their own budget of N each. */
  openConnected?: ReadonlySet<string>;
}

/** How many files under a closed directory are joined to the pins: those that use a pinned file, and those a pinned file uses. */
export interface JoinedCounts {
  /** Files that use a pinned file: the using side's colour. */
  users: number;
  /** Files a pinned file uses: the offering side's colour. */
  used: number;
}

/** A closed directory drawn as a box: a pseudo-node with no symbols, standing in for everything under it. */
export interface ClosedDirectory {
  path: string;
  name: string;
  /** The files under it, at any depth. */
  files: number;
  /** Its immediate subdirectories. */
  directories: number;
  /**
   * What the skin with cells draws (2026-11-13; by kind and one level deeper since 2026-11-15, with each file's name
   * since 2026-11-16): the name and kind of each file directly in it, and each directory inside it the same, and each
   * directory inside those, over the files the picture shows. A file's kind is its archetype, which the 3D map colours
   * its sphere by; its name is what its cell says on hover.
   */
  contents?: ClosedContents;
  /** Under the hub trial, how many of the files under it are joined to the pins, by side; absent where none is or the trial is off. */
  joined?: JoinedCounts;
  /** How many folded connected files stand directly inside this directory (not deeper subdirectories). */
  directJoined?: number;
  /** Sorted paths of folded connected files standing directly inside this directory, for picker/confirmation when large. */
  joinedFiles?: readonly string[];
}

/** A drawn directory's state and what it does not draw: its own files, and its immediate subdirectories, not in the picture. */
export interface DirectoryDisclosure {
  state: "encasing" | "open";
  hiddenFiles: number;
  hiddenDirectories: number;
  /**
   * The same files and directories, which the handle's cells draw in place of the count (the Hidden Files trial,
   * 2026-11-17): each by its path, in the count's own order, and as a closed directory's skin draws it, a file as its
   * cell and a directory as a small skin around its own files' cells. The count is the length of these lists.
   */
  hidden: HiddenContents;
  /**
   * Under Pin That Many Use, where the person asked for this directory's connected part by pressing its count: how many
   * of the files under it are connected to the pins, by side, which its handle counts again as the press that folds the
   * part back (2026-12-04). Absent otherwise.
   */
  asked?: JoinedCounts;
}

/** What a drawn directory does not draw: each file's and each directory's path, and the cells and skins that stand for them, index for index. */
export interface HiddenContents {
  files: string[];
  directories: string[];
  contents: ClosedContents;
  /** Under the hub trial, how many of its undrawn files under it are joined to the pins, by side, as a closed directory counts them. */
  joined?: JoinedCounts;
  /** How many folded connected files stand directly inside this directory. */
  directJoined?: number;
  /** Sorted paths of folded connected files standing directly inside this directory, for picker/confirmation when large. */
  joinedFiles?: readonly string[];
  /** For the scan root (`""`), counts of connected files currently unfolded via `openConnected`, so its bar can fold them back. */
  asked?: JoinedCounts;
}

/**
 * A disclosed exploration before its order: the retained files and the references between them, ranked into columns,
 * with everything the order step takes but its start, so that the order step can be run from several starts.
 */
export interface Exploration {
  subgraph: LocalSubgraph;
  ranking: BranchRanking;
  hiddenConnections: Map<string, number>;
  relevantSymbols: Map<string, Set<string>>;
  /**
   * The files drawn compact because their directory is open. In the grid they are unwired and their references are
   * hidden connections; under the directory flow trial a pair line joins each to every card on screen it uses or serves.
   */
  members: Set<string>;
  /** The closed directories drawn as boxes, by path. */
  closed: Map<string, ClosedDirectory>;
  /**
   * The scan root's own files the picture does not draw as cards though their directory is shown, as a directory's
   * handle lists what it does not draw; null when there are none: its unsupported files with Show Unsupported Files unticked, and
   * under the hub trial its files joined to a pin that the budget leaves among its cells. The root has no handle, so the
   * picture draws them on its own line at its head ({@link rootUnsupportedNode}), as cells with their count, never as a box.
   */
  rootUnsupported: HiddenContents | null;
  /** Whether the picture's opened directories stand in flow order, with pair lines (the directory flow trial, 2026-11-12). */
  flow: boolean;
  /** Whether nothing is asked, so that the cards stand by folder with no wire at rest. */
  structure: boolean;
  /** How many pairs of shown files are joined by a connection the picture does not draw; Show connections counts them. */
  unshownConnections: number;
  /** Those undrawn pairs, drawn for a card while it is pointed at. */
  unshownPairs: readonly LocalEdge[];
  /**
   * In flow order, what the columns are laid out from, so that the page can lay the same exploration out in another shape
   * ({@link arrangeExploration}) and let the price choose; the columns given are the narrowest shape's.
   */
  arrangement?: FlowInput;
  /**
   * In a picture of what the pins touch, what its columns are laid out from, so that the page can wrap a tall rank by
   * the cards' measured sizes ({@link repackExploration}); the columns given have none wrapped.
   */
  pinned?: FlowInput;
  /** Every directory the picture may draw as a membrane, by path: its state and what it hides. */
  directories: Map<string, DirectoryDisclosure>;
  /**
   * Under the hub trial, the files joined to the pins that the picture does not draw as cards (each counted in a closed
   * directory's box or among a drawn directory's cells), so that their cells can be told from the rest; empty otherwise.
   */
  joinedUndrawn: ReadonlySet<string>;
  /**
   * Under the hub trial, the files the picture folded around (the subject landed on, the pins and the files read), whose
   * conduits to the closed folders stand at rest; absent otherwise.
   */
  foldedAround?: ReadonlySet<string>;
  /** Ranked closed-directory conduits participating in Flow ordering and lane reservation. */
  conduits?: readonly DirectoryConduit[];
  /** Keys of cyclic closed-directory conduits reversed by Flow ranking (`conduitKey`). */
  conduitBack?: ReadonlySet<string>;
  /** What the order step takes, its sweeps and start apart. */
  order: Omit<OrderInput, "sweeps" | "seed" | "start">;
}

/** The archetype a closed directory's pseudo-node carries, which no file has. */
const DIRECTORY_ARCHETYPE = "directory";

/** A closed directory as a node of the picture: its path for an id, no symbols, no references. */
export function closedDirectoryNode(closed: ClosedDirectory): ExplorerNodePayload {
  return { id: closed.path, name: closed.name, codePath: closed.path, codeRelativePath: closed.path,
    archetype: DIRECTORY_ARCHETYPE, dependencies: [], dependents: [], missingDependencies: [], publicSymbols: [] };
}

/** Whether a node of the picture is a closed directory's box rather than a file's card. */
export const isClosedDirectory = (node: ExplorerNodePayload): boolean => node.archetype === DIRECTORY_ARCHETYPE;

/** The kind a file no reader read takes as a cell: no kind's colour, sunk (local.css). */
export const UNSUPPORTED_KIND = UNSUPPORTED_ARCHETYPE;

/** The archetype of the scan root's line for its undrawn files at the picture's head, which no file has. */
const ROOT_UNSUPPORTED_ARCHETYPE = "root-unsupported";

/**
 * The scan root's line for its own files the picture does not draw: a node of the picture so that the layout stands it
 * at the picture's head, named, as a drawn directory's handle heads its own and carries its cells, drawn as cells with
 * their count and never as a box. It stood at the picture's foot until 2026-12-04, where a stranger could not tell whose
 * its files were ("Neither version tells me plainly which folder those files are in"); the head, tried beside it on
 * 2026-12-03, is the one form since the owner's "Agreed that at the head of the local map is preferable". Its id is no
 * path a scan can hold: the character it begins with is an invisible separator, which no file name begins with.
 */
export function rootUnsupportedNode(): ExplorerNodePayload {
  const id = "⁣unsupported";
  return { id, name: id, codePath: id, codeRelativePath: id,
    archetype: ROOT_UNSUPPORTED_ARCHETYPE, dependencies: [], dependents: [], missingDependencies: [], publicSymbols: [] };
}

/** Whether a node of the picture is the scan root's line for its undrawn files. */
export const isRootUnsupported = (node: ExplorerNodePayload): boolean => node.archetype === ROOT_UNSUPPORTED_ARCHETYPE;

/** What {@link foldHub} reads: the files retained so far, the pinned ones among them, the links, and the trial's dials. */
export interface HubInput {
  retained: ReadonlySet<string>;
  pinned: ReadonlySet<string>;
  links: readonly { source: string; target: string }[];
  opened: OpenDirectories;
  limit: number;
  openConnected: ReadonlySet<string>;
  directoryOf: (file: string) => string;
}

/**
 * What a hub's fold leaves: the joined files drawn as no card; each closed directory that counts some, with its counts
 * by side; and each drawn directory whose own joined files the budget left among its cells, with theirs.
 */
export interface HubFold {
  folded: Set<string>;
  boxes: Map<string, JoinedCounts>;
  cells: Map<string, JoinedCounts>;
  /** Each directory whose connected part the person asked for, with the connected files under it by side, drawn or not. */
  asked: Map<string, JoinedCounts>;
}

/**
 * A pin on a file that many use, as a file explorer collapsed around the pin would show it (the hub trial, 2026-12-03;
 * the owner of the idea, Turn 14: "I like this ... 0 hops was indeed MASSIVELY helpful in 3D"). While the files joined
 * to the pinned ones number at most N, nothing changes. Past N:
 * - The pins' own directories and their ancestors stay drawn as today, encasing the pins. Each directory beside that
 *   path holding joined files stands closed, at the highest level that does not hold a pin, counting its joined files by
 *   side ({@link JoinedCounts}); a directory holding none stays among its parent's cells, counted as today.
 * - The joined files directly in the pins' directories and their ancestors are drawn as cards from one budget of N,
 *   spent nearest a pin first (the deepest directory first, then each ancestor outward), a directory all or none: all its
 *   joined files are cards, or none is, and they stand among its cells. No subset by name (root's ruling, 2026-12-03).
 * - A directory whose joined files the person asked for (`openConnected`, a closed directory's counts pressed) is
 *   disclosed by the same rule one level down, with a budget of N of its own: its own joined files as cards while at
 *   most N, else among its cells; its subdirectories holding joined files closed, with their counts.
 * - A directory opened whole draws its connected files as cards, wired to the pins, as before the fold, and its other
 *   files as its compact members (2026-12-04: they had become members too, unwired, with their connected rows drawn).
 * Pure: the caller removes `folded` from what it retains and draws `boxes` closed.
 */
export function foldHub(input: HubInput): HubFold {
  const { retained, pinned, opened, limit, openConnected, directoryOf } = input;
  const joined = [...retained].filter(file => !pinned.has(file));
  const folded = new Set<string>(), boxes = new Map<string, JoinedCounts>(), cells = new Map<string, JoinedCounts>(), asked = new Map<string, JoinedCounts>();
  if (joined.length <= limit) return { folded, boxes, cells, asked };
  const ancestors = (directory: string): string[] => {
    const chain = [directory];
    for (let at = directory; at !== ""; ) chain.push(at = parentDirectory(at));
    return chain;
  };
  const pinPath = new Set([...pinned].flatMap(file => ancestors(directoryOf(file))));
  const disclosed = new Set([...pinPath, ...openConnected, ...opened]);
  // Which side each joined file stands on: it uses a pinned file, or a pinned file uses it (or both).
  const users = new Set<string>(), used = new Set<string>();
  for (const { source, target } of input.links) {
    if (pinned.has(target) && !pinned.has(source)) users.add(source);
    if (pinned.has(source) && !pinned.has(target)) used.add(target);
  }
  const own = new Map<string, string[]>();
  for (const file of joined) {
    const directory = directoryOf(file);
    // Every directory asked for that holds it counts it, so that its handle can fold the part back.
    for (const step of ancestors(directory)) if (openConnected.has(step)) count(asked, step, file);
    // A directory the person opened whole draws its connected files as cards, wired to the pins, as every card did.
    if (opened.has(directory)) continue;
    if (pinPath.has(directory) || openConnected.has(directory)) { (own.get(directory) ?? own.set(directory, []).get(directory)!).push(file); continue; }
    // The child, toward the file, of the deepest disclosed directory above it: the box that counts it.
    const chain = ancestors(directory);
    const at = chain.findIndex(step => disclosed.has(step));
    const box = chain[at - 1];
    folded.add(file);
    count(boxes, box, file);
  }
  // One budget for what the pin draws unasked, nearest a pin first. A directory the person explicitly asked for
  // (`openConnected`) always discloses its own direct connected files as cards (never silently throwing them back into
  // cells, which previously produced dead `opensNothing` badges). Its deeper connected subdirectories still stand closed
  // and counted until asked for in turn.
  const toCells = (directory: string, files: readonly string[]): void => {
    for (const file of files) { folded.add(file); count(cells, directory, file); }
  };
  const depth = (directory: string): number => directory === "" ? 0 : directory.split("/").length;
  let budget = limit;
  for (const directory of [...own.keys()].filter(key => pinPath.has(key) && !openConnected.has(key)).sort((a, b) => depth(b) - depth(a) || a.localeCompare(b))) {
    const files = own.get(directory)!;
    if (files.length <= budget) budget -= files.length;
    else toCells(directory, files);
  }
  return { folded, boxes, cells, asked };

  /** Counts one joined file on a directory, by the side it stands on. */
  function count(counts: Map<string, JoinedCounts>, directory: string, file: string): void {
    const at = counts.get(directory) ?? counts.set(directory, { users: 0, used: 0 }).get(directory)!;
    if (users.has(file)) at.users += 1;
    if (used.has(file)) at.used += 1;
  }
}

/** What every directory holds, from the graph's files: the files directly in it and its immediate subdirectories, each by path. */
export function directoryIndex(nodes: readonly ExplorerNodePayload[]): Map<string, { files: string[]; subdirectories: string[] }> {
  const index = new Map<string, { files: string[]; subdirectories: string[] }>();
  const entry = (directory: string): { files: string[]; subdirectories: string[] } =>
    index.get(directory) ?? index.set(directory, { files: [], subdirectories: [] }).get(directory)!;
  for (const node of nodes) {
    let child = parentDirectory(node.codeRelativePath);
    entry(child).files.push(node.id);
    while (child !== "") {
      const parent = parentDirectory(child);
      const siblings = entry(parent).subdirectories;
      if (!siblings.includes(child)) siblings.push(child);
      child = parent;
    }
  }
  for (const contents of index.values()) { contents.files.sort(); contents.subdirectories.sort(); }
  return index;
}

/**
 * The columns with every opened directory's unwired items laid in: the closed boxes and the compact files of an
 * opened directory fill a span of columns from an anchor, the first column of the party files under it, else its
 * nearest ancestor's, else the first column; as wide as the party files' span or the square root of the items'
 * count, whichever is more, item i in column anchor plus i modulo the width; columns past the party's are appended.
 * So a directory entered with nothing pinned is a grid about as wide as tall, and a directory opened beside pinned
 * files fills the room its own files already take.
 */
export function placeMembers(
  party: readonly (readonly string[])[],
  opened: OpenDirectories,
  itemsOf: (directory: string) => readonly string[],
  directoryOf: (id: string) => string
): string[][] {
  const columns = party.map(column => [...column]);
  const partyColumns = (directory: string): number[] =>
    party.flatMap((column, index) => (column.some(id => under(directoryOf(id), directory)) ? [index] : []));
  const anchorOf = (directory: string): number => {
    for (let current: string | null = directory; current !== null; current = current === "" ? null : parentDirectory(current)) {
      const held = partyColumns(current);
      if (held.length) return Math.min(...held);
    }
    return 0;
  };
  for (const directory of [...opened].sort()) {
    const items = itemsOf(directory);
    if (!items.length) continue;
    const held = partyColumns(directory);
    const span = held.length ? Math.max(...held) - Math.min(...held) + 1 : 0;
    const width = Math.max(span, Math.ceil(Math.sqrt(items.length)));
    const anchor = anchorOf(directory);
    items.forEach((item, index) => {
      const column = anchor + (index % width);
      while (columns.length <= column) columns.push([]);
      columns[column].push(item);
    });
  }
  return columns;
}

/** Default horizontal gutter (map px) between columns of a folder's grid (clear membrane gutters without wire lanes). */
export const STRUCTURE_COLUMN_GAP = 56;

/** Default screen-independent landscape aspect ratio (`width / height`) targeted by a folder grid's packing. */
export const STRUCTURE_TARGET_ASPECT = 1.5;

const STRUCTURE_ITEM_GAP = 24;
const STRUCTURE_BAND_GAP = 28;
const STRUCTURE_BAND_INSET = 13;
const STRUCTURE_LEAF_ASPECT = 1.25;
const STRUCTURE_BASE_CARD_HEIGHT = 96;
const STRUCTURE_ROW_HEIGHT = 28;

/** Deterministic geometry inputs for {@link packStructureColumns} (no viewport dimensions, so shared links match across screens). */
export interface StructurePackOptions {
  /** Measured or estimated `{ width, height }` for each card or closed folder box; defaults to {@link NOMINAL_CARD}. */
  sizeOf?: (id: string) => ItemSize;
  /** Target `width / height` aspect ratio for the packed atlas (defaults to {@link STRUCTURE_TARGET_ASPECT}). */
  targetAspect?: number;
  /** Column gutter in map px (defaults to {@link STRUCTURE_COLUMN_GAP}). */
  columnGap?: number;
  /** Vertical gap between stacked items in one column (defaults to `24`). */
  itemGap?: number;
  /** Vertical gap between stacked sibling bands sharing a column (defaults to `28`). */
  bandGap?: number;
  /** Padding plus border around each drawn directory membrane (defaults to `13`). */
  bandInset?: number;
  /** Label strip height above the leftmost segment of each drawn directory membrane (defaults to {@link NOMINAL_LABEL}). */
  labelHeight?: number;
}

interface StructureTrieNode {
  path: string;
  items: string[];
  children: Map<string, StructureTrieNode>;
  sumH: number;
  itemCount: number;
}

interface PackedUnit {
  widthCols: number;
  colHeights: number[];
  placements: Array<{ id: string; col: number }>;
}

function compareLex(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Deterministic fallback item size when DOM heights are not yet measured (distinguishes symbol-heavy cards from nominal ones). */
function estimateStructureItemSize(isClosed: boolean, rowCount: number): ItemSize {
  if (isClosed) return { width: NOMINAL_BOX.width, height: NOMINAL_BOX.height };
  return {
    width: NOMINAL_CARD.width,
    height: Math.max(NOMINAL_CARD.height, STRUCTURE_BASE_CARD_HEIGHT + rowCount * STRUCTURE_ROW_HEIGHT)
  };
}

/**
 * Assign one leaf directory's items across `width` columns in input order via greedy shortest-column placement so
 * tall cards never stack unnecessarily onto other tall cards while equal-height cards stay in left-to-right order.
 */
function fillLeafColumns(heights: readonly number[], width: number, itemGap: number): { cols: number[]; colHeights: number[]; maxH: number } {
  const colHeights = new Array<number>(width).fill(0);
  const cols = new Array<number>(heights.length);
  for (let i = 0; i < heights.length; i += 1) {
    let best = 0;
    for (let c = 1; c < width; c += 1) {
      if (colHeights[c] < colHeights[best]) best = c;
    }
    cols[i] = best;
    colHeights[best] += (colHeights[best] > 0 ? itemGap : 0) + heights[i];
  }
  let maxH = 0;
  for (const h of colHeights) if (h > maxH) maxH = h;
  return { cols, colHeights, maxH };
}

function chooseLeafWidth(
  heights: readonly number[],
  maxCols: number,
  colStep: number,
  columnGap: number,
  itemGap: number,
  headerPad: number,
  sidePad: number,
  targetAspect: number
): { width: number; cols: number[]; colHeights: number[] } {
  const limit = Math.max(1, Math.min(heights.length, maxCols));
  let best = fillLeafColumns(heights, 1, itemGap);
  let bestWidth = 1;
  let bestErr = Math.abs(Math.log(Math.max(1, colStep - columnGap + sidePad) / Math.max(1, best.maxH + headerPad) / targetAspect));
  let prevMinMaxH = best.maxH;
  for (let w = 2; w <= limit; w += 1) {
    const candidate = fillLeafColumns(heights, w, itemGap);
    // Skip wider spans that do not shrink the directory's height at all (avoids sprawling around one giant card).
    if (candidate.maxH >= prevMinMaxH) continue;
    prevMinMaxH = candidate.maxH;
    const gridW = Math.max(1, w * colStep - columnGap + sidePad);
    const gridH = Math.max(1, candidate.maxH + headerPad);
    const err = Math.abs(Math.log(gridW / gridH / targetAspect));
    if (err < bestErr) {
      bestErr = err;
      bestWidth = w;
      best = candidate;
    }
  }
  return { width: bestWidth, cols: best.cols, colHeights: best.colHeights };
}

/**
 * Deterministic hierarchical, height-aware skyline packer for the opened folders' grid.
 *
 * Groups directories into a lexicographically sorted trie so sibling folders and nested packages sit side-by-side in
 * disjoint column spans (reusing `computeDirectoryBands` and `planBranches` directly) against a fixed landscape target
 * aspect ratio (`~1.5`) instead of anchoring every directory at column `0` when `party` is empty. Uses measured or
 * estimated card heights so tall files widen into balanced columns while sibling order remains deterministic and calm
 * across incremental pins and folder opens.
 */
export function packStructureColumns(
  directories: OpenDirectories,
  itemsOf: (directory: string) => readonly string[],
  options: StructurePackOptions = {}
): string[][] {
  const sizeOf = options.sizeOf ?? (() => ({ width: NOMINAL_CARD.width, height: NOMINAL_CARD.height }));
  const targetAspect = Math.max(0.5, options.targetAspect ?? STRUCTURE_TARGET_ASPECT);
  const columnGap = options.columnGap ?? STRUCTURE_COLUMN_GAP;
  const itemGap = options.itemGap ?? STRUCTURE_ITEM_GAP;
  const bandGap = options.bandGap ?? STRUCTURE_BAND_GAP;
  const bandInset = options.bandInset ?? STRUCTURE_BAND_INSET;
  const labelHeight = options.labelHeight ?? NOMINAL_LABEL;
  const headerPad = labelHeight + 2 * bandInset;

  const makeNode = (path: string): StructureTrieNode => ({ path, items: [], children: new Map(), sumH: 0, itemCount: 0 });
  const root = makeNode("");
  const ensureNode = (dir: string): StructureTrieNode => {
    if (dir === "") return root;
    const parts = dir.split("/").filter(Boolean);
    let current = root;
    let built = "";
    for (const part of parts) {
      built = built ? `${built}/${part}` : part;
      let next = current.children.get(part);
      if (!next) {
        next = makeNode(built);
        current.children.set(part, next);
      }
      current = next;
    }
    return current;
  };

  const sizeCache = new Map<string, ItemSize>();
  const getSize = (id: string): ItemSize => {
    let cached = sizeCache.get(id);
    if (!cached) {
      const raw = sizeOf(id);
      cached = {
        width: Number.isFinite(raw.width) && raw.width > 0 ? raw.width : NOMINAL_CARD.width,
        height: Number.isFinite(raw.height) && raw.height > 0 ? raw.height : NOMINAL_CARD.height
      };
      sizeCache.set(id, cached);
    }
    return cached;
  };

  let totalWidth = 0;
  let totalItems = 0;
  let leafCount = 0;
  for (const directory of [...directories].sort(compareLex)) {
    const items = [...itemsOf(directory)];
    if (!items.length) continue;
    const node = ensureNode(directory);
    node.items = items;
    leafCount += 1;
    for (const id of items) {
      totalWidth += getSize(id).width;
      totalItems += 1;
    }
  }
  if (totalItems === 0) return [];

  const avgWidth = totalWidth / totalItems;
  const colStep = avgWidth + columnGap;

  const summarize = (node: StructureTrieNode): void => {
    let sumH = 0;
    let count = node.items.length;
    if (node.items.length > 0) {
      for (const id of node.items) sumH += getSize(id).height + itemGap;
      if (node.path !== "") sumH += headerPad + bandGap;
    }
    const childList = [...node.children.values()];
    for (const child of childList) {
      summarize(child);
      sumH += child.sumH;
      count += child.itemCount;
    }
    const childUnits = childList.length + (node.items.length > 0 ? 1 : 0);
    if (node.path !== "" && childUnits >= 2) sumH += headerPad + bandGap;
    node.sumH = sumH;
    node.itemCount = count;
  };
  summarize(root);

  const idealCols = (sumH: number, itemCount: number, aspect: number): number => {
    if (itemCount <= 1) return 1;
    const raw = Math.sqrt((aspect * sumH) / Math.max(1, colStep));
    return Math.max(1, Math.min(itemCount, Math.round(raw)));
  };

  const packLeaf = (items: readonly string[], budgetCols: number, hasHeader: boolean, aspect: number): PackedUnit => {
    const heights = items.map(id => getSize(id).height);
    const pad = hasHeader ? headerPad : 0;
    const sidePad = hasHeader ? 2 * bandInset : 0;
    const chosen = chooseLeafWidth(heights, budgetCols, colStep, columnGap, itemGap, pad, sidePad, aspect);
    const colHeights = chosen.colHeights.map((h, idx) => h + (hasHeader ? (idx === 0 ? headerPad : 2 * bandInset) : 0));
    return {
      widthCols: chosen.width,
      colHeights,
      placements: items.map((id, i) => ({ id, col: chosen.cols[i] }))
    };
  };

  const bestSpanFor = (skyline: readonly number[], width: number): { start: number; base: number } => {
    let bestStart = 0;
    let bestBase = Infinity;
    const maxStart = Math.max(0, skyline.length - width);
    for (let start = 0; start <= maxStart; start += 1) {
      let peak = 0;
      for (let j = 0; j < width; j += 1) {
        if (skyline[start + j] > peak) peak = skyline[start + j];
      }
      if (peak < bestBase) {
        bestBase = peak;
        bestStart = start;
      }
    }
    return { start: bestStart, base: Number.isFinite(bestBase) ? bestBase : 0 };
  };

  const packNode = (node: StructureTrieNode, budgetCols: number, isTopLevel: boolean): PackedUnit => {
    const safeBudget = Math.max(1, Math.min(budgetCols, node.itemCount));
    const sortedChildren = [...node.children.entries()]
      .sort(([a], [b]) => compareLex(a, b))
      .map(([, child]) => child);

    if (sortedChildren.length === 0) {
      return packLeaf(node.items, safeBudget, node.path !== "", isTopLevel && leafCount === 1 ? targetAspect : STRUCTURE_LEAF_ASPECT);
    }
    // Single-child pass-through mirrors `computeDirectoryBands` (no extra wrapper membrane or inset).
    if (sortedChildren.length === 1 && node.items.length === 0) {
      return packNode(sortedChildren[0], safeBudget, isTopLevel);
    }

    interface ChildUnit {
      isLeaf: boolean;
      sumH: number;
      itemCount: number;
      pack: (limit: number) => PackedUnit;
    }
    const isEffectiveLeaf = (candidate: StructureTrieNode): boolean => {
      let current = candidate;
      while (current.items.length === 0 && current.children.size === 1) {
        current = current.children.values().next().value!;
      }
      return current.children.size === 0;
    };
    const units: ChildUnit[] = sortedChildren.map(child => ({
      isLeaf: isEffectiveLeaf(child),
      sumH: child.sumH,
      itemCount: child.itemCount,
      pack: limit => packNode(child, limit, false)
    }));
    if (node.items.length > 0) {
      const looseSumH = node.items.reduce((acc, id) => acc + getSize(id).height + itemGap, 0);
      units.push({
        isLeaf: true,
        sumH: looseSumH,
        itemCount: node.items.length,
        pack: limit => packLeaf(node.items, limit, false, STRUCTURE_LEAF_ASPECT)
      });
    }

    const skyline = new Array<number>(safeBudget).fill(0);
    const placements: Array<{ id: string; col: number }> = [];
    let usedCols = 0;

    for (const unit of units) {
      // Leaf directories already pick their own height-balanced column span inside `chooseLeafWidth`; composite subtrees
      // target their own landscape share so one package does not claim the entire parent shelf before its siblings.
      const initialBudget = unit.isLeaf
        ? safeBudget
        : Math.min(safeBudget, idealCols(unit.sumH, unit.itemCount, STRUCTURE_LEAF_ASPECT));
      let packed = unit.pack(initialBudget);
      let span = bestSpanFor(skyline, packed.widthCols);

      // If a sibling is only slightly wider than an empty trailing strip at `y = 0`, gently narrow it into that strip
      // rather than leaving an unused right margin while stacking down onto the first shelf.
      const trailingEmpty = safeBudget - usedCols;
      if (span.base > 0 && trailingEmpty >= 1 && trailingEmpty < packed.widthCols && trailingEmpty >= Math.ceil(packed.widthCols * 0.6)) {
        const narrower = unit.pack(trailingEmpty);
        if (narrower.widthCols <= trailingEmpty) {
          packed = narrower;
          span = { start: usedCols, base: 0 };
        }
      }

      const base = span.base > 0 ? span.base + bandGap : 0;
      for (let j = 0; j < packed.widthCols; j += 1) {
        skyline[span.start + j] = base + packed.colHeights[j];
      }
      if (span.start + packed.widthCols > usedCols) usedCols = span.start + packed.widthCols;
      for (const entry of packed.placements) {
        placements.push({ id: entry.id, col: span.start + entry.col });
      }
    }

    const finalCols = Math.max(1, usedCols);
    const wrapped = node.path !== "";
    const colHeights = skyline.slice(0, finalCols).map((h, idx) => h + (wrapped ? (idx === 0 ? headerPad : 2 * bandInset) : 0));
    return { widthCols: finalCols, colHeights, placements };
  };

  const rootBudget = leafCount === 1 ? totalItems : Math.max(2, idealCols(root.sumH, totalItems, targetAspect));
  const packed = packNode(root, Math.min(totalItems, rootBudget), true);
  const columns: string[][] = Array.from({ length: packed.widthCols }, () => []);
  for (const entry of packed.placements) columns[entry.col].push(entry.id);
  return columns.filter(column => column.length > 0);
}

/** One reference's identity: its two files, its two symbols and its kind. */
export function edgeKey(edge: LocalEdge): string {
  return JSON.stringify([edge.sourceId, edge.targetId, edge.sourceSymbol, edge.targetSymbol, edge.kind]);
}

/**
 * Disclose the union of independent pins. Once both endpoints are present,
 * retain their relationship even when neither pin directly requested it.
 * Filters hide neighbors, but never the selected or explicitly pinned files.
 * The options set the layout's dials: the symbol order says how a card's rows
 * stand, by where their wires lead (the layout's choice), alphabetically, or as
 * the Live Doc lists them; the ranking's pull and tie rule and the order's
 * sweeps and start are the layout lab's levers. The exploration and its order
 * are two steps, `exploreBranches` and `orderExploration`, so that the order
 * step, the layout's one inexact step, can be run from several starts over
 * one exploration; this runs both once.
 */
export function buildBranches(
  center: ExplorerNodePayload | null,
  graph: ExplorerGraphPayload,
  pins: PinSet,
  include: (node: ExplorerNodePayload) => boolean,
  options: BranchOptions = {}
): BranchGraph {
  return orderExploration(exploreBranches(center, graph, pins, include, options), options.order);
}

/**
 * The exploration's first two steps: the retained files and references disclosed, the opened directories' contents
 * joined as compact files and closed boxes, and everything ranked into columns. The center, the file in focus, is
 * disclosed whole while it holds no pin of its own, so that pinning elsewhere expands the picture without losing
 * it (2026-10-15); a picture entered by directory has no center.
 */
export function exploreBranches(
  center: ExplorerNodePayload | null,
  graph: ExplorerGraphPayload,
  pins: PinSet,
  include: (node: ExplorerNodePayload) => boolean,
  options: Pick<BranchOptions, "symbolOrder" | "ranking" | "membraneDepth" | "openDirectories" | "path" | "reading" | "directoryFlow" | "onlyPinned" | "structure" | "hub"> = {}
): Exploration {
  const symbolOrder = options.symbolOrder ?? "layout";
  const id = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  const path = options.path;
  const readFiles = readingFiles(options.reading ?? []);
  const steps = path ? pathSteps(path, byId) : null;
  // An empty exploration is a browseable scan root, not a hidden directory pin.
  const rootLanding = !path && !center && !pins.entries.length && !options.openDirectories?.size && !readFiles.size;
  const opened = path ? NO_OPEN_DIRECTORIES : rootLanding ? new Set([""]) : options.openDirectories ?? NO_OPEN_DIRECTORIES;
  // A direct file link discloses its neighborhood without manufacturing persistent pins, and keeps it while pins
  // elsewhere grow the picture; the center's own pins, once it has any, say what of it is disclosed.
  const centerPinned = !!center && pins.entries.some(pin => pin.nodeId === center.id);
  const disclosure = path ? { entries: [] } : center && !centerPinned ? retainFile(pins, center.id) : pins;
  const retained = path ? new Set(steps ? path.nodeIds : [])
    : new Set([...(center ? [center.id] : []), ...pins.entries.map(pin => pin.nodeId), ...readFiles]);
  const relevantSymbols = new Map<string, Set<string>>();
  const remember = (nodeId: string, symbol?: string): void => {
    const rows = relevantSymbols.get(nodeId) ?? new Set<string>();
    rows.add(symbol === "*" ? "*" : normalizeSymbolIdentifier(symbol) ?? "__internals__");
    relevantSymbols.set(nodeId, rows);
  };
  for (const pin of disclosure.entries) remember(pin.nodeId, pin.symbol);
  // At rest the picture draws only what the pins ask about: their own connections. Those among the files a pin brought in
  // are counted, shown under the pointer, and drawn when everything is asked for.
  const onlyPinned = !path && options.onlyPinned === true;
  const pinnedLinks = new Set<ExplorerLinkPayload>();
  for (const link of getVisibleConnections(disclosure, graph.links)) {
    pinnedLinks.add(link);
    remember(id(link.source), link.sourceSymbol);
    remember(id(link.target), link.targetSymbol);
    for (const endpoint of [id(link.source), id(link.target)]) {
      const node = byId.get(endpoint);
      if (node && include(node)) retained.add(endpoint);
    }
  }
  // The opened directories' contents: each file directly in one, compact and unwired unless it is retained; each
  // immediate subdirectory neither opened nor encasing, a closed box. Respect active Display filters (`include`) so
  // closed directory cells, counts and legend kinds never leak filtered-out assets or tests (2026-12-01).
  const index = directoryIndex(graph.nodes.filter(include));
  const kinds = new Map(graph.nodes.map(node => [node.id, (node.archetype ?? "").toLowerCase()]));
  const counts = marbleCounts(graph);
  // A file as its cell stands for it: its own name, which the cell says on hover, its kind, and its marble's shares.
  // A file no reader read is its archetype's cell, `unsupported`, sunk in no kind's colour and with no marble, since what
  // reaches it says nothing of what it offers or uses (2026-12-03; its doc says it since 2026-12-04).
  const cellOf = (file: string): ClosedFile => {
    const rawKind = kinds.get(file) ?? "";
    const kind = rawKind === "related-doc" ? "document" : rawKind;
    const displayPath = filePathOf(file);
    const name = displayPath.slice(displayPath.lastIndexOf("/") + 1);
    if (kind === UNSUPPORTED_KIND) {
      const unreadLines = byId.get(file)?.unreadLines;
      return unreadLines ? { name, kind, unreadLines } : { name, kind };
    }
    const marble = fileShares(file, kind, counts);
    return { name, kind, ...(marble.offers || marble.uses ? { marble } : null) };
  };
  // A pin on a file that many use (the hub trial): past N joined files, what a file explorer collapsed around the pin
  // shows; the joined files folded away leave the retained set for a closed directory's count or their directory's cells.
  const pinnedFiles = new Set([...(center ? [center.id] : []), ...pins.entries.map(pin => pin.nodeId), ...readFiles]);
  const fold = options.hub && !path
    ? foldHub({ retained, pinned: pinnedFiles, links: graph.links.map(link => ({ source: id(link.source), target: id(link.target) })), opened,
      limit: options.hub.limit ?? HUB_LIMIT, openConnected: options.hub.openConnected ?? new Set(), directoryOf: file => parentDirectory(byId.get(file)?.codeRelativePath ?? file) })
    : null;
  for (const file of fold?.folded ?? []) retained.delete(file);
  const members = new Set<string>();
  const closed = new Map<string, ClosedDirectory>();
  const retainedPaths = new Set([...retained].map(file => filePathOf(byId.get(file) ?? file)));
  for (const directory of [...opened].sort()) {
    const contents = index.get(directory);
    if (!contents) continue;
    for (const file of contents.files) {
      const node = byId.get(file);
      if (node && !retained.has(file) && include(node)) members.add(file);
    }
    for (const subdirectory of contents.subdirectories) {
      if (directoryState(subdirectory, opened, retainedPaths) === "closed") closed.set(subdirectory, closedDirectory(subdirectory, index, cellOf));
    }
  }
  // The hub's closed directories: each beside the pin's path that holds joined files, unless a drawn file now stands in
  // it, when it is drawn around that file and counts its joined files on its own handle instead.
  const cellCounts = new Map(fold?.cells ?? []);
  // Folded connected files directly in each directory, sorted, so large flat folders (> EXPLICIT_UNFOLD_DIRECT_LIMIT)
  // can offer an immediate picker + "Show all N connected cards" action instead of a dead span.
  const directFolded = new Map<string, string[]>();
  for (const file of fold?.folded ?? []) {
    const at = parentDirectory(byId.get(file)?.codeRelativePath ?? file);
    (directFolded.get(at) ?? directFolded.set(at, []).get(at)!).push(file);
  }
  for (const list of directFolded.values()) list.sort();
  for (const [box, joined] of fold?.boxes ?? []) {
    if ([...retainedPaths].some(file => under(file, box))) {
      const at = cellCounts.get(box) ?? { users: 0, used: 0 };
      cellCounts.set(box, { users: at.users + joined.users, used: at.used + joined.used });
      continue;
    }
    const ownFolded = directFolded.get(box);
    closed.set(box, {
      ...(closed.get(box) ?? closedDirectory(box, index, cellOf)),
      joined,
      ...(ownFolded?.length ? { directJoined: ownFolded.length, joinedFiles: ownFolded } : null)
    });
  }
  // A cell of a file joined to the pins is told from the rest of its directory's cells, which fade (local.css).
  const joinedUndrawn = new Set(fold?.folded ?? []);
  const hiddenCellOf = (file: string): ClosedFile => joinedUndrawn.has(file) ? { ...cellOf(file), joined: true } : cellOf(file);
  // Under the hub trial, the scan root's own joined files that the budget leaves among its cells stand at the head of the map,
  // or its fold-back bar when explicitly unfolded via `openConnected`.
  const rootUnsupported: string[] = [];
  if (!opened.has("")) for (const file of fold?.folded ?? []) if (parentDirectory(byId.get(file)?.codeRelativePath ?? file) === "") rootUnsupported.push(file);
  const rootAsked = !opened.has("") ? fold?.asked.get("") : undefined;
  const files = [...retained, ...members].flatMap(key => byId.get(key) ?? []);
  const boxes = [...closed.values()].map(closedDirectoryNode);
  const rootPlace = rootUnsupported.length || rootAsked ? [rootUnsupportedNode()] : [];
  const nodes = [...files, ...boxes, ...rootPlace];
  for (const box of [...boxes, ...rootPlace]) byId.set(box.id, box);
  const shown = new Set(nodes.map(node => node.id));
  // The folder grid draws no file-to-file wire at rest; with everything asked for, an opened directory stands in flow order.
  const structure = !path && options.structure === true;
  const flow = !structure && opened.size > 0 && options.directoryFlow === true;
  const cards = new Set(files.map(node => node.id));
  const undrawn: UndrawnLink[] = [];
  const links: LocalEdge[] = [];
  const hiddenConnections = new Map<string, number>();
  for (const link of graph.links) {
    const sourceId = id(link.source), targetId = id(link.target);
    const followsPath = !path || steps?.follows(sourceId, targetId, link.sourceSymbol, link.targetSymbol);
    if (retained.has(sourceId) && retained.has(targetId) && followsPath) {
      if (structure || onlyPinned && sourceId !== targetId && !pinnedLinks.has(link)) {
        // Both endpoints are already on screen and retained: counted beside Show connections and drawn under the pointer,
        // never "outside this view" or "hidden by filters".
        if (sourceId !== targetId) {
          undrawn.push({ sourceId, targetId, kind: link.kind, referenceCount: link.referenceCount, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol });
        }
      } else {
        links.push({ sourceId, targetId, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol,
          kind: link.kind, referenceCount: path?.exact ? 1 : link.referenceCount, direction: !path && sourceId === center?.id ? "outbound" : "inbound" });
        if (path) { remember(sourceId, link.sourceSymbol); remember(targetId, link.targetSymbol); }
      }
    } else if (flow && sourceId !== targetId && cards.has(sourceId) && cards.has(targetId)) {
      // Both ends are file cards on screen: the link is drawn, in its pair's line, and so is no hidden connection.
      undrawn.push({ sourceId, targetId, kind: link.kind, referenceCount: link.referenceCount, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol });
    } else {
      if (!flow && !path && (structure || opened.size > 0) && sourceId !== targetId && cards.has(sourceId) && cards.has(targetId)) {
        // In a folder's grid, count the undrawn link for Show connections and draw it under the pointer.
        undrawn.push({ sourceId, targetId, kind: link.kind, referenceCount: link.referenceCount, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol });
      }
      // A link whose other end the hub trial folded away is counted on the folder that holds that end, not hidden here:
      // the card's count of what is hidden says what a Display filter hides (root, 2026-12-03: "The map does not lie").
      const folded = fold?.folded;
      // A card's hidden count and its Flow lines partition the same references, including repeated uses on one link.
      const count = referencesOf(link);
      for (const endpoint of new Set([sourceId, targetId])) {
        const other = endpoint === sourceId ? targetId : sourceId;
        if (shown.has(endpoint) && !folded?.has(other)) hiddenConnections.set(endpoint, (hiddenConnections.get(endpoint) ?? 0) + count);
      }
    }
  }
  // The pair lines join the references in Flow; in Grid they remain undrawn and feed the availability cue and card hover.
  const lines = pairLines(undrawn);
  if (flow) links.push(...lines);
  const unshownPairs: readonly LocalEdge[] = flow ? [] : lines;
  const unshownConnections = unshownPairs.length;
  const joined = flow ? new Set(lines.flatMap(line => [line.sourceId, line.targetId])) : new Set<string>();
  const keys = new Set(links.map(edgeKey));
  const party = files.filter(node => retained.has(node.id));
  const row = (symbol: string | undefined): string => normalizeSymbolIdentifier(symbol) ?? "__internals__";
  // A file's own references. Each one that touches a pinned symbol discloses the row at its other end, as a visible
  // connection between files discloses its far row: one hop either way, from the pinned rows only, so that a disclosed
  // partner discloses nothing of its own (the owner's question, 2026-11-03).
  const pinnedRows = new Map<string, Set<string>>();
  for (const pin of disclosure.entries) {
    if (pin.symbol === "*") continue;
    (pinnedRows.get(pin.nodeId) ?? pinnedRows.set(pin.nodeId, new Set()).get(pin.nodeId)!).add(row(pin.symbol));
  }
  for (const node of path || structure ? [] : onlyPinned ? party.filter(node => pinnedFiles.has(node.id)) : party) for (const edge of buildSelfLoopEdges(node)) {
    if (!keys.has(edgeKey(edge))) { links.push(edge); keys.add(edgeKey(edge)); }
    const pinned = pinnedRows.get(node.id);
    if (pinned?.has(row(edge.sourceSymbol))) remember(node.id, edge.targetSymbol);
    if (pinned?.has(row(edge.targetSymbol))) remember(node.id, edge.sourceSymbol);
  }
  const directoryOfNode = (nodeId: string): string => parentDirectory(byId.get(nodeId)?.codeRelativePath ?? nodeId);
  const rankClosedFolders = !path && !structure && (options.directoryFlow === true || onlyPinned) && closed.size > 0;
  let flowConduits: DirectoryConduit[] = [];
  const conduitEdgeKeyMap = new Map<string, DirectoryConduit>();
  const conduitRankEdges: LocalEdge[] = [];
  const rankedBoxIds = new Set<string>();
  const conduitJoinedFiles = new Set<string>();
  const docOnlyBoxIds = new Set<string>();
  if (rankClosedFolders) {
    const includeConduitNode = (nodeId: string): boolean => {
      const node = byId.get(nodeId);
      return node ? include(node) : true;
    };
    const closedKeys = [...closed.keys()];
    const conduitLinks = onlyPinned ? [...pinnedLinks] : graph.links;
    const allConduits = computeDirectoryConduits(conduitLinks, closedKeys, cards, { includeNode: includeConduitNode });
    const codeConduits = computeDirectoryConduits(
      conduitLinks.filter(link => !isDocLink(link.kind)),
      closedKeys,
      cards,
      { includeNode: includeConduitNode }
    );
    const codeConduitCounts = new Map(codeConduits.map(c => [conduitKey(c), c.count]));
    const restingConduitFiles = new Set<string>(options.hub ? pinnedFiles : []);
    flowConduits = onlyPinned ? allConduits : visibleDirectoryConduits(
      allConduits,
      "flow",
      null,
      restingConduitFiles,
      { includeOpenFileConduits: opened.size > 0 }
    ).shown;
    for (const c of flowConduits) {
      if (c.fromKind === "dir") rankedBoxIds.add(c.fromId);
      else conduitJoinedFiles.add(c.fromId);
      if (c.toKind === "dir") rankedBoxIds.add(c.toId);
      else conduitJoinedFiles.add(c.toId);
      const synthetic = conduitRankEdgeOf(c, codeConduitCounts.get(conduitKey(c)));
      conduitEdgeKeyMap.set(edgeKey(synthetic), c);
      conduitRankEdges.push(synthetic);
    }
    for (const dirPath of rankedBoxIds) {
      if (isDocOnlyDirectory(dirPath, index, byId)) docOnlyBoxIds.add(dirPath);
    }
  }
  const alignComponents = flow ? "left" as const : options.ranking?.alignComponents;
  const baseRankingOptions = alignComponents ? { ...options.ranking, alignComponents } : options.ranking;
  const anchors = flow && retained.size > 0 ? ownFlowAnchors(graph, opened, index, byId, include, baseRankingOptions, rankClosedFolders) : undefined;
  const docNodeIds = docOnlyBoxIds.size
    ? (options.ranking?.docNodeIds ? new Set([...options.ranking.docNodeIds, ...docOnlyBoxIds]) : docOnlyBoxIds)
    : options.ranking?.docNodeIds;
  const rankingOptions = anchors || docNodeIds
    ? { ...baseRankingOptions, ...(anchors ? { anchors } : null), ...(docNodeIds ? { docNodeIds } : null) }
    : baseRankingOptions;
  const rankedFileNodes = flow
    ? files.filter(node => retained.has(node.id) || joined.has(node.id) || conduitJoinedFiles.has(node.id))
    : party;
  const rankedBoxNodes = rankClosedFolders ? boxes.filter(box => rankedBoxIds.has(box.id)) : [];
  const ranked = structure
    ? { columns: [] as ExplorerNodePayload[][], back: new Set<string>(), cycles: [] as CycleOffer[] }
    : rankBranches([...rankedFileNodes, ...rankedBoxNodes], rankClosedFolders ? [...links, ...conduitRankEdges] : links, rankingOptions);
  const conduitBack = new Set<string>();
  const fileBack = new Set<string>();
  for (const backKey of ranked.back) {
    const conduit = conduitEdgeKeyMap.get(backKey);
    if (conduit) conduitBack.add(conduitKey(conduit));
    else fileBack.add(backKey);
  }
  const rankedIds = ranked.columns.map(column => column.map(node => node.id));
  const boxesOf = (directory: string): string[] =>
    [...closed.keys()].filter(dirPath => !rankedBoxIds.has(dirPath) && parentDirectory(dirPath) === directory).sort();
  const membersOf = (directory: string): string[] => (index.get(directory)?.files ?? []).filter(file => members.has(file));
  const filesInDirectory = (directory: string): string[] =>
    files.filter(node => directoryOfNode(node.id) === directory).map(node => node.id).sort();
  const internalIds = flow ? new Set<string>() : undefined;
  if (internalIds) {
    // Only same-directory file-to-file links define an opened directory's internal span; closed-folder conduits
    // still Flow-rank closed boxes without pulling ancestor loose-file blocks sideways when a child opens.
    // Document citations (`related-doc`/`cited-by`) inside mixed/code directories are excluded so root/ancestor
    // documents that also cite opened child directories never stretch the ancestor's loose-file block.
    const docOnlyDirCache = new Map<string, boolean>();
    const hasOnlyDirectDocs = (directory: string): boolean => {
      const cached = docOnlyDirCache.get(directory);
      if (cached !== undefined) return cached;
      const directFiles = index.get(directory)?.files ?? [];
      const result = directFiles.length > 0 && directFiles.every(file => {
        const node = byId.get(file);
        return !!node && isDocumentNode(node);
      });
      docOnlyDirCache.set(directory, result);
      return result;
    };
    for (const edge of links) {
      if (edge.sourceId === edge.targetId) continue;
      const dir = directoryOfNode(edge.sourceId);
      if (dir !== directoryOfNode(edge.targetId)) continue;
      if (isDocLink(edge.kind) && !hasOnlyDirectDocs(dir)) continue;
      internalIds.add(edge.sourceId);
      internalIds.add(edge.targetId);
    }
  }
  // The directories whose items the columns take: the opened ones, and under the hub trial each directory a closed box
  // of the hub's stands in, which is not opened but encases a pin or was asked for its connected files. In the folder grid
  // every directory holding any shown file card or closed box lays its own items out as a calm square-ish folder grid.
  const placed: OpenDirectories = fold?.boxes.size ? new Set([...opened, ...[...closed.keys()].map(parentDirectory)]) : opened;
  const structureDirectories: OpenDirectories = structure
    ? new Set([...placed, ...files.map(node => directoryOfNode(node.id))])
    : placed;
  const arrangement: FlowInput | null = flow
    ? { ranked: rankedIds, opened: placed, boxesOf, looseOf: directory => membersOf(directory).filter(file => !joined.has(file) && !conduitJoinedFiles.has(file)), directoryOf: directoryOfNode,
        ...(internalIds ? { internalIds } : null) }
    : null;
  if (path?.fromSymbol && steps) remember(path.nodeIds[0], path.fromSymbol);
  if (path?.toSymbol && steps) remember(path.nodeIds[path.nodeIds.length - 1], path.toSymbol);
  // Reading adds rows to the order, without describing them as a pinned connection or extending their neighborhood.
  const shownRows = new Map([...relevantSymbols].map(([id, rows]) => [id, new Set(rows)]));
  if (!path) for (const choice of options.reading ?? []) if (choice.open) {
    const rows = shownRows.get(choice.nodeId) ?? new Set<string>();
    rows.add(choice.symbol ?? "*");
    shownRows.set(choice.nodeId, rows);
  }
  const rows = visibleRows(files, path ? null : center?.id ?? null, shownRows, symbolOrder);
  for (const box of [...boxes, ...rootPlace]) rows.set(box.id, []);
  const columns = arrangement
    ? flowColumns(arrangement)
    : structure
      ? packStructureColumns(structureDirectories, directory => [...boxesOf(directory), ...filesInDirectory(directory)], {
          sizeOf: id => estimateStructureItemSize(closed.has(id), rows.get(id)?.length ?? 0)
        })
      : placeMembers(rankedIds, placed, directory => [...boxesOf(directory), ...membersOf(directory)], directoryOfNode);
  const ranking: BranchRanking = { columns: columns.map(column => column.flatMap(nodeId => byId.get(nodeId) ?? [])), back: fileBack, cycles: ranked.cycles };
  // Every directory the picture may draw as a membrane: an ancestor of something shown, the scan root aside.
  const directories = new Map<string, DirectoryDisclosure>();
  for (const node of nodes) {
    for (let directory = parentDirectory(node.codeRelativePath); directory !== ""; directory = parentDirectory(directory)) {
      if (directories.has(directory)) continue;
      const contents = index.get(directory);
      const files = (contents?.files ?? []).filter(file => !shown.has(file));
      const subdirectories = (contents?.subdirectories ?? []).filter(subdirectory => ![...shown].some(path => under(filePathOf(path), subdirectory)));
      const ownFolded = directFolded.get(directory);
      directories.set(directory, {
        state: opened.has(directory) ? "open" : "encasing",
        hiddenFiles: files.length,
        hiddenDirectories: subdirectories.length,
        hidden: { files, directories: subdirectories,
          contents: { files: files.map(hiddenCellOf), subdirectories: subdirectories.map(subdirectory => nestedContents(subdirectory, 1, index, cellOf)) },
          ...(cellCounts.has(directory)
            ? { joined: cellCounts.get(directory), ...(ownFolded?.length ? { directJoined: ownFolded.length, joinedFiles: ownFolded } : null) }
            : null) },
        ...(fold?.asked.has(directory) ? { asked: fold.asked.get(directory) } : null)
      });
    }
  }
  const forward: ForwardReference[] = [
    ...links
      .filter(edge => edge.sourceId !== edge.targetId && !ranking.back.has(edgeKey(edge)))
      .map(edge => ({ key: edgeKey(edge), provider: edge.targetId, consumer: edge.sourceId,
        pin: `${edge.targetId}\0${row(edge.targetSymbol)}`, providerRow: row(edge.targetSymbol), consumerRow: row(edge.sourceSymbol) })),
    ...flowConduits
      .filter(c => !conduitBack.has(conduitKey(c)))
      .map(c => ({ key: conduitKey(c), provider: c.fromId, consumer: c.toId,
        pin: `${c.fromId}\0${NODE_HUB}`, providerRow: NODE_HUB, consumerRow: NODE_HUB }))
  ];
  // A file's own references, which the ordering uses to break ties among its rows.
  const internal = new Map<string, [string, string][]>();
  for (const edge of links) {
    if (edge.sourceId !== edge.targetId) continue;
    (internal.get(edge.sourceId) ?? internal.set(edge.sourceId, []).get(edge.sourceId)!).push([row(edge.targetSymbol), row(edge.sourceSymbol)]);
  }
  const root = commonDirectory(nodes.map(node => parentDirectory(node.codeRelativePath)));
  // A directory whose handle counts its connected files, or folds back those asked for, is drawn though it holds one
  // band alone, and under any membrane depth: collapsed into its child, or cut away above it, it said them nowhere
  // (2026-12-04, the shelf sample's `src/commands`, seventeen commands among its cells and no line to stand on).
  const kept = fold ? new Set([...directories].filter(([, disclosure]) => disclosure.hidden.joined || disclosure.asked).map(([directory]) => directory)) : undefined;
  const unrankedClosed = new Set([...closed.keys()].filter(dirPath => !rankedBoxIds.has(dirPath)));
  return {
    subgraph: { center: path ? steps?.center ?? null : center, nodes, links, inboundIds: new Set(), outboundIds: new Set() },
    ranking,
    hiddenConnections,
    relevantSymbols,
    members,
    closed,
    joinedUndrawn,
    ...(fold?.folded.size ? { foldedAround: pinnedFiles } : null),
    ...(flowConduits.length ? { conduits: flowConduits, conduitBack } : null),
    rootUnsupported: rootUnsupported.length || rootAsked
      ? {
          files: rootUnsupported,
          directories: [],
          contents: { files: rootUnsupported.map(hiddenCellOf), subdirectories: [] },
          ...(cellCounts.has("")
            ? { joined: cellCounts.get(""), ...(directFolded.get("")?.length ? { directJoined: directFolded.get("")!.length, joinedFiles: directFolded.get("")! } : null) }
            : null),
          ...(rootAsked ? { asked: rootAsked } : null)
        }
      : null,
    flow,
    structure,
    unshownConnections,
    unshownPairs,
    ...(arrangement ? { arrangement } : null),
    ...(!arrangement && !structure && !path ? { pinned: { ranked: rankedIds, opened: placed, boxesOf, looseOf: membersOf, directoryOf: directoryOfNode } } : null),
    directories,
    order: {
      columns,
      directoryOf: nodeId => membraneDirectory(directoryOfNode(nodeId), root, options.membraneDepth ?? null, kept),
      rows,
      // Only the layout order moves rows, and Internals keeps the foot of the card.
      movable: symbolOrder === "layout" ? name => name !== "__internals__" : undefined,
      edges: forward,
      internal,
      // In Flow and Structure unranked closed boxes keep the head of their columns, a band above its files;
      // Flow-ranked closed boxes align vertically with their wired partners during barycenter sweeps.
      ...(flow || structure ? { leading: unrankedClosed } : null),
      ...(kept ? { kept } : null)
    }
  };
}

/** The same exploration standing in other columns. */
function withColumns(exploration: Exploration, columns: string[][]): Exploration {
  const byId = new Map(exploration.subgraph.nodes.map(node => [node.id, node]));
  return {
    ...exploration,
    ranking: { ...exploration.ranking, columns: columns.map(column => column.flatMap(id => byId.get(id) ?? [])) },
    order: { ...exploration.order, columns }
  };
}

/** The same exploration with its opened directories laid out in another flow shape; one not in flow order is returned as it is. */
export function arrangeExploration(exploration: Exploration, shape: FlowShape): Exploration {
  return exploration.arrangement ? withColumns(exploration, flowColumns(exploration.arrangement, shape)) : exploration;
}

/**
 * Lay the columns out again by the cards' measured sizes, toward the same proportions ({@link STRUCTURE_TARGET_ASPECT}):
 * a folder grid packed anew, and a picture of what the pins touch with its tall ranks wrapped ({@link balanceRanks}). A
 * path and an opened directory in flow order pass through unchanged.
 */
export function repackExploration(
  exploration: Exploration,
  sizes: ReadonlyMap<string, ItemSize>,
  options: Omit<StructurePackOptions, "sizeOf"> = {}
): Exploration {
  const { pinned } = exploration;
  if (pinned) {
    const ranked = balanceRanks(pinned.ranked, id => sizes.get(id) ?? (exploration.closed.has(id) ? NOMINAL_BOX : NOMINAL_CARD), pinned.directoryOf, {
      aspect: options.targetAspect ?? STRUCTURE_TARGET_ASPECT,
      columnGap: options.columnGap ?? STRUCTURE_COLUMN_GAP,
      itemGap: options.itemGap ?? STRUCTURE_ITEM_GAP,
      folderFrame: (options.labelHeight ?? NOMINAL_LABEL) + 2 * (options.bandInset ?? STRUCTURE_BAND_INSET)
    });
    if (ranked.length === pinned.ranked.length) return exploration;
    return withColumns(exploration, placeMembers(ranked, pinned.opened, directory => [...pinned.boxesOf(directory), ...pinned.looseOf(directory)], pinned.directoryOf));
  }
  if (!exploration.structure) return exploration;
  const itemsByDir = new Map<string, string[]>();
  const add = (dir: string, id: string): void => {
    (itemsByDir.get(dir) ?? itemsByDir.set(dir, []).get(dir)!).push(id);
  };
  for (const dirPath of [...exploration.closed.keys()].sort(compareLex)) add(parentDirectory(dirPath), dirPath);
  for (const node of [...exploration.subgraph.nodes].sort((a, b) => compareLex(a.id, b.id))) {
    if (isClosedDirectory(node) || isRootUnsupported(node)) continue;
    add(parentDirectory(node.codeRelativePath), node.id);
  }
  const columns = packStructureColumns(new Set(itemsByDir.keys()), dir => itemsByDir.get(dir) ?? [], {
    ...options,
    sizeOf: id => sizes.get(id) ?? estimateStructureItemSize(exploration.closed.has(id), exploration.order.rows.get(id)?.length ?? 0)
  });
  return withColumns(exploration, columns);
}

/** The exploration's third step: its columns ordered from the given start, with the lanes and each card's rows the order chose. */
export function orderExploration(exploration: Exploration, options: OrderOptions = {}): BranchGraph {
  const byId = new Map(exploration.subgraph.nodes.map(node => [node.id, node]));
  const order = orderBranches({ ...exploration.order, sweeps: options.sweeps, seed: options.seed, start: options.start });
  return {
    subgraph: exploration.subgraph,
    columns: order.columns.map(ids => ids.flatMap(nodeId => byId.get(nodeId) ?? [])),
    hiddenConnections: exploration.hiddenConnections,
    relevantSymbols: exploration.relevantSymbols,
    back: exploration.ranking.back,
    rows: order.rows,
    order,
    unshownConnections: exploration.unshownConnections,
    unshownPairs: exploration.unshownPairs,
    ...(exploration.flow ? { flow: true } : null),
    ...(exploration.structure ? { structure: true } : null),
    ...(exploration.foldedAround ? { foldedAround: exploration.foldedAround } : null),
    ...(exploration.conduits ? { conduits: exploration.conduits, conduitBack: exploration.conduitBack } : null)
  };
}

/** A closed directory's box as the picture counts it: the files under it at any depth, its immediate subdirectories, and what its skin draws. */
function closedDirectory(path: string, index: DirectoryIndex, cellOf: (file: string) => ClosedFile): ClosedDirectory {
  const own = index.get(path);
  const contents: ClosedContents = { files: (own?.files ?? []).map(cellOf), subdirectories: (own?.subdirectories ?? []).map(subdirectory => nestedContents(subdirectory, 1, index, cellOf)) };
  return { path, name: path.slice(path.lastIndexOf("/") + 1), files: filesUnder(path, index), directories: own?.subdirectories.length ?? 0, contents };
}

/** What every directory holds, as {@link directoryIndex} gives it. */
type DirectoryIndex = ReadonlyMap<string, { files: string[]; subdirectories: string[] }>;

/**
 * The unpinned base column of every ranked file directly inside an opened directory at Flow, ranked on links among
 * those own files alone (independent of what is pinned, selected or read, matching `shapeOfDirectories`). Returns
 * undefined when the opened directories have no internal links among their own files.
 */
function ownFlowAnchors(
  graph: ExplorerGraphPayload,
  opened: OpenDirectories,
  index: DirectoryIndex,
  byId: ReadonlyMap<string, ExplorerNodePayload>,
  include: (node: ExplorerNodePayload) => boolean,
  ranking: RankingOptions | undefined,
  includeClosedFolders = false
): Map<string, number> | undefined {
  const ownNodes: ExplorerNodePayload[] = [];
  const ownIds = new Set<string>();
  const ownClosedDirs: string[] = [];
  for (const directory of [...opened].sort()) {
    const contents = index.get(directory);
    if (!contents) continue;
    for (const file of contents.files) {
      const node = byId.get(file);
      if (node && include(node) && !ownIds.has(file)) {
        ownIds.add(file);
        ownNodes.push(node);
      }
    }
    if (includeClosedFolders) {
      for (const sub of contents.subdirectories) {
        if (!opened.has(sub) && !ownClosedDirs.includes(sub)) ownClosedDirs.push(sub);
      }
    }
  }
  if (!ownNodes.length) return undefined;
  const endpointId = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
  const undrawn: UndrawnLink[] = [];
  for (const link of graph.links) {
    const sourceId = endpointId(link.source), targetId = endpointId(link.target);
    if (sourceId !== targetId && ownIds.has(sourceId) && ownIds.has(targetId)) {
      undrawn.push({ sourceId, targetId, kind: link.kind, referenceCount: link.referenceCount, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol });
    }
  }
  const ownLines = pairLines(undrawn);
  const conduitEdges: LocalEdge[] = [];
  const rankedBoxes = new Set<string>();
  const conduitJoined = new Set<string>();
  const docOnlyBoxIds = new Set<string>();
  if (includeClosedFolders && ownClosedDirs.length > 0) {
    const includeConduitNode = (nodeId: string): boolean => {
      const node = byId.get(nodeId);
      return node ? include(node) : true;
    };
    const allConduits = computeDirectoryConduits(graph.links, ownClosedDirs, ownIds, { includeNode: includeConduitNode });
    const codeConduits = computeDirectoryConduits(
      graph.links.filter(link => !isDocLink(link.kind)),
      ownClosedDirs,
      ownIds,
      { includeNode: includeConduitNode }
    );
    const codeConduitCounts = new Map(codeConduits.map(c => [conduitKey(c), c.count]));
    const shown = visibleDirectoryConduits(allConduits, "flow", null, new Set(), { includeOpenFileConduits: true }).shown;
    for (const c of shown) {
      if (c.fromKind === "dir") rankedBoxes.add(c.fromId);
      else conduitJoined.add(c.fromId);
      if (c.toKind === "dir") rankedBoxes.add(c.toId);
      else conduitJoined.add(c.toId);
      conduitEdges.push(conduitRankEdgeOf(c, codeConduitCounts.get(conduitKey(c))));
    }
    for (const dirPath of rankedBoxes) {
      if (isDocOnlyDirectory(dirPath, index, byId)) docOnlyBoxIds.add(dirPath);
    }
  }
  if (!ownLines.length && !conduitEdges.length) return undefined;
  const ownJoined = new Set([...ownLines.flatMap(line => [line.sourceId, line.targetId]), ...conduitJoined]);
  const boxNodes: ExplorerNodePayload[] = [...rankedBoxes]
    .sort()
    .map(dirPath => byId.get(dirPath) ?? closedDirectoryNode({
      path: dirPath,
      name: dirPath.slice(dirPath.lastIndexOf("/") + 1),
      files: 0,
      directories: 0,
      contents: { files: [], subdirectories: [] }
    }));
  const base = rankBranches(
    [...ownNodes.filter(node => ownJoined.has(node.id)), ...boxNodes],
    [...ownLines, ...conduitEdges],
    {
      pull: ranking?.pull,
      tie: ranking?.tie,
      orders: ranking?.orders,
      alignComponents: ranking?.alignComponents,
      ...(docOnlyBoxIds.size ? { docNodeIds: docOnlyBoxIds } : null)
    }
  );
  const anchors = new Map<string, number>();
  base.columns.forEach((column, col) => { for (const node of column) anchors.set(node.id, col); });
  return anchors.size ? anchors : undefined;
}

/** How many files stand under a directory at any depth. */
function filesUnder(directory: string, index: DirectoryIndex): number {
  let files = 0;
  for (const [other, contents] of index) if (under(other, directory)) files += contents.files.length;
  return files;
}

/**
 * A directory inside, as a skin draws it: its name, the files under it, its own files' cells, and the directories inside
 * it to `depth` more levels; what stands deeper is told by the count under it.
 */
function nestedContents(directory: string, depth: number, index: DirectoryIndex, cellOf: (file: string) => ClosedFile): NestedContents {
  const own = index.get(directory);
  return { name: directory.slice(directory.lastIndexOf("/") + 1), total: filesUnder(directory, index), files: (own?.files ?? []).map(cellOf),
    subdirectories: depth > 0 ? (own?.subdirectories ?? []).map(deeper => nestedContents(deeper, depth - 1, index, cellOf)) : [] };
}

/** The deepest directory every given directory is in or under; "" when they share none. */
export function commonDirectory(directories: readonly string[]): string {
  if (directories.length === 0) return "";
  let common = directories[0].split("/").filter(Boolean);
  for (const directory of directories.slice(1)) {
    const parts = directory.split("/").filter(Boolean);
    let shared = 0;
    while (shared < common.length && shared < parts.length && common[shared] === parts[shared]) shared++;
    common = common.slice(0, shared);
    if (common.length === 0) break;
  }
  return common.join("/");
}

/**
 * The membrane a file's directory belongs to when only `depth` levels below the common directory are membranes: the
 * directory cut to that many levels below the root, the root itself at zero, the directory as it is when depth is null.
 */
export function membraneDirectory(directory: string, root: string, depth: number | null, kept: ReadonlySet<string> = new Set()): string {
  if (depth === null) return directory;
  const below = directory === root ? [] : (root === "" ? directory : directory.startsWith(`${root}/`) ? directory.slice(root.length + 1) : "").split("/").filter(Boolean);
  const cut = [...(root ? [root] : []), ...below.slice(0, Math.max(0, Math.floor(depth)))].join("/");
  // A kept directory (Pin That Many Use's folder that counts its connected files on its line, or folds back those asked
  // for) between the cut and the file stands as the file's membrane, the deepest such: cut away, it said them nowhere
  // (2026-12-04). What lies deeper than it is still cut.
  for (let at = directory; at.length > cut.length; at = parentDirectory(at)) if (kept.has(at)) return at;
  return cut;
}

/**
 * The rows each card will show, top to bottom, by their normalized names: every
 * row of a file retained whole or in focus, otherwise the rows some pin needs,
 * with Internals last; alphabetical when that order is chosen, otherwise as
 * the Live Doc lists them, which the layout order then moves by the wires. A
 * compact member of an opened directory shows no row.
 */
function visibleRows(nodes: readonly ExplorerNodePayload[], centerId: string | null, relevant: ReadonlyMap<string, ReadonlySet<string>>, symbolOrder: SymbolOrder): Map<string, string[]> {
  const rows = new Map<string, string[]>();
  for (const node of nodes) {
    const needed = relevant.get(node.id);
    const all = node.id === centerId || needed?.has("*");
    const names = node.publicSymbols.map(symbol => normalizeSymbolIdentifier(symbol) ?? symbol);
    const shown = all ? names : names.filter(name => needed?.has(name));
    if (symbolOrder === "alphabetical") shown.sort(compareSymbolNames);
    if (all || needed?.has("__internals__")) shown.push("__internals__");
    rows.set(node.id, shown);
  }
  return rows;
}

/** Alphabetical order of symbol names, case first set aside, then as the names compare. */
export function compareSymbolNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" }) || a.localeCompare(b);
}

const isDocumentNode = (node: ExplorerNodePayload): boolean => {
  const kind = (node.archetype || "").toLowerCase();
  return kind === "related-doc" || kind === "document";
};

const isDocLink = (kind: string | undefined): boolean => kind === "related-doc" || kind === "cited-by";

/** True when every visible file under `directory` (at any depth) is a document node. */
function isDocOnlyDirectory(
  directory: string,
  index: DirectoryIndex,
  byId: ReadonlyMap<string, ExplorerNodePayload>
): boolean {
  let count = 0;
  for (const [other, contents] of index) {
    if (!under(other, directory)) continue;
    for (const file of contents.files) {
      const node = byId.get(file);
      if (!node || !isDocumentNode(node)) return false;
      count++;
    }
  }
  return count > 0;
}

/** Synthetic Flow ranking edge for a closed-directory conduit: `"dependency"` when backed by code links, `"related-doc"` when citation-only. */
function conduitRankEdgeOf(c: DirectoryConduit, codeCount: number | undefined): LocalEdge {
  return {
    sourceId: c.toId,
    targetId: c.fromId,
    sourceSymbol: NODE_HUB,
    targetSymbol: NODE_HUB,
    kind: codeCount !== undefined ? "dependency" : "related-doc",
    direction: "inbound",
    gathered: codeCount ?? c.count
  };
}

/**
 * Rank providers before consumers so that the references cross the fewest
 * columns in all: every forward reference costs the columns it spans, and the
 * columns are the exact minimum of that sum, found by the same network simplex
 * that places the cards (Gansner, Koutsofios, North and Vo, section 2). A file
 * that could stand in several columns at the same cost takes the one with the
 * fewest cards, the rightmost among equals; a file nothing retained uses
 * stands in the last column, and so does every file no reference reaches. A
 * cycle is broken at the references that read backward in a provider-first
 * order of its members, so that every other reference flows left to right;
 * the broken ones are returned as `back`. Each cycle stands in the order
 * `options.orders` gives it, else the greedy order, and its candidate orders
 * are returned in `cycles`: whether another stands is for the continuing
 * search to judge on the page's own measurements (`cycle-trials`,
 * 2026-11-16), not for the ranking.
 */
export function rankBranches(nodes: ExplorerNodePayload[], links: LocalEdge[], options: RankingOptions = {}): BranchRanking {
  const isDoc = (node: ExplorerNodePayload): boolean => isDocumentNode(node) || (options.docNodeIds?.has(node.id) ?? false);
  const docNodes = nodes.filter(isDoc);
  const hasDocLinks = links.some(edge => isDocLink(edge.kind));
  if (docNodes.length === 0 && !hasDocLinks) {
    return rankBranchesCore(nodes, links, options);
  }
  const present = new Set(nodes.map(node => node.id));
  const docIds = new Set(docNodes.map(node => node.id));
  const codeNodes = nodes.filter(node => !docIds.has(node.id));
  const codeLinks = links.filter(edge =>
    edge.sourceId !== edge.targetId
    && present.has(edge.sourceId)
    && present.has(edge.targetId)
    && !docIds.has(edge.sourceId)
    && !docIds.has(edge.targetId)
    && !isDocLink(edge.kind)
  );
  // Rank code/non-document nodes strictly on code references so mutual document citations
  // (`file <-> doc` or closed doc-folder conduits) never merge unrelated code files into artificial
  // cycles or displace anchored directory columns (mirrors 3D Flow's code-core community partitioning).
  const codeRanked = codeNodes.length > 0
    ? rankBranchesCore(codeNodes, codeLinks, options)
    : { columns: [] as ExplorerNodePayload[][], back: new Set<string>(), cycles: [] as CycleOffer[] };

  // Only code nodes bound by real code links or explicit directory anchors form the rigid code spine.
  // Code-isolated non-doc nodes (0 code links, unanchored, e.g. `.nvmrc`/`package.json` on `AGENTS.md`
  // or `oracle.test.ts` + `devcontainer.json` on `README.md`) float freely with docs so unrelated files
  // on opposite sides of a document are never glued into one column to manufacture false cycles.
  const codeAnchoredIds = new Set<string>();
  for (const edge of codeLinks) {
    codeAnchoredIds.add(edge.sourceId);
    codeAnchoredIds.add(edge.targetId);
  }
  if (options.anchors) {
    for (const node of codeNodes) {
      if (options.anchors.has(node.id)) codeAnchoredIds.add(node.id);
    }
  }

  const rawCodeCol = new Map<string, number>();
  codeRanked.columns.forEach((column, idx) => column.forEach(node => rawCodeCol.set(node.id, idx)));
  const activeSpineCols = [...new Set([...codeAnchoredIds].map(id => rawCodeCol.get(id)!))].sort((a, b) => a - b);
  const spineColToVertex = new Map(activeSpineCols.map((col, idx) => [col, idx]));
  const spineCount = activeSpineCols.length;

  const freeNodes = nodes.filter(node => !codeAnchoredIds.has(node.id)).sort((a, b) => a.id.localeCompare(b.id));
  const totalVertices = spineCount + freeNodes.length;
  const vertexOf = new Map<string, number>();
  for (const id of codeAnchoredIds) vertexOf.set(id, spineColToVertex.get(rawCodeCol.get(id)!)!);
  freeNodes.forEach((node, idx) => vertexOf.set(node.id, spineCount + idx));

  const docEdges = links.filter(edge =>
    edge.sourceId !== edge.targetId
    && present.has(edge.sourceId)
    && present.has(edge.targetId)
    && (docIds.has(edge.sourceId) || docIds.has(edge.targetId) || isDocLink(edge.kind))
  );

  // Aggregate directed pair weights (provider -> consumer) on contracted vertices, omitting spine-to-spine
  // doc citations whose relative order is already fixed by the rigid code spine.
  const contractedEdges = new Map<string, { tail: number; head: number; weight: number }>();
  for (const edge of docEdges) {
    const u = vertexOf.get(edge.targetId)!;
    const v = vertexOf.get(edge.sourceId)!;
    if (u === v || (u < spineCount && v < spineCount)) continue;
    const key = `${u}\0${v}`;
    const existing = contractedEdges.get(key);
    if (existing) existing.weight += linksOf(edge);
    else contractedEdges.set(key, { tail: u, head: v, weight: linksOf(edge) });
  }

  // Decompose the contracted graph (rigid code spine + doc edges) into SCCs and break every cyclic SCC
  // while keeping the code spine strictly ordered `0 < 1 < ... < spineCount - 1`.
  const adj: number[][] = Array.from({ length: totalVertices }, () => []);
  for (let s = 0; s + 1 < spineCount; s++) adj[s].push(s + 1);
  for (const { tail, head } of contractedEdges.values()) {
    if (!adj[tail].includes(head)) adj[tail].push(head);
  }
  for (const list of adj) list.sort((a, b) => a - b);

  const visitIndex = new Int32Array(totalVertices).fill(-1);
  const lowLink = new Int32Array(totalVertices);
  const onStack = new Uint8Array(totalVertices);
  const stack: number[] = [];
  let nextIndex = 0;
  const sccs: number[][] = [];
  const visit = (v: number): void => {
    visitIndex[v] = lowLink[v] = nextIndex++;
    stack.push(v);
    onStack[v] = 1;
    for (const w of adj[v]) {
      if (visitIndex[w] < 0) { visit(w); lowLink[v] = Math.min(lowLink[v], lowLink[w]); }
      else if (onStack[w]) lowLink[v] = Math.min(lowLink[v], visitIndex[w]);
    }
    if (lowLink[v] === visitIndex[v]) {
      const comp: number[] = [];
      let w: number;
      do { w = stack.pop()!; onStack[w] = 0; comp.push(w); } while (w !== v);
      sccs.push(comp);
    }
  };
  for (let v = 0; v < totalVertices; v++) if (visitIndex[v] < 0) visit(v);

  const compOf = new Int32Array(totalVertices);
  const posInComp = new Int32Array(totalVertices);
  sccs.forEach((comp, cid) => {
    for (const v of comp) compOf[v] = cid;
    if (comp.length <= 1) return;
    const spines = comp.filter(v => v < spineCount).sort((a, b) => a - b);
    const frees = comp.filter(v => v >= spineCount).sort((a, b) => a - b);
    const members = [...spines, ...frees];
    const localIdx = new Map(members.map((v, i) => [v, i]));
    const n = members.length;
    const weight = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    for (const u of members) {
      const lu = localIdx.get(u)!;
      for (const v of members) {
        if (u === v) continue;
        const pair = contractedEdges.get(`${u}\0${v}`);
        if (pair) weight[lu][localIdx.get(v)!] = pair.weight;
      }
    }
    const order = constrainedFewestReturnsOrder(spines.length, weight);
    order.forEach((localV, pos) => { posInComp[members[localV]] = pos; });
  });

  const isBackVertexEdge = (u: number, v: number): boolean => compOf[u] === compOf[v] && posInComp[u] > posInComp[v];

  // Build acyclic forward constraints on the original nodes and solve jointly with Network Simplex,
  // holding code-anchored columns fixed via `rankAnchoredColumns` (provably conflict-free with the spine).
  const ids = nodes.map(node => node.id);
  const at = new Map(ids.map((id, i) => [id, i]));
  const forwardWeights = new Map<string, { tail: number; head: number; weight: number }>();
  for (const edge of docEdges) {
    const u = vertexOf.get(edge.targetId)!;
    const v = vertexOf.get(edge.sourceId)!;
    if (u === v || (u < spineCount && v < spineCount) || isBackVertexEdge(u, v)) continue;
    const tail = at.get(edge.targetId)!;
    const head = at.get(edge.sourceId)!;
    const key = `${tail}\0${head}`;
    const existing = forwardWeights.get(key);
    if (existing) existing.weight += linksOf(edge);
    else forwardWeights.set(key, { tail, head, weight: linksOf(edge) });
  }
  const forwardPairs: Constraint[] = [...forwardWeights.values()]
    .sort((a, b) => a.tail - b.tail || a.head - b.head)
    .map(({ tail, head, weight }) => ({ tail, head, delta: 1, weight }));

  const pull = Math.max(0, options.pull ?? 0);
  const tie = options.tie ?? "fewest";
  const alignComponents = options.alignComponents ?? "right";
  const codeAnchors = new Map<string, number>();
  for (const id of codeAnchoredIds) codeAnchors.set(id, spineColToVertex.get(rawCodeCol.get(id)!)!);
  const activeAnchors = codeAnchors.size > 0 ? codeAnchors : options.anchors;

  const column = (activeAnchors?.size ? rankAnchoredColumns(ids, forwardPairs, activeAnchors, pull, tie, alignComponents) : null)
    ?? rankColumns(ids.length, forwardPairs, pull, tie, alignComponents);

  const colOf = new Map(ids.map((id, i) => [id, column[i]]));
  const back = new Set(codeRanked.back);
  for (const edge of docEdges) {
    if (colOf.get(edge.targetId)! >= colOf.get(edge.sourceId)!) {
      back.add(edgeKey(edge));
    }
  }
  const columns: ExplorerNodePayload[][] = [];
  nodes.forEach((node, i) => (columns[column[i]] ??= []).push(node));
  for (const list of columns) list.sort((a, b) => a.codeRelativePath.localeCompare(b.codeRelativePath));
  return { columns, back, cycles: codeRanked.cycles };
}

function rankBranchesCore(nodes: ExplorerNodePayload[], links: LocalEdge[], options: RankingOptions = {}): BranchRanking {
  const pull = Math.max(0, options.pull ?? 0);
  const tie = options.tie ?? "fewest";
  const ids = nodes.map(node => node.id);
  const present = new Set(ids);
  const edges = links.filter(edge => edge.sourceId !== edge.targetId && present.has(edge.sourceId) && present.has(edge.targetId));
  // A link runs from the file that depends (its source) to the file it depends on (its target); the picture reads provider to consumer.
  const successors = new Map(ids.map(id => [id, new Set<string>()]));
  for (const edge of edges) successors.get(edge.targetId)!.add(edge.sourceId);
  const index = new Map<string, number>(), low = new Map<string, number>();
  const stack: string[] = [], onStack = new Set<string>(), components: string[][] = [];
  const visit = (id: string): void => {
    index.set(id, index.size); low.set(id, index.get(id)!); stack.push(id); onStack.add(id);
    for (const next of successors.get(id)!) {
      if (!index.has(next)) { visit(next); low.set(id, Math.min(low.get(id)!, low.get(next)!)); }
      else if (onStack.has(next)) low.set(id, Math.min(low.get(id)!, index.get(next)!));
    }
    if (low.get(id) === index.get(id)) {
      const component: string[] = [];
      let member: string;
      do { member = stack.pop()!; onStack.delete(member); component.push(member); } while (member !== id);
      components.push(component);
    }
  };
  for (const id of [...ids].sort()) if (!index.has(id)) visit(id);
  const componentOf = new Map(components.flatMap((members, i) => members.map(id => [id, i] as const)));
  // Every pair of files and the references between them, a pair line counting the links it stands for.
  const referencesOf = new Map<string, number>();
  for (const edge of edges) {
    const pair = `${edge.targetId}\0${edge.sourceId}`;
    referencesOf.set(pair, (referencesOf.get(pair) ?? 0) + linksOf(edge));
  }
  const pairList = [...referencesOf].sort(([x], [y]) => x.localeCompare(y)).map(([pair, weight]) => {
    const [provider, consumer] = pair.split("\0");
    return { provider, consumer, weight };
  });
  // Each cycle's files stand provider-first in the order given for it, else the first of its candidates, the greedy order.
  const rank = new Map<string, number>();
  const cycles: CycleOffer[] = components.filter(members => members.length > 1).map(members => {
    const files = [...members].sort();
    const weight = files.map(provider => files.map(consumer => referencesOf.get(`${provider}\0${consumer}`) ?? 0));
    const key = JSON.stringify([files, weight]);
    const candidates = cycleCandidates(weight).map(order => order.map(member => files[member]));
    const given = options.orders?.get(key);
    const order = given && given.length === files.length && given.every(id => members.includes(id)) ? given : candidates[0];
    order.forEach((id, i) => rank.set(id, i));
    return { key, candidates, order: [...order] };
  });
  const returns = (provider: string, consumer: string): boolean => componentOf.get(provider) === componentOf.get(consumer) && rank.get(provider)! > rank.get(consumer)!;
  const at = new Map(ids.map((id, i) => [id, i]));
  const pairs: Constraint[] = pairList.flatMap(({ provider, consumer, weight }) =>
    returns(provider, consumer) ? [] : [{ tail: at.get(provider)!, head: at.get(consumer)!, delta: 1, weight }]);
  const alignComponents = options.alignComponents ?? "right";
  const column = (options.anchors?.size ? rankAnchoredColumns(ids, pairs, options.anchors, pull, tie, alignComponents) : null)
    ?? rankColumns(ids.length, pairs, pull, tie, alignComponents);
  const back = new Set(edges.filter(edge => returns(edge.targetId, edge.sourceId)).map(edgeKey));
  const columns: ExplorerNodePayload[][] = [];
  nodes.forEach((node, i) => (columns[column[i]] ??= []).push(node));
  for (const list of columns) list.sort((a, b) => a.codeRelativePath.localeCompare(b.codeRelativePath));
  return { columns, back, cycles };
}

/**
 * The ranking's columns for the forward references given, numbered from nought with none empty: the network simplex's
 * least total span, each connected group ended at the last column, and a file that costs the same in several columns
 * placed by the tie rule.
 */
function rankColumns(count: number, pairs: readonly Constraint[], pull: number, tie: "fewest" | "right" | "left", alignComponents: "right" | "left" = "right"): number[] {
  // The pull: a column past every file, toward which each file is drawn by the pull's weight, so that a file stands
  // further right than the spans alone would have it wherever the pull outweighs the spans it lengthens.
  const sink = count;
  const pulls: Constraint[] = pull > 0 ? Array.from({ length: count }, (_, v) => ({ tail: v, head: sink, delta: 0, weight: pull })) : [];
  const column = rankByNetworkSimplex(count + (pull > 0 ? 1 : 0), [...pairs, ...pulls]).position.slice(0, count);
  // Files no reference joins stand apart from one another: by default each connected group ends at the last column
  // ("right"), so chains finish together; under Flow Ancestors "local" each starts at column 0 ("left"), so opening a
  // deeper connected folder never pulls an unrelated ancestor component rightward.
  const group = Array.from({ length: count }, (_, i) => i);
  const find = (v: number): number => (group[v] === v ? v : (group[v] = find(group[v])));
  for (const edge of pairs) group[find(edge.tail)] = find(edge.head);
  const last = Math.max(0, ...column);
  if (alignComponents === "left") {
    const groupFirst = new Map<number, number>();
    for (let v = 0; v < count; v++) groupFirst.set(find(v), Math.min(groupFirst.get(find(v)) ?? Infinity, column[v]));
    for (let v = 0; v < count; v++) column[v] -= groupFirst.get(find(v))!;
  } else {
    const groupLast = new Map<number, number>();
    for (let v = 0; v < count; v++) groupLast.set(find(v), Math.max(groupLast.get(find(v)) ?? 0, column[v]));
    for (let v = 0; v < count; v++) column[v] += last - groupLast.get(find(v))!;
  }
  // A file whose references weigh the same on both sides costs the same in any column between its providers and its
  // consumers (the pull counted on the consumers' side); by the tie rule it takes the column with the fewest other
  // cards, the rightmost among equals, so no stack grows for nothing, or the rightmost or leftmost outright.
  const cards = new Map<number, number>();
  for (const value of column) cards.set(value, (cards.get(value) ?? 0) + 1);
  for (let v = 0; v < count; v++) {
    let inbound = 0, outbound = pull, low = 0, high = last;
    for (const edge of pairs) {
      if (edge.head === v) { inbound += edge.weight; low = Math.max(low, column[edge.tail] + 1); }
      if (edge.tail === v) { outbound += edge.weight; high = Math.min(high, column[edge.head] - 1); }
    }
    if (!inbound || inbound !== outbound) continue;
    let best = column[v];
    const others = (value: number): number => (cards.get(value) ?? 0) - (value === column[v] ? 1 : 0);
    if (tie === "right") best = high;
    else if (tie === "left") best = low;
    else for (let value = low; value <= high; value++) if (others(value) <= others(best)) best = value;
    cards.set(column[v], cards.get(column[v])! - 1);
    cards.set(best, (cards.get(best) ?? 0) + 1);
    column[v] = best;
  }
  const used = [...new Set(column)].sort((a, b) => a - b);
  return column.map(value => used.indexOf(value));
}
