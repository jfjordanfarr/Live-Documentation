/**
 * Pure on-demand Markdown Live Doc export from compact binary stored-form scans
 * (`@live-documentation/stored-form`).
 *
 * @remarks
 * Imports zero Node modules so both the CLI (`scripts/live-docs/export-markdown.ts`) and the
 * single-file browser scanning page can export canonical Live Doc Markdown directly from a
 * decoded {@link StoredFile} without Node stand-ins. Also enforces all Section 9 filesystem
 * path-safety guarantees from `.mdmd/layer-3/stored-form.mdmd.md` before any bytes are written
 * to disk.
 *
 * @module
 */

import {
  parseLiveDoc,
  renderLiveDoc,
  type CitedBy,
  type Dependency,
  type Entry,
  type LiveDoc,
  type ReExport,
  type ReferenceLine,
  type SymbolBlock,
  type TypeRef
} from "@live-documentation/engine/live-docs/document";
import {
  docLinkOf,
  docPathOf,
  type Location,
  type StoredDependency,
  type StoredEntry,
  type StoredFile,
  type StoredReExport,
  type StoredReference,
  type StoredSymbol,
  type StoredType
} from "@live-documentation/stored-form";

/** Mapping from a scanned source path to its validated exported document path. */
export interface ExportPathEntry {
  /** Canonical workspace-relative path of the scanned file. */
  codePath: string;
  /** Validated workspace-relative document path under the export location. */
  docPath: string;
}

/** One path-safety violation discovered before writing exported Live Docs to disk. */
export interface ExportPathIssue {
  /** Canonical workspace-relative path of the offending scanned file. */
  codePath: string;
  /** Derived document path that failed validation. */
  docPath: string;
  /** Human-readable explanation of the Section 9 violation. */
  reason: string;
}

/** Outcome of checking a batch of export paths against Section 9 disk-safety guarantees. */
export type ExportPathCheckResult =
  | { ok: true; docPaths: ExportPathEntry[] }
  | { ok: false; issues: ExportPathIssue[] };

/** Windows reserved DOS device names (case-insensitive, bare or before the first dot). */
const WINDOWS_RESERVED_DEVICE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/iu;

/** True when `codeUnit` is a Unicode bidirectional control refused by the stored-form specification. */
function isBidiControl(codeUnit: number): boolean {
  return (
    codeUnit === 0x061c
    || codeUnit === 0x200e
    || codeUnit === 0x200f
    || (codeUnit >= 0x202a && codeUnit <= 0x202e)
    || (codeUnit >= 0x2066 && codeUnit <= 0x2069)
  );
}

/** True when `value` contains no unpaired UTF-16 surrogate code units (ES2022-compatible). */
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

/** Returns a reason string when `value` holds any NUL, ASCII C0 control, DEL, or bidi control. */
function controlHazard(value: string): string | undefined {
  if (!isWellFormedUtf16(value)) {
    return "contains an unpaired UTF-16 surrogate";
  }
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    if (c === 0) return "contains a NUL character";
    if (c <= 0x1f || c === 0x7f) return "contains an ASCII control character";
    if (isBidiControl(c)) return "contains a Unicode bidirectional control character";
  }
  return undefined;
}

/** Checks one relative path segment against Section 9 cross-platform filesystem hazards. */
function segmentHazard(segment: string): string | undefined {
  if (segment.length === 0) return "contains an empty path segment";
  if (segment === "." || segment === "..") return `contains a relative traversal segment ${JSON.stringify(segment)}`;
  if (segment.includes(":")) return `segment ${JSON.stringify(segment)} contains a colon (:)`;
  if (segment.endsWith(" ")) return `segment ${JSON.stringify(segment)} ends with a trailing space`;
  if (segment.endsWith(".")) return `segment ${JSON.stringify(segment)} ends with a trailing dot`;
  const firstDot = segment.indexOf(".");
  const stem = (firstDot === -1 ? segment : segment.slice(0, firstDot)).replace(/ +$/u, "");
  if (WINDOWS_RESERVED_DEVICE.test(stem)) {
    return `segment ${JSON.stringify(segment)} uses Windows reserved device name ${JSON.stringify(stem.toUpperCase())}`;
  }
  return undefined;
}

/** Checks a plain relative path (or non-empty folder) for Section 9 safety hazards. */
function pathHazard(value: string): string | undefined {
  if (value.length === 0) return "path is empty";
  const ctrl = controlHazard(value);
  if (ctrl !== undefined) return ctrl;
  if (value.startsWith("/")) return "path starts with a leading slash (/)";
  if (value.includes("\\")) return "path contains a backslash (\\)";
  for (const segment of value.split("/")) {
    const hazard = segmentHazard(segment);
    if (hazard !== undefined) return hazard;
  }
  return undefined;
}

function mapStoredType(type: StoredType, location: Location, fromCodePath: string): TypeRef {
  const out: TypeRef = { name: type.name };
  if (type.to !== undefined) {
    out.link = docLinkOf(location, fromCodePath, type.to, type.toSymbol, true);
  }
  if (type.array === true) out.array = true;
  if (type.promise === true) out.promise = true;
  return out;
}

function mapStoredReference(reference: StoredReference, location: Location, fromCodePath: string): ReferenceLine {
  if (reference.role === "Parameters") {
    return {
      role: "Parameters",
      parameters: reference.parameters.map((parameter) => ({
        name: parameter.name,
        types: parameter.types.map((type) => mapStoredType(type, location, fromCodePath))
      }))
    };
  }
  return {
    role: reference.role,
    types: reference.types.map((type) => mapStoredType(type, location, fromCodePath))
  };
}

function mapStoredSymbol(symbol: StoredSymbol, location: Location, fromCodePath: string): SymbolBlock {
  const out: SymbolBlock = {
    name: symbol.name,
    kind: symbol.kind,
    flags: [...symbol.flags],
    references: symbol.references.map((reference) => mapStoredReference(reference, location, fromCodePath)),
    sections: symbol.sections.map((section) => ({ title: section.title, body: [...section.body] }))
  };
  if (symbol.slug !== undefined) out.slug = symbol.slug;
  if (symbol.source !== undefined) out.source = { path: symbol.source.path, line: symbol.source.line };
  if (symbol.openings !== undefined && symbol.openings.length > 0) {
    out.openings = symbol.openings.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  if (symbol.contracts !== undefined && symbol.contracts.length > 0) {
    out.contracts = symbol.contracts.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  return out;
}

function mapStoredEntry(entry: StoredEntry): Entry {
  const out: Entry = { reason: entry.reason };
  if (entry.symbol !== undefined) {
    out.symbol = entry.symbol.link !== undefined
      ? { name: entry.symbol.name, link: entry.symbol.link }
      : { name: entry.symbol.name };
  }
  if (entry.command !== undefined) out.command = entry.command;
  if (entry.declarer !== undefined) {
    out.declarer = { label: entry.declarer.label, link: entry.declarer.link };
  }
  return out;
}

function mapStoredDependency(dependency: StoredDependency, location: Location, fromCodePath: string): Dependency {
  const out: Dependency = {
    label: dependency.label,
    qualifiers: [...dependency.qualifiers]
  };
  if (dependency.to !== undefined) {
    out.link = docLinkOf(location, fromCodePath, dependency.to, dependency.toSymbol, false);
  }
  if (dependency.symbols !== undefined) {
    out.symbols = [...dependency.symbols];
  }
  return out;
}

function mapStoredReExport(reExport: StoredReExport): ReExport {
  const out: ReExport = {
    name: reExport.name,
    flags: [...reExport.flags]
  };
  if (reExport.slug !== undefined) out.slug = reExport.slug;
  if (reExport.from !== undefined) {
    out.from = { label: reExport.from.label, link: reExport.from.link };
  }
  return out;
}

/**
 * Converts a decoded {@link StoredFile} back into a structured {@link LiveDoc} under `location`.
 *
 * Maps every metadata, entry, symbol, opening, contract, type reference, dependency,
 * unread-lines, left-unlinked, `Cited By`, and re-export field 1:1. Relative Markdown links
 * for dependencies and type references are derived deterministically via {@link docLinkOf}.
 */
export function storedFileToLiveDoc(file: StoredFile, location: Location): LiveDoc {
  const doc: LiveDoc = {
    codePath: file.codePath,
    layer: file.layer,
    entries: file.entries.map(mapStoredEntry),
    authored: file.authored,
    symbols: file.symbols.map((symbol) => mapStoredSymbol(symbol, location, file.codePath)),
    dependencies: file.dependencies.map((dependency) => mapStoredDependency(dependency, location, file.codePath))
  };

  if (file.archetype !== undefined) doc.archetype = file.archetype;
  if (file.unreadLines !== undefined && file.unreadLines.length > 0) {
    doc.unreadLines = file.unreadLines.map((span) => ({ from: span.from, to: span.to }));
    if (file.unreadWhole === true) doc.unreadWhole = true;
  }
  if (file.fileBytes !== undefined) doc.fileBytes = file.fileBytes;
  if (file.description !== undefined && file.description.trim() !== "") doc.description = file.description;
  if (file.generatedAt !== undefined) doc.generatedAt = file.generatedAt;
  if (file.leftUnlinked !== undefined && file.leftUnlinked.length > 0) {
    doc.leftUnlinked = file.leftUnlinked.map((group) => ({ reason: group.reason, names: [...group.names] }));
  }
  if (file.citedBy !== undefined && file.citedBy.length > 0) {
    const citedBy: CitedBy[] = file.citedBy.map((item) => ({ label: item.label, link: item.link }));
    doc.citedBy = citedBy;
  }
  if (file.reExports !== undefined && file.reExports.length > 0) {
    doc.reExports = file.reExports.map(mapStoredReExport);
  }

  return doc;
}

/**
 * Renders a {@link StoredFile} into canonical Live Doc Markdown and verifies round-trip
 * readability through {@link parseLiveDoc}.
 *
 * @throws Error if the rendered Markdown fails the Live Doc grammar's own reader.
 */
export function renderStoredFileMarkdown(file: StoredFile, location: Location): string {
  const rendered = renderLiveDoc(storedFileToLiveDoc(file, location));
  try {
    parseLiveDoc(rendered);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`rendered Live Doc for ${file.codePath} failed grammar verification: ${detail}`, { cause: error });
  }
  return rendered;
}

/**
 * Validates an export {@link Location} against Section 4.1 constraints (non-empty location,
 * valid folder/extension characters, and zero collisions between exported document paths and
 * scanned file paths).
 *
 * Returns a human-readable refusal message when invalid, or `undefined` when valid.
 */
export function validateExportLocation(location: Location, codePaths?: readonly string[]): string | undefined {
  if (location.root !== "") {
    const hazard = pathHazard(location.root);
    if (hazard !== undefined) return `invalid --root ${JSON.stringify(location.root)}: ${hazard}`;
  }
  if (location.baseLayer !== "") {
    const hazard = pathHazard(location.baseLayer);
    if (hazard !== undefined) return `invalid --base-layer ${JSON.stringify(location.baseLayer)}: ${hazard}`;
  }
  const extCtrl = controlHazard(location.extension);
  if (extCtrl !== undefined) {
    return `invalid --extension ${JSON.stringify(location.extension)}: ${extCtrl}`;
  }
  if (location.extension.includes("/") || location.extension.includes("\\") || location.extension.includes(":")) {
    return `invalid --extension ${JSON.stringify(location.extension)}: must not contain /, \\, or :`;
  }
  if (location.extension.endsWith(" ") || location.extension.endsWith(".")) {
    return `invalid --extension ${JSON.stringify(location.extension)}: must not end with a space or dot`;
  }
  if (location.root === "" && location.baseLayer === "" && location.extension === "") {
    return "export location cannot leave root, baseLayer, and extension all empty";
  }
  if (codePaths !== undefined) {
    const scanned = new Set(codePaths);
    for (const codePath of codePaths) {
      const docPath = docPathOf(location, codePath);
      if (scanned.has(docPath)) {
        return `document path ${JSON.stringify(docPath)} of ${JSON.stringify(codePath)} collides with a scanned file`;
      }
    }
  }
  return undefined;
}

/**
 * Verifies every derived document path for `codePaths` under `location` against Section 9
 * filesystem safety guarantees before any file is written to disk.
 *
 * Refuses:
 * 1. Empty, absolute, backslash, `.`/`..`, empty-segment, NUL, C0, DEL, or bidi-control paths.
 * 2. Any segment containing `:` (NTFS alternate data streams / drive letters).
 * 3. Any segment ending with a trailing space or trailing dot (silently stripped on Windows).
 * 4. Any segment matching a Windows reserved device name (`CON`, `PRN`, `AUX`, `NUL`,
 *    `COM1`..`COM9`, `LPT1`..`LPT9`, bare or before the first dot).
 * 5. Case-insensitive collisions (`.toLowerCase()`, Windows/macOS).
 * 6. Unicode canonical normalization collisions (`.normalize("NFC")` / `.normalize("NFD")`
 *    and combined normalization + case folding, macOS APFS/HFS+).
 * 7. File-vs-directory prefix collisions (e.g. `a` and `a/b` when extension is empty).
 */
export function checkExportPaths(codePaths: readonly string[], location: Location): ExportPathCheckResult {
  const docPaths: ExportPathEntry[] = [];
  const issues: ExportPathIssue[] = [];

  const seenExact = new Map<string, ExportPathEntry>();
  const seenCase = new Map<string, ExportPathEntry>();
  const seenNfc = new Map<string, ExportPathEntry>();
  const seenNfd = new Map<string, ExportPathEntry>();
  const seenNormalizedCase = new Map<string, ExportPathEntry>();
  const validEntries: ExportPathEntry[] = [];

  for (const codePath of codePaths) {
    if (codePath.length === 0) {
      issues.push({ codePath, docPath: "", reason: "scanned codePath is empty" });
      continue;
    }
    const docPath = docPathOf(location, codePath);
    const hazard = pathHazard(docPath);
    if (hazard !== undefined) {
      issues.push({ codePath, docPath, reason: hazard });
      continue;
    }

    const entry: ExportPathEntry = { codePath, docPath };

    const exactPrev = seenExact.get(docPath);
    if (exactPrev !== undefined) {
      issues.push({
        codePath,
        docPath,
        reason: `duplicate document path (already mapped from ${JSON.stringify(exactPrev.codePath)})`
      });
      continue;
    }

    const folded = docPath.toLowerCase();
    const casePrev = seenCase.get(folded);
    if (casePrev !== undefined) {
      issues.push({
        codePath,
        docPath,
        reason: `collides case-insensitively with ${JSON.stringify(casePrev.docPath)}`
      });
      continue;
    }

    const nfc = docPath.normalize("NFC");
    const nfcPrev = seenNfc.get(nfc);
    if (nfcPrev !== undefined) {
      issues.push({
        codePath,
        docPath,
        reason: `collides under Unicode NFC normalization with ${JSON.stringify(nfcPrev.docPath)}`
      });
      continue;
    }

    const nfd = docPath.normalize("NFD");
    const nfdPrev = seenNfd.get(nfd);
    if (nfdPrev !== undefined) {
      issues.push({
        codePath,
        docPath,
        reason: `collides under Unicode NFD normalization with ${JSON.stringify(nfdPrev.docPath)}`
      });
      continue;
    }

    const normalizedFolded = nfc.toLowerCase();
    const normCasePrev = seenNormalizedCase.get(normalizedFolded);
    if (normCasePrev !== undefined) {
      issues.push({
        codePath,
        docPath,
        reason: `collides under Unicode normalization and case folding with ${JSON.stringify(normCasePrev.docPath)}`
      });
      continue;
    }

    seenExact.set(docPath, entry);
    seenCase.set(folded, entry);
    seenNfc.set(nfc, entry);
    seenNfd.set(nfd, entry);
    seenNormalizedCase.set(normalizedFolded, entry);
    validEntries.push(entry);
    docPaths.push(entry);
  }

  // Also refuse file-vs-directory prefix collisions (e.g. `docs/a` vs `docs/a/b` when extension is empty).
  const dirPrefixes = new Map<string, ExportPathEntry>();
  for (const entry of validEntries) {
    const segments = entry.docPath.split("/");
    for (let i = 1; i < segments.length; i += 1) {
      const prefixKey = segments.slice(0, i).join("/").normalize("NFC").toLowerCase();
      if (!dirPrefixes.has(prefixKey)) {
        dirPrefixes.set(prefixKey, entry);
      }
    }
  }
  for (const entry of validEntries) {
    const fileKey = entry.docPath.normalize("NFC").toLowerCase();
    const child = dirPrefixes.get(fileKey);
    if (child !== undefined) {
      issues.push({
        codePath: entry.codePath,
        docPath: entry.docPath,
        reason: `collides with directory prefix of ${JSON.stringify(child.docPath)}`
      });
    }
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }
  return { ok: true, docPaths };
}
