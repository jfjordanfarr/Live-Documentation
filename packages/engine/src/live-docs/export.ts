/**
 * Exports canonical stored-form files (`@live-documentation/stored-form`) into
 * Live Doc Markdown on demand and validates export locations and output paths
 * against cross-platform filesystem hazards before anything is written to disk.
 *
 * Imports no `node:*` modules so the CLI (`export-markdown.ts`), the generator,
 * and the browser Explorer all share one Markdown exporter.
 */

import type {
  GraphFile,
  GraphSymbol,
  StoredDependency,
  StoredEntry,
  StoredFile,
  StoredPart,
  StoredReExport,
  StoredReference,
  StoredSymbol,
  StoredType
} from "@live-documentation/stored-form";

import {
  documentationReferenceLine,
  encodeLinkPath,
  linked,
  LINKS_SECTION,
  name,
  parseLiveDoc,
  readDocumentationReference,
  renderLiveDoc,
  type CitedBy,
  type Dependency,
  type Entry,
  type LiveDoc,
  type ReExport,
  type ReferenceLine,
  type SymbolBlock,
  type TypeRef
} from "./document";
import { resolveDocLink, type ExportLocation } from "./graph";

/** Mapping from a scanned source path to its validated exported document path. */
export interface ExportPathEntry {
  /** Canonical workspace-relative path of the scanned file. */
  codePath: string;
  /** Validated relative document path under the export location. */
  docPath: string;
}

/** One path-safety violation discovered before writing exported Live Docs to disk. */
export interface ExportPathIssue {
  /** Canonical workspace-relative path of the offending scanned file. */
  codePath: string;
  /** Derived document path that failed validation. */
  docPath: string;
  /** Human-readable explanation of the filesystem-safety violation. */
  reason: string;
}

/** Outcome of checking a batch of export paths against cross-platform disk-safety guarantees. */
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

/** Checks one relative path segment against cross-platform filesystem hazards. */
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

/** Checks a plain relative path (or non-empty folder) for cross-platform safety hazards. */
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

/** Where a file's exported Markdown document sits under `location`. */
export function docPathOf(location: ExportLocation, codePath: string): string {
  const root = location.root.replace(/^\/+|\/+$/gu, "");
  return root !== "" ? `${root}/${codePath}${location.extension}` : `${codePath}${location.extension}`;
}

/** Computes a POSIX relative Markdown link from a file at `fromPath` to a file at `toPath`. */
function relativePosixLink(fromPath: string, toPath: string, anchor?: string): string {
  const fromSlash = fromPath.lastIndexOf("/");
  const fromParts = fromSlash === -1 ? [] : fromPath.slice(0, fromSlash).split("/");
  const toParts = toPath.split("/");
  let common = 0;
  while (common < fromParts.length && common < toParts.length - 1 && fromParts[common] === toParts[common]) {
    common += 1;
  }
  const up = fromParts.length - common;
  const tail = toParts.slice(common).join("/");
  const relative = up > 0 ? `${"../".repeat(up)}${tail}` : `./${tail}`;
  const encoded = encodeLinkPath(relative);
  return anchor !== undefined ? `${encoded}#${anchor}` : encoded;
}

/**
 * Derives the deterministic relative Markdown link from `fromCodePath`'s exported doc
 * to `toCodePath`'s exported doc (and optional symbol anchor `toSymbol`) under `location`.
 */
export function docLinkOf(
  location: ExportLocation,
  fromCodePath: string,
  toCodePath: string,
  toSymbol?: string,
  bareSelf = false
): string {
  if (bareSelf && toCodePath === fromCodePath && toSymbol !== undefined) return `#${toSymbol}`;
  return relativePosixLink(docPathOf(location, fromCodePath), docPathOf(location, toCodePath), toSymbol);
}

/**
 * Derives the relative Markdown link from `fromCodePath`'s exported doc back to a workspace
 * file at `toWorkspacePath` (for `Source:` links and `Cited By` links).
 */
export function workspaceLinkOf(
  location: ExportLocation,
  fromCodePath: string,
  toWorkspacePath: string,
  anchor?: string
): string {
  return relativePosixLink(docPathOf(location, fromCodePath), toWorkspacePath, anchor);
}

function mapStoredType(type: StoredType, location: ExportLocation, fromCodePath: string): TypeRef {
  const out: TypeRef = { name: type.name };
  if (type.to !== undefined) {
    out.link = docLinkOf(location, fromCodePath, type.to, type.toSymbol, true);
  }
  if (type.array === true) out.array = true;
  if (type.promise === true) out.promise = true;
  return out;
}

function mapStoredReference(reference: StoredReference, location: ExportLocation, fromCodePath: string): ReferenceLine {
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

function exportLinksSection(
  section: { title: string; body: readonly string[] },
  location: ExportLocation,
  fromCodePath: string
): { title: string; body: string[] } {
  if (section.title !== LINKS_SECTION) {
    return { title: section.title, body: [...section.body] };
  }
  return {
    title: section.title,
    body: section.body.map((line) => {
      const reference = readDocumentationReference(line);
      if (!reference?.link || reference.link.startsWith("#")) return line;
      const targetCodePath = resolveDocLink(fromCodePath, reference.link);
      if (!targetCodePath) return line;
      const hash = reference.link.indexOf("#");
      const anchor = hash === -1 ? undefined : reference.link.slice(hash + 1) || undefined;
      return documentationReferenceLine({
        ...reference,
        link: docLinkOf(location, fromCodePath, targetCodePath, anchor, true)
      });
    })
  };
}

/** The `#####` section of a symbol that lists what it is made of. */
const MADE_OF_SECTION = "Made Of";

/** The word a part's line begins with, where the part is not simply a thing its holder has. */
const PART_WORDS: Readonly<Record<NonNullable<StoredPart["role"]>, string>> = { takes: "takes ", gives: "gives ", choice: "one of ", does: "does " };

/** What a symbol is made of, a line for each part and the parts of a type written on the spot beneath it, each type linked to what declares it. */
function partLines(parts: readonly StoredPart[], location: ExportLocation, fromCodePath: string, indent = ""): string[] {
  return parts.flatMap((part) => {
    const title = part.name === "" ? "" : part.symbol === undefined ? name(part.name) : linked(part.name, `#${part.symbol}`);
    const type = part.type === undefined ? "" : `${title ? ": " : ""}${name(part.type)}`;
    const marks = [...(part.optional ? ["optional"] : []), ...(part.many ? ["many"] : [])];
    const leads = (part.types ?? []).map((target) => target.to === undefined ? name(target.name) : linked(target.name, docLinkOf(location, fromCodePath, target.to, target.toSymbol, true)));
    const said = [`${title}${type}`, marks.length > 0 ? `(${marks.join(", ")})` : ""].filter(Boolean).join(" ");
    const leading = leads.length > 0 ? `${said ? ", of " : ""}${leads.join(", ")}` : "";
    const line = `${part.role ? PART_WORDS[part.role] : ""}${said}${leading}${part.summary ? ` — ${part.summary}` : ""}`;
    return [`${indent}- ${line.trimEnd()}`, ...partLines(part.parts ?? [], location, fromCodePath, `${indent}  `)];
  });
}

function mapStoredSymbol(symbol: StoredSymbol | GraphSymbol, location: ExportLocation, fromCodePath: string): SymbolBlock {
  const out: SymbolBlock = {
    name: symbol.name,
    kind: symbol.kind,
    flags: [...symbol.flags],
    references: symbol.references.map((reference) => mapStoredReference(reference, location, fromCodePath)),
    sections: [
      ...symbol.sections.map((section) => exportLinksSection(section, location, fromCodePath)),
      ...(symbol.parts ? [{ title: MADE_OF_SECTION, body: partLines(symbol.parts, location, fromCodePath) }] : [])
    ]
  };
  if (symbol.slug !== undefined) out.slug = symbol.slug;
  if (symbol.sourceLine !== undefined) {
    out.source = { path: workspaceLinkOf(location, fromCodePath, fromCodePath), line: symbol.sourceLine };
  }
  if (symbol.openings !== undefined && symbol.openings.length > 0) {
    out.openings = symbol.openings.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  if (symbol.contracts !== undefined && symbol.contracts.length > 0) {
    out.contracts = symbol.contracts.map((binding) => ({ name: binding.name, kind: binding.kind }));
  }
  if (symbol.owner !== undefined) out.owner = symbol.owner;
  if (symbol.reducedParameters !== undefined) out.reducedParameters = symbol.reducedParameters;
  return out;
}

function mapStoredEntry(entry: StoredEntry, location: ExportLocation, fromCodePath: string): Entry {
  const out: Entry = { reason: entry.reason };
  if (entry.symbol !== undefined) {
    out.symbol = entry.symbol.slug !== undefined
      ? { name: entry.symbol.name, link: `#${entry.symbol.slug}` }
      : { name: entry.symbol.name };
  }
  if (entry.command !== undefined) out.command = entry.command;
  if (entry.declarer !== undefined) {
    out.declarer = {
      label: entry.declarer,
      link: docLinkOf(location, fromCodePath, entry.declarer, undefined, false)
    };
  }
  return out;
}

function mapStoredDependency(dependency: StoredDependency, location: ExportLocation, fromCodePath: string, names?: ReadonlyMap<string | undefined, string>): Dependency {
  const out: Dependency = {
    label: dependency.label,
    qualifiers: [...dependency.qualifiers]
  };
  if (dependency.from !== undefined) {
    out.from = { name: names?.get(dependency.from) ?? dependency.from, slug: dependency.from };
  }
  if (dependency.to !== undefined) {
    out.link = docLinkOf(location, fromCodePath, dependency.to, dependency.toSymbol, false);
  }
  if (dependency.symbols !== undefined) {
    out.symbols = [...dependency.symbols];
  }
  return out;
}

function mapStoredReExport(reExport: StoredReExport, location: ExportLocation, fromCodePath: string): ReExport {
  const out: ReExport = {
    name: reExport.name,
    flags: [...reExport.flags]
  };
  if (reExport.slug !== undefined) out.slug = reExport.slug;
  if (reExport.from !== undefined) {
    out.from = {
      label: reExport.from.label,
      link: docLinkOf(location, fromCodePath, reExport.from.to, reExport.from.toSymbol, false)
    };
  }
  return out;
}

/**
 * Converts a canonical {@link StoredFile} or {@link GraphFile} into a structured
 * {@link LiveDoc} under `location`.
 *
 * Maps every metadata, entry, symbol, opening, contract, type reference, dependency,
 * documentation link, unread-lines, left-unlinked, `Cited By`, and re-export field 1:1.
 * Relative Markdown links are derived deterministically from canonical paths via
 * {@link docLinkOf} and {@link workspaceLinkOf}.
 */
export function storedFileToLiveDoc(file: StoredFile | GraphFile, location: ExportLocation = { root: "", extension: ".md" }): LiveDoc {
  const symbols = file.symbols.map((symbol) => mapStoredSymbol(symbol, location, file.codePath));
  const names = file.dependencies.some(dep => dep.from) ? new Map(symbols.map(symbol => [symbol.slug, symbol.name])) : undefined;
  const doc: LiveDoc = {
    codePath: file.codePath,
    layer: 4,
    entries: file.entries.map((entry) => mapStoredEntry(entry, location, file.codePath)),
    authored: file.authored,
    symbols,
    dependencies: file.dependencies.map((dependency) => mapStoredDependency(dependency, location, file.codePath, names))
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
    const citedBy: CitedBy[] = file.citedBy.map((documentPath) => ({
      label: documentPath,
      link: workspaceLinkOf(location, file.codePath, documentPath)
    }));
    doc.citedBy = citedBy;
  }
  if (file.reExports !== undefined && file.reExports.length > 0) {
    doc.reExports = file.reExports.map((entry) => mapStoredReExport(entry, location, file.codePath));
  }

  return doc;
}

/**
 * Renders a canonical {@link StoredFile} or {@link GraphFile} into Live Doc Markdown
 * and verifies round-trip readability through {@link parseLiveDoc}.
 *
 * @throws Error if the rendered Markdown fails the Live Doc grammar's own reader.
 */
export function renderStoredFileMarkdown(
  file: StoredFile | GraphFile,
  location: ExportLocation = { root: "", extension: ".md" }
): string {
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
 * Validates an export {@link ExportLocation} (non-empty location, valid folder/extension
 * characters, and zero collisions between exported document paths and scanned file paths).
 *
 * Returns a human-readable refusal message when invalid, or `undefined` when valid.
 */
export function validateExportLocation(location: ExportLocation, codePaths?: readonly string[]): string | undefined {
  if (location.root !== "") {
    const hazard = pathHazard(location.root);
    if (hazard !== undefined) return `invalid root ${JSON.stringify(location.root)}: ${hazard}`;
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
  if (location.root === "" && location.extension === "") {
    return "export location cannot leave both root and extension empty";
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
 * Verifies every derived document path for `codePaths` under `location` against cross-platform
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
export function checkExportPaths(codePaths: readonly string[], location: ExportLocation): ExportPathCheckResult {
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
