/**
 * How much a step of a history moved, in one number, and which steps of it a person would call its landmarks.
 *
 * @remarks
 * The owner, on December 31, 2026: "major and minor ticks could be derived from the sum of log10(bytes added) and log10(bytes
 * removed) … the very **size** of the demarcation line(s) … could be based on such a measurement. And furthermore that the
 * major historical landmarks of any given changeset-scanned _thing_ could be determined programmatically!", and later "we also
 * size our 3D local map nodes based on a weighted metric … Don't be afraid to derive a nuanced metric".
 *
 * So a step counts for as much as one sees move on the map: how much each ball grew or shrank, by the measure that draws it
 * ({@link sizeOf}: what a file offers and its bytes, each by its logarithm), whole for a ball that came or went; each line that
 * came or went; and each ball that went to another folder. Divided by the square root of how many files there were, a change
 * counts for more while there is little, and a large codebase still has large ones.
 *
 * Measured on the histories of seventeen projects whose turning points a person had picked by hand from their documents and
 * their changes, 128 in all: this finds 58 of them to the step and 82 to the step beside it, and all twelve of T3 Code's. The
 * sum of the logarithms of bytes added and bytes removed finds 38 and 65
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/landmarks/README.md).
 *
 * @module
 */

import { edgeEnds, type FileShape, type Shape, type ShapeChange } from "./shape";

/** What a file is measured against: the middle one of all files that offer anything, and of all that hold anything. */
export interface SizeReference { readonly medianSymbols: number; readonly medianBytes?: number }

/** How much a line between two files counts, against a file of middling size, whose ball counts one and a quarter. */
const LINE = 0.25;
/** How much a file counts that only went to another folder. */
const MOVED = 0.5;
/** How much a file counts whose text was changed and whose size was not. */
const TOUCHED = 0.05;
/** So many files weigh in where there are few or none, so that the first of all steps does not outweigh everything after it. */
const AT_LEAST = 20;

/** Folders that by custom hold what others wrote, carried along whole: a new edition of a library is no turning point of the codebase that uses it. */
const OF_OTHERS = /(?:^|\/)(?:vendor|Godeps|node_modules|third[-_]?party)\//u;

const medianOf = (list: number[]): number | undefined => { const sorted = list.sort((a, b) => a - b), middle = sorted.length >> 1; return sorted.length % 2 ? sorted[middle] : sorted.length ? (sorted[middle - 1] + sorted[middle]) / 2 : undefined; };

/** The middle of all files of a moment, by which each of them is measured. */
export function sizeReferenceOf(files: Iterable<Pick<FileShape, "symbols" | "fileBytes">>): SizeReference {
  const symbols: number[] = [], bytes: number[] = [];
  for (const file of files) { if (file.symbols > 0) symbols.push(file.symbols); if (file.fileBytes) bytes.push(file.fileBytes); }
  return { medianSymbols: medianOf(symbols) ?? 1, medianBytes: medianOf(bytes) };
}

/** How large a file is, by what it offers and what it holds: nothing for one with neither, 1.26 for one in the middle by both. The 3D map draws its ball by this. */
export function sizeOf({ symbols, fileBytes }: Pick<FileShape, "symbols" | "fileBytes">, { medianSymbols, medianBytes }: SizeReference): number {
  const offers = Math.log2(1 + symbols / medianSymbols), holds = medianBytes && fileBytes ? Math.log2(1 + fileBytes / medianBytes) : 0;
  return Math.cbrt(offers ** 3 + holds ** 3);
}

/** Goes through a history step by step and says how much each step did to each file. */
export class Stirring {
  private readonly files = new Map<string, FileShape>();

  /** Begins at the first moment there is. Pictures and other files that are only carried along count for nothing. */
  constructor(first: Shape, private readonly reference: SizeReference) { for (const [path, file] of first.files) this.files.set(path, file); }

  /** How many files there are by now. */
  get there(): number { return this.files.size; }

  private size(file: FileShape | undefined): number { return !file || file.archetype === "asset" ? 0 : sizeOf(file, this.reference); }

  /** What was there at the beginning, as a step that brought all of it. */
  begin(edges: Shape["edges"]): Map<string, number> {
    const much = new Map([...this.files].map(([path, file]) => [path, OF_OTHERS.test(path) ? 0 : this.size(file)])); for (const key of edges.keys()) for (const end of edgeEnds(key)) much.set(end, (much.get(end) ?? 0) + LINE / 2); return much;
  }

  /** Goes one step on, and says how much it did to each file, by the path it has after it, or had before it where it is gone. */
  by(change: ShapeChange): Map<string, number> {
    const { files } = this, much = new Map<string, number>(), add = (path: string, more: number): void => { if (more && !OF_OTHERS.test(path)) much.set(path, (much.get(path) ?? 0) + more); };
    for (const path of change.dead) { add(path, this.size(files.get(path))); files.delete(path); }
    const moved = change.renamed.map(([from, to]) => [to, files.get(from)] as const); for (const [from] of change.renamed) files.delete(from);
    for (const [to, file] of moved) if (file) { files.set(to, file); add(to, MOVED); }
    for (const [path, file] of change.born) { files.set(path, file); add(path, this.size(file)); }
    const now = new Map<string, FileShape>(), of = (path: string): FileShape | undefined => { const known = now.get(path) ?? files.get(path); if (!known) return undefined; const own = now.get(path) ?? { ...known }; now.set(path, own); return own; };
    for (const [path, archetype] of change.rekinded) { const own = of(path); if (own) own.archetype = archetype; }
    for (const [path, symbols] of change.resized) { const own = of(path); if (own) own.symbols = symbols; }
    for (const [path, bytes] of change.bytesChanged) { const own = of(path); if (own) { if (bytes === null) delete own.fileBytes; else own.fileBytes = bytes; } }
    for (const [path, file] of now) { add(path, Math.abs(this.size(file) - this.size(files.get(path)))); files.set(path, file); }
    for (const path of change.modified) if (!much.has(path)) add(path, TOUCHED);
    for (const [from, to] of [...change.edgesAdded, ...change.edgesRemoved]) { add(from, LINE / 2); add(to, LINE / 2); }
    return much;
  }
}

/** One number for a step or a day, from what it did to each file, or to each file of one place, and how many there were. */
export const stirOf = (much: Iterable<number>, there: number): number => { let sum = 0; for (const each of much) sum += each; return sum / Math.sqrt(AT_LEAST + there); };

/**
 * The landmarks among the steps of a history, in order: the first, where it began, and then the largest, with no two of them
 * side by side, since what follows on a great change is mostly the rest of it.
 */
export function landmarksOf(stirs: readonly number[], most = 12, apart = Math.max(1, Math.round(stirs.length / 200))): number[] {
  if (!stirs.length) return []; const taken = [0], order = stirs.map((much, step) => ({ much, step })).filter(({ much, step }) => step && much > 0).sort((a, b) => b.much - a.much || a.step - b.step);
  for (const { step } of order) { if (taken.length >= most) break; if (taken.every(other => !other || Math.abs(other - step) > apart)) taken.push(step); } return taken.sort((a, b) => a - b);
}

/** How tall the mark of a step stands against the tallest, from 0 to 1, by the logarithm, as the owner asked. */
export const tallOf = (much: number, tallest: number): number => tallest > 0 && much > 0 ? Math.log1p(8 * much) / Math.log1p(8 * tallest) : 0;
