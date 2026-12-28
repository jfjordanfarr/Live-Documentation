/**
 * Follows the name of one line of an open sheet to where the same name stands along the uses between files: a payment's
 * amount from the page that asks for it to the column it ends in. The engine finds the places (`sameNameFrom`, the same
 * that `inspect --follow` prints); this says which line of which sheet each of them is, and where it stands in the picture
 * now. It is a likeness of names, and everything that shows it says so.
 */

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";
import { sameNameFrom, type Alike } from "@live-documentation/engine/live-docs/sameName";

import type { ExplorerNodePayload } from "../../../shared/types";
import { sheetKey, sheetOf, type Sheet } from "./sheets";
import type { Attention } from "./thing-wires";

/** So many places are brought out at once: as many held files as a map can still be read with. */
export const AT_ONCE = 8;

/** A place where the same name stands. */
export interface AlikePart {
  /** Its name there, and its type where the source spells one. */
  name: string;
  type?: string;
  /** The public name it is a part of, and that one's file. */
  of: string;
  anchor?: string;
  file: string;
  /** The way to its line, whose sheet is the way without its last step. */
  key: string;
  /** The place it was come to from, by its number; absent where that is the name followed. */
  from?: number;
}

/** One line of an open sheet, and where its name goes on. */
export interface FollowedPart extends Omit<AlikePart, "from"> {
  summary?: string;
  alike: readonly AlikePart[];
}

/** The sheet that a line belongs to. */
export const sheetOfLine = (key: string): string => key.slice(0, key.lastIndexOf("/"));

type FileOf = (id: string) => ExplorerNodePayload | undefined;

/** The line of a place, by the steps the page opens names with; null where the page has no such line. */
function lineOf({ path, row, way }: Alike, fileOf: FileOf): string | null {
  let sheet = sheetOf(sheetKey(path, row.name), fileOf), key: string | null = null;
  for (const [index, part] of way.entries()) {
    const line = sheet?.parts.find(each => each.part.name === part.name);
    if (!line) return null;
    key = line.key;
    if (index < way.length - 1) sheet = sheetOf(key, fileOf);
  }
  return key;
}

/** The line of an open sheet with everything its name leads to, or null where the line is no value's name. */
export function followedPart(sheet: Sheet, key: string, files: Readonly<Record<string, GraphFile>>, fileOf: FileOf): FollowedPart | null {
  const line = sheet.parts.find(each => each.key === key), { part } = line ?? {};
  if (!part?.name || part.role !== undefined && part.role !== "takes") return null;
  const row = files[sheet.home.id]?.symbols.find(symbol => symbol.slug === sheet.anchor && sheet.anchor !== undefined), own = row?.parts?.find(each => each.name === part.name);
  const alike = !row || !own ? [] : sameNameFrom({ files }, { path: sheet.home.id, row, way: [own] });
  const numbers = new Map<number, number>(), said: AlikePart[] = [];
  for (const [index, place] of alike.entries()) {
    const at = lineOf(place, fileOf), last = place.way.at(-1)!;
    if (at === null) continue;
    let from = place.from;
    while (from !== undefined && !numbers.has(from)) from = alike[from].from;
    numbers.set(index, said.length);
    said.push({ name: last.name, ...(last.type !== undefined ? { type: last.type } : {}), of: place.row.name, ...(place.row.slug !== undefined ? { anchor: place.row.slug } : {}), file: place.path, key: at, ...(from !== undefined ? { from: numbers.get(from)! } : {}) });
  }
  return { name: part.name, ...(part.type !== undefined ? { type: part.type } : {}), of: sheet.title, ...(sheet.anchor !== undefined ? { anchor: sheet.anchor } : {}), file: sheet.home.id, key, ...(part.summary ? { summary: part.summary } : {}), alike: said };
}

/** A public name that is itself a part of another name of its file, such as a property of its class, by the line it has there. */
export function lineOfName(node: ExplorerNodePayload, symbol: string, fileOf: FileOf): { sheet: Sheet; key: string } | null {
  const anchor = node.publicSymbolsExtended?.find(each => each.name === symbol)?.anchor;
  const holder = anchor === undefined ? undefined : node.publicSymbolsExtended?.find(each => each.parts?.some(part => part.anchor === anchor));
  const sheet = holder ? sheetOf(sheetKey(node.id, holder.name), fileOf) : null, line = sheet?.parts.find(each => each.part.anchor === anchor);
  return sheet && line ? { sheet, key: line.key } : null;
}

/** The places in the order one comes to them, each under the one it was come to from, and how far in it stands. */
export function asChain(alike: readonly AlikePart[]): Array<{ part: AlikePart; depth: number }> {
  const under = new Map<number | undefined, number[]>(), chain: Array<{ part: AlikePart; depth: number }> = [];
  alike.forEach(({ from }, index) => under.set(from, [...under.get(from) ?? [], index]));
  const go = (from: number | undefined, depth: number): void => { for (const index of under.get(from) ?? []) { chain.push({ part: alike[index], depth }); go(index, depth + 1); } };
  go(undefined, 0);
  return chain;
}

/** What a picture has of a place: its line in an open sheet, else the public name it is a part of, else that one's file. */
export interface Picture {
  sheets: ReadonlyMap<string, Sheet>;
  places: ReadonlyMap<string, unknown>;
  nameAt(thing: string, file: string, symbol: string | undefined, uses: boolean): string | null;
}

/** The line of a place in whatever open sheet shows it, by whichever way that was opened. */
export function openLine(part: Pick<AlikePart, "file" | "anchor" | "name" | "key">, picture: Pick<Picture, "sheets">): Attention | null {
  for (const [thing, sheet] of picture.sheets) {
    if (sheet.home.id !== part.file || sheet.anchor === undefined || sheet.anchor !== part.anchor) continue;
    const line = sheet.parts.find(each => each.part.name === part.name);
    if (line) return { thing, key: line.key };
  }
  const sheet = sheetOfLine(part.key);
  return picture.sheets.has(sheet) ? { thing: sheet, key: part.key } : null;
}

/** The threads from the name followed through the places that the picture has, each from the nearest one before it. */
export function threadsHere(part: FollowedPart, start: Attention, picture: Picture): Array<[Attention, Attention]> {
  const at = part.alike.map((each): Attention | null => openLine(each, picture) ?? (picture.places.has(each.file) ? { thing: each.file, key: picture.nameAt(each.file, each.file, each.of, false) } : null));
  const threads: Array<[Attention, Attention]> = [], said = new Set<string>();
  for (const [index, end] of at.entries()) {
    if (!end) continue;
    let from = part.alike[index].from;
    while (from !== undefined && !at[from]) from = part.alike[from].from;
    const begin = from === undefined ? start : at[from]!, name = JSON.stringify([begin, end]);
    if (begin.thing === end.thing && begin.key === end.key || said.has(name)) continue;
    said.add(name);
    threads.push([begin, end]);
  }
  return threads;
}
