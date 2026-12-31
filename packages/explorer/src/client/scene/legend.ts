/** The key to what the scene draws: the colours of the files, how large a ball is and why there is haze round it, and what a change, a dark block and a sign on the ground mean. */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { activePalette, sceneOf } from "../palette";
import type { SpatialLegendRow } from "../panels/spatial-legend";

const WORDS: readonly [kind: string, word: string][] = [["implementation", "Code"], ["test", "Tests"], ["document", "Documents"], ["asset", "Pictures"], ["unsupported", "Not read"]];

/** The rows of the key for a scan, in reading order. `past` says whether anything is known of the days before this one. */
export function sceneLegendRows(graph: LiveDocGraph, past: boolean): SpatialLegendRow[] {
  const { kinds, offers, uses, changed, boards } = sceneOf(activePalette()), there = new Set(Object.values(graph.files).map(({ archetype }) => kinds[archetype ?? ""] ?? kinds.unsupported)), grey = activePalette().scene.keySample;
  return [
    { shape: "node", marks: WORDS.filter(([kind]) => there.has(kinds[kind])).map(([kind, label]) => ({ label, color: kinds[kind] })), description: "Every ball is a file. Its colour says what kind of file it is." },
    { shape: "size", marks: [{ label: "Size", color: grey }], description: "The more a file holds and offers to others, the larger its ball." },
    { shape: "cloud", marks: [{ label: "Much used", color: grey }], description: "The more files use this one, the thicker the haze round it." },
    { shape: "wire", marks: [{ label: "Uses", color: uses }, { label: "Used by", color: offers }], description: "From the file or folder one points at: to what it uses, and from what uses it." },
    ...(past ? [{ shape: "node" as const, marks: [{ label: "Changed", color: changed }], description: "Lit are the files that changed on the day that is shown. The number at a name counts them." }] : []),
    { shape: "node", marks: [{ label: "Inside not known", color: boards.day.sealed }], description: "A dark block is something the systems use whose files are not in this map." }
  ];
}
