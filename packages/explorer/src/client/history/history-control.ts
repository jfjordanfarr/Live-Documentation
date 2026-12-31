/**
 * The history control of the 2D and 3D Local Maps: the scrubber along the bottom and
 * the step panel beside the picture, backed lazily by a chunked binary `history.fpk`
 * companion (`HistoryPackReader`). Opening loads only the pack's header/footer/index/head/paths
 * and the single active `SHAPE_CHUNK` (zero `ROWS_CHUNK` and zero `WORDS_PART` reads),
 * fetching additional `SHAPE_CHUNK`s on demand as the user scrubs across chunk boundaries
 * or pins items for full-timeline ticks.
 *
 * Computes historical `testCoverage` and `docCoverage` maps once per `HistoryMoment`
 * from each step's own `shape.edges` and `shape.docLinks` so both 3D sphere backing marks
 * and 2D card rings stay truthful across commits without leaking today's prose.
 *
 * @module history-control
 */

import { isReference, type Held } from "@live-documentation/engine/live-docs/address";
import type { ShapeTimeline } from "@live-documentation/engine/live-docs/history/format";
import { stepsMatching } from "@live-documentation/engine/live-docs/history/queries";
import { changeAt, commitAt, commitCount, headOf, seek, timelineOfReader, type TimelineInput } from "@live-documentation/engine/live-docs/history/sequence";
import { stepFileRoles } from "@live-documentation/engine/live-docs/history/shape";
import { followPath, followPins, stirsFor, ticksFor, type FollowedPath, type Pins, type Ticks } from "@live-documentation/engine/live-docs/history/ticks";
import type { HistoryPackReader } from "@live-documentation/stored-form/history";

import type { BundledHistory } from "../../shared/staticExplorerData";
import type { ExplorerNodePayload } from "../../shared/types";
import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "../graph-helpers";
import type { NestedRepository } from "../nested-repos";
import type { HistoryTuning } from "../types";
import { pairKey } from "../views/forceGraphEmphasis";
import { HistoryCursor } from "./cursor";
import { historicalDirectories, historicalNode, historicalOrigin, referenceAt } from "./file-identity";
import type { HistoryChanges, HistoryMoment } from "./moment";
import { rangedTickModel, type HistoryRange } from "./navigation";
import { NO_RENAMES, type Renames } from "./rekey";
import { createScrubber } from "./scrubber";
import { relatedDocLinksOf, snapshotGraphOf } from "./snapshot";
import { createStepPanel } from "./step-panel";
import { stepSummary } from "./step-summary";
import { nextStop, type TickModel } from "./tick-model";
import { slideToHold } from "./zoom";

/** What the control is made with. */
export interface HistoryControlOptions {
  /** Where the scrubber and the panel stand: the Local Map views container. */
  parent: HTMLElement;
  /** The element whose `--history-room` says how much of the bottom the open scrubber takes from the controls over it. */
  room: HTMLElement;
  /** The history the bundle says it carries; undefined when none, and then the control is not offered until attached. */
  bundled: BundledHistory | undefined;
  /** Opens the lazy `HistoryPackReader` on demand. */
  load(): Promise<HistoryPackReader>;
  /** A reader opened before the page started, when the address named a commit. */
  preloaded?: HistoryPackReader;
  /** Selection lookup: current files plus validated historical identities. The canonical current graph stays separate. */
  nodesById: Map<string, ExplorerNodePayload>;
  /** Show the moment, or today (null), re-keyed through the renames, fed at the energy, or at the tuning's when none. */
  onMoment(moment: HistoryMoment | null, renames: Renames, energy?: number, changes?: HistoryChanges | null): void;
  /** Feed the standing picture at the tuning's energy. */
  onSettle(): void;
  /** The commit the address carries changed: the id, or null for today. */
  onCommit(commit: string | null): void;
  onAuthors(shown: boolean): void;
  /** Pin a file of today (or a retained historical file) by its id. */
  onPinFile(path: string): void;
  /** Whether today's bundle carries a document, which the step panel can then open. */
  hasDocument(path: string): boolean;
  /** Separately versioned nested repositories recorded in today's scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
  /** Read a document the bundle carries, by its path. */
  onReadDocument(path: string): void;
  /** The control opened, closed, or gained a newly attached history pack. */
  onOpenChange(): void;
  /** The scrubber's own speed control chose a rate, in steps a second (2026-10-31). */
  onPlayRate(rate: number): void;
}

/** What the client tells the control at every change of state. */
export interface HistoryContext {
  /** Whether the Local Map is the view shown. */
  visible: boolean;
  /** Today's pins, for the ticks: the pinned files and the open directories. */
  pins: Pins;
  /** Today's subject, followed with the pins so that the view finds it at the moment. */
  subject: string | null;
  showAuthors: boolean;
  tuning: HistoryTuning;
}

/** The control as the client drives it. */
export interface HistoryControl {
  /** Whether a history pack is bundled or attached. */
  readonly available: boolean;
  isOpen(): boolean;
  toggle(): void;
  /** Stop playback for deliberate investigation without closing the timeline or changing its moment. */
  pause(): void;
  /** Make room for an evidence reader while keeping the scrubber available. */
  hideDetails(): void;
  /** Bring a retained file to the nearest moment in which it exists, keeping its identity. */
  showFile(id: string): void;
  /** Show the moment an address names, or today for null; opens the control for a commit, loading the pack first. */
  showCommit(commit: string | null): Promise<void>;
  /** Leaving Local Map: the picture returns to today and the control closes. */
  leave(): void;
  sync(context: HistoryContext): void;
  /** Why a held thing does not stand at the moment shown, or null when it does or today is shown. */
  absence(item: Held): string | null;
  /** Load the needed history before restoring references, including Back after reloading a place without history. */
  restoreReferences(ids: readonly string[], needsMoment?: boolean): Promise<void>;
  /** Whether a file path existed at any moment in this loaded history. */
  hasFile(path: string): boolean;
  /** Whether a directory is known in this history, even if it has no files at the displayed moment. */
  hasDirectory(directory: string): boolean;
  /** Full commit identifiers in this loaded history, or empty when none is loaded. */
  commits(): readonly string[];
  /** Attach a freshly opened local `history.fpk` pack at runtime (for example from Knowledge Center's picker on `file://`). */
  attach(reader: HistoryPackReader): Promise<void>;
  /** Returns the loaded `HistoryPackReader` (loading it if available), used by scan-growth first-commit ordering. */
  loadReader(): Promise<HistoryPackReader | null>;
}

/** The space the open scrubber takes from the bottom, beyond its own height. */
const ROOM_GAP = 10;

/** Why the history begins where it does, when it is cut there; null when it begins where the repository did. */
export function truncatedWords(sequence: TimelineInput): string | null {
  const head = headOf(sequence);
  if (head.source.shallow) return "The clone is shallow: what came before this commit is not known.";
  if (commitAt(sequence, 0).id !== head.source.knowledgeBegins) {
    return "The export carries the history from this commit on; what came before is not in it.";
  }
  return null;
}

/** Latest step index at which each file path existed in the history sequence. */
export function historicalFiles(sequence: TimelineInput): Map<string, number> {
  const latest = new Map<string, number>();
  const base = seek(sequence, 0);
  for (const path of base.files.keys()) latest.set(path, 0);
  const last = commitCount(sequence) - 1;
  for (let step = 1; step <= last; step += 1) {
    const change = changeAt(sequence, step);
    for (const [path] of change.born) latest.set(path, step);
    for (const [from, to] of change.renamed) {
      latest.set(from, step - 1);
      latest.set(to, step);
    }
    for (const path of change.dead) latest.set(path, step - 1);
  }
  const head = seek(sequence, last);
  for (const path of head.files.keys()) latest.set(path, last);
  return latest;
}

/** Recovers a snapshot node for a past-only plain file path at a known step without inventing prose. */
export function historicalNodeAt(sequence: TimelineInput, path: string, step: number): ExplorerNodePayload | undefined {
  const graph = snapshotGraphOf(seek(sequence, step));
  const node = graph.nodes.find(file => file.id === path);
  return node ? { ...node, id: path } : undefined;
}

function allShapeChunksLoaded(reader: HistoryPackReader): boolean {
  return reader.stats().shapeChunksLoaded >= reader.index.shapeChunks.length;
}

function hasStepRange(reader: HistoryPackReader, lo: number, hi: number): boolean {
  const clampedLo = Math.max(0, Math.min(lo, reader.stepCount));
  const clampedHi = Math.max(clampedLo, Math.min(hi, reader.stepCount));
  const cLo = reader.chunkIndexOf(clampedLo);
  const cHi = reader.chunkIndexOf(clampedHi);
  for (let c = cLo; c <= cHi; c += 1) {
    if (!reader.hasShapeChunkFor(reader.index.shapeChunks[c].startStep)) return false;
  }
  return true;
}

async function ensureStepRange(reader: HistoryPackReader, lo: number, hi: number): Promise<void> {
  const clampedLo = Math.max(0, Math.min(lo, reader.stepCount));
  const clampedHi = Math.max(clampedLo, Math.min(hi, reader.stepCount));
  const cLo = reader.chunkIndexOf(clampedLo);
  const cHi = reader.chunkIndexOf(clampedHi);
  const missing: Promise<unknown>[] = [];
  for (let c = cLo; c <= cHi; c += 1) {
    const desc = reader.index.shapeChunks[c];
    if (!reader.hasShapeChunkFor(desc.startStep)) missing.push(reader.shapeChunk(c));
  }
  if (missing.length > 0) await Promise.all(missing);
}

/** Required chunk span for moving from `fromStep` to `targetStep`, reading `stepSummary(targetStep)` and following to `last`. */
function spanForStep(reader: HistoryPackReader, fromStep: number, targetStep: number): [number, number] {
  const lo = targetStep > 0 ? Math.min(fromStep, targetStep - 1) : 0;
  return [Math.max(0, lo), reader.stepCount];
}

/** Make the control under the Local Map view, its scrubber and panel hidden until opened. */
export function createHistoryControl(options: HistoryControlOptions): HistoryControl {
  let hasBundled = options.bundled !== undefined;
  let reader: HistoryPackReader | null = options.preloaded ?? null;
  let sequence: ShapeTimeline | null = reader ? timelineOfReader(reader) : null;
  let knownDirectories = reader && sequence && allShapeChunksLoaded(reader) ? historicalDirectories(sequence) : new Set<string>();
  let knownFiles = reader && sequence && allShapeChunksLoaded(reader) ? historicalFiles(sequence) : new Map<string, number>();
  const registeredOrigins = new Map<string, number>();
  let loading: Promise<HistoryPackReader> | null = null;
  let loadingAllShapes: Promise<void> | null = null;
  let cursor: HistoryCursor | null = reader && sequence && reader.hasShapeChunkFor(reader.stepCount) ? new HistoryCursor(sequence) : null;
  let open = false;
  /** The moment shown; null for today. */
  let moment: HistoryMoment | null = null;
  let placedWithoutTick = false;
  let dragging = false;
  let playing: number | null = null;
  let playingRate = 0;
  let notice: string | null = null;
  /** Monotonic guard preventing an earlier async cross-chunk read from overwriting a newer scrub position. */
  let moveGeneration = 0;
  /** True while an async cross-chunk move is in flight (prevents play timer from stacking overlapping fetches). */
  let moveInFlight = false;
  /** Whether the step panel shows; hidden by a person's choice, it is shown again when the history is next opened. */
  let detailsShown = true;
  let range: HistoryRange | null = null;
  /** The tick model the scrubber shows, whose marks play follows when it plays the marks (2026-11-19). */
  let shownModel: TickModel | null = null;
  let emphasizedStep: number | null = null;
  const todayIds = new Set([...options.nodesById.values()].filter(node => !node.id.startsWith("history:") && node.archetype !== "related-doc").map(node => node.id));
  let ticksKey = "";
  let ticks: Ticks = { major: [], minor: [] };
  let context: HistoryContext = { visible: false, pins: { files: [], directories: [] }, subject: null, showAuthors: false, tuning: { axis: "time", granularity: "auto", playRate: 2, changeEmphasis: "glow" } };

  const scrubber = createScrubber({
    parent: options.parent,
    onScrub: step => { pause(); dragging = true; scrub(step); },
    onRest: step => { pause(); dragging = false; rest(step); },
    onPlay: wanted => { if (wanted) play(); else pause(); },
    onRate: rate => options.onPlayRate(rate),
    onAuthors: shown => options.onAuthors(shown),
    onDetails: shown => { detailsShown = shown; refresh(); },
    onRange: next => { pause(); range = next; refresh(); },
    // A zoom or a pan only changes what the track shows: play goes on, and the step may stand outside (2026-11-19).
    onView: next => { range = next; refresh(); },
    onMove: step => { pause(); dragging = false; if (range) range = slideToHold(range, step); rest(step); }
  });
  const panel = createStepPanel({
    parent: options.parent,
    onChooseFile: (path, step) => {
      pause();
      if (!reader || !sequence) return;
      const runChoose = (): void => {
        rest(step);
        options.onPinFile(registerFile(path, step));
      };
      if (allShapeChunksLoaded(reader)) {
        runChoose();
      } else {
        void ensureAllShapes().then(runChoose, () => undefined);
      }
    },
    hasDocument: path => options.hasDocument(path),
    onReadDocument: path => options.onReadDocument(path),
    onHide: () => {
      detailsShown = false;
      refresh();
      // The button that had the focus is gone with the panel: the focus goes to the toggle that brings it back.
      scrubber.focusDetails();
    },
    // Reading the whole step stops on it; closing the dialog does not play on (2026-11-11).
    onOpenStep: () => pause()
  });

  function ensureAllShapes(): Promise<void> {
    if (!reader || !sequence) return Promise.resolve();
    if (allShapeChunksLoaded(reader)) {
      if (knownDirectories.size === 0) knownDirectories = historicalDirectories(sequence);
      if (knownFiles.size === 0) knownFiles = historicalFiles(sequence);
      return Promise.resolve();
    }
    const activeReader = reader;
    loadingAllShapes ??= activeReader.ensureAllShapeChunks().then(() => {
      if (reader !== activeReader || !sequence) return;
      knownDirectories = historicalDirectories(sequence);
      knownFiles = historicalFiles(sequence);
      ticksKey = "";
      refresh();
    }).catch((error: unknown) => {
      loadingAllShapes = null;
      notice = error instanceof Error ? error.message : String(error);
      refresh();
      throw error;
    });
    return loadingAllShapes;
  }

  /** Known origin step for a past-only file (registered in this session, legacy `history:` id, or indexed from loaded shapes). */
  function pastOriginOf(history: ShapeTimeline, id: string): { path: string; step: number } | null {
    const registered = registeredOrigins.get(id);
    if (registered !== undefined) return { path: id, step: registered };
    const legacy = historicalOrigin(history, id);
    if (legacy) return legacy;
    if (!todayIds.has(id)) {
      const step = knownFiles.get(id);
      if (step !== undefined) return { path: id, step };
    }
    return null;
  }

  /** Follows a today file or past-only plain path to `step`. */
  function followId(history: ShapeTimeline, id: string, step: number): FollowedPath {
    const origin = pastOriginOf(history, id);
    if (origin) return followPath(history, origin.path, origin.step, step);
    return referenceAt(history, id, step);
  }

  /** Register a past-only file by its plain path (never a `history:` prefix) without adding it to today's graph. */
  function registerFile(path: string, step: number): string {
    const history = sequence!;
    const last = commitCount(history) - 1;
    const today = followPath(history, path, step, last);
    if (today.path !== null && todayIds.has(today.path)) return today.path;
    let id = path;
    if (todayIds.has(id)) {
      const beginning = followPath(history, path, step, 0);
      const birth = beginning.path === null ? beginning.step : 0;
      const original = followPath(history, path, step, birth).path;
      if (original !== null && !todayIds.has(original)) id = original;
    }
    registeredOrigins.set(id, step);
    if (!todayIds.has(id)) {
      const graph = moment?.step === step ? moment.graph : snapshotGraphOf(seek(history, step));
      const node = graph.nodes.find(file => file.id === path);
      if (node) {
        const existing = options.nodesById.get(id);
        if (existing) Object.assign(existing, node, { id });
        else options.nodesById.set(id, { ...node, id });
      }
    }
    return id;
  }

  async function installReader(opened: HistoryPackReader, initialStep?: number): Promise<HistoryPackReader> {
    const target = initialStep !== undefined ? Math.max(0, Math.min(initialStep, opened.stepCount)) : opened.stepCount;
    const [lo, hi] = spanForStep(opened, target, target);
    await ensureStepRange(opened, lo, hi);
    reader = opened;
    sequence = timelineOfReader(opened);
    loadingAllShapes = null;
    knownDirectories = allShapeChunksLoaded(opened) ? historicalDirectories(sequence) : new Set<string>();
    knownFiles = allShapeChunksLoaded(opened) ? historicalFiles(sequence) : new Map<string, number>();
    registeredOrigins.clear();
    cursor = new HistoryCursor(sequence, opened.stepCount);
    ticksKey = "";
    ticks = { major: [], minor: [] };
    notice = null;
    return opened;
  }

  function ensureLoaded(initialStep?: number): Promise<HistoryPackReader> {
    if (reader && sequence && cursor) {
      if (initialStep !== undefined) {
        const [lo, hi] = spanForStep(reader, cursor.step, initialStep);
        if (!hasStepRange(reader, lo, hi)) {
          const activeReader = reader;
          return ensureStepRange(activeReader, lo, hi).then(() => activeReader);
        }
      }
      return Promise.resolve(reader);
    }
    loading ??= options.load()
      .then(loaded => installReader(loaded, initialStep))
      .catch((error: unknown) => {
        loading = null;
        notice = error instanceof Error ? error.message : String(error);
        refresh();
        throw error;
      });
    return loading;
  }

  /**
   * The moment at the cursor's step. Computes `graph`, `relatedDocLinks`, and historical
   * `testCoverage`/`docCoverage` once from the step's shape so 3D and 2D consume identical facts.
   */
  function momentAt(step: number): HistoryMoment {
    const history = sequence!;
    const at = cursor!;
    const last = at.last;
    const shape = at.shape;
    const files = new Map<string, string | undefined>();
    const references = new Map<string, string>();
    const directories = new Map<string, string>();
    const known = followPins(history, { files: [], directories: context.pins.directories }, last, step);
    context.pins.directories.forEach((directory, index) => directories.set(directory, known.directories[index]));
    // What the step changed, for the picture's emphasis: directly changed surviving files (`changedFiles`),
    // plus unchanged affected wire/doc-link neighbours (`changed` = `allLit`), deletions (`deletedFiles`),
    // and pairs whose wire came or changed (`changedPairs`). The base changed nothing.
    const change = changeAt(history, step);
    const roles = step > 0 ? stepFileRoles(change) : null;
    const changed = roles ? roles.allLit : new Set<string>();
    const changedFiles = roles ? roles.directLive : new Set<string>();
    const deletedFiles = roles ? roles.deleted : new Set<string>();
    const changedPairs = new Set<string>();
    if (step > 0) {
      for (const [from, to] of [...change.edgesAdded, ...change.edgesChanged]) changedPairs.add(pairKey(from, to));
    }
    const graph = snapshotGraphOf(shape);
    const relatedDocLinks = relatedDocLinksOf(shape);
    const nodesByIdAtStep = new Map(graph.nodes.map(node => [node.id, node]));
    const testCoverage = buildTestCoverageMap(graph, resolveLinkEndpoint, nodesByIdAtStep);
    const docCoverage = buildDocCoverageMap(graph, resolveLinkEndpoint, nodesByIdAtStep, relatedDocLinks);
    return {
      step,
      commit: commitAt(history, step),
      graph,
      relatedDocLinks,
      testCoverage,
      docCoverage,
      changed,
      changedFiles,
      deletedFiles,
      changedPairs,
      fileAt(todayPath) {
        if (!files.has(todayPath)) {
          const origin = pastOriginOf(history, todayPath);
          if (!origin && !todayIds.has(todayPath) && reader && !allShapeChunksLoaded(reader)) {
            void ensureAllShapes();
            return undefined;
          }
          if (origin && reader && !hasStepRange(reader, Math.min(origin.step, step), Math.max(origin.step, step))) {
            void ensureAllShapes();
            return undefined;
          }
          const followed = followId(history, todayPath, step);
          files.set(todayPath, followed.path !== null && shape.files.has(followed.path) ? followed.path : undefined);
        }
        return files.get(todayPath);
      },
      directoryAt(todayDirectory) {
        if (!directories.has(todayDirectory)) directories.set(todayDirectory, followPins(history, { files: [], directories: [todayDirectory] }, last, step).directories[0]);
        return directories.get(todayDirectory)!;
      },
      fileToday(path) {
        const followed = followPath(history, path, step, last);
        return followed.path !== null && todayIds.has(followed.path) ? followed.path : null;
      },
      fileReference(path) {
        if (!references.has(path)) {
          const followed = followPath(history, path, step, last);
          if (followed.path !== null && todayIds.has(followed.path)) {
            references.set(path, followed.path);
          } else if (reader && !allShapeChunksLoaded(reader)) {
            void ensureAllShapes();
            return path;
          } else {
            references.set(path, registerFile(path, step));
          }
        }
        return references.get(path)!;
      },
      directoryToday(directory) {
        return followPins(history, { files: [], directories: [directory] }, step, last).directories[0];
      }
    };
  }

  /** Move the picture to the step synchronously (caller must guarantee required shape chunks are loaded). */
  function moveToSync(step: number, settle: boolean): void {
    const at = cursor!;
    const renames = at.moveTo(step);
    moment = step === at.last ? null : momentAt(step);
    publishMoment(renames, settle ? undefined : 0);
    placedWithoutTick = !settle;
  }

  /** The current graph and the displayed commit's changes have different lifetimes at the last step. */
  function publishMoment(renames: Renames, energy?: number): void {
    emphasizedStep = open && context.visible && cursor ? cursor.step : null;
    const changes = emphasizedStep === null ? null : moment ?? momentAt(emphasizedStep);
    options.onMoment(moment, renames, energy, changes);
  }

  function runWithSpan(targetStep: number, action: () => void): void {
    if (!reader || !cursor) return;
    moveGeneration += 1;
    const gen = moveGeneration;
    const [lo, hi] = spanForStep(reader, cursor.step, targetStep);
    if (hasStepRange(reader, lo, hi)) {
      moveInFlight = false;
      action();
      return;
    }
    const activeReader = reader;
    moveInFlight = true;
    void ensureStepRange(activeReader, lo, hi).then(() => {
      if (gen !== moveGeneration || reader !== activeReader || !cursor) return;
      moveInFlight = false;
      if (allShapeChunksLoaded(activeReader) && sequence) {
        if (knownDirectories.size === 0) knownDirectories = historicalDirectories(sequence);
        if (knownFiles.size === 0) knownFiles = historicalFiles(sequence);
      }
      action();
    }, (error: unknown) => {
      if (gen !== moveGeneration) return;
      moveInFlight = false;
      notice = error instanceof Error ? error.message : String(error);
      refresh();
    });
  }

  function scrub(step: number): void {
    if (!cursor || step === cursor.step) return;
    runWithSpan(step, () => {
      if (!cursor || step === cursor.step) return;
      moveToSync(step, false);
      refresh();
    });
  }

  function rest(step: number): void {
    if (!cursor) return;
    runWithSpan(step, () => {
      if (!cursor) return;
      if (range && (step < range[0] || step > range[1])) range = null;
      if (step !== cursor.step) moveToSync(step, true);
      else if (placedWithoutTick) {
        options.onSettle();
        placedWithoutTick = false;
      }
      options.onCommit(moment ? moment.commit.id : null);
      refresh();
    });
  }

  function play(): void {
    if (!cursor || playing !== null) return;
    if (range) range = slideToHold(range, cursor.step);
    if (cursor.step >= (range?.[1] ?? cursor.last)) rest(range?.[0] ?? 0);
    playingRate = context.tuning.playRate;
    playing = window.setInterval(() => {
      if (!cursor || moveInFlight) return;
      // A step a zoom left outside the range is first held by the least slide of the range.
      if (range) range = slideToHold(range, cursor.step);
      if (cursor.step >= (range?.[1] ?? cursor.last)) { pause(); return; }
      // With something pinned, by default, from one mark to the next; otherwise a step at a time.
      rest(shownModel?.plays ? nextStop(shownModel.plays, cursor.step, 1) : cursor.step + 1);
    }, 1000 / playingRate);
    refresh();
  }

  function pause(): void {
    if (playing === null) return;
    window.clearInterval(playing);
    playing = null;
    refresh();
  }

  let roomShown = false;
  let panelVisible = false;
  function setRoom(visible: boolean): void {
    // The bar of time in the one scene asks for its room by the same name while this one is away.
    if (!visible && !roomShown) return;
    roomShown = visible;
    options.room.style.setProperty("--history-room", visible ? `${scrubber.element.offsetHeight + ROOM_GAP}px` : "0px");
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { if (roomShown) setRoom(true); }).observe(scrubber.element);

  function refresh(): void {
    const isAvailable = hasBundled || reader !== null;
    const nextEmphasis = open && context.visible && cursor ? cursor.step : null;
    if (nextEmphasis !== emphasizedStep) publishMoment(NO_RENAMES);
    const visible = open && context.visible && isAvailable;
    scrubber.hide(!visible);
    panelVisible = visible && !!sequence && !!cursor && detailsShown;
    panel.hide(!panelVisible);
    setRoom(visible);
    if (!visible) return;
    if (!sequence || !cursor || !reader) {
      scrubber.sync({
        steps: 0, step: 0, range: [0, 0], commits: [], model: { granularity: "step", positions: [], ticks: [], stops: [0], plays: null, ruler: [] }, axis: context.tuning.axis, dates: [],
        valueText: "", date: "", hash: "", truncated: null, playing: false, rate: context.tuning.playRate, authors: { carried: false, shown: false }, details: detailsShown,
        notice: notice ?? "Loading the history",
        loading: notice === null
      });
      return;
    }
    const history = sequence;
    const activeReader = reader;
    const step = cursor.step;
    const pins = context.pins;
    const key = JSON.stringify([pins.files, pins.directories, allShapeChunksLoaded(activeReader)]);
    if (key !== ticksKey) {
      ticksKey = key;
      if (!pins.files.length && !pins.directories.length) {
        ticks = ticksFor(history, pins);
        // How much each step moved is known once all of them are read.
        if (allShapeChunksLoaded(activeReader)) ticks.much = stirsFor(history, pins); else void ensureAllShapes();
      } else if (!allShapeChunksLoaded(activeReader)) {
        // Compute ticks once remaining SHAPE_CHUNKs finish loading (zero ROWS_CHUNK or WORDS_PART reads).
        ticks = { major: [], minor: [] };
        void ensureAllShapes();
      } else {
        // Each past-only pin has its own anchor; comparing its raw path against today's files confuses path reuse.
        const groups = new Map<number, { files: string[]; directories: string[] }>();
        const at = (anchor: number) => groups.get(anchor) ?? groups.set(anchor, { files: [], directories: [] }).get(anchor)!;
        if (pins.directories.length) at(cursor.last).directories.push(...pins.directories);
        for (const id of pins.files) {
          const origin = pastOriginOf(history, id);
          at(origin?.step ?? cursor.last).files.push(origin?.path ?? id);
        }
        const major = new Set<number>(), minor = new Set<number>(), much = history.commits.map(() => 0);
        for (const [anchor, group] of groups) {
          const found = ticksFor(history, group, anchor);
          stirsFor(history, group, anchor).forEach((each, tick) => { much[tick] += each; });
          found.major.forEach(tick => major.add(tick));
          found.minor.forEach(tick => minor.add(tick));
        }
        ticks = { major: [...major].sort((a, b) => a - b), minor: [...minor].filter(tick => !major.has(tick)).sort((a, b) => a - b), much };
      }
    }
    const dates = history.commits.map(entry => entry.date);
    const shownRange: HistoryRange = range ?? [0, cursor.last];
    const model = rangedTickModel({ dates, ticks, pinned: pins.files.length + pins.directories.length > 0, granularity: context.tuning.granularity, axis: context.tuning.axis }, shownRange);
    shownModel = model;
    const commit = commitAt(history, step);
    const head = history.head;
    scrubber.sync({
      steps: cursor.last,
      step,
      range: shownRange,
      commits: history.commits,
      model,
      axis: context.tuning.axis,
      dates,
      valueText: `${commit.date.slice(0, 10)}: ${commit.subject}`,
      date: commit.date.slice(0, 10),
      hash: commit.id.slice(0, 8),
      truncated: shownRange[0] === 0 ? truncatedWords(history) : null,
      playing: playing !== null,
      rate: context.tuning.playRate,
      authors: { carried: head.source.authors, shown: context.showAuthors },
      details: detailsShown,
      notice,
      loading: false
    });
    // A hidden panel is drawn when it is shown again.
    if (!detailsShown) return;
    const summaryReady = !dragging && hasStepRange(activeReader, step > 0 ? step - 1 : 0, cursor.last);
    panel.sync({
      step,
      commit,
      base: step === 0,
      files: cursor.shape.files.size,
      edges: cursor.shape.edges.size,
      showAuthors: context.showAuthors && head.source.authors,
      truncated: truncatedWords(history),
      ...(options.nestedRepositories && options.nestedRepositories.length > 0 ? { nestedRepositories: options.nestedRepositories } : {}),
      ...(summaryReady ? { summary: stepSummary(history, step, cursor.shape, path => todayIds.has(path)) } : {})
    });
  }

  async function showLoaded(commit: string): Promise<void> {
    if (!sequence || !cursor || !reader) return;
    const matches = stepsMatching(sequence, commit);
    open = true;
    options.onOpenChange();
    if (matches.length !== 1) {
      notice = matches.length === 0 ? `${commit.slice(0, 8)} is not in this history` : `${commit.slice(0, 8)} names ${matches.length} commits of this history`;
      const [lo, hi] = spanForStep(reader, cursor.step, cursor.last);
      await ensureStepRange(reader, lo, hi);
      rest(cursor.last);
      return;
    }
    notice = null;
    const target = matches[0];
    const [lo, hi] = spanForStep(reader, cursor.step, target);
    await ensureStepRange(reader, lo, hi);
    rest(target);
  }

  return {
    get available(): boolean {
      return hasBundled || reader !== null;
    },
    hasFile: path => knownFiles.has(path),
    hasDirectory: directory => knownDirectories.has(directory),
    commits: () => (sequence ? sequence.commits.map(entry => entry.id) : []),
    isOpen: () => open,
    pause,
    hideDetails() { detailsShown = false; refresh(); },
    showFile(id) {
      if (!sequence || !cursor || !reader) return;
      pause();
      const applyShow = (): void => {
        if (!sequence || !cursor) return;
        const followed = followId(sequence, id, cursor.step);
        const step = followed.path !== null ? cursor.step : followed.step > cursor.step ? followed.step : Math.max(0, followed.step - 1);
        open = true;
        options.onOpenChange();
        rest(step);
      };
      if (allShapeChunksLoaded(reader)) applyShow();
      else void ensureAllShapes().then(applyShow, () => undefined);
    },
    toggle() {
      if (!hasBundled && !reader) return;
      open = !open;
      if (open) {
        refresh();
        options.onOpenChange();
        void ensureLoaded().then(() => {
          const hadPanel = panelVisible;
          refresh();
          if (open && !hadPanel && panelVisible) options.onOpenChange();
        }, () => undefined);
        return;
      }
      options.onOpenChange();
      pause();
      detailsShown = true;
      range = null;
      // Closed, the picture is today's again, and the address carries no commit.
      if (cursor && cursor.step !== cursor.last) rest(cursor.last);
      else refresh();
    },
    async showCommit(commit) {
      if (!hasBundled && !reader) return;
      if (!commit) {
        if (cursor && cursor.step !== cursor.last) rest(cursor.last);
        else refresh();
        return;
      }
      if (sequence && cursor && reader) {
        await showLoaded(commit);
        return;
      }
      open = true;
      refresh();
      options.onOpenChange();
      try {
        const opened = await ensureLoaded();
        const matches = stepsMatching(timelineOfReader(opened), commit);
        if (matches.length === 1) {
          const [lo, hi] = spanForStep(opened, opened.stepCount, matches[0]);
          await ensureStepRange(opened, lo, hi);
        }
        await showLoaded(commit);
      } catch {
        // Notice already displayed by ensureLoaded.
      }
    },
    leave() {
      pause();
      moveGeneration += 1;
      moveInFlight = false;
      const wasOpen = open;
      open = false;
      notice = null;
      detailsShown = true;
      range = null;
      if (cursor && cursor.step !== cursor.last) {
        if (reader && hasStepRange(reader, cursor.step, cursor.last)) {
          moveToSync(cursor.last, true);
          placedWithoutTick = false;
        } else {
          moment = null;
          publishMoment(NO_RENAMES);
          placedWithoutTick = false;
        }
      }
      options.onCommit(null);
      if (wasOpen) options.onOpenChange();
      refresh();
    },
    sync(next) {
      const rateChanged = playing !== null && next.tuning.playRate !== playingRate;
      context = next;
      if (rateChanged) { pause(); play(); return; }
      refresh();
    },
    absence(item) {
      if (!cursor || !sequence || !reader || isReference(item)) return null;
      if (item.kind === "file" || item.kind === "row" || item.kind === "internals") {
        if (!moment && todayIds.has(item.path)) return null;
        const origin = pastOriginOf(sequence, item.path);
        if (!origin && !todayIds.has(item.path) && !allShapeChunksLoaded(reader)) {
          void ensureAllShapes();
          return null;
        }
        const anchor = origin?.step ?? cursor.last;
        if (!hasStepRange(reader, Math.min(anchor, cursor.step), Math.max(anchor, cursor.step))) {
          void ensureAllShapes();
          return null;
        }
        const followed = followId(sequence, item.path, cursor.step);
        if (followed.path !== null && cursor.shape.files.has(followed.path)) return null;
        return followed.step > cursor.step ? "not yet created" : `deleted at ${commitAt(sequence, followed.step).id.slice(0, 8)}`;
      }
      if (item.kind === "folder") {
        if (!moment) return [...todayIds].some(path => item.path === "" || path.startsWith(`${item.path}/`)) ? null : "nothing under it today";
        const directory = moment.directoryAt(item.path);
        for (const path of cursor.shape.files.keys()) {
          if (directory === "" || path.startsWith(`${directory}/`)) return null;
        }
        return "nothing under it at this commit";
      }
      return null;
    },
    async restoreReferences(ids, needsMoment = false) {
      const hasPastCandidate = ids.some(id => !todayIds.has(id));
      if (!reader && (hasBundled || reader !== null) && (needsMoment || hasPastCandidate)) {
        await ensureLoaded();
      }
      if (!reader || !sequence) return;
      if (hasPastCandidate) {
        await ensureAllShapes();
      }
      for (const id of ids) {
        if (!options.nodesById.has(id)) {
          const legacy = historicalNode(sequence, id);
          if (legacy) {
            options.nodesById.set(id, legacy);
            continue;
          }
          const step = knownFiles.get(id);
          if (step !== undefined) {
            const node = historicalNodeAt(sequence, id, step);
            if (node) options.nodesById.set(id, node);
          }
        }
      }
    },
    async attach(newReader) {
      pause();
      moveGeneration += 1;
      moveInFlight = false;
      loading = Promise.resolve(newReader);
      hasBundled = true;
      moment = null;
      range = null;
      await installReader(newReader);
      refresh();
      options.onOpenChange();
    },
    async loadReader() {
      if (!hasBundled && !reader) return null;
      return ensureLoaded();
    }
  };
}
