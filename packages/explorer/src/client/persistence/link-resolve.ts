/**
 * The single resolution gate for link format 4 payloads and plain addresses.
 *
 * Every name a link carries is resolved here with exact, case-sensitive `"link"` addressing (never headings or
 * positional anchors). What resolves uniquely enters `state` in the recipient scan's own spelling; what is absent,
 * ambiguous, or unavailable at this scan's precision stays strictly outside `state` in `notFound` and `ambiguous`.
 *
 * @module link-resolve
 */

import {
  formatAddress,
  formatHeld,
  formatReference,
  parseAddress,
  parseReference,
  referenceOf,
  resolveAddress,
  resolveReference,
  type Address,
  type AddressFile,
  type AddressGround,
  type AddressedThing,
  type Held,
  type Reference,
  type ReferenceEdge,
  type ReferenceGround
} from "@live-documentation/engine/live-docs/address";

import type { LinkAmbiguous, LinkField, LinkIssue, LinkIssueReason, ScanMismatch } from "../types";
import type { FileKind, Format4Payload, LinkLook, LinkReading, LinkStart, SliceShow } from "./link-format";

export type { Held, LinkAmbiguous, LinkField, LinkIssue, LinkIssueReason, ScanMismatch };

// ─── Types ─────────────────────────────────────────────────────────

/** Outcome of resolving one reference (a file/row reference or a board road) against the recipient scan. */
export type ReferenceLookup =
  | { outcome: "one"; reference: Reference }
  | { outcome: "several"; candidates: Reference[] }
  | { outcome: "not in this scan" };

/** What a link is resolved against: the recipient scan, optional scan tag, history, references, and document anchors. */
export interface LinkGround {
  /** Today's files, board names, and carried documents. Resolved strictly with `"link"` asking. */
  scan: AddressGround;
  /** 8 lower-case hexadecimal tag of this scan or estate, when known. Informs `scanMismatch` only; decides nothing. */
  scanHash?: string;
  /** Optional historical lookup for files, folders, and commits that existed at an earlier moment. */
  past?: {
    hasFile(path: string): boolean;
    hasFolder(path: string): boolean;
    commit?(text: string): string | undefined;
  };
  /**
   * Known commit identifiers used to verify `ask.when` when `past.commit` is absent.
   * Pass an empty set when the scan has no history so any asked commit is reported as not in this scan;
   * omit only when commit checking is deferred.
   */
  commits?: ReadonlySet<string> | readonly string[];
  /** Resolves a reference (`ask.via` or a held board road) to this scan's spelling, several candidates, or none. */
  reference?(ref: Reference): ReferenceLookup;
  /** Known section anchors for a carried document path, or undefined when anchors are not indexed for that document. */
  sections?(document: string): ReadonlySet<string> | undefined;
}

/** Resolved arrangement state in the recipient scan's own spelling. */
export type ResolvedLook = Omit<LinkLook, "rows" | "unfolded" | "popped" | "described"> & {
  rows: Array<{ of: Address & { kind: "file" }; show: "connected" | "all" }>;
  unfolded: Array<Address & { kind: "folder" }>;
  popped: Array<Address & { kind: "folder" }>;
  described: Array<{ of: Address & { kind: "file" | "row" | "internals" }; open: boolean }>;
};

/** Resolved World Map subset in recipient scan spellings, strictly containing uniquely resolved systems and regions. */
export interface ResolvedSlice {
  of: Array<Address & { kind: "system" | "region" }>;
  show: SliceShow;
}

/** What resolved uniquely in this scan's own spelling. Pictures read only this, never raw link text. */
export interface ResolvedLink {
  subject: (Address & { kind: "file" }) | null;
  held: Held[];
  to: (Address & { kind: "file" | "row" | "folder" }) | null;
  via: Reference | null;
  at: { step: number; of: Address & { kind: "file" | "row" } } | null;
  compare: {
    rows: [Address & { kind: "row" }, Address & { kind: "row" }];
    with: Address & { kind: "file" | "row" | "folder" };
    front: 0 | 1;
  } | null;
  read: { of: Address & { kind: "file" | "row" | "internals" | "folder" }; as?: "document"; section?: string } | null;
  found: (Address & { kind: "file" | "folder" }) | null;
  reachFrom: (Address & { kind: "file" | "row" | "folder" }) | null;
  group: boolean;
  when: string | null;
  hidden: ReadonlySet<FileKind>;
  builtOn: boolean;
  /** Resolved derived World Map subset (`null` when unsliced or when zero seeds resolved). */
  slice: ResolvedSlice | null;
  start: LinkStart;
  /** Null when the link carried no arrangement state, leaving the recipient's own preferences intact. */
  look: ResolvedLook | null;
}

/** Complete output of {@link resolveLink}. */
export interface LinkResolutionResult {
  state: ResolvedLink;
  /** Non-null only when both the link and this scan carry valid 8-hex tags and they differ. */
  scanMismatch: ScanMismatch | null;
  notFound: LinkIssue[];
  ambiguous: LinkAmbiguous[];
  /** Canonical addresses in `state` that resolved only through `ground.past` (absent from today's scan). */
  fromPast: ReadonlySet<string>;
  /** Layout setting names dropped while reading the link. */
  droppedSettings: string[];
}

/** Input accepted by {@link resolveLink}: a validated format-4 payload or a successful {@link LinkReading}. */
export type ResolvableLink = Format4Payload | Extract<LinkReading, { ok: true }>;

// ─── Internals ─────────────────────────────────────────────────────

const ARROW = " -> ";
const SCAN_TAG = /^[0-9a-f]{8}$/u;
const PATH_START_KINDS: ReadonlySet<Address["kind"]> = new Set(["file", "row", "folder"]);
// Reported under `held` until `"slice"` is added to `LinkField` in `client/types.ts`.
const SLICE_ISSUE_FIELD: LinkField = "slice";

function isPathStartAddress(address: Address): address is Address & { kind: "file" | "row" | "folder" } {
  return PATH_START_KINDS.has(address.kind);
}

function isReadableAddress(address: Address): address is Address & { kind: "file" | "row" | "internals" | "folder" } {
  return address.kind === "file" || address.kind === "row" || address.kind === "internals" || address.kind === "folder";
}

function isDescribedAddress(address: Address): address is Address & { kind: "file" | "row" | "internals" } {
  return address.kind === "file" || address.kind === "row" || address.kind === "internals";
}

function thingToAddress(thing: AddressedThing, allowDocument: boolean): Address | null {
  switch (thing.kind) {
    case "file": return { kind: "file", path: thing.path };
    case "document": return allowDocument ? { kind: "file", path: thing.path } : null;
    case "folder": return { kind: "folder", path: thing.path };
    case "row": return thing.address?.kind === "row" ? thing.address : null;
    case "internals": return { kind: "internals", path: thing.path };
    default: return { kind: thing.kind, name: thing.name };
  }
}

function candidateSpelling(thing: AddressedThing): string {
  switch (thing.kind) {
    case "file":
    case "document":
      return formatAddress({ kind: "file", path: thing.path });
    case "folder":
      return formatAddress({ kind: "folder", path: thing.path });
    case "internals":
      return formatAddress({ kind: "internals", path: thing.path });
    case "row":
      return thing.address
        ? formatAddress(thing.address)
        : `${formatAddress({ kind: "file", path: thing.path })}#${thing.row.name}`;
    default:
      return formatAddress({ kind: thing.kind, name: thing.name });
  }
}

function asReferenceGround(scan: AddressGround): ReferenceGround | null {
  if (!scan.files) return null;
  const entries = Object.values(scan.files);
  if (entries.length === 0) return null;
  if (!entries.every((file) => Array.isArray((file as { edges?: unknown }).edges))) return null;
  return { files: scan.files as Readonly<Record<string, AddressFile & { edges: readonly ReferenceEdge[] }>> };
}

function lookupReference(ref: Reference, ground: LinkGround, defaultRefGround: ReferenceGround | null): ReferenceLookup {
  if (ground.reference) return ground.reference(ref);
  if (!defaultRefGround) return { outcome: "not in this scan" };
  const resolved = resolveReference(defaultRefGround, ref, "link");
  if (resolved.outcome === "not in this scan") return resolved;
  if (resolved.outcome === "one") {
    const spelled = referenceOf(defaultRefGround, resolved.from, resolved.edge);
    return spelled ? { outcome: "one", reference: spelled } : { outcome: "not in this scan" };
  }
  const candidates = resolved.candidates
    .map((candidate) => referenceOf(defaultRefGround, candidate.from, candidate.edge))
    .filter((candidate): candidate is Reference => candidate !== undefined);
  if (candidates.length === 0) return { outcome: "not in this scan" };
  return { outcome: "several", candidates };
}

interface AddressResolveOptions {
  allowPast: boolean;
  allowDocument: boolean;
}

// ─── Resolution Gate ───────────────────────────────────────────────

/**
 * Resolves a format-4 link (or successful {@link LinkReading}) against `ground`.
 *
 * Guarantees:
 * - `state.held` holds only uniquely resolved entries; absent and ambiguous entries live strictly in `notFound` / `ambiguous`.
 * - If the newest held file, row, or folder in `ask.held` did not resolve, `state.to` is never silently re-originated.
 * - `ask.compare` resolves only when both rows and the target resolve uniquely, belong to `state.held`, and stay distinct.
 * - `scan` informs `scanMismatch` only and decides nothing about resolution.
 */
export function resolveLink(
  source: ResolvableLink,
  ground: LinkGround,
  droppedSettings?: readonly string[]
): LinkResolutionResult {
  const payload: Format4Payload = "ok" in source ? source.payload : source;
  const dropped = "ok" in source
    ? [...source.droppedSettings, ...(droppedSettings ?? [])]
    : [...(droppedSettings ?? [])];

  const notFound: LinkIssue[] = [];
  const ambiguous: LinkAmbiguous[] = [];
  const fromPast = new Set<string>();
  const defaultRefGround = ground.reference ? null : asReferenceGround(ground.scan);

  const linkScan = payload.scan && SCAN_TAG.test(payload.scan) ? payload.scan : undefined;
  const hereScan = ground.scanHash && SCAN_TAG.test(ground.scanHash) ? ground.scanHash : undefined;
  const scanMismatch: ScanMismatch | null = linkScan && hereScan && linkScan !== hereScan
    ? { link: linkScan, here: hereScan }
    : null;

  const resolveAddr = (
    parsed: Address,
    rawText: string,
    field: LinkField,
    options: AddressResolveOptions
  ): Address | null => {
    const resolution = resolveAddress(ground.scan, parsed, "link");
    if (resolution.outcome === "one") {
      const resolved = thingToAddress(resolution.thing, options.allowDocument);
      if (resolved) return resolved;
      notFound.push({ field, text: rawText, why: "not in this scan" });
      return null;
    }
    if (resolution.outcome === "several") {
      ambiguous.push({ field, text: rawText, candidates: resolution.candidates.map(candidateSpelling) });
      return null;
    }
    if (resolution.outcome === "not known at this precision") {
      notFound.push({ field, text: rawText, why: "not known at this precision" });
      return null;
    }
    // Outcome is "not in this scan": consult history only for files and folders when allowed.
    if (options.allowPast && ground.past) {
      if (parsed.kind === "file" && ground.past.hasFile(parsed.path)) {
        const pastAddr: Address = { kind: "file", path: parsed.path };
        fromPast.add(formatAddress(pastAddr));
        return pastAddr;
      }
      if (parsed.kind === "folder" && ground.past.hasFolder(parsed.path)) {
        const pastAddr: Address = { kind: "folder", path: parsed.path };
        fromPast.add(formatAddress(pastAddr));
        return pastAddr;
      }
      if ((parsed.kind === "row" || parsed.kind === "internals") && ground.past.hasFile(parsed.path)) {
        notFound.push({ field, text: rawText, why: "not known at this precision" });
        return null;
      }
    }
    notFound.push({ field, text: rawText, why: "not in this scan" });
    return null;
  };

  const resolveRef = (rawText: string, field: LinkField): Reference | null => {
    const parsed = parseReference(rawText);
    if (!parsed.ok) {
      notFound.push({ field, text: rawText, why: "not in this scan" });
      return null;
    }
    const looked = lookupReference(parsed.value, ground, defaultRefGround);
    if (looked.outcome === "one") return looked.reference;
    if (looked.outcome === "several") {
      ambiguous.push({ field, text: rawText, candidates: looked.candidates.map(formatReference) });
      return null;
    }
    notFound.push({ field, text: rawText, why: "not in this scan" });
    return null;
  };

  const { ask } = payload;

  // 1. Subject (file only)
  let subject: (Address & { kind: "file" }) | null = null;
  if (ask.subject !== undefined) {
    const parsed = parseAddress(ask.subject);
    if (!parsed.ok || parsed.value.kind !== "file") {
      notFound.push({ field: "subject", text: ask.subject, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.subject, "subject", { allowPast: true, allowDocument: false });
      if (resolved?.kind === "file") subject = resolved;
    }
  }

  // 2. Held (addresses + references, oldest first; deduplicated at first occurrence; strictly resolved entries only)
  const held: Held[] = [];
  const seenHeld = new Set<string>();
  const heldResolvedByText = new Map<string, Address>();
  const heldFailedTexts = new Set<string>();
  let hadPathStartInLink = false;
  let newestPathStartResolved = false;

  for (const entryText of ask.held ?? []) {
    if (entryText.includes(ARROW)) {
      const resolvedRef = resolveRef(entryText, "held");
      if (resolvedRef) {
        const key = formatHeld(resolvedRef);
        if (!seenHeld.has(key)) {
          seenHeld.add(key);
          held.push(resolvedRef);
        }
      } else {
        heldFailedTexts.add(entryText);
      }
      continue;
    }
    const parsed = parseAddress(entryText);
    if (!parsed.ok) {
      notFound.push({ field: "held", text: entryText, why: "not in this scan" });
      heldFailedTexts.add(entryText);
      continue;
    }
    const canonicalInput = formatAddress(parsed.value);
    const isPathStart = isPathStartAddress(parsed.value);
    if (isPathStart) hadPathStartInLink = true;
    const resolved = resolveAddr(parsed.value, entryText, "held", { allowPast: true, allowDocument: false });
    if (resolved) {
      if (isPathStart) newestPathStartResolved = true;
      heldResolvedByText.set(entryText, resolved);
      heldResolvedByText.set(canonicalInput, resolved);
      const key = formatHeld(resolved);
      if (!seenHeld.has(key)) {
        seenHeld.add(key);
        held.push(resolved);
      }
    } else {
      if (isPathStart) newestPathStartResolved = false;
      heldFailedTexts.add(entryText);
      heldFailedTexts.add(canonicalInput);
    }
  }

  // 3. Path destination `to` (never silently re-originated when the newest held file/row/folder did not resolve)
  let to: (Address & { kind: "file" | "row" | "folder" }) | null = null;
  if (ask.to !== undefined) {
    const parsed = parseAddress(ask.to);
    if (!parsed.ok || !isPathStartAddress(parsed.value)) {
      notFound.push({ field: "to", text: ask.to, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.to, "to", { allowPast: true, allowDocument: false });
      if (resolved && isPathStartAddress(resolved)) {
        if (hadPathStartInLink && newestPathStartResolved) {
          to = resolved;
        } else {
          notFound.push({ field: "to", text: ask.to, why: "its start is not in this scan" });
        }
      }
    }
  }

  // 4. `via` (resolved via reference lookup; kept in `state` only when `to` stands)
  let via: Reference | null = null;
  if (ask.via !== undefined) {
    const resolvedVia = resolveRef(ask.via, "via");
    if (resolvedVia && to !== null) via = resolvedVia;
  }

  // 5. `at` (step address resolved; kept in `state` only when `to` stands)
  let at: ResolvedLink["at"] = null;
  if (ask.at !== undefined) {
    const parsed = parseAddress(ask.at.address);
    if (!parsed.ok || (parsed.value.kind !== "file" && parsed.value.kind !== "row")) {
      notFound.push({ field: "at", text: ask.at.address, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.at.address, "at", { allowPast: true, allowDocument: false });
      if (resolved && (resolved.kind === "file" || resolved.kind === "row") && to !== null) {
        at = { step: ask.at.step, of: resolved };
      }
    }
  }

  // 6. `compare` (kept strictly when all three resolve uniquely, remain held, and stay distinct)
  let compare: ResolvedLink["compare"] = null;
  if (ask.compare !== undefined) {
    const resolveComparePart = (rawText: string, expected: "row" | "target"): Address | null => {
      const already = heldResolvedByText.get(rawText);
      if (already) {
        if (expected === "row" ? already.kind === "row" : isPathStartAddress(already)) return already;
        notFound.push({ field: "compare", text: rawText, why: "not in this scan" });
        return null;
      }
      if (heldFailedTexts.has(rawText)) return null;
      const parsed = parseAddress(rawText);
      if (!parsed.ok || (expected === "row" ? parsed.value.kind !== "row" : !isPathStartAddress(parsed.value))) {
        notFound.push({ field: "compare", text: rawText, why: "not in this scan" });
        return null;
      }
      const canonicalInput = formatAddress(parsed.value);
      const fromCanonical = heldResolvedByText.get(canonicalInput);
      if (fromCanonical) return fromCanonical;
      if (heldFailedTexts.has(canonicalInput)) return null;
      return resolveAddr(parsed.value, rawText, "compare", { allowPast: expected === "target", allowDocument: false });
    };

    const row0 = resolveComparePart(ask.compare.rows[0], "row");
    const row1 = resolveComparePart(ask.compare.rows[1], "row");
    const target = resolveComparePart(ask.compare.with, "target");

    if (row0?.kind === "row" && row1?.kind === "row" && target && isPathStartAddress(target)) {
      const k0 = formatAddress(row0);
      const k1 = formatAddress(row1);
      const kt = formatAddress(target);
      const allHeld = seenHeld.has(k0) && seenHeld.has(k1) && seenHeld.has(kt);
      const allDistinct = k0 !== k1 && k0 !== kt && k1 !== kt;
      if (allHeld && allDistinct) {
        compare = { rows: [row0, row1], with: target, front: ask.compare.front };
      }
    }
  }

  // 7. `read` (card facts or carried document + section anchor)
  let read: ResolvedLink["read"] = null;
  if (ask.read !== undefined) {
    const asDocument = ask.read.as === "document";
    const parsed = parseAddress(ask.read.of);
    if (!parsed.ok || (asDocument ? parsed.value.kind !== "file" : !isReadableAddress(parsed.value))) {
      notFound.push({ field: "read", text: ask.read.of, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.read.of, "read", {
        allowPast: !asDocument,
        allowDocument: asDocument
      });
      if (resolved && isReadableAddress(resolved)) {
        if (asDocument) {
          let section = ask.read.section;
          if (section !== undefined && ground.sections) {
            const known = ground.sections(resolved.path);
            if (known !== undefined && !known.has(section)) {
              notFound.push({ field: "read", text: `${ask.read.of}#${section}`, why: "not in this scan" });
              section = undefined;
            }
          }
          read = {
            of: resolved,
            as: "document",
            ...(section !== undefined ? { section } : {})
          };
        } else {
          read = { of: resolved };
        }
      }
    }
  }

  // 8. `found` (file or folder)
  let found: ResolvedLink["found"] = null;
  if (ask.found !== undefined) {
    const parsed = parseAddress(ask.found);
    if (!parsed.ok || (parsed.value.kind !== "file" && parsed.value.kind !== "folder")) {
      notFound.push({ field: "found", text: ask.found, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.found, "found", { allowPast: true, allowDocument: false });
      if (resolved && (resolved.kind === "file" || resolved.kind === "folder")) found = resolved;
    }
  }

  // 9. `reachFrom` (file, row, or folder)
  let reachFrom: ResolvedLink["reachFrom"] = null;
  if (ask.reachFrom !== undefined) {
    const parsed = parseAddress(ask.reachFrom);
    if (!parsed.ok || !isPathStartAddress(parsed.value)) {
      notFound.push({ field: "reachFrom", text: ask.reachFrom, why: "not in this scan" });
    } else {
      const resolved = resolveAddr(parsed.value, ask.reachFrom, "reachFrom", { allowPast: true, allowDocument: false });
      if (resolved && isPathStartAddress(resolved)) reachFrom = resolved;
    }
  }

  // 10. `when` (commit check when `past.commit` or `commits` is provided)
  let when: string | null = null;
  if (ask.when !== undefined) {
    if (ground.past?.commit) {
      const matched = ground.past.commit(ask.when);
      if (matched) when = matched;
      else notFound.push({ field: "when", text: ask.when, why: "not in this scan" });
    } else if (ground.commits !== undefined) {
      const commits = [...new Set(ground.commits)];
      const exact = commits.find((commit) => commit.toLowerCase() === ask.when);
      if (exact !== undefined) {
        when = exact;
      } else {
        const prefixMatches = commits.filter((commit) => commit.toLowerCase().startsWith(ask.when!));
        if (prefixMatches.length === 1) {
          when = prefixMatches[0];
        } else if (prefixMatches.length > 1) {
          ambiguous.push({ field: "when", text: ask.when, candidates: prefixMatches });
        } else {
          notFound.push({ field: "when", text: ask.when, why: "not in this scan" });
        }
      }
    } else {
      when = ask.when;
    }
  }

  // 10b. `slice` (derived World Map subset; strictly resolved `system:` / `region:` seeds only)
  let slice: ResolvedSlice | null = null;
  if (ask.slice !== undefined) {
    const resolvedSeeds: Array<Address & { kind: "system" | "region" }> = [];
    const seenSeeds = new Set<string>();
    for (const seedText of ask.slice.of) {
      const parsed = parseAddress(seedText);
      if (!parsed.ok || (parsed.value.kind !== "system" && parsed.value.kind !== "region")) {
        notFound.push({ field: SLICE_ISSUE_FIELD, text: seedText, why: "not in this scan" });
        continue;
      }
      const resolved = resolveAddr(parsed.value, seedText, SLICE_ISSUE_FIELD, { allowPast: false, allowDocument: false });
      if (resolved && (resolved.kind === "system" || resolved.kind === "region")) {
        const seed: Address & { kind: "system" | "region" } = { kind: resolved.kind, name: resolved.name };
        const key = formatAddress(seed);
        if (!seenSeeds.has(key)) {
          seenSeeds.add(key);
          resolvedSeeds.push(seed);
        }
      }
    }
    if (resolvedSeeds.length > 0) {
      slice = { of: resolvedSeeds, show: ask.slice.show };
    }
  }

  // 11. `look` (optional as a whole; resolves rows, unfolded, popped, described)
  let look: ResolvedLook | null = null;
  if (payload.look !== undefined) {
    const rawLook = payload.look;
    const rows: ResolvedLook["rows"] = [];
    const seenRows = new Set<string>();
    for (const entry of rawLook.rows ?? []) {
      const parsed = parseAddress(entry.of);
      if (!parsed.ok || parsed.value.kind !== "file") {
        notFound.push({ field: "rows", text: entry.of, why: "not in this scan" });
        continue;
      }
      const resolved = resolveAddr(parsed.value, entry.of, "rows", { allowPast: true, allowDocument: false });
      if (resolved?.kind === "file") {
        const key = formatAddress(resolved);
        if (!seenRows.has(key)) {
          seenRows.add(key);
          rows.push({ of: resolved, show: entry.show });
        }
      }
    }

    const resolveFolders = (list: readonly string[] | undefined, field: "unfolded" | "popped"): Array<Address & { kind: "folder" }> => {
      const out: Array<Address & { kind: "folder" }> = [];
      const seen = new Set<string>();
      for (const folderText of list ?? []) {
        const parsed = parseAddress(folderText);
        if (!parsed.ok || parsed.value.kind !== "folder") {
          notFound.push({ field, text: folderText, why: "not in this scan" });
          continue;
        }
        const resolved = resolveAddr(parsed.value, folderText, field, { allowPast: true, allowDocument: false });
        if (resolved?.kind === "folder") {
          const key = formatAddress(resolved);
          if (!seen.has(key)) {
            seen.add(key);
            out.push(resolved);
          }
        }
      }
      return out;
    };

    const unfolded = resolveFolders(rawLook.unfolded, "unfolded");
    const popped = resolveFolders(rawLook.popped, "popped");

    const described: ResolvedLook["described"] = [];
    const seenDescribed = new Set<string>();
    for (const entry of rawLook.described ?? []) {
      const parsed = parseAddress(entry.of);
      if (!parsed.ok || !isDescribedAddress(parsed.value)) {
        notFound.push({ field: "described", text: entry.of, why: "not in this scan" });
        continue;
      }
      const resolved = resolveAddr(parsed.value, entry.of, "described", { allowPast: true, allowDocument: false });
      if (resolved && isDescribedAddress(resolved)) {
        const key = formatAddress(resolved);
        if (!seenDescribed.has(key)) {
          seenDescribed.add(key);
          described.push({ of: resolved, open: entry.open });
        }
      }
    }

    look = {
      ...(rawLook.room !== undefined ? { room: rawLook.room } : {}),
      ...(rawLook.cards !== undefined ? { cards: rawLook.cards } : {}),
      ...(rawLook.picture !== undefined ? { picture: rawLook.picture } : {}),
      ...(rawLook.dialog !== undefined ? { dialog: rawLook.dialog } : {}),
      ...(rawLook.descriptions !== undefined ? { descriptions: rawLook.descriptions } : {}),
      ...(rawLook.connections !== undefined ? { connections: { ...rawLook.connections } } : {}),
      ...(rawLook.authors !== undefined ? { authors: rawLook.authors } : {}),
      ...(rawLook.settings !== undefined ? { settings: rawLook.settings } : {}),
      rows,
      unfolded,
      popped,
      described
    };
  }

  return {
    state: {
      subject,
      held,
      to,
      via,
      at,
      compare,
      read,
      found,
      reachFrom,
      group: ask.group === true,
      when,
      hidden: new Set(ask.hidden ?? []),
      builtOn: ask.builtOn === true,
      slice,
      start: { ...payload.start },
      look
    },
    scanMismatch,
    notFound,
    ambiguous,
    fromPast,
    droppedSettings: dropped
  };
}
