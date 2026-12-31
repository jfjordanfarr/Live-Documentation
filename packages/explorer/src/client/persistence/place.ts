/**
 * The place an Explorer address names, as a comparable key for browser history:
 * the starting picture (and for the 3D room, its arrangement), the subject file,
 * the sorted held folders, the asked path (`to` and `via`), what stands open to
 * read (including document section and reading dialog), the last found item, the
 * connected-group flag, and the rows/target of an active comparison (never which
 * row is in front). Held files, rows, board things, path steps, revealed card rows,
 * popped shells, display filters, and 2D card arrangement are not part of the place. In the one scene the place is
 * where one stands there: the whole board, a building, a folder or a file.
 *
 * @module place
 */

import { formatAddress, parseAddress } from "@live-documentation/engine/live-docs/address";

import { readLinkText, type Format4Payload } from "./link-format";
import { readPlainAddress } from "./plain-address";

const EMPTY_PLACE = JSON.stringify(["", null, "", [], [], [], "", false, [], []]);

function payloadFromSearch(search: string): Format4Payload | null {
  const params = new URLSearchParams(search);
  const packed = params.get("s");
  if (packed) {
    const reading = readLinkText(packed);
    return reading.ok ? reading.payload : null;
  }
  return readPlainAddress(params);
}

/** Reads the place key from an address's query string in either form: plain keys (`?view=&node=`) or packed `?s=`. */
export function placeOf(search: string): string {
  const scene = new URLSearchParams(search).get("scene");
  if (scene) return JSON.stringify(["scene", scene]);
  const payload = payloadFromSearch(search);
  if (!payload) return EMPTY_PLACE;

  const { ask, start, look } = payload;
  const roomArranged = start.picture === "room" ? start.arranged ?? null : null;
  const subject = ask.subject ?? "";

  const folderSet = new Set<string>();
  for (const item of ask.held ?? []) {
    if (item.includes(" -> ")) continue;
    const parsed = parseAddress(item);
    if (parsed.ok && parsed.value.kind === "folder") {
      folderSet.add(formatAddress(parsed.value));
    }
  }
  const folders = [...folderSet].sort();

  const path = ask.to !== undefined
    ? (ask.via !== undefined ? [ask.to, ask.via] : [ask.to])
    : [];

  const reader = ask.read !== undefined
    ? [ask.read.of, ask.read.as ?? "", ask.read.section ?? "", look?.dialog === true]
    : [];

  const found = ask.found ?? "";
  const group = ask.group === true;
  // Toggling `front` (0 <-> 1) switches the active compared row in place without pushing a Back step.
  const compare = ask.compare !== undefined
    ? [ask.compare.rows[0], ask.compare.rows[1], ask.compare.with]
    : [];
  const slice = ask.slice !== undefined
    ? [ask.slice.show, ...ask.slice.of]
    : [];

  return JSON.stringify([start.picture, roomArranged, subject, folders, path, reader, found, group, compare, slice]);
}
