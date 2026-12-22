/**
 * What a symbol is made of, followed all the way down: its fields, the fields of their types in whatever file declares
 * them, and so on to the last plain type. The one rule for where a part leads, for every view and command that opens
 * one.
 *
 * A symbol's parts are listed once in an answer, where they are first met; a part that comes to the same symbol again
 * says so and is not followed, so a type that holds itself ends.
 */
import type { GraphSymbol, StoredPart } from "@live-documentation/stored-form";

import type { LiveDocGraph } from "./graph";

/** A symbol of a file. */
export interface SymbolPlace {
  path: string;
  row:  GraphSymbol;
}

/** A part with what is under it, followed as far as was asked. */
export interface MadeOfPart extends Pick<StoredPart, "name" | "type" | "many" | "optional" | "summary"> {
  /** What the part is to its holder ({@link StoredPart.role}); `extends` for the type a symbol takes everything from. */
  role?:   StoredPart["role"] | "extends";
  /** The symbol whose parts stand under it, where they are a symbol's; one part can lead to several. */
  leadsTo?: { place: SymbolPlace; parts?: MadeOfPart[]; seen?: "above" | "deeper" }[];
  /** The parts of a type written on the spot. */
  parts?:  MadeOfPart[];
}

/** Where a part leads: its own symbol in its own file, else each symbol its type names. Only symbols that are made of something. */
export function placesOf(graph: Pick<LiveDocGraph, "files">, path: string, part: Pick<StoredPart, "symbol" | "types">): SymbolPlace[] {
  const targets = [...(part.symbol !== undefined ? [{ to: path, toSymbol: part.symbol }] : []), ...(part.types ?? [])];
  const places = targets.flatMap(({ to, toSymbol }): SymbolPlace[] => {
    const row = to === undefined || toSymbol === undefined ? undefined : graph.files[to]?.symbols.find((symbol) => symbol.slug === toSymbol);
    return row && (row.parts || basesOf(row).length > 0) ? [{ path: to!, row }] : [];
  });
  return places.filter((place, at) => places.findIndex((other) => other.row === place.row) === at);
}

/** What a symbol takes everything from: the types it extends, as parts of it. */
function basesOf(row: GraphSymbol): (StoredPart & { role?: never })[] {
  return row.references.flatMap((reference) => (reference.role === "Extends" ? reference.types : [])).map((type) => ({ name: "", type: type.name, types: [type] }));
}

/**
 * Everything a symbol is made of, down to plain types or to `maxDepth` levels of symbols.
 *
 * @param maxDepth - How many symbols deep to go; the symbol's own parts are the first level.
 */
export function madeOf(graph: Pick<LiveDocGraph, "files">, start: SymbolPlace, maxDepth = Infinity): MadeOfPart[] {
  const met = new Set<GraphSymbol>([start.row]);
  // Level by level, so that a symbol met twice is listed at the shallower of the two places.
  let waiting: { place: SymbolPlace; into: (parts: MadeOfPart[]) => void }[] = [];
  let answer: MadeOfPart[] = [];
  const read = (path: string, part: StoredPart, role: MadeOfPart["role"], depth: number): MadeOfPart => {
    const leads = placesOf(graph, path, part).map((place) => {
      if (met.has(place.row)) return { place, seen: "above" as const };
      if (depth >= maxDepth) return { place, seen: "deeper" as const };
      met.add(place.row);
      const lead: { place: SymbolPlace; parts?: MadeOfPart[] } = { place };
      waiting.push({ place, into: (parts) => { lead.parts = parts; } });
      return lead;
    });
    return {
      name: part.name,
      ...(role ? { role } : {}),
      ...(part.type !== undefined ? { type: part.type } : {}),
      ...(part.many ? { many: true } : {}),
      ...(part.optional ? { optional: true } : {}),
      ...(part.summary !== undefined ? { summary: part.summary } : {}),
      ...(part.parts ? { parts: part.parts.map((inner) => read(path, inner, inner.role, depth)) } : {}),
      ...(leads.length > 0 ? { leadsTo: leads } : {})
    };
  };
  const partsAt = ({ path, row }: SymbolPlace, depth: number): MadeOfPart[] => [
    ...basesOf(row).filter((base) => placesOf(graph, path, base).length > 0).map((base) => read(path, base, "extends", depth)),
    ...(row.parts ?? []).map((part) => read(path, part, part.role, depth))
  ];
  waiting.push({ place: start, into: (parts) => { answer = parts; } });
  for (let depth = 1; waiting.length > 0; depth += 1) {
    const level = waiting;
    waiting = [];
    for (const { place, into } of level) into(partsAt(place, depth));
  }
  return answer;
}

/** The symbols of a file that no other symbol of it is made of: what a closed card names, a class once and its fields inside it. */
export function rowsHeldByNone(symbols: readonly GraphSymbol[]): GraphSymbol[] {
  const held = new Set<string>();
  const note = (parts: readonly StoredPart[] | undefined): void => {
    for (const part of parts ?? []) {
      if (part.symbol !== undefined) held.add(part.symbol);
      note(part.parts);
    }
  };
  for (const symbol of symbols) note(symbol.parts);
  return symbols.filter((symbol) => symbol.slug === undefined || !held.has(symbol.slug));
}
