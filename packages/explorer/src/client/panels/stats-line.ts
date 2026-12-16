/**
 * The top bar's line of counts inside `#knowledge-center-btn`: the files, the
 * documented references between them, and the dependency lines whose target the
 * scan does not hold. The references are the same total Knowledge Center prints,
 * one number in both places (the owner's decision, 2026-10-30). The line is
 * written from whatever stats the picture stands on: today's, or a moment of
 * the history, which knows no dependency lines and so leaves that count out.
 *
 * Pure-function module: no DOM.
 *
 * @module stats-line
 */

import type { ExplorerGraphStats } from "../../shared/types";

/** Format a count and its noun in the top bar or Knowledge Center. */
export function plural(count: number, noun: string, many = `${noun}s`): string {
  return `${count.toLocaleString()} ${count === 1 ? noun : many}`;
}

/** The full line for the stats, with thousands separators. */
export function statsLineOf(stats: ExplorerGraphStats): string {
  const parts = [plural(stats.nodes, "file"), plural(stats.references, "reference")];
  if (stats.dependenciesOutsideScan !== undefined) {
    parts.push(`${plural(stats.dependenciesOutsideScan, "dependency", "dependencies")} outside the scan`);
  }
  return parts.join(", ");
}

/** Responsive split of the full stats line so narrow widths keep the file total crisp without clipping a number. */
export interface StatsLineParts {
  /** Always visible even on 320–390 px screens (e.g. `"2,045 files"`). */
  primary: string;
  /** Visible at wider widths right after `primary` so `primary + detail` equals the exact full stats line. */
  detail: string;
  /** Compact narrow-screen subtitle shown when filters/discovery narrow the map (e.g. `"14 shown"`). */
  narrowShown?: string;
}

/**
 * Splits {@link statsLineOf} plus any filtered/discovery suffix into responsive spans whose concatenated
 * `textContent` stays identical to the full honest count line while allowing CSS to collapse secondary
 * details on narrow screens without ever ellipsizing a number.
 */
export function statsLineParts(
  stats: ExplorerGraphStats,
  shownSuffix = "",
  shownCount?: number
): StatsLineParts {
  const primary = plural(stats.nodes, "file");
  const full = statsLineOf(stats) + shownSuffix;
  const detail = full.startsWith(primary) ? full.slice(primary.length) : "";
  const narrowShown = shownCount !== undefined && shownSuffix.length > 0
    ? `${shownCount.toLocaleString()} shown`
    : undefined;
  return { primary, detail, ...(narrowShown ? { narrowShown } : {}) };
}
