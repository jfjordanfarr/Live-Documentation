/**
 * Where what once stood in a folder stands in the end, when that folder was renamed or moved whole on the way.
 *
 * @remarks
 * A codebase that is older than a few years has been tidied: ripgrep's eleven libraries went into `crates/` in February 2020,
 * and what was `functions/` in dbatools is `public/` since January 2023. A thing on a board is named by the folder it has
 * today, so without this its whole past before such a day lies elsewhere, in whatever holds the rest. A folder that goes to a
 * new name with all it holds is the same folder, and what was in it before belongs to it. A single file that goes from one
 * folder to another does change its place, and is not followed here.
 *
 * Which folders were moved whole is known already, step by step (`directories.ts`): the old one is gone, the new one was not
 * there, and most of what moved agrees.
 *
 * @module
 */

import { changeAt, commitCount, type TimelineInput } from "./sequence";

/** A folder that a step gave another path, with all it held. */
export interface FolderMove { readonly step: number; readonly from: string; readonly to: string }

/** Every folder a history moved whole, in the order of its steps, the innermost of each step first. */
export function folderMovesOf(timeline: TimelineInput): FolderMove[] {
  const moves: FolderMove[] = [];
  for (let step = 1; step < commitCount(timeline); step++) moves.push(...changeAt(timeline, step).directoriesRenamed.map(([from, to]) => ({ step, from, to })).sort((a, b) => b.from.length - a.from.length));
  return moves;
}

/** Where a file that stood at this path after a step stands in the end, as far as its folders were moved whole; its own path where none was. */
export function pathInTheEnd(moves: readonly FolderMove[], path: string, step: number): string {
  let now = path, moved = step;
  // One step moves a file once, by the innermost of its folders that went anywhere.
  for (const move of moves) if (move.step > moved && now.startsWith(`${move.from}/`)) { now = move.to + now.slice(move.from.length); moved = move.step; }
  return now;
}
