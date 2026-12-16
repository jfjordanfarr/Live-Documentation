/**
 * Plain Explorer address reader and writer (`?view=…&mode=…&layout=…&node=…&dir=…`).
 *
 * Reads typed or linked plain addresses (and passive `#view=…` / `#dir=…` hash fallbacks) into the same
 * {@link Format4Payload} shape as packed links so every arrival passes through one resolution gate.
 *
 * @module plain-address
 */

import { formatAddress, parseAddress } from "@live-documentation/engine/live-docs/address";

import { historyAddress, usesLocalNavigation } from "./history";
import { LINK_FORMAT, readLinkText, type Arrangement, type Format4Payload, type LinkAsk, type LinkLook, type LinkStart } from "./link-format";
import { hasExplorerParams, mergeExplorerSearchParams, parseHashParams, readLocationParam } from "./view-code";

function readArrangement(value: string): Arrangement {
  return value === "structure" ? "structure" : "flow";
}

function resolveParams(input: URLSearchParams | string, hash: string): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  const searchParams = new URLSearchParams(input);
  return hasExplorerParams(searchParams) ? searchParams : parseHashParams(hash);
}

function readPlainFolder(raw: string): string | undefined {
  if (raw === "") return ".";
  if (raw.startsWith("/")) return undefined;
  const trimmed = raw.replace(/\/+$/u, "");
  if (trimmed === "." || trimmed === "") return ".";
  const parsed = parseAddress(`${trimmed}/`);
  return parsed.ok && parsed.value.kind === "folder" ? formatAddress(parsed.value) : undefined;
}

/**
 * Reads plain Explorer address parameters (`?view=…&mode=…&layout=…&node=…&dir=…`, with passive hash fallback when
 * passed `(search, hash)`) into a canonical {@link Format4Payload}.
 *
 * Returns `null` when none of the five plain keys is present, or when a non-empty `s` parameter takes precedence.
 * `node` accepts only a file address (rows, folders, board items, and malformed paths are refused without guessing).
 */
export function readPlainAddress(input: URLSearchParams | string, hash = ""): Format4Payload | null {
  const params = resolveParams(input, hash);
  // A non-empty packed link (`s=`) always takes precedence over plain keys.
  if (params.get("s")) return null;

  const view = params.get("view");
  const node = params.get("node");
  const dir = params.get("dir");
  const mode = params.get("mode");
  const layout = params.get("layout");

  if (view === null && node === null && dir === null && mode === null && layout === null) {
    return null;
  }

  let picture: LinkStart["picture"];
  if (view === "world") picture = "world";
  else if (view === "sources") picture = "center";
  else picture = mode === "3d" ? "room" : "cards";

  const start: LinkStart = { picture };
  if (picture === "room") {
    if (layout !== null) start.arranged = readArrangement(layout);
    else if (node !== null || dir !== null) start.arranged = "flow";
  }

  const ask: LinkAsk = {};
  if (node !== null) {
    const parsed = parseAddress(node);
    if (parsed.ok && parsed.value.kind === "file") {
      ask.subject = formatAddress(parsed.value);
    }
  }
  if (dir !== null) {
    const folder = readPlainFolder(dir);
    if (folder !== undefined) {
      ask.held = [folder];
    }
  }

  const look: LinkLook = {};
  if ((picture === "world" || picture === "center") && mode !== null) {
    look.picture = mode === "3d" ? "room" : "cards";
  }
  if (picture !== "room" && layout !== null) {
    look.room = readArrangement(layout);
  }

  return {
    v: LINK_FORMAT,
    ask,
    start,
    ...(Object.keys(look).length > 0 ? { look } : {})
  };
}

/**
 * Writes the short plain query address for one file or one folder, as used by the Knowledge Center's lines
 * and the World Map's link to a file.
 */
export function writePlainAddress(visit: { file: string } | { folder: string }, picture: "cards" | "room"): string {
  const mode = picture === "room" ? "3d" : "2d";
  if ("file" in visit) {
    const encoded = encodeURIComponent(formatAddress({ kind: "file", path: visit.file }));
    return `?view=local&mode=${mode}&node=${encoded}`;
  }
  const trimmed = visit.folder.replace(/\/+$/u, "");
  if (trimmed === "" || trimmed === ".") {
    return `?view=local&mode=${mode}&dir=`;
  }
  const formatted = formatAddress({ kind: "folder", path: trimmed });
  const bare = formatted.endsWith("/") ? formatted.slice(0, -1) : formatted;
  return `?view=local&mode=${mode}&dir=${encodeURIComponent(bare)}`;
}

/**
 * Builds a Local Map file link preserving foreign host parameters and the active 2D/3D picture.
 * Returns `undefined` while in-page local navigation is active (opening another tab would leave the scan behind).
 */
export function localMapHref(file: string): string | undefined {
  if (usesLocalNavigation()) return undefined;
  const address = historyAddress();
  const packed = readLocationParam(address, "s");
  let current: Format4Payload | null = null;
  if (packed) {
    const reading = readLinkText(packed);
    if (reading.ok) current = reading.payload;
  } else {
    current = readPlainAddress(address.search, address.hash);
  }
  const picture: "cards" | "room" = current?.start.picture === "room" || current?.look?.picture === "room" ? "room" : "cards";
  const plain = new URLSearchParams(writePlainAddress({ file }, picture));
  const href = mergeExplorerSearchParams(window.location.href, {
    s: null,
    dir: null,
    layout: null,
    view: plain.get("view"),
    node: plain.get("node"),
    mode: plain.get("mode")
  });
  const url = new URL(href);
  return `${url.pathname}${url.search}`;
}
