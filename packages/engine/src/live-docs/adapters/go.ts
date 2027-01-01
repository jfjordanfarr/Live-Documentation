/**
 * Go adapter: tree-sitter symbols and package-aware name resolution across the
 * module.
 *
 * A file's symbols are its package-level declarations (functions, types,
 * constants, variables), exported or not, since every file of the package can
 * use them; the exported methods and fields of its types; and the methods of
 * its interfaces, each with the doc comment above it.
 *
 * Dependencies follow the language's rules. A file belongs to the package its
 * `package` clause names, together with the other files of its directory that
 * name the same package, and uses their declarations without qualification; a
 * name declared inside the function shadows them. An import names a package by
 * path, resolved through the nearest `go.mod` to a directory of the workspace
 * (its own module's, or another module's that it requires and the workspace
 * holds, where a `replace` says or under the path its own `go.mod` gives),
 * and `pkg.Name` depends on the file of that package that declares `Name`. A
 * dot import brings the package's exported names into scope; a blank import
 * depends on the whole package. A path that resolves to no directory is
 * external, and one whose first element has no dot is the standard library and
 * is not listed. Names inside strings and comments are never references.
 *
 * The program's entry point is reported too: a top-level `func main` in
 * `package main`.
 */
import { goSyntax } from "../../languages";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import type { FactCodec } from "../../tooling/extractionCache";
import { isWithinWorkspace, normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../../tooling/sourceText";
import { requireDiskFallback } from "../../tooling/workspaceFiles";
import { type ListedFiles, pathKind } from "../../tooling/workspaceProbes";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, SymbolDocumentation, TypeReference } from "../core";
import type { LineSpan, ProgramEntry, SymbolPart } from "../coreTypes";
import { paragraph, withReferences } from "../symbolParts";
import { shapeOfType, signatureParts, type NamesInType } from "./go.parts";
import { isFolder, readGoMod, replacementOf, type GoModFile } from "./gomod";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { readTree, unreadLines, type SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// Facts about one file
// ---------------------------------------------------------------------------

interface GoImport {
  path:  string;
  /** The `as` name; the package's own name is used when absent. */
  name?: string;
  dot:   boolean;
  blank: boolean;
}

interface Declared {
  name:           string;
  /** `Type.Method` or `Type.Field` for members. */
  qualifiedName?: string;
  kind:           string;
  line:           number;
  character:      number;
  documentation?: SymbolDocumentation;
  typeReferences: TypeReference[];
  /** What it is made of; a method stands beneath its type too, where the type is this file's ({@link toSymbols}). */
  parts:          SymbolPart[];
}

/** `pkg.Name` or a bare `Name`, with the names the enclosing function declares. */
interface NameUse {
  head?:  string;
  name:   string;
  locals: Set<string>;
}

interface FileFacts {
  /** The lines the grammar could not read (`unreadLines` of `treeSitter.ts`), which the file's doc names. */
  unreadLines: LineSpan[];
  packageName:   string;
  imports:       GoImport[];
  declarations:  Declared[];
  /** Every package-level name the file declares, exported or not. */
  declaredNames: Set<string>;
  hasInit:       boolean;
  uses:          NameUse[];
}

const NO_LOCALS = new Set<string>();

function position(node: SyntaxNode): { line: number; character: number } {
  return { line: node.startPosition.row + 1, character: node.startPosition.column + 1 };
}

function isExported(name: string): boolean {
  return /^\p{Lu}/u.test(name);
}

/** The `//` and `/* *\/` comments immediately above a declaration, as documentation. */
function docCommentOf(node: SyntaxNode): SymbolDocumentation | undefined {
  const lines: string[] = [];
  let expectedRow = node.startPosition.row - 1;
  let previous    = node.previousSibling;
  while (previous && previous.type === "comment" && previous.endPosition.row === expectedRow) {
    lines.unshift(...previous.text.replace(/^\/\*|\*\/$/g, "").split("\n").map((line) => line.replace(/^\s*\/\/ ?/, "").replace(/^\s*\* ?/, "").trimEnd()));
    expectedRow = previous.startPosition.row - 1;
    previous    = previous.previousSibling;
  }
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) return undefined;
  const blank    = lines.findIndex((line) => !line.trim());
  const summary  = (blank === -1 ? lines : lines.slice(0, blank)).join(" ").trim();
  const remarks  = blank === -1 ? "" : lines.slice(blank + 1).join("\n").trim();
  return { source: "godoc", summary: summary || undefined, remarks: remarks || undefined };
}

class FileExtractor {
  private readonly facts: Omit<FileFacts, "unreadLines"> = { packageName: "", imports: [], declarations: [], declaredNames: new Set(), hasInit: false, uses: [] };

  extract(root: SyntaxNode): Omit<FileFacts, "unreadLines"> {
    for (const child of root.namedChildren) {
      switch (child.type) {
        case "package_clause":
          this.facts.packageName = child.namedChildren.find((part) => part.type === "package_identifier")?.text ?? "";
          break;
        case "import_declaration":
          this.readImports(child);
          break;
        case "function_declaration":
          this.readFunction(child);
          break;
        case "method_declaration":
          this.readMethod(child);
          break;
        case "type_declaration":
          for (const spec of child.namedChildren) this.readTypeSpec(spec);
          break;
        case "const_declaration":
        case "var_declaration":
          this.readValues(child, child.type === "const_declaration" ? "constant" : "variable");
          break;
        default:
          break;
      }
    }
    return this.facts;
  }

  private readImports(node: SyntaxNode): void {
    const specs = node.namedChildren.flatMap((child) => (child.type === "import_spec_list" ? child.namedChildren : [child]));
    for (const spec of specs) {
      if (spec.type !== "import_spec") continue;
      const pathNode = spec.childForFieldName("path");
      const importPath = pathNode?.namedChildren.map((part) => part.text).join("") ?? pathNode?.text.replace(/^"|"$/g, "");
      if (!importPath) continue;
      const nameNode = spec.childForFieldName("name");
      this.facts.imports.push({
        path:  importPath,
        name:  nameNode?.type === "package_identifier" ? nameNode.text : undefined,
        dot:   nameNode?.type === "dot",
        blank: nameNode?.type === "blank_identifier"
      });
    }
  }

  private readFunction(node: SyntaxNode): void {
    const nameNode = node.childForFieldName("name")!;
    const name     = nameNode.text;
    if (name === "init") this.facts.hasInit = true;
    else this.facts.declaredNames.add(name);
    const typeParameters = this.typeParameterNames(node);
    const typeReferences = this.signatureReferences(node, typeParameters);
    this.facts.declarations.push({ name, kind: "function", ...position(nameNode), documentation: docCommentOf(node), typeReferences, parts: signatureParts(node, this.namesIn(typeParameters)) });
    this.visitFunction(node, typeParameters);
  }

  private readMethod(node: SyntaxNode): void {
    const nameNode = node.childForFieldName("name")!;
    const receiver = node.childForFieldName("receiver")?.namedChildren[0];
    const receiverType = receiver ? this.baseTypeName(receiver.childForFieldName("type")) : undefined;
    const typeParameters = this.typeParameterNames(node);
    const typeReferences = this.signatureReferences(node, typeParameters);
    this.facts.declarations.push({
      name:          nameNode.text,
      qualifiedName: receiverType ? `${receiverType}.${nameNode.text}` : undefined,
      kind:          "method",
      ...position(nameNode),
      documentation: docCommentOf(node),
      typeReferences,
      parts:         signatureParts(node, this.namesIn(typeParameters))
    });
    if (receiverType) this.facts.uses.push({ name: receiverType, locals: NO_LOCALS });
    this.visitFunction(node, typeParameters);
  }

  private readTypeSpec(spec: SyntaxNode): void {
    if (spec.type !== "type_spec" && spec.type !== "type_alias") return;
    const nameNode = spec.childForFieldName("name")!;
    const name     = nameNode.text;
    const type     = spec.childForFieldName("type");
    const typeParameters = this.typeParameterNames(spec);
    this.facts.declaredNames.add(name);
    const declaration = spec.parent?.type === "type_declaration" && spec.parent.namedChildren.length === 1 ? spec.parent : spec;
    const typeReferences: TypeReference[] = [];
    const names = this.namesIn(typeParameters);
    let parts: SymbolPart[] = [];
    let kind = "type";
    if (type?.type === "struct_type") {
      kind = "struct";
      for (const field of type.namedChildren.flatMap((list) => list.namedChildren)) {
        if (field.type !== "field_declaration") continue;
        const fieldType = field.childForFieldName("type");
        const fieldNames = field.namedChildren.filter((child) => child.type === "field_identifier");
        if (fieldNames.length === 0 && fieldType) {
          this.collectTypeNames(fieldType, "extends", typeReferences, typeParameters);
          continue;
        }
        const fieldReferences: TypeReference[] = [];
        if (fieldType) this.collectTypeNames(fieldType, "property", fieldReferences, typeParameters);
        for (const fieldName of fieldNames) {
          if (isExported(fieldName.text)) parts.push({ name: fieldName.text, ...shapeOfType(fieldType, names), ...paragraph(docCommentOf(field)?.summary), symbol: { name: fieldName.text, line: position(fieldName).line } });
          this.facts.declarations.push({ name: fieldName.text, qualifiedName: `${name}.${fieldName.text}`, kind: "field", ...position(fieldName), documentation: docCommentOf(field), typeReferences: fieldReferences, parts: [] });
        }
      }
    } else if (type?.type === "interface_type") {
      kind = "interface";
      for (const element of type.namedChildren) {
        if (element.type === "method_elem") {
          const methodName = element.childForFieldName("name")!;
          const methodReferences = this.signatureReferences(element, typeParameters);
          this.facts.declarations.push({ name: methodName.text, qualifiedName: `${name}.${methodName.text}`, kind: "method", ...position(methodName), documentation: docCommentOf(element), typeReferences: methodReferences, parts: signatureParts(element, names) });
          if (isExported(methodName.text)) parts.push({ name: methodName.text, role: "does", ...paragraph(docCommentOf(element)?.summary), symbol: { name: methodName.text, line: position(methodName).line } });
        } else {
          this.collectTypeNames(element, "extends", typeReferences, typeParameters);
        }
      }
    } else if (type) {
      if (type.type === "function_type") {
        typeReferences.push(...this.signatureReferences(type, typeParameters));
      } else {
        this.collectTypeNames(type, "extends", typeReferences, typeParameters);
      }
      parts = type.type === "function_type" ? signatureParts(type, names) : [{ name: "", ...shapeOfType(type, names) }];
    }
    this.facts.declarations.push({ name, kind, ...position(nameNode), documentation: docCommentOf(declaration), typeReferences, parts });
  }

  private readValues(node: SyntaxNode, kind: string): void {
    const specs = node.namedChildren.flatMap((child) => (child.type === "var_spec_list" ? child.namedChildren : [child]));
    for (const spec of specs) {
      if (spec.type !== "var_spec" && spec.type !== "const_spec") continue;
      const type = spec.childForFieldName("type");
      const typeReferences: TypeReference[] = [];
      if (type) this.collectTypeNames(type, "property", typeReferences, []);
      const value = spec.childForFieldName("value");
      if (value) this.visitExpressions(value, NO_LOCALS);
      const declaration = specs.length === 1 && spec.parent?.type !== "var_spec_list" ? node : spec;
      for (const nameNode of spec.namedChildren.filter((child) => child.type === "identifier")) {
        if (nameNode.text === "_") continue;
        this.facts.declaredNames.add(nameNode.text);
        this.facts.declarations.push({ name: nameNode.text, kind, ...position(nameNode), documentation: docCommentOf(declaration), typeReferences, parts: type ? [{ name: "", ...shapeOfType(type, this.namesIn([])) }] : [] });
      }
    }
  }

  /** Reads the names in a type for a part, whose uses the declaration's own reading has recorded already. */
  private namesIn(typeParameters: string[]): NamesInType {
    return (type) => {
      const uses = this.facts.uses.length;
      const names: TypeReference[] = [];
      this.collectTypeNames(type, "property", names, typeParameters);
      this.facts.uses.length = uses;
      return names;
    };
  }

  private typeParameterNames(node: SyntaxNode): string[] {
    return (node.childForFieldName("type_parameters")?.namedChildren ?? [])
      .flatMap((parameter) => parameter.namedChildren.filter((child) => child.type === "identifier").map((child) => child.text));
  }

  /** Parameter, result and constraint types of a function, method or signature. */
  private signatureReferences(node: SyntaxNode, typeParameters: string[]): TypeReference[] {
    const references: TypeReference[] = [];
    for (const parameter of node.childForFieldName("type_parameters")?.namedChildren ?? []) {
      const constraint = parameter.childForFieldName("type");
      if (constraint) this.collectTypeNames(constraint, "generic-constraint", references, typeParameters);
    }
    for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
      const type = parameter.childForFieldName("type");
      if (!type) continue;
      const names = parameter.namedChildren.filter((child) => child.type === "identifier").map((child) => child.text);
      if (names.length === 0) this.collectTypeNames(type, "parameter", references, typeParameters);
      for (const parameterName of names) this.collectTypeNames(type, "parameter", references, typeParameters, parameterName);
    }
    const result = node.childForFieldName("result");
    if (result?.type === "parameter_list") {
      for (const parameter of result.namedChildren) {
        const type = parameter.childForFieldName("type");
        if (type) this.collectTypeNames(type, "return", references, typeParameters);
      }
    } else if (result) {
      this.collectTypeNames(result, "return", references, typeParameters);
    }
    return references;
  }

  private baseTypeName(node: SyntaxNode | null): string | undefined {
    if (!node) return undefined;
    if (node.type === "type_identifier") return node.text;
    if (node.type === "pointer_type" || node.type === "generic_type") return this.baseTypeName(node.namedChildren[0] ?? null);
    return undefined;
  }

  /** The named types a type expression mentions, as references and as uses. */
  private collectTypeNames(node: SyntaxNode, role: TypeReference["role"], into: TypeReference[], typeParameters: string[], parameterName?: string): void {
    // A qualified name keeps the package it is written with, which `boundTypes` turns into the file that declares it.
    const add = (name: string, nameRole: TypeReference["role"], head?: string): void => {
      if (head === undefined && (goSyntax.isFrameworkType(name) || typeParameters.includes(name))) return;
      if (into.some((reference) => reference.name === name && reference.role === nameRole && reference.parameterName === parameterName && writtenHead(reference) === head)) return;
      into.push({ name, role: nameRole, ...(parameterName ? { parameterName } : {}), ...(head === undefined ? {} : { binding: { kind: "import" as const, specifier: head, exportedName: name } }) });
    };
    const visit = (current: SyntaxNode, currentRole: TypeReference["role"]): void => {
      switch (current.type) {
        case "qualified_type": {
          const head = current.childForFieldName("package")?.text;
          const name = current.childForFieldName("name")?.text;
          if (head && name) {
            this.facts.uses.push({ head, name, locals: NO_LOCALS });
            add(name, currentRole, head);
          }
          return;
        }
        case "type_identifier":
          if (!typeParameters.includes(current.text)) this.facts.uses.push({ name: current.text, locals: NO_LOCALS });
          add(current.text, currentRole);
          return;
        case "generic_type": {
          const [head, ...rest] = current.namedChildren;
          if (head) visit(head, currentRole);
          for (const child of rest) visit(child, "type-argument");
          return;
        }
        case "type_arguments":
          for (const child of current.namedChildren) visit(child, "type-argument");
          return;
        case "function_type":
          for (const reference of this.signatureReferences(current, typeParameters)) {
            if (!into.some((existing) => existing.name === reference.name && existing.role === reference.role && writtenHead(existing) === writtenHead(reference))) into.push(reference);
          }
          return;
        default:
          for (const child of current.namedChildren) visit(child, currentRole);
      }
    };
    visit(node, role);
  }

  /** A function or method body, with the names its parameters and statements declare as locals. */
  private visitFunction(node: SyntaxNode, typeParameters: string[]): void {
    const locals = new Set<string>(typeParameters);
    const addNames = (list: SyntaxNode | null): void => {
      for (const parameter of list?.namedChildren ?? []) {
        for (const child of parameter.namedChildren) if (child.type === "identifier") locals.add(child.text);
      }
    };
    addNames(node.childForFieldName("receiver"));
    addNames(node.childForFieldName("parameters"));
    const result = node.childForFieldName("result");
    if (result?.type === "parameter_list") addNames(result);
    const body = node.childForFieldName("body");
    if (!body) return;
    this.collectLocals(body, locals);
    this.visitExpressions(body, locals);
  }

  private collectLocals(node: SyntaxNode, locals: Set<string>): void {
    switch (node.type) {
      case "short_var_declaration":
      case "range_clause": {
        for (const child of node.childForFieldName("left")?.namedChildren ?? []) if (child.type === "identifier") locals.add(child.text);
        break;
      }
      case "var_spec":
      case "const_spec":
        for (const child of node.namedChildren) if (child.type === "identifier") locals.add(child.text);
        break;
      case "type_switch_statement":
        for (const child of node.childForFieldName("alias")?.namedChildren ?? []) if (child.type === "identifier") locals.add(child.text);
        break;
      case "func_literal": {
        for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
          for (const child of parameter.namedChildren) if (child.type === "identifier") locals.add(child.text);
        }
        break;
      }
      case "labeled_statement":
        locals.add(node.childForFieldName("label")?.text ?? "");
        break;
      case "type_spec":
      case "type_alias":
        locals.add(node.childForFieldName("name")?.text ?? "");
        break;
      case "function_declaration":
        return;
      default:
        break;
    }
    for (const child of node.namedChildren) this.collectLocals(child, locals);
  }

  /** Statements and expressions: every name that could be a package-level declaration or `pkg.Name`. */
  private visitExpressions(node: SyntaxNode, locals: Set<string>): void {
    switch (node.type) {
      case "selector_expression": {
        const operand = node.childForFieldName("operand");
        if (operand?.type === "identifier") {
          const field = node.childForFieldName("field")?.text;
          if (field && !locals.has(operand.text)) this.facts.uses.push({ head: operand.text, name: field, locals });
          return;
        }
        if (operand) this.visitExpressions(operand, locals);
        return;
      }
      case "qualified_type":
      case "type_identifier":
        this.collectTypeNames(node, "type-argument", [], Array.from(locals));
        return;
      case "identifier":
        this.facts.uses.push({ name: node.text, locals });
        return;
      case "keyed_element": {
        const [key, ...rest] = node.namedChildren;
        if (key && !(key.namedChildren.length === 1 && key.namedChildren[0].type === "identifier")) this.visitExpressions(key, locals);
        for (const child of rest) this.visitExpressions(child, locals);
        return;
      }
      case "field_identifier":
      case "package_identifier":
      case "label_name":
      case "interpreted_string_literal":
      case "raw_string_literal":
      case "comment":
        return;
      default:
        for (const child of node.namedChildren) this.visitExpressions(child, locals);
    }
  }
}

// ---------------------------------------------------------------------------
// Per-file facts, kept for the run
// ---------------------------------------------------------------------------

// Kept for one generation, the run its file index names: a run with another index, or none, begins with nothing, so
// a process that generates commit after commit in one folder never reads a fact of another commit.
const factsCache = new Map<string, FileFacts>();
let factsRun: WorkspaceFileIndex | undefined;
function beginRun(fileIndex: WorkspaceFileIndex | undefined): void {
  if (fileIndex === undefined || fileIndex !== factsRun) factsCache.clear();
  factsRun = fileIndex;
}

interface PackedGoFacts {
  unreadLines: LineSpan[];
  packageName: string;
  imports: GoImport[];
  declarations: Declared[];
  declaredNames: string[];
  hasInit: boolean;
  localSets: string[][];
  uses: Array<{ head?: string; name: string; l: number }>;
}

const GO_FACTS_CODEC: FactCodec<FileFacts> = {
  pack(facts): PackedGoFacts {
    const localSets: string[][] = [[]];
    const indexBySet = new Map<Set<string>, number>([[NO_LOCALS, 0]]);
    const uses = facts.uses.map((use) => {
      let idx = indexBySet.get(use.locals);
      if (idx === undefined) {
        if (use.locals.size === 0) {
          idx = 0;
        } else {
          idx = localSets.length;
          localSets.push(Array.from(use.locals));
        }
        indexBySet.set(use.locals, idx);
      }
      return use.head !== undefined ? { head: use.head, name: use.name, l: idx } : { name: use.name, l: idx };
    });
    return {
      unreadLines: facts.unreadLines,
      packageName: facts.packageName,
      imports: facts.imports,
      declarations: facts.declarations,
      declaredNames: Array.from(facts.declaredNames),
      hasInit: facts.hasInit,
      localSets,
      uses
    };
  },
  unpack(raw): FileFacts {
    const packed = raw as PackedGoFacts;
    const sets = packed.localSets.map((items) => (items.length === 0 ? NO_LOCALS : new Set(items)));
    return {
      unreadLines: packed.unreadLines,
      packageName: packed.packageName,
      imports: packed.imports,
      declarations: packed.declarations,
      declaredNames: new Set(packed.declaredNames),
      hasInit: packed.hasInit,
      uses: packed.uses.map((use) => ({
        ...(use.head !== undefined ? { head: use.head } : {}),
        name: use.name,
        locals: sets[use.l] ?? NO_LOCALS
      }))
    };
  }
};

async function fileFacts(absolutePath: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<FileFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) return cached;
  const extract = async (): Promise<FileFacts> => {
    const content = await readSourceText(absolutePath, fileIndex);
    return readTree("go", content, (root) => ({ ...new FileExtractor().extract(root), unreadLines: unreadLines(root) }));
  };
  const facts = fileIndex?.extractionCache
    ? await fileIndex.extractionCache.getOrExtract(
        normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)),
        absolutePath,
        "go",
        extract,
        GO_FACTS_CODEC
      )
    : await extract();
  factsCache.set(absolutePath, facts);
  return facts;
}

// ---------------------------------------------------------------------------
// The workspace's packages, by directory
// ---------------------------------------------------------------------------

interface PackageFile {
  /** Workspace-relative. */
  file:  string;
  facts: FileFacts;
}

/** Files by workspace-relative directory (`.` for the root). */
type PackageTable = Map<string, PackageFile[]>;

const tableCache = new WeakMap<WorkspaceFileIndex, Promise<PackageTable>>();

const STANDALONE_IGNORED_FOLDERS: ReadonlySet<string> = new Set(["node_modules", "vendor"]);

async function listGoFiles(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<string[]> {
  if (fileIndex) return Array.from(fileIndex).filter((file) => file.endsWith(".go")).sort();
  return requireDiskFallback("goAdapter").listFilesOnDisk(workspaceRoot, ".go", STANDALONE_IGNORED_FOLDERS);
}

async function buildPackageTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<PackageTable> {
  const table: PackageTable = new Map();
  for (const file of await listGoFiles(workspaceRoot, fileIndex)) {
    let facts: FileFacts;
    try {
      facts = await fileFacts(path.join(workspaceRoot, file), workspaceRoot, fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    const directory = normalizeWorkspacePath(path.dirname(file)) || ".";
    const files = table.get(directory) ?? [];
    files.push({ file, facts });
    table.set(directory, files);
  }
  return table;
}

function packageTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<PackageTable> {
  if (!fileIndex) return buildPackageTable(workspaceRoot, undefined);
  let pending = tableCache.get(fileIndex);
  if (!pending) {
    pending = buildPackageTable(workspaceRoot, fileIndex);
    tableCache.set(fileIndex, pending);
  }
  return pending;
}

interface GoModule {
  path: string;
  /** Workspace-relative directory of the `go.mod`. */
  root: string;
  says: GoModFile;
}

/** What one generation has read of the workspace's `go.mod` files: each by its directory, and the directories by the module each names. */
interface GoModules {
  at:     Map<string, GoModule | undefined>;
  named?: Map<string, string[]>;
}

const modulesCache = new WeakMap<object, GoModules>();

/** The module a directory's own `go.mod` makes, if it has one. */
async function moduleIn(directory: string, workspaceRoot: string, reads: (SourceReads & ListedFiles) | undefined, modules: GoModules): Promise<GoModule | undefined> {
  const root = normalizeWorkspacePath(path.relative(workspaceRoot, directory)) || ".";
  if (modules.at.has(root)) return modules.at.get(root);
  let found: GoModule | undefined;
  // Asked of the listing before it is read, so that a folder with no `go.mod` asks the host nothing (2026-11-22; before,
  // each Go file read its way up, and a failed read is kept by no one, so the host was asked again for every file).
  const goMod = path.join(directory, "go.mod");
  if (pathKind(goMod, reads) === "file") try {
    const says = readGoMod(await readSourceText(goMod, reads));
    if (says.module) found = { path: says.module, root, says };
  } catch (error) {
    throwIfMachineFailure(error);
    // no go.mod here after all; look one level up
  }
  modules.at.set(root, found);
  return found;
}

/** The module the file belongs to: the nearest `go.mod` above it, inside the workspace. */
async function moduleOf(absolutePath: string, workspaceRoot: string, reads: (SourceReads & ListedFiles) | undefined, modules: GoModules): Promise<GoModule | undefined> {
  let directory = path.dirname(absolutePath);
  while (isWithinWorkspace(directory, workspaceRoot)) {
    const found = await moduleIn(directory, workspaceRoot, reads, modules);
    if (found) return found;
    const parent = path.dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  return undefined;
}

/** The directories of the workspace whose `go.mod` names a module, by its path; none for a run without a listing. */
async function modulesByPath(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, modules: GoModules): Promise<Map<string, string[]>> {
  if (modules.named) return modules.named;
  const named = new Map<string, string[]>();
  for (const file of fileIndex ?? []) {
    if (path.posix.basename(file) !== "go.mod") continue;
    const module = await moduleIn(path.dirname(path.join(workspaceRoot, file)), workspaceRoot, fileIndex, modules);
    if (module) named.set(module.path, [...(named.get(module.path) ?? []), module.root]);
  }
  modules.named = named;
  return named;
}

const holds = (module: string, importPath: string): boolean => importPath === module || importPath.startsWith(`${module}/`);

/**
 * The workspace directory of an imported package, as the go command finds it: in the module with the longest path that
 * begins the import, among the file's own and those its `go.mod` requires. A required module is where a `replace` with a
 * folder puts it. Without one it is the workspace's module of that path, as a `go.work` makes it and as `gomod.ts`
 * links the requirement, unless several have the path.
 */
async function packageDirectory(importPath: string, module: GoModule, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, modules: GoModules): Promise<string | undefined> {
  const { says } = module;
  const required = says.requires.filter((each) => holds(each.path, importPath)).sort((left, right) => right.path.length - left.path.length)[0];
  const inside = (root: string, owner: string): string => normalizeWorkspacePath(path.posix.join(root, importPath.slice(owner.length).replace(/^\//u, ""))) || ".";
  if (holds(module.path, importPath) && (!required || required.path.length <= module.path.length)) return inside(module.root, module.path);
  if (!required) return undefined;
  const replacement = replacementOf(says, required.path, required.version);
  if (replacement && isFolder(replacement.target)) {
    const root = path.posix.join(module.root, replacement.target.replace(/\\/gu, "/"));
    return path.isAbsolute(replacement.target) || root.startsWith("..") ? undefined : inside(root, required.path);
  }
  const roots = (await modulesByPath(workspaceRoot, fileIndex, modules)).get(replacement?.target ?? required.path) ?? [];
  return roots.length === 1 ? inside(roots[0], required.path) : undefined;
}

function isTestFile(file: string): boolean {
  return file.endsWith("_test.go");
}

/** The files that make up the importable package at a directory: those whose package name is not a `_test` package, and not test files. */
function importableFiles(table: PackageTable, directory: string): PackageFile[] {
  return (table.get(directory) ?? []).filter((entry) => !isTestFile(entry.file) && !entry.facts.packageName.endsWith("_test"));
}

// ---------------------------------------------------------------------------
// Adapter output
// ---------------------------------------------------------------------------

/** The kinds a type is declared as here; an interface lists its own methods. */
const TYPE_KINDS: ReadonlySet<string> = new Set(["type", "struct", "interface"]);

/** Every package-level declaration is visible to the package's other files, so all are published; members only when exported. */
function published(declared: Declared): boolean {
  if (!declared.qualifiedName) return true;
  return isExported(declared.name) && isExported(declared.qualifiedName.split(".")[0]);
}

function toSymbols(facts: FileFacts, bind: (references: TypeReference[]) => TypeReference[]): PublicSymbolEntry[] {
  const shown = facts.declarations.filter(published);
  // A method is written apart from its type; beside the fields it is what the type does.
  const methods = new Map<string, SymbolPart[]>();
  for (const { kind, name, qualifiedName, documentation, line } of shown) {
    if (kind !== "method" || !qualifiedName) continue;
    const type = qualifiedName.slice(0, -name.length - 1);
    methods.set(type, [...(methods.get(type) ?? []), { name, role: "does", ...paragraph(documentation?.summary), symbol: { name, line } }]);
  }
  return shown
    .map((declared) => ({
      name:           declared.name,
      kind:           declared.kind,
      qualifiedName:  declared.qualifiedName,
      location:       { line: declared.line, character: declared.character },
      documentation:  declared.documentation,
      typeReferences: declared.typeReferences.length > 0 ? bind(declared.typeReferences) : undefined,
      parts:          withReferences(declared.kind === "interface" || declared.qualifiedName || !TYPE_KINDS.has(declared.kind) ? declared.parts : [...declared.parts, ...(methods.get(declared.name) ?? [])], bind)
    }))
    .sort((left, right) =>
      (left.location.line - right.location.line) ||
      (left.location.character - right.location.character) ||
      compareText(left.name, right.name)
    );
}

/** The program's entry point: a top-level `func main` in `package main`. A `main` of another package, or a method named `main`, is none. */
function toProgram(facts: FileFacts): ProgramEntry | undefined {
  const declared = facts.packageName === "main" ? facts.declarations.find((candidate) => candidate.kind === "function" && candidate.name === "main") : undefined;
  return declared ? { symbol: "main", line: declared.line } : undefined;
}

/** What a file can name beyond its own declarations: the packages it imports, those a dot import opens, and its own package's other files. */
interface Reach {
  /** The importable files of each package of the module, by the name the file calls it. */
  packages:   Map<string, PackageFile[]>;
  dotImports: PackageFile[][];
  /** The packages it imports for what they do on loading, whole. */
  blank:      PackageFile[][];
  siblings:   PackageFile[];
  external:   DependencyEntry[];
}

function isStandardLibrary(importPath: string): boolean {
  return !importPath.split("/")[0].includes(".");
}

async function reachOf(facts: FileFacts, thisFile: string, absolutePath: string, workspaceRoot: string, table: PackageTable, fileIndex: WorkspaceFileIndex | undefined): Promise<Reach> {
  const modules = (fileIndex && modulesCache.get(fileIndex)) ?? { at: new Map() };
  if (fileIndex) modulesCache.set(fileIndex, modules);
  const module = await moduleOf(absolutePath, workspaceRoot, fileIndex, modules);
  const reach: Reach = { packages: new Map(), dotImports: [], blank: [], siblings: [], external: [] };
  for (const entry of facts.imports) {
    const directory = module && await packageDirectory(entry.path, module, workspaceRoot, fileIndex, modules);
    const files = directory === undefined ? [] : importableFiles(table, directory);
    if (files.length === 0) {
      if (!isStandardLibrary(entry.path)) reach.external.push({ specifier: entry.path, symbols: [], kind: "import" });
    } else if (entry.blank) {
      reach.blank.push(files);
    } else if (entry.dot) {
      reach.dotImports.push(files);
    } else {
      reach.packages.set(entry.name ?? files[0].facts.packageName, files);
    }
  }
  reach.siblings = (table.get(normalizeWorkspacePath(path.dirname(thisFile)) || ".") ?? [])
    .filter((entry) => entry.file !== thisFile && entry.facts.packageName === facts.packageName && (isTestFile(thisFile) || !isTestFile(entry.file)));
  return reach;
}

/** The files that declare what a bare `Name` or a `pkg.Name` names, other than the file itself; several where build tags choose between them. */
function declaringFiles(name: string, head: string | undefined, reach: Reach): string[] {
  const declares = (files: readonly PackageFile[]): string[] => files.filter((file) => file.facts.declaredNames.has(name)).map((file) => file.file);
  if (head !== undefined) return declares(reach.packages.get(head) ?? []);
  return [...declares(reach.siblings), ...(isExported(name) ? reach.dotImports.flatMap(declares) : [])];
}

function toDependencies(facts: FileFacts, thisFile: string, reach: Reach): DependencyEntry[] {
  const byTarget = new Map<string, Set<string>>();
  const link = (file: string, symbol?: string): void => {
    if (file === thisFile) return;
    const symbols = byTarget.get(file) ?? new Set<string>();
    if (symbol) symbols.add(symbol);
    byTarget.set(file, symbols);
  };
  for (const files of reach.blank) for (const file of files) link(file.file);
  for (const use of facts.uses) {
    if (use.head === undefined && (use.locals.has(use.name) || facts.declaredNames.has(use.name) || goSyntax.isFrameworkType(use.name))) continue;
    for (const file of declaringFiles(use.name, use.head, reach)) link(file, use.name);
  }
  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const }));
  return [...dependencies, ...reach.external.sort((left, right) => compareText(left.specifier, right.specifier))];
}

/** The package a type's name is written with (`time` of `time.Time`), kept as its binding until {@link boundTypes} reads it. */
function writtenHead({ binding }: Pick<TypeReference, "binding">): string | undefined {
  return binding?.kind === "import" ? binding.specifier : undefined;
}

/**
 * Type names, each bound as the compiler binds it: a bare one to the file's own declaration, or to the file of its
 * package that declares it; `pkg.Name` to the file of that package that does. One no file of the scan declares, as
 * `time.Time` is not, leads nowhere, whatever stands under its name here.
 */
function boundTypes(references: readonly TypeReference[], facts: FileFacts, thisFile: string, reach: Reach): TypeReference[] {
  return references.map(({ binding, ...reference }) => {
    const head = writtenHead({ binding });
    if (head === undefined && facts.declaredNames.has(reference.name)) return { ...reference, binding: { kind: "local" } };
    const [file] = declaringFiles(reference.name, head, reach).filter((declaring) => declaring !== thisFile).sort(compareText);
    return { ...reference, binding: file === undefined ? { kind: "global" } : { kind: "import", specifier: file, exportedName: reference.name } };
  });
}

/** Language adapter for Go (`.go`): tree-sitter symbols and package-aware name resolution across the module. */
export const goAdapter: LanguageAdapter = {
  id:         "go",
  extensions: [".go"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    const facts    = await fileFacts(path.normalize(absolutePath), workspaceRoot, fileIndex);
    const table    = await packageTable(workspaceRoot, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const reach    = await reachOf(facts, thisFile, absolutePath, workspaceRoot, table, fileIndex);
    const result: SourceAnalysisResult = {
      symbols:      toSymbols(facts, (references) => boundTypes(references, facts, thisFile, reach)),
      dependencies: toDependencies(facts, thisFile, reach)
    };
    const program = toProgram(facts);
    if (program) result.program = program;
    if (facts.unreadLines.length > 0) result.unreadLines = facts.unreadLines;
    return result;
  }
};
