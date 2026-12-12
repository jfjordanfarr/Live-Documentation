/**
 * The part of a history an export carries: all of it, the changes since a
 * date, or the last so many, by the exporter's choice, since some histories
 * are liable to "make certain sizes of things absolutely explode" (the owner,
 * 2026-10-17).
 *
 * @remarks
 * A window is re-based: its first change becomes its base, a full snapshot,
 * and only the paths and prose referenced inside that slice are carried.
 * {@link firstStepForWindow} computes the starting step against either a
 * `HistoryPackReader`'s commits (for `windowHistoryPack`) or an in-memory
 * {@link HistorySequence} (for {@link windowOf}).
 *
 * @module
 */

import type { CommitInfo, HistorySequence, HistoryWindow } from "./format";
import { changeAt, commitAt, momentAt, rowsChangeAt, SequenceWriter } from "./sequence";

/** Which part of a sequence to carry. */
export type HistorySelection = { rule: "all" } | HistoryWindow;

/** The step index (`0..commits.length - 1`) at which `window` begins. */
export function firstStepForWindow(commits: readonly CommitInfo[], window: HistoryWindow): number {
  if (commits.length === 0) {
    throw new Error("cannot slice an empty history");
  }
  if (window.rule === "last") {
    if (!Number.isInteger(window.count) || window.count < 1) {
      throw new Error(`a window of the last changes needs a count of one or more, not ${window.count}`);
    }
    return Math.max(0, commits.length - window.count);
  }
  const since = Date.parse(window.since);
  if (Number.isNaN(since)) {
    throw new Error(`${window.since} is not a date`);
  }
  for (let step = 0; step < commits.length; step += 1) {
    if (Date.parse(commits[step].date) >= since) {
      return step;
    }
  }
  throw new Error(`no change of the history is on or after ${window.since}; the last is of ${commits[commits.length - 1].date}`);
}

/** The window of an in-memory sequence the selection names, re-based on its first change. */
export function windowOf(sequence: HistorySequence, selection: HistorySelection): HistorySequence {
  if (selection.rule === "all") {
    return sequence;
  }
  const commits: CommitInfo[] = [sequence.base.commit, ...sequence.steps.map((s) => s.commit)];
  const first = firstStepForWindow(commits, selection);
  const start = momentAt(sequence, first);
  const writer = SequenceWriter.beginning({ lens: sequence.lens, source: sequence.source, window: selection }, commitAt(sequence, first), start.shape, start.rows);
  for (let step = first + 1; step <= sequence.steps.length; step += 1) {
    writer.append(commitAt(sequence, step), changeAt(sequence, step), rowsChangeAt(sequence, step));
  }
  return writer.finish();
}
