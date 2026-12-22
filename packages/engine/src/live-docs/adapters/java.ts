/**
 * Java adapter: tree-sitter symbols and compiler-style name resolution across
 * the workspace.
 *
 * A file's symbols are the types it declares, top-level and nested, and the
 * members those types expose (public or protected, or any member of an
 * interface), with Javadoc from the comment above each declaration.
 *
 * Dependencies come from every type name the file uses, resolved the way javac
 * resolves a simple name: a nested type of an enclosing type, a type declared
 * in the same file, a single-type import, a type of the same package, then a
 * type of an on-demand (`.*`) import. A qualified name is looked up as written.
 * The workspace's types are tabled once per generation run from the `package`
 * declarations of every `.java` file, so a package split across `src/main` and
 * `src/test` is one package, as it is to the compiler. Names inside strings and
 * comments are never references.
 *
 * The program's entry point is a `main` the launcher can run (JEP 512): `void`,
 * not private, static or instance, taking one `String[]` or nothing.
 */
import { javaSyntax } from "../../languages";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import { requireDiskFallback } from "../../tooling/workspaceFiles";
import { reducedParameterList } from "../address";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, SymbolDocumentation, TypeReference } from "../core";
import type { LineSpan, ProgramEntry, SymbolPart } from "../coreTypes";
import { paragraph, withReferences } from "../symbolParts";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { parseJavaDoc } from "./java.javadoc";
import { reducedParameter, shapeOfType, signatureParts, type NamesInType } from "./java.parts";
import { readTree, unreadLines, type SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// Facts about one compilation unit
// ---------------------------------------------------------------------------

interface JavaImport {
  /** The imported name's parts; `a.b.C` or, for an on-demand import, the package or type `a.b`. */
  parts:    string[];
  wildcard: boolean;
  isStatic: boolean;
}

/** A type reference captured before resolution, carrying the written identifier chain when qualified so {@link toSymbols} can bind it accurately without keeping package names in the emitted row. */
type JavaTypeRef = TypeReference & { chain?: string[] };

interface DeclaredMember {
  name:           string;
  kind:           string;
  line:           number;
  character:      number;
  documentation?: SymbolDocumentation;
  typeReferences: JavaTypeRef[];
  published:      boolean;
  /** A method's or constructor's parameter list reduced to type names and their shape ({@link reducedType}), which tells one overload's row from another's. */
  reducedParameters?: string;
  /** What a method or a constructor takes and gives. A field's own type stands in its type's {@link DeclaredType.parts}. */
  parts?: SymbolPart[];
}

interface DeclaredType {
  name:           string;
  /** Package-qualified, with enclosing types: `com.acme.store.Inventory.Listener`. */
  qualifiedName:  string;
  /** Its own type parameters' names, in order: `Box<T>` and `Box` are two types of one name. */
  typeParameters: string[];
  kind:           string;
  line:           number;
  character:      number;
  documentation?: SymbolDocumentation;
  typeReferences: JavaTypeRef[];
  members:        DeclaredMember[];
  nested:         DeclaredType[];
  /** What a user of the type can name in it, in source order. */
  parts:          SymbolPart[];
}

/** A type name used somewhere in the file, with the types it is written inside, innermost first. */
interface TypeUse {
  chain:     string[];
  enclosing: string[];
}

interface FileFacts {
  /** The lines the grammar could not read (`unreadLines` of `treeSitter.ts`), which the file's doc names. */
  unreadLines: LineSpan[];
  package:  string;
  imports:  JavaImport[];
  types:    DeclaredType[];
  typeUses: TypeUse[];
  /** Present when the file declares a `main` the launcher can run. */
  program?: ProgramEntry;
}

const TYPE_DECLARATIONS: Record<string, string> = {
  class_declaration:           "class",
  interface_declaration:       "interface",
  enum_declaration:            "enum",
  record_declaration:          "record",
  annotation_type_declaration: "annotation"
};

const JDK_PACKAGES = ["java.", "javax.", "jdk."];

function position(node: SyntaxNode): { line: number; character: number } {
  return { line: node.startPosition.row + 1, character: node.startPosition.column + 1 };
}

/** The identifiers of a dotted name: `scoped_identifier`, `scoped_type_identifier`, `field_access` or a lone identifier. */
function nameChain(node: SyntaxNode | null): string[] | undefined {
  if (!node) return undefined;
  switch (node.type) {
    case "identifier":
    case "type_identifier":
      return [node.text];
    case "scoped_identifier":
    case "scoped_type_identifier": {
      const parts: string[] = [];
      for (const child of node.namedChildren) {
        if (child.type === "type_arguments") continue;
        const inner = nameChain(child);
        if (!inner) return undefined;
        parts.push(...inner);
      }
      return parts;
    }
    case "field_access": {
      const object = nameChain(node.childForFieldName("object"));
      const field  = node.childForFieldName("field");
      return object && field ? [...object, field.text] : undefined;
    }
    case "generic_type":
      return nameChain(node.namedChildren[0] ?? null);
    default:
      return undefined;
  }
}

function modifiersOf(node: SyntaxNode): Set<string> {
  const modifiers = node.namedChildren.find((child) => child.type === "modifiers");
  return new Set(modifiers?.children.filter((child) => !child.isNamed || child.type.endsWith("annotation")).map((child) => child.type) ?? []);
}

/** The Javadoc block that sits right above a declaration. */
function javadocOf(node: SyntaxNode): SymbolDocumentation | undefined {
  const previous = node.previousNamedSibling;
  return previous?.type === "block_comment" ? parseJavaDoc(previous.text) : undefined;
}

/** The declared parameters of a method, constructor or record header, leaving out a receiver parameter and comments. */
function formalParameters(node: SyntaxNode): SyntaxNode[] {
  return (node.childForFieldName("parameters")?.namedChildren ?? []).filter((child) => child.type === "formal_parameter" || child.type === "spread_parameter");
}

function bracketCount(node: SyntaxNode | null | undefined): number {
  return node?.children.filter((child) => child.type === "[").length ?? 0;
}

function isStringType(node: SyntaxNode | null | undefined): boolean {
  const name = nameChain(node ?? null)?.join(".");
  return name === "String" || name === "java.lang.String";
}

/** `String[] args`, `String args[]` or `String... args`: the one parameter type a launchable `main` may take. */
function isStringArray(parameter: SyntaxNode): boolean {
  if (parameter.type === "spread_parameter") {
    const type = parameter.namedChildren.find((child) => child.type !== "modifiers" && !child.type.endsWith("annotation") && child.type !== "variable_declarator");
    const declarator = parameter.namedChildren.find((child) => child.type === "variable_declarator");
    return isStringType(type) && bracketCount(declarator?.childForFieldName("dimensions")) === 0;
  }
  const type  = parameter.childForFieldName("type");
  const outer = bracketCount(parameter.childForFieldName("dimensions"));
  if (type?.type === "array_type") return isStringType(type.childForFieldName("element")) && bracketCount(type.childForFieldName("dimensions")) + outer === 1;
  return isStringType(type) && outer === 1;
}

/**
 * Whether the launcher can make an instance with `new T()` to call an
 * instance `main` on: a record, or a class that is not abstract and, nested in
 * a class, enum or record, is static; and either with a non-private
 * constructor of no parameters, declared or implicit.
 */
function isInstantiable(node: SyntaxNode, kind: string, outerKind: string | undefined): boolean {
  if (kind !== "class" && kind !== "record") return false;
  const modifiers = modifiersOf(node);
  if (modifiers.has("abstract")) return false;
  if (kind === "class" && outerKind !== undefined && outerKind !== "interface" && outerKind !== "annotation" && !modifiers.has("static")) return false;
  const constructors = (node.childForFieldName("body")?.namedChildren ?? []).filter((child) => child.type === "constructor_declaration");
  if (constructors.some((constructor) => formalParameters(constructor).length === 0 && !modifiersOf(constructor).has("private"))) return true;
  return kind === "class" ? constructors.length === 0 : formalParameters(node).length === 0;
}

/**
 * A `main` the launcher can choose (JLS 25 §12.1.4, JEP 512): a `void`
 * method that is not private, with a body, taking either one `String[]` or
 * nothing; static, or an instance method of a type the launcher can make.
 * Returns whether it takes the arguments, which the launcher prefers, or
 * `undefined` when it is none.
 */
function launchableMain(node: SyntaxNode, modifiers: Set<string>, instantiable: boolean): { takesArguments: boolean } | undefined {
  if (node.childForFieldName("name")?.text !== "main" || node.childForFieldName("type")?.type !== "void_type") return undefined;
  if (modifiers.has("private") || !node.childForFieldName("body")) return undefined;
  if (!modifiers.has("static") && !instantiable) return undefined;
  const parameters = formalParameters(node);
  if (parameters.length === 0) return { takesArguments: false };
  return parameters.length === 1 && isStringArray(parameters[0]) ? { takesArguments: true } : undefined;
}

/** A type's facts its members need: who declares them, whether they are public unwritten, and whether `new T()` makes one. */
interface Container {
  qualifiedName:    string;
  implicitlyPublic: boolean;
  instantiable:     boolean;
}

class FileExtractor {
  private readonly facts: Omit<FileFacts, "unreadLines"> = { package: "", imports: [], types: [], typeUses: [] };
  /** Who declares the entry chosen so far, and whether it takes the arguments. */
  private programOwner?: { qualifiedName: string; takesArguments: boolean };

  extract(root: SyntaxNode): Omit<FileFacts, "unreadLines"> {
    // A compact source file's top-level members belong to a class it declares implicitly, which `new` can make
    // and the launcher runs; its own `main` comes before any of the classes nested in it.
    const methods = root.namedChildren.filter((child) => child.type === "method_declaration");
    const compact = methods.length > 0;
    const implicit: Container = { qualifiedName: "", implicitlyPublic: false, instantiable: true };
    for (const method of methods) this.considerMain(method, modifiersOf(method), implicit);
    for (const child of root.namedChildren) {
      if (child.type === "package_declaration") {
        this.facts.package = nameChain(child.namedChildren.find((part) => part.type !== "modifiers" && !part.type.endsWith("annotation")) ?? null)?.join(".") ?? "";
      } else if (child.type === "import_declaration") {
        this.readImport(child);
      } else if (child.type in TYPE_DECLARATIONS) {
        this.facts.types.push(this.readType(child, [], [], compact ? "class" : undefined));
      }
    }
    return this.facts;
  }

  /** The first launchable `main` in the file, unless its own type also declares the one taking arguments, which the launcher chooses first. */
  private considerMain(node: SyntaxNode, modifiers: Set<string>, container: Container): void {
    const main = launchableMain(node, modifiers, container.instantiable);
    if (!main) return;
    const current = this.programOwner;
    if (current && !(current.qualifiedName === container.qualifiedName && main.takesArguments && !current.takesArguments)) return;
    this.programOwner  = { qualifiedName: container.qualifiedName, takesArguments: main.takesArguments };
    this.facts.program = { symbol: "main", line: position(node.childForFieldName("name")!).line };
  }

  private readImport(node: SyntaxNode): void {
    const name = node.namedChildren.find((child) => child.type === "scoped_identifier" || child.type === "identifier");
    const parts = nameChain(name ?? null);
    if (!parts) return;
    this.facts.imports.push({
      parts,
      wildcard: node.namedChildren.some((child) => child.type === "asterisk"),
      isStatic: node.children.some((child) => child.type === "static")
    });
  }

  private readType(node: SyntaxNode, enclosing: string[], outerTypeParameters: string[], outerKind?: string): DeclaredType {
    const nameNode      = node.childForFieldName("name")!;
    const name          = nameNode.text;
    const qualifiedName = [enclosing[0] ?? this.facts.package, name].filter(Boolean).join(".");
    const kind          = TYPE_DECLARATIONS[node.type];
    const typeParameters = [...outerTypeParameters, ...this.typeParameterNames(node)];
    const scope         = [qualifiedName, ...enclosing];
    const { line, character } = position(nameNode);

    const typeReferences: JavaTypeRef[] = [];
    const superclass = node.childForFieldName("superclass");
    if (superclass) this.collectTypeNames(superclass, "extends", typeReferences, typeParameters, scope);
    const interfaces = node.childForFieldName("interfaces");
    if (interfaces) this.collectTypeNames(interfaces, "implements", typeReferences, typeParameters, scope);
    for (const child of node.namedChildren) {
      if (child.type === "extends_interfaces") this.collectTypeNames(child, "extends", typeReferences, typeParameters, scope);
    }
    for (const parameter of node.childForFieldName("type_parameters")?.namedChildren ?? []) {
      for (const bound of parameter.namedChildren.filter((child) => child.type === "type_bound")) {
        this.collectTypeNames(bound, "generic-constraint", typeReferences, typeParameters, scope);
      }
    }
    this.visitAnnotations(node, scope);

    const declared: DeclaredType = {
      name, qualifiedName, kind, line, character,
      typeParameters: this.typeParameterNames(node),
      documentation: javadocOf(node),
      typeReferences,
      members: [],
      nested:  [],
      parts:   []
    };

    const container: Container = {
      qualifiedName,
      implicitlyPublic: kind === "interface" || kind === "annotation",
      instantiable:     isInstantiable(node, kind, outerKind)
    };
    for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
      const member = this.readParameterAsField(parameter, typeParameters, scope);
      if (!member) continue;
      declared.members.push(member);
      declared.parts.push({ name: member.name, ...shapeOfType(parameter.childForFieldName("type"), this.namesIn(typeParameters, scope)), symbol: { name: member.name, line: member.line } });
    }
    const body = node.childForFieldName("body");
    for (const child of body?.namedChildren ?? []) {
      this.readMember(child, declared, scope, typeParameters, container);
    }
    return declared;
  }

  private readMember(node: SyntaxNode, owner: DeclaredType, scope: string[], typeParameters: string[], container: Container): void {
    if (node.type in TYPE_DECLARATIONS) {
      const nested = this.readType(node, scope, typeParameters, owner.kind);
      owner.nested.push(nested);
      owner.parts.push({ name: nested.name, symbol: { name: nested.name, line: nested.line } });
      return;
    }
    if (node.type === "enum_body_declarations") {
      for (const child of node.namedChildren) this.readMember(child, owner, scope, typeParameters, container);
      return;
    }
    if (node.type === "enum_constant") {
      const nameNode = node.childForFieldName("name")!;
      owner.members.push({ name: nameNode.text, kind: "field", ...position(nameNode), documentation: javadocOf(node), typeReferences: [], published: true });
      owner.parts.push({ name: nameNode.text, role: "choice", ...paragraph(javadocOf(node)?.summary), symbol: { name: nameNode.text, line: position(nameNode).line } });
      this.visitExpressions(node, scope);
      return;
    }

    const modifiers = modifiersOf(node);
    const published = container.implicitlyPublic || modifiers.has("public") || modifiers.has("protected");
    this.visitAnnotations(node, scope);

    switch (node.type) {
      case "method_declaration":
      case "constructor_declaration":
      case "annotation_type_element_declaration": {
        const nameNode       = node.childForFieldName("name")!;
        const ownTypeParameters = [...typeParameters, ...this.typeParameterNames(node)];
        const typeReferences: JavaTypeRef[] = [];
        const returnType = node.childForFieldName("type");
        if (returnType) this.collectTypeNames(returnType, "return", typeReferences, ownTypeParameters, scope);
        if (node.type === "method_declaration") this.considerMain(node, modifiers, container);
        for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
          const type = parameter.childForFieldName("type") ?? parameter.namedChildren.find((child) => child.type.endsWith("type") || child.type === "type_identifier" || child.type === "scoped_type_identifier");
          const parameterName = parameter.childForFieldName("name")?.text ?? parameter.namedChildren.find((child) => child.type === "variable_declarator")?.childForFieldName("name")?.text;
          if (type) this.collectTypeNames(type, "parameter", typeReferences, ownTypeParameters, scope, parameterName);
        }
        for (const child of node.namedChildren) {
          if (child.type === "throws") this.visitTypes(child, scope, ownTypeParameters);
        }
        const documentation = javadocOf(node);
        const element = node.type === "annotation_type_element_declaration";
        const parts = element ? [] : signatureParts(formalParameters(node), returnType, documentation, this.namesIn(ownTypeParameters, scope));
        if (published) {
          owner.parts.push({
            name: nameNode.text,
            ...(element ? shapeOfType(returnType, this.namesIn(ownTypeParameters, scope)) : { role: "does" as const }),
            ...paragraph(documentation?.summary),
            symbol: { name: nameNode.text, line: position(nameNode).line }
          });
        }
        owner.members.push({
          name:          nameNode.text,
          kind:          node.type === "constructor_declaration" ? "constructor" : "method",
          ...position(nameNode),
          documentation,
          typeReferences,
          published,
          ...(parts.length > 0 ? { parts } : {}),
          reducedParameters: reducedParameterList(formalParameters(node).map(reducedParameter), this.typeParameterNames(node))
        });
        const body = node.childForFieldName("body");
        if (body) this.visitExpressions(body, scope, ownTypeParameters);
        return;
      }
      case "field_declaration":
      case "constant_declaration": {
        const type = node.childForFieldName("type");
        const typeReferences: JavaTypeRef[] = [];
        if (type) this.collectTypeNames(type, "property", typeReferences, typeParameters, scope);
        for (const declarator of node.namedChildren.filter((child) => child.type === "variable_declarator")) {
          const nameNode = declarator.childForFieldName("name")!;
          owner.members.push({ name: nameNode.text, kind: "field", ...position(nameNode), documentation: javadocOf(node), typeReferences, published });
          if (published) owner.parts.push({ name: nameNode.text, ...shapeOfType(type, this.namesIn(typeParameters, scope), declarator.childForFieldName("dimensions")), ...paragraph(javadocOf(node)?.summary), symbol: { name: nameNode.text, line: position(nameNode).line } });
          const value = declarator.childForFieldName("value");
          if (value) this.visitExpressions(value, scope, typeParameters);
        }
        return;
      }
      default:
        this.visitExpressions(node, scope, typeParameters);
    }
  }

  private readParameterAsField(parameter: SyntaxNode, typeParameters: string[], scope: string[]): DeclaredMember | undefined {
    const nameNode = parameter.childForFieldName("name");
    const type     = parameter.childForFieldName("type");
    if (!nameNode) return undefined;
    const typeReferences: JavaTypeRef[] = [];
    if (type) this.collectTypeNames(type, "property", typeReferences, typeParameters, scope);
    return { name: nameNode.text, kind: "field", ...position(nameNode), typeReferences, published: true };
  }

  /** Reads the names in a type for a part, whose uses the declaration's own reading has recorded already. */
  private namesIn(typeParameters: string[], scope: string[]): NamesInType {
    return (type) => {
      const uses = this.facts.typeUses.length;
      const names: JavaTypeRef[] = [];
      this.collectTypeNames(type, "property", names, typeParameters, scope);
      this.facts.typeUses.length = uses;
      return names;
    };
  }

  private typeParameterNames(node: SyntaxNode): string[] {
    return (node.childForFieldName("type_parameters")?.namedChildren ?? [])
      .map((parameter) => parameter.namedChildren.find((child) => child.type === "type_identifier" || child.type === "identifier")?.text ?? "")
      .filter(Boolean);
  }

  /** Records the type names a type expression mentions as references, and as uses. Qualified names store only their simple name plus the written chain for binding. */
  private collectTypeNames(node: SyntaxNode, role: TypeReference["role"], into: JavaTypeRef[], typeParameters: string[], scope: string[], parameterName?: string): void {
    const visit = (current: SyntaxNode, currentRole: TypeReference["role"]): void => {
      switch (current.type) {
        case "type_identifier":
        case "scoped_type_identifier": {
          const chain = nameChain(current);
          if (!chain) return;
          this.useType(chain, scope, typeParameters);
          const name = chain[chain.length - 1];
          if (javaSyntax.isFrameworkType(name) || (chain.length === 1 && typeParameters.includes(name))) return;
          const written = chain.join(".");
          if (!into.some((reference) => (reference.chain?.join(".") ?? reference.name) === written && reference.role === currentRole && reference.parameterName === parameterName)) {
            into.push({
              name,
              role: currentRole,
              ...(parameterName ? { parameterName } : {}),
              ...(chain.length > 1 ? { chain } : {})
            });
          }
          if (current.type === "scoped_type_identifier") {
            for (const child of current.namedChildren) {
              if (child.type === "type_arguments") visit(child, "type-argument");
            }
          }
          return;
        }
        case "type_arguments":
          for (const child of current.namedChildren) visit(child, "type-argument");
          return;
        case "generic_type": {
          const [head, ...rest] = current.namedChildren;
          if (head) visit(head, currentRole);
          for (const child of rest) visit(child, "type-argument");
          return;
        }
        default:
          for (const child of current.namedChildren) visit(child, currentRole);
      }
    };
    visit(node, role);
  }

  private visitAnnotations(node: SyntaxNode, scope: string[]): void {
    const modifiers = node.namedChildren.find((child) => child.type === "modifiers");
    for (const annotation of modifiers?.namedChildren ?? []) {
      if (!annotation.type.endsWith("annotation")) continue;
      const chain = nameChain(annotation.childForFieldName("name"));
      if (chain) this.useType(chain, scope, []);
      const argumentList = annotation.childForFieldName("arguments");
      if (argumentList) this.visitExpressions(argumentList, scope, []);
    }
  }

  /** Every type name written in a subtree, as a use. */
  private visitTypes(node: SyntaxNode, scope: string[], typeParameters: string[]): void {
    if (node.type === "type_identifier" || node.type === "scoped_type_identifier") {
      const chain = nameChain(node);
      if (chain) this.useType(chain, scope, typeParameters);
      if (node.type === "scoped_type_identifier") {
        for (const child of node.namedChildren) {
          if (child.type === "type_arguments") this.visitTypes(child, scope, typeParameters);
        }
      }
      return;
    }
    for (const child of node.namedChildren) this.visitTypes(child, scope, typeParameters);
  }

  /** Statements and expressions: type names in declarations, casts and `new`, plus the qualifier of a static call or field. */
  private visitExpressions(node: SyntaxNode, scope: string[], typeParameters: string[] = []): void {
    switch (node.type) {
      case "type_identifier":
      case "scoped_type_identifier":
        this.visitTypes(node, scope, typeParameters);
        return;
      case "method_invocation":
      case "field_access":
      case "method_reference": {
        const object = node.type === "method_reference" ? node.namedChildren[0] : node.childForFieldName("object");
        const chain  = nameChain(object ?? null);
        if (chain && object && object.type !== "type_identifier" && object.type !== "scoped_type_identifier") this.facts.typeUses.push({ chain, enclosing: scope });
        for (const child of node.namedChildren) {
          if (object && child.id === object.id && chain) continue;
          this.visitExpressions(child, scope, typeParameters);
        }
        return;
      }
      case "marker_annotation":
      case "annotation": {
        const chain = nameChain(node.childForFieldName("name"));
        if (chain) this.useType(chain, scope, typeParameters);
        const argumentList = node.childForFieldName("arguments");
        if (argumentList) this.visitExpressions(argumentList, scope, typeParameters);
        return;
      }
      case "local_variable_declaration":
      case "class_declaration":
      case "interface_declaration":
      case "enum_declaration":
      case "record_declaration":
        break;
      default:
        break;
    }
    if (node.type in TYPE_DECLARATIONS) {
      // A local or anonymous type declared inside a method body: its uses count, its symbols do not.
      for (const child of node.namedChildren) this.visitExpressions(child, scope, typeParameters);
      return;
    }
    for (const child of node.namedChildren) this.visitExpressions(child, scope, typeParameters);
  }

  private useType(chain: string[], scope: string[], typeParameters: string[]): void {
    if (chain.length === 1 && (javaSyntax.isFrameworkType(chain[0]) || typeParameters.includes(chain[0]))) return;
    this.facts.typeUses.push({ chain, enclosing: scope });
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

async function fileFacts(absolutePath: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<FileFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) return cached;
  const extract = async (): Promise<FileFacts> => {
    const content = await readSourceText(absolutePath, fileIndex);
    return readTree("java", content, (root) => ({ ...new FileExtractor().extract(root), unreadLines: unreadLines(root) }));
  };
  const facts = fileIndex?.extractionCache
    ? await fileIndex.extractionCache.getOrExtract(normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)), absolutePath, "java", extract)
    : await extract();
  factsCache.set(absolutePath, facts);
  return facts;
}

// ---------------------------------------------------------------------------
// The workspace's types, by qualified name and by package
// ---------------------------------------------------------------------------

interface TypeRecord {
  file: string;
  type: DeclaredType;
}

interface TypeTable {
  byQualifiedName: Map<string, TypeRecord[]>;
  byPackage:       Map<string, Map<string, TypeRecord[]>>;
}

const tableCache = new WeakMap<WorkspaceFileIndex, Promise<TypeTable>>();

const STANDALONE_IGNORED_FOLDERS: ReadonlySet<string> = new Set(["node_modules", "target", "build", "out"]);

async function listJavaFiles(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<string[]> {
  if (fileIndex) {
    return Array.from(fileIndex).filter((file) => file.endsWith(".java")).sort();
  }
  return requireDiskFallback("javaAdapter").listFilesOnDisk(workspaceRoot, ".java", STANDALONE_IGNORED_FOLDERS);
}

function tableType(table: TypeTable, packageName: string, file: string, type: DeclaredType): void {
  const records = table.byQualifiedName.get(type.qualifiedName) ?? [];
  records.push({ file, type });
  table.byQualifiedName.set(type.qualifiedName, records);
  if (!type.qualifiedName.includes(".") || type.qualifiedName === `${packageName}.${type.name}`) {
    const inPackage = table.byPackage.get(packageName) ?? new Map<string, TypeRecord[]>();
    inPackage.set(type.name, records);
    table.byPackage.set(packageName, inPackage);
  }
  for (const nested of type.nested) tableType(table, packageName, file, nested);
}

async function buildTypeTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<TypeTable> {
  const table: TypeTable = { byQualifiedName: new Map(), byPackage: new Map() };
  for (const file of await listJavaFiles(workspaceRoot, fileIndex)) {
    let facts: FileFacts;
    try {
      facts = await fileFacts(path.join(workspaceRoot, file), workspaceRoot, fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    for (const type of facts.types) tableType(table, facts.package, file, type);
  }
  return table;
}

function typeTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<TypeTable> {
  if (!fileIndex) return buildTypeTable(workspaceRoot, undefined);
  let pending = tableCache.get(fileIndex);
  if (!pending) {
    pending = buildTypeTable(workspaceRoot, fileIndex);
    tableCache.set(fileIndex, pending);
  }
  return pending;
}

/** A simple type name, resolved as javac resolves it from inside `enclosing`. */
function resolveSimple(name: string, enclosing: string[], facts: FileFacts, table: TypeTable): TypeRecord[] {
  for (const outer of enclosing) {
    const nested = table.byQualifiedName.get(`${outer}.${name}`);
    if (nested) return nested;
  }
  const own = facts.types.find((type) => type.name === name);
  if (own) return table.byQualifiedName.get(own.qualifiedName) ?? [];
  for (const entry of facts.imports) {
    if (entry.wildcard || entry.isStatic || entry.parts[entry.parts.length - 1] !== name) continue;
    const records = table.byQualifiedName.get(entry.parts.join("."));
    if (records) return records;
  }
  const samePackage = table.byPackage.get(facts.package)?.get(name);
  if (samePackage) return samePackage;
  for (const entry of facts.imports) {
    if (!entry.wildcard || entry.isStatic) continue;
    const container = entry.parts.join(".");
    const records   = table.byPackage.get(container)?.get(name) ?? table.byQualifiedName.get(`${container}.${name}`);
    if (records) return records;
  }
  return [];
}

/** A name chain, resolved to the innermost type it names: as a qualified name first, then a simple name and its nested types. */
function resolveChain(chain: string[], enclosing: string[], facts: FileFacts, table: TypeTable): TypeRecord[] {
  for (let length = chain.length; length >= 2; length -= 1) {
    const records = table.byQualifiedName.get(chain.slice(0, length).join("."));
    if (records) return records;
  }
  let records = resolveSimple(chain[0], enclosing, facts, table);
  for (const part of chain.slice(1)) {
    const inner = records.flatMap((record) => table.byQualifiedName.get(`${record.type.qualifiedName}.${part}`) ?? []);
    if (inner.length === 0) break;
    records = inner;
  }
  return records;
}

// ---------------------------------------------------------------------------
// Adapter output
// ---------------------------------------------------------------------------

/** Resolves a qualified type name strictly to the type named by its full chain (never truncating to an enclosing type when a nested member is missing). */
function resolveTypeChain(chain: string[], enclosing: string[], facts: FileFacts, table: TypeTable): TypeRecord[] {
  const exact = table.byQualifiedName.get(chain.join("."));
  if (exact) return exact;
  let records = resolveSimple(chain[0], enclosing, facts, table);
  for (const part of chain.slice(1)) {
    records = records.flatMap((record) => table.byQualifiedName.get(`${record.type.qualifiedName}.${part}`) ?? []);
    if (records.length === 0) break;
  }
  return records;
}

/** Binds qualified Java type references using their full written chain before dropping the chain so emitted rows carry only the simple type name without false-linking namesakes. */
function bindTypeReferences(references: readonly JavaTypeRef[], scope: string[], facts: FileFacts, thisFile: string, table: TypeTable): TypeReference[] | undefined {
  if (references.length === 0) return undefined;
  return references.map((reference) => {
    if (!reference.chain) return reference;
    const { chain, ...rest } = reference;
    const records = resolveTypeChain(chain, scope, facts, table);
    const types = new Set(records.map((record) => record.type.qualifiedName));
    if (records.length === 0 || types.size !== 1) return { ...rest, binding: { kind: "bound" as const } };
    if (records.some((record) => record.file === thisFile)) return rest;
    const file = records.map((record) => record.file).sort(compareText)[0];
    return { ...rest, binding: { kind: "import" as const, specifier: file, exportedName: records[0].type.name } };
  });
}

function toSymbols(facts: FileFacts, thisFile: string, table: TypeTable): PublicSymbolEntry[] {
  const entries: PublicSymbolEntry[] = [];
  const add = (type: DeclaredType, enclosing: string[]): void => {
    const scope = [type.qualifiedName, ...enclosing];
    const madeOf = (parts: SymbolPart[] | undefined): Pick<PublicSymbolEntry, "parts"> =>
      parts?.length ? { parts: withReferences(parts, (references) => bindTypeReferences(references, scope, facts, thisFile, table)) } : {};
    // What holds a row is types only: the type with the types it is nested in, its package left off.
    const chain = facts.package && type.qualifiedName.startsWith(`${facts.package}.`) ? type.qualifiedName.slice(facts.package.length + 1) : type.qualifiedName;
    entries.push({
      name:           type.name,
      kind:           type.kind,
      qualifiedName:  type.qualifiedName !== type.name ? type.qualifiedName : undefined,
      location:       { line: type.line, character: type.character },
      documentation:  type.documentation,
      typeReferences: bindTypeReferences(type.typeReferences, scope, facts, thisFile, table),
      owner:          chain.includes(".") ? chain.slice(0, chain.lastIndexOf(".")) : "",
      reducedParameters: reducedParameterList(undefined, type.typeParameters),
      ...madeOf(type.parts)
    });
    for (const member of type.members) {
      if (!member.published) continue;
      entries.push({
        name:           member.name,
        kind:           member.kind,
        location:       { line: member.line, character: member.character },
        documentation:  member.documentation,
        typeReferences: bindTypeReferences(member.typeReferences, scope, facts, thisFile, table),
        owner:          chain,
        reducedParameters: member.reducedParameters,
        ...madeOf(member.parts)
      });
    }
    for (const nested of type.nested) add(nested, scope);
  };
  for (const type of facts.types) add(type, []);
  return entries.sort((left, right) =>
    (left.location!.line - right.location!.line) ||
    (left.location!.character - right.location!.character) ||
    compareText(left.name, right.name)
  );
}

function isJdk(parts: string[]): boolean {
  const name = parts.join(".");
  return JDK_PACKAGES.some((prefix) => name.startsWith(prefix));
}

function toDependencies(facts: FileFacts, thisFile: string, table: TypeTable): DependencyEntry[] {
  const byTarget = new Map<string, Set<string>>();
  const link = (record: TypeRecord): void => {
    if (record.file === thisFile) return;
    const symbols = byTarget.get(record.file) ?? new Set<string>();
    symbols.add(record.type.name);
    byTarget.set(record.file, symbols);
  };

  for (const use of facts.typeUses) {
    for (const record of resolveChain(use.chain, use.enclosing, facts, table)) link(record);
  }

  const external: DependencyEntry[] = [];
  for (const entry of facts.imports) {
    if (isJdk(entry.parts)) continue;
    const typeParts = entry.isStatic && !entry.wildcard ? entry.parts.slice(0, -1) : entry.parts;
    const records   = entry.wildcard && !entry.isStatic
      ? (table.byPackage.has(typeParts.join(".")) ? [] : table.byQualifiedName.get(typeParts.join(".")) ?? [])
      : table.byQualifiedName.get(typeParts.join(".")) ?? [];
    if (records.length > 0) {
      for (const record of records) link(record);
      continue;
    }
    if (entry.wildcard && !entry.isStatic && table.byPackage.has(typeParts.join("."))) continue;
    const specifier = `${entry.parts.join(".")}${entry.wildcard ? ".*" : ""}`;
    external.push({ specifier, symbols: entry.wildcard ? [] : [entry.parts[entry.parts.length - 1]], kind: "import" });
  }

  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const }));
  return [...dependencies, ...external.sort((left, right) => compareText(left.specifier, right.specifier))];
}

/** Language adapter for Java (`.java`): tree-sitter symbols and javac-style name resolution across the workspace. */
export const javaAdapter: LanguageAdapter = {
  id:         "java",
  extensions: [".java"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    const facts    = await fileFacts(absolutePath, workspaceRoot, fileIndex);
    const table    = await typeTable(workspaceRoot, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const result: SourceAnalysisResult = {
      symbols:      toSymbols(facts, thisFile, table),
      dependencies: toDependencies(facts, thisFile, table)
    };
    if (facts.program) result.program = facts.program;
    if (facts.unreadLines.length > 0) result.unreadLines = facts.unreadLines;
    return result;
  }
};
