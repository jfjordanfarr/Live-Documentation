/**
 * Follows one value by its name: from a field of a payment to the argument that hands it on, to the parameter of the
 * stored procedure, to the column it ends in. No reader ties these together, since the code that passes a value on says
 * so only in the middle of a method. What can be said is that the same name stands in things that use one another, and
 * that is what this says: a likeness, and never a use. Whoever shows it has to say so too.
 *
 * It walks the uses between files, either way, from each place where the name stands to the next, through at most
 * {@link BETWEEN} files that do not have it. So a name as common as `Id` is met only along the way, and not wherever it
 * stands in the scan.
 *
 * @module sameName
 */
import type { GraphSymbol, StoredPart } from "@live-documentation/stored-form";

import { DOCUMENT_ARCHETYPE } from "../config/liveDocumentationConfig";
import { compareText } from "../tooling/compareText";
import { fileAt, type GraphFile, type LiveDocGraph } from "./graph";

/** How many files that do not have the name may stand between two that do. */
export const BETWEEN = 2;

/** A part of a public symbol, by the names that lead to it. */
export interface PartPlace {
  path: string;
  row: GraphSymbol;
  /** The part, and the parts it stands in, outermost first. */
  way: readonly StoredPart[];
}

/** A place where the same name stands, and how it was come to. */
export interface Alike extends PartPlace {
  /** The place it was come to from, by its number in the answer; absent where that is the start. */
  from?: number;
  /** The files between the two that do not have the name. */
  through: readonly string[];
}

/** A name without what each language and habit adds to it: `AccountNumber`, `accountNumber`, `account_number` and `@AccountNumber` are one. */
export const plainName = (name: string): string => name.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();

/** What holds a value: a field, a column, a key, an argument. What a function gives has no name, a choice is one of several values, and a method is none. */
const holdsValue = (part: StoredPart): boolean => part.role === undefined || part.role === "takes";

/** The parts of a file, and those written inside them, that hold a value of this name. */
function placesIn(file: GraphFile, name: string): PartPlace[] {
  const found: PartPlace[] = [];
  const look = (row: GraphSymbol, parts: readonly StoredPart[] | undefined, above: readonly StoredPart[]): void => {
    for (const part of parts ?? []) {
      const way = [...above, part];
      if (holdsValue(part) && plainName(part.name) === name) found.push({ path: file.codePath, row, way });
      look(row, part.parts, way);
    }
  };
  for (const row of file.symbols) look(row, row.parts, []);
  return found;
}

/** Whether a value can be followed through a file. A document names everything it speaks of, and a test uses what it likes. */
const leadsOn = (file: GraphFile | undefined): file is GraphFile => file !== undefined && file.archetype !== DOCUMENT_ARCHETYPE && file.archetype !== "test";

/** Everywhere the name of a part stands along the uses that lead from its file, the nearest first. */
export function sameNameFrom(graph: Pick<LiveDocGraph, "files">, start: PartPlace): Alike[] {
  const name = plainName(start.way.at(-1)?.name ?? "");
  // One letter is a habit and no name: `e` is every event.
  if (name.length < 2) return [];
  const found: Alike[] = [];
  /** How many files without the name lay behind when a file was come to: it is looked at again only where there are fewer. */
  const come = new Map<string, number>([[start.path, 0]]);
  let waiting: { path: string; from?: number; through: readonly string[] }[] = [{ path: start.path, through: [] }];
  // The other places in the start's own file belong to it as well.
  const own = start.way.at(-1);
  for (const place of placesIn(fileAt(graph.files, start.path)!, name)) if (place.way.at(-1) !== own) found.push({ ...place, through: [] });
  while (waiting.length) {
    const next: typeof waiting = [];
    for (const { path, from, through } of waiting) {
      const file = fileAt(graph.files, path)!;
      for (const other of [...new Set([...file.outbound, ...file.inbound])].sort(compareText)) {
        const beside = fileAt(graph.files, other), before = come.get(other);
        if (!leadsOn(beside)) continue;
        const places = before === undefined ? placesIn(beside, name) : [];
        if (places.length) {
          come.set(other, 0);
          const first = found.length;
          for (const place of places) found.push({ ...place, ...(from !== undefined ? { from } : {}), through });
          next.push({ path: other, from: first, through: [] });
        } else if (through.length < BETWEEN && (before === undefined || before > through.length + 1)) {
          come.set(other, through.length + 1);
          next.push({ path: other, ...(from !== undefined ? { from } : {}), through: [...through, other] });
        }
      }
    }
    waiting = next;
  }
  return found;
}
