/**
 * Python adapter: tree-sitter symbols and import resolution across the workspace.
 *
 * A module's public symbols are its top-level classes, functions and assignments
 * and the public members of its classes (methods, properties, fields, nested
 * classes), with docstrings parsed by `python.docstring.ts`.
 *
 * Dependencies follow the language's import semantics rather than its text:
 *
 * - `from M import name` depends on M's own file and on the file where `name`
 *   is defined, followed through the `from .x import name` re-exports of a
 *   package's `__init__.py`; a name that is a submodule depends on that module.
 * - `import a.b.c [as m]` depends on module `a.b.c`, and `m.X` (or `a.b.c.X`)
 *   used anywhere in the file depends on where `X` is defined.
 * - `from M import *` depends on M and, for every public name of M the file
 *   uses, on where that name is defined.
 * - Imports inside functions and under `if TYPE_CHECKING:` count like any other;
 *   import text inside strings and comments does not, because the parser sees it
 *   for what it is.
 *
 * An absolute module is looked up, in order, beside the importing file, at the
 * root of the package the file belongs to, at the workspace root and under its
 * `src/`; a module found nowhere is recorded by name as an external dependency.
 *
 * A module whose top level holds `if __name__ == "__main__":` is the program's
 * entry point; the guard inside a function or a class, or in a string or a
 * comment, is not.
 */

import { pythonSyntax } from "../../languages";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import type { FactCodec } from "../../tooling/extractionCache";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, type SourceReads } from "../../tooling/sourceText";
import { folderChildren, type ListedFiles } from "../../tooling/workspaceProbes";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, SymbolDocumentation, TypeReference } from "../core";
import type { LineSpan, SymbolPart } from "../coreTypes";
import { paragraph, type PartShape } from "../symbolParts";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { parseDocstring } from "./python.docstring";
import { shapeOfType, signatureParts } from "./python.parts";
import { readTree, unreadLines, type SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// Facts about one module
// ---------------------------------------------------------------------------

interface ImportedName {
  name:  string;
  alias: string;
}

/** One import statement, as written. `level` counts the leading dots of a relative import. */
interface ModuleImport {
  module:    string[];
  level:     number;
  /** The names of a `from` import; absent for `import M`. */
  names?:    ImportedName[];
  wildcard:  boolean;
  /** The `as` name of `import M as alias`. */
  alias?:    string;
}

interface Declared {
  name:           string;
  qualifiedName:  string;
  kind:           string;
  line:           number;
  character:      number;
  documentation?: SymbolDocumentation;
  typeReferences: TypeReference[];
  members:        Declared[];
  /** What it is made of: a class's attributes and what it does, what a function takes and gives. */
  parts:          SymbolPart[];
  /** What an annotation says of an attribute or a variable; it stands in its class's {@link parts}. */
  shape?:         PartShape;
}

interface ModuleFacts {
  /** The lines the grammar could not read (`unreadLines` of `treeSitter.ts`), which the file's doc names. */
  unreadLines:  LineSpan[];
  imports:      ModuleImport[];
  declarations: Declared[];
  /** Every name bound at module level, public or not. */
  boundNames:   Set<string>;
  /** The names listed in `__all__`, when it is a literal list. */
  all?:         string[];
  /** Every bare identifier the module uses. */
  identifiers:  Set<string>;
  /** Every `a.b.c` chain the module uses, longest form only. */
  chains:       string[][];
  /** Whether the module's top level holds the `if __name__ == "__main__":` guard. */
  mainGuard:    boolean;
}

const FUTURE_MODULE = "__future__";

function position(node: SyntaxNode): { line: number; character: number } {
  return { line: node.startPosition.row + 1, character: node.startPosition.column + 1 };
}

function dottedParts(node: SyntaxNode | null): string[] {
  if (!node) return [];
  if (node.type === "identifier") return [node.text];
  return node.namedChildren.filter((child) => child.type === "identifier").map((child) => child.text);
}

/** Reads an import statement into its module path and bound names. */
function readImport(node: SyntaxNode): ModuleImport[] {
  if (node.type === "import_statement") {
    const imports: ModuleImport[] = [];
    for (const child of node.namedChildren) {
      if (child.type === "dotted_name") {
        imports.push({ module: dottedParts(child), level: 0, wildcard: false });
      } else if (child.type === "aliased_import") {
        imports.push({ module: dottedParts(child.childForFieldName("name")), level: 0, wildcard: false, alias: child.childForFieldName("alias")?.text });
      }
    }
    return imports;
  }

  const moduleNode = node.childForFieldName("module_name");
  let level  = 0;
  let module: string[];
  if (moduleNode?.type === "relative_import") {
    level  = moduleNode.namedChildren.find((child) => child.type === "import_prefix")?.text.length ?? 0;
    module = dottedParts(moduleNode.namedChildren.find((child) => child.type === "dotted_name") ?? null);
  } else {
    module = dottedParts(moduleNode);
  }

  const names: ImportedName[] = [];
  let wildcard = false;
  for (const child of node.namedChildren) {
    if (child.id === moduleNode?.id) continue;
    if (child.type === "dotted_name") {
      names.push({ name: child.text, alias: child.text });
    } else if (child.type === "aliased_import") {
      const name = child.childForFieldName("name")?.text ?? "";
      names.push({ name, alias: child.childForFieldName("alias")?.text ?? name });
    } else if (child.type === "wildcard_import") {
      wildcard = true;
    }
  }
  return [{ module, level, names, wildcard }];
}

/** Statements at module level, looking inside `if` and `try` blocks, whose bindings are module-level too. */
function* moduleStatements(block: SyntaxNode): Generator<SyntaxNode> {
  for (const statement of block.namedChildren) {
    if (statement.type === "if_statement" || statement.type === "try_statement") {
      for (const child of statement.namedChildren) {
        if (child.type === "block") {
          yield* moduleStatements(child);
        } else if (child.type.endsWith("_clause")) {
          const inner = child.namedChildren.find((grandchild) => grandchild.type === "block");
          if (inner) yield* moduleStatements(inner);
        }
      }
    } else {
      yield statement;
    }
  }
}

/** The literal text of a string node: its `string_content` parts, without quotes, prefix or interpolations. */
function stringContent(node: SyntaxNode): string {
  return node.namedChildren.filter((child) => child.type === "string_content").map((child) => child.text).join("");
}

function docstringOf(body: SyntaxNode | null): SymbolDocumentation | undefined {
  const first = body?.namedChildren[0];
  const text  = first?.type === "expression_statement" && first.namedChildren[0]?.type === "string"
    ? stringContent(first.namedChildren[0])
    : undefined;
  const normalized = text ? normalizeDocstring(text) : "";
  return normalized ? parseDocstring(normalized) : undefined;
}

/** Trims a docstring's blank edges and removes the indentation its position in the source gave it. */
function normalizeDocstring(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) return "";

  let indent = Infinity;
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    indent = Math.min(indent, line.match(/^\s*/)![0].length);
  }
  const body = lines.map((line, index) => (index === 0 || !Number.isFinite(indent) ? line.trim() : line.slice(indent)));
  return body.join("\n").trim();
}

/** A plain or dotted Python identifier (e.g. `Money` or `pkg.mod.Money`), used to read string-quoted forward references. */
const DOTTED_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/u;

/** The names a type annotation mentions, minus builtins; names inside `[...]` are type arguments, and qualified names keep only their final type name. */
function typeNames(node: SyntaxNode, role: TypeReference["role"], parameterName?: string, into: TypeReference[] = []): TypeReference[] {
  const add = (raw: string, nameRole: TypeReference["role"]) => {
    const name = raw.slice(raw.lastIndexOf(".") + 1);
    if (!name || pythonSyntax.isFrameworkType(name) || name === "None") return;
    if (into.some((reference) => reference.name === name && reference.role === nameRole && reference.parameterName === parameterName)) return;
    into.push(parameterName ? { name, role: nameRole, parameterName } : { name, role: nameRole });
  };
  const visit = (current: SyntaxNode, currentRole: TypeReference["role"]): void => {
    switch (current.type) {
      case "identifier":
        add(current.text, currentRole);
        return;
      case "attribute": {
        const attribute = current.childForFieldName("attribute")?.text;
        if (attribute) add(attribute, currentRole);
        return;
      }
      case "string": {
        const text = stringContent(current).trim();
        if (DOTTED_IDENTIFIER.test(text)) add(text, currentRole);
        return;
      }
      case "type_parameter":
        for (const child of current.namedChildren) visit(child, "type-argument");
        return;
      case "generic_type": {
        const [head, ...rest] = current.namedChildren;
        if (head) visit(head, currentRole);
        if (head?.text.replace(/\s+/gu, "").split(".").pop() === "Literal") return;
        for (const child of rest) visit(child, currentRole);
        return;
      }
      case "subscript": {
        const value = current.childForFieldName("value");
        if (value) visit(value, currentRole);
        if (value?.text.replace(/\s+/gu, "").split(".").pop() === "Literal") return;
        for (const child of current.namedChildren) {
          if (child !== value) visit(child, "type-argument");
        }
        return;
      }
      default:
        for (const child of current.namedChildren) visit(child, currentRole);
    }
  };
  visit(node, role);
  return into;
}

function decoratorNames(node: SyntaxNode): string[] {
  return node.namedChildren
    .filter((child) => child.type === "decorator")
    .map((child) => child.namedChildren[0])
    .map((expression) => (expression?.type === "call" ? expression.childForFieldName("function")?.text : expression?.text) ?? "");
}

const namesInType = (type: SyntaxNode): TypeReference[] => typeNames(type, "property");

/** The library's classes whose subclasses list values by name. */
const ENUMERATIONS: ReadonlySet<string> = new Set(["Enum", "IntEnum", "StrEnum", "Flag", "IntFlag", "TextChoices", "IntegerChoices"]);

/** Reads a class or function definition, with its members when it is a class. */
function readDefinition(statement: SyntaxNode, scope: string[], insideClass: boolean): Declared | undefined {
  let node       = statement;
  let decorators: string[] = [];
  if (statement.type === "decorated_definition") {
    decorators = decoratorNames(statement);
    node       = statement.childForFieldName("definition") ?? statement;
  }
  if (node.type !== "class_definition" && node.type !== "function_definition") return undefined;
  if (decorators.some((name) => name.endsWith(".setter") || name.endsWith(".deleter"))) return undefined;

  const nameNode = node.childForFieldName("name");
  if (!nameNode) return undefined;
  const name          = nameNode.text;
  const qualifiedName = [...scope, name].join(".");
  const body          = node.childForFieldName("body");
  const { line, character } = position(nameNode);

  if (node.type === "class_definition") {
    const typeReferences: TypeReference[] = [];
    for (const base of node.childForFieldName("superclasses")?.namedChildren ?? []) {
      if (base.type === "keyword_argument") continue;
      typeNames(base, "extends", undefined, typeReferences);
    }
    const members: Declared[] = [];
    for (const child of body?.namedChildren ?? []) {
      const member = readMember(child, [...scope, name]);
      if (member && !members.some((existing) => existing.name === member.name)) members.push(member);
    }
    const enumerates = typeReferences.some((base) => ENUMERATIONS.has(base.name));
    const parts = members.filter(published).map((member): SymbolPart => ({
      name: member.name,
      ...(member.kind === "method" ? { role: "does" as const } : enumerates && member.kind === "field" ? { role: "choice" as const } : member.shape ?? {}),
      ...paragraph(member.documentation?.summary),
      symbol: { name: member.name, line: member.line }
    }));
    const documentation = docstringOf(body);
    // What making one takes: most classes name what they hold nowhere else.
    const maker = (body?.namedChildren ?? []).map((child) => (child.type === "decorated_definition" ? child.childForFieldName("definition") : child))
      .find((child) => child?.type === "function_definition" && child.childForFieldName("name")?.text === "__init__");
    if (maker) parts.unshift(...signatureParts(maker, docstringOf(maker.childForFieldName("body")) ?? documentation, true, namesInType).filter((part) => part.role === "takes"));
    return { name, qualifiedName, kind: "class", line, character, documentation, typeReferences, members, parts };
  }

  const kind = decorators.includes("property") ? "property" : insideClass ? "method" : "function";
  const typeReferences: TypeReference[] = [];
  for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
    const type = parameter.childForFieldName("type");
    if (!type) continue;
    const parameterName = parameter.childForFieldName("name")?.text ?? parameter.namedChildren[0]?.text;
    typeNames(type, "parameter", parameterName, typeReferences);
  }
  const returnType = node.childForFieldName("return_type");
  if (returnType) typeNames(returnType, "return", undefined, typeReferences);
  const documentation = docstringOf(body);
  const property = kind === "property";
  return {
    name, qualifiedName, kind, line, character, documentation, typeReferences, members: [],
    parts: property ? [] : signatureParts(node, documentation, insideClass, namesInType),
    ...(property ? { shape: shapeOfType(returnType, namesInType) } : {})
  };
}

function readMember(statement: SyntaxNode, scope: string[]): Declared | undefined {
  const assigned = readAssignment(statement, scope, "field");
  return assigned ?? readDefinition(statement, scope, true);
}

/** A module-level or class-level assignment to one plain name. */
function readAssignment(statement: SyntaxNode, scope: string[], kind: string): Declared | undefined {
  const assignment = statement.type === "expression_statement" ? statement.namedChildren[0] : undefined;
  if (assignment?.type !== "assignment") return undefined;
  const left = assignment.childForFieldName("left");
  if (left?.type !== "identifier") return undefined;
  const type = assignment.childForFieldName("type");
  const { line, character } = position(left);
  return {
    name:           left.text,
    qualifiedName:  [...scope, left.text].join("."),
    kind,
    line,
    character,
    typeReferences: type ? typeNames(type, "property") : [],
    members:        [],
    // A module's own variable says what it is by itself; a class's attribute says it in the class.
    parts:          type && scope.length === 0 ? [{ name: "", ...shapeOfType(type, namesInType) }] : [],
    ...(type ? { shape: shapeOfType(type, namesInType) } : {})
  };
}

function readAll(statement: SyntaxNode): string[] | undefined {
  const assignment = statement.type === "expression_statement" ? statement.namedChildren[0] : undefined;
  if (assignment?.type !== "assignment" || assignment.childForFieldName("left")?.text !== "__all__") return undefined;
  const right = assignment.childForFieldName("right");
  if (right?.type !== "list" && right?.type !== "tuple") return undefined;
  return right.namedChildren
    .filter((child) => child.type === "string")
    .map((child) => stringContent(child));
}

/** Collects every identifier and attribute chain used anywhere in the module. */
function collectUses(root: SyntaxNode, facts: ModuleFacts): void {
  const visit = (node: SyntaxNode): void => {
    if (node.type === "import_statement" || node.type === "import_from_statement" || node.type === "future_import_statement") return;
    if (node.type === "attribute") {
      const chain = attributeChain(node);
      if (chain) {
        facts.chains.push(chain);
        facts.identifiers.add(chain[0]);
        return;
      }
    }
    if (node.type === "identifier") {
      facts.identifiers.add(node.text);
      return;
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
}

function attributeChain(node: SyntaxNode): string[] | undefined {
  const object    = node.childForFieldName("object");
  const attribute = node.childForFieldName("attribute");
  if (!object || !attribute) return undefined;
  if (object.type === "identifier") return [object.text, attribute.text];
  if (object.type === "attribute") {
    const inner = attributeChain(object);
    return inner ? [...inner, attribute.text] : undefined;
  }
  return undefined;
}

/** Whether `condition` is the main guard, `__name__ == "__main__"`: either quote style, either operand order, in parentheses or not. */
function isMainGuard(condition: SyntaxNode | null): boolean {
  if (!condition) return false;
  if (condition.type === "parenthesized_expression") return isMainGuard(condition.namedChildren[0] ?? null);
  if (condition.type !== "comparison_operator" || condition.children.length !== 3) return false;
  const [left, operator, right] = condition.children;
  if (operator.type !== "==") return false;
  const isName = (node: SyntaxNode): boolean => node.type === "identifier" && node.text === "__name__";
  const isMain = (node: SyntaxNode): boolean => node.type === "string" && stringContent(node) === "__main__";
  return (isName(left) && isMain(right)) || (isMain(left) && isName(right));
}

async function extractFacts(source: string): Promise<ModuleFacts> {
  const facts: ModuleFacts = { unreadLines: [], imports: [], declarations: [], boundNames: new Set(), identifiers: new Set(), chains: [], mainGuard: false };
  await readTree("python", source, (root) => {
    facts.unreadLines = unreadLines(root);
    const visitImports = (node: SyntaxNode): void => {
      if (node.type === "import_statement" || node.type === "import_from_statement") {
        facts.imports.push(...readImport(node));
        return;
      }
      for (const child of node.namedChildren) visitImports(child);
    };
    visitImports(root);

    for (const statement of moduleStatements(root)) {
      const all = readAll(statement);
      if (all) {
        facts.all = all;
        continue;
      }
      const declared = readAssignment(statement, [], "variable") ?? readDefinition(statement, [], false);
      if (!declared) continue;
      facts.boundNames.add(declared.name);
      if (!facts.declarations.some((existing) => existing.name === declared.name)) facts.declarations.push(declared);
    }
    for (const entry of facts.imports) {
      for (const name of entry.names ?? []) facts.boundNames.add(name.alias);
      if (!entry.names) facts.boundNames.add(entry.alias ?? entry.module[0]);
    }

    collectUses(root, facts);
    facts.mainGuard = root.namedChildren.some((statement) => statement.type === "if_statement" && isMainGuard(statement.childForFieldName("condition")));
  });
  return facts;
}

// ---------------------------------------------------------------------------
// Workspace: module facts by file, and import resolution
// ---------------------------------------------------------------------------

// Kept for one generation, the run its file index names, with `directoryCache` below: a run with another index, or
// none, begins with nothing, so a process that generates commit after commit in one folder never reads another's.
const factsCache = new Map<string, Promise<ModuleFacts>>();
let factsRun: WorkspaceFileIndex | undefined;
function beginRun(fileIndex: WorkspaceFileIndex | undefined): void {
  if (fileIndex === undefined || fileIndex !== factsRun) {
    factsCache.clear();
  }
  factsRun = fileIndex;
}

type PackedPythonFacts = Omit<ModuleFacts, "boundNames" | "identifiers"> & {
  boundNames: string[];
  identifiers: string[];
};

const PYTHON_FACTS_CODEC: FactCodec<ModuleFacts> = {
  pack: (facts): PackedPythonFacts => ({
    ...facts,
    boundNames: Array.from(facts.boundNames),
    identifiers: Array.from(facts.identifiers)
  }),
  unpack: (raw): ModuleFacts => {
    const packed = raw as PackedPythonFacts;
    return {
      ...packed,
      boundNames: new Set(packed.boundNames),
      identifiers: new Set(packed.identifiers)
    };
  }
};

type PythonReads = SourceReads & ListedFiles & Partial<Pick<WorkspaceFileIndex, "extractionCache">>;

async function moduleFacts(absolutePath: string, workspaceRoot: string, reads: PythonReads | undefined): Promise<ModuleFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) return cached;
  const extract = (): Promise<ModuleFacts> => readSourceText(absolutePath, reads).then(extractFacts);
  const facts = reads?.extractionCache
    ? reads.extractionCache.getOrExtract(
        normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)),
        absolutePath,
        "python",
        extract,
        PYTHON_FACTS_CODEC
      )
    : extract();
  factsCache.set(absolutePath, facts);
  facts.then(undefined, () => {
    if (factsCache.get(absolutePath) === facts) factsCache.delete(absolutePath);
  });
  return facts;
}

/**
 * Whether `candidate` exists as a file with exactly that name: Python imports are case-sensitive even where the
 * filesystem is not. Asked of the run's listing (`folderChildren`), whose names are as written; since 2026-11-22, when
 * it stopped asking the disk for each folder's entries and each file's kind.
 */
function isFile(candidate: string, files: ListedFiles | undefined): boolean {
  return folderChildren(path.dirname(candidate), files)?.files.has(path.basename(candidate)) === true;
}

/** The file for module `parts` under `base`: `a/b.py`, else `a/b/__init__.py`; `base/__init__.py` for no parts. */
function probeModule(base: string, parts: string[], files: ListedFiles | undefined): string | undefined {
  if (parts.length === 0) {
    const init = path.join(base, "__init__.py");
    return isFile(init, files) ? init : undefined;
  }
  const stem = path.join(base, ...parts);
  if (isFile(`${stem}.py`, files)) return `${stem}.py`;
  const init = path.join(stem, "__init__.py");
  return isFile(init, files) ? init : undefined;
}

/** Where an absolute import is looked up from `importer`, in order. */
function importRoots(importer: string, workspaceRoot: string, files: ListedFiles | undefined): string[] {
  const directory = path.dirname(importer);
  const roots     = [directory];
  if (isFile(path.join(directory, "__init__.py"), files)) {
    let top = directory;
    while (path.dirname(top) !== top && isFile(path.join(path.dirname(top), "__init__.py"), files)) top = path.dirname(top);
    roots.push(path.dirname(top));
  }
  roots.push(workspaceRoot, path.join(workspaceRoot, "src"));
  return Array.from(new Set(roots));
}

function resolveModule(entry: ModuleImport, importer: string, workspaceRoot: string, files: ListedFiles | undefined): string | undefined {
  if (entry.level > 0) {
    let base = path.dirname(importer);
    for (let up = 1; up < entry.level; up += 1) base = path.dirname(base);
    return probeModule(base, entry.module, files);
  }
  if (entry.module[0] === FUTURE_MODULE) return undefined;
  for (const root of importRoots(importer, workspaceRoot, files)) {
    const found = probeModule(root, entry.module, files);
    if (found) return found;
  }
  return undefined;
}

/** For a package's `__init__.py`, the file of its submodule `name`; otherwise nothing. */
function submoduleOf(moduleFile: string, name: string, files: ListedFiles | undefined): string | undefined {
  return path.basename(moduleFile) === "__init__.py" ? probeModule(path.dirname(moduleFile), [name], files) : undefined;
}

/** The file that declares a name, and the name it declares it under; no name where the file itself is meant. */
export interface Origin {
  file:  string;
  name?: string;
}

/** The public names of a module: `__all__` when it says, else every bound name without a leading underscore. */
async function publicNames(moduleFile: string, workspaceRoot: string, reads: PythonReads | undefined): Promise<Set<string>> {
  const facts = await moduleFacts(moduleFile, workspaceRoot, reads);
  return new Set(facts.all ?? Array.from(facts.boundNames).filter((name) => !name.startsWith("_")));
}

/** Where `name`, as exported by `moduleFile`, is defined: the module itself, a submodule, or the file a re-export leads to. */
async function originOf(moduleFile: string, name: string, workspaceRoot: string, reads: PythonReads | undefined, seen = new Set<string>()): Promise<Origin | undefined> {
  const key = `${moduleFile}|${name}`;
  if (seen.has(key)) return undefined;
  seen.add(key);

  const facts = await moduleFacts(moduleFile, workspaceRoot, reads);
  if (facts.boundNames.has(name) && facts.declarations.some((declared) => declared.name === name)) {
    return { file: moduleFile, name };
  }

  for (const entry of facts.imports) {
    if (entry.names) {
      const imported = entry.names.find((candidate) => candidate.alias === name);
      if (!imported) continue;
      const target = resolveModule(entry, moduleFile, workspaceRoot, reads);
      if (!target) return undefined;
      const submodule = submoduleOf(target, imported.name, reads);
      return submodule ? { file: submodule } : originOf(target, imported.name, workspaceRoot, reads, seen);
    }
    if ((entry.alias ?? entry.module[0]) === name) {
      const target = resolveModule(entry, moduleFile, workspaceRoot, reads);
      return target ? { file: target } : undefined;
    }
  }

  const submodule = submoduleOf(moduleFile, name, reads);
  if (submodule) return { file: submodule };

  for (const entry of facts.imports) {
    if (!entry.wildcard) continue;
    const target = resolveModule(entry, moduleFile, workspaceRoot, reads);
    if (!target || !(await publicNames(target, workspaceRoot, reads)).has(name)) continue;
    const origin = await originOf(target, name, workspaceRoot, reads, seen);
    if (origin) return origin;
  }
  return undefined;
}

/**
 * Where a name that is written outside Python leads (`requests.adapters.HTTPAdapter`, as Sphinx's `automodule` and its
 * kin name what they document): the module whose file the longest beginning of the name finds under the first of
 * `roots` that holds one, and from there the file that declares the rest, as an import of it would be followed.
 * Nothing where no file here is that module. Paths are absolute.
 */
export async function pythonOriginOf(name: string, roots: readonly string[], workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<Origin | undefined> {
  if (!DOTTED_IDENTIFIER.test(name)) return undefined;
  const parts = name.split(".");
  for (const root of roots) {
    for (let length = parts.length; length > 0; length -= 1) {
      const moduleFile = probeModule(root, parts.slice(0, length), fileIndex);
      if (!moduleFile) continue;
      if (length === parts.length) return { file: moduleFile };
      beginRun(fileIndex);
      return (await originOf(moduleFile, parts[length], workspaceRoot, fileIndex)) ?? { file: moduleFile };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Adapter output
// ---------------------------------------------------------------------------

function published(declared: Declared): boolean {
  return !declared.name.startsWith("_");
}

/** A name bound to a module by an import: `import a.b.c` binds `a` to the whole path, `import a.b.c as m` and `from a.b import c` bind one name. */
interface ModuleBinding {
  module: string[];
  file:   string;
  alias:  boolean;
}

function toSymbols(facts: ModuleFacts): PublicSymbolEntry[] {
  const entries: PublicSymbolEntry[] = [];
  const add = (declared: Declared): void => {
    if (!published(declared)) return;
    entries.push({
      name:           declared.name,
      kind:           declared.kind,
      qualifiedName:  declared.qualifiedName !== declared.name ? declared.qualifiedName : undefined,
      location:       { line: declared.line, character: declared.character },
      documentation:  declared.documentation,
      typeReferences: declared.typeReferences.length > 0 ? declared.typeReferences : undefined,
      ...(declared.parts.length > 0 ? { parts: declared.parts } : {})
    });
    for (const member of declared.members) add(member);
  };
  for (const declared of facts.declarations) add(declared);
  return entries.sort((left, right) =>
    (left.location!.line - right.location!.line) ||
    (left.location!.character - right.location!.character) ||
    compareText(left.name, right.name)
  );
}

function specifierOf(entry: ModuleImport): string {
  return `${".".repeat(entry.level)}${entry.module.join(".")}`;
}

async function toDependencies(
  facts: ModuleFacts,
  absolutePath: string,
  workspaceRoot: string,
  reads: PythonReads | undefined
): Promise<DependencyEntry[]> {
  const byFile   = new Map<string, { specifier?: string; symbols: Set<string> }>();
  const external = new Map<string, Set<string>>();
  const bindings = new Map<string, ModuleBinding>();

  const link = (file: string, symbol?: string, specifier?: string): void => {
    if (file === absolutePath) return;
    const target = byFile.get(file) ?? { symbols: new Set<string>() };
    target.specifier ??= specifier;
    if (symbol) target.symbols.add(symbol);
    byFile.set(file, target);
  };
  const linkOrigin = (origin: Origin | undefined): void => {
    if (origin) link(origin.file, origin.name);
  };

  for (const entry of facts.imports) {
    if (entry.level === 0 && entry.module[0] === FUTURE_MODULE) continue;
    const specifier  = specifierOf(entry);
    const moduleFile = resolveModule(entry, absolutePath, workspaceRoot, reads);
    if (!moduleFile) {
      const symbols = external.get(specifier) ?? new Set<string>();
      for (const name of entry.names ?? []) symbols.add(name.name);
      external.set(specifier, symbols);
      continue;
    }

    link(moduleFile, undefined, specifier);
    if (!entry.names) {
      bindings.set(entry.alias ?? entry.module[0], { module: entry.module, file: moduleFile, alias: Boolean(entry.alias) });
      continue;
    }
    for (const imported of entry.names) {
      const submodule = submoduleOf(moduleFile, imported.name, reads);
      if (submodule) {
        link(submodule, undefined, `${specifier}.${imported.name}`);
        bindings.set(imported.alias, { module: [...entry.module, imported.name], file: submodule, alias: true });
      } else {
        linkOrigin(await originOf(moduleFile, imported.name, workspaceRoot, reads));
      }
    }
    if (entry.wildcard) {
      for (const name of await publicNames(moduleFile, workspaceRoot, reads)) {
        if (facts.identifiers.has(name)) linkOrigin(await originOf(moduleFile, name, workspaceRoot, reads));
      }
    }
  }

  for (const chain of facts.chains) {
    const binding = bindings.get(chain[0]);
    if (!binding) continue;
    let symbol: string | undefined;
    if (binding.alias) {
      symbol = chain[1];
    } else if (binding.module.every((part, index) => chain[index] === part)) {
      symbol = chain[binding.module.length];
    }
    if (symbol) linkOrigin(await originOf(binding.file, symbol, workspaceRoot, reads));
  }

  const dependencies: DependencyEntry[] = Array.from(byFile.entries())
    .map(([file, target]) => {
      const relative = normalizeWorkspacePath(path.relative(workspaceRoot, file));
      return { specifier: target.specifier ?? relative, resolvedPath: relative, symbols: Array.from(target.symbols).sort(), kind: "import" as const };
    })
    .sort((left, right) => compareText(left.resolvedPath, right.resolvedPath));

  for (const [specifier, symbols] of Array.from(external.entries()).sort(([left], [right]) => compareText(left, right))) {
    dependencies.push({ specifier, symbols: Array.from(symbols).sort(), kind: "import" });
  }
  return dependencies;
}

/** Language adapter for Python (`.py`): tree-sitter symbols, import resolution that follows re-exports to where a name is defined, and the `__main__` guard that marks a program's entry. */
export const pythonAdapter: LanguageAdapter = {
  id:         "python",
  extensions: [".py"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    const facts = await moduleFacts(absolutePath, workspaceRoot, fileIndex);
    const dependencies = await toDependencies(facts, absolutePath, workspaceRoot, fileIndex);
    const symbols = toSymbols(facts);
    const result: SourceAnalysisResult = facts.mainGuard ? { symbols, dependencies, program: {} } : { symbols, dependencies };
    if (facts.unreadLines.length > 0) result.unreadLines = facts.unreadLines;
    return result;
  }
};
