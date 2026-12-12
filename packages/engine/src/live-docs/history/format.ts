/**
 * Shared types and constants for repository history (`history.fpk`): one
 * append-only chunked binary companion written by the history command and read
 * lazily by the CLI and the Explorer.
 *
 * @remarks
 * All binary framing, chunking, compression, and untrusted-byte validation live
 * in `@live-documentation/stored-form/history` (`historyPack.ts`). This module
 * defines the engine's domain types aligned to that pack format and the
 * read-only {@link ShapeTimeline} contract shared by in-memory sequences and
 * chunk-loaded binary packs.
 *
 * Nothing here is ever committed: two clones' histories differ, so `history.fpk`
 * lives beside the scan under `<docsRoot>/history/` and is derived on demand.
 *
 * @module
 */

import {
  HISTORY_CHUNK_STEPS,
  HISTORY_PACK_VERSION,
  type HistoryCommitInfo,
  type HistoryGeneratorIdentity,
  type HistorySampling,
  type HistorySourceInfo,
  type HistoryWindowInfo
} from "@live-documentation/stored-form/history";

import type { LiveDocumentationConfig } from "../../config/liveDocumentationConfig";
import type { Rows, RowsChange } from "./rows";
import type { Shape, ShapeChange } from "./shape";

/** The binary layout version of `history.fpk`. */
export const HISTORY_VERSION = HISTORY_PACK_VERSION;

/** The folder under the docs root that holds the cache and the history pack. */
export const HISTORY_DIRECTORY = "history";

/** The name of the binary history companion file, under {@link HISTORY_DIRECTORY}. */
export const HISTORY_FILE = "history.fpk";

/** How many steps lie in each chunk: a seek replays at most one fewer delta. */
export const KEYFRAME_INTERVAL = HISTORY_CHUNK_STEPS;

/** One change of the version control, as the history names it. */
export type CommitInfo = HistoryCommitInfo;

/** Which generator made the summaries: its package version, committed tool inputs, commit and uncommitted state. */
export type GeneratorIdentity = HistoryGeneratorIdentity;

/** The lens: one generator and one configuration, applied to every change of the history. */
export interface HistoryLens {
  /** A hash of the generator and the configuration; the cache's folder is named by it. */
  key: string;
  generator: GeneratorIdentity;
  /** The normalized configuration the generator applied to every change. */
  configuration: LiveDocumentationConfig;
  /** Present where the repository matches names without regard to case, which the key holds (`lensOf`). */
  ignoresCase?: true;
  /** Present where a worker summarized runs of consecutive changes (`--keep-workers`), keyed in `lensOf`. */
  keepWorkers?: true;
}

/** Which changes of the mainline were regenerated. */
export type Sampling = HistorySampling;

/** Where the history was read from. */
export type HistorySource = HistorySourceInfo;

/** The part of a history an export carries, when it carries less than the whole. */
export type HistoryWindow = HistoryWindowInfo;

/** One sampled step after the base in an in-memory {@link HistorySequence}. */
export interface HistorySequenceStep {
  commit: CommitInfo;
  shapeDelta: ShapeChange;
  rowsDelta: RowsChange;
}

/**
 * An in-memory history sequence: the base commit with its full shape and rows,
 * followed by per-step shape and row deltas. Written to disk via
 * `writeHistoryPack` in `@live-documentation/stored-form/history`.
 */
export interface HistorySequence {
  lens: HistoryLens;
  source: HistorySource;
  /** Present when this is a window of a longer history, re-based so that its base is its first change. */
  window?: HistoryWindow;
  /** Step 0: the first sampled change and its full snapshot. */
  base: {
    commit: CommitInfo;
    shape: Shape;
    rows: Rows;
  };
  /** Step 1 onwards: one per later sampled change, oldest first. */
  steps: HistorySequenceStep[];
}

/** What a history says of itself without its body, carried in `explorer-data.json` beside the pack filename. */
export interface HistoryHead {
  version: typeof HISTORY_VERSION;
  lens: HistoryLens;
  source: HistorySource;
  window?: HistoryWindow;
  /** How many changes the history holds, its base included. */
  commits: number;
  /** The base's change, where the history's knowledge begins. */
  first: CommitInfo;
  /** The last step's change. */
  last: CommitInfo;
}

/**
 * Pure synchronous read view over a timeline's shape deltas and snapshots,
 * satisfied both by an in-memory {@link HistorySequence} and by a chunk-loaded
 * `HistoryPackReader` via `timelineOfReader`.
 */
export interface ShapeTimeline {
  readonly head: HistoryHead;
  readonly commits: readonly CommitInfo[];
  /** Number of steps after step 0 (`commits.length - 1`). */
  readonly stepCount: number;
  changeAt(step: number): ShapeChange;
  shapeAt(step: number): Shape;
}
