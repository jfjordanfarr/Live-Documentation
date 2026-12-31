/**
 * Portable view-code codec (`ld:<compressed>`), passive hash fallback, foreign
 * query-parameter preservation, and honest share-surface detection.
 *
 * Reuses the exact format-4 packed payload carried by `?s=` so there is one
 * canonical serialization across hosted links, standalone read-only HTML exports,
 * `file://` opens, SharePoint viewers, and in-page scans.
 *
 * @module view-code
 */

import { LINK_FORMAT, readLinkText, type Format4Payload } from "./link-format";
import { MAX_VIEW_STATE_CHARACTERS, unpacksWithin } from "./lz-bound";

export { MAX_VIEW_STATE_CHARACTERS, unpacksWithin };

/** One format for pasted codes, links and navigation history. */
export const SNAPSHOT_VERSION = LINK_FORMAT;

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
 * Wrap a packed link string in the `ld:` view-code prefix.
 * Accepts either a raw packed string or an already-prefixed `ld:` code without double-prefixing.
 */
export function encodeViewCode(compressed: string): string {
  const trimmed = compressed.trim();
  if (VIEW_CODE_PREFIX_PATTERN.test(trimmed)) {
    return `${VIEW_CODE_PREFIX}${trimmed.slice(VIEW_CODE_PREFIX.length).trim()}`;
  }
  return `${VIEW_CODE_PREFIX}${trimmed}`;
}

/**
 * Reject unreadable, unsupported-version, or oversized data before a pasted code can move the reader to another view.
 * Returns the validated format-4 payload, or `null` on any refusal.
 */
export function readCompressedPayload(compressed: string): Format4Payload | null {
  const reading = readLinkText(compressed);
  return reading.ok ? reading.payload : null;
}

/** Check the URI-safe alphabet and strict format-4 validity used to open a link. */
export function isValidCompressedSnapshot(compressed: string): boolean {
  return URI_SAFE_LZ_PATTERN.test(compressed) && readLinkText(compressed).ok;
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
 * What a view code or an address says beside the packed text, as a query: where one stands in the one scene, which a code
 * carries after itself as an address does, `ld:…&scene=packages/engine&day=2026-11-20`. Empty where it says nothing more.
 */
export function beyondCode(raw: string): string {
  const text = raw.trim().replace(/^<|>$/gu, "");
  if (VIEW_CODE_PREFIX_PATTERN.test(text)) return text.slice(VIEW_CODE_PREFIX.length).split("&").slice(1).join("&");
  try { return new URL(text, RELATIVE_URL_BASE).search.slice(1); } catch { return ""; }
}

/**
 * Extract a validated packed link string from user input, accepting:
 * - a view code (`ld:<compressed>`, case-insensitive prefix), with what may follow it after an `&` (see {@link beyondCode}),
 * - a full or relative URL carrying `?s=<compressed>` or `#s=<compressed>` (or `#?s=<compressed>`), or
 * - a bare packed link string.
 *
 * Returns `null` when the input does not carry a valid link according to `validate`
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
    const payload = candidate.slice(VIEW_CODE_PREFIX.length).split("&")[0].trim();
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

  // 3. Bare packed link string (URI-safe lz-string alphabet only, verified by `validate`).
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
