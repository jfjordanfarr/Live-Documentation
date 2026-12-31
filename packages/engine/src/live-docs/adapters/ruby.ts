/**
 * Extracts classes, modules, methods, constants, `attr_*` properties, YARD docs,
 * `require`/`require_relative` dependencies, and `__FILE__ == $0` program guards
 * from Ruby (`.rb`) files, and leads each to the files whose constants it names
 * (`ruby.constants.ts`).
 *
 * Uses the Ruby tree-sitter grammar to blank comments, `__END__` payloads, and
 * heredoc bodies before line patterns run—preserving comments only on the symbol
 * pass so YARD docblocks still attach to their declarations.
 */

import { rubySyntax } from "../../languages/ruby";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath, toWorkspaceRelativePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import { type ListedFiles, pathKind } from "../../tooling/workspaceProbes";
import type {
  DependencyEntry,
  PublicSymbolEntry,
  SourceAnalysisResult,
  SymbolDocumentation,
  SymbolDocumentationException,
  SymbolDocumentationExample,
  SymbolDocumentationLink,
  SymbolDocumentationLinkKind,
  SymbolDocumentationParameter,
  TypeReference
} from "../core";
import type { SourceNotice, SymbolPart } from "../coreTypes";
import { paragraph } from "../symbolParts";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { constantLinks, constantsOf, constantTable, homeOf, meant, requiredFile, SEVERAL_OPEN, type Constants, type ConstantTable } from "./ruby.constants";
import { declaredParts, placeOf } from "./ruby.parts";
import { COMMENT_NODES, rangesOf, readTree, writtenOver } from "./treeSitter";

interface PendingDocBlock {
  lines: string[];
}

/**
 * Extended class/module pattern that captures inheritance.
 * Group 1: leading whitespace
 * Group 2: "class" or "module"
 * Group 3: name (including namespacing like Foo::Bar)
 * Group 4: parent class if present (e.g., "< ParentClass")
 */
const CLASS_OR_MODULE_PATTERN = /^(\s*)(class|module)\s+((?:::)?[A-Za-z_][A-Za-z0-9_:]*)(?:\s*<\s*((?:::)?[A-Za-z_][A-Za-z0-9_:]*))?/;
const METHOD_PATTERN = /^(\s*)def\s+(self\.)?([A-Za-z_][A-Za-z0-9_!?=]*)/;
const ATTR_PATTERN = /^(\s*)attr_(reader|writer|accessor)\s+(.+)/;
const REQUIRE_PATTERN = /^(\s*)require(_relative)?\s+(["'])([^"']+)(["'])/;
const INCLUDE_PATTERN = /^(\s*)(include|extend|prepend)\s+([A-Za-z_][A-Za-z0-9_:]*)/;
const CONSTANT_PATTERN = /^(\s*)((?:::)?[A-Z][A-Za-z0-9_:]*)\s*=(?![=~>])/;

/** Returns the final constant segment of a compactly nested Ruby name (`A::B::C` -> `C`) so enclosing module names never stand in the row's own name or holder. */
function lastConstantSegment(raw: string): string {
  const parts = raw.split("::").filter(Boolean);
  return parts[parts.length - 1] ?? raw;
}
const LINE_COMMENT_PATTERN = /^\s*#/;
const BLOCK_COMMENT_BEGIN = /^\s*=begin\b/i;
const BLOCK_COMMENT_END = /^\s*=end\b/i;
const DIRECTIVE_PATTERN = /^#\s*(?:frozen_string_literal|rubocop)/i;
/**
 * The guard that runs a file only as the program, at the top level (column 0): `if __FILE__ == $0`
 * on its own line or as a statement modifier, with `$PROGRAM_NAME` for `$0` and the operands in
 * either order, optionally in parentheses, followed by nothing but `then`, a comment or the line's end.
 * It is tried on the code with its comments written over.
 */
const MAIN_GUARD_PATTERN = /^(?:\S.*\s)?if\s+\(?\s*(?:__FILE__\s*==\s*\$(?:0|PROGRAM_NAME)|\$(?:0|PROGRAM_NAME)\s*==\s*__FILE__)\s*\)?(?:\s+then\b.*|\s*#.*)?\s*$/;

/**
 * What Ruby runs as no code and no comment documents, as the Ruby grammar names it: the data after `__END__`, and a
 * heredoc's text, a string whose lines the reader's patterns would otherwise read as code (since the evening of
 * 2026-11-21, an independent review's case).
 */
const DATA_NODES: ReadonlySet<string> = new Set(["uninterpreted", "heredoc_body"]);

const RUBY_EXTENSIONS: readonly string[] = rubySyntax.extensions, RUBY_FILE_NAMES: readonly string[] = ["Rakefile", "Gemfile"];
const isRuby = (file: string): boolean => RUBY_EXTENSIONS.includes(path.extname(file).toLowerCase()) || RUBY_FILE_NAMES.includes(path.basename(file));

/** What Ruby never runs: a comment, `#` or `=begin` … `=end`, the data after `__END__` and a heredoc's text. */
const UNRUN_NODES: ReadonlySet<string> = new Set([...COMMENT_NODES, ...DATA_NODES]);

interface RawRubyDependency {
  kind: "require" | "mixin";
  isRelative?: boolean;
  specifier: string;
}

interface RubyFileFacts {
  symbols: PublicSymbolEntry[];
  rawDependencies: RawRubyDependency[];
  hasMainGuard: boolean;
  /** What it defines and names in constants. */
  constants: Constants;
}

const rubyRunCache = new WeakMap<WorkspaceFileIndex, Map<string, Promise<RubyFileFacts>>>();

async function extractRubyFacts(absolutePath: string, fileIndex: WorkspaceFileIndex | undefined): Promise<RubyFileFacts> {
  const content = await readSourceText(absolutePath, fileIndex);
  const { unrun, data, parts, constants } = await readTree("ruby", content, (root) => ({ unrun: rangesOf(root, UNRUN_NODES), data: rangesOf(root, DATA_NODES), parts: declaredParts(root), constants: constantsOf(root) }));
  const code = writtenOver(content, unrun);
  return {
    symbols: withParts(extractSymbols(writtenOver(content, data)), parts),
    rawDependencies: extractRawDependencies(code),
    hasMainGuard: hasMainGuard(code),
    constants
  };
}

function getRubyFacts(
  absolutePath: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<RubyFileFacts> {
  const relativePath = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
  const compute = (): Promise<RubyFileFacts> =>
    fileIndex?.extractionCache
      ? fileIndex.extractionCache.getOrExtract(relativePath, absolutePath, "ruby", () => extractRubyFacts(absolutePath, fileIndex))
      : extractRubyFacts(absolutePath, fileIndex);

  if (!fileIndex) {
    return compute();
  }
  let perRun = rubyRunCache.get(fileIndex);
  if (!perRun) {
    perRun = new Map();
    rubyRunCache.set(fileIndex, perRun);
  }
  let pending = perRun.get(relativePath);
  if (!pending) {
    const cacheMap = perRun;
    pending = compute().catch((error) => {
      cacheMap.delete(relativePath);
      throw error;
    });
    perRun.set(relativePath, pending);
  }
  return pending;
}

/**
 * Language adapter for Ruby (`.rb`, `.rake`, `.gemspec`, `.ru`, `Rakefile`, `Gemfile`). Extracts classes, modules, methods and
 * constants, leads to the files that `require`, `require_relative` and the constants it names mean, and reports a file guarded by `__FILE__ == $0` as the program's entry. Its patterns run over lines;
 * the Ruby grammar first finds what Ruby never runs, telling a comment from a string and a heredoc as Ruby does, and
 * that is written over in spaces: the comments, the data after `__END__` and a heredoc's text for the dependencies and
 * the guard, the data and the heredocs alone for the symbols, whose documentation is read from the comments before them
 * (the comment guard of 2026-11-21, `commentGuard.test.ts`). A string written on one line is left as it is, since a
 * `require`'s path is one; a multi-line string that is no heredoc is read as code.
 */
export const rubyAdapter: LanguageAdapter = {
  id: "ruby-basic",
  extensions: RUBY_EXTENSIONS,
  fileNames: RUBY_FILE_NAMES,
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const facts = await getRubyFacts(absolutePath, workspaceRoot, fileIndex);
    const dependencies = resolveRubyDependencies(facts.rawDependencies, absolutePath, workspaceRoot, fileIndex);
    const program = facts.hasMainGuard ? { program: {} } : {};
    if (!fileIndex) return { symbols: [...facts.symbols], dependencies, ...program };
    const workspace = await rubyWorkspace(workspaceRoot, fileIndex), file = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const { symbols, dependencies: all, notices } = joined(facts, dependencies, file, workspace);
    return { symbols, dependencies: all, ...(notices.length > 0 ? { notices } : {}), ...program };
  }
};

/** The scan's Ruby files as a whole: their constants, and the methods each class answers itself. */
interface RubyWorkspace { constants: ConstantTable; methods: (file: string) => ReadonlySet<string>; exists: (file: string) => boolean }
const rubyWorkspaces = new WeakMap<WorkspaceFileIndex, Promise<RubyWorkspace>>();

function rubyWorkspace(workspaceRoot: string, files: WorkspaceFileIndex): Promise<RubyWorkspace> {
  let pending = rubyWorkspaces.get(files);
  if (!pending) {
    pending = (async () => {
      const constants = new Map<string, Constants>(), methods = new Map<string, ReadonlySet<string>>();
      for (const file of [...files].filter(isRuby).sort(compareText)) {
        let facts: RubyFileFacts;
        try { facts = await getRubyFacts(path.join(workspaceRoot, file), workspaceRoot, files); } catch (error) { throwIfMachineFailure(error); continue; }
        constants.set(file, facts.constants); methods.set(file, new Set(facts.symbols.flatMap(({ kind, name }) => (kind === "method" ? [name] : []))));
      }
      const none: ReadonlySet<string> = new Set();
      return { constants: constantTable(constants, files), methods: (file: string) => methods.get(file) ?? none, exists: (file: string) => files.has(file) };
    })();
    rubyWorkspaces.set(files, pending);
  }
  return pending;
}

/** What the requires lead to beside what the constants do, one line for each file. */
function joined(facts: RubyFileFacts, required: readonly DependencyEntry[], file: string, { constants, methods, exists }: RubyWorkspace): { symbols: PublicSymbolEntry[]; dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const { dependencies: named, open } = constantLinks(file, constants, methods), dependencies: DependencyEntry[] = [], homes = new Map<string, string>();
  for (const { path: written, within } of facts.constants.names) {
    const name = meant({ path: written, within }, constants), home = name === undefined ? undefined : homeOf(name, file, constants);
    if (home) homes.set(`${within[0] ?? ""}|${written.replace(/^::/u, "")}`, home);
  }
  const mixins = new Set([...homes.keys()].map((key) => key.slice(key.indexOf("|") + 1)));
  const take = (specifier: string, resolvedPath: string): void => {
    const symbols = [...(named.get(resolvedPath) ?? [])].sort(compareText); named.delete(resolvedPath);
    if (!dependencies.some((one) => one.resolvedPath === resolvedPath)) dependencies.push({ specifier, resolvedPath, symbols, kind: "import" });
  };
  for (const one of required) {
    if (one.resolvedPath) { take(one.specifier, one.resolvedPath); continue; }
    const raw = facts.rawDependencies.find(({ specifier }) => specifier === one.specifier), loaded = raw?.kind === "require" && !raw.isRelative ? requiredFile(one.specifier, file, constants, exists) : undefined;
    if (loaded !== undefined && loaded !== file) take(one.specifier, loaded);
    // A module mixed in that the scan holds is a constant like any other.
    else if (raw?.kind !== "mixin" || !mixins.has(one.specifier)) dependencies.push(one);
  }
  for (const loads of facts.constants.loads) { const loaded = requiredFile(loads, file, constants, exists); if (loaded !== undefined && loaded !== file) take(loads, loaded); }
  for (const [resolvedPath, symbols] of named) dependencies.push({ specifier: resolvedPath, resolvedPath, symbols: [...symbols].sort(compareText), kind: "import" });
  // What a class inherits or mixes in is bound to the file that has it.
  const symbols = facts.symbols.map((symbol) => symbol.typeReferences ? { ...symbol, typeReferences: symbol.typeReferences.map((reference) => {
    const holder = symbol.owner ? `${symbol.owner.replaceAll(".", "::")}::${symbol.name}` : symbol.name, home = [holder, symbol.owner?.replaceAll(".", "::") ?? "", ""].map((within) => homes.get(`${within}|${reference.name.replace(/^::/u, "")}`)).find((one) => one !== undefined);
    return home === undefined ? reference : { ...reference, binding: { kind: "import" as const, specifier: dependencies.find((one) => one.resolvedPath === home)?.specifier ?? home, exportedName: lastConstantSegment(reference.name) } };
  }) } : symbol);
  return { symbols, dependencies: dependencies.sort((left, right) => compareText(left.specifier, right.specifier)), notices: open.map((subject) => ({ reason: SEVERAL_OPEN, subject })) };
}

/** The symbols with what each is made of: what it takes or names itself, then, for a class or a module, what stands in it. */
function withParts(symbols: PublicSymbolEntry[], declared: Map<string, SymbolPart[]>): PublicSymbolEntry[] {
  return symbols.map((symbol) => {
    const { name, kind, location, owner } = symbol;
    const own = (location && declared.get(placeOf(location.line, location.character))) ?? [];
    if (kind !== "class" && kind !== "module") return { ...symbol, parts: own };
    const path = owner ? `${owner}.${name}` : name;
    const held = symbols.filter((member) => member.owner === path && member.location).map((member): SymbolPart => ({
      name: member.name,
      ...(member.kind === "method" ? { role: "does" } : {}),
      ...paragraph(member.documentation?.summary),
      symbol: { name: member.name, line: member.location!.line }
    }));
    return { ...symbol, parts: [...own, ...held] };
  });
}

function extractSymbols(content: string): PublicSymbolEntry[] {
  const lines = content.split(/\r?\n/);
  const entries: PublicSymbolEntry[] = [];
  let pendingDoc: PendingDocBlock | null = null;

  // Track class/module scope for associating mixins with their enclosing type
  const scopeStack: { name: string; indent: number; typeReferences: TypeReference[]; entryIndex: number }[] = [];
  // What holds a declaration: the classes and modules it stands in, outermost first. It tells `initialize` of one
  // class from `initialize` of another in the same file without their order; an empty one says nothing holds it.
  const holder = (): string => scopeStack.map((scope) => scope.name).join(".");

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const trimmed = raw.trim();

    if (DIRECTIVE_PATTERN.test(trimmed)) {
      continue;
    }

    if (LINE_COMMENT_PATTERN.test(raw)) {
      pendingDoc = pendingDoc ?? { lines: [] };
      pendingDoc.lines.push(normalizeLineComment(raw));
      continue;
    }

    if (BLOCK_COMMENT_BEGIN.test(trimmed)) {
      const { lines: blockLines, nextIndex } = consumeBlockComment(lines, index);
      pendingDoc = pendingDoc ?? { lines: [] };
      pendingDoc.lines.push(...blockLines);
      index = nextIndex;
      continue;
    }

    if (!trimmed) {
      if (pendingDoc) {
        pendingDoc.lines.push("");
      }
      continue;
    }

    // Pop scopes that have ended (based on indentation)
    const currentIndent = raw.length - raw.trimStart().length;
    while (scopeStack.length > 0 && currentIndent <= scopeStack[scopeStack.length - 1].indent) {
      const popped = scopeStack.pop()!;
      // Finalize typeReferences on the class/module entry
      if (popped.typeReferences.length > 0) {
        entries[popped.entryIndex].typeReferences = popped.typeReferences;
      }
    }

    // Check for include/extend/prepend within a class/module
    const mixinMatch = INCLUDE_PATTERN.exec(raw);
    if (mixinMatch && scopeStack.length > 0) {
      const currentScope = scopeStack[scopeStack.length - 1];
      // mixinMatch[2] is the type (include/extend/prepend) - all mapped to "implements"
      const mixinName = mixinMatch[3];

      // Map Ruby mixin types to TypeReference roles:
      // - include: like "implements" (adds instance methods)
      // - extend: adds class methods (also like "implements")
      // - prepend: like "implements" but higher priority
      currentScope.typeReferences.push({
        name: mixinName,
        role: "implements"
      });
      pendingDoc = null;
      continue;
    }

    const classOrModuleMatch = CLASS_OR_MODULE_PATTERN.exec(raw);
    if (classOrModuleMatch) {
      const kind = classOrModuleMatch[2] === "class" ? "class" : "module";
      const name = lastConstantSegment(classOrModuleMatch[3]);
      const parentClass = classOrModuleMatch[4];

      const typeReferences: TypeReference[] = [];
      if (parentClass) {
        typeReferences.push({
          name: parentClass,
          role: "extends"
        });
      }

      const entryIndex = entries.length;
      entries.push({
        name,
        kind,
        location: {
          line: index + 1,
          character: (classOrModuleMatch[1]?.length ?? 0) + 1
        },
        documentation: pendingDoc ? parseRubyDocumentation(pendingDoc.lines) : undefined,
        typeReferences: typeReferences.length > 0 ? typeReferences : undefined,
        owner: holder()
      });

      // Push this class/module onto the scope stack to collect its mixins
      scopeStack.push({
        name,
        indent: currentIndent,
        typeReferences,
        entryIndex
      });

      pendingDoc = null;
      continue;
    }

    const methodMatch = METHOD_PATTERN.exec(raw);
    if (methodMatch) {
      const prefix = methodMatch[2] ?? "";
      const name = prefix ? `${prefix}${methodMatch[3]}` : methodMatch[3];
      entries.push({
        name,
        kind: "method",
        location: {
          line: index + 1,
          character: (methodMatch[1]?.length ?? 0) + 1
        },
        documentation: pendingDoc ? parseRubyDocumentation(pendingDoc.lines) : undefined,
        owner: holder()
      });
      pendingDoc = null;
      continue;
    }

    const attrMatch = ATTR_PATTERN.exec(raw);
    if (attrMatch) {
      const symbols = parseAttrSymbols(attrMatch[3]);
      for (const symbol of symbols) {
        entries.push({
          name: symbol,
          kind: "property",
          location: {
            line: index + 1,
            character: (attrMatch[1]?.length ?? 0) + 1
          },
          documentation: pendingDoc ? parseRubyDocumentation(pendingDoc.lines) : undefined,
          owner: holder()
        });
      }
      pendingDoc = null;
      continue;
    }

    const constantMatch = CONSTANT_PATTERN.exec(raw);
    if (constantMatch) {
      entries.push({
        name: lastConstantSegment(constantMatch[2]),
        kind: "const",
        location: {
          line: index + 1,
          character: (constantMatch[1]?.length ?? 0) + 1
        },
        documentation: pendingDoc ? parseRubyDocumentation(pendingDoc.lines) : undefined,
        owner: holder()
      });
      pendingDoc = null;
      continue;
    }

    pendingDoc = null;
  }

  // Finalize any remaining open scopes
  while (scopeStack.length > 0) {
    const popped = scopeStack.pop()!;
    if (popped.typeReferences.length > 0) {
      entries[popped.entryIndex].typeReferences = popped.typeReferences;
    }
  }

  entries.sort((left, right) => {
    const lineDiff = (left.location?.line ?? 0) - (right.location?.line ?? 0);
    if (lineDiff !== 0) {
      return lineDiff;
    }
    const charDiff = (left.location?.character ?? 0) - (right.location?.character ?? 0);
    if (charDiff !== 0) {
      return charDiff;
    }
    return compareText(left.name, right.name);
  });

  return entries;
}

function extractRawDependencies(content: string): RawRubyDependency[] {
  const dependencies = new Map<string, RawRubyDependency>();
  const lines = content.split(/\r?\n/);

  for (const raw of lines) {
    const requireMatch = REQUIRE_PATTERN.exec(raw);
    REQUIRE_PATTERN.lastIndex = 0;
    if (requireMatch) {
      const [, , relativeKeyword, , specifier] = requireMatch;
      const isRelative = Boolean(relativeKeyword);
      const key = `require:${isRelative ? "relative" : "absolute"}:${specifier}`;
      if (!dependencies.has(key)) {
        dependencies.set(key, {
          kind: "require",
          ...(isRelative ? { isRelative: true } : {}),
          specifier
        });
      }
      continue;
    }

    const includeMatch = INCLUDE_PATTERN.exec(raw);
    INCLUDE_PATTERN.lastIndex = 0;
    if (includeMatch) {
      const mixin = includeMatch[3];
      const key = `mixin:${mixin}`;
      if (!dependencies.has(key)) {
        dependencies.set(key, {
          kind: "mixin",
          specifier: mixin
        });
      }
    }
  }

  return Array.from(dependencies.values());
}

function resolveRubyDependencies(
  rawDependencies: readonly RawRubyDependency[],
  absolutePath: string,
  workspaceRoot: string,
  files: ListedFiles | undefined
): DependencyEntry[] {
  const directory = path.dirname(absolutePath);
  const resolved: DependencyEntry[] = rawDependencies.map((entry) => ({
    specifier: entry.specifier,
    resolvedPath: entry.kind === "require"
      ? resolveRequirePath(directory, workspaceRoot, entry.specifier, Boolean(entry.isRelative), files)
      : undefined,
    symbols: [],
    kind: "import"
  }));
  return resolved.sort((left, right) => compareText(left.specifier, right.specifier));
}

/** Whether a top-level line of the code, its comments written over, is the guard that runs the file only as the program. */
function hasMainGuard(code: string): boolean {
  return code.split(/\r?\n/).some((line) => MAIN_GUARD_PATTERN.test(line));
}

function consumeBlockComment(lines: string[], startIndex: number): { lines: string[]; nextIndex: number } {
  const collected: string[] = [];
  let index = startIndex;
  const first = lines[index];
  const start = first.replace(/^\s*=begin\b\s*/i, "");
  if (start) {
    collected.push(start.trimEnd());
  }
  index += 1;
  while (index < lines.length) {
    const current = lines[index];
    if (BLOCK_COMMENT_END.test(current)) {
      const before = current.replace(/\s*=end\b.*/i, "");
      if (before.trim()) {
        collected.push(before.trimEnd());
      }
      break;
    }
    collected.push(current);
    index += 1;
  }
  return {
    lines: collected,
    nextIndex: index
  };
}

function normalizeLineComment(line: string): string {
  return line.replace(/^\s*#\s?/, "").replace(/\s+$/u, "");
}

function parseAttrSymbols(value: string): string[] {
  return value
    .split(",")
    .map(segment => segment.trim())
    .filter(Boolean)
    .map(segment => segment.replace(/^:/, ""))
    .map(symbol => symbol.replace(/\s+.*$/, ""));
}

function resolveRequirePath(directory: string, workspaceRoot: string, specifier: string, isRelative: boolean, files: ListedFiles | undefined): string | undefined {
  if (!isRelative) {
    return undefined;
  }

  const baseCandidate = path.resolve(directory, specifier);
  const candidates = [baseCandidate, `${baseCandidate}.rb`, path.join(baseCandidate, "init.rb")];

  for (const candidate of candidates) {
    const relative = toWorkspaceRelativePath(candidate, workspaceRoot);
    if (!relative) {
      continue;
    }

    if (pathKind(candidate, files) !== "file") {
      continue;
    }

    return relative;
  }

  return undefined;
}

function parseRubyDocumentation(rawLines: string[]): SymbolDocumentation | undefined {
  const normalized = trimEmptyEdges(rawLines.map(line => line.replace(/\s+$/u, "")));
  if (!normalized.length) {
    return undefined;
  }

  const documentation: SymbolDocumentation = {
    source: "yard"
  };

  const plainLines: string[] = [];
  const tagPattern = /^@(\w+)\s*(.*)$/;
  let currentExample: { title?: string; buffer: string[] } | null = null;

  const flushExample = (): void => {
    if (!currentExample) {
      return;
    }
    const code = currentExample.buffer.join("\n").trimEnd();
    documentation.examples = mergeExamples(documentation.examples, [
      {
        description: currentExample.title || undefined,
        code: code || undefined,
        language: code ? "ruby" : undefined
      }
    ]);
    currentExample = null;
  };

  for (let index = 0; index < normalized.length; index += 1) {
    const line = normalized[index];
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentExample) {
        currentExample.buffer.push("");
      } else {
        plainLines.push("");
      }
      continue;
    }

    const tagMatch = tagPattern.exec(trimmed);
    tagPattern.lastIndex = 0;
    if (tagMatch) {
      flushExample();
      const tag = tagMatch[1].toLowerCase();
      const payload = tagMatch[2]?.trim() ?? "";
      switch (tag) {
        case "param": {
          const parameter = parseParamTag(payload);
          if (parameter) {
            documentation.parameters = mergeParameters(documentation.parameters, [parameter]);
          }
          break;
        }
        case "return":
        case "returns": {
          const text = payload || undefined;
          if (text) {
            documentation.returns = documentation.returns ? `${documentation.returns}\n\n${text}` : text;
          }
          break;
        }
        case "raise":
        case "exception": {
          const exception = parseExceptionTag(payload);
          if (exception) {
            documentation.exceptions = mergeExceptions(documentation.exceptions, [exception]);
          }
          break;
        }
        case "example": {
          currentExample = {
            title: payload || undefined,
            buffer: []
          };
          break;
        }
        case "see": {
          const link = parseLinkTag(payload);
          if (link) {
            documentation.links = mergeLinks(documentation.links, [link]);
          }
          break;
        }
        case "deprecated":
        case "note":
        case "todo":
        case "since": {
          const fragment = `${capitalize(tag)}: ${payload}`;
          documentation.remarks = documentation.remarks
            ? `${documentation.remarks}\n\n${fragment}`
            : fragment;
          break;
        }
        default: {
          plainLines.push(line);
        }
      }
      continue;
    }

    if (currentExample) {
      currentExample.buffer.push(line);
      continue;
    }

    plainLines.push(line);
  }

  flushExample();

  const sections = splitSections(plainLines);
  if (sections.length) {
    const [intro, ...rest] = sections;
    const paragraphs = toParagraphs(intro.lines);
    if (paragraphs.length) {
      documentation.summary = paragraphs[0];
      if (paragraphs.length > 1) {
        documentation.remarks = documentation.remarks
          ? `${documentation.remarks}\n\n${paragraphs.slice(1).join("\n\n")}`
          : paragraphs.slice(1).join("\n\n");
      }
    }

    for (const section of rest) {
      const heading = section.heading?.toLowerCase();
      if (!heading) {
        continue;
      }
      const text = section.lines.join("\n").trim();
      if (!text) {
        continue;
      }
      if (["parameters", "parameter", "arguments", "args"].includes(heading)) {
        documentation.parameters = mergeParameters(
          documentation.parameters,
          parseParameterList(section.lines)
        );
        continue;
      }
      if (["returns", "return"].includes(heading)) {
        documentation.returns = documentation.returns ? `${documentation.returns}\n\n${text}` : text;
        continue;
      }
      if (["raises", "raise", "exceptions", "exception"].includes(heading)) {
        documentation.exceptions = mergeExceptions(
          documentation.exceptions,
          parseBulletList(section.lines).map(entry => ({ type: entry.name, description: entry.description }))
        );
        continue;
      }
      if (["examples", "example"].includes(heading)) {
        documentation.examples = mergeExamples(
          documentation.examples,
          [
            {
              description: undefined,
              code: text,
              language: "ruby"
            }
          ]
        );
        continue;
      }
      documentation.rawFragments = [...(documentation.rawFragments ?? []), `# ${section.heading}\n${text}`];
    }
  }

  documentation.links = mergeLinks(documentation.links, extractLinks(normalized.join("\n")));

  return hasDocContent(documentation) ? documentation : undefined;
}

function splitSections(lines: string[]): Array<{ heading?: string; lines: string[] }> {
  const sections: Array<{ heading?: string; lines: string[] }> = [];
  let current: { heading?: string; lines: string[] } = { heading: undefined, lines: [] };

  const flush = (): void => {
    if (current.lines.some(line => line.trim())) {
      sections.push({
        heading: current.heading,
        lines: trimEmptyEdges([...current.lines])
      });
    }
    current = { heading: undefined, lines: [] };
  };

  for (const line of lines) {
    const headingMatch = /^#+\s+(.*)$/.exec(line.trim());
    if (headingMatch) {
      flush();
      current.heading = headingMatch[1].trim();
      continue;
    }
    current.lines.push(line);
  }

  flush();
  return sections;
}

function parseParamTag(payload: string): SymbolDocumentationParameter | undefined {
  if (!payload) {
    return undefined;
  }
  const parts = payload.split(/\s+/);
  if (!parts.length) {
    return undefined;
  }
  const name = parts.shift() ?? "param";
  let description = parts.join(" ").trim();
  description = description.replace(/^\[[^\]]+\]\s*/, "");
  return {
    name,
    description: description || undefined
  };
}

function parseExceptionTag(payload: string): SymbolDocumentationException | undefined {
  if (!payload) {
    return undefined;
  }
  const parts = payload.split(/\s+/);
  const type = parts.shift() ?? "Error";
  const description = parts.join(" ");
  return {
    type,
    description: description || undefined
  };
}

function parseLinkTag(payload: string): SymbolDocumentationLink | undefined {
  if (!payload) {
    return undefined;
  }
  const segments = payload.split(/\s+/);
  if (!segments.length) {
    return undefined;
  }
  if (segments.length === 1) {
    const target = segments[0];
    return {
      kind: inferLinkKind(target),
      target
    };
  }
  const target = segments.pop();
  if (!target) {
    return undefined;
  }
  return {
    kind: inferLinkKind(target),
    target,
    text: segments.join(" ") || undefined
  };
}

function inferLinkKind(target: string): SymbolDocumentationLinkKind {
  const normalized = target.trim();
  if (!normalized) {
    return "unknown";
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(normalized)) {
    return "href";
  }

  if (normalized.startsWith("#") || normalized.startsWith("./") || normalized.startsWith("../") || normalized.startsWith("/")) {
    return "href";
  }

  return "cref";
}

function parseParameterList(lines: string[]): SymbolDocumentationParameter[] {
  return parseBulletList(lines).map(entry => ({
    name: entry.name,
    description: entry.description
  }));
}

function parseBulletList(
  lines: string[]
): Array<{ name: string; description: string }> {
  const entries: Array<{ name: string; description: string[] }> = [];
  let current: { name: string; description: string[] } | undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (current) {
        current.description.push("");
      }
      continue;
    }

    const bulletMatch = /^[-*+]\s*(.*)$/.exec(trimmed);
    const content = bulletMatch ? bulletMatch[1].trim() : trimmed;
    const nameMatch = /^(?:`([^`]+)`|([A-Za-z0-9_]+))(?:\s*-\s*(.*))?$/.exec(content);
    if (nameMatch) {
      if (current) {
        entries.push(current);
      }
      const name = nameMatch[1] ?? nameMatch[2] ?? content;
      const description = nameMatch[3] ? [nameMatch[3]] : [];
      current = { name, description };
      continue;
    }

    if (current) {
      current.description.push(content);
    }
  }

  if (current) {
    entries.push(current);
  }

  return entries.map(entry => ({
    name: entry.name,
    description: entry.description.join("\n").trim()
  }));
}

function toParagraphs(lines: string[]): string[] {
  const paragraphs: string[] = [];
  let buffer: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      if (buffer.length) {
        paragraphs.push(buffer.join(" ").trim());
        buffer = [];
      }
      continue;
    }
    buffer.push(line.trim());
  }

  if (buffer.length) {
    paragraphs.push(buffer.join(" ").trim());
  }

  return paragraphs;
}

function trimEmptyEdges(lines: string[]): string[] {
  let start = 0;
  while (start < lines.length && !lines[start].trim()) {
    start += 1;
  }
  let end = lines.length - 1;
  while (end >= start && !lines[end].trim()) {
    end -= 1;
  }
  return lines.slice(start, end + 1);
}

function mergeParameters(
  current: SymbolDocumentationParameter[] | undefined,
  additions: SymbolDocumentationParameter[] | undefined
): SymbolDocumentationParameter[] | undefined {
  if (!additions?.length) {
    return current;
  }
  const existing = current ?? [];
  return [...existing, ...additions];
}

function mergeExceptions(
  current: SymbolDocumentationException[] | undefined,
  additions: SymbolDocumentationException[] | undefined
): SymbolDocumentationException[] | undefined {
  if (!additions?.length) {
    return current;
  }
  const existing = current ?? [];
  return [...existing, ...additions];
}

function mergeExamples(
  current: SymbolDocumentationExample[] | undefined,
  additions: SymbolDocumentationExample[] | undefined
): SymbolDocumentationExample[] | undefined {
  if (!additions?.length) {
    return current;
  }
  const existing = current ?? [];
  return [...existing, ...additions];
}

function mergeLinks(
  current: SymbolDocumentationLink[] | undefined,
  additions: SymbolDocumentationLink[] | undefined
): SymbolDocumentationLink[] | undefined {
  if (!additions?.length) {
    return current;
  }
  const existing = current ?? [];
  const seen = new Set(existing.map(link => `${link.kind}:${link.target}`));
  const combined = [...existing];
  for (const link of additions) {
    const key = `${link.kind}:${link.target}`;
    if (!seen.has(key)) {
      combined.push(link);
      seen.add(key);
    }
  }
  return combined;
}

function extractLinks(text: string): SymbolDocumentationLink[] {
  const links: SymbolDocumentationLink[] = [];
  const markdownLink = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = markdownLink.exec(text)) !== null) {
    links.push({
      kind: "href",
      target: match[2],
      text: match[1]
    });
  }
  const urlPattern = /(https?:\/\/[^)\s]+)/g;
  while ((match = urlPattern.exec(text)) !== null) {
    links.push({
      kind: "href",
      target: match[1]
    });
  }
  return links;
}

function hasDocContent(doc: SymbolDocumentation): boolean {
  return Boolean(
    doc.summary ||
      doc.remarks ||
      doc.returns ||
      (doc.parameters && doc.parameters.length) ||
      (doc.exceptions && doc.exceptions.length) ||
      (doc.examples && doc.examples.length) ||
      (doc.links && doc.links.length) ||
      (doc.rawFragments && doc.rawFragments.length)
  );
}

function capitalize(value: string): string {
  if (!value) {
    return value;
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}
