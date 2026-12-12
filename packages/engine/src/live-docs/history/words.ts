/**
 * The history's third rung: grouping each day's authored blocks and symbol
 * descriptions by directory so `history.fpk` stores each directory's prose in
 * its own lazily fetched `WORDS_PART` frame.
 *
 * @remarks
 * Rows (`rows.ts`) name each file's authored block and each symbol's
 * description by integer text id, `"unread"`, or `"none"`. Grouping texts by
 * the directory of the file that names them — ordered by path and then by step
 * so successive revisions of one file sit side by side and compress tightly
 * under raw deflate — lets both the Explorer and the CLI fetch prose for only
 * the directory currently inspected while keeping all three rungs inside one
 * `history.fpk` companion file.
 *
 * @module
 */

import type { PackWordsDirectory } from "@live-documentation/stored-form/history";

import type { HistorySequence, HistorySequenceStep } from "./format";
import { applyRowsChange, type AuthoredWords, type FileRows, type Rows } from "./rows";
import { changeAt, momentAt, rowsChangeAt } from "./sequence";

/** The directory whose `WORDS_PART` frame holds the prose of a file: its own folder, `""` at the top level. */
export function wordsDirectory(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash);
}

/** Every text id a file's rows name: its authored words' and its symbols' descriptions'. */
export function textsOfFile(file: FileRows): number[] {
  const ids = typeof file.authored === "number" ? [file.authored] : [];
  for (const symbol of file.symbols) {
    if (symbol.text !== undefined) ids.push(symbol.text);
  }
  return ids;
}

/**
 * Where each text a sequence names is first named by the files of each directory: a list per directory of the ids,
 * ordered by the path that names it and then by the step, so that one file's versions lie together.
 */
export function textReferences(sequence: HistorySequence): Map<string, number[]> {
  const first = new Map<string, Map<number, [path: string, step: number, order: number]>>();
  let order = 0;
  const name = (path: string, step: number, id: number): void => {
    const directory = wordsDirectory(path);
    let ids = first.get(directory);
    if (!ids) {
      ids = new Map();
      first.set(directory, ids);
    }
    if (!ids.has(id)) ids.set(id, [path, step, order++]);
  };
  let rows = momentAt(sequence, 0).rows;
  for (const [path, file] of rows) {
    for (const id of textsOfFile(file)) name(path, 0, id);
  }
  for (let step = 1; step <= sequence.steps.length; step += 1) {
    const change = changeAt(sequence, step);
    const rowsChange = rowsChangeAt(sequence, step);
    rows = applyRowsChange(rows, change, rowsChange);
    // A file renamed into another directory brings its words into that directory's part.
    for (const [from, to] of change.renamed) {
      const file = wordsDirectory(from) === wordsDirectory(to) ? undefined : rows.get(to);
      if (file) for (const id of textsOfFile(file)) name(to, step, id);
    }
    for (const [path, words] of rowsChange.authored) {
      if (typeof words === "number") name(path, step, words);
    }
    for (const [path, , symbol] of [...rowsChange.symbolsChanged, ...rowsChange.symbolsBorn]) {
      if (symbol.text !== undefined) name(path, step, symbol.text);
    }
  }
  return orderedByDirectory(first);
}

/**
 * Text ids newly named by each directory across an appended run of steps (`baseRows` is the rows state immediately
 * before `steps[0]`). Only directories referenced by `steps` appear in the returned map so untouched `WORDS_PART`
 * frames stay at their existing byte offsets during `appendHistoryPack`.
 */
export function appendedTextReferences(baseRows: Rows, steps: readonly HistorySequenceStep[]): Map<string, number[]> {
  const first = new Map<string, Map<number, [path: string, step: number, order: number]>>();
  let order = 0;
  const name = (path: string, step: number, id: number): void => {
    const directory = wordsDirectory(path);
    let ids = first.get(directory);
    if (!ids) {
      ids = new Map();
      first.set(directory, ids);
    }
    if (!ids.has(id)) ids.set(id, [path, step, order++]);
  };
  let rows: Rows = new Map(baseRows);
  for (let i = 0; i < steps.length; i += 1) {
    const { shapeDelta, rowsDelta } = steps[i];
    rows = applyRowsChange(rows, shapeDelta, rowsDelta);
    for (const [from, to] of shapeDelta.renamed) {
      const file = wordsDirectory(from) === wordsDirectory(to) ? undefined : rows.get(to);
      if (file) for (const id of textsOfFile(file)) name(to, i + 1, id);
    }
    for (const [path, words] of rowsDelta.authored) {
      if (typeof words === "number") name(path, i + 1, words);
    }
    for (const [path, , symbol] of [...rowsDelta.symbolsChanged, ...rowsDelta.symbolsBorn]) {
      if (symbol.text !== undefined) name(path, i + 1, symbol.text);
    }
  }
  return orderedByDirectory(first);
}

function orderedByDirectory(first: Map<string, Map<number, [path: string, step: number, order: number]>>): Map<string, number[]> {
  const references = new Map<string, number[]>();
  for (const directory of [...first.keys()].sort(compare)) {
    const ids = first.get(directory)!;
    references.set(
      directory,
      [...ids].sort(([, a], [, b]) => compare(a[0], b[0]) || a[1] - b[1] || a[2] - b[2]).map(([id]) => id)
    );
  }
  return references;
}

/** Builds sorted `WORDS_PART` directory payloads for `writeHistoryPack`. */
export function wordsDirectoriesOf(sequence: HistorySequence, textOf: (id: number) => string): PackWordsDirectory[] {
  const references = textReferences(sequence);
  const parts: PackWordsDirectory[] = [];
  for (const [directory, ids] of references) {
    if (ids.length === 0) continue;
    parts.push({
      directory,
      entries: ids.map((id): [number, string] => [id, textOf(id)])
    });
  }
  return parts;
}

/** A file's words at a moment, by text id: its authored block, and each symbol's description, by the symbol's anchor. */
export interface WordsOfFile {
  codePath: string;
  exists: boolean;
  authored?: AuthoredWords;
  descriptions?: Array<{ slug: string; name: string; text: number }>;
}

/** What a file's words were at a moment, by text id, without the texts themselves. */
export function wordsOfFile(rows: Rows, codePath: string): WordsOfFile {
  const file = rows.get(codePath);
  if (!file) return { codePath, exists: false };
  return {
    codePath,
    exists: true,
    authored: file.authored,
    descriptions: file.symbols.filter((symbol) => symbol.text !== undefined).map((symbol) => ({ slug: symbol.slug, name: symbol.name, text: symbol.text! }))
  };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
