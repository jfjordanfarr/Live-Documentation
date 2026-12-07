/**
 * The World Map view: a board, read from the bundle's board text and the graph,
 * drawn as pieces with doors, wires between them and tinted regions.
 */

import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { WorldMapController, type WorldLayout, type WorldMapApi, type WorldMapOptions } from "./controller";
import type { Shape } from "./layout";
import { buildWorldModel } from "./model";

export type { OpenedDoor, OpenedThing, WorldLayout } from "./controller";
export { heldFiles, resolveDoorSymbol, resolveDoorTarget, resolveWorldThingEntry } from "./way-down";

/** What the World Map view is given: where to draw, the graph, the bundle's board when it carries one, and the doors into the other views. */
export interface WorldMapViewOptions {
  root: HTMLElement;
  graph: LiveDocGraph;
  board?: { path: string; text: string };
  /** Opens a file of the graph in the Local Map, from a link in a pinned panel. */
  onOpenFile?: (file: string) => void;
  /** Opens a thing's folder in the Local Map, by the wheel, a double-click or the link in its pinned panel. */
  onOpenThing?: WorldMapOptions["onOpenThing"];
  /** Opens a door directly in the 2D Local Map in Flow layout, pinned and focused on its real symbol. */
  onOpenDoor?: WorldMapOptions["onOpenDoor"];
  /** Whether a way down carries the question asked on the board (Tuning's Way Down, a trial of 2026-11-22). */
  carriesQuestion?: WorldMapOptions["carriesQuestion"];
  /** Opens a wire as the files at its two ends, from the link in its pinned panel. */
  onOpenWire?: WorldMapOptions["onOpenWire"];
  /** Told which thing with a folder is pinned on the board, and that none is. */
  onPinnedThing?: WorldMapOptions["onPinnedThing"];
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
  /** Ensures the board is rendered, fits cleanly, and pins the matching door (falling back to its piece). */
  focusExternal: (target: { pieceName: string; doorKey?: string }) => void;
  /** The board's active layout (`"structure"` or `"flow"`). */
  layout: () => WorldLayout;
  /** Draws the pinned panel again, for a setting that changes what it offers. */
  refresh: () => void;
  /** The handle a test drives; absent when the bundle carries no board. */
  api?: WorldMapApi;
}

/** Creates the World Map over the bundle's board, or a note saying the bundle has none. */
export function createWorldMapView(options: WorldMapViewOptions): WorldMapView {
  const { root, graph, board, onOpenFile, onOpenThing, onOpenDoor, carriesQuestion, onOpenWire, onPinnedThing } = options;
  if (!board) {
    return noBoard(root, "This bundle carries no board. Build it with <code>npm run live-docs:visualize -- --board &lt;board.md&gt;</code> to draw a World Map.");
  }
  let parsed;
  try {
    parsed = parseBoard(board.text);
  } catch (error) {
    const message = error instanceof LiveDocSyntaxError ? error.message : String(error);
    return noBoard(root, `The board at <code>${escape(board.path)}</code> is not a board: ${escape(message)}`);
  }
  const faults = lintBoard(parsed);
  if (faults.length) {
    return noBoard(root, `The board at <code>${escape(board.path)}</code> has faults: ${faults.map((fault) => escape(fault.message)).join("; ")}`);
  }
  const model = buildWorldModel(parsed, deriveBoardGraph(parsed, graph, board.path), graph);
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
  const render = (): void => {
    if (!controller) {
      controller = new WorldMapController({ root, board: parsed, boardPath: board.path, model, graph, onOpenFile, onOpenThing, onOpenDoor, carriesQuestion, onOpenWire, onPinnedThing });
      (window as Window & { __worldMap?: WorldMapApi }).__worldMap = controller.api;
    }
    if (!rendered) {
      controller.render();
      rendered = true;
    }
  };
  return {
    render,
    dispose: () => {
      controller?.dispose();
      controller = null;
      rendered = false;
    },
    things: model.pieces.flatMap((piece) => (piece.folder ? [{ name: piece.name, folder: piece.folder, shape: piece.shape }] : [])),
    doors,
    focusExternal: (target) => {
      render();
      controller?.focusExternal(target);
    },
    layout: () => controller?.currentLayout() ?? "flow",
    refresh: () => controller?.redrawPanel(),
    get api() {
      return controller?.api;
    }
  };
}

function noBoard(root: HTMLElement, html: string): WorldMapView {
  root.innerHTML = `<div class="world"><div class="world-empty"><div>${html}</div></div></div>`;
  return { render: () => undefined, dispose: () => { root.innerHTML = ""; }, things: [], doors: [], focusExternal: () => undefined, layout: () => "flow", refresh: () => undefined };
}

function escape(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}
