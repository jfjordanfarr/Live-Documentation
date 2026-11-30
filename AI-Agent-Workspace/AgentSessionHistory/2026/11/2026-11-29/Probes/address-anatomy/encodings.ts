/**
 * The three encodings of the Explorer's address measured by this probe (2026-11-30), each with a reader that turns its
 * text back into the page's payload, so that the probe can show that nothing is lost. The payload is the page's own
 * (`snapshotToPayload` in `packages/explorer/src/client/persistence/compressed-url-state.ts`); "today" is the page's own
 * writer. The readable and hybrid forms are this probe's, written for measurement only: they are not product code.
 */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

import { LAYOUT_RANGES, readLayoutSettings } from "../../../../../../../packages/explorer/src/client/layout-presets";
import type { CompressedPayload } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";

/** A payload as a loose record, since the probe walks its fields by name. */
export type Payload = CompressedPayload & Record<string, unknown>;

/** What each payload field is, in the owner's words for it where the brief gives them. */
export const FIELD_NAMES: Readonly<Record<string, string>> = {
  v: "version",
  w: "view",
  q: "perspective (2D/3D)",
  y: "3D layout",
  n: "subject",
  i: "reader target",
  g: "discovery",
  p: "pins",
  o: "retention order",
  d: "opened directories",
  f: "Display: tests, assets",
  r: "Display: related docs",
  j: "Display: citing docs",
  l: "layout block (Tuning)",
  x: "path end",
  a: "Knowledge Sources' walk",
  h: "history commit",
  b: "authors",
  u: "reading choices"
};

/** The fields that are lists and so grow without bound with what a person keeps. */
export const LIST_FIELDS = ["p", "o", "d", "u"] as const;

/**
 * Characters a query value may carry as they are (RFC 3986's unreserved characters, the sub-delimiters other than `&`,
 * `=` and `+`, and `/ : @`); every other character is percent-encoded. `+` is encoded because a query reads it as a
 * space.
 */
const KEPT = /[A-Za-z0-9\-._~/:@!$'()*,;]/u;

/** A value percent-encoded only where a URL requires it. */
export function queryValue(value: string): string {
  let out = "";
  for (const character of value) {
    out += KEPT.test(character) ? character : encodeURIComponent(character);
  }
  return out;
}

/**
 * Parameters in order; a null value is a bare key (`3d`). A compressed value is marked raw and written as lz-string
 * writes it, as today's `?s=` is: its alphabet is URL-safe, and its reader turns a query's spaces back into `+`.
 */
type Params = Array<[string, string | null] | [string, string, "raw"]>;

function serialize(params: Params): string {
  return `?${params.map(([key, value, raw]) => value === null ? key : `${key}=${raw ? value : queryValue(value)}`).join("&")}`;
}

/** A file, perhaps with one symbol, as the link command types it, with `:` (which it also takes) in place of `#`. */
function fileRef(n: string, s?: string): string {
  return s === undefined || s === "*" ? n : `${n}:${s}`;
}

function splitRef(value: string): { n: string; s?: string } {
  const colon = value.indexOf(":");
  return colon === -1 ? { n: value } : { n: value.slice(0, colon), s: value.slice(colon + 1) };
}

const shown = (value: boolean): string => value ? "shown" : "hidden";

/** Which group of the layout block a setting's name belongs to, by the page's own reader of the block. */
function layoutGroupOf(name: string, value: unknown): "localMap" | "forceGraph" {
  const asForce = readLayoutSettings({ forceGraph: { [name]: value } })?.forceGraph as Record<string, unknown> | undefined;
  return asForce && name in asForce ? "forceGraph" : "localMap";
}

/** Every number setting's name in both groups, checked once so that a bare name is never ambiguous. */
const SHARED_NAMES = Object.keys(LAYOUT_RANGES.localMap).filter(name => name in LAYOUT_RANGES.forceGraph);
if (SHARED_NAMES.length) throw new Error(`Layout settings named alike in both groups: ${SHARED_NAMES.join(", ")}`);

/** The scalar fields, readable, in a fixed order; the list fields and the layout block are left to the caller. */
function scalarParams(payload: Payload): Params {
  const params: Params = [["v", String(payload.v)]];
  if (payload.w !== undefined) params.push(["view", payload.w]);
  if (payload.q !== undefined) params.push(payload.q === "3d" ? ["3d", null] : ["perspective", payload.q]);
  if (payload.y !== undefined) params.push(["layout", payload.y]);
  if (payload.n !== undefined) params.push(["subject", payload.n]);
  if (payload.i !== undefined) {
    const target = payload.i as Record<string, unknown>;
    if (typeof target.n === "string") params.push(["read", fileRef(target.n, target.s as string | undefined)]);
    else if (typeof target.m === "string") {
      params.push(["read-doc", target.m]);
      if (typeof target.a === "string") params.push(["section", target.a]);
    } else params.push(["read-dir", target.d as string]);
    if (target.r === true) params.push(["read-as", "reading"]);
  }
  if (payload.g !== undefined) params.push("n" in payload.g ? ["found", payload.g.n] : ["found-dir", payload.g.d]);
  if (payload.f !== undefined) params.push(["tests", shown(payload.f[0] === 1)], ["assets", shown(payload.f[1] === 1)]);
  if (payload.r !== undefined) params.push(["related-docs", shown(payload.r)]);
  if (payload.j !== undefined) params.push(["citing-docs", shown(payload.j)]);
  if (payload.x !== undefined) params.push("d" in payload.x ? ["to-dir", payload.x.d] : ["to", fileRef(payload.x.n, payload.x.s)]);
  if (payload.a !== undefined) params.push("d" in payload.a ? ["reach-from-dir", payload.a.d] : ["reach-from", fileRef(payload.a.n, payload.a.s)]);
  if (payload.h !== undefined) params.push(["commit", payload.h]);
  if (payload.b !== undefined) params.push(["authors", shown(payload.b)]);
  const known = new Set(Object.keys(FIELD_NAMES));
  for (const key of Object.keys(payload)) if (!known.has(key)) throw new Error(`The probe has no encoding for payload field ${key}.`);
  return params;
}

/** Today's address: one compressed token, as the page writes it. */
export function today(payload: Payload): string {
  return `?s=${compressToEncodedURIComponent(JSON.stringify(payload))}`;
}

/** Every field as a plain parameter; pins and opened directories in their retention order, which the order carries. */
export function readable(payload: Payload): string {
  const params = scalarParams(payload);
  const pins = payload.p ?? [];
  for (const pin of pins) if (pin.h !== undefined) throw new Error("A pin carries a hop index, which this probe's readable form does not encode.");
  const order: Array<["pin", string, string] | ["directory", string]> = payload.o
    ? payload.o.map(key => JSON.parse(key) as ["pin", string, string] | ["directory", string])
    : [...pins.map(pin => ["pin", pin.n, pin.s] as ["pin", string, string]), ...(payload.d ?? []).map(d => ["directory", d] as ["directory", string])];
  for (const item of order) params.push(item[0] === "pin" ? ["pin", fileRef(item[1], item[2])] : ["open", item[1]]);
  for (const choice of payload.u ?? []) params.push([choice.open ? "reading" : "folded", fileRef(choice.nodeId, choice.symbol)]);
  if (payload.l) {
    for (const group of ["localMap", "forceGraph"] as const) {
      for (const [name, value] of Object.entries((payload.l[group] ?? {}) as Record<string, unknown>)) {
        if (layoutGroupOf(name, value) !== group) throw new Error(`Layout setting ${group}.${name} would be read back into the other group.`);
        params.push([name, String(value)]);
      }
    }
  }
  return serialize(params);
}

/**
 * The owner's sketch: the scalar fields readable; each list, and the layout block when carried, compressed in a
 * parameter of its own (`each`), or the lists together in one (`one`), the layout block still its own.
 */
export function hybrid(payload: Payload, lists: "each" | "one"): string {
  const params = scalarParams(payload);
  const names: Record<(typeof LIST_FIELDS)[number], string> = { p: "pins", o: "order", d: "opened", u: "choices" };
  if (lists === "each") {
    for (const key of LIST_FIELDS) if (payload[key] !== undefined) params.push([names[key], compressToEncodedURIComponent(JSON.stringify(payload[key])), "raw"]);
  } else {
    const carried = Object.fromEntries(LIST_FIELDS.filter(key => payload[key] !== undefined).map(key => [key, payload[key]]));
    if (Object.keys(carried).length) params.push(["lists", compressToEncodedURIComponent(JSON.stringify(carried)), "raw"]);
  }
  if (payload.l) params.push(["tuning", compressToEncodedURIComponent(JSON.stringify(payload.l)), "raw"]);
  return serialize(params);
}

/** Reads any of the three forms back into a payload. */
export function readBack(query: string): Payload {
  const params = new URLSearchParams(query);
  const s = params.get("s");
  if (s !== null) return JSON.parse(decompressFromEncodedURIComponent(s)) as Payload;
  const payload: Payload = { v: Number(params.get("v")) };
  const pins: Array<{ n: string; s: string }> = [];
  const directories: string[] = [];
  const order: string[] = [];
  const choices: Array<{ nodeId: string; symbol?: string; open: boolean }> = [];
  const layout: Record<string, Record<string, unknown>> = {};
  let read: Record<string, unknown> | undefined;
  for (const [key, value] of params) {
    switch (key) {
      case "v": break;
      case "view": payload.w = value; break;
      case "3d": payload.q = "3d"; break;
      case "perspective": payload.q = value as Payload["q"]; break;
      case "layout": payload.y = value as Payload["y"]; break;
      case "subject": payload.n = value; break;
      case "read": { const ref = splitRef(value); read = { n: ref.n, ...(ref.s !== undefined ? { s: ref.s } : {}) }; break; }
      case "read-doc": read = { m: value }; break;
      case "section": read = { ...read, a: value }; break;
      case "read-dir": read = { d: value }; break;
      case "read-as": read = { ...read, r: true }; break;
      case "found": payload.g = { n: value }; break;
      case "found-dir": payload.g = { d: value }; break;
      case "tests": payload.f = [value === "shown" ? 1 : 0, payload.f?.[1] ?? 0]; break;
      case "assets": payload.f = [payload.f?.[0] ?? 0, value === "shown" ? 1 : 0]; break;
      case "related-docs": payload.r = value === "shown"; break;
      case "citing-docs": payload.j = value === "shown"; break;
      case "to": { const ref = splitRef(value); payload.x = ref.s !== undefined ? { n: ref.n, s: ref.s } : { n: ref.n }; break; }
      case "to-dir": payload.x = { d: value }; break;
      case "reach-from": { const ref = splitRef(value); payload.a = ref.s !== undefined ? { n: ref.n, s: ref.s } : { n: ref.n }; break; }
      case "reach-from-dir": payload.a = { d: value }; break;
      case "commit": payload.h = value; break;
      case "authors": payload.b = value === "shown"; break;
      case "pin": { const ref = splitRef(value); pins.push({ n: ref.n, s: ref.s ?? "*" }); order.push(JSON.stringify(["pin", ref.n, ref.s ?? "*"])); break; }
      case "open": directories.push(value); order.push(JSON.stringify(["directory", value])); break;
      case "reading":
      case "folded": { const ref = splitRef(value); choices.push({ nodeId: ref.n, ...(ref.s !== undefined ? { symbol: ref.s } : {}), open: key === "reading" }); break; }
      case "pins": payload.p = JSON.parse(decompressFromEncodedURIComponent(value)) as Payload["p"]; break;
      case "order": payload.o = JSON.parse(decompressFromEncodedURIComponent(value)) as Payload["o"]; break;
      case "opened": payload.d = JSON.parse(decompressFromEncodedURIComponent(value)) as Payload["d"]; break;
      case "choices": payload.u = JSON.parse(decompressFromEncodedURIComponent(value)) as Payload["u"]; break;
      case "lists": Object.assign(payload, JSON.parse(decompressFromEncodedURIComponent(value))); break;
      case "tuning": payload.l = JSON.parse(decompressFromEncodedURIComponent(value)) as Payload["l"]; break;
      default: {
        const number = Number(value);
        const parsed: unknown = value !== "" && Number.isFinite(number) ? number : value;
        const group = layoutGroupOf(key, parsed);
        (layout[group] ??= {})[key] = parsed;
      }
    }
  }
  if (read) payload.i = read as Payload["i"];
  if (pins.length) payload.p = pins;
  if (directories.length) payload.d = [...directories].sort();
  if (order.length) payload.o = order;
  if (choices.length) payload.u = choices;
  if (Object.keys(layout).length) payload.l = layout;
  return payload;
}

/** A payload in a canonical text, for comparing what two forms carry: keys sorted, pins sorted, directories sorted. */
export function canonical(payload: Payload, dropOrder: boolean): string {
  const copy: Record<string, unknown> = { ...payload };
  if (dropOrder) delete copy.o;
  if (Array.isArray(copy.p)) copy.p = [...(copy.p as Array<{ n: string; s: string }>)].sort((a, b) => `${a.n}\0${a.s}`.localeCompare(`${b.n}\0${b.s}`));
  if (Array.isArray(copy.d)) copy.d = [...(copy.d as string[])].sort();
  const sortKeys = (value: unknown): unknown => Array.isArray(value) ? value.map(sortKeys)
    : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys((value as Record<string, unknown>)[key])])) : value;
  return JSON.stringify(sortKeys(copy));
}
