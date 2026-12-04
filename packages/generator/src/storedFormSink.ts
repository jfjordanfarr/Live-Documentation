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
import type { DocLocation } from "@live-documentation/engine/live-docs/graph";
import {
  comparePaths,
  createWriter,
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
 * Returns `link` when it is a non-empty well-formed relative link containing no backslash, NUL, bidirectional control,
 * leading slash, or URI scheme / Windows drive prefix; otherwise returns `undefined` so callers omit it cleanly.
 */
export function sanitizeStoredLink(link: string | undefined): string | undefined {
  if (typeof link !== "string" || link.length === 0) return undefined;
  if (!isWellFormedUtf16(link)) return undefined;
  if (link.startsWith("/") || link.includes("\\")) return undefined;
  if (URI_SCHEME_OR_DRIVE.test(link)) return undefined;
  for (let i = 0; i < link.length; i += 1) {
    const c = link.charCodeAt(i);
    if (c === 0 || isBidiControl(c)) return undefined;
  }
  return link;
}

function mapTypeRef(typeRef: TypeRef): StoredType {
  const out: StoredType = { name: typeRef.name };
  const link = sanitizeStoredLink(typeRef.link);
  if (link !== undefined) out.link = link;
  if (typeRef.array === true) out.array = true;
  if (typeRef.promise === true) out.promise = true;
  return out;
}

function mapReferenceLine(reference: ReferenceLine): StoredReference {
  if (reference.role === "Parameters") {
    return {
      role: "Parameters",
      parameters: reference.parameters.map((parameter) => ({
        name: parameter.name,
        types: parameter.types.map(mapTypeRef)
      }))
    };
  }
  return {
    role: reference.role,
    types: reference.types.map(mapTypeRef)
  };
}

function extractDocumentationReferences(symbol: SymbolBlock): StoredDocumentation[] {
  const documentation: StoredDocumentation[] = [];
  for (const section of symbol.sections) {
    if (section.title !== LINKS_SECTION) continue;
    for (const line of section.body) {
      const ref = readDocumentationReference(line);
      if (ref === undefined) continue;
      const entry: StoredDocumentation = { name: ref.name };
      if (ref.element !== undefined) entry.element = ref.element;
      const link = sanitizeStoredLink(ref.link);
      if (link !== undefined) entry.link = link;
      documentation.push(entry);
    }
  }
  return documentation;
}

function mapSymbol(symbol: SymbolBlock): StoredSymbol {
  const out: StoredSymbol = {
    name: symbol.name,
    kind: symbol.kind,
    flags: [...symbol.flags],
    references: symbol.references.map(mapReferenceLine),
    sections: symbol.sections.map((section) => ({ title: section.title, body: [...section.body] })),
    documentation: extractDocumentationReferences(symbol)
  };
  if (symbol.slug !== undefined) out.slug = symbol.slug;
  if (symbol.source !== undefined) {
    const sourcePath = sanitizeStoredLink(symbol.source.path);
    if (sourcePath !== undefined) {
      out.source = { path: sourcePath, line: symbol.source.line };
    }
  }
  return out;
}

/**
 * Converts a structured {@link LiveDoc} into a {@link StoredFile} record accepted by `@live-documentation/stored-form`.
 *
 * Maps every metadata, entry, symbol, type reference, `Links` documentation reference, dependency, `Cited By`, and
 * re-export field 1:1 while sanitizing links against absolute paths, backslashes, and URI schemes so the stored-form
 * writer never receives an invalid link. What each relative link names is derived deterministically by `linkNames`
 * in `@live-documentation/stored-form` from `head.location` and `codePath`.
 */
export function liveDocToStoredFile(
  doc: LiveDoc,
  _docPath?: string,
  _location?: DocLocation
): StoredFile {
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
    const link = sanitizeStoredLink(dependency.link);
    if (link !== undefined) out.link = link;
    if (dependency.symbols !== undefined) out.symbols = [...dependency.symbols];
    return out;
  });

  const file: StoredFile = {
    codePath: doc.codePath,
    layer: doc.layer,
    entries,
    authored: doc.authored,
    symbols: doc.symbols.map(mapSymbol),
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

  return file;
}

/** Options accepted by {@link StoredFormCollector.finish}. */
export interface StoredFormFinishOptions {
  /** Progress callback notified as files are streamed into the writer (`done` of `total`). */
  onProgress?: (done: number, total: number) => void;
  /** Optional streaming chunk callback forwarded to `createWriter(head, { onBytes })`. */
  onBytes?: (bytes: Uint8Array) => void | Promise<void>;
}

/** Output returned by {@link StoredFormCollector.finish}. */
export interface StoredFormCollectorResult {
  bytes: Uint8Array;
  files: StoredFile[];
  head: ScanHead;
}

/**
 * Collects generated {@link LiveDoc} or {@link StoredFile} records in any order and writes them in strict UTF-8
 * {@link comparePaths} order through `@live-documentation/stored-form`'s streaming writer.
 */
export interface StoredFormCollector {
  /** Adds a generated {@link LiveDoc} (converted via {@link liveDocToStoredFile}). */
  add(doc: LiveDoc, docPath?: string): void;
  /** Adds an already-converted {@link StoredFile}. */
  addStoredFile(file: StoredFile): void;
  /** Number of files currently collected. */
  size(): number;
  /**
   * Sorts all collected files by UTF-8 {@link comparePaths} order, streams them into `createWriter(head)`,
   * and returns the finished bytes, sorted files, and head.
   */
  finish(
    onProgressOrOptions?: ((done: number, total: number) => void) | StoredFormFinishOptions
  ): Promise<StoredFormCollectorResult>;
}

/**
 * Creates a {@link StoredFormCollector} for the given {@link ScanHead}.
 *
 * Sorting by `comparePaths` before calling `writer.add` guarantees canonical UTF-8 path order even when the caller
 * processed files in UTF-16 `inWorkspaceOrder` (which differs for code points above `U+FFFF` vs `U+E000..U+FFFF`).
 */
export function createStoredFormCollector(head: ScanHead): StoredFormCollector {
  const collected: StoredFile[] = [];

  return {
    add(doc: LiveDoc, docPath?: string): void {
      collected.push(liveDocToStoredFile(doc, docPath, head.location));
    },

    addStoredFile(file: StoredFile): void {
      collected.push(file);
    },

    size(): number {
      return collected.length;
    },

    async finish(
      onProgressOrOptions?: ((done: number, total: number) => void) | StoredFormFinishOptions
    ): Promise<StoredFormCollectorResult> {
      const options: StoredFormFinishOptions =
        typeof onProgressOrOptions === "function"
          ? { onProgress: onProgressOrOptions }
          : (onProgressOrOptions ?? {});
      const sorted = [...collected].sort((a, b) => comparePaths(a.codePath, b.codePath));
      const writer = createWriter(head, options.onBytes ? { onBytes: options.onBytes } : undefined);
      const total = sorted.length;
      if (total === 0) {
        options.onProgress?.(0, 0);
      } else {
        for (let i = 0; i < total; i += 1) {
          await writer.add(sorted[i]);
          options.onProgress?.(i + 1, total);
        }
      }
      const bytes = await writer.finish();
      return { bytes, files: sorted, head };
    }
  };
}
