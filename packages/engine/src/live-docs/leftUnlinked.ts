/**
 * What a scan's files left unlinked, counted by reason from their docs' `Left Unlinked` sections: the one count the
 * command line's `inspect --reachable`, Knowledge Sources and the facts download give alike, so that no two of them can
 * disagree (2026-12-04). A name left unlinked is never a line: nothing here is an edge, and no walk reads it.
 *
 * @module leftUnlinked
 */
import { compareText } from "../tooling/compareText";
import type { LeftUnlinked } from "./document";

/** One reason, in the run's own words, with how many names it holds across the scan and the files that hold them. */
export interface LeftUnlinkedReason {
  reason: string;
  /** The names it holds, counted once a file. */
  names: number;
  /** Each file whose doc gives the reason, in path order, with the names its doc lists under it. */
  files: { path: string; names: string[] }[];
}

/**
 * The scan's reasons left unlinked, the reason holding the most names first (ties by its words), each with its files in
 * path order.
 *
 * @param files - The scan's files, each with its doc's `Left Unlinked` section where it has one.
 */
export function leftUnlinkedByReason(files: Iterable<{ codePath: string; leftUnlinked?: readonly LeftUnlinked[] }>): LeftUnlinkedReason[] {
  const byReason = new Map<string, LeftUnlinkedReason>();
  for (const file of files) {
    for (const group of file.leftUnlinked ?? []) {
      const entry = byReason.get(group.reason) ?? { reason: group.reason, names: 0, files: [] };
      entry.names += group.names.length;
      entry.files.push({ path: file.codePath, names: [...group.names] });
      byReason.set(group.reason, entry);
    }
  }
  for (const entry of byReason.values()) entry.files.sort((left, right) => compareText(left.path, right.path));
  return [...byReason.values()].sort((left, right) => right.names - left.names || compareText(left.reason, right.reason));
}
