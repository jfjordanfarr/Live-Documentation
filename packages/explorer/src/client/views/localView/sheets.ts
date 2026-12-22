/**
 * Opens a name into what it is made of, as far down as the code goes. A sheet is the list a public symbol's parts make:
 * a type's fields, a function's arguments and what it gives, a table's columns. A part whose type the scan declares opens
 * into a sheet of its own, so a reader goes from a payment to its money to the plain number inside, and keeps every step.
 *
 * An open sheet is named by the way to it, `file#symbol/part/part`, which a link carries. Pure: no DOM.
 */

import type { ExplorerNodePayload, ExplorerPart, ExplorerPublicSymbol } from "../../../shared/types";

/** One line of a sheet. */
export interface SheetPart {
  /** The way to this part, which names the sheet it opens into. */
  key: string;
  part: ExplorerPart;
  /** How many parts it opens into; zero for a last plain type. */
  holds: number;
  /** What a function gives, where the part is one. */
  gives?: string;
  /** The symbol of the file this part is, where the scan lists it by itself too: what a pin or a search lands on. */
  symbol?: string;
}

/** What an open name shows. */
export interface Sheet {
  key: string;
  /** The sheet or file it came out of, and the name pressed there. */
  from: string;
  title: string;
  /** The file that declares it, and its anchor there. */
  home: ExplorerNodePayload;
  anchor?: string;
  summary?: string;
  /** Whether what was opened is one of many: a list, a set, a dictionary. */
  many: boolean;
  parts: SheetPart[];
}

type FileOf = (id: string) => ExplorerNodePayload | undefined;

const byAnchor = new WeakMap<ExplorerNodePayload, Map<string, ExplorerPublicSymbol>>();
function symbolAt(node: ExplorerNodePayload | undefined, anchor: string | undefined): ExplorerPublicSymbol | undefined {
  if (!node || anchor === undefined) return undefined;
  let symbols = byAnchor.get(node);
  if (!symbols) byAnchor.set(node, symbols = new Map((node.publicSymbolsExtended ?? []).flatMap(symbol => symbol.anchor ? [[symbol.anchor, symbol] as const] : [])));
  return symbols.get(anchor);
}

/** Everything a symbol is made of: first the types it takes everything from, then its own parts. */
function partsOf(symbol: ExplorerPublicSymbol | undefined): ExplorerPart[] {
  const bases = (symbol?.typeReferences ?? []).filter(type => type.role === "extends" && type.targetId && type.targetAnchor);
  return [...bases.map(type => ({ name: "", type: type.typeName, targets: [{ name: type.typeName, targetId: type.targetId!, targetAnchor: type.targetAnchor! }] })), ...symbol?.parts ?? []];
}
/** How much a name holds when it is opened. */
export const holdsOf = (symbol: ExplorerPublicSymbol | undefined): number => partsOf(symbol).length;

/** What a part first opens into: its own parts, its own row's, its type's, or, where it names several types, those types. */
function opening(part: ExplorerPart, node: ExplorerNodePayload, fileOf: FileOf): { parts: ExplorerPart[]; home: ExplorerNodePayload; symbol?: ExplorerPublicSymbol } {
  if (part.parts?.length) return { parts: part.parts, home: node };
  const own = symbolAt(node, part.anchor);
  if (own && holdsOf(own)) return { parts: partsOf(own), home: node, symbol: own };
  const targets = part.targets ?? [];
  if (targets.length === 1) {
    const home = fileOf(targets[0].targetId), symbol = symbolAt(home, targets[0].targetAnchor);
    if (home && symbol) return { parts: partsOf(symbol), home, symbol };
  }
  if (targets.length > 1) return { parts: targets.map(target => ({ name: "", type: target.name, targets: [target] })), home: node };
  return { parts: [], home: node };
}

/** What a part opens into. A function that takes nothing and gives one declared thing opens straight into that. */
function inside(part: ExplorerPart, node: ExplorerNodePayload, fileOf: FileOf): ReturnType<typeof opening> {
  let open = opening(part, node, fileOf);
  for (let steps = 0; steps < 8 && open.parts.length === 1 && open.parts[0].role === "gives"; steps++) {
    const given = opening(open.parts[0], open.home, fileOf);
    if (!given.parts.length) break;
    open = given;
  }
  return open;
}

/** A part's step in a sheet's key: its name, or its place where it has none, or shares it. */
function steps(parts: readonly ExplorerPart[]): string[] {
  const seen = new Map<string, number>();
  for (const { name } of parts) seen.set(name, (seen.get(name) ?? 0) + 1);
  return parts.map(({ name }, index) => name && seen.get(name) === 1 && !/^\d+$/u.test(name) ? name.replace(/[%/#]/gu, encodeURIComponent) : String(index));
}

const lines = (key: string, parts: readonly ExplorerPart[], node: ExplorerNodePayload, fileOf: FileOf): SheetPart[] => {
  const step = steps(parts);
  return parts.map((part, index) => {
    const own = symbolAt(node, part.anchor);
    const gives = part.type === undefined && opening(part, node, fileOf).parts.find(each => each.role === "gives")?.type;
    return { key: `${key}/${step[index]}`, part, holds: inside(part, node, fileOf).parts.length, ...(gives ? { gives } : {}), ...(own ? { symbol: own.name } : {}) };
  });
};

/** The key of the sheet a file's own name opens into. */
export const sheetKey = (file: string, symbol: string): string => `${file}#${symbol.replace(/[%/#]/gu, encodeURIComponent)}`;

/** The file a sheet's way begins in. */
export const sheetFile = (key: string): string => key.slice(0, key.lastIndexOf("#"));

/** The name in that file the way begins at. */
export const sheetSymbol = (key: string): string => decodeURIComponent(key.slice(key.lastIndexOf("#") + 1).split("/")[0]);

/** Whether `key` is `under`, or was opened from it. */
export const isUnder = (key: string, under: string): boolean => key === under || key.startsWith(`${under}/`);

/** The sheet a key names, or null where the scan holds nothing to open there. */
export function sheetOf(key: string, fileOf: FileOf): Sheet | null {
  const node = fileOf(sheetFile(key));
  const [, ...way] = key.slice(key.lastIndexOf("#") + 1).split("/");
  const symbol = node?.publicSymbolsExtended?.find(each => each.name === sheetSymbol(key));
  if (!node || !symbol || !holdsOf(symbol)) return null;
  let at = sheetKey(node.id, symbol.name);
  let sheet: Sheet = { key: at, from: node.id, title: symbol.name, home: node, anchor: symbol.anchor, many: false, parts: lines(at, partsOf(symbol), node, fileOf) };
  for (const step of way) {
    const line = sheet.parts.find(each => each.key === `${at}/${step}`);
    if (!line?.holds) return null;
    const { parts, home, symbol: declared } = inside(line.part, sheet.home, fileOf);
    sheet = {
      key: line.key, from: at, title: declared?.name ?? (line.part.name || line.part.type || ""), home, many: line.part.many === true,
      ...(declared?.anchor ? { anchor: declared.anchor } : {}), ...(line.part.summary ? { summary: line.part.summary } : {}),
      parts: lines(line.key, parts, home, fileOf)
    };
    at = line.key;
  }
  return sheet;
}

/** The open sheet above `key` that shows the same declaration, so that a type that holds itself leads back to where it is open. */
export function alreadyOpen(key: string, fileOf: FileOf): string | null {
  const sheet = sheetOf(key, fileOf);
  if (!sheet?.anchor) return null;
  for (let up = sheet.from; up.includes("#");) {
    const above = sheetOf(up, fileOf);
    if (!above) return null;
    if (above.home.id === sheet.home.id && above.anchor === sheet.anchor) return above.key;
    up = above.from;
  }
  return null;
}

const owners = new WeakMap<ExplorerNodePayload, Map<string, string>>();

/**
 * For each public symbol that another symbol of its file lists as its part, the outermost symbol that holds it: a class's
 * methods are inside the class, so a closed card names the class alone.
 */
export function ownersIn(node: ExplorerNodePayload): ReadonlyMap<string, string> {
  let found = owners.get(node);
  if (found) return found;
  const holder = new Map<string, string>();
  for (const symbol of node.publicSymbolsExtended ?? []) {
    const visit = (parts: readonly ExplorerPart[]): void => {
      for (const part of parts) {
        const held = symbolAt(node, part.anchor);
        if (held && held.name !== symbol.name && !holder.has(held.name)) holder.set(held.name, symbol.name);
        if (part.parts) visit(part.parts);
      }
    };
    visit(symbol.parts ?? []);
  }
  found = new Map();
  for (const name of holder.keys()) {
    let owner = holder.get(name)!;
    for (const seen = new Set([name]); holder.has(owner) && !seen.has(owner); owner = holder.get(owner)!) seen.add(owner);
    if (owner !== name) found.set(name, owner);
  }
  owners.set(node, found);
  return found;
}

/** The name on a closed card that a symbol is found under: its own, or the name of what holds it. */
export const nameOnCard = (node: ExplorerNodePayload, symbol: string): string => ownersIn(node).get(symbol) ?? symbol;

/** The sheets that are open where a line of the last of them is seen, outermost first. */
export function sheetsAbove(way: string): string[] {
  const at = way.lastIndexOf("#"), steps = way.slice(at + 1).split("/");
  return steps.slice(0, -1).map((_, index) => way.slice(0, at + 1) + steps.slice(0, index + 1).join("/"));
}

/** The way to the line a member of another name stands on, or null for a symbol whose own name is on the card. */
export function wayTo(node: ExplorerNodePayload, symbol: string, fileOf: FileOf): string | null {
  const owner = nameOnCard(node, symbol), anchor = node.publicSymbolsExtended?.find(each => each.name === symbol)?.anchor;
  if (owner === symbol || anchor === undefined) return null;
  let sheets = [sheetKey(node.id, owner)];
  for (const seen = new Set<string>(); sheets.length;) {
    const lines = sheets.flatMap(key => sheetOf(key, fileOf)?.parts ?? []), found = lines.find(line => line.part.anchor === anchor);
    if (found) return found.key;
    // Only what is declared inside the owner leads on: a part that names a type elsewhere does not hold the member.
    sheets = lines.flatMap(({ key, part, holds }) => {
      const held = part.anchor ?? (part.parts ? key : undefined);
      return !holds || held === undefined || seen.has(held) ? [] : (seen.add(held), [key]);
    });
  }
  return null;
}
