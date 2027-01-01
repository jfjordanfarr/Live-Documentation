/**
 * The World Map view: a board, read from the bundle's board text and the graph,
 * drawn as pieces with doors, wires between them and tinted regions.
 */

import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { tellPath, type ToldStory } from "@live-documentation/engine/live-docs/story";

import type { NestedRepository } from "../../nested-repos";
import { iconButton } from "../../panels/icon-button";
import { readStoredWorldTheme, shownWorldTheme, syncWorldSky, WorldMapController, WORLD_THEME_STORAGE_KEY, type BoardLight, type InsideView, type OpenedDoor, type WorldMapApi, type WorldMapOptions, type WorldMapPrintExport, type WorldMapUrlState } from "./controller";
import type { Shape } from "./layout";
import { buildWorldModel, type WorldFocus, type WorldModel, type WorldSlice } from "./model";
import type { FloorSeen } from "./projection";

export { countPinsByPiece, type InsideView, type OpenedDoor, type OpenedThing, type WorldMapPrintExport, type WorldMapUrlState } from "./controller";
export type { WorldSlice } from "./model";
export { heldFiles, resolveDoorSymbol, resolveDoorTarget, resolveWorldThingEntry } from "./way-down";

/** What the World Map view is given: where to draw, the graph, the bundle's board when it carries one, and the doors into the other views. */
export interface WorldMapViewOptions {
  root: HTMLElement;
  /** At departure, obtain a check for a return to this exact visit in this tab. */
  rememberHistoryEntry: () => () => boolean;
  /** Resolves once the way to the board, if one is being flown, has ended: until then nothing on it takes the keyboard. */
  landed: () => Promise<void>;
  graph: LiveDocGraph;
  board?: { path: string; text: string };
  /** Sanitized display basename for the scan root (defaults to `"."`, never `"Scan root"`). */
  rootName?: string;
  /** A saved board's local key. A temporary board keeps its layout in its controller. */
  storageKey: string | null;
  /** Examples kept inside their parent system, with their own openings. */
  sampleRoots?: readonly string[];
  /** Opens the board author’s description and declarations in the reader. */
  onReadBoard?: () => void;
  /** Mounts (or clears) the board-reader book button beside the World Map header crumb. */
  onBoardBook?: (button: HTMLButtonElement | null) => void;
  /** Opens or closes the shared Appearance popover above the World Map bottom dock. */
  onToggleAppearance?: (trigger: HTMLButtonElement) => void;
  /** Notified whenever the board sky switches between light and dark (including initial restore). */
  onThemeChange?: (theme: "light" | "dark") => void;
  /** What stands at the lower left where the panel stands, a story's card, so that the camera keeps clear of it too. */
  lowerLeft?: () => HTMLElement | null;
  /** Opens a file of the graph in the Local Map, from a link in a pinned panel. */
  onOpenFile?: (file: string) => void;
  /** Opens a workspace-relative directory in the Local Map (e.g. from a nested repository row). */
  onOpenDirectory?: (directory: string) => void;
  /** Optional nested repositories / submodules recorded in the scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
  /** Shows one selected file reference and both of its known ends together in the Local Map. */
  onOpenReference?: WorldMapOptions["onOpenReference"];
  /** Opens a thing's folder in the Local Map, by the wheel, a double-click or the link in its pinned panel. */
  onOpenThing?: WorldMapOptions["onOpenThing"];
  onNearer?: WorldMapOptions["onNearer"];
  onApproach?: WorldMapOptions["onApproach"];
  leftJustNow?: WorldMapOptions["leftJustNow"];
  /** Opens a door directly in the 2D Local Map, pinned and focused on its real symbol. */
  onOpenDoor?: WorldMapOptions["onOpenDoor"];
  /** Whether a way down carries the question asked on the board (Tuning's Way Down, a trial of 2026-11-22). */
  carriesQuestion?: WorldMapOptions["carriesQuestion"];
  /** Opens a wire as the files at its two ends, from the link in its pinned panel. */
  onOpenWire?: WorldMapOptions["onOpenWire"];
  /** Told which thing with a folder is pinned on the board, and that none is. */
  onPinnedThing?: WorldMapOptions["onPinnedThing"];
  saidOn?: WorldMapOptions["saidOn"];
  onPoint?: WorldMapOptions["onPoint"];
  onLast?: WorldMapOptions["onLast"];
  /** True when hydrated inside the zero-CLI standalone browser scanning page. */
  scannedInPage?: boolean;
  /** Initial World Map state restored from a shared `?s=` link. */
  initialState?: WorldMapUrlState;
  /** Initial derived board slice restored from `ask.slice`. */
  initialSlice?: WorldSlice | null;
  /** Notified whenever user interaction changes the World Map's shareable state (pinned target, Built on, or layout). */
  onStateChange?: WorldMapOptions["onStateChange"];
  /** Notified whenever the user focuses or clears a derived World Map slice. */
  onSliceChange?: WorldMapOptions["onSliceChange"];
}

/** One file-backed exterior door served by a board piece, keyed identically to `WorldMapController`'s drawn doors. */
export interface WorldDoorEntry {
  pieceName: string;
  pieceFolder: string;
  doorKey: string;
  doorName: string;
  doorKind: string;
  filePath: string;
  /** True when a call wire lands on this door so the World Map draws a clickable wall port for it. */
  drawn: boolean;
}

/** The World Map view as the client holds it: drawn, disposed, and driven by tests through its handle. */
export interface WorldMapView {
  render: () => void;
  dispose: () => void;
  /** The board's things that have a folder, by their board names and World Map primitive shape. */
  things: ReadonlyArray<{ name: string; folder: string; shape: Shape }>;
  /** Every file-backed exterior door served by the board's pieces, with its `offers:<piece>:<door>` board key. */
  doors: ReadonlyArray<WorldDoorEntry>;
  /** Identify the verified reference on return, even when the recipient first opens the Local Map. */
  markReference: (line: WireLine) => void;
  /** Ensures the board is rendered, fits cleanly, and pins the matching door (falling back to its piece). */
  focusExternal: (target: { pieceName: string; doorKey?: string }) => void;
  /** The board's stories, each step with what it stands on. */
  stories: readonly ToldStory[];
  /** A found path told as a story: over the board from one system into the next, or by its files alone where there is no board. */
  tell: (route: Parameters<typeof tellPath>[0]) => ToldStory;
  /** Presses one thing of the board, with the way walked before it kept drawn, and frames it with what is one step from it; with none, the whole way at once. */
  stand: (before: readonly WorldFocus[], focus: WorldFocus | null) => void;
  /** The board lies round the inside of a building that another view shows; with nothing, it is the board again, as it was seen before or, to `stay`, as it lies. */
  lieRound: (view: InsideView | null, stay?: boolean) => void;
  /** How the board is seen when nothing else is shown, and where the floor of a building stands then, or without a name the ground of them all. */
  seen: (piece: string) => FloorSeen | null;
  /** The colour of the ground a building stands on. */
  groundUnder: (piece: string) => string | null;
  /** What this board shows, including a linked choice, even before the first draw. */
  connections: () => boolean;
  /** The viewer's own choice on this board, independent of any link. */
  ownConnections: () => boolean;
  /** Restore only the displayed wires without saving a preference, moving the camera or changing pins. */
  showConnections: (value: boolean) => void;
  /** The viewer chose Show connections: it is kept, also while another view shows the board. */
  chooseConnections: (value: boolean) => void;
  /** Active World Map board sky theme (`"light"` or `"dark"`), a linked one included. */
  theme: () => BoardLight;
  /** The viewer's own choice of it, independent of any link. */
  ownTheme: () => BoardLight;
  /** Show the board by day or by night without saving a preference. */
  showTheme: (theme: BoardLight) => void;
  /** Switches the World Map board sky between light and dark. */
  toggleTheme: () => void;
  /** Current shareable World Map state (`pinned`, `pins`, `under`, `connections`) for `?s=` links; undefined when no board exists. */
  urlState: () => WorldMapUrlState | undefined;
  /** Restores World Map state from a shared `?s=` link or Back/Forward entry without overwriting viewer localStorage. */
  applyUrlState: (state?: WorldMapUrlState) => void;
  /** Current derived World Map slice, or `null` when showing the full board. */
  getSlice: () => WorldSlice | null;
  /** Apply or clear a derived World Map slice without touching held pins or localStorage. */
  setSlice: (slice: WorldSlice | null) => void;
  /** Clears every held World Map pin in one call so unified Pin Tray `Clear all` stays synchronized. */
  clearAllPins: () => void;
  /** Updates retained Local Map pin count badges on owning World Map pieces. */
  setRetainedPinCounts: (counts: ReadonlyMap<string, number>) => void;
  /** Returns a standalone print-ready SVG snapshot of the current World Map view and active legend. */
  exportSvgForPrint: () => WorldMapPrintExport | null;
  /** Draws the pinned panel again, for a setting that changes what it offers. */
  refresh: () => void;
  /** The handle a test drives; absent when the bundle carries no board. */
  api?: WorldMapApi;
}

/** On Back, reopen only the Offers list we left and return to the same link in its freshly rendered rows. */
function rememberOffer(root: HTMLElement, door: OpenedDoor, returning: () => boolean, landed: () => Promise<void>): (() => void) | undefined {
  const panel = `.world-evidence.pinned[data-pin="piece:${CSS.escape(door.piece)}"]`;
  const offers = `${panel} details.offers`;
  const source = root.querySelector(`${offers}[open]`);
  if (!source || door.role !== "offers") return;
  const kind = door.kind ? `[data-open-served-kind="${CSS.escape(door.kind)}"]` : "";
  const link = `a[data-open-served-name="${CSS.escape(door.name)}"][data-open-served-file="${CSS.escape(door.file)}"]${kind}`;
  const selector = source.querySelector(`${link}.door-symbol:focus`) ? `${link}.door-symbol` : `${link}.door`;
  if (!source.querySelector(selector)) return;
  const scroll = source.closest(".ev-body")?.scrollTop ?? 0;
  return () => {
    if (!returning()) return;
    const list = root.querySelector<HTMLDetailsElement>(offers);
    if (!list) return;
    // The controller populates the rows and sizes the panel on the first native toggle.
    list.addEventListener("toggle", () => {
      if (!list.open || !list.closest(".view-container.active")) return;
      const target = list.querySelector<HTMLAnchorElement>(selector);
      const body = list.closest(".ev-body");
      if (!target || !body) return;
      body.scrollTop = scroll;
      void landed().then(() => target.focus());
    }, { once: true });
    list.open = true;
  };
}

/** The button that opens what the board's author wrote, with how much is on the board in its tooltip. */
function boardBook({ title, pieces, regions, crossings }: WorldModel, path: string, read: () => void): HTMLButtonElement {
  const many = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;
  const book = iconButton(`Read ${title}`, '<path d="M12 6C9 4 6 4 2 4v15q5 0 10 2q5-2 10-2V4c-4 0-7 0-10 2Zm0 0v15"/>');
  book.title = `Read ${title} · ${[many(pieces.length, "system"), ...regions.length ? [many(regions.length, "region")] : [], ...crossings.length ? [many(crossings.length, "crossing")] : []].join(", ")}`;
  book.dataset.docPath = path;
  book.className = "frame-board-book";
  book.addEventListener("click", read);
  return book;
}

/** Creates the World Map over the bundle's board, or a note saying the bundle has none. */
export function createWorldMapView(options: WorldMapViewOptions): WorldMapView {
  const { root, graph, board, rootName, nestedRepositories, onReadBoard, onBoardBook, onToggleAppearance, onThemeChange, onOpenFile, onOpenDirectory, onOpenReference, onOpenThing, onNearer, onOpenDoor, carriesQuestion, onOpenWire, onPinnedThing, onPoint, onLast, scannedInPage, initialState, initialSlice, onStateChange, onSliceChange } = options;
  if (!board) {
    return noBoard(
      root,
      scannedInPage
        ? "This single-folder scan carries no multi-system board yet. Explore its files in Local Map or Knowledge Center."
        : "This bundle carries no board. Build it with <code>npm run live-documentation:visualize -- --board &lt;board.md&gt;</code> to draw a World Map.",
      graph
    );
  }
  let parsed;
  try {
    parsed = parseBoard(board.text);
  } catch (error) {
    const message = error instanceof LiveDocSyntaxError ? error.message : String(error);
    return noBoard(root, `The board at <code>${escape(board.path)}</code> is not a board: ${escape(message)}`, graph);
  }
  const faults = lintBoard(parsed);
  if (faults.length) {
    return noBoard(root, `The board at <code>${escape(board.path)}</code> has faults: ${faults.map((fault) => escape(fault.message)).join("; ")}`, graph);
  }
  const joined = deriveBoardGraph(parsed, graph, board.path, options.sampleRoots);
  const model = buildWorldModel(parsed, joined, graph, nestedRepositories);
  // What the author wrote belongs to the board and not to this map: its button is there from the start, also where the page opens
  // on the one scene and this map is never drawn. Made when the map was first drawn, it was missing there (January 1, 2027).
  const book = onReadBoard ? boardBook(model, board.path, onReadBoard) : null;
  onBoardBook?.(book);
  const drawnDoorKeys = new Set(
    model.roads
      .filter((road) => road.kind === "call" && road.door?.name)
      .map((road) => `offers:${road.to}:${road.door!.name}`)
  );
  const doors: WorldDoorEntry[] = model.pieces.flatMap((piece) => {
    const pieceFolder = piece.folder;
    if (pieceFolder === undefined) {
      return [];
    }
    return piece.doors.flatMap((door) => {
      if (!door.file) return [];
      const doorKey = `offers:${piece.name}:${door.name}`;
      return [{
        pieceName: piece.name,
        pieceFolder,
        doorKey,
        doorName: door.name,
        doorKind: door.kind,
        filePath: door.file,
        drawn: drawnDoorKeys.has(doorKey)
      }];
    });
  });
  let controller: WorldMapController | null = null;
  let rendered = false;
  let pendingReference: WireLine | undefined;
  let returnToOffer: (() => void) | undefined;
  let pendingState: WorldMapUrlState | undefined = initialState;
  let pendingSlice: WorldSlice | null | undefined = initialSlice;
  let pendingPinCounts: ReadonlyMap<string, number> | undefined;
  // The board can be shared or restored while still hidden. Keep its preference here so a temporary board
  // and a browser with storage blocked also remember the viewer's own choice through Back and Forward.
  const key = options.storageKey && `${options.storageKey}.connections`;
  let ownConnections = false;
  try {
    const saved = key && window.localStorage.getItem(key);
    if (saved === "on" || saved === "off") ownConnections = saved === "on";
  } catch {
    // A browser can deny storage. The board starts with its default.
  }
  const rememberConnections = (value: boolean): void => {
    ownConnections = value;
    pendingState = { ...pendingState, connections: value };
    try {
      if (key) window.localStorage.setItem(key, value ? "on" : "off");
    } catch {
      // The choice still lives for this board's lifetime.
    }
  };
  let ownTheme = readStoredWorldTheme();
  const rememberTheme = (theme: BoardLight): void => {
    ownTheme = theme;
    try {
      window.localStorage.setItem(WORLD_THEME_STORAGE_KEY, theme);
    } catch {
      // The choice still lives for this board's lifetime.
    }
  };
  const displayState = (): WorldMapOptions["initialState"] => ({ ...pendingState, connections: pendingState?.connections ?? ownConnections });
  const render = (): void => {
    if (!controller) {
      onBoardBook?.(book);
      controller = new WorldMapController({ root, board: parsed, boardPath: board.path, rootName, storageKey: options.storageKey,
        model, graph, book: { button: book, inBar: onBoardBook !== undefined }, onToggleAppearance, onThemeChange, onOpenFile, onOpenDirectory, onOpenReference, onOpenThing, onNearer, onApproach: options.onApproach, leftJustNow: options.leftJustNow,
        onOpenDoor: onOpenDoor && (door => {
          returnToOffer = rememberOffer(root, door, options.rememberHistoryEntry(), options.landed);
          onOpenDoor(door);
        }),
        lowerLeft: options.lowerLeft, saidOn: options.saidOn, carriesQuestion, onOpenWire, onPinnedThing, onPoint, onLast, initialState: displayState(), rememberConnections, rememberTheme, initialSlice: pendingSlice, onStateChange, onSliceChange });
      (window as Window & { __worldMap?: WorldMapApi }).__worldMap = controller.api;
      if (pendingPinCounts) {
        controller.setRetainedPinCounts(pendingPinCounts);
      }
    }
    if (!rendered) {
      controller.render();
      rendered = true;
    }
    if (pendingReference) {
      controller.markReference(pendingReference);
      pendingReference = undefined;
    }
  };
  return {
    render,
    dispose: () => {
      controller?.dispose();
      onBoardBook?.(null);
      returnToOffer = undefined;
      controller = null;
      rendered = false;
    },
    things: model.pieces.flatMap((piece) => (piece.folder !== undefined ? [{ name: piece.name, folder: piece.folder, shape: piece.shape }] : [])),
    doors,
    markReference: (line) => { pendingReference = line; },
    focusExternal: (target) => {
      render();
      controller?.focusExternal(target);
    },
    stories: joined.stories ?? [],
    tell: (route) => tellPath(route, graph, joined),
    stand: (before, focus) => {
      render();
      controller?.stand(before, focus);
    },
    lieRound: (view, stay) => {
      if (view) render();
      controller?.lieRound(view, stay);
    },
    seen: (piece) => {
      render();
      return controller?.seen(piece) ?? null;
    },
    groundUnder: (piece) => controller?.groundUnder(piece) ?? null,
    connections: () => controller?.showsConnections() ?? pendingState?.connections ?? ownConnections,
    ownConnections: () => ownConnections,
    showConnections: (value) => {
      pendingState = { ...pendingState, connections: value };
      controller?.displayConnections(value);
    },
    chooseConnections: (value) => {
      if (controller) controller.setConnections(value);
      else rememberConnections(value);
    },
    theme: shownWorldTheme,
    ownTheme: () => ownTheme,
    showTheme: (theme) => {
      syncWorldSky(theme);
      controller?.displayTheme(theme);
    },
    toggleTheme: () => {
      if (controller) {
        controller.setTheme(controller.getTheme() === "dark" ? "light" : "dark");
      } else {
        const other = shownWorldTheme() === "dark" ? "light" : "dark";
        rememberTheme(other);
        syncWorldSky(other);
      }
    },
    urlState: () => controller?.urlState() ?? pendingState,
    applyUrlState: (next) => {
      pendingState = next;
      if (next && "slice" in next) pendingSlice = next.slice ?? null;
      if (controller && rendered) {
        controller.applyUrlState(displayState());
        if (returnToOffer && root.closest(".view-container.active")) {
          returnToOffer();
          returnToOffer = undefined;
        }
      }
    },
    getSlice: () => controller?.getSlice() ?? (pendingSlice ?? null),
    setSlice: (slice) => {
      pendingSlice = slice;
      if (controller && rendered) controller.setSlice(slice);
    },
    clearAllPins: () => {
      pendingState = pendingState ? { ...pendingState, pinned: null, pins: [] } : pendingState;
      controller?.clearAllPins();
    },
    setRetainedPinCounts: (counts) => {
      pendingPinCounts = new Map(counts);
      controller?.setRetainedPinCounts(pendingPinCounts);
    },
    exportSvgForPrint: () => controller?.exportSvgForPrint() ?? null,
    refresh: () => controller?.redrawPanel(),
    get api() {
      return controller?.api;
    }
  };
}

function noBoard(root: HTMLElement, html: string, graph: LiveDocGraph): WorldMapView {
  root.innerHTML = `<div class="world"><div class="world-empty"><div>${html}</div></div></div>`;
  return { render: () => undefined, dispose: () => { root.innerHTML = ""; }, things: [], doors: [], markReference: () => undefined, focusExternal: () => undefined, stories: [], tell: (route) => tellPath(route, graph), stand: () => undefined, lieRound: () => undefined, seen: () => null, groundUnder: () => null, connections: () => false, ownConnections: () => false, showConnections: () => undefined, chooseConnections: () => undefined, theme: () => "light", ownTheme: () => "light", showTheme: () => undefined, toggleTheme: () => undefined, urlState: () => undefined, applyUrlState: () => undefined, getSlice: () => null, setSlice: () => undefined, clearAllPins: () => undefined, setRetainedPinCounts: () => undefined, exportSvgForPrint: () => null, refresh: () => undefined };
}

function escape(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}
