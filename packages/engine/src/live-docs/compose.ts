/**
 * From analysis to canonical scan facts: the resolution step of generation.
 *
 * @remarks
 * A source file's analysis names symbols and dependencies. Composing turns
 * them into canonical stored-form facts: headings with unique anchors, direct
 * workspace-relative target paths for types, dependencies, entries, re-exports,
 * and documentation references, plus normalized documentation prose.
 *
 * @module
 */

import { MAX_PART_DEPTH } from "@live-documentation/stored-form";
import type {
  StoredDependency,
  StoredDocumentation,
  StoredEntry,
  StoredReExport,
  StoredPart,
  StoredReference,
  StoredSymbol,
  StoredType
} from "@live-documentation/stored-form";

import type { LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { getSyntaxByPath } from "../languages";
import { compareText } from "../tooling/compareText";
import path from "../tooling/enginePath";
import { slug } from "../tooling/githubSlugger";
import { isReducedParameterList } from "./address";
import { matchesPathPattern } from "./archetype";
import { RESERVED_HEADING_NAMES } from "./coreConstants";
import type {
  DeclaredBy,
  DependencyEntry,
  PublicSymbolEntry,
  PublicSymbolHeadingInfo,
  ReExportedSymbolInfo,
  ResolvedSymbolLocation,
  SourceAnalysisResult,
  SourceNotice,
  SymbolDocumentationTarget,
  SymbolPart,
  TypeReference,
  WorkspaceSymbolIndex
} from "./coreTypes";
import {
  createSymbolSlug,
  toModuleLabel,
  displayDependencyKey,
  createProximityAwareComparator
} from "./coreUtils";
import { documentationReferenceLine, LINKS_SECTION, symbolName, type DocSection, type LeftUnlinked } from "./document";
import { codeRelativeLink } from "./graph";
import { LEFT_OUT_QUALIFIER } from "./leftOutPaths";
import { MANIFEST_KINDS, OPENING_KINDS, isToolingFile } from "./openings";

// ============================================================================
// Public Symbol Heading Computation
// ============================================================================

function normalizeSymbolNameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Computes display names and slugs for public symbol headings.
 *
 * @remarks
 * Handles disambiguation when multiple symbols share the same name,
 * and ensures slugs are unique within the document.
 *
 * @param symbols - Array of public symbol entries to process
 * @returns Array of heading info with display names and slugs
 */
export function computePublicSymbolHeadingInfo(symbols: PublicSymbolEntry[]): PublicSymbolHeadingInfo[] {
  const infos: PublicSymbolHeadingInfo[] = [];
  const nameCounts = new Map<string, number>();
  const nameKindCounts = new Map<string, number>();
  const slugCounts = new Map<string, number>();
  const slugKindCounts = new Map<string, number>();

  for (const symbol of symbols) {
    const normalizedNameKey = normalizeSymbolNameKey(symbol.name);
    const kindLabel = symbol.kind ?? "symbol";
    const nameKindKey = `${normalizedNameKey}::${kindLabel}`;

    nameCounts.set(normalizedNameKey, (nameCounts.get(normalizedNameKey) ?? 0) + 1);
    nameKindCounts.set(nameKindKey, (nameKindCounts.get(nameKindKey) ?? 0) + 1);

    const slugValue = createSymbolSlug(symbol.name);
    const slugKindKey = `${slugValue}::${kindLabel}`;
    slugCounts.set(slugValue, (slugCounts.get(slugValue) ?? 0) + 1);
    slugKindCounts.set(slugKindKey, (slugKindCounts.get(slugKindKey) ?? 0) + 1);
  }

  const kindOccurrences = new Map<string, number>();

  for (const symbol of symbols) {
    const normalizedNameKey = normalizeSymbolNameKey(symbol.name);
    const kindLabel = symbol.kind ?? "symbol";
    const nameKindKey = `${normalizedNameKey}::${kindLabel}`;
    const initialSlug = createSymbolSlug(symbol.name);
    const slugKindKey = `${initialSlug}::${kindLabel}`;

    let occurrence = 0;
    let occurrenceKey: string | undefined;

    const duplicateNameCount = nameCounts.get(normalizedNameKey) ?? 0;
    const duplicateKindCount = nameKindCounts.get(nameKindKey) ?? 0;
    const slugCollisionCount = slugCounts.get(initialSlug) ?? 0;
    const slugKindCollisionCount = slugKindCounts.get(slugKindKey) ?? 0;
    const normalizedName = normalizedNameKey;
    const isReservedHeadingName = RESERVED_HEADING_NAMES.has(normalizedName);
    const baseSlug = initialSlug;

    const shouldDisambiguateByName = duplicateNameCount > 1;
    const shouldDisambiguateBySlug = !shouldDisambiguateByName && slugCollisionCount > 1;

    if (shouldDisambiguateByName) {
      occurrenceKey = nameKindKey;
    } else if (shouldDisambiguateBySlug) {
      occurrenceKey = slugKindKey;
    }

    if (occurrenceKey) {
      occurrence = (kindOccurrences.get(occurrenceKey) ?? 0) + 1;
      kindOccurrences.set(occurrenceKey, occurrence);
    }

    // What the heading adds to the name in parentheses, where two symbols share one name or anchor or the name is reserved.
    let suffix: string | undefined;
    if (shouldDisambiguateByName || shouldDisambiguateBySlug) {
      const kindSpecificCount = shouldDisambiguateByName ? duplicateKindCount : slugKindCollisionCount;
      if (kindSpecificCount === 1 && symbol.kind) {
        suffix = symbol.kind;
      } else {
        const labelBase = symbol.kind ? `${symbol.kind} overload` : "variant";
        const ordinal = occurrence > 0 ? occurrence : 1;
        suffix = `${labelBase} ${ordinal}`;
      }
    } else if (isReservedHeadingName || symbolName(symbol) !== symbol.name) {
      // A reserved name, and a name that itself ends in a parenthesised word, which a reader of the heading would take
      // for a suffix: `build (prod)` is written `build (prod) (key)`, so that the heading's name is `build (prod)`.
      suffix = symbol.kind ?? "symbol";
    }
    const displayName = suffix === undefined ? symbol.name : `${symbol.name} (${suffix})`;

    // A reserved name keeps the anchor of its bare name. A disambiguated one is anchored by its bare name's anchor and
    // the suffix, which for a name the slug keeps is the anchor of the name it displays, and for a name of punctuation
    // only keeps its code points, so that adding `$` never changes the anchor of `$$`.
    const disambiguated = shouldDisambiguateByName || shouldDisambiguateBySlug;
    const resolvedSlug = suffix === undefined || !disambiguated ? baseSlug : `${baseSlug}-${slug(`\`${suffix}\``)}`;
    infos.push({
      symbol,
      displayName,
      slug: resolvedSlug
    });
  }

  ensureUniqueSymbolSlugs(infos);

  return infos;
}

function ensureUniqueSymbolSlugs(headings: { slug: string }[]): void {
  const used = new Set<string>();
  const suffixCounts = new Map<string, number>();

  for (const heading of headings) {
    const baseSlug = heading.slug;
    const normalizedBase = baseSlug.toLowerCase();
    if (!used.has(normalizedBase)) {
      used.add(normalizedBase);
      continue;
    }

    let suffix = suffixCounts.get(baseSlug) ?? 0;
    let candidate: string;
    do {
      suffix += 1;
      candidate = `${baseSlug}-${suffix}`;
    } while (used.has(candidate.toLowerCase()));

    suffixCounts.set(baseSlug, suffix);
    heading.slug = candidate;
    used.add(candidate.toLowerCase());
  }
}

// ============================================================================
// Public Symbols
// ============================================================================

/**
 * Composes canonical {@link StoredSymbol} entries for a scanned file.
 *
 * @param args.headings - The symbols with their display names and anchors, from {@link computePublicSymbolHeadingInfo}.
 * @param args.sourceRelativePath - Workspace-relative source path, so same-file targets resolve cleanly.
 * @param args.symbolIndex - The workspace symbol index that resolves a type name to its declaring file and anchor.
 * @param args.dependencies - The known module providers for imported signature types.
 */
export function composeSymbolBlocks(args: {
  headings: PublicSymbolHeadingInfo[];
  sourceRelativePath: string;
  symbolIndex?: WorkspaceSymbolIndex;
  dependencies?: readonly DependencyEntry[];
}): StoredSymbol[] {
  // What tells two symbols of one name apart is kept only where two share a name, compared with its case: `Main` and
  // `main` are two names. Everywhere else a symbol's name is its whole address and nothing more is written of it.
  const named = new Map<string, number>();
  for (const info of args.headings) named.set(info.symbol.name, (named.get(info.symbol.name) ?? 0) + 1);
  const anchorOf = new Map<string, string>();
  for (const { slug, symbol } of args.headings) {
    const key = rowKey(symbol.name, symbol.location?.line);
    if (slug && !anchorOf.has(key)) anchorOf.set(key, slug);
  }
  return args.headings.map((info) => {
    const symbol = info.symbol;
    const shared = (named.get(symbol.name) ?? 0) > 1;
    const owner = shared ? ownerOf(symbol) : undefined;
    // The last guard: whatever a reader handed on, only names and shape are written (`isReducedParameterList`).
    const reducedParameters = shared && symbol.reducedParameters !== undefined && isReducedParameterList(symbol.reducedParameters) ? symbol.reducedParameters : undefined;
    const flags: string[] = [];
    if (symbol.isDefault) {
      flags.push("default");
    }
    if (symbol.isTypeOnly) {
      flags.push("type-only");
    }
    const { sections, documentation } = composeDocSections(symbol, args.sourceRelativePath, (target) => documentationTarget(target, args));
    const block: StoredSymbol = {
      name: info.displayName,
      ...(info.slug ? { slug: info.slug } : {}),
      kind: symbol.kind ? symbol.kind : "symbol",
      flags,
      ...(symbol.location && symbol.location.line >= 1 ? { sourceLine: symbol.location.line } : {}),
      ...(symbol.openings && symbol.openings.length > 0 ? { openings: symbol.openings.map((binding) => ({ name: binding.name, kind: binding.kind })) } : {}),
      ...(symbol.contracts && symbol.contracts.length > 0 ? { contracts: symbol.contracts.map((binding) => ({ name: binding.name, kind: binding.kind })) } : {}),
      ...(owner ? { owner } : {}),
      ...(reducedParameters !== undefined ? { reducedParameters } : {}),
      ...(symbol.parts && symbol.parts.length > 0 ? { parts: symbol.parts.map((part) => composePart(part, { ...args, anchorOf }, 0)) } : {}),
      references: composeReferences(symbol.typeReferences, args),
      sections,
      documentation
    };
    return block;
  });
}

/** A symbol's name and line, by which a part finds the symbol of its own file that it is. */
function rowKey(name: string, line: number | undefined): string {
  return `${name}\u0000${line ?? ""}`;
}

/**
 * One part as the scan keeps it: its type's words where they are names and shape only, whatever a reader handed on
 * (`isReducedParameterList`), the types it names that a file of the scan declares, and its own symbol's anchor where it
 * has one. Lists in lists in a JSON file can nest without end: below `MAX_PART_DEPTH` a part keeps its type alone.
 */
function composePart(part: SymbolPart, args: Parameters<typeof composeSymbolBlocks>[0] & { anchorOf: ReadonlyMap<string, string> }, depth: number): StoredPart {
  const types = (part.references ?? []).map((reference) => composeTypeRef({ ...reference, isArrayElement: undefined, isPromiseResolution: undefined }, args)).filter((type) => type.to !== undefined);
  const own = part.symbol && args.anchorOf.get(rowKey(part.symbol.name, part.symbol.line));
  return {
    name: part.name,
    ...(part.role ? { role: part.role } : {}),
    ...(part.type && isReducedParameterList(part.type) ? { type: part.type } : {}),
    ...(part.many ? { many: true } : {}),
    ...(part.optional ? { optional: true } : {}),
    ...(types.length > 0 ? { types } : {}),
    ...(own ? { symbol: own } : {}),
    ...(part.parts && part.parts.length > 0 && depth < MAX_PART_DEPTH ? { parts: part.parts.map((inner) => composePart(inner, args, depth + 1)) } : {}),
    ...(part.summary ? { summary: part.summary } : {})
  };
}

/**
 * What holds a symbol inside its file: the reader's word where it gives one (an empty one says nothing holds it),
 * else the part of its qualified name before its own name, as the Go, Rust, Python and C++ readers hand it on
 * (`Record.new`, `Inventory.count`). A holder is names only: one that holds a control or direction character, or is
 * longer than a path may sensibly be, is not kept.
 */
function ownerOf(symbol: PublicSymbolEntry): string | undefined {
  const suffix = `.${symbol.name}`;
  const owner = symbol.owner ?? (symbol.qualifiedName?.endsWith(suffix) ? symbol.qualifiedName.slice(0, -suffix.length) : undefined);
  return owner && owner.length <= MAX_OWNER && OWNER.test(owner) ? owner : undefined;
}

/** The longest holder kept. */
const MAX_OWNER = 200;
/** A holder is the names of declarations and the marks that join them: `Outer.Inner`, `ns::Type`, `Stack<T>`. */
const OWNER = /^[\p{ID_Continue}$.:<>,-]+$/u;

// ============================================================================
// Type References
// ============================================================================

/** What belongs to a type, or runs: no type's name leads to one, though it stand beside it (`Context`, a method, and the `context.Context` it gives back). */
const PARTS_OF_A_TYPE: ReadonlySet<string> = new Set(["constructor", "event", "field", "method", "property", "variant"]);
/** What a value is declared as. */
const VALUE_KINDS: ReadonlySet<string> = new Set(["const", "constant", "function", "let", "static", "var", "variable"]);
/** The languages where a type may be kept in a variable or made by a function, so that its name is the value's. */
const TYPES_ARE_VALUES: ReadonlySet<string> = new Set(["javascript", "python", "ruby", "typescript"]);

/** Whether a type's name can mean the symbol declared at a location, by what the symbol is declared as. */
function canBeAType(location: ResolvedSymbolLocation): boolean {
  if (PARTS_OF_A_TYPE.has(location.kind)) return false;
  return !VALUE_KINDS.has(location.kind) || TYPES_ARE_VALUES.has(languageOf(location.sourcePath));
}

/**
 * The declaration a type name leads to where its reader did not say which one it is.
 *
 * @remarks
 * A type the file itself declares resolves within the file, whatever other files declare under the same name.
 * Otherwise only a file the reader found this one using, by that name where it says which names, can answer: a
 * namesake elsewhere in the workspace is not what `testing.T` or `Optional` means (2026-12-22; before, the nearest
 * file of the language that declared the name answered). Among those, one that declares the type wins over a barrel
 * that only re-exports it, then the file closest to the one being composed.
 */
function resolveTypeTarget(
  typeName: string,
  index: WorkspaceSymbolIndex,
  currentSourcePath: string,
  dependencies: readonly DependencyEntry[]
): ResolvedSymbolLocation | undefined {
  const locations = (index.get(typeName) ?? []).filter(canBeAType);
  const here = locations.filter((loc) => loc.sourcePath === currentSourcePath);
  const declaredHere = here.find((loc) => !loc.isReExport);
  if (declaredHere) {
    return declaredHere;
  }

  const language = languageOf(currentSourcePath);
  const used = (sourcePath: string): boolean =>
    dependencies.some((entry) => entry.resolvedPath === sourcePath && (entry.symbols.length === 0 || entry.symbols.includes(typeName)));
  const elsewhere = locations
    // A classic script's global is a value of the page, named only by scripts (`classicScripts.ts`), never a type.
    .filter((loc) => loc.sourcePath !== currentSourcePath && languageOf(loc.sourcePath) === language && !loc.isGlobal && used(loc.sourcePath))
    .sort(compareDeclarationsFirst(currentSourcePath));
  return elsewhere[0] ?? here[0];
}

/** A type the file itself declares: its own symbol when the file publishes it, else undefined, never a namesake elsewhere. */
function resolveLocalType(typeName: string, index: WorkspaceSymbolIndex, currentSourcePath: string): ResolvedSymbolLocation | undefined {
  const root = typeName.split(".")[0];
  const own = (name: string): ResolvedSymbolLocation | undefined =>
    index.get(name)?.find((location) => location.sourcePath === currentSourcePath && !location.isReExport && canBeAType(location));
  return own(typeName) ?? own(root);
}

/** Resolve only recorded import/re-export providers; an unresolved import never falls back to a namesake. */
function resolveImportedType(
  binding: Extract<NonNullable<TypeReference["binding"]>, { kind: "import" }>,
  dependencies: readonly DependencyEntry[],
  index: WorkspaceSymbolIndex
): ResolvedSymbolLocation | undefined {
  const dependency = dependencies.find(entry => entry.specifier === binding.specifier && (entry.kind === "import" || entry.kind === "require"));
  if (!dependency?.resolvedPath) return undefined;
  const name = dependency.symbolTargets?.[binding.exportedName] ?? binding.exportedName;
  const at = (sourcePath: string, exportedName: string): ResolvedSymbolLocation | undefined => {
    const candidates = index.get(exportedName) ?? [];
    return candidates.filter(location => location.sourcePath === sourcePath && canBeAType(location))
      .sort((a, b) => Number(Boolean(a.isReExport)) - Number(Boolean(b.isReExport)))[0];
  };
  let location = at(dependency.resolvedPath, name);
  if (!location) return undefined;
  const visited = new Set<string>();
  // Each step is an explicit provider carried by the index, not a search for a declaration of the same name.
  while (location.reExport) {
    const provider = location.reExport;
    const key = JSON.stringify([provider.sourcePath, provider.exportedName]);
    if (visited.has(key)) break;
    visited.add(key);
    const declared = at(provider.sourcePath, provider.exportedName);
    if (!declared) break;
    location = declared;
  }
  return location;
}

/** Orders candidates: a file that declares the symbol before one that re-exports it, then by proximity. */
function compareDeclarationsFirst(currentSourcePath: string) {
  const byProximity = createProximityAwareComparator(currentSourcePath);
  return (a: ResolvedSymbolLocation, b: ResolvedSymbolLocation): number => {
    if (Boolean(a.isReExport) !== Boolean(b.isReExport)) {
      return a.isReExport ? 1 : -1;
    }
    return byProximity(a, b);
  };
}

/** The language a file is written in, by the registry, or its extension when the registry does not know it. */
function languageOf(sourcePath: string): string {
  return getSyntaxByPath(sourcePath)?.id ?? path.extname(sourcePath).toLowerCase();
}

function composeReferences(
  typeReferences: TypeReference[] | undefined,
  args: { sourceRelativePath: string; symbolIndex?: WorkspaceSymbolIndex; dependencies?: readonly DependencyEntry[] }
): StoredReference[] {
  if (!typeReferences || typeReferences.length === 0) {
    return [];
  }

  const compose = (refs: TypeReference[]): StoredType[] => {
    const types: StoredType[] = [];
    const seen = new Set<string>();
    for (const ref of refs) {
      const type = composeTypeRef(ref, args);
      const key = JSON.stringify(type);
      if (!seen.has(key)) {
        seen.add(key);
        types.push(type);
      }
    }
    return types;
  };

  const lines: StoredReference[] = [];
  const byRole = (role: TypeReference["role"]) => typeReferences.filter((ref) => ref.role === role);

  const returnTypes = byRole("return");
  if (returnTypes.length > 0) {
    lines.push({ role: "Returns", types: compose(returnTypes) });
  }

  const paramsByName = new Map<string, TypeReference[]>();
  for (const param of byRole("parameter")) {
    const name = param.parameterName ?? "_unnamed_";
    const existing = paramsByName.get(name) ?? [];
    existing.push(param);
    paramsByName.set(name, existing);
  }
  if (paramsByName.size > 0) {
    lines.push({
      role: "Parameters",
      parameters: Array.from(paramsByName.entries()).map(([name, refs]) => ({ name, types: compose(refs) }))
    });
  }

  const extendsTypes = byRole("extends");
  if (extendsTypes.length > 0) {
    lines.push({ role: "Extends", types: compose(extendsTypes) });
  }

  const implementsTypes = byRole("implements");
  if (implementsTypes.length > 0) {
    lines.push({ role: "Implements", types: compose(implementsTypes) });
  }

  const constraintTypes = byRole("generic-constraint");
  if (constraintTypes.length > 0) {
    lines.push({ role: "Constraints", types: compose(constraintTypes) });
  }

  return lines;
}

function composeTypeRef(
  ref: TypeReference,
  args: { sourceRelativePath: string; symbolIndex?: WorkspaceSymbolIndex; dependencies?: readonly DependencyEntry[] }
): StoredType {
  const type: StoredType = { name: ref.name };

  const location = args.symbolIndex && ref.binding?.kind !== "bound" && ref.binding?.kind !== "global"
    ? ref.binding?.kind === "import"
      ? resolveImportedType(ref.binding, args.dependencies ?? [], args.symbolIndex)
      : ref.binding?.kind === "local"
        ? resolveLocalType(ref.name, args.symbolIndex, args.sourceRelativePath)
        : resolveTypeTarget(ref.name, args.symbolIndex, args.sourceRelativePath, args.dependencies ?? [])
    : undefined;

  if (location) {
    type.to = location.sourcePath;
    if (location.anchor) {
      type.toSymbol = location.anchor;
    }
  }

  if (ref.isArrayElement) {
    type.array = true;
  }
  if (ref.isPromiseResolution) {
    type.promise = true;
  }
  return type;
}

// ============================================================================
// Symbol Documentation
// ============================================================================

/**
 * The canonical target of a documentation reference, as the reader resolved it: within this file when this file
 * declares it, else the file that does, each at the anchor of the symbol at the target's line (an overload's own), or
 * of the first of its name in that file. Undefined where no indexed file answers for the file and symbol.
 */
function documentationTarget(
  target: SymbolDocumentationTarget,
  args: { headings: PublicSymbolHeadingInfo[]; sourceRelativePath: string; symbolIndex?: WorkspaceSymbolIndex }
): { to: string; toSymbol?: string } | undefined {
  if (target.path === args.sourceRelativePath) {
    const named = args.headings.filter((info) => info.symbol.name === target.symbol);
    const heading = named.find((info) => info.symbol.location?.line === target.line) ?? named[0];
    return heading?.slug ? { to: args.sourceRelativePath, toSymbol: heading.slug } : undefined;
  }
  if (!args.symbolIndex) return undefined;
  const located = (args.symbolIndex.get(target.symbol) ?? []).filter((location) => location.sourcePath === target.path && !location.isReExport);
  const location = located.find((candidate) => candidate.line === target.line) ?? located[0];
  if (!location) return undefined;
  return location.anchor ? { to: location.sourcePath, toSymbol: location.anchor } : { to: location.sourcePath };
}

function composeDocSections(
  symbol: PublicSymbolEntry,
  sourceRelativePath: string,
  targetFor: (target: SymbolDocumentationTarget) => { to: string; toSymbol?: string } | undefined
): { sections: DocSection[]; documentation: StoredDocumentation[] } {
  const documentation = symbol.documentation;
  if (!documentation) {
    return { sections: [], documentation: [] };
  }

  const sections: DocSection[] = [];
  const docRefs: StoredDocumentation[] = [];
  const pushSection = (title: string, body: string[] | undefined): void => {
    // A section's body is lines: an item that spans several, a description of many lines, is split into them as
    // example code is, at a line or paragraph separator too, and blank lines at its end go, since a blank line followed
    // by the next heading ends a body. It is prose, so a lone surrogate, which no file can hold, and a control
    // character other than a tab, which would make git take the doc for a binary file, are each the U+FFFD that stands
    // for a character not shown; a name holding one is written so that it reads back (`document.ts`).
    const lines = (body ?? []).flatMap((line) => line.replace(PROSE_UNSHOWN, "\ufffd").split(/\r\n?|\n|\u2028|\u2029/u));
    while (lines.length > 0 && lines[lines.length - 1] === "") {
      lines.pop();
    }
    if (lines.length === 0) {
      return;
    }
    sections.push({ title, body: lines });
  };

  pushSection("Summary", normalizeDocText(documentation.summary));
  pushSection("Remarks", normalizeDocText(documentation.remarks));

  if (documentation.parameters && documentation.parameters.length > 0) {
    pushSection("Parameters", documentation.parameters.map((param) => {
      const description = param.description?.trim() ? param.description.trim() : "_Not documented_";
      return `- \`${param.name}\`: ${description}`;
    }));
  }

  if (documentation.typeParameters && documentation.typeParameters.length > 0) {
    pushSection("Type Parameters", documentation.typeParameters.map((param) => {
      const description = param.description?.trim() ? param.description.trim() : "_Not documented_";
      return `- \`${param.name}\`: ${description}`;
    }));
  }

  pushSection("Returns", normalizeDocText(documentation.returns));
  pushSection("Value", normalizeDocText(documentation.value));

  if (documentation.exceptions && documentation.exceptions.length > 0) {
    pushSection("Exceptions", documentation.exceptions.map((exception) => {
      const head = exception.type ? `\`${exception.type}\`` : "_Unknown_";
      return exception.description?.trim() ? `- ${head}: ${exception.description.trim()}` : `- ${head}`;
    }));
  }

  if (documentation.examples && documentation.examples.length > 0) {
    const exampleLines: string[] = [];
    documentation.examples.forEach((example, index) => {
      if (index > 0) {
        exampleLines.push("");
      }
      const descriptionLines = normalizeDocText(example.description);
      if (descriptionLines) {
        // One by one: a spread of many lines into one call exceeds the engine's limit on its arguments.
        for (const line of descriptionLines) {
          exampleLines.push(line);
        }
      }
      if (example.code) {
        if (exampleLines.length > 0 && exampleLines[exampleLines.length - 1] !== "") {
          exampleLines.push("");
        }
        const code = example.code.replace(/\r\n?/gu, "\n");
        exampleLines.push(example.language ? `\`\`\`${example.language}` : "```", code, "```");
      }
    });
    pushSection("Examples", exampleLines);
  }

  if (documentation.links && documentation.links.length > 0) {
    pushSection(LINKS_SECTION, documentation.links.flatMap((link) => {
      switch (link.kind) {
        case "href": {
          const label = link.text?.trim() || link.target;
          return [`- [${label}](${link.target})`];
        }
        case "cref": {
          // The author's word, a line for each declaration it names; the name as written where it names none.
          const reference = { name: link.target, element: link.element, text: link.text?.trim() || undefined };
          const seenTargets = new Set<string>();
          const resolved: Array<{ to: string; toSymbol?: string }> = [];
          for (const rawTarget of link.targets ?? []) {
            const target = targetFor(rawTarget);
            if (!target) continue;
            const key = `${target.to}\u0000${target.toSymbol ?? ""}`;
            if (seenTargets.has(key)) continue;
            seenTargets.add(key);
            resolved.push(target);
          }
          if (resolved.length > 0) {
            return resolved.map((target) => {
              docRefs.push({
                name: link.target,
                ...(link.element !== undefined ? { element: link.element } : {}),
                to: target.to,
                ...(target.toSymbol !== undefined ? { toSymbol: target.toSymbol } : {})
              });
              return documentationReferenceLine({
                ...reference,
                link: codeRelativeLink(sourceRelativePath, target.to, target.toSymbol)
              });
            });
          }
          docRefs.push({
            name: link.target,
            ...(link.element !== undefined ? { element: link.element } : {})
          });
          return [documentationReferenceLine(reference)];
        }
        default: {
          const suffix = link.text?.trim() ? ` — ${link.text.trim()}` : "";
          return [`- ${link.target}${suffix}`];
        }
      }
    }));
  }

  if (documentation.rawFragments && documentation.rawFragments.length > 0) {
    pushSection("Additional Documentation", documentation.rawFragments.map((fragment) => `- ${fragment}`));
  }

  if (documentation.unsupportedTags && documentation.unsupportedTags.length > 0) {
    pushSection("Unsupported Doc Tags", documentation.unsupportedTags.map((tag) => `- \`${tag}\``));
  }

  return { sections, documentation: docRefs };
}

/** What prose in a section body cannot hold as itself: a lone surrogate, and a control character other than a tab or a line break. */
// eslint-disable-next-line no-control-regex -- the control characters are what a doc's prose cannot hold
const PROSE_UNSHOWN = /\p{Cs}|[\x00-\x08\x0b\x0c\x0e-\x1f]/gu;

/**
 * Normalizes a file-level description extracted from source comments so that
 * it survives UTF-8 and Markdown serialization cleanly. Relative Markdown links
 * stay relative to the source file itself (`codePath`).
 */
export function composeDescription(raw?: string): string | undefined {
  if (!raw) {
    return undefined;
  }
  const cleaned = raw
    .replace(/\r\n?|\u2028|\u2029/gu, "\n")
    .replace(PROSE_UNSHOWN, "\ufffd");
  const lines = normalizeDocText(cleaned);
  if (!lines) {
    return undefined;
  }
  return lines.join("\n");
}

function normalizeDocText(value?: string): string[] | undefined {
  if (!value) {
    return undefined;
  }

  // `trimEnd` strips what `\s+$` would, in linear time: the pattern takes time quadratic in a long run of spaces that
  // something other than a space follows.
  const lines = value
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd());

  let start = 0;
  while (start < lines.length && lines[start].trim() === "") {
    start += 1;
  }
  let end = lines.length - 1;
  while (end >= start && lines[end].trim() === "") {
    end -= 1;
  }

  const normalized = lines.slice(start, end + 1);
  return normalized.length > 0 ? normalized : undefined;
}

// ============================================================================
// Dependencies
// ============================================================================

/**
 * Composes canonical {@link StoredDependency} entries for a scanned file.
 *
 * @remarks
 * A dependency that resolves inside the workspace becomes one entry per imported
 * symbol, naming a target anchor when the workspace index knows it and the file
 * otherwise, or one entry for the whole module when no symbol is named. An external
 * dependency keeps its specifier and the symbols taken from it. A dependency
 * observed from a contract or from configuration carries its basis as a qualifier,
 * on entries of its own even when a source-observed dependency names the same file.
 */
export function composeDependencies(args: {
  analysis: SourceAnalysisResult;
  headings: PublicSymbolHeadingInfo[];
  symbolIndex?: WorkspaceSymbolIndex;
}): StoredDependency[] {
  if (args.analysis.dependencies.length === 0) {
    return [];
  }

  const slugIndex = args.symbolIndex ? undefined : buildSymbolSlugIndex(args.headings);
  // A source must be an actual heading in this file. Alias matching and deriving a slug from
  // its spelling would lose both kind and the suffix that distinguishes collisions.
  const sources = new Map<string, string | undefined>();
  const sourceKey = ({ kind, name, location }: NonNullable<DependencyEntry["fromSymbol"]>): string =>
    JSON.stringify([kind, name, location?.line, location?.character]);
  if (args.analysis.dependencies.some(dependency => dependency.fromSymbol)) {
    for (const { symbol, slug } of args.headings) {
      // Some readers know the declaration's position. Others can name only a unique heading of this kind.
      const named = sourceKey({ kind: symbol.kind, name: symbol.name });
      sources.set(named, sources.has(named) ? undefined : slug);
      if (symbol.location) {
        const exact = sourceKey(symbol);
        sources.set(exact, sources.has(exact) ? undefined : slug);
      }
    }
  }
  const grouped = new Map<
    string,
    { from?: string; entry: DependencyEntry; entries: DependencyEntry[]; targets: Map<string, string> }
  >();

  for (const [index, dependency] of args.analysis.dependencies.entries()) {
    const source = dependency.fromSymbol;
    const from = source && sources.get(sourceKey(source));
    // A separator that sorts before every character keeps `a` before `a/b`, as it was before the basis joined the key.
    // A dependency put in place of a left-out path (`leftOutPaths.ts`) is a line of its own, after every named line, so
    // that the lines count the file's connections to files left out and their order shows nothing of the paths.
    const key = dependency.leftOut && !dependency.resolvedPath
      ? `￿${String(index).padStart(8, "0")}`
      : `${displayDependencyKey(dependency)}\u0000${dependency.basis ?? ""}\u0000${dependency.opening ?? ""}\u0000${from ?? ""}`;
    const bucket =
      grouped.get(key) ?? {
        from,
        entry: dependency,
        entries: [],
        targets: new Map<string, string>()
      };
    bucket.entries.push(dependency);
    for (const symbol of dependency.symbols) {
      // Source names such as `constructor` and `toString` are ordinary keys, never inherited targets.
      const aliases = dependency.symbolTargets;
      const alias = aliases && Object.hasOwn(aliases, symbol) && aliases[symbol];
      if (alias || !bucket.targets.has(symbol)) bucket.targets.set(symbol, alias || symbol);
    }
    grouped.set(key, bucket);
  }

  const keys = Array.from(grouped.keys()).sort();
  const dependencies: StoredDependency[] = [];

  for (const key of keys) {
    const bucket = grouped.get(key)!;
    const dependency = bucket.entry;
    const source = bucket.from ? { from: bucket.from } : {};
    // Type-only by a written `type`, each name's own or its statement's (2026-11-22): a line of one name is type-only
    // when every statement of the group that brings the name types it, and a line of the whole module when every
    // statement of the group brings only types. Before, the group's first statement's modifier stood for every line.
    const leftOut = !dependency.resolvedPath && bucket.entries.some((entry) => entry.leftOut);
    const qualifiersOf = (typeOnly: boolean): string[] => [
      ...(dependency.kind === "export" ? ["re-export"] : []),
      ...(typeOnly ? ["type-only"] : []),
      ...(dependency.basis ? [dependency.basis] : []),
      // A name kept without a link says the kind of opening it names, so that a join of several scans matches like to like.
      ...(dependency.opening && !dependency.resolvedPath ? [dependency.opening] : []),
      ...(leftOut ? [LEFT_OUT_QUALIFIER] : [])
    ];
    const qualifiers = qualifiersOf(bucket.entries.every((entry) => entry.isTypeOnly));
    const nameQualifiers = (name: string): string[] =>
      qualifiersOf(bucket.entries.every((entry) => !entry.symbols.includes(name) || entry.isTypeOnly || Boolean(entry.typeOnlySymbols?.includes(name))));

    if (dependency.resolvedPath) {
      const moduleLabel = toModuleLabel(dependency.resolvedPath);
      const symbols = Array.from(bucket.targets.keys()).sort();

      if (symbols.length === 0) {
        dependencies.push({ label: moduleLabel, ...source, to: dependency.resolvedPath, qualifiers });
        continue;
      }

      for (const symbolName of symbols) {
        const anchorName = bucket.targets.get(symbolName)!;
        // A named opening must be of the requested kind on the target, even if a local heading has the same name.
        const slug = dependency.opening
          ? args.symbolIndex?.get(anchorName)?.find(location => location.sourcePath === dependency.resolvedPath && location.kind === dependency.opening)?.anchor
          : slugIndex
            ? resolveSymbolSlug(anchorName, slugIndex) ?? createSymbolSlug(anchorName)
            : resolveSymbolSlugFromIndex(anchorName, dependency.resolvedPath, args.symbolIndex);
        // Avoid redundancy like "Reader.Reader" when the symbol is named like its module (common in Java)
        const label =
          symbolName.toLowerCase() === moduleLabel.toLowerCase()
            ? symbolName
            : `${moduleLabel}.${symbolName}`;
        dependencies.push({
          label,
          ...source,
          to: dependency.resolvedPath,
          ...(slug ? { toSymbol: slug } : {}),
          qualifiers: nameQualifiers(symbolName)
        });
      }
      continue;
    }

    const externalSymbols = Array.from(bucket.targets.keys()).sort();
    const external: StoredDependency = { label: dependency.specifier, ...source, qualifiers };
    if (externalSymbols.length > 0) {
      external.symbols = externalSymbols;
    }
    dependencies.push(external);
  }

  return dependencies;
}

function buildSymbolSlugIndex(headings: PublicSymbolHeadingInfo[]): Map<string, string> {
  const index = new Map<string, string>();

  for (const info of headings) {
    registerSymbolAlias(index, info.displayName, info.slug);
    registerSymbolAlias(index, info.symbol.name, info.slug);
    if (info.symbol.qualifiedName) {
      registerSymbolAlias(index, info.symbol.qualifiedName, info.slug);
    }
  }

  return index;
}

function registerSymbolAlias(index: Map<string, string>, alias: string | undefined, slugValue: string): void {
  if (!alias || !slugValue) {
    return;
  }

  const trimmed = alias.trim();
  if (!trimmed) {
    return;
  }

  const lower = trimmed.toLowerCase();
  if (!index.has(trimmed)) {
    index.set(trimmed, slugValue);
  }
  if (!index.has(lower)) {
    index.set(lower, slugValue);
  }
}

function resolveSymbolSlug(alias: string | undefined, index: Map<string, string>): string | undefined {
  if (!alias) {
    return undefined;
  }

  const direct = index.get(alias) ?? index.get(alias.toLowerCase());
  if (direct) {
    return direct;
  }

  const segments = alias.split(".");
  if (segments.length > 1) {
    const last = segments[segments.length - 1];
    const resolved = index.get(last) ?? index.get(last.toLowerCase());
    if (resolved) {
      return resolved;
    }
  }

  return undefined;
}

/**
 * Resolves a symbol's anchor from the workspace-wide symbol index, filtered to
 * the file that declares it, so a disambiguated heading (`symbol-analyzer-class`)
 * is linked by its real slug.
 */
function resolveSymbolSlugFromIndex(
  symbolName: string,
  targetSourcePath: string,
  index: WorkspaceSymbolIndex | undefined,
  kind?: string
): string | undefined {
  if (!index || !symbolName || !targetSourcePath) {
    return undefined;
  }

  const normalizedTarget = targetSourcePath.replace(/\\/gu, "/");
  const locations = index.get(symbolName) ?? index.get(symbolName.toLowerCase());
  if (!locations || locations.length === 0) {
    return undefined;
  }

  const matching = locations.filter((loc) => loc.sourcePath.replace(/\\/gu, "/") === normalizedTarget);
  const matchingLocation = (kind ? matching.find((loc) => loc.kind === kind) : undefined) ?? matching[0];
  return matchingLocation?.anchor;
}

// ============================================================================
// Cited By
// ============================================================================

/**
 * Composes the `Left Unlinked` section from what the file's reader said it drew no line for: each reason once, in the
 * order of its words, with the names it holds beneath it, each once, in order, so that a doc is written the same way
 * every run. The words are the reader's constant, unchanged (2026-12-04).
 *
 * @param notices - The reader's notices for the file.
 */
export function composeLeftUnlinked(notices: readonly SourceNotice[]): LeftUnlinked[] {
  const byReason = new Map<string, Set<string>>();
  for (const notice of notices) byReason.set(notice.reason, (byReason.get(notice.reason) ?? new Set<string>()).add(notice.subject));
  return [...byReason.entries()]
    .sort(([left], [right]) => compareText(left, right))
    .map(([reason, names]) => ({ reason, names: [...names].sort(compareText) }));
}

/**
 * Returns the citing documents' canonical workspace-relative paths, sorted.
 */
export function composeCitedBy(documents: readonly string[]): string[] {
  return [...documents].sort();
}

// ============================================================================
// Entries
// ============================================================================

/**
 * Composes canonical {@link StoredEntry} records for a file: why something
 * outside the code starts the file, in a fixed order so every run agrees.
 */
export function composeEntries(args: {
  analysis: SourceAnalysisResult;
  sourceRelativePath: string;
  headings: PublicSymbolHeadingInfo[];
  declaredBy: readonly DeclaredBy[];
  config: Pick<LiveDocumentationConfig, "entryPoints">;
}): StoredEntry[] {
  const entries: StoredEntry[] = [];

  const program = args.analysis.program;
  if (program) {
    if (program.symbol === undefined) {
      entries.push({ reason: "program" });
    } else {
      // The heading at the declaration's line tells the entry from a namesake; without a line, the first by name.
      const named = args.headings.filter((info) => info.symbol.name === program.symbol);
      const heading = named.find((info) => program.line !== undefined && info.symbol.location?.line === program.line) ?? named[0];
      entries.push({ reason: "program", symbol: heading?.slug ? { name: program.symbol, slug: heading.slug } : { name: program.symbol } });
    }
  }

  const commands = args.declaredBy
    .filter((declared) => declared.reason === "command")
    .sort((a, b) => compareText(a.name ?? "", b.name ?? "") || compareText(a.declarer, b.declarer));
  for (const declared of commands) {
    entries.push({ reason: "command", command: declared.name ?? "", declarer: declared.declarer });
  }
  const modules = args.declaredBy.filter((declared) => declared.reason === "module").sort((a, b) => compareText(a.declarer, b.declarer));
  for (const declared of modules) {
    entries.push({ reason: "module", declarer: declared.declarer });
  }

  for (const info of args.headings) {
    if (!info.slug) continue;
    if (OPENING_KINDS.has(info.symbol.kind)) {
      entries.push({ reason: "opening", symbol: { name: info.symbol.name, slug: info.slug } });
    }
    // An opening a named symbol answers is an entry by that name, anchored on the symbol that answers it.
    for (const opening of info.symbol.openings ?? []) {
      entries.push({ reason: "opening", symbol: { name: opening.name, slug: info.slug } });
    }
  }

  if (isToolingFile(args.sourceRelativePath) || args.headings.some((info) => MANIFEST_KINDS.has(info.symbol.kind))) {
    entries.push({ reason: "tooling" });
  }

  if (args.config.entryPoints.some((pattern) => matchesPathPattern(args.sourceRelativePath, pattern))) {
    entries.push({ reason: "declared" });
  }

  return entries;
}

// ============================================================================
// Re-Exported Symbol Anchors
// ============================================================================

/**
 * A file's re-exports in canonical order, by name, each with its anchor: its name's anchor, and where it
 * is already a public symbol's or another re-export's, as `Foo` and `foo` share one, told apart as two symbols' anchors
 * are (`symbol-foo-1`). One file's anchors are one namespace, its public symbols' first. {@link composeReExports}
 * and the workspace index (`discoveryCore.ts`) both take the anchors from here, so that a target naming a re-export
 * lands on its anchor.
 *
 * @param headings - The file's public symbol headings, whose anchors stand as they are.
 */
export function anchorReExports<T extends { name: string }>(reExports: readonly T[], headings: readonly { slug: string }[]): Array<{ entry: T; slug: string }> {
  const anchored = [...reExports].sort((a, b) => compareText(a.name, b.name)).map((entry) => ({ entry, slug: createSymbolSlug(entry.name) }));
  ensureUniqueSymbolSlugs([...headings.map(({ slug: taken }) => ({ slug: taken })), ...anchored]);
  return anchored;
}

/**
 * Composes canonical {@link StoredReExport} records: one anchor per symbol a
 * barrel re-exports, recording its canonical provider path and anchor slug when
 * the workspace index knows it.
 */
export function composeReExports(args: {
  reExports: ReExportedSymbolInfo[];
  /** The file's public symbol headings, whose anchors a re-export's is held apart from. */
  headings: readonly { slug: string }[];
  symbolIndex?: WorkspaceSymbolIndex;
}): StoredReExport[] {
  return anchorReExports(args.reExports, args.headings).map(({ entry, slug: slugValue }) => {
    const flags: string[] = [];
    if (entry.isTypeOnly) {
      flags.push("type-only");
    }
    const reExport: StoredReExport = { name: entry.name, slug: slugValue, flags };
    if (entry.sourceModulePath) {
      const providerSlug = args.symbolIndex
        ? resolveSymbolSlugFromIndex(entry.name, entry.sourceModulePath, args.symbolIndex, entry.kind)
        : createSymbolSlug(entry.name);
      reExport.from = {
        label: toModuleLabel(entry.sourceModulePath),
        to: entry.sourceModulePath,
        ...(providerSlug ? { toSymbol: providerSlug } : {})
      };
    }
    return reExport;
  });
}
