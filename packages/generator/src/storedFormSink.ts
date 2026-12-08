/**
 * Structured-fact sink turning generated {@link LiveDoc} values into compact binary stored-form scans
 * (`@live-documentation/stored-form`).
 *
 * @remarks
 * Engine Step 6 Part 2 (`.mdmd/layer-3/engine-and-hosts.mdmd.md`): lets both the browser scanning page and CLI
 * emit the stored form directly from structured {@link LiveDoc} facts without round-tripping through markdown text.
 * Pure of any Node imports so `tests/page-scan/build-page.mjs` bundles it with zero Node stand-ins.
 *
 * @module
 */

import {
  LINKS_SECTION,
  readDocumentationReference,
  type LiveDoc,
  type ReferenceLine,
  type SymbolBlock,
  type TypeRef
} from "@live-documentation/engine/live-docs/document";
import { linkTarget, type DocLocation } from "@live-documentation/engine/live-docs/graph";
import {
  comparePaths,
  createWriter,
  docPathOf,
  type ScanHead,
  type StoredDependency,
  type StoredDocumentation,
  type StoredEntry,
  type StoredFile,
  type StoredReExport,
  type StoredReference,
  type StoredSymbol,
  type StoredType
} from "@live-documentation/stored-form";

/** Matches an RFC 3986 URI scheme (`https:`, `file:`, `javascript:`, `data:`, `mailto:`) or Windows drive prefix (`C:`). */
const URI_SCHEME_OR_DRIVE = /^[A-Za-z][A-Za-z0-9+.-]*:/u;

/** True when `codeUnit` is a Unicode bidirectional control character refused by the stored-form specification. */
function isBidiControl(codeUnit: number): boolean {
  return (
    codeUnit === 0x061c
    || codeUnit === 0x200e
    || codeUnit === 0x200f
    || (codeUnit >= 0x202a && codeUnit <= 0x202e)
    || (codeUnit >= 0x2066 && codeUnit <= 0x2069)
  );
}

/** True when `value` contains no unpaired UTF-16 surrogate code units (ES2022-compatible `String.prototype.isWellFormed`). */
function isWellFormedUtf16(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      i += 1;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return false;
    }
  }
  return true;
}

/**
 * Validates a relative link for storage in `@live-documentation/stored-form`.
 *
 * Returns `link` when it is a non-empty well-formed relative link with no leading or trailing space, no ASCII C0
 * control or DEL, no backslash, no bidirectional control, no leading slash, and no URI scheme / Windows drive prefix;
 * otherwise returns `undefined` so callers omit it cleanly.
 */
export function sanitizeStoredLink(link: string | undefined): string | undefined {
  if (typeof link !== "string" || link.length === 0) return undefined;
  if (!isWellFormedUtf16(link)) return undefined;
  if (link.charCodeAt(0) === 0x20 || link.charCodeAt(link.length - 1) === 0x20) return undefined;
  if (link.startsWith("/") || link.includes("\\")) return undefined;
  if (URI_SCHEME_OR_DRIVE.test(link)) return undefined;
  for (let i = 0; i < link.length; i += 1) {
    const c = link.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f || c === 0x5c || isBidiControl(c)) return undefined;
  }
  return link;
}

/** True when `value` is a plain relative workspace path accepted by `@live-documentation/stored-form`. */
function isValidStoredPath(value: string): boolean {
  if (value.length === 0 || !isWellFormedUtf16(value)) return false;
  const c0 = value.charCodeAt(0);
  if (c0 === 0x2f || c0 === 0x5c) return false;
  if (value.length >= 2 && value.charCodeAt(1) === 0x3a && ((c0 >= 0x41 && c0 <= 0x5a) || (c0 >= 0x61 && c0 <= 0x7a))) return false;
  if (
    value.length >= 5
    && (c0 | 0x20) === 0x66
    && (value.charCodeAt(1) | 0x20) === 0x69
    && (value.charCodeAt(2) | 0x20) === 0x6c
    && (value.charCodeAt(3) | 0x20) === 0x65
    && value.charCodeAt(4) === 0x3a
  ) return false;
  let start = 0;
  for (let i = 0; i <= value.length; i += 1) {
    const c = i < value.length ? value.charCodeAt(i) : 0x2f;
    if (c === 0 || c === 0x5c || isBidiControl(c)) return false;
    if (c !== 0x2f) continue;
    const len = i - start;
    if (
      len === 0
      || (len === 1 && value.charCodeAt(start) === 0x2e)
      || (len === 2 && value.charCodeAt(start) === 0x2e && value.charCodeAt(start + 1) === 0x2e)
    ) return false;
    start = i + 1;
  }
  return true;
}

/** True when `value` is a symbol anchor slug accepted by `@live-documentation/stored-form`. */
function isValidStoredAnchor(value: string): boolean {
  if (value.length === 0 || !isWellFormedUtf16(value)) return false;
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f || c === 0x23 || isBidiControl(c)) return false;
  }
  return true;
}

type TargetResolver = (rawLink: string | undefined) => { to: string; toSymbol?: string } | undefined;

function mapTypeRef(typeRef: TypeRef, resolveTarget: TargetResolver): StoredType {
  const out: StoredType = { name: typeRef.name };
  const target = resolveTarget(typeRef.link);
  if (target !== undefined) {
    out.to = target.to;
    if (target.toSymbol !== undefined) out.toSymbol = target.toSymbol;
  }
  if (typeRef.array === true) out.array = true;
  if (typeRef.promise === true) out.promise = true;
  return out;
}

function mapReferenceLine(reference: ReferenceLine, resolveTarget: TargetResolver): StoredReference {
  if (reference.role === "Parameters") {
    return {
      role: "Parameters",
      parameters: reference.parameters.map((parameter) => ({
        name: parameter.name,
        types: parameter.types.map((t) => mapTypeRef(t, resolveTarget))
      }))
    };
  }
  return {
    role: reference.role,
    types: reference.types.map((t) => mapTypeRef(t, resolveTarget))
  };
}

function extractDocumentationReferences(symbol: SymbolBlock, resolveTarget: TargetResolver): StoredDocumentation[] {
  const documentation: StoredDocumentation[] = [];
  for (const section of symbol.sections) {
    if (section.title !== LINKS_SECTION) continue;
    for (const line of section.body) {
      const ref = readDocumentationReference(line);
      if (ref === undefined) continue;
      const entry: StoredDocumentation = { name: ref.name };
      if (ref.element !== undefined) entry.element = ref.element;
      const target = resolveTarget(ref.link);
      if (target !== undefined) {
        entry.to = target.to;
        if (target.toSymbol !== undefined) entry.toSymbol = target.toSymbol;
      }
      documentation.push(entry);
    }
  }
  return documentation;
}

function mapSymbol(symbol: SymbolBlock, resolveTarget: TargetResolver): StoredSymbol {
  const out: StoredSymbol = {
    name: symbol.name,
    kind: symbol.kind,
    flags: [...symbol.flags],
    references: symbol.references.map((r) => mapReferenceLine(r, resolveTarget)),
    sections: symbol.sections.map((section) => ({ title: section.title, body: [...section.body] })),
    documentation: extractDocumentationReferences(symbol, resolveTarget)
  };
  if (symbol.slug !== undefined) out.slug = symbol.slug;
  if (symbol.source !== undefined) {
    const sourcePath = sanitizeStoredLink(symbol.source.path);
    if (sourcePath !== undefined) {
      out.source = { path: sourcePath, line: symbol.source.line };
    }
  }
  if (symbol.openings !== undefined && symbol.openings.length > 0) {
    out.openings = symbol.openings.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  if (symbol.contracts !== undefined && symbol.contracts.length > 0) {
    out.contracts = symbol.contracts.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  return out;
}

/**
 * Converts a structured {@link LiveDoc} into a {@link StoredFile} record accepted by `@live-documentation/stored-form`.
 *
 * Maps every metadata, entry, symbol, type reference, `Links` documentation reference, dependency, `Cited By`, and
 * re-export field 1:1. Dependency, type, and documentation reference links are resolved to direct canonical target
 * paths (`to`, optional `toSymbol`) via `linkTarget` so the v2 stored form stores no relative Markdown link strings for
 * graph targets; display links (`entries`, `source`, `citedBy`, `reExports`) are sanitized so the stored-form writer
 * never receives an invalid link.
 */
export function liveDocToStoredFile(
  doc: LiveDoc,
  docPath?: string,
  location?: DocLocation
): StoredFile {
  const resolvedDocPath = docPath ?? (location !== undefined ? docPathOf(location, doc.codePath) : undefined);
  const resolveTarget: TargetResolver = (rawLink) => {
    const link = sanitizeStoredLink(rawLink);
    if (link === undefined || resolvedDocPath === undefined || location === undefined) return undefined;
    const target = linkTarget(resolvedDocPath, link, location);
    if (target === undefined || !isValidStoredPath(target.codePath)) return undefined;
    if (target.anchor !== undefined && isValidStoredAnchor(target.anchor)) {
      return { to: target.codePath, toSymbol: target.anchor };
    }
    return { to: target.codePath };
  };

  const entries: StoredEntry[] = doc.entries.map((entry) => {
    const out: StoredEntry = { reason: entry.reason };
    if (entry.symbol !== undefined) {
      const link = sanitizeStoredLink(entry.symbol.link);
      out.symbol = link !== undefined ? { name: entry.symbol.name, link } : { name: entry.symbol.name };
    }
    if (entry.command !== undefined) out.command = entry.command;
    if (entry.declarer !== undefined) {
      const link = sanitizeStoredLink(entry.declarer.link);
      if (link !== undefined) {
        out.declarer = { label: entry.declarer.label, link };
      }
    }
    return out;
  });

  const dependencies: StoredDependency[] = doc.dependencies.map((dependency) => {
    const out: StoredDependency = {
      label: dependency.label,
      qualifiers: [...dependency.qualifiers]
    };
    const target = resolveTarget(dependency.link);
    if (target !== undefined) {
      out.to = target.to;
      if (target.toSymbol !== undefined) out.toSymbol = target.toSymbol;
    }
    if (dependency.symbols !== undefined) out.symbols = [...dependency.symbols];
    return out;
  });

  const file: StoredFile = {
    codePath: doc.codePath,
    layer: doc.layer,
    entries,
    authored: doc.authored,
    symbols: doc.symbols.map((s) => mapSymbol(s, resolveTarget)),
    dependencies
  };

  if (doc.archetype !== undefined) file.archetype = doc.archetype;
  if (doc.generatedAt !== undefined) file.generatedAt = doc.generatedAt;

  if (doc.citedBy !== undefined) {
    const citedBy: Array<{ label: string; link: string }> = [];
    for (const item of doc.citedBy) {
      const link = sanitizeStoredLink(item.link);
      if (link !== undefined) {
        citedBy.push({ label: item.label, link });
      }
    }
    file.citedBy = citedBy;
  }

  if (doc.reExports !== undefined) {
    const reExports: StoredReExport[] = doc.reExports.map((entry) => {
      const out: StoredReExport = { name: entry.name, flags: [...entry.flags] };
      if (entry.slug !== undefined) out.slug = entry.slug;
      if (entry.from !== undefined) {
        const link = sanitizeStoredLink(entry.from.link);
        if (link !== undefined) out.from = { label: entry.from.label, link };
      }
      return out;
    });
    file.reExports = reExports;
  }

  if (doc.unreadLines !== undefined && doc.unreadLines.length > 0) {
    file.unreadLines = doc.unreadLines.map((span) => ({ from: span.from, to: span.to }));
    if (doc.unreadWhole) file.unreadWhole = true;
  }

  if (doc.leftUnlinked !== undefined && doc.leftUnlinked.length > 0) {
    file.leftUnlinked = doc.leftUnlinked.map((group) => ({ reason: group.reason, names: [...group.names] }));
  }

  if (doc.fileBytes !== undefined) {
    file.fileBytes = doc.fileBytes;
  }

  if (doc.description !== undefined && doc.description.trim() !== "") {
    file.description = doc.description;
  }

  return file;
}

/** Options accepted by {@link createStoredFormCollector}. */
export interface StoredFormCollectorOptions {
  /**
   * Every path the collector will be given, as a file or as one passed over ({@link StoredFormCollector.pass}). With
   * them it writes each file as soon as every path before it in the stored order has come, and holds only those that
   * came early; without them it holds every file until {@link StoredFormCollector.finish}.
   */
  paths?: Iterable<string>;
  /** Called with each framed chunk of stored-form bytes as the writer sets it down. */
  onBytes?: (bytes: Uint8Array) => void | Promise<void>;
}

/** Output returned by {@link StoredFormCollector.finish}. */
export interface StoredFormCollectorResult {
  bytes: Uint8Array;
  head: ScanHead;
}

/**
 * Collects generated {@link LiveDoc} or {@link StoredFile} records in any order and writes them in strict UTF-8
 * {@link comparePaths} order through `@live-documentation/stored-form`'s streaming writer.
 */
export interface StoredFormCollector {
  /** Adds a generated {@link LiveDoc} (converted via {@link liveDocToStoredFile}). */
  add(doc: LiveDoc, docPath?: string): Promise<void>;
  /** Adds an already-converted {@link StoredFile}. */
  addStoredFile(file: StoredFile): Promise<void>;
  /** Says that a path among the expected ones will not come as a file: one the run could not map. Nothing if it came. */
  pass(codePath: string): Promise<void>;
  /** Number of files collected, written or held. */
  size(): number;
  /**
   * Writes every file still held, in UTF-8 {@link comparePaths} order, and returns the finished bytes and head. A file
   * the writer refused, or one the collector could not place (a path given twice, or one it was not told to expect),
   * whenever it was met, fails the finish, as it did when every file waited for it.
   */
  finish(onProgress?: (done: number, total: number) => void): Promise<StoredFormCollectorResult>;
}

/**
 * Creates a {@link StoredFormCollector} for the given {@link ScanHead}.
 *
 * The writer takes files in canonical UTF-8 path order, and a run meets them in UTF-16 `inWorkspaceOrder`, which differs
 * only for code points above `U+FFFF` against `U+E000..U+FFFF`. Told every path it will be given, the collector writes a
 * file once every path before it has come, so that it holds only the few that came early: until 2026-12-04 it held every
 * file's facts as objects to the end of the run, about 9 KB a file, 36 MB on WebsitePanel's trunk (3,965 files) beside a
 * stored form of 1 MB, and on the product's whole export (45,252 files) about 400 MB of a heap that ran out
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/README.md`). The bytes are the same:
 * the writer is handed the same files in the same order either way.
 */
export function createStoredFormCollector(head: ScanHead, options: StoredFormCollectorOptions = {}): StoredFormCollector {
  const writer = createWriter(head, options.onBytes ? { onBytes: options.onBytes } : undefined);
  const expected = options.paths ? [...new Set(options.paths)].sort(comparePaths) : [];
  const isExpected = new Set(expected);
  const held = new Map<string, StoredFile>();
  const came = new Set<string>();
  let next = 0;
  let written = 0;
  let collected = 0;
  let refusal: { error: unknown } | undefined;
  // One write at a time, in the order the files are handed over; a refusal is kept for `finish` to throw.
  let queue: Promise<void> = Promise.resolve();
  const write = (file: StoredFile): Promise<void> => {
    queue = queue.then(async () => {
      if (refusal) return;
      try {
        await writer.add(file);
        written += 1;
      } catch (error) {
        refusal = { error };
      }
    });
    return queue;
  };
  const writeReady = (): Promise<void> => {
    while (next < expected.length && came.has(expected[next])) {
      const file = held.get(expected[next]);
      held.delete(expected[next]);
      next += 1;
      if (file) void write(file);
    }
    return queue;
  };
  // A file it cannot place is refused as the writer refuses one, for `finish` to throw: two files of one path (two
  // names that one normalized path collapses, `a\b.ts` and `a/b.ts` on Linux) failed the run there when every file
  // waited for it, and fail it there still.
  const refuse = (message: string): Promise<void> => {
    refusal ??= { error: new Error(message) };
    return queue;
  };
  const arrive = (codePath: string, file: StoredFile | undefined): Promise<void> => {
    if (options.paths && !isExpected.has(codePath)) return refuse(`The stored form was not told to expect ${JSON.stringify(codePath)}.`);
    if (came.has(codePath)) return file ? refuse(`The stored form was given ${JSON.stringify(codePath)} twice.`) : queue;
    came.add(codePath);
    if (file) {
      held.set(codePath, file);
      collected += 1;
    }
    return writeReady();
  };

  return {
    add: async (doc, docPath) => arrive(doc.codePath, liveDocToStoredFile(doc, docPath, head.location)),
    addStoredFile: async (file) => arrive(file.codePath, file),
    pass: async (codePath) => arrive(codePath, undefined),
    size: () => collected,
    async finish(onProgress) {
      const rest = [...held.values()].sort((a, b) => comparePaths(a.codePath, b.codePath));
      held.clear();
      await queue;
      const total = written + rest.length;
      if (total === 0) onProgress?.(0, 0);
      else if (written > 0) onProgress?.(written, total);
      for (const file of rest) {
        await write(file);
        if (!refusal) onProgress?.(written, total);
      }
      if (refusal) throw refusal.error;
      return { bytes: await writer.finish(), head };
    }
  };
}
