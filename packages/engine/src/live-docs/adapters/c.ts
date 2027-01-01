/**
 * C and C++ adapter: tree-sitter symbols, `#include` dependencies with the
 * names each header lends the file, and the program entry.
 *
 * Both languages are read with the C++ grammar: the bundle ships no separate C
 * grammar, and C is within what it parses.
 *
 * A file's symbols are what it offers at file scope: functions, defined or
 * prototyped; variables; structs, unions and enums, by tag, or by the name a
 * typedef gives an anonymous one; typedefs and `using` aliases; macros; and
 * classes with their public members, qualified `Class.member`. In a C++ file
 * a struct's and a union's members are listed the same way, public unless an
 * access specifier says otherwise; in a C file their bodies contribute
 * nothing. A name declared inside a namespace is qualified `ns.Name`. What is
 * `static`, or inside an anonymous namespace, belongs to the file alone and
 * is not listed. Each symbol carries the comment immediately above it, read
 * as Doxygen.
 *
 * Dependencies are the file's `#include`s. A quoted include is looked for in
 * the including file's directory and in each of its ancestors up to the
 * workspace root, trying each directory itself, then its `include/`, then
 * its `src/`, nearest first; that rule was chosen on 2026-10-16 by measuring
 * the four strategies below against scip-clang over five fixtures, where it
 * alone agreed with the compiler on every include. One that names a folder
 * (`htslib/sam.h`) and is found nowhere on that way is followed to the one
 * place in the scan where that folder holds that file, if there is but one:
 * so a program leads to the library that lies beside it. A resolved include carries
 * the file's path and the names the file uses from it: identifiers in its
 * code, outside comments and strings, that the header declares at file
 * scope. A system include, or a quoted one that resolves to nothing, is
 * external and keeps its specifier.
 *
 * The program's entry point is a definition of `main`, `wmain`, `WinMain` or
 * `wWinMain` with a body, in a file that is not a header.
 */

import { cSyntax } from "../../languages";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import type { FactCodec } from "../../tooling/extractionCache";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../../tooling/sourceText";
import { folderChildren, type ListedFiles } from "../../tooling/workspaceProbes";
import { reducedParameterList } from "../address";
import type {
  DependencyEntry,
  PublicSymbolEntry,
  SourceAnalysisResult,
  SymbolDocumentation,
  SymbolDocumentationLink,
  SymbolDocumentationParameter,
  TypeReference
} from "../core";
import type { LineSpan, ProgramEntry, SymbolPart } from "../coreTypes";
import { paragraph, withReferences, type PartShape } from "../symbolParts";
import { isOfTheSystem, linksOf, meansOutside, noNames, packNames, programOf, SEVERAL_DEFINE, unpackNames, type Linked, type Names, type PackedNames, type Program } from "./c.links";
import { bodyParts, shapeOfDeclared, signatureParts } from "./c.parts";
import { readC } from "./c.readable";
import { declaredName, functionDeclaratorOf, innerDeclarator, reducedDeclared, TYPE_SPECIFIER_KINDS, WRAPPING_DECLARATORS } from "./c.types";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import type { SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// Facts about one file
// ---------------------------------------------------------------------------

interface Declared {
  name: string;
  /** `ns.Name` inside a namespace, `Class.member` for a member; absent at file scope. */
  qualifiedName?: string;
  /** Enclosing type chain without namespace qualifiers (empty string at file or namespace scope). */
  owner: string;
  kind: string;
  /** A class's member, which another file reaches through the class rather than by name. */
  member: boolean;
  line: number;
  character: number;
  documentation?: SymbolDocumentation;
  /** A function's parameter list reduced to type names and their shape ({@link reducedParameters}), which tells one C++ overload's row from another's. */
  reducedParameters?: string;
  /** What it is made of by itself; a C++ type's members, symbols of their own, join it in {@link toSymbols}. */
  parts?: SymbolPart[];
  /** What a field's type says of it; it stands in its type's parts. */
  shape?: PartShape;
}

interface Include {
  specifier: string;
  /** Written `<...>` rather than `"..."`. */
  system: boolean;
}

interface FileFacts {
  /** The lines the grammar could not read (`unreadLines` of `treeSitter.ts`), which the file's doc names. */
  unreadLines: LineSpan[];
  includes: Include[];
  declarations: Declared[];
  /** Every identifier the file's code mentions, outside comments and strings. */
  identifiers: Set<string>;
  /** What it uses, calls and defines, by which it is led to the files behind the headers (`c.links.ts`). */
  names: Names;
  /** The first definition of `main` or a Windows entry point, at the line of its name. */
  program?: ProgramEntry;
}

/** The enclosing namespaces and classes of a declaration, outermost first. */
interface Scope {
  path: string[];
  /** Enclosing classes/structs only (never namespaces), outermost first. */
  types: string[];
  inClass: boolean;
}

/** The access the members of a class body are declared under, as `public:` and the others change it. */
interface Access {
  current: string;
}

/** The kinds that have members. */
const TYPE_KINDS: ReadonlySet<string> = new Set(TYPE_SPECIFIER_KINDS.values());

const FILE_SCOPE: Scope = { path: [], types: [], inClass: false };

const PROGRAM_ENTRY_NAMES = new Set(["main", "wmain", "WinMain", "wWinMain"]);

/** The files whose `main` starts a program; a header's is not one. */
const PROGRAM_FILE_EXTENSIONS = new Set([".c", ".cpp", ".cc", ".cxx"]);

/** The files read as C++, where a struct has members to list; `.c` and `.h` are read as C. */
const CPP_EXTENSIONS = new Set([".cpp", ".cc", ".cxx", ".hpp", ".hh", ".hxx", ".inl"]);

function isCppFile(absolutePath: string): boolean {
  return CPP_EXTENSIONS.has(path.extname(absolutePath).toLowerCase());
}

function isHeader(absolutePath: string): boolean {
  return !PROGRAM_FILE_EXTENSIONS.has(path.extname(absolutePath).toLowerCase());
}

/** Comments and literals in a macro's body, which the grammar keeps as text. */
const MACRO_BODY_NOISE = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g;

function position(node: SyntaxNode): { line: number; character: number } {
  return { line: node.startPosition.row + 1, character: node.startPosition.column + 1 };
}

function isStatic(node: SyntaxNode): boolean {
  return node.namedChildren.some((child) => child.type === "storage_class_specifier" && child.text === "static");
}

/** A function's parameter list for its row's address: each parameter's reduced type, `?` after one with a default, `...` for a variable tail. */
function reducedParameters(declarator: SyntaxNode | null): string | undefined {
  const list = functionDeclaratorOf(declarator)?.childForFieldName("parameters");
  if (!list) return undefined;
  const types: string[] = [];
  for (const child of list.children) {
    if (!child) continue;
    if (child.type === "parameter_declaration") types.push(reducedDeclared(child));
    else if (child.type === "optional_parameter_declaration") types.push(`${reducedDeclared(child)}?`);
    else if (child.type === "variadic_parameter_declaration") types.push(`${reducedDeclared(child)}...`);
    else if (child.type === "...") types.push("...");
  }
  // `f(void)` takes nothing.
  return reducedParameterList(types.length === 1 && types[0] === "void" ? [] : types);
}

/** Whether a declarator declares a function rather than a pointer to one, which parenthesizes its name: `int (*callback)(int)`. */
function declaresFunction(declarator: SyntaxNode): boolean {
  let current: SyntaxNode | null = declarator;
  while (current && WRAPPING_DECLARATORS.has(current.type)) {
    if (current.type === "function_declarator") {
      return innerDeclarator(current)?.type !== "parenthesized_declarator";
    }
    current = innerDeclarator(current);
  }
  return false;
}

/** The identifiers in a macro's body, without its comments and literals; a number's suffix is not one. */
function macroBodyIdentifiers(body: string): string[] {
  return body.replace(MACRO_BODY_NOISE, " ").match(/(?<!\w)[A-Za-z_]\w*/g) ?? [];
}

class FileExtractor {
  private readonly facts: Omit<FileFacts, "unreadLines"> = { includes: [], declarations: [], identifiers: new Set(), names: noNames() };

  /**
   * @param cpp - Whether the file is C++, whose structs and unions have members to list.
   * @param header - Whether other files read it in: a variable it declares is defined elsewhere.
   */
  constructor(private readonly cpp: boolean, private readonly header: boolean) {}

  extract(root: SyntaxNode): Omit<FileFacts, "unreadLines"> {
    this.readScope(root.namedChildren, FILE_SCOPE);
    this.collectIdentifiers(root, false);
    return this.facts;
  }

  /** The declarations of a file, a namespace, a linkage block, a conditional region or a class body. */
  private readScope(nodes: SyntaxNode[], scope: Scope, access?: Access): void {
    for (const node of nodes) {
      if (node.type === "access_specifier") {
        if (access) access.current = node.text;
        continue;
      }
      if (access && access.current !== "public") continue;
      this.readDeclaration(node, scope, node, access);
    }
  }

  /**
   * One declaration. `documented` is the node whose preceding comment
   * documents it: the template declaration around a templated one.
   */
  private readDeclaration(node: SyntaxNode, scope: Scope, documented: SyntaxNode, access?: Access): void {
    switch (node.type) {
      case "preproc_include":
        this.readInclude(node);
        break;
      case "preproc_def":
      case "preproc_function_def":
        this.declare(node.childForFieldName("name"), "const", FILE_SCOPE, documented);
        break;
      case "preproc_if":
      case "preproc_ifdef":
      case "preproc_elif":
      case "preproc_elifdef":
      case "preproc_else":
        this.readScope(node.namedChildren, scope, access);
        break;
      case "function_definition":
        if (scope.inClass || !isStatic(node)) this.readCallable(node, node.childForFieldName("declarator"), scope, documented, true);
        else this.hide(node.childForFieldName("declarator"));
        break;
      case "declaration":
      case "field_declaration":
        this.readDeclarators(node, scope, documented);
        break;
      case "struct_specifier":
      case "union_specifier":
      case "enum_specifier":
      case "class_specifier":
        this.readTypeSpecifier(node, scope, documented);
        break;
      case "type_definition":
        this.readTypedef(node, scope, documented);
        break;
      case "alias_declaration":
        this.declare(node.childForFieldName("name"), "type", scope, documented, { parts: [{ name: "", ...shapeOfDeclared(node.childForFieldName("type")) }] });
        break;
      case "namespace_definition":
        this.readNamespace(node, scope);
        break;
      case "linkage_specification": {
        const body = node.childForFieldName("body");
        if (body) this.readScope(body.type === "declaration_list" ? body.namedChildren : [body], scope);
        break;
      }
      case "template_declaration": {
        const inner = node.namedChildren[node.namedChildren.length - 1];
        if (inner) this.readDeclaration(inner, scope, documented);
        break;
      }
      default:
        break;
    }
  }

  private readInclude(node: SyntaxNode): void {
    const pathNode = node.childForFieldName("path");
    if (pathNode?.type === "string_literal") {
      this.facts.includes.push({ specifier: pathNode.text.slice(1, -1), system: false });
    } else if (pathNode?.type === "system_lib_string") {
      this.facts.includes.push({ specifier: pathNode.text.slice(1, -1), system: true });
    }
  }

  /** A function, a class's method or constructor, or, when defined at file scope, the program's entry. */
  private readCallable(declaration: SyntaxNode, declarator: SyntaxNode | null, scope: Scope, documented: SyntaxNode, isDefinition: boolean): void {
    const declared = declaredName(declarator);
    if (!declared) return;
    const owner = declared.qualifier.length > 0
      ? declared.qualifier[declared.qualifier.length - 1]
      : scope.inClass ? scope.path[scope.path.length - 1] : undefined;
    const kind = owner === undefined ? "function" : declared.name === owner ? "constructor" : "method";
    this.declare(declared.node, kind, scope, documented, { ...declared, reducedParameters: reducedParameters(declarator), parts: signatureParts(declaration, declarator) });
    if (isDefinition && !(scope.inClass && declared.qualifier.length === 0)) this.facts.names.defines.add(owner === undefined || kind === "function" ? declared.name : `${owner}.${declared.name}`);
    const isEntry = isDefinition && kind === "function" && scope.path.length === 0 && PROGRAM_ENTRY_NAMES.has(declared.name);
    if (isEntry && !this.facts.program) {
      this.facts.program = { symbol: declared.name, line: declared.node.startPosition.row + 1 };
    }
  }

  /**
   * The declarators of a declaration: prototypes, variables, a class's fields
   * and method prototypes; and the type it defines in passing, as
   * `struct tag { } instance;` and a class's nested types do.
   */
  private readDeclarators(node: SyntaxNode, scope: Scope, documented: SyntaxNode): void {
    if (!scope.inClass && isStatic(node)) { for (const declarator of node.childrenForFieldName("declarator")) this.hide(declarator); return; }
    const type = node.childForFieldName("type");
    if (type && TYPE_SPECIFIER_KINDS.has(type.type)) this.readTypeSpecifier(type, scope, documented);
    for (const declarator of node.childrenForFieldName("declarator")) {
      if (declaresFunction(declarator)) {
        this.readCallable(node, declarator, scope, documented, false);
        continue;
      }
      const declared = declaredName(declarator);
      if (declared) {
        const shape = shapeOfDeclared(node, declarator);
        if (!scope.inClass && !this.header && !node.namedChildren.some((child) => child.type === "storage_class_specifier" && child.text === "extern")) this.facts.names.defines.add(declared.name);
        this.declare(declared.node, scope.inClass ? "field" : "variable", scope, documented, { ...declared, ...(scope.inClass ? { shape } : { parts: [{ name: "", ...shape }] }) });
      }
    }
  }

  /** A named struct, union, enum or class with a body; its public members follow it. */
  private readTypeSpecifier(node: SyntaxNode, scope: Scope, documented: SyntaxNode): void {
    const nameNode = node.childForFieldName("name");
    if (!nameNode || !node.childForFieldName("body")) return;
    const declared = declaredName(nameNode);
    const typeNode = declared?.node ?? nameNode;
    const typeName = declared?.name ?? nameNode.text;
    const qualifier = declared?.qualifier ?? [];
    const parts = this.listsMembers(node) ? [] : bodyParts(node);
    this.declare(typeNode, TYPE_SPECIFIER_KINDS.get(node.type) ?? "type", scope, documented, { qualifier, name: typeName, parts, owner: scope.types.join(".") });
    this.readMembers(node, typeName, scope);
  }

  /**
   * The public members of a type's body, under the name the type is known by:
   * a class's start private, and in a C++ file a struct's or union's start
   * public. A C struct's or union's body contributes nothing, nor does an
   * enum's.
   */
  private readMembers(specifier: SyntaxNode, typeName: string, scope: Scope): void {
    const body = specifier.childForFieldName("body");
    if (!body || !this.listsMembers(specifier)) return;
    const current = specifier.type === "class_specifier" ? "private" : "public";
    this.readScope(body.namedChildren, { path: [...scope.path, typeName], types: [...scope.types, typeName], inClass: true }, { current });
  }

  /** Whether a type's public members are symbols of their own; a C struct's and an enum's are only what it is made of. */
  private listsMembers(specifier: SyntaxNode): boolean {
    return specifier.type === "class_specifier" || (this.cpp && (specifier.type === "struct_specifier" || specifier.type === "union_specifier"));
  }

  /**
   * A typedef: the tag it defines, when it defines one, then each name it
   * introduces. An anonymous struct, union or enum takes its typedef name and
   * kind; `typedef struct logger { } logger;` is one name, not two.
   */
  private readTypedef(node: SyntaxNode, scope: Scope, documented: SyntaxNode): void {
    const type = node.childForFieldName("type");
    const typeKind = type ? TYPE_SPECIFIER_KINDS.get(type.type) : undefined;
    const definesBody = typeKind !== undefined && type?.childForFieldName("body") !== null;
    const tagNode = definesBody ? type?.childForFieldName("name") ?? null : null;
    const tag = tagNode ? (declaredName(tagNode)?.name ?? tagNode.text) : undefined;
    if (type && typeKind) this.readTypeSpecifier(type, scope, documented);
    for (const declarator of node.childrenForFieldName("declarator")) {
      const declared = declaredName(declarator);
      if (!declared || declared.name === tag) continue;
      const kind = definesBody && tag === undefined && typeKind ? typeKind : "type";
      const members = kind !== "type" && type !== null && this.listsMembers(type);
      const parts = kind === "type" ? [{ name: "", ...shapeOfDeclared(node, declarator) }] : members || !type ? [] : bodyParts(type);
      this.declare(declared.node, kind, scope, documented, { name: declared.name, parts });
      if (kind !== "type" && type) this.readMembers(type, declared.name, scope);
    }
  }

  /** A named namespace, `a::b` opening two; an anonymous one is the file's own and is left out. */
  private readNamespace(node: SyntaxNode, scope: Scope): void {
    const nameNode = node.childForFieldName("name");
    const body = node.childForFieldName("body");
    if (!nameNode && body) this.hideAll(body);
    if (!nameNode || !body) return;
    const names = nameNode.text.split("::").map((part) => part.trim());
    this.readScope(body.namedChildren, { path: [...scope.path, ...names], types: scope.types, inClass: false });
  }

  private declare(nameNode: SyntaxNode | null, kind: string, scope: Scope, documented: SyntaxNode, { qualifier = [], name = nameNode?.text, owner, reducedParameters, parts, shape }: Partial<Declared> & { qualifier?: string[] } = {}): void {
    if (!nameNode || !name) return;
    const scopes = [...scope.path, ...qualifier];
    this.facts.declarations.push({
      name,
      qualifiedName: scopes.length > 0 ? [...scopes, name].join(".") : undefined,
      // For an out-of-line member (`ns::Class::run`), keep only the innermost qualifier segment so namespace names never become part of the row's holder.
      owner: owner ?? (qualifier.length > 0 ? [...scope.types, qualifier[qualifier.length - 1]] : scope.types).join("."),
      kind,
      member: owner !== undefined ? scope.inClass : scope.inClass || qualifier.length > 0,
      ...position(nameNode),
      documentation: docCommentOf(documented),
      ...(reducedParameters !== undefined ? { reducedParameters } : {}),
      ...(parts?.length ? { parts } : {}),
      ...(shape ? { shape } : {})
    });
  }

  /** A name that belongs to this file alone. */
  private hide(declarator: SyntaxNode | null): void {
    const declared = declaredName(declarator);
    if (declared) this.facts.names.hidden.add(declared.name);
  }

  /** All that a namespace without a name declares. */
  private hideAll(node: SyntaxNode): void {
    for (const child of node.namedChildren) {
      if (child.type === "function_definition") this.hide(child.childForFieldName("declarator"));
      else if (child.type === "declaration") for (const declarator of child.childrenForFieldName("declarator")) this.hide(declarator);
      else if (TYPE_SPECIFIER_KINDS.has(child.type)) this.hide(child.childForFieldName("name"));
      else if (/^(?:preproc_|template_declaration|namespace_definition|declaration_list)/u.test(child.type)) this.hideAll(child);
    }
  }

  /**
   * Every identifier the code mentions, macro bodies included; a macro's own name and parameters are not uses. Beside them
   * what c.links.ts asks of the names: which are used and not only declared, which are called, and which are a function's own.
   */
  private collectIdentifiers(node: SyntaxNode, inFunction: boolean, declares = false): void {
    const { identifiers, names } = this.facts;
    switch (node.type) {
      case "identifier":
      case "type_identifier":
      case "namespace_identifier":
        if (node.type !== "namespace_identifier") identifiers.add(node.text);
        if (!declares) names.used.add(node.text);
        return;
      case "preproc_def":
      case "preproc_function_def":
      {
        // What a macro writes is used where the macro is, and not here.
        const written = macroBodyIdentifiers(node.childForFieldName("value")?.text ?? "");
        for (const identifier of written) identifiers.add(identifier);
        if (written.length > 0) names.macros.set(node.childForFieldName("name")?.text ?? "", [...new Set(written)]);
        return;
      }
      case "preproc_arg":
      case "comment":
      case "string_literal":
      case "char_literal":
      case "raw_string_literal":
      case "system_lib_string":
        return;
      case "enumerator": {
        const name = node.childForFieldName("name");
        if (name) { identifiers.add(name.text); names.choices.set(name.text, enumerationOf(node)); }
        const value = node.childForFieldName("value");
        if (value) this.collectIdentifiers(value, inFunction);
        return;
      }
      case "call_expression":
        this.readCall(node.childForFieldName("function"));
        break;
      case "new_expression":
        this.readMade(node.childForFieldName("type"));
        break;
      case "function_definition": {
        // Its own name is declared here and not used; all inside it is a function's.
        const declarator = node.childForFieldName("declarator"), named = declaredName(declarator)?.node;
        for (const child of node.namedChildren) this.collectIdentifiers(child, true, named !== undefined && child.equals(named));
        return;
      }
      case "function_declarator": {
        const declared = declaredName(node)?.node;
        if (declared) identifiers.add(declared.text);
        for (const child of node.namedChildren) if (declared === undefined || !holds(child, declared)) this.collectIdentifiers(child, inFunction);
        // `Queue::push`: the type it belongs to is used, and its own name is not.
        const written = node.childForFieldName("declarator");
        if (written?.type === "qualified_identifier") for (const scope of declaredName(written)?.qualifier ?? []) names.used.add(scope);
        return;
      }
      case "parameter_declaration":
      case "optional_parameter_declaration":
      case "declaration":
      case "for_range_loop":
        if (inFunction || node.type !== "declaration") {
          for (const declarator of node.childrenForFieldName("declarator")) {
            const declared = declaredName(declarator);
            if (declared && !declaresFunction(declarator)) names.own.add(declared.name);
          }
          if (node.type === "declaration" && node.childrenForFieldName("declarator").some((declarator) => /^(?:identifier|init_declarator|function_declarator)$/u.test(declarator.type) && !/^(?:pointer|reference)_declarator$/u.test(innerDeclarator(declarator)?.type ?? ""))) this.readMade(node.childForFieldName("type"));
        }
        break;
      default:
        break;
    }
    for (const child of node.namedChildren) this.collectIdentifiers(child, inFunction);
  }

  /** What a call calls: a name, a member of something, or what a type or a namespace holds. */
  private readCall(called: SyntaxNode | null): void {
    const { names } = this.facts;
    if (called?.type === "identifier") names.called.add(called.text);
    else if (called?.type === "field_expression") {
      const field = called.childForFieldName("field");
      const member = field?.type === "template_method" ? field.childForFieldName("name") : field;
      if (member) names.members.add(member.text);
    } else if (called?.type === "template_function") {
      const name = called.childForFieldName("name");
      this.readCall(name);
      if (/^make_(?:unique|shared)$/u.test(name?.text ?? "")) this.readMade(called.childForFieldName("arguments")?.namedChildren[0]?.childForFieldName("type") ?? null);
    } else if (called?.type === "qualified_identifier") {
      const declared = declaredName(called), inner = called.childForFieldName("name");
      if (declared) { names.called.add(declared.name); if (declared.qualifier.length > 0) names.members.add(`${declared.qualifier.at(-1)}.${declared.name}`); }
      if (inner?.type === "template_function") this.readCall(inner);
    }
  }

  /** A type the code makes one of. */
  private readMade(type: SyntaxNode | null): void {
    const name = type && (type.type === "type_identifier" ? type.text : type.type === "qualified_identifier" ? declaredName(type)?.name : undefined);
    if (name) this.facts.names.made.add(name);
  }
}

/** Whether a node stands inside another, or is it. */
function holds(outer: SyntaxNode, inner: SyntaxNode): boolean {
  return outer.startIndex <= inner.startIndex && outer.endIndex >= inner.endIndex;
}

/** The name of the enumeration a choice belongs to: its own, or the one a typedef gives it. */
function enumerationOf(choice: SyntaxNode): string {
  const type = choice.parent?.parent, named = type?.childForFieldName("name")?.text;
  return named ?? (type?.parent?.type === "type_definition" ? declaredName(type.parent.childForFieldName("declarator"))?.name ?? "" : "");
}

// ---------------------------------------------------------------------------
// Doxygen comments
// ---------------------------------------------------------------------------

const TAG_PATTERN = /^[@\\](\w+)\s*(.*)$/;

/** The comment immediately above a declaration, read as Doxygen; a plain comment there is its summary. */
function docCommentOf(node: SyntaxNode): SymbolDocumentation | undefined {
  const lines: string[] = [];
  let expectedRow = node.startPosition.row - 1;
  let previous = node.previousSibling;
  while (previous && previous.type === "comment" && previous.endPosition.row === expectedRow) {
    lines.unshift(...commentLines(previous.text));
    expectedRow = previous.startPosition.row - 1;
    previous = previous.previousSibling;
  }
  return parseDoxygen(lines);
}

/** A comment's lines without its marks: `//`, `///`, `//!`, the block openers `/*`, `/**` and `/*!`, the closer, and the `*` leading a block's lines. */
function commentLines(comment: string): string[] {
  if (comment.startsWith("//")) {
    return [comment.replace(/^\/\/[/!]?\s?/, "").trimEnd()];
  }
  return comment
    .replace(/^\/\*[*!]?/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, "").trimEnd());
}

function parseDoxygen(rawLines: string[]): SymbolDocumentation | undefined {
  const lines = trimEmptyEdges(rawLines.map((line) => line.trimEnd()));
  if (lines.length === 0) return undefined;

  const documentation: SymbolDocumentation = { source: "doxygen" };
  const plainLines: string[] = [];
  let summaryExplicit = false;
  let example: { title?: string; lines: string[] } | undefined;

  const addRemark = (fragment: string): void => {
    documentation.remarks = documentation.remarks ? `${documentation.remarks}\n\n${fragment}` : fragment;
  };
  const endExample = (): void => {
    if (!example) return;
    const code = example.lines.join("\n").trimEnd();
    if (code) (documentation.examples ??= []).push({ description: example.title, code, language: "c" });
    example = undefined;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const tag = trimmed ? TAG_PATTERN.exec(trimmed) : null;
    if (!tag) {
      (example ? example.lines : plainLines).push(trimmed ? line : "");
      continue;
    }
    endExample();
    const name = tag[1].toLowerCase();
    const payload = tag[2].trim();
    switch (name) {
      case "brief":
        if (payload) {
          documentation.summary = documentation.summary ? `${documentation.summary}\n${payload}` : payload;
          summaryExplicit = true;
        }
        break;
      case "details":
      case "remark":
      case "remarks":
        if (payload) addRemark(payload);
        break;
      case "param": {
        const parameter = parseParam(payload);
        if (parameter) (documentation.parameters ??= []).push(parameter);
        break;
      }
      case "return":
      case "returns":
        if (payload) documentation.returns = documentation.returns ? `${documentation.returns}\n\n${payload}` : payload;
        break;
      case "throws":
      case "throw":
      case "exception": {
        const [type, ...description] = payload.split(/\s+/);
        if (type) (documentation.exceptions ??= []).push({ type, description: description.join(" ") || undefined });
        break;
      }
      case "note":
      case "warning":
      case "todo":
      case "deprecated":
      case "since":
        if (payload) addRemark(`${capitalize(name)}: ${payload}`);
        break;
      case "see": {
        const link = parseSeeTag(payload);
        if (link) addLink(documentation, link);
        break;
      }
      case "example":
      case "code":
        example = { title: payload || undefined, lines: [] };
        break;
      case "endcode":
        break;
      default:
        plainLines.push(line);
    }
  }
  endExample();

  const paragraphs = toParagraphs(plainLines);
  if (!summaryExplicit && paragraphs.length > 0) documentation.summary = paragraphs.shift();
  if (paragraphs.length > 0) addRemark(paragraphs.join("\n\n"));
  for (const link of linksInText(lines.join("\n"))) addLink(documentation, link);

  return hasContent(documentation) ? documentation : undefined;
}

function trimEmptyEdges(lines: string[]): string[] {
  let start = 0;
  while (start < lines.length && !lines[start].trim()) start += 1;
  let end = lines.length;
  while (end > start && !lines[end - 1].trim()) end -= 1;
  return lines.slice(start, end);
}

function toParagraphs(lines: string[]): string[] {
  const paragraphs: string[] = [];
  let buffer: string[] = [];
  for (const line of lines) {
    if (line.trim()) {
      buffer.push(line.trim());
    } else if (buffer.length > 0) {
      paragraphs.push(buffer.join(" "));
      buffer = [];
    }
  }
  if (buffer.length > 0) paragraphs.push(buffer.join(" "));
  return paragraphs;
}

/** `@param [in] name description`: the direction is dropped. */
function parseParam(payload: string): SymbolDocumentationParameter | undefined {
  const [name, ...description] = payload.replace(/^\[[^\]]+\]\s*/, "").split(/\s+/);
  if (!name) return undefined;
  return { name, description: description.join(" ") || undefined };
}

/** `@see target`, or `@see some words target`. */
function parseSeeTag(payload: string): SymbolDocumentationLink | undefined {
  const segments = payload.split(/\s+/).filter(Boolean);
  const target = segments.pop();
  if (!target) return undefined;
  return segments.length > 0 ? { kind: "href", target, text: segments.join(" ") } : { kind: "href", target };
}

/** Markdown links and bare URLs anywhere in the comment. */
function linksInText(text: string): SymbolDocumentationLink[] {
  const links: SymbolDocumentationLink[] = [];
  for (const match of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    links.push({ kind: "href", target: match[2], text: match[1] });
  }
  for (const match of text.matchAll(/https?:\/\/[^)\s]+/g)) {
    links.push({ kind: "href", target: match[0] });
  }
  return links;
}

function addLink(documentation: SymbolDocumentation, link: SymbolDocumentationLink): void {
  const links = (documentation.links ??= []);
  if (!links.some((existing) => existing.kind === link.kind && existing.target === link.target)) links.push(link);
}

function hasContent(documentation: SymbolDocumentation): boolean {
  return Boolean(
    documentation.summary ||
      documentation.remarks ||
      documentation.returns ||
      documentation.parameters?.length ||
      documentation.exceptions?.length ||
      documentation.examples?.length ||
      documentation.links?.length
  );
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// ---------------------------------------------------------------------------
// Per-file facts, kept for the run
// ---------------------------------------------------------------------------

// Kept for one generation, the run its file index names: a run with another index, or none, begins with nothing, so a
// process that generates commit after commit in one folder never reads another's.
const factsCache = new Map<string, FileFacts>();
let factsRun: WorkspaceFileIndex | undefined;
function beginRun(fileIndex: WorkspaceFileIndex | undefined): void {
  if (fileIndex === undefined || fileIndex !== factsRun) factsCache.clear();
  factsRun = fileIndex;
}

type PackedCFacts = Omit<FileFacts, "identifiers" | "names"> & { identifiers: string[]; names: PackedNames };

const C_FACTS_CODEC: FactCodec<FileFacts> = {
  pack: (facts): PackedCFacts => ({ ...facts, identifiers: Array.from(facts.identifiers), names: packNames(facts.names) }),
  unpack: (raw): FileFacts => {
    const packed = raw as PackedCFacts;
    return { ...packed, identifiers: new Set(packed.identifiers), names: unpackNames(packed.names) };
  }
};

async function extractFacts(content: string, absolutePath: string): Promise<FileFacts> {
  const cpp = isCppFile(absolutePath);
  const { value, unread } = await readC(content, cpp, (root) => new FileExtractor(cpp, isHeader(absolutePath)).extract(root));
  return { ...value, unreadLines: unread };
}

async function fileFacts(
  absolutePath: string,
  workspaceRoot: string,
  reads: (SourceReads & ListedFiles & Partial<Pick<WorkspaceFileIndex, "extractionCache">>) | undefined
): Promise<FileFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) return cached;
  const extract = async (): Promise<FileFacts> => extractFacts(await readSourceText(absolutePath, reads), absolutePath);
  const facts = reads?.extractionCache
    ? await reads.extractionCache.getOrExtract(
        normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)),
        absolutePath,
        isCppFile(absolutePath) ? "cpp" : "c",
        extract,
        C_FACTS_CODEC
      )
    : await extract();
  factsCache.set(absolutePath, facts);
  return facts;
}

// ---------------------------------------------------------------------------
// Include resolution
// ---------------------------------------------------------------------------

/**
 * Where a quoted include is looked for, the compiler's `-I` flags being
 * unknown: the including file's directory only; that directory and each of
 * its ancestors up to the workspace root; the same, trying each directory's
 * `include/` and `src/` as well; or every directory of the workspace, nearest
 * first, a greedy rule that can pick a decoy.
 */
export type IncludeStrategy = "including-directory" | "ancestors" | "ancestors-with-include-directories" | "any-directory";

/** The strategy the adapter resolves includes with: the one that matched the compiler on every measured include (2026-10-16). The others stay for the measurement script. */
export const DEFAULT_INCLUDE_STRATEGY: IncludeStrategy = "ancestors-with-include-directories";

/** Directories a workspace walk never enters. */
const UNWALKED_DIRECTORIES = new Set([".git", "node_modules"]);

/**
 * A directory's entries by exact name: an include names a file case-sensitively even where the filesystem does not.
 * From the run's listing (`folderChildren`) since 2026-11-22; before, each directory was read from the disk and kept by
 * its time of change.
 */
function listingOf(directory: string, files: ListedFiles | undefined): { files: ReadonlySet<string>; directories: ReadonlySet<string> } | undefined {
  const children = folderChildren(directory, files);
  return children && { files: children.files, directories: children.folders };
}

/** Whether `relativePath` names a file under `workspaceRoot`, each segment spelled as on disk. */
function workspaceFileExists(workspaceRoot: string, relativePath: string, files: ListedFiles | undefined): boolean {
  const segments = relativePath.split("/");
  const name = segments.pop() ?? "";
  let directory = workspaceRoot;
  for (const segment of segments) {
    if (!listingOf(directory, files)?.directories.has(segment)) return false;
    directory = path.join(directory, segment);
  }
  return listingOf(directory, files)?.files.has(name) ?? false;
}

/** Every directory of the workspace as a workspace-relative path, the root as `""`. */
function workspaceDirectories(workspaceRoot: string, files: ListedFiles | undefined): string[] {
  const found: string[] = [];
  const walk = (relative: string): void => {
    found.push(relative);
    for (const name of listingOf(path.join(workspaceRoot, relative), files)?.directories ?? []) {
      if (!UNWALKED_DIRECTORIES.has(name)) walk(relative ? `${relative}/${name}` : name);
    }
  };
  walk("");
  return found;
}

/** The steps between two workspace-relative directories: up to their common ancestor, then down. */
function directoryDistance(from: string, to: string): number {
  const fromParts = from ? from.split("/") : [];
  const toParts = to ? to.split("/") : [];
  let shared = 0;
  while (shared < fromParts.length && shared < toParts.length && fromParts[shared] === toParts[shared]) shared += 1;
  return fromParts.length - shared + (toParts.length - shared);
}

/** The including file's directory and its ancestors, up to and including the workspace root. */
function ancestorDirectories(includingDirectory: string): string[] {
  const directories: string[] = [];
  let directory = includingDirectory;
  for (;;) {
    directories.push(directory);
    if (!directory) return directories;
    const parent = path.posix.dirname(directory);
    directory = parent === "." ? "" : parent;
  }
}

/** The directories an include is tried against under a strategy, in order. */
function baseDirectories(includingDirectory: string, workspaceRoot: string, strategy: IncludeStrategy, files: ListedFiles | undefined): string[] {
  switch (strategy) {
    case "including-directory":
      return [includingDirectory];
    case "ancestors":
      return ancestorDirectories(includingDirectory);
    case "ancestors-with-include-directories":
      return ancestorDirectories(includingDirectory).flatMap((directory) => [
        directory,
        path.posix.join(directory, "include"),
        path.posix.join(directory, "src")
      ]);
    case "any-directory":
      return workspaceDirectories(workspaceRoot, files).sort(
        (left, right) => directoryDistance(includingDirectory, left) - directoryDistance(includingDirectory, right) || compareText(left, right)
      );
  }
}

/** For each folder name of a scan, the folders that hold one of that name, once a run. */
const holders = new WeakMap<WorkspaceFileIndex, ReadonlyMap<string, readonly string[]>>();
function holdersOf(name: string, workspaceRoot: string, files: WorkspaceFileIndex): readonly string[] {
  let known = holders.get(files);
  if (!known) {
    const found = new Map<string, string[]>();
    for (const directory of workspaceDirectories(workspaceRoot, files)) if (directory) { const parent = path.posix.dirname(directory), own = path.posix.basename(directory); (found.get(own) ?? found.set(own, []).get(own)!).push(parent === "." ? "" : parent); }
    holders.set(files, known = found);
  }
  return known.get(name) ?? [];
}

/** What the folder is called in which a library keeps what others include; and the one in which a project keeps copies of what others wrote. */
const OFFERS = /^includes?$|^inc$/iu, COPIES = /^(?:vendor(?:ed)?|third[-_]?party|3rd[-_]?party|externals?|extern|deps|contrib|submodules)$/iu;
/**
 * The one file of a scan that an include with a folder in it can mean, wherever it lies: `htslib/sam.h`, named in samtools, which is built
 * against the htslib that lies beside it. The build says so with a flag that is not read here, so it has to be plain from where the file lies. It is
 * in a library that is called so itself, `htslib/htslib/sam.h`, or in the folder in which a library keeps what others include, `BamTools/include/api/BamAux.h`; there is
 * no other place in the scan that fits; and it is no copy that another project keeps for itself, or `curl/curl.h` would lead from a program that is built against the
 * machine's own curl into somebody else's. Anything less is left open, a `util/log.h` of a neighbour as well as a bare `config.h`. Found missing on January 1, 2027: 70
 * files of samtools name htslib, and the map drew no line.
 */
function onlyPlace(spellings: readonly string[], includingDirectory: string, workspaceRoot: string, files: ListedFiles | undefined): string | undefined {
  if (!files || !isWholeScan(files)) return undefined;
  const offered = (base: string, first: string): boolean => {
    const folders = base.split("/"), own = folders.at(-1)!, copied = folders.findIndex((folder) => COPIES.test(folder)), keeper = folders.slice(0, Math.max(0, copied)).join("/");
    return (own === first || OFFERS.test(own)) && (copied < 0 || !keeper || includingDirectory === keeper || includingDirectory.startsWith(`${keeper}/`));
  };
  const found = new Map(spellings.flatMap((spelling) => {
    const [first, ...rest] = spelling.split("/");
    return !rest.length || first.startsWith(".") ? [] : holdersOf(first, workspaceRoot, files).flatMap((base) => { const candidate = path.posix.join(base, spelling); return workspaceFileExists(workspaceRoot, candidate, files) ? [[candidate, offered(base, first)] as const] : []; });
  }));
  const [[only, plain] = []] = found; return found.size === 1 && plain ? only : undefined;
}

/**
 * The workspace-relative path, with forward slashes, of the file a quoted
 * include names under a strategy, or undefined when none exists inside the
 * workspace. A specifier without an extension is also tried with `.h`.
 */
export function resolveInclude(options: { includingFile: string; workspaceRoot: string; specifier: string; strategy: IncludeStrategy; fileIndex?: ListedFiles }): string | undefined {
  const specifier = options.specifier.replace(/\\/g, "/");
  if (path.posix.isAbsolute(specifier)) return undefined;
  const includingDirectory = normalizeWorkspacePath(path.relative(options.workspaceRoot, path.dirname(options.includingFile)));
  const spellings = path.posix.extname(specifier) ? [specifier] : [specifier, `${specifier}.h`];
  for (const base of baseDirectories(includingDirectory, options.workspaceRoot, options.strategy, options.fileIndex)) {
    for (const spelling of spellings) {
      const candidate = path.posix.normalize(path.posix.join(base, spelling));
      if (candidate === ".." || candidate.startsWith("../")) continue;
      if (workspaceFileExists(options.workspaceRoot, candidate, options.fileIndex)) return candidate;
    }
  }
  return options.strategy === DEFAULT_INCLUDE_STRATEGY ? onlyPlace(spellings, includingDirectory, options.workspaceRoot, options.fileIndex) : undefined;
}

// ---------------------------------------------------------------------------
// Adapter output
// ---------------------------------------------------------------------------

/** The declarations in source order, each type followed by its members, which a typedef names only after the body. */
function toSymbols(facts: FileFacts, dependencies: DependencyEntry[]): PublicSymbolEntry[] {
  const own = new Set(facts.declarations.filter((declared) => !declared.member).map((declared) => declared.name));
  const headers = new Map(dependencies.flatMap(({ specifier, resolvedPath, symbols }) => (resolvedPath ? symbols.map((name): [string, string] => [name, specifier]) : [])));
  // A name in a type is this file's own, or one that an included header declares; any other leads nowhere.
  const bind = (references: TypeReference[]): TypeReference[] | undefined => {
    const bound = references.flatMap((reference): TypeReference[] => {
      if (own.has(reference.name)) return [{ ...reference, binding: { kind: "local" } }];
      const specifier = headers.get(reference.name);
      return specifier === undefined ? [] : [{ ...reference, binding: { kind: "import", specifier, exportedName: reference.name } }];
    });
    return bound.length > 0 ? bound : undefined;
  };
  // A public member of a C++ type is a symbol of its own; it is also a part of the type that has it.
  const members = new Map<string, SymbolPart[]>();
  for (const { kind, name, line, member, qualifiedName, documentation, shape } of facts.declarations) {
    if (!member || !qualifiedName) continue;
    const holder = qualifiedName.slice(0, -name.length - 1);
    const part: SymbolPart = { name, ...(kind === "method" || kind === "constructor" ? { role: "does" } : {}), ...shape, ...paragraph(documentation?.summary), symbol: { name, line } };
    const known = members.get(holder);
    if (known) known.push(part);
    else members.set(holder, [part]);
  }
  return facts.declarations.map((declared) => {
    const held = TYPE_KINDS.has(declared.kind) ? members.get(declared.qualifiedName ?? declared.name) : undefined;
    return {
      name: declared.name,
      kind: declared.kind,
      qualifiedName: declared.qualifiedName,
      owner: declared.owner,
      location: { line: declared.line, character: declared.character },
      documentation: declared.documentation,
      reducedParameters: declared.reducedParameters,
      parts: withReferences([...(declared.parts ?? []), ...(held ?? [])], bind)
    };
  });
}

/** The names the file uses that the header declares at file scope. */
async function usedNames(
  facts: FileFacts,
  headerPath: string,
  workspaceRoot: string,
  reads: (SourceReads & ListedFiles & Partial<Pick<WorkspaceFileIndex, "extractionCache">>) | undefined
): Promise<string[]> {
  let header: FileFacts;
  try {
    header = await fileFacts(headerPath, workspaceRoot, reads);
  } catch (error) {
    throwIfMachineFailure(error);
    return [];
  }
  const names = new Set<string>();
  for (const declared of header.declarations) {
    if (!declared.member && facts.identifiers.has(declared.name) && (!facts.names.used.has(declared.name) || meansOutside(declared.name, facts.names))) names.add(declared.name);
  }
  // A choice of an enumeration is no row of its own: who uses one uses the enumeration.
  for (const [choice, enumeration] of header.names.choices) if (enumeration && facts.names.used.has(choice) && meansOutside(choice, facts.names)) names.add(enumeration);
  return Array.from(names).sort();
}

async function toDependencies(
  facts: FileFacts,
  absolutePath: string,
  workspaceRoot: string,
  strategy: IncludeStrategy,
  reads: (SourceReads & ListedFiles & Partial<Pick<WorkspaceFileIndex, "extractionCache">>) | undefined
): Promise<DependencyEntry[]> {
  const dependencies = new Map<string, DependencyEntry>();
  for (const include of facts.includes) {
    const resolvedPath = include.system && isOfTheSystem(include.specifier)
      ? undefined
      : resolveInclude({ includingFile: absolutePath, workspaceRoot, specifier: include.specifier, strategy, fileIndex: reads });
    const key = `${include.specifier}:${resolvedPath ?? ""}`;
    if (dependencies.has(key)) continue;
    dependencies.set(key, {
      specifier: include.specifier,
      resolvedPath,
      symbols: resolvedPath ? await usedNames(facts, path.join(workspaceRoot, resolvedPath), workspaceRoot, reads) : [],
      kind: "import"
    });
  }
  return Array.from(dependencies.values()).sort((left, right) => compareText(left.specifier, right.specifier));
}

function isWholeScan(files: ListedFiles): files is WorkspaceFileIndex {
  return files instanceof Set;
}

const programs = new WeakMap<WorkspaceFileIndex, Promise<Program>>();

/** Every C and C++ file of the scan with the files its includes lead to, once a run. */
function programTable(workspaceRoot: string, strategy: IncludeStrategy, files: WorkspaceFileIndex): Promise<Program> {
  let pending = programs.get(files);
  if (!pending) {
    pending = (async () => {
      const linked = new Map<string, Linked>();
      for (const file of [...files].filter((one) => cSyntax.extensions.includes(path.extname(one).toLowerCase())).sort(compareText)) {
        const absolutePath = path.join(workspaceRoot, file);
        let facts: FileFacts;
        try { facts = await fileFacts(absolutePath, workspaceRoot, files); } catch (error) { throwIfMachineFailure(error); continue; }
        const includes = facts.includes.flatMap(({ specifier, system }) => (system && isOfTheSystem(specifier) ? [] : resolveInclude({ includingFile: absolutePath, workspaceRoot, specifier, strategy, fileIndex: files }) ?? []));
        linked.set(file, { names: facts.names, declarations: facts.declarations, includes });
      }
      return programOf(linked);
    })();
    programs.set(files, pending);
  }
  return pending;
}

async function analyzeCFacts(
  facts: FileFacts,
  absolutePath: string,
  workspaceRoot: string,
  strategy: IncludeStrategy,
  fileIndex: (SourceReads & ListedFiles & Partial<Pick<WorkspaceFileIndex, "extractionCache">>) | undefined
): Promise<SourceAnalysisResult> {
  const dependencies = await toDependencies(facts, absolutePath, workspaceRoot, strategy, fileIndex);
  // What stands behind the headers takes a look at all files, which only a whole scan can.
  const program = fileIndex && isWholeScan(fileIndex) ? await programTable(workspaceRoot, strategy, fileIndex) : undefined;
  const beyond = program ? linksOf(normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)), program) : { dependencies: [], open: [] };
  const result: SourceAnalysisResult = { symbols: toSymbols(facts, dependencies), dependencies: [...dependencies, ...beyond.dependencies].sort((left, right) => compareText(left.specifier, right.specifier)) };
  if (beyond.open.length > 0) result.notices = beyond.open.map((subject) => ({ reason: SEVERAL_DEFINE, subject }));
  if (facts.program && PROGRAM_FILE_EXTENSIONS.has(path.extname(absolutePath).toLowerCase())) {
    result.program = facts.program;
  }
  if (facts.unreadLines.length > 0) result.unreadLines = facts.unreadLines;
  return result;
}

/**
 * Analyzes one C or C++ file from its text, without the generator: its
 * symbols, its includes resolved under the strategy, and its program entry.
 */
export async function analyzeCSource(options: { content: string; absolutePath: string; workspaceRoot: string; strategy?: IncludeStrategy; fileIndex?: SourceReads & ListedFiles }): Promise<SourceAnalysisResult> {
  const strategy = options.strategy ?? DEFAULT_INCLUDE_STRATEGY;
  const facts = await extractFacts(options.content, options.absolutePath);
  return analyzeCFacts(facts, options.absolutePath, options.workspaceRoot, strategy, options.fileIndex);
}

/** Language adapter for C and C++: tree-sitter symbols, `#include` dependencies with the names used from each header, and the program entry. */
export const cAdapter: LanguageAdapter = {
  id: "c-basic",
  extensions: cSyntax.extensions,
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    const facts = await fileFacts(absolutePath, workspaceRoot, fileIndex);
    return analyzeCFacts(facts, absolutePath, workspaceRoot, DEFAULT_INCLUDE_STRATEGY, fileIndex);
  }
};
