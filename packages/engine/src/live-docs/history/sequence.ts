/**
 * Building a history sequence step by step, and reading steps back from either
 * an in-memory {@link HistorySequence} or a chunk-loaded binary `history.fpk`.
 *
 * @remarks
 * Every step derived by {@link SequenceBuilder} is replayed against its
 * previous moment (`applyChange` + `applyRowsChange`) and checked against both
 * the target snapshot and the cross-rung invariant (`rowsAgainstShape`). That
 * guarantees the binary `history.fpk` written from the builder always reproduces
 * every summary it was derived from.
 *
 * For in-memory {@link HistorySequence} values (unit tests, small scripted runs),
 * snapshots are cached lazily at {@link KEYFRAME_INTERVAL} boundaries so random
 * seeks replay at most `KEYFRAME_INTERVAL - 1` deltas. For on-disk or browser
 * `history.fpk` files, {@link timelineOfReader} exposes a chunk-loaded
 * `HistoryPackReader` through the same {@link ShapeTimeline} contract.
 *
 * @module
 */

import type {
  HistoryPackInput,
  HistoryPackReader,
  HistoryPackStepInput,
  PackWordsDirectory
} from "@live-documentation/stored-form/history";

import { deriveChange } from "./derive";
import {
  HISTORY_VERSION,
  KEYFRAME_INTERVAL,
  type CommitInfo,
  type HistoryHead,
  type HistoryLens,
  type HistorySequence,
  type HistorySequenceStep,
  type HistorySource,
  type HistoryWindow,
  type ShapeTimeline
} from "./format";
import {
  applyRowsChange,
  deriveRowsChange,
  emptyRowsChange,
  rowsAgainstShape,
  rowsDifferences,
  type FileRows,
  type Rows,
  type RowsChange
} from "./rows";
import { applyChange, emptyChange, shapeDifferences, type Shape, type ShapeChange } from "./shape";
import type { VersionChanges } from "./versionControl";

/** Gives each distinct string an integer id in first-seen order. */
export class Interner {
  readonly values: string[] = [];
  private readonly ids = new Map<string, number>();

  constructor(existing: readonly string[] = []) {
    for (const value of existing) {
      this.id(value);
    }
  }

  /** Returns the id for `value`, inserting it at the end when unseen. */
  id(value: string): number {
    let found = this.ids.get(value);
    if (found === undefined) {
      found = this.values.length;
      this.values.push(value);
      this.ids.set(value, found);
    }
    return found;
  }
}

/** What a sequence says of itself before its body. */
export interface SequenceHead {
  lens: HistoryLens;
  source: HistorySource;
  window?: HistoryWindow;
}

/** Everything a sequence knows of one change: its shape, the first rung, and its rows, the second. */
export interface Moment {
  shape: Shape;
  /** Every file's rows, by path; a file of the shape without rows here is one whose rows the sequence does not carry. */
  rows: Rows;
}

/** Either an in-memory {@link HistorySequence} or a {@link ShapeTimeline} backed by a `HistoryPackReader`. */
export type TimelineInput = HistorySequence | ShapeTimeline;

function isShapeTimeline(value: TimelineInput): value is ShapeTimeline {
  return typeof (value as ShapeTimeline).changeAt === "function" && typeof (value as ShapeTimeline).shapeAt === "function";
}

function cloneShape(shape: Shape): Shape {
  const files = new Map<string, { archetype: string; symbols: number; entry: boolean; fileBytes?: number }>();
  for (const [path, file] of shape.files) files.set(path, { ...file });
  return { files, edges: new Map(shape.edges), docLinks: new Set(shape.docLinks) };
}

/** Writes a sequence from its base and one change per step. */
export class SequenceWriter {
  private constructor(
    private readonly head: SequenceHead,
    private readonly base: { commit: CommitInfo; shape: Shape; rows: Rows },
    private readonly steps: HistorySequenceStep[],
    private readonly appended: HistorySequenceStep[],
    private current: Moment
  ) {}

  /**
   * A sequence that begins at `commit`, whose shape is `shape` and whose rows are `rows`; without rows, the sequence
   * carries the shape alone.
   */
  static beginning(head: SequenceHead, commit: CommitInfo, shape: Shape, rows: Rows = new Map()): SequenceWriter {
    const startShape = cloneShape(shape);
    const startRows: Rows = new Map(rows);
    return new SequenceWriter(head, { commit, shape: startShape, rows: startRows }, [], [], { shape: startShape, rows: startRows });
  }

  /**
   * Continues an in-memory {@link HistorySequence}, preserving its base and prior steps so {@link finish} returns the
   * combined sequence and {@link appendedSteps} returns only the newly appended steps.
   */
  static continuing(head: SequenceHead, written: HistorySequence): SequenceWriter {
    const last = momentAt(written, written.steps.length);
    return new SequenceWriter(head, written.base, [...written.steps], [], last);
  }

  /**
   * Continues directly from the replayed last moment of an existing `history.fpk` without decoding earlier chunks.
   * {@link appendedSteps} yields only the newly appended steps ready for `appendHistoryPack`.
   */
  static continuingTail(head: SequenceHead, lastCommit: CommitInfo, lastMoment: Moment): SequenceWriter {
    const shape = cloneShape(lastMoment.shape);
    const rows: Rows = new Map(lastMoment.rows);
    return new SequenceWriter(head, { commit: lastCommit, shape, rows }, [], [], { shape, rows });
  }

  /** Adds the next step and replays both its shape delta and rows delta against the current moment. */
  append(commit: CommitInfo, change: ShapeChange, rowsChange: RowsChange = emptyRowsChange()): Shape {
    const step: HistorySequenceStep = { commit, shapeDelta: change, rowsDelta: rowsChange };
    this.steps.push(step);
    this.appended.push(step);
    this.current = {
      shape: applyChange(this.current.shape, change),
      rows: applyRowsChange(this.current.rows, change, rowsChange)
    };
    return this.current.shape;
  }

  /** The moment after the last step as its written delta replays it. */
  moment(): Moment {
    return this.current;
  }

  /** Only the steps appended through this writer instance (used for incremental `appendHistoryPack`). */
  appendedSteps(): readonly HistorySequenceStep[] {
    return this.appended;
  }

  /** The sequence written so far. */
  finish(): HistorySequence {
    return {
      lens: this.head.lens,
      source: this.head.source,
      ...(this.head.window ? { window: this.head.window } : {}),
      base: this.base,
      steps: this.steps
    };
  }
}

let continuingWriter: SequenceWriter | undefined;

/**
 * Builds a sequence from the shapes of the sampled changes, oldest first, and what the version control says between
 * them, and from their rows when it is given them: given rows at its base, it must be given them at every step.
 */
export class SequenceBuilder {
  private readonly writer: SequenceWriter;
  private previous: Moment;
  private readonly carriesRows: boolean;
  private rowsChange: RowsChange = emptyRowsChange();

  /** A sequence whose base is the first sampled change. */
  constructor(head: SequenceHead, commit: CommitInfo, shape: Shape, rows?: Rows) {
    this.writer = continuingWriter ?? SequenceWriter.beginning(head, commit, shape, rows);
    continuingWriter = undefined;
    this.carriesRows = rows !== undefined;
    this.previous = { shape, rows: rows ?? new Map<string, FileRows>() };
    const disagreements = this.carriesRows ? rowsAgainstShape(this.previous.rows, shape) : [];
    if (disagreements.length > 0) {
      throw new Error(`the rows of ${commit.id} disagree with its shape: ${disagreements.join("; ")}`);
    }
  }

  /**
   * Continues an in-memory {@link HistorySequence} after checking its replayed last moment against the summary-derived
   * `shape` and `rows`.
   */
  static continuing(head: SequenceHead, written: HistorySequence, shape: Shape, rows: Rows): SequenceBuilder {
    const writer = SequenceWriter.continuing(head, written);
    const replayed = writer.moment();
    const last = written.steps.length === 0 ? written.base.commit : written.steps[written.steps.length - 1].commit;
    const differences = [...shapeDifferences(shape, replayed.shape), ...rowsDifferences(rows, replayed.rows), ...rowsAgainstShape(replayed.rows, replayed.shape)];
    if (differences.length > 0) {
      throw new Error(`replaying the written sequence to ${last.id} does not give its moment: ${differences.slice(0, 5).join("; ")}`);
    }
    continuingWriter = writer;
    return new SequenceBuilder(head, last, shape, rows);
  }

  /**
   * Continues from the replayed last moment of an existing `history.fpk` pack without reading earlier chunks, after
   * checking that the replayed moment matches the summary-derived `shape` and `rows`.
   */
  static continuingFromMoment(
    head: SequenceHead,
    lastCommit: CommitInfo,
    replayed: Moment,
    shape: Shape,
    rows: Rows
  ): SequenceBuilder {
    const differences = [...shapeDifferences(shape, replayed.shape), ...rowsDifferences(rows, replayed.rows), ...rowsAgainstShape(replayed.rows, replayed.shape)];
    if (differences.length > 0) {
      throw new Error(`replaying the written sequence to ${lastCommit.id} does not give its moment: ${differences.slice(0, 5).join("; ")}`);
    }
    continuingWriter = SequenceWriter.continuingTail(head, lastCommit, replayed);
    return new SequenceBuilder(head, lastCommit, shape, rows);
  }

  /**
   * Adds the next sampled change: derives its change from the previous one, writes it, and checks that its replay
   * gives `shape` and `rows`, and that the replayed rows agree with the replayed shape.
   */
  add(commit: CommitInfo, shape: Shape, version: VersionChanges, rows?: Rows): ShapeChange {
    if ((rows !== undefined) !== this.carriesRows) {
      throw new Error(`the step to ${commit.id} ${rows ? "gives rows to a sequence begun without them" : "gives no rows to a sequence that carries them"}`);
    }
    const change = deriveChange(this.previous.shape, shape, version);
    const rowsChange = rows ? deriveRowsChange(this.previous.rows, rows, change) : emptyRowsChange();
    this.writer.append(commit, change, rowsChange);
    const replayed = this.writer.moment();
    const differences = [...shapeDifferences(shape, replayed.shape), ...(rows ? [...rowsDifferences(rows, replayed.rows), ...rowsAgainstShape(replayed.rows, replayed.shape)] : [])];
    if (differences.length > 0) {
      throw new Error(`replaying the step to ${commit.id} does not give its moment: ${differences.slice(0, 5).join("; ")}`);
    }
    this.previous = { shape, rows: rows ?? new Map<string, FileRows>() };
    this.rowsChange = rowsChange;
    return change;
  }

  /** The change of rows the last step wrote. */
  lastRowsChange(): RowsChange {
    return this.rowsChange;
  }

  /** The moment after the last added step. */
  moment(): Moment {
    return this.writer.moment();
  }

  /** Only the steps added to this builder (hand directly to `appendHistoryPack` on continuation runs). */
  appendedSteps(): readonly HistorySequenceStep[] {
    return this.writer.appendedSteps();
  }

  /** The full in-memory sequence (valid for full builds and in-memory `continuing` runs). */
  finish(): HistorySequence {
    return this.writer.finish();
  }
}

/** How many changes a timeline holds, its base included. */
export function commitCount(timeline: TimelineInput): number {
  return isShapeTimeline(timeline) ? timeline.commits.length : timeline.steps.length + 1;
}

/** The change at a step: the base's at step 0. */
export function commitAt(timeline: TimelineInput, step: number): CommitInfo {
  checkStep(timeline, step);
  if (isShapeTimeline(timeline)) return timeline.commits[step];
  return step === 0 ? timeline.base.commit : timeline.steps[step - 1].commit;
}

const EMPTY_SHAPE_CHANGE: ShapeChange = emptyChange();
const EMPTY_ROWS_CHANGE: RowsChange = emptyRowsChange();

/** What the step did to the shape, by path; step 0, the base, did nothing. */
export function changeAt(timeline: TimelineInput, step: number): ShapeChange {
  checkStep(timeline, step);
  if (isShapeTimeline(timeline)) return timeline.changeAt(step);
  return step === 0 ? EMPTY_SHAPE_CHANGE : timeline.steps[step - 1].shapeDelta;
}

/** What the step did to the rows, by path and anchor; step 0 did nothing. */
export function rowsChangeAt(sequence: HistorySequence, step: number): RowsChange {
  checkStep(sequence, step);
  return step === 0 ? EMPTY_ROWS_CHANGE : sequence.steps[step - 1].rowsDelta;
}

// Lazily cached keyframes for in-memory sequences so random seeks replay at most KEYFRAME_INTERVAL - 1 steps.
const shapeKeyframes = new WeakMap<HistorySequence, Map<number, Shape>>();
const momentKeyframes = new WeakMap<HistorySequence, Map<number, Moment>>();

function cachedShapeStart(sequence: HistorySequence, step: number): { start: Shape; at: number } {
  let cache = shapeKeyframes.get(sequence);
  if (!cache) {
    cache = new Map([[0, sequence.base.shape]]);
    shapeKeyframes.set(sequence, cache);
  }
  const targetBucket = Math.floor(step / KEYFRAME_INTERVAL) * KEYFRAME_INTERVAL;
  let at = 0;
  let start = sequence.base.shape;
  for (const [k, shape] of cache) {
    if (k <= step && k > at) {
      at = k;
      start = shape;
    }
  }
  if (at < targetBucket) {
    let shape = start;
    for (let s = at + 1; s <= targetBucket; s += 1) {
      shape = applyChange(shape, sequence.steps[s - 1].shapeDelta);
      if (s % KEYFRAME_INTERVAL === 0) cache.set(s, shape);
    }
    return { start: shape, at: targetBucket };
  }
  return { start, at };
}

/** The shape at a step: from the nearest keyframe at or before it and the deltas after it. */
export function seek(timeline: TimelineInput, step: number): Shape {
  checkStep(timeline, step);
  if (isShapeTimeline(timeline)) return timeline.shapeAt(step);
  const { start, at } = cachedShapeStart(timeline, step);
  let shape = cloneShape(start);
  for (let next = at + 1; next <= step; next += 1) {
    shape = applyChange(shape, timeline.steps[next - 1].shapeDelta);
  }
  return shape;
}

/** The shape and the rows at a step of an in-memory sequence. */
export function momentAt(sequence: HistorySequence, step: number): Moment {
  checkStep(sequence, step);
  let cache = momentKeyframes.get(sequence);
  if (!cache) {
    cache = new Map([[0, { shape: sequence.base.shape, rows: sequence.base.rows }]]);
    momentKeyframes.set(sequence, cache);
  }
  let at = 0;
  let start = cache.get(0)!;
  for (const [k, moment] of cache) {
    if (k <= step && k > at) {
      at = k;
      start = moment;
    }
  }
  let shape = cloneShape(start.shape);
  let rows: Rows = new Map(start.rows);
  for (let next = at + 1; next <= step; next += 1) {
    const entry = sequence.steps[next - 1];
    shape = applyChange(shape, entry.shapeDelta);
    rows = applyRowsChange(rows, entry.shapeDelta, entry.rowsDelta);
    if (next % KEYFRAME_INTERVAL === 0) cache.set(next, { shape, rows });
  }
  return { shape, rows };
}

/** What the timeline says of itself without its body. */
export function headOf(timeline: TimelineInput): HistoryHead {
  if (isShapeTimeline(timeline)) return timeline.head;
  return {
    version: HISTORY_VERSION,
    lens: timeline.lens,
    source: timeline.source,
    ...(timeline.window ? { window: timeline.window } : {}),
    commits: commitCount(timeline),
    first: timeline.base.commit,
    last: commitAt(timeline, timeline.steps.length)
  };
}

/** Wraps an in-memory {@link HistorySequence} as a {@link ShapeTimeline}. */
export function timelineOfSequence(sequence: HistorySequence): ShapeTimeline {
  const commits: CommitInfo[] = [sequence.base.commit, ...sequence.steps.map((s) => s.commit)];
  const head = headOf(sequence);
  return {
    head,
    commits,
    stepCount: sequence.steps.length,
    changeAt: (step) => changeAt(sequence, step),
    shapeAt: (step) => seek(sequence, step)
  };
}

/**
 * Wraps a `HistoryPackReader` as a synchronous {@link ShapeTimeline}. Callers must ensure the relevant `SHAPE_CHUNK`s
 * are loaded (`ensureShapeChunk` / `ensureAllShapeChunks`) before calling `changeAt` or `shapeAt`.
 */
export function timelineOfReader(reader: HistoryPackReader): ShapeTimeline {
  return {
    head: reader.head as unknown as HistoryHead,
    commits: reader.commits,
    stepCount: reader.stepCount,
    changeAt: (step) => reader.loadedChangeAt(step),
    shapeAt: (step) => reader.loadedShapeAt(step)
  };
}

/** Converts an in-memory {@link HistorySequence} and its words parts into input for `writeHistoryPack`. */
export function packInputOfSequence(sequence: HistorySequence, words: readonly PackWordsDirectory[] = []): HistoryPackInput {
  const steps: HistoryPackStepInput[] = sequence.steps.map((s) => ({
    commit: s.commit,
    shapeDelta: s.shapeDelta,
    rowsDelta: s.rowsDelta
  }));
  return {
    lens: {
      ...sequence.lens,
      configuration: sequence.lens.configuration as unknown as Record<string, unknown>
    },
    source: sequence.source,
    ...(sequence.window ? { window: sequence.window } : {}),
    base: sequence.base,
    steps,
    words
  };
}

function checkStep(timeline: TimelineInput, step: number): void {
  const last = isShapeTimeline(timeline) ? timeline.stepCount : timeline.steps.length;
  if (!Number.isInteger(step) || step < 0 || step > last) {
    throw new RangeError(`the sequence has steps 0 to ${last}; ${step} is not one of them`);
  }
}
