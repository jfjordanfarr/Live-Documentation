/**
 * Portable view-code codec (`ld:<compressed>`), passive hash fallback, foreign
 * query-parameter preservation, and honest share-surface detection.
 *
 * Reuses the exact compressed snapshot payload carried by `?s=` so there is one
 * canonical serialization across hosted links, standalone read-only HTML exports,
 * `file://` opens, SharePoint viewers, and in-page scans.
 *
 * A code or link is a stranger's text. Before it is unpacked, the length it
 * would unpack to is worked out without unpacking it, and one that would pass
 * {@link MAX_VIEW_STATE_CHARACTERS} is refused (since 2026-12-16): the packing
 * lets about 16,500 characters name 34 million, and a few times that name more
 * than a page can hold.
 */

import { decompressFromEncodedURIComponent } from "lz-string";

import type { CompressedPayload } from "./compressed-url-state";

/** One format for pasted codes, links and navigation history. */
export const SNAPSHOT_VERSION = 3;

/** Canonical prefix distinguishing a copyable Live Docs view code from ordinary text. */
export const VIEW_CODE_PREFIX = "ld:";

/** Query parameter keys owned by the Explorer; every other query parameter is treated as foreign and preserved. */
export const EXPLORER_QUERY_KEYS = ["s", "view", "mode", "layout", "node", "dir"] as const;

const EXPLORER_QUERY_KEY_SET: ReadonlySet<string> = new Set(EXPLORER_QUERY_KEYS);
const VIEW_CODE_PREFIX_PATTERN = /^ld:/iu;
const URI_SAFE_LZ_PATTERN = /^[A-Za-z0-9+$-]+$/u;
const URL_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/u;
const SHAREPOINT_LAYOUTS_PATTERN = /(?:^|\/)_layouts(?:\/|$)/iu;
const RELATIVE_URL_BASE = "https://live-docs.invalid/";

/**
 * The longest a view may unpack to, in characters. A view of 500 pinned files and their opened folders unpacks to a few
 * tens of thousands; this leaves room for views twenty times that and refuses what only a crafted code reaches.
 */
export const MAX_VIEW_STATE_CHARACTERS = 1 << 20;

/** The packing's own alphabet for links (`lz-string`'s `keyStrUriSafe`), a character's place in it being its six bits. */
const PACKED_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
const PACKED_VALUE: ReadonlyMap<string, number> = new Map([...PACKED_ALPHABET].map((character, value) => [character, value]));

/**
 * Whether a packed view unpacks to `limit` characters or fewer, found without unpacking it: the walk `lz-string`'s
 * `_decompress` makes over the same bits, keeping each dictionary entry's length where the library keeps its text, and
 * stopping the moment the total passes the limit. Text the library itself would refuse or cut short counts as within:
 * unpacking it costs nothing. Its work is bounded by the limit, however long the packed text is.
 *
 * Held to the library by a test that compares the two on every length it can (`view-code.test.ts`).
 */
export function unpacksWithin(compressed: string, limit: number): boolean {
  if (compressed.length === 0) return true;
  // The library reads a space as the `+` a query string turned it from.
  const valueAt = (at: number): number => PACKED_VALUE.get(compressed[at] === " " ? "+" : compressed[at]) ?? 0;
  let value = valueAt(0);
  let position = 32;
  let index = 1;
  const read = (bitCount: number): number => {
    let bits = 0;
    for (let power = 0; power < bitCount; power += 1) {
      const set = (value & position) > 0;
      position >>= 1;
      if (position === 0) {
        position = 32;
        value = index < compressed.length ? valueAt(index) : 0;
        index += 1;
      }
      if (set) bits += 2 ** power;
    }
    return bits;
  };

  // The first entry: a character of 8 bits, one of 16, or the end. No packer writes the fourth value, and the library
  // goes on from it with an entry it never made, so it is refused here.
  const first = read(2);
  if (first === 2) return true;
  if (first === 3) return false;
  read(first === 0 ? 8 : 16);
  // Entries 0 to 2 are the three marks; an entry's length stands where the library holds its text.
  const lengths: number[] = [0, 0, 0, 1];
  let previous = 1;
  let total = 1;
  let enlargeIn = 4;
  let bitCount = 3;
  for (;;) {
    if (index > compressed.length) return true;
    let code = read(bitCount);
    if (code === 2) return total <= limit;
    if (code === 0 || code === 1) {
      read(code === 0 ? 8 : 16);
      lengths.push(1);
      code = lengths.length - 1;
      enlargeIn -= 1;
    }
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
    let entry: number;
    if (code < lengths.length && lengths[code] > 0) entry = lengths[code];
    else if (code === lengths.length) entry = previous + 1;
    else return true;
    total += entry;
    if (total > limit) return false;
    lengths.push(previous + 1);
    enlargeIn -= 1;
    previous = entry;
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
  }
}

/** Minimal location shape needed to read query and hash parameters. */
export interface LocationQueryLike {
  search: string;
  hash: string;
}

/** Minimal location shape needed to decide whether the current page has a shareable web URL. */
export interface WebSurfaceLocationLike {
  protocol: string;
  hostname: string;
  pathname: string;
}

/** Context flags describing whether the loaded Explorer bundle cannot be reached via a link. */
export interface WebSurfaceOptions {
  /** True for standalone read-only HTML exports that carry an embedded scan with no canonical web address. */
  readOnlyShare?: boolean;
  /** True when the map came from an in-page local folder scan that exists only in the viewer's browser. */
  scannedInPage?: boolean;
}

/**
 * Wrap a compressed snapshot string in the `ld:` view-code prefix.
 * Accepts either a raw compressed string or an already-prefixed `ld:` code without double-prefixing.
 */
export function encodeViewCode(compressed: string): string {
  const trimmed = compressed.trim();
  if (VIEW_CODE_PREFIX_PATTERN.test(trimmed)) {
    return `${VIEW_CODE_PREFIX}${trimmed.slice(VIEW_CODE_PREFIX.length).trim()}`;
  }
  return `${VIEW_CODE_PREFIX}${trimmed}`;
}

/**
 * Reject unreadable or unsupported data before a pasted code can move the reader to another view, and data that would
 * unpack past {@link MAX_VIEW_STATE_CHARACTERS} before it is unpacked at all.
 */
export function readCompressedPayload(compressed: string): CompressedPayload | null {
  try {
    if (!unpacksWithin(compressed, MAX_VIEW_STATE_CHARACTERS)) return null;
    const json = decompressFromEncodedURIComponent(compressed);
    if (!json) return null;
    const payload = JSON.parse(json) as CompressedPayload | null;
    return payload?.v === SNAPSHOT_VERSION ? payload : null;
  } catch {
    return null;
  }
}

/** Check the URI-safe alphabet and the same payload version used to open a link. */
export function isValidCompressedSnapshot(compressed: string): boolean {
  return URI_SAFE_LZ_PATTERN.test(compressed) && readCompressedPayload(compressed) !== null;
}

/**
 * Parse key-value parameters from a URL hash fragment (`#s=...`, `#?s=...`, `#view=local&node=...`).
 * Plain section anchors without `=` (such as `#overview`) yield empty parameters so they are never mistaken for state.
 */
export function parseHashParams(hash: string): URLSearchParams {
  const withoutHash = hash.startsWith("#") ? hash.slice(1) : hash;
  const raw = withoutHash.startsWith("?") ? withoutHash.slice(1) : withoutHash;
  if (!raw || !raw.includes("=")) return new URLSearchParams();
  const keyValuePairs = raw.split("&").filter(segment => segment.includes("="));
  return keyValuePairs.length > 0 ? new URLSearchParams(keyValuePairs.join("&")) : new URLSearchParams();
}

/**
 * Whether `params` carries at least one Explorer navigation or snapshot parameter.
 * An empty `s=` parameter does not count, while an empty `dir=` does (it names the scan root).
 */
export function hasExplorerParams(params: URLSearchParams): boolean {
  return EXPLORER_QUERY_KEYS.some(key => (key === "s" ? Boolean(params.get("s")) : params.has(key)));
}

/**
 * Read parameter `name` from `location.search` first, falling back passively to `location.hash`
 * (`#s=...`, `#?s=...`, `#view=local&node=...`) when absent from the query string.
 */
export function readLocationParam(location: LocationQueryLike, name: string): string | null {
  const searchParams = new URLSearchParams(location.search);
  const fromSearch = searchParams.get(name);
  if (fromSearch !== null && (name !== "s" || fromSearch.length > 0)) {
    return fromSearch;
  }
  const hashParams = parseHashParams(location.hash);
  const fromHash = hashParams.get(name);
  if (fromHash !== null && (name !== "s" || fromHash.length > 0)) {
    return fromHash;
  }
  return fromSearch;
}

/**
 * Extract a validated compressed snapshot string from user input, accepting:
 * - a view code (`ld:<compressed>`, case-insensitive prefix),
 * - a full or relative URL carrying `?s=<compressed>` or `#s=<compressed>` (or `#?s=<compressed>`), or
 * - a bare compressed snapshot string.
 *
 * Returns `null` when the input does not carry a valid snapshot according to `validate`
 * (which defaults to {@link isValidCompressedSnapshot}).
 */
export function extractCompressedFromInput(
  raw: string,
  validate: (compressed: string) => boolean = isValidCompressedSnapshot
): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;

  // Unwrap angle brackets commonly added by email clients or Markdown autolinks.
  if (candidate.startsWith("<") && candidate.endsWith(">") && candidate.length > 2) {
    candidate = candidate.slice(1, -1).trim();
    if (!candidate) return null;
  }

  // 1. Explicit `ld:<compressed>` view code (case-insensitive prefix).
  if (VIEW_CODE_PREFIX_PATTERN.test(candidate)) {
    const payload = candidate.slice(VIEW_CODE_PREFIX.length).trim();
    if (!payload || /\s/u.test(payload)) return null;
    return validate(payload) ? payload : null;
  }

  // 2. Full or relative URL, query string, or hash fragment containing `?s=` or `#s=`.
  if ((candidate.includes("?") || candidate.includes("#")) && !/[\r\n]/u.test(candidate)) {
    try {
      const parsed = new URL(candidate, RELATIVE_URL_BASE);
      const extracted = readLocationParam(parsed, "s");
      if (extracted) {
        // URLSearchParams decodes unescaped `+` into space; lz-string's URI-safe alphabet uses `+` and never spaces.
        const normalized = extracted.replace(/ /gu, "+");
        if (normalized && !/\s/u.test(normalized) && validate(normalized)) {
          return normalized;
        }
      }
    } catch {
      // Malformed URL falls through to return null below.
    }
    return null;
  }

  // 3. Bare compressed snapshot string (URI-safe lz-string alphabet only, verified by `validate`).
  if (URI_SAFE_LZ_PATTERN.test(candidate) && validate(candidate)) {
    return candidate;
  }

  return null;
}

/**
 * Merge Explorer-owned query parameters onto `currentHref` while preserving every foreign query parameter
 * (such as SharePoint's `csf`, `web`, `e`, `d`, custom `data`, or campaign parameters).
 *
 * Only keys in {@link EXPLORER_QUERY_KEYS} are updated (`string`) or removed (`null`); foreign keys passed in
 * `explorerParams` are ignored so unknown parameters are never wiped. Any stale Explorer-owned `#s=`/`#view=`
 * fragment is cleared once state is written into the query string.
 */
export function mergeExplorerSearchParams(
  currentHref: string,
  explorerParams: Record<string, string | null>
): string {
  const isAbsolute = URL_SCHEME_PATTERN.test(currentHref);
  const queryOnly = !isAbsolute && currentHref.startsWith("?");
  const url = isAbsolute ? new URL(currentHref) : new URL(currentHref, RELATIVE_URL_BASE);

  for (const [key, value] of Object.entries(explorerParams)) {
    if (!EXPLORER_QUERY_KEY_SET.has(key)) continue;
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }

  if (url.hash && hasExplorerParams(parseHashParams(url.hash))) {
    url.hash = "";
  }

  if (isAbsolute) return url.toString();
  if (queryOnly) return `${url.search}${url.hash}`;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Whether the current page lives on a real hosted web origin where copying a link produces a URL
 * another person can open.
 *
 * Returns `false` for standalone read-only HTML exports, in-page local folder scans, non-HTTP(S) schemes
 * (`file:`, `blob:`, `data:`, `about:`), and SharePoint transient viewer/download routes (`/_layouts/`).
 */
export function isShareableWebSurface(
  location: WebSurfaceLocationLike,
  options?: WebSurfaceOptions
): boolean {
  if (options?.readOnlyShare || options?.scannedInPage) return false;
  const protocol = location.protocol.toLowerCase();
  if (protocol !== "http:" && protocol !== "https:") return false;
  if (!location.hostname.trim()) return false;
  if (SHAREPOINT_LAYOUTS_PATTERN.test(location.pathname)) return false;
  return true;
}
