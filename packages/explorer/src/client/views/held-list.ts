/**
 * Single ordered list of resolved things a person holds across both Local Map
 * perspectives and the World Map, replacing separate pin, opened-folder, order,
 * and board-pin lists. Unresolved names from an incoming link live strictly in
 * arrival state and never enter this list.
 *
 * Adapts resolved map addresses to the card-drawing `PinSet` and opened-folder
 * set in one place (`drawnFrom`), keeping `internals:<file>` at every page edge
 * while cards continue to key their Internals row internally.
 */

import {
  addressOfRow,
  BOARD_KINDS,
  formatHeld,
  isReference,
  resolveAddress,
  type Address,
  type AddressGround,
  type AddressRow,
  type Held
} from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { GraphSymbol } from "@live-documentation/stored-form";

import type { DiscoveryTarget, HeldList } from "../types";
import { under } from "./localView/directory-state";
import { addPin, EMPTY_PIN_SET, INTERNAL_SYMBOL, type PinSet } from "./pin-state";

export type { HeldList };

/** An empty held list. */
export const NOTHING_HELD: HeldList = { things: [] };

const BOARD_KIND_SET: ReadonlySet<string> = new Set(BOARD_KINDS);

const own = (table: object, key: string): boolean => Object.prototype.hasOwnProperty.call(table, key);

/** Whether a held thing belongs to the World Map board (a board address or a board road/crossing reference). */
export function isBoardHeld(thing: Held): boolean {
  return isReference(thing) ? BOARD_KIND_SET.has(thing.from.kind) : BOARD_KIND_SET.has(thing.kind);
}

/** Whether a held thing is a Local Map file, row, or internals pin. */
function isMapPin(thing: Held): thing is Extract<Address, { kind: "file" | "row" | "internals" }> {
  return !isReference(thing) && (thing.kind === "file" || thing.kind === "row" || thing.kind === "internals");
}

/** Whether a held thing is an opened Local Map folder. */
function isMapFolder(thing: Held): thing is Extract<Address, { kind: "folder" }> {
  return !isReference(thing) && thing.kind === "folder";
}

/** Default path for a held Local Map thing; undefined for board things and references. */
function defaultPathOf(thing: Held): string | undefined {
  return isMapPin(thing) || isMapFolder(thing) ? thing.path : undefined;
}

/** Appends a held thing at the newest end; returns the list unchanged when already held. */
export function hold(list: HeldList, thing: Held): HeldList {
  const key = formatHeld(thing);
  if (list.things.some((existing) => formatHeld(existing) === key)) return list;
  return { things: [...list.things, thing] };
}

/** Releases one held thing by its formatted text; returns the list unchanged when not held. */
export function release(list: HeldList, thing: Held): HeldList {
  const key = formatHeld(thing);
  const kept = list.things.filter((existing) => formatHeld(existing) !== key);
  return kept.length === list.things.length ? list : { things: kept };
}

/** Moves an already-held thing to the newest end; returns the list unchanged when absent or already newest. */
export function promote(list: HeldList, thing: Held): HeldList {
  const key = formatHeld(thing);
  const index = list.things.findIndex((existing) => formatHeld(existing) === key);
  if (index === -1 || index === list.things.length - 1) return list;
  return {
    things: [...list.things.slice(0, index), ...list.things.slice(index + 1), list.things[index]]
  };
}

/** Opens a folder at the newest end, so that it stands whole beside the pins; a folder a later pin set back stands again. */
export function openFolder(list: HeldList, path: string): HeldList {
  const folder: Held = { kind: "folder", path };
  return promote(hold(list, folder), folder);
}

/** Holds a file whole, taking the place of any held rows or internals of that file; repeating never releases it. */
export function holdFile(list: HeldList, path: string): HeldList {
  let hasWhole = false;
  let hasSpecific = false;
  for (const thing of list.things) {
    if (!isMapPin(thing) || thing.path !== path) continue;
    if (thing.kind === "file") hasWhole = true;
    else hasSpecific = true;
  }
  if (hasWhole && !hasSpecific) return list;
  const kept = list.things.filter((thing) => !(isMapPin(thing) && thing.path === path));
  return { things: [...kept, { kind: "file", path }] };
}

/**
 * Updates the held list after a row or the Internals row of a file is pressed:
 * a file held whole narrows to that row; an unheld row is added beside the file's
 * other held rows; and a held row is released. Releasing the file's last held row puts back what stood before the first
 * was pressed: nothing of a file that came by that press (`cameByName`), else the file whole, since a card leaves the
 * picture only by its close, by the tray or by the press that brought it.
 */
export function pressRow(list: HeldList, row: Extract<Address, { kind: "row" | "internals" }>, cameByName = false): HeldList {
  const hasWhole = list.things.some((thing) => !isReference(thing) && thing.kind === "file" && thing.path === row.path);
  if (hasWhole) {
    const withoutFile = list.things.filter((thing) => !(isMapPin(thing) && thing.path === row.path));
    return { things: [...withoutFile, row] };
  }
  const key = formatHeld(row);
  if (!list.things.some((thing) => formatHeld(thing) === key)) {
    return { things: [...list.things, row] };
  }
  const withoutRow = list.things.filter((thing) => formatHeld(thing) !== key);
  return { things: cameByName || withoutRow.some((thing) => isMapPin(thing) && thing.path === row.path) ? withoutRow : [...withoutRow, { kind: "file", path: row.path }] };
}

/** Releases a file and every held row or internals of that file; returns the list unchanged if none were held. */
export function releaseFile(list: HeldList, path: string): HeldList {
  const kept = list.things.filter((thing) => !(isMapPin(thing) && thing.path === path));
  return kept.length === list.things.length ? list : { things: kept };
}

/** Explicit bulk operation: releases this folder and every held file, row, internals or subfolder under it. Board things stay intact. */
export function releaseFolder(
  list: HeldList,
  folder: string,
  pathOf: (thing: Held) => string | undefined = defaultPathOf
): HeldList {
  const parent = pathOf({ kind: "folder", path: folder }) ?? folder;
  const kept = list.things.filter((thing) => {
    const path = pathOf(thing);
    return path === undefined || !under(path, parent);
  });
  return kept.length === list.things.length ? list : { things: kept };
}

/**
 * How far "the others" go in the Local Map: `fold` closes opened and popped folders
 * elsewhere while keeping every pin; `unpin` closes those folders and releases every
 * other file, row and internals pin as well.
 */
export type OthersStrength = "fold" | "unpin";

/** What, beside the held list, decides what goes and what stays during `releaseOthers`. */
export interface OthersContext {
  /** The 3D map's one discovery, which folds away like an opened folder unless it is the thing kept. */
  discovery?: DiscoveryTarget | null;
  /** The folders the 3D map's Flow layout has popped open, which wrap again on a fold. */
  popped?: ReadonlySet<string>;
  /** The map's subject file path, which stands in the picture by itself without a pin. */
  subject?: string | null;
  /** A file's displayed path for folder containment (e.g. at a historical commit); its path by default. */
  pathOf?: (path: string) => string;
}

/** The held list after others are released, plus counts for the status announcement. */
export interface OthersReleased {
  list: HeldList;
  discovery: DiscoveryTarget | null;
  popped: ReadonlySet<string>;
  /** File, row and internals pins released. */
  pins: number;
  /** Opened folders closed and popped folders wrapped again. */
  directories: number;
  /** Whether the discovery went. */
  discoveryReleased: boolean;
}

/**
 * "Fold others away" and "Unpin others" on the Local Map: closes opened and popped
 * folders elsewhere, and at `unpin` releases every other Local Map pin while preserving
 * the kept thing (and keeping World Map board things untouched).
 *
 * - Keeping a whole file keeps every held entry on that file (whole, rows, or internals).
 * - Keeping a row or internals keeps that exact entry, or the whole-file entry if already held whole.
 * - Keeping a folder keeps that folder open (or popped).
 * - Keeping an unpinned file/row/internals at `unpin` holds it as the sole pin unless it
 *   stands alone as the subject or discovery, and unless nothing else was released.
 * - At `fold`, opened or popped ancestor folders of an unpinned kept file stay open so it remains drawn.
 */
export function releaseOthers(
  list: HeldList,
  kept: Held,
  strength: OthersStrength,
  context: OthersContext = {}
): OthersReleased {
  const discovery = context.discovery ?? null;
  const popped = context.popped ?? new Set<string>();
  if (!isMapPin(kept) && !isMapFolder(kept)) {
    return { list, discovery, popped, pins: 0, directories: 0, discoveryReleased: false };
  }

  const ownDiscovery = !!discovery && (kept.kind === "folder"
    ? discovery.kind === "directory" && discovery.directory === kept.path
    : discovery.kind === "file" && discovery.nodeId === kept.path);
  const standsAlone = kept.kind !== "folder" && (context.subject === kept.path || ownDiscovery);

  const previousPins = list.things.filter(isMapPin);
  const previousFolders = list.things.filter(isMapFolder);
  const keptKey = formatHeld(kept);

  let survivingPinKeys: Set<string>;
  let addKeptPin = false;
  if (strength === "fold") {
    survivingPinKeys = new Set(previousPins.map(formatHeld));
  } else if (kept.kind === "folder") {
    survivingPinKeys = new Set();
  } else {
    const ownPins = previousPins.filter((pin) => pin.path === kept.path
      && (kept.kind === "file" || pin.kind === "file" || formatHeld(pin) === keptKey));
    survivingPinKeys = new Set(ownPins.map(formatHeld));
    if (ownPins.length === 0 && !standsAlone) {
      addKeptPin = true;
    }
  }

  const holdsPin = kept.kind !== "folder"
    && (addKeptPin || previousPins.some((pin) => survivingPinKeys.has(formatHeld(pin)) && pin.path === kept.path));
  const displayedPath = kept.kind !== "folder" ? (context.pathOf ?? ((p: string) => p))(kept.path) : null;
  const needsFolder = (folder: string): boolean => kept.kind === "folder"
    ? folder === kept.path
    : !holdsPin && !standsAlone && under(displayedPath!, folder);

  const nextPopped = new Set([...popped].filter(needsFolder));
  const keptFolderCount = previousFolders.filter((folder) => needsFolder(folder.path)).length;
  const pinsReleased = previousPins.filter((pin) => !survivingPinKeys.has(formatHeld(pin))).length;
  const directories = previousFolders.length - keptFolderCount + popped.size - nextPopped.size;
  const discoveryGone = !!discovery && !ownDiscovery;

  if (pinsReleased === 0 && directories === 0 && !discoveryGone) {
    return { list, discovery, popped, pins: 0, directories: 0, discoveryReleased: false };
  }

  const nextThings: Held[] = [];
  for (const thing of list.things) {
    if (isMapPin(thing)) {
      if (survivingPinKeys.has(formatHeld(thing))) nextThings.push(thing);
    } else if (isMapFolder(thing)) {
      if (needsFolder(thing.path)) nextThings.push(thing);
    } else {
      nextThings.push(thing);
    }
  }
  if (addKeptPin) {
    nextThings.push(kept);
  }

  return {
    list: { things: nextThings },
    discovery: ownDiscovery ? discovery : null,
    popped: nextPopped,
    pins: pinsReleased,
    directories,
    discoveryReleased: discoveryGone
  };
}

/** The plain words that announce once what `releaseOthers` released. */
export function othersReleasedWords(released: Pick<OthersReleased, "pins" | "directories" | "discoveryReleased">): string {
  const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;
  const folded = [
    ...released.directories > 0 ? [plural(released.directories, "directory", "directories")] : [],
    ...released.discoveryReleased ? ["the discovery"] : []
  ].join(" and ");
  const unpinned = released.pins > 0 ? `Unpinned ${plural(released.pins, "other", "others")}` : "";
  if (!folded) return unpinned;
  return unpinned ? `${unpinned}, folded ${folded} away` : `Folded ${folded} away`;
}

/** Keeps an independent inspected file; replaces it only when its own pin or explicit direct selection is released. */
export function subjectAfterRelease(previous: HeldList, next: HeldList, current: string | null, releaseCurrent = false): string | null {
  const holdsPath = (list: HeldList, path: string): boolean =>
    list.things.some((thing) => isMapPin(thing) && thing.path === path);
  const lostPin = current !== null && holdsPath(previous, current) && !holdsPath(next, current);
  if (!releaseCurrent && !lostPin) return current;
  for (let i = next.things.length - 1; i >= 0; i--) {
    const thing = next.things[i];
    if (isMapPin(thing)) return thing.path;
  }
  return null;
}

/** The newest held thing belonging to the Local Map (`file`, `row`, `internals`, `folder`) or the World Map board, or null. */
export function newestOf(list: HeldList, where: "map" | "board"): Held | null {
  for (let i = list.things.length - 1; i >= 0; i--) {
    const thing = list.things[i];
    if (where === "board") {
      if (isBoardHeld(thing)) return thing;
    } else if (isMapPin(thing) || isMapFolder(thing)) {
      return thing;
    }
  }
  return null;
}

/** Human-readable words for a held thing, shared by the pin tray, search bar, and tooltips. */
export interface HeldWords {
  /** Primary display label: the row spelling, "Internals", file/folder name, or board label. */
  name: string;
  /** Secondary context line: the file/folder path, "Directory" for the scan root, or board context. */
  context: string;
  /** Sentence fragment for accessible labels: "directory a/b", "Post(int) in a/b/main.ts", "Internals in a/b/main.ts". */
  description: string;
  /** The row spelling or "Internals" when specific to part of a file; null otherwise. */
  symbol: string | null;
  /** The file or folder path for map things, or the formatted text for board things and references. */
  path: string;
}

function shortAddressLabel(address: Address, nameOf: (path: string) => string | undefined, rootName: string): string {
  switch (address.kind) {
    case "file": return nameOf(address.path) ?? address.path;
    case "folder": return address.path.split("/").pop() || rootName;
    case "row": return `${nameOf(address.path) ?? address.path}#${address.row}`;
    case "internals": return `Internals in ${nameOf(address.path) ?? address.path}`;
    default: return address.name;
  }
}

/** Human-readable words for any held address or reference. */
export function describeHeld(thing: Held, nameOf: (path: string) => string | undefined, rootName = "."): HeldWords {
  if (isReference(thing)) {
    const name = `${shortAddressLabel(thing.from, nameOf, rootName)} → ${shortAddressLabel(thing.to, nameOf, rootName)}`;
    const context = [thing.kind, thing.label].filter(Boolean).join(" ") || "Connection";
    const description = thing.kind ? `${name} (${context})` : name;
    return { name, context, description, symbol: null, path: formatHeld(thing) };
  }
  switch (thing.kind) {
    case "folder": {
      const name = thing.path.split("/").pop() || rootName;
      return {
        name,
        context: thing.path || "Directory",
        description: `directory ${thing.path || rootName}`,
        symbol: null,
        path: thing.path
      };
    }
    case "file": {
      const name = nameOf(thing.path) ?? thing.path;
      return { name, context: thing.path, description: thing.path, symbol: null, path: thing.path };
    }
    case "row":
      return {
        name: thing.row,
        context: thing.path,
        description: `${thing.row} in ${thing.path}`,
        symbol: thing.row,
        path: thing.path
      };
    case "internals":
      return {
        name: "Internals",
        context: thing.path,
        description: `Internals in ${thing.path}`,
        symbol: "Internals",
        path: thing.path
      };
    case "door": {
      const text = formatHeld(thing);
      const match = /^([A-Za-z0-9_-]+)([.>?])([\s\S]+)$/u.exec(thing.name);
      if (match) {
        const [, piece, sep, rest] = match;
        if (sep === ".") return { name: rest, context: piece, description: `${rest} on ${piece}`, symbol: null, path: text };
        if (sep === ">") return { name: `to ${rest}`, context: piece, description: `to ${rest} on ${piece}`, symbol: null, path: text };
        const dot = rest.indexOf(".");
        const label = dot > 0 ? rest.slice(dot + 1) : rest;
        return { name: label, context: piece, description: `${label} on ${piece}`, symbol: null, path: text };
      }
      return { name: thing.name, context: "Door", description: `door ${thing.name}`, symbol: null, path: text };
    }
    case "system":
      return { name: thing.name, context: "System", description: `system ${thing.name}`, symbol: null, path: formatHeld(thing) };
    case "region":
      return { name: thing.name, context: "Region", description: `region ${thing.name}`, symbol: null, path: formatHeld(thing) };
    case "token":
      return { name: thing.name, context: "Token", description: `token ${thing.name}`, symbol: null, path: formatHeld(thing) };
    case "crossing":
      return { name: thing.name, context: "Crossing", description: `crossing ${thing.name}`, symbol: null, path: formatHeld(thing) };
  }
}

/** What the Local Map cards and 3D room draw from, derived from a held list in this one place. */
export interface Drawn {
  pins: PinSet;
  openDirectories: ReadonlySet<string>;
  /**
   * The opened folders the 2D cards draw whole. The first pin leaves only what takes part, so the folders opened before
   * it step back until nothing is pinned; one opened beside something held was asked for there, and stays as more is held.
   */
  standingDirectories: ReadonlySet<string>;
  /** Local Map items in `list` that did not resolve on `ground` (for example, files absent at a historical commit). */
  missing: readonly Held[];
}

/**
 * Resolves the Local Map entries of a held list strictly (`asking = "link"`) into
 * card pins and opened folders. Board things are skipped. On a files-only ground
 * (such as a historical moment), a row or internals address draws its file whole.
 */
export function drawnFrom<R extends AddressRow = GraphSymbol>(list: HeldList, ground: AddressGround<R>): Drawn {
  let pins: PinSet = EMPTY_PIN_SET;
  const openDirectories = new Set<string>();
  const openedBeside = new Set<string>();
  const missing: Held[] = [];
  const filesOnly = !ground.files && ground.paths !== undefined;

  for (const thing of list.things) {
    if (isReference(thing) || BOARD_KIND_SET.has(thing.kind)) continue;
    const resolved = resolveAddress(ground, thing, "link");
    if (thing.kind === "folder") {
      if (resolved.outcome === "one" && resolved.thing.kind === "folder") {
        openDirectories.add(resolved.thing.path);
        if (pins.entries.length) openedBeside.add(resolved.thing.path);
      } else {
        missing.push(thing);
      }
      continue;
    }
    if (thing.kind === "file") {
      if (resolved.outcome === "one" && resolved.thing.kind === "file") {
        pins = addPin(pins, resolved.thing.path, "*");
      } else {
        missing.push(thing);
      }
      continue;
    }
    if (thing.kind === "internals") {
      if (resolved.outcome === "one" && resolved.thing.kind === "internals") {
        pins = addPin(pins, resolved.thing.path, INTERNAL_SYMBOL);
      } else if (resolved.outcome === "not known at this precision" && filesOnly) {
        pins = addPin(pins, resolved.path, "*");
      } else {
        missing.push(thing);
      }
      continue;
    }
    // thing.kind === "row"
    if (resolved.outcome === "one" && resolved.thing.kind === "row") {
      pins = addPin(pins, resolved.thing.path, resolved.thing.row.name);
    } else if (resolved.outcome === "several") {
      for (const candidate of resolved.candidates) {
        if (candidate.kind === "row") {
          pins = addPin(pins, candidate.path, candidate.row.name);
        }
      }
    } else if (resolved.outcome === "not known at this precision" && filesOnly) {
      pins = addPin(pins, resolved.path, "*");
    } else {
      missing.push(thing);
    }
  }

  return { pins, openDirectories, standingDirectories: pins.entries.length ? openedBeside : new Set(openDirectories), missing };
}

/**
 * Translates a card press (`"*"`, the Internals key, or a row heading) into its
 * canonical held address. A row with no address of its own resolves to its group's
 * bare name so pinning holds every indistinguishable row of that name together.
 */
export function heldOfPress<R extends AddressRow = GraphSymbol>(
  ground: AddressGround<R>,
  path: string,
  rowKey: string
): Extract<Address, { kind: "file" | "row" | "internals" }> {
  if (rowKey === "*") return { kind: "file", path };
  if (rowKey === INTERNAL_SYMBOL) return { kind: "internals", path };
  const file = ground.files && own(ground.files, path) ? ground.files[path] : undefined;
  if (file) {
    const byHeading = file.symbols.filter((symbol) => symbol.name === rowKey);
    if (byHeading.length === 1) {
      const ownAddress = addressOfRow(file, byHeading[0]);
      if (ownAddress && ownAddress.kind === "row") return ownAddress;
      return { kind: "row", path: file.codePath, row: symbolName(byHeading[0]) };
    }
    if (byHeading.length > 1) {
      return { kind: "row", path: file.codePath, row: symbolName(byHeading[0]) };
    }
    const resolved = resolveAddress(ground, { kind: "row", path, row: rowKey }, "typed");
    if (resolved.outcome === "one" && resolved.thing.kind === "row") {
      if (resolved.thing.address && resolved.thing.address.kind === "row") return resolved.thing.address;
      return { kind: "row", path: resolved.thing.path, row: symbolName(resolved.thing.row) };
    }
  }
  return { kind: "row", path, row: rowKey };
}
