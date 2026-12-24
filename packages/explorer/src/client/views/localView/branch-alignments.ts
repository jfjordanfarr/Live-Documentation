/**
 * Proposes candidate directory-membrane alignments for the 2D Local Map's
 * continuing layout search by joining neighboring flat runs along a membrane's
 * top or bottom edge.
 *
 * Pure DOM-free geometry: preserves every already-flat run (including
 * ancestors) so removing one vertical step cannot shift it into a formerly flat
 * stretch, offering the smallest steps first for the placement solver to score.
 */

import type { BoundaryAlignment } from "./branch-placement";
import type { Scene } from "./branch-scene";

/**
 * One candidate per existing step, shortest first for an early opportunity
 * to remove a small distraction. Ties keep scene/edge/column order. Every
 * candidate retains all drawn membranes' already-flat runs, including those
 * of ancestors, and joins both complete runs beside its selected step.
 */
export function alignmentCandidates(scene: Pick<Scene, "boxes">): BoundaryAlignment[][] {
  const flat: BoundaryAlignment[] = [];
  const joins: Array<{ alignment: BoundaryAlignment; distance: number }> = [];
  for (const box of scene.boxes) {
    if (box.kind !== "directory") continue;
    for (const edge of ["top", "bottom"] as const) {
      const runs: Array<{ from: number; to: number; value: number }> = [];
      for (const segment of box.segments) {
        const previous = runs[runs.length - 1];
        if (previous && previous.value === segment[edge] && previous.to + 1 === segment.column) previous.to = segment.column;
        else runs.push({ from: segment.column, to: segment.column, value: segment[edge] });
      }
      for (const run of runs) {
        if (run.to > run.from) flat.push({ band: box.key, edge, fromColumn: run.from, toColumn: run.to });
      }
      for (let index = 1; index < runs.length; index++) {
        const before = runs[index - 1], after = runs[index];
        joins.push({ alignment: { band: box.key, edge, fromColumn: before.from, toColumn: after.to }, distance: Math.abs(before.value - after.value) });
      }
    }
  }
  return joins.sort((a, b) => a.distance - b.distance).map(join => [...flat, join.alignment]);
}
