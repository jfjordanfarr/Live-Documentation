/**
 * C# adapter, built on tree-sitter.
 *
 * Symbols are every type declaration and every member that is public, protected
 * or internal (or any member of an interface), with their XML documentation and
 * the type references in their signatures.
 *
 * Dependencies are the workspace files that declare the types this file names.
 * A type the file uses without naming it, inferred through `var`, a lambda's
 * parameter or a method's or property's return, is not a dependency: of 40
 * links the compiler binds and this reader lacks, drawn on DNN Platform in
 * November 2026, 31 were of that kind, and they are a choice, not a fault.
 * A name is searched for in the compiler's order: the enclosing types from the
 * innermost out, each followed by the types it inherits members from (a
 * class's base classes up the chain, an interface's base interfaces); then
 * each namespace declaration from the innermost out, its members and then the
 * `using` directives written inside it; last the global namespace with the
 * compilation unit's `using` directives and the project's `global using`
 * directives; and among the declarations of a name, the one with as many type
 * parameters as the use writes type arguments. Only what the file's project
 * can see is linked (`dotnetProjects`). Members of a
 * partial class that live in a peer file count as well. Configuration keys,
 * reflection targets and Hangfire jobs are handled by `csharp.dependencies`.
 *
 * Openings are the file's business too. A controller's route attributes become
 * route symbols. An HTTP client call, a stored procedure or table named in a
 * SQL string or a `Table` attribute, a stored procedure named by a bare name
 * where the syntax makes it one, and a data context's connection name are
 * matched, through the workspace symbol index, to the file that serves them;
 * those edges are observed from a contract, and the ones nothing serves stay
 * as the opening's name. String expressions are folded through the `const`
 * members the compiler would fold them through. A bare name is never read by
 * its value alone, only where the syntax makes it a stored procedure's and
 * every name it leans on can be nothing else: the text of a command of a type
 * the workspace does not declare (`SqlCommand`, `IDbCommand` and their kin),
 * which the same member sets to `CommandType.StoredProcedure`, `CommandType`
 * being a type the workspace does not declare either (`procedureCommands`);
 * the `commandText` beside that type given to a type named `SqlHelper` the
 * workspace does not declare; the same pair given to a workspace method whose
 * own body sets one command's type and text from them, unchanged and under no
 * condition (`procedureCallNames`). A name the member declares for itself is
 * never folded, a call to one is not followed, and no wrapper is followed.
 * It binds to a procedure and never to a table or view of that name. Measured
 * on 2026-12-03 against an oracle of 192 places read by hand, narrowed the
 * same day after a review (AI-Agent-Workspace/AgentSessionHistory/2026/12/
 * 2026-12-03/Probes/csharp-to-procedures/README.md and
 * csharp-to-procedures-review/README.md). A signature's type links only to
 * the one type its name finds from where it is written, else stays text.
 *
 * The program's entry point is reported too: a static `Main`, or the file's
 * top-level statements.
 *
 * Nothing here grades itself: `npm run oracle:compare` measures this adapter
 * against scip-dotnet on the C# fixtures, and `npm run oracle:csharp` against
 * the C# compiler's own binding on any folder.
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../../tooling/sourceText";
import { requireDiskFallback } from "../../tooling/workspaceFiles";
import type {
  DependencyEntry,
  PublicSymbolEntry,
  SourceAnalysisResult,
  SymbolDocumentation,
  SymbolDocumentationTarget,
  TypeReference
} from "../core";
import type { ProgramEntry, SourceNotice, WorkspaceSymbolIndex } from "../coreTypes";
import {
  ROUTE_KIND,
  bindSqlName,
  chooseServers,
  matchRoute,
  matchSqlObject,
  routeSegments,
  routeSymbolName,
  sqlObjectName,
  sqlReferences,
  type SqlObjectName
} from "../openings";
import { extractDynamicDependencies, type ConfigReference, type ResolvedTypeTarget } from "./csharp.dependencies";
import { buildDocumentationFromLines, crefName } from "./csharp.xmldoc";
import { projectReach, type ProjectReach } from "./dotnetProjects";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { inSpaces } from "./spaces";
import { rangesOf, readTree, writtenOver, type SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// What one file declares and names
// ---------------------------------------------------------------------------

interface Scope {
  namespace:      string;
  /** Qualified names of the enclosing types, innermost first. */
  enclosingTypes: string[];
  /** Whether the innermost enclosing type is partial. */
  partial:        boolean;
}

interface DeclaredMember {
  name:            string;
  kind:            string;
  line:            number;
  character:       number;
  documentation?:  SymbolDocumentation;
  typeReferences?: TypeReference[];
  /** Shown among the file's symbols: a public, protected or internal member, or any of an interface. An enum's members are held, for a documentation reference to find, and not shown. */
  published:       boolean;
  /** A method's or constructor's parameter types as written, which tell one overload a documentation reference names from another. */
  parameterTypes?: string[];
  /** For a method or constructor, which of its parameters its own body uses as a command's text (`procedureParameters`). */
  procedures?:     ProcedureParameters;
  /** A generic method's type parameters' names, in order. */
  typeParameters?: string[];
  /** The scope its documentation's references are resolved from: the type that declares it. */
  docScope:        Scope;
}

/** A route an action serves, as a symbol name, at the line of the attribute that declares it. */
interface DeclaredRoute {
  name:      string;
  line:      number;
  character: number;
}

interface DeclaredType {
  name:            string;
  qualifiedName:   string;
  kind:            string;
  partial:         boolean;
  /** The number of type parameters: `Helper` and `Helper<T>` are two types of one name. */
  arity:           number;
  /** Its type parameters' names, in order: what a documentation reference names by position, whatever it calls them. */
  typeParameters:  string[];
  line:            number;
  character:       number;
  documentation?:  SymbolDocumentation;
  typeReferences:  TypeReference[];
  members:         DeclaredMember[];
  /** The type names of its base list, each with the scope the declaration stands in, which is where C# resolves them. */
  bases:           NameUse[];
  /** `const string` members, by name, for configuration keys held in constants. */
  constants:       Map<string, string>;
  /** `const string` members made of literals and other constants, folded when they are read. */
  constantParts:   Map<string, StringPart[]>;
  /** True for a controller: named so, or derived from one, or given a route prefix. */
  isController:    boolean;
  /** The template a `RoutePrefix` or class-level `Route` attribute puts before every action's route. */
  routePrefix?:    string;
  routes:          DeclaredRoute[];
  /** The scope its documentation's references are resolved from: inside the type, where its own members are in scope. */
  docScope:        Scope;
}

/** A dotted name used somewhere in the file, with the scope it was used from. */
interface NameUse {
  chain: string[];
  scope: Scope;
  /** The number of type arguments each segment writes (`X` 0, `X<T>` 1, `X<,>` 2), where the syntax tells it. */
  arities?: number[];
}

/** A piece of a string expression: text as written, or a name that may fold to a constant. An empty chain is a part nothing can fold. */
type StringPart = { literal: string } | { chain: string[] };

/** A string expression, with the scope it was written in. */
interface StringUse {
  parts: StringPart[];
  scope: Scope;
}

interface ConfigUse extends StringUse {
  kind: ConfigReference["kind"];
}

/** An HTTP call: the method, when the call names one, and the URL as a string expression. */
interface RouteUse extends StringUse {
  method?: string;
}

interface FileFacts {
  usings:         string[];
  /** The namespaces this file's `global using` directives open to every file of its project. */
  globalUsings:   string[];
  /** The `using` directives by the namespace declaration they are written in, `""` for the compilation unit. */
  usingsIn:       Map<string, string[]>;
  /** The `global using` directives of the other files of this file's project, set for resolution only. */
  projectUsings?: string[];
  /** Each `using` alias's target: its identifiers and the type arguments each writes (`Lib.Helper` 0 and 0, `Lib.Helper<int>` 0 and 1). */
  aliases:        Map<string, { chain: string[]; arities?: number[] }>;
  namespaces:     Set<string>;
  types:          DeclaredType[];
  nameUses:       NameUse[];
  /** Identifiers used inside partial types; a peer file may declare them. */
  peerMemberUses: NameUse[];
  configUses:     ConfigUse[];
  routeUses:      RouteUse[];
  /** String expressions that read like SQL: they may name procedures and tables. */
  sqlUses:        StringUse[];
  /** Names the syntax makes a stored procedure's: a command's own text on a command set to one (`procedureCommands`). */
  procedureUses:  ProcedureUse[];
  /** Calls with no receiver but `this` or `base`, which may hand a procedure's name to a method of the workspace. */
  procedureCalls: ProcedureCall[];
  /** Tables named by `Table` attributes, schema first when given. */
  tableUses:      StringUse[];
  /** The program's entry point: top-level statements, or a static `Main`. Top-level statements are the entry even beside a `Main`, as they are to the compiler. */
  program?:       ProgramEntry;
  /** Where the file's comments lie (`rangesOf`), so that the patterns of `csharp.dependencies` read the text with them written over. */
  comments:       number[];
}

const HTTP_VERB_ATTRIBUTES: Record<string, string> = {
  HttpGet: "GET", HttpPost: "POST", HttpPut: "PUT", HttpDelete: "DELETE", HttpPatch: "PATCH", HttpHead: "HEAD", HttpOptions: "OPTIONS"
};

const HTTP_CLIENT_METHODS: Record<string, string | undefined> = {
  GetAsync: "GET", GetStringAsync: "GET", GetStreamAsync: "GET", GetByteArrayAsync: "GET", GetFromJsonAsync: "GET",
  PostAsync: "POST", PostAsJsonAsync: "POST", PostAsXmlAsync: "POST",
  PutAsync: "PUT", PutAsJsonAsync: "PUT", PutAsXmlAsync: "PUT",
  PatchAsync: "PATCH", PatchAsJsonAsync: "PATCH",
  DeleteAsync: "DELETE", DeleteFromJsonAsync: "DELETE"
};

const CONTROLLER_BASES = new Set(["ApiController", "Controller", "ControllerBase"]);

const SQL_VERB = /\b(?:EXEC(?:UTE)?|INSERT\s+INTO|DELETE\s+FROM|UPDATE|FROM|JOIN|MERGE\s+INTO|TRUNCATE\s+TABLE)\s/iu;

const TYPE_KINDS: Record<string, string> = {
  class_declaration:     "class",
  struct_declaration:    "struct",
  interface_declaration: "interface",
  enum_declaration:      "enum",
  record_declaration:    "record",
  delegate_declaration:  "delegate"
};

const MEMBER_KINDS: Record<string, string> = {
  method_declaration:      "method",
  constructor_declaration: "constructor",
  property_declaration:    "property",
  field_declaration:       "field",
  event_field_declaration: "event",
  event_declaration:       "event"
};

const PUBLISHING_MODIFIERS = new Set(["public", "protected", "internal"]);

const LITERAL_NODES = new Set([
  "comment",
  "string_literal",
  "verbatim_string_literal",
  "raw_string_literal",
  "character_literal",
  "integer_literal",
  "real_literal",
  "interpolated_string_text",
  "preprocessor_call"
]);

/** Names that appear in nearly every file and would only clutter the Parameters and Returns lines. */
const FRAMEWORK_TYPES = new Set([
  "object", "Object", "string", "String", "int", "Int32", "Int64", "long", "short", "Int16", "uint", "ulong", "ushort",
  "float", "Single", "double", "Double", "decimal", "Decimal", "bool", "Boolean", "byte", "Byte", "sbyte", "SByte",
  "char", "Char", "void", "Void", "dynamic", "var",
  "ValueType", "Enum", "Array", "Delegate", "MulticastDelegate", "Type", "Exception",
  "IDisposable", "IAsyncDisposable", "IEnumerable", "IEnumerator", "IComparable", "IEquatable", "ICloneable", "IFormattable", "IConvertible",
  "Task", "ValueTask", "Nullable", "List", "IList", "ICollection", "IReadOnlyList", "IReadOnlyCollection",
  "Dictionary", "IDictionary", "IReadOnlyDictionary", "HashSet", "ISet", "Func", "Action", "EventHandler", "EventArgs",
  "DateTime", "DateTimeOffset", "TimeSpan", "Guid", "Uri", "CancellationToken", "Stream"
]);

function joinNames(container: string, name: string): string {
  return container ? `${container}.${name}` : name;
}

function modifiersOf(node: SyntaxNode): Set<string> {
  return new Set(node.children.filter((child) => child.type === "modifier").map((child) => child.text));
}

function fieldText(node: SyntaxNode, field: string): string {
  return node.childForFieldName(field)?.text.replace(/\s+/g, "") ?? "";
}

/** Directives that hold no code, which may stand between a documentation comment and its declaration. */
const LINE_DIRECTIVES = new Set(["preproc_pragma", "preproc_region", "preproc_endregion", "preproc_nullable", "preproc_line", "preproc_warning", "preproc_error"]);

/**
 * The `///` lines that sit directly above a declaration, with nothing but attributes, other comments and directives
 * that hold no code between: the compiler takes a documentation comment across them (`/*[Obsolete]*\/` between
 * log4net's `MDC` and its documentation, a `#pragma warning disable` before many of DNN Platform's classes, measured
 * against the compiler on 2026-11-22), so the reader does too.
 */
function leadingDocumentation(node: SyntaxNode): SymbolDocumentation | undefined {
  const lines: string[] = [];
  let expectedRow = node.startPosition.row;
  let sibling     = node.previousNamedSibling;
  // A directive's node takes its line break, so it ends at the start of the next line.
  const lastRow = (candidate: SyntaxNode): number => (candidate.endPosition.column === 0 && candidate.endPosition.row > candidate.startPosition.row ? candidate.endPosition.row - 1 : candidate.endPosition.row);
  while (sibling && (sibling.type === "comment" || LINE_DIRECTIVES.has(sibling.type)) && lastRow(sibling) === expectedRow - 1) {
    if (sibling.type === "comment" && sibling.text.startsWith("///")) lines.unshift(sibling.text);
    expectedRow = sibling.startPosition.row;
    sibling     = sibling.previousNamedSibling;
  }
  return lines.length > 0 ? buildDocumentationFromLines(lines) : undefined;
}

/** The number of type arguments a generic name writes: `X<T>` 1, `X<,>` and `X<A, B>` 2; 0 for a plain name. */
function typeArgumentCount(node: SyntaxNode): number {
  const list = node.namedChildren.find((child) => child.type === "type_argument_list");
  return list ? list.children.filter((child) => child.type === ",").length + 1 : 0;
}

/** The type-argument count of each segment of a dotted name, parallel to {@link identifierChain}. */
function arityChain(node: SyntaxNode | null): number[] | null {
  if (!node) return null;
  switch (node.type) {
    case "identifier":
      return [0];
    case "generic_name":
      return [typeArgumentCount(node)];
    case "qualified_name": {
      const qualifier = arityChain(node.childForFieldName("qualifier"));
      const name      = arityChain(node.childForFieldName("name"));
      return qualifier && name ? [...qualifier, ...name] : null;
    }
    case "member_access_expression": {
      const expression = arityChain(node.childForFieldName("expression"));
      const name       = arityChain(node.childForFieldName("name"));
      return expression && name ? [...expression, ...name] : null;
    }
    case "alias_qualified_name":
      return arityChain(node.childForFieldName("name"));
    default:
      return null;
  }
}

/** The identifiers of a dotted name, or null when the expression is not a plain name chain. */
function identifierChain(node: SyntaxNode | null): string[] | null {
  if (!node) return null;
  switch (node.type) {
    case "identifier":
      return [node.text];
    case "generic_name": {
      const identifier = node.namedChildren.find((child) => child.type === "identifier");
      return identifier ? [identifier.text] : null;
    }
    case "qualified_name": {
      const qualifier = identifierChain(node.childForFieldName("qualifier"));
      const name      = identifierChain(node.childForFieldName("name"));
      return qualifier && name ? [...qualifier, ...name] : null;
    }
    case "member_access_expression": {
      const expression = identifierChain(node.childForFieldName("expression"));
      const name       = identifierChain(node.childForFieldName("name"));
      return expression && name ? [...expression, ...name] : null;
    }
    case "alias_qualified_name":
      return identifierChain(node.childForFieldName("name"));
    default:
      return null;
  }
}

/**
 * True for `this`, parenthesised or not. A cast of `this` is not: `((Base)this).member` names a member of the type
 * cast to, which the cast's type name already links; and `base.member` names a member the base type declares, which
 * the base list already links.
 */
function isThis(node: SyntaxNode | null | undefined): boolean {
  if (!node) return false;
  if (node.type === "parenthesized_expression") {
    // The grammar's `this` is an anonymous keyword node, so it is not among the named children.
    const inner = node.children.filter((child) => child.type !== "(" && child.type !== ")");
    return inner.length === 1 && isThis(inner[0]);
  }
  return node.type === "this";
}

function stringLiteralValue(node: SyntaxNode | null | undefined): string | undefined {
  if (!node) return undefined;
  if (node.type === "equals_value_clause") {
    return stringLiteralValue(node.namedChildren[0]);
  }
  if (node.type === "string_literal" || node.type === "verbatim_string_literal") {
    const match = /^(@?)"([\s\S]*)"$/u.exec(node.text);
    return match ? stringValue(match[2], match[1] === "@") : undefined;
  }
  return undefined;
}

const SIMPLE_ESCAPES: Readonly<Record<string, string>> = { "'": "'", "\"": "\"", "\\": "\\", "0": "\0", a: "\x07", b: "\b", e: "\x1b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" };

/**
 * A string's text as the program holds it, from what the source writes between its quotes (C#'s "String literals"):
 * in a regular string each escape sequence is the character it stands for, so that `"-- note\nSELECT …"` holds a line
 * break, which ends SQL's line comment; in a verbatim string (`@"…"`) only a doubled quote stands for one.
 */
function stringValue(written: string, verbatim: boolean): string {
  if (verbatim) return written.replace(/""/gu, "\"");
  return written.replace(/\\(?:u([0-9A-Fa-f]{4})|U([0-9A-Fa-f]{8})|x([0-9A-Fa-f]{1,4})|([\s\S]))/gu, (whole: string, four?: string, eight?: string, hex?: string, simple?: string) => {
    const code = four ?? eight ?? hex;
    if (code !== undefined) {
      const point = Number.parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    }
    return simple !== undefined && simple in SIMPLE_ESCAPES ? SIMPLE_ESCAPES[simple] : whole;
  });
}

/** One attribute on a declaration: its name without the `Attribute` suffix, its positional arguments and its named ones. */
interface DeclaredAttribute {
  name:       string;
  node:       SyntaxNode;
  positional: SyntaxNode[];
  named:      Map<string, SyntaxNode>;
}

function attributesOf(node: SyntaxNode): DeclaredAttribute[] {
  const attributes: DeclaredAttribute[] = [];
  for (const list of node.namedChildren.filter((child) => child.type === "attribute_list")) {
    for (const attribute of list.namedChildren.filter((child) => child.type === "attribute")) {
      const chain = identifierChain(attribute.childForFieldName("name"));
      if (!chain) continue;
      const declared: DeclaredAttribute = { name: chain[chain.length - 1].replace(/Attribute$/u, ""), node: attribute, positional: [], named: new Map() };
      const argumentList = attribute.namedChildren.find((child) => child.type === "attribute_argument_list");
      for (const argument of argumentList?.namedChildren ?? []) {
        if (argument.type !== "attribute_argument") continue;
        const expression = argument.namedChildren[argument.namedChildren.length - 1];
        if (!expression) continue;
        if (expression.type === "assignment_expression") {
          const left  = expression.childForFieldName("left") ?? expression.namedChildren[0];
          const right = expression.childForFieldName("right") ?? expression.namedChildren[1];
          if (left && right) declared.named.set(left.text, right);
        } else if (argument.namedChildren.length > 1 && argument.namedChildren[0].type === "name_equals") {
          declared.named.set(argument.namedChildren[0].text.replace(/\s*=\s*$/u, ""), expression);
        } else {
          declared.positional.push(expression);
        }
      }
      attributes.push(declared);
    }
  }
  return attributes;
}

/** The parts of a string expression: literals, interpolations and concatenations. Null when the expression is not one. */
function stringParts(node: SyntaxNode | null | undefined): StringPart[] | null {
  if (!node) return null;
  switch (node.type) {
    case "string_literal":
    case "verbatim_string_literal": {
      const value = stringLiteralValue(node);
      return value === undefined ? null : [{ literal: value }];
    }
    case "interpolated_string_expression": {
      // The grammar gives a regular string's escapes nodes of their own and leaves a verbatim one's `""` in its text.
      const parts: StringPart[] = [];
      const verbatim = /^(?:\$@|@\$)/u.test(node.text);
      for (const child of node.namedChildren) {
        if (child.type === "string_content" || child.type === "interpolated_string_text") {
          parts.push({ literal: stringValue(child.text, verbatim) });
        } else if (child.type === "escape_sequence") {
          parts.push({ literal: stringValue(child.text, false) });
        } else if (child.type === "interpolation") {
          const inner = child.namedChildren.find((candidate) => candidate.type !== "interpolation_brace");
          parts.push({ chain: identifierChain(inner ?? null) ?? [] });
        }
      }
      return parts;
    }
    case "parenthesized_expression":
      return stringParts(node.namedChildren[0]);
    case "binary_expression": {
      if (!node.children.some((child) => child.type === "+")) return null;
      const leftNode  = node.childForFieldName("left")  ?? node.namedChildren[0];
      const rightNode = node.childForFieldName("right") ?? node.namedChildren[1];
      const left  = stringParts(leftNode)  ?? [{ chain: identifierChain(leftNode  ?? null) ?? [] }];
      const right = stringParts(rightNode) ?? [{ chain: identifierChain(rightNode ?? null) ?? [] }];
      const parts = [...left, ...right];
      return parts.some((part) => "literal" in part) ? parts : null;
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// A stored procedure named by a bare name, where nothing it leans on could be something else
// ---------------------------------------------------------------------------

/** The commands of the .NET Framework's data providers, whose `CommandText` is a stored procedure's name when their `CommandType` says so. */
const COMMAND_TYPES: ReadonlySet<string> = new Set(["SqlCommand", "OleDbCommand", "OdbcCommand", "OracleCommand", "SqlCeCommand", "DbCommand", "IDbCommand"]);
/** The data adapters, whose constructor's text is their `SelectCommand`'s. */
const ADAPTER_TYPES: ReadonlySet<string> = new Set(["SqlDataAdapter", "OleDbDataAdapter", "OdbcDataAdapter", "OracleDataAdapter", "SqlCeDataAdapter", "DbDataAdapter", "IDbDataAdapter"]);
/** The types that may be made with `new`: the interfaces and abstract classes above are only ever declared. */
const CONSTRUCTED_TYPES: ReadonlySet<string> = new Set([...COMMAND_TYPES, ...ADAPTER_TYPES].filter((name) => !/^(?:I|Db)/u.test(name)));

/** `CommandType.StoredProcedure`, written short or qualified. */
function isStoredProcedureType(node: SyntaxNode | null | undefined): boolean {
  return /^(?:global::)?(?:System\.Data\.)?CommandType\.StoredProcedure$/u.test(node?.text.replace(/\s+/gu, "") ?? "");
}

/** The parts of a name written as a chain of identifiers, `this.` left off: `command`, `this.command`, `adapter.SelectCommand`. */
function memberSegments(node: SyntaxNode | null | undefined): string[] | null {
  if (!node) return null;
  if (node.type === "identifier") return [node.text];
  if (node.type === "parenthesized_expression") return node.namedChildren.length === 1 ? memberSegments(node.namedChildren[0]) : null;
  if (node.type !== "member_access_expression") return null;
  const expression = node.childForFieldName("expression");
  const name       = node.childForFieldName("name");
  if (name?.type !== "identifier") return null;
  if (isThis(expression)) return [name.text];
  const before = memberSegments(expression);
  return before ? [...before, name.text] : null;
}

/** The variable or member a new command is put in: `var x = new …`, `x = new …`; undefined when it is put in none. */
function holderOf(creation: SyntaxNode): string | undefined {
  let parent = creation.parent;
  if (parent?.type === "equals_value_clause") parent = parent.parent;
  if (parent?.type === "variable_declarator") return parent.childForFieldName("name")?.text ?? parent.namedChildren.find((child) => child.type === "identifier")?.text;
  if (parent?.type === "assignment_expression" && parent.childForFieldName("right")?.equals(creation)) return memberSegments(parent.childForFieldName("left"))?.join(".");
  return undefined;
}

/** The last identifier of a type's name as written: `SqlCommand` of `System.Data.SqlClient.SqlCommand`; undefined for `var` and the like. */
function lastTypeName(node: SyntaxNode | null | undefined): string | undefined {
  const chain = identifierChain(node ?? null);
  const last  = chain?.[chain.length - 1];
  return last === "var" || last === "dynamic" ? undefined : last;
}

/**
 * Every name a member declares for itself: its parameters, its locals and local constants, a loop's variables, a
 * lambda's and a local function's parameters, a local function's own name, a `catch`'s variable, an `out var` and a
 * pattern's designation. Such a name, wherever in the member it is declared, may stand nearer than a constant or a
 * method of the same name, so a rule never reads one as either. Each declared type is kept where it is written, and
 * each local constant's literal where it has one.
 */
interface DeclaredNames {
  names:     Set<string>;
  /** A name's declared type, when the name is declared once in the member and its type is written. */
  types:     Map<string, string>;
  /** A local `const string` with one literal value, declared once and nothing else of its name. */
  constants: Map<string, string>;
}

function declaredNames(member: SyntaxNode): DeclaredNames {
  const counts = new Map<string, number>();
  const types  = new Map<string, string>();
  const constants = new Map<string, string>();
  const declare = (name: string | undefined, type?: SyntaxNode | null): void => {
    if (!name) return;
    counts.set(name, (counts.get(name) ?? 0) + 1);
    const written = lastTypeName(type);
    if (written) types.set(name, written);
  };
  const visit = (node: SyntaxNode): void => {
    switch (node.type) {
      case "parameter":
        declare(node.childForFieldName("name")?.text, node.childForFieldName("type"));
        break;
      case "variable_declaration": {
        const type = node.childForFieldName("type");
        const isConst = node.parent?.type === "local_declaration_statement" && node.parent.children.some((child) => child.type === "const" || (child.type === "modifier" && child.text === "const"));
        for (const declarator of node.namedChildren.filter((child) => child.type === "variable_declarator")) {
          const name = declarator.childForFieldName("name")?.text ?? declarator.namedChildren.find((child) => child.type === "identifier")?.text;
          declare(name, type);
          if (isConst && name) {
            const value = stringLiteralValue(declarator.namedChildren.find((child) => child.type !== "identifier") ?? null);
            if (value !== undefined) constants.set(name, value);
          }
        }
        break;
      }
      case "foreach_statement": {
        const left = node.childForFieldName("left");
        if (left?.type === "identifier") declare(left.text, node.childForFieldName("type"));
        break;
      }
      case "lambda_expression": {
        const parameters = node.childForFieldName("parameters");
        if (parameters?.type === "identifier") declare(parameters.text);
        break;
      }
      case "local_function_statement":
        declare(node.childForFieldName("name")?.text);
        break;
      case "catch_declaration":
        declare(node.childForFieldName("name")?.text, node.childForFieldName("type"));
        break;
      case "declaration_expression":
        declare(node.childForFieldName("name")?.text, node.childForFieldName("type"));
        break;
      case "single_variable_designation":
        if (node.parent?.type !== "declaration_expression") declare(node.text);
        break;
      default:
        break;
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(member);
  for (const [name, count] of counts) {
    if (count !== 1) { types.delete(name); constants.delete(name); }
  }
  return { names: new Set(counts.keys()), types, constants };
}

/** The declared type of each field of the type a member belongs to, by name, where the field's type is written. */
function fieldTypes(member: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const list = member.parent?.type === "declaration_list" ? member.parent : null;
  for (const field of list?.namedChildren.filter((child) => child.type === "field_declaration") ?? []) {
    const declaration = field.namedChildren.find((child) => child.type === "variable_declaration");
    const written = lastTypeName(declaration?.childForFieldName("type"));
    for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
      const name = declarator.childForFieldName("name")?.text;
      if (name && written) types.set(name, written);
    }
  }
  return types;
}

/** The expression a command's text is given, the command's type by name, and whether the member sets it to a stored procedure. */
interface CommandText {
  expression: SyntaxNode;
  /** The command's type as written where it is made or declared; undefined where it is not written. */
  type:       string | undefined;
  procedure:  boolean;
}

/**
 * Every text a command of one member is given, each marked when the member sets the same command to
 * `CommandType.StoredProcedure`. The text is the first argument of a command's constructor (of a data adapter's, its
 * `SelectCommand`'s), `x.CommandText = …`, or `CommandText = …` in the command's initializer; the type is
 * `x.CommandType = CommandType.StoredProcedure`, the same in the initializer, or, for an adapter, its `SelectCommand`'s,
 * a nested initializer's among them. A command is the same by the variable or member that holds it, within the member;
 * a new value put in that variable between the text and the type makes them two commands. A command put in nothing is
 * set only by its own initializer. A command later set back to `CommandType.Text` with a new text keeps both texts:
 * SQL Server runs a batch that is a procedure's bare name as a call of that procedure (Transact-SQL's `EXECUTE`, whose
 * keyword may be left out in a batch's first statement), so the text given while the type is text names the procedure
 * too. The command's type is the one written where it is made, else where its holder is declared in the member or as a
 * field of the member's type; `var` and a holder declared nowhere give none.
 */
function procedureCommands(member: SyntaxNode, declared: DeclaredNames): CommandText[] {
  type Event = { kind: "object" | "text" | "procedure"; holder: string; path: string; expression?: SyntaxNode; type?: string };
  const events: Event[] = [];
  const fields = fieldTypes(member);
  const initializer = (node: SyntaxNode, holder: string, path: string): void => {
    for (const assignment of node.namedChildren.filter((child) => child.type === "assignment_expression")) {
      const left  = assignment.childForFieldName("left");
      const right = assignment.childForFieldName("right");
      if (left?.type !== "identifier" || !right) continue;
      if (left.text === "CommandText") events.push({ kind: "text", holder, path, expression: right });
      else if (left.text === "CommandType" && isStoredProcedureType(right)) events.push({ kind: "procedure", holder, path });
    }
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === "object_creation_expression") {
      const type = lastTypeName(node.childForFieldName("type"));
      const adapter = type !== undefined && ADAPTER_TYPES.has(type);
      if (type !== undefined && CONSTRUCTED_TYPES.has(type)) {
        const holder = holderOf(node) ?? `@${node.startIndex}`;
        // An adapter's constructor text and the type set in its `SelectCommand = { … }` are both its select command's.
        const path = adapter ? "SelectCommand" : "";
        events.push({ kind: "object", holder, path: "", type });
        const first = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
        if (first?.namedChildren[0] && !first.childForFieldName("name")) events.push({ kind: "text", holder, path, expression: first.namedChildren[0] });
        const init = node.namedChildren.find((child) => child.type === "initializer_expression");
        if (init && adapter) {
          for (const assignment of init.namedChildren.filter((child) => child.type === "assignment_expression")) {
            const left  = assignment.childForFieldName("left");
            const right = assignment.childForFieldName("right");
            if (left?.type === "identifier" && left.text === "SelectCommand" && right?.type === "initializer_expression") initializer(right, holder, path);
          }
        } else if (init) {
          initializer(init, holder, path);
        }
        for (const child of node.namedChildren) visit(child);
        return;
      }
    }
    // An initializer's assignments are its object's, read with the object above.
    if (node.type === "assignment_expression" && node.parent?.type !== "initializer_expression" && node.children.some((child) => child.type === "=")) {
      const segments = memberSegments(node.childForFieldName("left"));
      const right    = node.childForFieldName("right");
      if (segments && right) {
        const last = segments[segments.length - 1];
        if (segments.length === 1) {
          // A new value for a variable: a new command, unless it is a command made here, which says so itself.
          const made = right.type === "object_creation_expression" && CONSTRUCTED_TYPES.has(lastTypeName(right.childForFieldName("type")) ?? "");
          if (!made) events.push({ kind: "object", holder: last, path: "" });
        } else if (last === "CommandText" || last === "CommandType") {
          let holderSegments = segments.slice(0, -1);
          let path = "";
          if (holderSegments.length > 1 && holderSegments[holderSegments.length - 1] === "SelectCommand") {
            holderSegments = holderSegments.slice(0, -1);
            path = "SelectCommand";
          }
          const holder = holderSegments.join(".");
          if (last === "CommandText") events.push({ kind: "text", holder, path, expression: right });
          else if (isStoredProcedureType(right)) events.push({ kind: "procedure", holder, path });
        }
      }
    }
    if (node.type === "variable_declarator") {
      const value = node.namedChildren.find((child) => child.type !== "identifier" && child.type !== "bracketed_argument_list");
      const expression = value?.type === "equals_value_clause" ? value.namedChildren[0] : value;
      const made = expression?.type === "object_creation_expression" && CONSTRUCTED_TYPES.has(lastTypeName(expression.childForFieldName("type")) ?? "");
      const name = node.childForFieldName("name")?.text;
      if (name && !made) events.push({ kind: "object", holder: name, path: "" });
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(member);

  // Which command each event is of: the holder's count of new values so far, and the type the newest was made with.
  const counts = new Map<string, number>();
  const made   = new Map<string, string | undefined>();
  const keyed = events.map((event) => {
    if (event.kind === "object") {
      counts.set(event.holder, (counts.get(event.holder) ?? 0) + 1);
      made.set(event.holder, event.type);
    }
    const count = counts.get(event.holder) ?? 0;
    // A holder no `new` made in this member: its declared type, in the member or as a field, where one is written.
    const type = count > 0 ? made.get(event.holder) : (declared.types.get(event.holder) ?? (declared.names.has(event.holder) ? undefined : fields.get(event.holder)));
    return { ...event, type, key: `${event.holder}\u0000${count}\u0000${event.path}` };
  });
  const procedures = new Set(keyed.filter((event) => event.kind === "procedure").map((event) => event.key));
  return keyed.filter((event) => event.kind === "text").map((event) => ({ expression: event.expression!, type: event.type, procedure: procedures.has(event.key) }));
}

/** The plain names a member gives a new value: assigned, incremented, or handed on by `ref` or `out`. */
function changedNames(member: SyntaxNode): Set<string> {
  const changed = new Set<string>();
  const visit = (node: SyntaxNode): void => {
    if (node.type === "assignment_expression") {
      const left = node.childForFieldName("left");
      if (left?.type === "identifier") changed.add(left.text);
    } else if ((node.type === "prefix_unary_expression" || node.type === "postfix_unary_expression") && node.children.some((child) => child.type === "++" || child.type === "--")) {
      const operand = node.namedChildren[0];
      if (operand?.type === "identifier") changed.add(operand.text);
    } else if (node.type === "argument" && node.children.some((child) => child.type === "ref" || child.type === "out" || (child.type === "modifier" && /^(?:ref|out)$/u.test(child.text)))) {
      const value = node.namedChildren[node.namedChildren.length - 1];
      if (value?.type === "identifier") changed.add(value.text);
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(member);
  return changed;
}

/** The expressions a name may be: the expression itself, or each branch of a conditional, parentheses left off. */
function nameBranches(node: SyntaxNode): SyntaxNode[] {
  if (node.type === "parenthesized_expression" && node.namedChildren.length === 1) return nameBranches(node.namedChildren[0]);
  if (node.type === "conditional_expression") {
    const consequence = node.childForFieldName("consequence");
    const alternative = node.childForFieldName("alternative");
    return consequence && alternative ? [...nameBranches(consequence), ...nameBranches(alternative)] : [];
  }
  return [node];
}

/**
 * A name's string expression as a rule may read it: a literal or concatenation of literals and constants, a local
 * constant's literal, or a name that may fold to a type's constant. Null where any name in it is one the member
 * declares for itself (a parameter, a local, a loop's or a lambda's variable), which may stand nearer than a constant.
 */
function readableName(node: SyntaxNode, declared: DeclaredNames): StringPart[] | null {
  const parts = stringParts(node) ?? (identifierChain(node) ? [{ chain: identifierChain(node)! }] : null);
  if (!parts) return null;
  const read: StringPart[] = [];
  for (const part of parts) {
    if ("literal" in part) { read.push(part); continue; }
    const first = part.chain[0];
    if (first === undefined) return null;
    if (part.chain.length === 1 && declared.constants.has(first)) { read.push({ literal: declared.constants.get(first)! }); continue; }
    if (declared.names.has(first)) return null;
    read.push(part);
  }
  return read;
}

/** The methods of a `SqlHelper` the workspace does not declare (the Data Access Application Block's) that take `(connection, commandType, commandText, …)`. */
const SQL_HELPER_METHODS: ReadonlySet<string> = new Set(["ExecuteNonQuery", "ExecuteReader", "ExecuteScalar", "ExecuteDataset", "ExecuteXmlReader", "FillDataset"]);
/** Those methods' first three parameters' names, by which a named argument is placed. */
const SQL_HELPER_PARAMETERS: Readonly<Record<string, number>> = { connection: 0, connectionString: 0, transaction: 0, commandType: 1, commandText: 2 };

/** One argument of a call as written: its expression, and its name when it is given by name. */
interface WrittenArgument {
  expression: SyntaxNode | null;
  name?:      string;
}

/** An invocation in a member that may give a procedure's name: to `SqlHelper`, or to a method of the same object. */
interface ProcedureInvocation {
  method:  string;
  args:    WrittenArgument[];
  /** A call to a type named `SqlHelper`, read as the Data Access Application Block's only where the name finds no workspace type. */
  helper:  boolean;
  /** Called as `base.Method(…)`, which skips the type's own level. */
  viaBase: boolean;
}

/**
 * The member's invocations of `SqlHelper.Execute…` and of methods called with no receiver but `this` or `base`: the
 * calls whose target the reader can know without inferring a variable's type. A call to a name the member itself
 * declares (a local function, a delegate held in a local or a parameter) is not one of them: the local stands nearer.
 */
function procedureInvocations(member: SyntaxNode, declared: DeclaredNames): ProcedureInvocation[] {
  const found: ProcedureInvocation[] = [];
  const visit = (node: SyntaxNode): void => {
    if (node.type === "invocation_expression") {
      const callee = node.childForFieldName("function") ?? node.namedChildren[0];
      let method: string | undefined;
      let helper = false;
      let viaBase = false;
      if (callee?.type === "identifier") {
        method = callee.text;
      } else if (callee?.type === "generic_name") {
        method = identifierChain(callee)?.[0];
      } else if (callee?.type === "member_access_expression") {
        const receiver = callee.childForFieldName("expression");
        const name     = callee.childForFieldName("name");
        const chain    = identifierChain(receiver);
        if (name?.type === "identifier" && chain?.[chain.length - 1] === "SqlHelper" && SQL_HELPER_METHODS.has(name.text) && !declared.names.has(chain[0])) {
          method = name.text;
          helper = true;
        } else if (name && (isThis(receiver) || receiver?.type === "base")) {
          method = name.type === "generic_name" ? identifierChain(name)?.[0] : name.text;
          viaBase = receiver?.type === "base";
        }
      }
      if (method !== undefined && (helper || !declared.names.has(method))) {
        const args = (node.childForFieldName("arguments")?.namedChildren ?? []).filter((child) => child.type === "argument").map((argument): WrittenArgument => {
          const named = argument.childForFieldName("name");
          const expression = argument.namedChildren.filter((child) => !(named && child.equals(named)) && child.type !== "modifier").pop() ?? null;
          return named ? { expression, name: named.text } : { expression };
        });
        found.push({ method, args, helper, viaBase });
      }
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(member);
  return found;
}

/**
 * Where a call's arguments land among the callee's parameters: by position, then by name. Undefined where a name
 * matches no parameter, or two arguments land on one: the call is then not read.
 */
function placedArguments<T>(args: readonly (T & { name?: string })[], parameters: readonly (string | undefined)[]): Map<number, T> | undefined {
  const placed = new Map<number, T>();
  let position = 0;
  for (const argument of args) {
    const index = argument.name === undefined ? position++ : parameters.indexOf(argument.name);
    if (index < 0 || placed.has(index)) return undefined;
    placed.set(index, argument);
  }
  return placed;
}

/**
 * What a method's own body says of its parameters, for its callers: its parameters' names, how many arguments it
 * takes, and each pair of parameters it gives, unchanged and under no condition, one to a command's `CommandType` and
 * the other to the same command's `CommandText`, the command of a type the data providers declare.
 */
interface ProcedureParameters {
  /** The most arguments a call may give, `Infinity` with a `params` parameter. */
  count:     number;
  /** The fewest arguments a call may give. */
  required:  number;
  names:     Array<string | undefined>;
  /** Pairs of parameter positions: the one given to `CommandType`, the one given to `CommandText`. */
  typedText: Array<[number, number]>;
  /** The data providers' type names the pairs lean on, which the workspace must not declare. */
  leans:     string[];
}

/** A call with no receiver but `this` or `base`: the method's name, each argument as a string expression or name. */
interface ProcedureCall {
  method:  string;
  args:    Array<{ parts: StringPart[] | null; name?: string; procedureType: boolean }>;
  viaBase: boolean;
  scope:   Scope;
}

/** A name a rule reads as a procedure's, with the type names it leans on, which the workspace must not declare. */
interface ProcedureUse extends StringUse {
  leans: string[];
}

/** A stored procedure's name as written: one to four parts, each a plain or bracketed identifier, and nothing else. */
const PROCEDURE_NAME = /^(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)(?:\s*\.\s*(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)?){0,3}$/u;

/** The single string literal an attribute argument holds, if that is what it is. */
function literalOf(node: SyntaxNode | undefined): string | undefined {
  return node ? stringLiteralValue(node) : undefined;
}

/** The HTTP method a Web API action answers when no attribute says: the one its name starts with. */
function verbFromName(name: string): string | undefined {
  const match = /^(Get|Post|Put|Delete|Patch|Head|Options)(?=[A-Z_]|$)/u.exec(name);
  return match ? match[1].toUpperCase() : undefined;
}

function joinRoute(prefix: string, template: string): string {
  if (template.startsWith("~/")) return template.slice(2);
  const left  = prefix.replace(/\/+$/u, "");
  const right = template.replace(/^\/+/u, "");
  return left && right ? `${left}/${right}` : left || right;
}

/** True when this identifier is the name being declared rather than a name being used. */
function isDeclaredName(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return false;
  if (parent.type === "name_colon" || parent.type === "name_equals" || parent.type === "member_binding_expression") {
    return true;
  }
  const nameNode = parent.childForFieldName("name");
  if (!nameNode || !nameNode.equals(node)) return false;
  return parent.type !== "attribute" && parent.type !== "alias_qualified_name";
}

/** The simple names referenced by a type node, outermost first, with generic arguments and element types included. */
/** The name each type reference is written with, whole, and its type arguments' counts, for the reference to be resolved as the compiler would. */
const writtenTypeNames = new WeakMap<TypeReference, { chain: string[]; arities?: number[] }>();

function typeReferencesOf(node: SyntaxNode | null, role: TypeReference["role"], parameterName?: string, written?: SyntaxNode): TypeReference[] {
  if (!node) return [];
  const references: TypeReference[] = [];
  const add = (name: string | undefined) => {
    if (name && !FRAMEWORK_TYPES.has(name)) {
      const reference: TypeReference = parameterName ? { name, role, parameterName } : { name, role };
      const whole = written ?? node;
      const chain = identifierChain(whole);
      if (chain) writtenTypeNames.set(reference, { chain, arities: arityChain(whole) ?? undefined });
      references.push(reference);
    }
  };
  switch (node.type) {
    case "identifier":
      add(node.text);
      break;
    case "generic_name": {
      add(node.namedChildren.find((child) => child.type === "identifier")?.text);
      const arguments_ = node.namedChildren.find((child) => child.type === "type_argument_list");
      for (const argument of arguments_?.namedChildren ?? []) {
        references.push(...typeReferencesOf(argument, role, parameterName));
      }
      break;
    }
    case "qualified_name":
    case "alias_qualified_name":
      references.push(...typeReferencesOf(node.childForFieldName("name"), role, parameterName, written ?? node));
      break;
    case "nullable_type":
    case "array_type":
    case "pointer_type":
    case "ref_type":
    case "scoped_type":
      references.push(...typeReferencesOf(node.childForFieldName("type") ?? node.namedChildren[0] ?? null, role, parameterName));
      break;
    case "tuple_type":
      for (const element of node.namedChildren) {
        references.push(...typeReferencesOf(element.childForFieldName("type") ?? element.namedChildren[0] ?? null, role, parameterName));
      }
      break;
    default:
      break;
  }
  return references;
}

/** A parameter as written: its modifiers (`ref`, `out`, `this`, `params`), its type and its name. */
interface WrittenParameter {
  modifiers: string[];
  type:      SyntaxNode | null;
  name:      string | undefined;
  /** Written with a default value, so that a call may leave it out. */
  optional?: boolean;
}

/**
 * A parameter list's parameters. The grammar reads a `params` parameter not as a parameter but as the keyword, its
 * array type and its name, each a child of the list; they are read here as the one parameter they are, so that its
 * type is a use like any other parameter's and its overload is told from another by it.
 */
function writtenParameters(parameterList: SyntaxNode | null): WrittenParameter[] {
  const parameters: WrittenParameter[] = [];
  let pending: WrittenParameter | undefined;
  for (const child of parameterList?.children ?? []) {
    if (!child) continue;
    if (child.type === "params") pending = { modifiers: ["params"], type: null, name: undefined };
    else if (child.type === "parameter") {
      parameters.push({
        modifiers: child.namedChildren.filter((part) => part.type === "modifier").map((part) => part.text),
        type:      child.childForFieldName("type"),
        name:      child.childForFieldName("name")?.text,
        optional:  child.children.some((part) => part.type === "=")
      });
    } else if (pending && child.isNamed) {
      if (pending.type === null) {
        pending.type = child;
        parameters.push(pending);
      } else {
        pending.name = child.text;
        pending = undefined;
      }
    }
  }
  return parameters;
}

/** A generic declaration's type parameters' names, in order: `Box<T, U>` is `T` and `U`. */
function typeParameterNames(node: SyntaxNode): string[] {
  const list = node.namedChildren.find((child) => child.type === "type_parameter_list");
  return list?.namedChildren.filter((child) => child.type === "type_parameter").map((child) => (child.childForFieldName("name") ?? child.namedChildren.find((part) => part.type === "identifier") ?? child).text) ?? [];
}

/** A parameter list's parameters as {@link parameterShape} compares them: `ref Calc`, `params Calc[]`. */
function declaredParameters(parameterList: SyntaxNode): string[] {
  return writtenParameters(parameterList).map((parameter) => [...parameter.modifiers, parameter.type?.text.replace(/\s+/gu, "") ?? ""].join(" "));
}

function parameterReferences(parameterList: SyntaxNode | null): TypeReference[] {
  return writtenParameters(parameterList).flatMap((parameter) => typeReferencesOf(parameter.type, "parameter", parameter.name));
}

function baseListReferences(baseList: SyntaxNode, kind: string): TypeReference[] {
  const references: TypeReference[] = [];
  baseList.namedChildren.forEach((entry, index) => {
    const typeNode = entry.type === "primary_constructor_base_type" ? (entry.childForFieldName("type") ?? entry.namedChildren[0] ?? null) : entry;
    const [outer]  = typeReferencesOf(typeNode, "extends");
    if (!outer) return;
    const looksLikeInterface = /^I[A-Z]/u.test(outer.name);
    const role: TypeReference["role"] =
      kind === "interface" ? "extends" : index === 0 && !looksLikeInterface ? "extends" : "implements";
    references.push({ name: outer.name, role });
  });
  return references;
}

function constraintReferences(clause: SyntaxNode): TypeReference[] {
  const references: TypeReference[] = [];
  for (const constraint of clause.namedChildren) {
    if (constraint.type !== "type_parameter_constraint") continue;
    const typeNode = constraint.namedChildren[0];
    if (typeNode) references.push(...typeReferencesOf(typeNode, "generic-constraint"));
  }
  return references;
}

class FileExtractor {
  readonly facts: FileFacts = {
    usings:         [],
    globalUsings:   [],
    usingsIn:       new Map(),
    aliases:        new Map(),
    namespaces:     new Set(),
    types:          [],
    nameUses:       [],
    peerMemberUses: [],
    configUses:     [],
    routeUses:      [],
    sqlUses:        [],
    procedureUses:  [],
    procedureCalls: [],
    tableUses:      [],
    comments:       []
  };

  extract(root: SyntaxNode): FileFacts {
    let scope: Scope = { namespace: "", enclosingTypes: [], partial: false };
    for (const child of root.namedChildren) {
      if (child.type === "file_scoped_namespace_declaration") {
        scope = { ...scope, namespace: joinNames(scope.namespace, fieldText(child, "name")) };
        this.facts.namespaces.add(scope.namespace);
        continue;
      }
      if (child.type === "global_statement") this.facts.program = {};
      this.visitDeclaration(child, scope);
    }
    return this.facts;
  }

  private visitDeclaration(node: SyntaxNode, scope: Scope): void {
    if (node.type === "using_directive") {
      this.recordUsing(node, scope.namespace);
      return;
    }
    if (node.type === "namespace_declaration") {
      const inner: Scope = { namespace: joinNames(scope.namespace, fieldText(node, "name")), enclosingTypes: [], partial: false };
      this.facts.namespaces.add(inner.namespace);
      for (const child of node.childForFieldName("body")?.namedChildren ?? []) {
        this.visitDeclaration(child, inner);
      }
      return;
    }
    if (node.type in TYPE_KINDS) {
      this.visitType(node, scope);
      return;
    }
    this.visitExpression(node, scope);
  }

  private recordUsing(node: SyntaxNode, namespace: string): void {
    const alias   = node.childForFieldName("name");
    const targets = node.namedChildren.filter((child) => ["qualified_name", "identifier", "alias_qualified_name", "generic_name"].includes(child.type));
    if (alias) {
      const target = targets.find((candidate) => !candidate.equals(alias)) ?? null;
      const chain  = identifierChain(target);
      if (chain) this.facts.aliases.set(alias.text, { chain, arities: arityChain(target) ?? undefined });
      return;
    }
    if (node.children.some((child) => child.type === "static")) {
      return;
    }
    const target = targets[0];
    if (!target) return;
    const opened = target.text.replace(/\s+/g, "").replace(/^global::/u, "");
    this.facts.usings.push(opened);
    this.facts.usingsIn.set(namespace, [...(this.facts.usingsIn.get(namespace) ?? []), opened]);
    if (node.children.some((child) => child.type === "global")) this.facts.globalUsings.push(opened);
  }

  private visitType(node: SyntaxNode, scope: Scope): void {
    const nameNode = node.childForFieldName("name");
    if (!nameNode) {
      this.visitExpression(node, scope);
      return;
    }
    const modifiers     = modifiersOf(node);
    const kind          = TYPE_KINDS[node.type];
    const qualifiedName = joinNames(scope.enclosingTypes[0] ?? scope.namespace, nameNode.text);
    const declared: DeclaredType = {
      name:           nameNode.text,
      qualifiedName,
      kind,
      partial:        modifiers.has("partial"),
      arity:          typeParameterNames(node).length,
      typeParameters: typeParameterNames(node),
      line:           nameNode.startPosition.row + 1,
      character:      nameNode.startPosition.column + 1,
      documentation:  leadingDocumentation(node),
      typeReferences: [],
      members:        [],
      bases:          [],
      constants:      new Map(),
      constantParts:  new Map(),
      isController:   /Controller$/u.test(nameNode.text),
      routes:         [],
      docScope:       scope
    };
    const inner: Scope = { namespace: scope.namespace, enclosingTypes: [qualifiedName, ...scope.enclosingTypes], partial: declared.partial };
    declared.docScope = inner;

    for (const attribute of attributesOf(node)) {
      if (attribute.name === "RoutePrefix" || attribute.name === "Route") {
        const template = literalOf(attribute.positional[0]);
        if (template !== undefined) {
          declared.routePrefix = template.replace(/\[controller\]/giu, nameNode.text.replace(/Controller$/u, ""));
          declared.isController = true;
        }
      } else if (attribute.name === "Table") {
        const table  = literalOf(attribute.positional[0]);
        const schema = literalOf(attribute.named.get("Schema"));
        if (table) this.facts.tableUses.push({ parts: [{ literal: schema ? `${schema}.${table}` : table }], scope: inner });
      }
    }

    for (const child of node.namedChildren) {
      if (child.equals(nameNode) || child.type === "modifier" || child.type === "type_parameter_list") continue;
      switch (child.type) {
        case "base_list":
          declared.typeReferences.push(...baseListReferences(child, kind));
          if (declared.typeReferences.some((reference) => CONTROLLER_BASES.has(reference.name))) declared.isController = true;
          for (const entry of child.namedChildren) {
            const typeNode = entry.type === "primary_constructor_base_type" ? (entry.childForFieldName("type") ?? entry.namedChildren[0] ?? null) : entry;
            const chain    = identifierChain(typeNode);
            if (chain) declared.bases.push({ chain, scope, arities: arityChain(typeNode) ?? undefined });
          }
          this.visitExpression(child, inner);
          break;
        case "type_parameter_constraints_clause":
          declared.typeReferences.push(...constraintReferences(child));
          this.visitExpression(child, inner);
          break;
        case "parameter_list":
          declared.typeReferences.push(...parameterReferences(child));
          this.visitExpression(child, inner);
          break;
        case "declaration_list":
          for (const member of child.namedChildren) {
            if (member.type in TYPE_KINDS) {
              this.visitType(member, inner);
            } else {
              this.visitMember(member, declared, inner);
            }
          }
          break;
        case "enum_member_declaration_list":
          // An enum's members are held for a documentation reference to find (`Color.Red`), and not shown as symbols.
          for (const member of child.namedChildren) {
            const memberName = member.type === "enum_member_declaration" ? member.childForFieldName("name") : null;
            if (memberName) {
              declared.members.push({ name: memberName.text, kind: "enum member", line: memberName.startPosition.row + 1, character: memberName.startPosition.column + 1, published: false, docScope: inner });
            }
          }
          break;
        default:
          this.visitExpression(child, inner);
      }
    }
    this.facts.types.push(declared);
  }

  private visitMember(node: SyntaxNode, owner: DeclaredType, scope: Scope): void {
    const kind = MEMBER_KINDS[node.type];
    if (!kind) {
      this.visitExpression(node, scope);
      return;
    }
    const modifiers      = modifiersOf(node);
    const published      = owner.kind === "interface" || Array.from(modifiers).some((modifier) => PUBLISHING_MODIFIERS.has(modifier));
    const documentation  = leadingDocumentation(node);
    const names: SyntaxNode[]        = [];
    let typeReferences: TypeReference[] = [];
    const parameterList  = node.type === "method_declaration" || node.type === "constructor_declaration" ? node.childForFieldName("parameters") : null;
    const parameterTypes = parameterList ? declaredParameters(parameterList) : undefined;
    const typeParameters = node.type === "method_declaration" ? typeParameterNames(node) : [];

    switch (node.type) {
      case "field_declaration":
      case "event_field_declaration": {
        const declaration = node.namedChildren.find((child) => child.type === "variable_declaration");
        for (const declarator of declaration?.namedChildren ?? []) {
          if (declarator.type !== "variable_declarator") continue;
          const nameNode = declarator.childForFieldName("name");
          if (!nameNode) continue;
          names.push(nameNode);
          if (node.type === "field_declaration" && modifiers.has("const")) {
            const initializer = declarator.namedChildren.find((child) => !child.equals(nameNode));
            const value       = stringLiteralValue(initializer);
            if (value !== undefined) owner.constants.set(nameNode.text, value);
            else {
              // A constant made of literals and other constants, `Schema + "Name"`, which the compiler folds.
              const parts = constantExpression(initializer?.type === "equals_value_clause" ? initializer.namedChildren[0] : initializer);
              if (parts) owner.constantParts.set(nameNode.text, parts);
            }
          }
        }
        break;
      }
      case "method_declaration": {
        const nameNode = node.childForFieldName("name");
        if (nameNode) names.push(nameNode);
        typeReferences = [
          ...typeReferencesOf(node.childForFieldName("returns"), "return"),
          ...parameterReferences(node.childForFieldName("parameters"))
        ];
        if (nameNode && published) this.recordRoutes(node, nameNode.text, owner);
        if (nameNode?.text === "Main" && modifiers.has("static")) this.facts.program ??= { symbol: "Main", line: nameNode.startPosition.row + 1 };
        break;
      }
      case "constructor_declaration": {
        const nameNode = node.childForFieldName("name");
        if (nameNode) names.push(nameNode);
        typeReferences = parameterReferences(node.childForFieldName("parameters"));
        const initializer = node.namedChildren.find((child) => child.type === "constructor_initializer");
        if (initializer && initializer.children.some((child) => child.type === "base") && owner.typeReferences.some((reference) => reference.role === "extends" && reference.name === "DbContext")) {
          const argument = initializer.namedChildren.find((child) => child.type === "argument_list")?.namedChildren.find((child) => child.type === "argument");
          this.recordConfigArgument("connectionString", argument?.namedChildren[0] ?? null, scope);
        }
        break;
      }
      default: {
        const nameNode = node.childForFieldName("name");
        if (nameNode) names.push(nameNode);
      }
    }

    const procedures = this.recordProcedures(node, parameterList ? writtenParameters(parameterList) : [], scope);

    for (const nameNode of names) {
      owner.members.push({
        name:           nameNode.text,
        kind,
        line:           nameNode.startPosition.row + 1,
        character:      nameNode.startPosition.column + 1,
        documentation,
        typeReferences: typeReferences.length > 0 ? typeReferences : undefined,
        published,
        ...(parameterTypes ? { parameterTypes } : {}),
        ...(procedures && parameterList ? { procedures } : {}),
        ...(typeParameters.length > 0 ? { typeParameters } : {}),
        docScope:       scope
      });
    }

    for (const child of node.namedChildren) {
      if (child.type === "modifier") continue;
      this.visitExpression(child, scope);
    }
  }

  /**
   * What a member says of stored procedures, by its syntax alone. A name its commands are given as their own text, on a
   * command it sets to a stored procedure (`procedureCommands`), and a name it gives a type named `SqlHelper` as
   * `commandText` beside `commandType: CommandType.StoredProcedure`, are recorded as the member's, each with the type
   * names it leans on. Its calls with no receiver but `this` or `base` are recorded, for the method each reaches to say
   * whether it sets a command's type and text from two of its parameters. And which pairs of its own parameters it so
   * sets is returned, for its own callers. Nothing a member hands on is followed further: no wrapper is read.
   */
  private recordProcedures(member: SyntaxNode, parameters: WrittenParameter[], scope: Scope): ProcedureParameters {
    const declared = declaredNames(member);
    const changed  = changedNames(member);
    const result: ProcedureParameters = {
      count:     parameters.some((parameter) => parameter.modifiers.includes("params")) ? Infinity : parameters.length,
      required:  parameters.filter((parameter) => !parameter.modifiers.includes("params") && !parameter.optional).length,
      names:     parameters.map((parameter) => parameter.name),
      typedText: [],
      leans:     []
    };
    const record = (expression: SyntaxNode, leans: string[]): void => {
      for (const branch of nameBranches(expression)) {
        const parts = readableName(branch, declared);
        if (parts) this.facts.procedureUses.push({ parts, scope, leans });
      }
    };
    for (const text of procedureCommands(member, declared)) {
      // Only a command of a type the data providers declare, and as `CommandType` names, unless the workspace declares either.
      if (text.procedure && text.type !== undefined && (COMMAND_TYPES.has(text.type) || ADAPTER_TYPES.has(text.type))) record(text.expression, [text.type, "CommandType"]);
    }
    for (const call of procedureInvocations(member, declared)) {
      if (call.helper) {
        // A `SqlHelper` the workspace does not declare, the Data Access Application Block's: `SqlHelper.Execute…(connection, commandType, commandText, …)`, each
        // argument placed by position or by its name; an argument named otherwise leaves the call unread.
        const byName = (argument: WrittenArgument): number | undefined => (argument.name === undefined ? undefined : SQL_HELPER_PARAMETERS[argument.name]);
        let type: SyntaxNode | null = null;
        let text: SyntaxNode | null = null;
        let position = 0;
        let refused = false;
        for (const argument of call.args) {
          const index = argument.name === undefined ? position++ : byName(argument);
          if (index === undefined) { refused = true; break; }
          if (index === 1) type = argument.expression;
          if (index === 2) text = argument.expression;
        }
        if (!refused && isStoredProcedureType(type) && text) record(text, ["SqlHelper", "CommandType"]);
        continue;
      }
      this.facts.procedureCalls.push({
        method:  call.method,
        args:    call.args.map((argument) => ({ parts: argument.expression ? readableName(argument.expression, declared) : null, ...(argument.name !== undefined ? { name: argument.name } : {}), procedureType: isStoredProcedureType(argument.expression) })),
        viaBase: call.viaBase,
        scope
      });
    }
    // The pairs this member's own body sets, unchanged and under no condition: `h.CommandType = t; h.CommandText = x;`
    // as statements of its body block, on one holder declared as a type the data providers declare.
    const body = member.childForFieldName("body");
    const own = (node: SyntaxNode | null): number => {
      if (node?.type !== "identifier" || changed.has(node.text)) return -1;
      const index = parameters.findIndex((parameter) => parameter.name === node.text && !parameter.modifiers.some((modifier) => modifier === "ref" || modifier === "out"));
      return index;
    };
    const set = new Map<string, { type?: number; text?: number }>();
    for (const statement of body?.namedChildren.filter((child) => child.type === "expression_statement") ?? []) {
      const assignment = statement.namedChildren[0];
      if (assignment?.type !== "assignment_expression" || !assignment.children.some((child) => child.type === "=")) continue;
      const segments = memberSegments(assignment.childForFieldName("left"));
      if (!segments || segments.length !== 2 || (segments[1] !== "CommandType" && segments[1] !== "CommandText")) continue;
      const index = own(assignment.childForFieldName("right"));
      if (index < 0) continue;
      const entry = set.get(segments[0]) ?? {};
      if (segments[1] === "CommandType") entry.type = index; else entry.text = index;
      set.set(segments[0], entry);
    }
    for (const [holder, entry] of set) {
      const type = declared.types.get(holder);
      if (entry.type === undefined || entry.text === undefined || type === undefined || !COMMAND_TYPES.has(type)) continue;
      result.typedText.push([entry.type, entry.text]);
      if (!result.leans.includes(type)) result.leans.push(type);
    }
    return result;
  }

  /** The routes an action serves: its verb attributes and `Route` templates under the controller's prefix. */
  private recordRoutes(node: SyntaxNode, methodName: string, owner: DeclaredType): void {
    const verbs: string[]     = [];
    const templates: string[] = [];
    let routed = false;
    let first: SyntaxNode | undefined;
    for (const attribute of attributesOf(node)) {
      const verb = HTTP_VERB_ATTRIBUTES[attribute.name];
      if (verb) {
        verbs.push(verb);
      } else if (attribute.name === "AcceptVerbs") {
        first ??= attribute.node;
        for (const argument of attribute.positional) {
          const value = literalOf(argument);
          if (value) verbs.push(value.toUpperCase());
        }
        continue;
      } else if (attribute.name !== "Route") {
        continue;
      }
      routed = true;
      first ??= attribute.node;
      const template = literalOf(attribute.positional[0]);
      if (template !== undefined) templates.push(template);
    }
    if (!routed || !(owner.isController || owner.routePrefix !== undefined)) return;
    if (templates.length === 0) templates.push("");
    const inferred = verbFromName(methodName);
    const methods: Array<string | undefined> = verbs.length > 0 ? Array.from(new Set(verbs)) : [inferred];
    for (const template of templates) {
      const full = joinRoute(owner.routePrefix ?? "", template.replace(/\[action\]/giu, methodName));
      for (const method of methods) {
        const name = routeSymbolName(method, full);
        if (!owner.routes.some((route) => route.name === name)) {
          owner.routes.push({ name, line: (first ?? node).startPosition.row + 1, character: (first ?? node).startPosition.column + 1 });
        }
      }
    }
  }

  /** A string expression that reads like SQL is kept, to be folded and searched for the objects it names. */
  private recordStringUse(parts: StringPart[], scope: Scope): void {
    const written = parts.map((part) => ("literal" in part ? part.literal : " ")).join("");
    if (SQL_VERB.test(written)) this.facts.sqlUses.push({ parts, scope });
  }

  /** The URL of an HTTP client call: the argument itself, or the relative part of `new Uri(base, relative)`. */
  private recordRouteUse(method: string | undefined, argument: SyntaxNode | null | undefined, scope: Scope): void {
    let expression = argument;
    if (expression?.type === "object_creation_expression" && expression.childForFieldName("type")?.text === "Uri") {
      const arguments_ = expression.childForFieldName("arguments")?.namedChildren.filter((child) => child.type === "argument") ?? [];
      expression = (arguments_.length > 1 ? arguments_[1] : arguments_[0])?.namedChildren[0] ?? null;
    }
    const parts = stringParts(expression);
    if (parts) this.facts.routeUses.push({ method, parts, scope });
  }

  private recordNameUse(chain: string[], scope: Scope, arities?: number[] | null): void {
    this.facts.nameUses.push(arities && arities.length === chain.length ? { chain, scope, arities } : { chain, scope });
    if (scope.partial) {
      this.facts.peerMemberUses.push({ chain: [chain[0]], scope });
    }
  }

  /** Visits the type arguments of every generic name in a dotted name, `A<B>.C<D>` as much as `C<D>`. */
  private visitChainGenericArguments(node: SyntaxNode | null, scope: Scope): void {
    if (!node) return;
    switch (node.type) {
      case "generic_name":
        this.visitGenericArguments(node, scope);
        return;
      case "qualified_name":
        this.visitChainGenericArguments(node.childForFieldName("qualifier"), scope);
        this.visitChainGenericArguments(node.childForFieldName("name"), scope);
        return;
      case "member_access_expression":
        this.visitChainGenericArguments(node.childForFieldName("expression"), scope);
        this.visitChainGenericArguments(node.childForFieldName("name"), scope);
        return;
      case "alias_qualified_name":
        this.visitChainGenericArguments(node.childForFieldName("name"), scope);
        return;
    }
  }

  private visitGenericArguments(genericName: SyntaxNode, scope: Scope): void {
    const arguments_ = genericName.namedChildren.find((child) => child.type === "type_argument_list");
    for (const argument of arguments_?.namedChildren ?? []) {
      this.visitExpression(argument, scope);
    }
  }

  /** Walks everything below a declaration, recording each name that may refer to a type. */
  private visitExpression(node: SyntaxNode, scope: Scope): void {
    if (node.type === "string_literal" || node.type === "verbatim_string_literal") {
      const parts = stringParts(node);
      if (parts) this.recordStringUse(parts, scope);
      return;
    }
    if (LITERAL_NODES.has(node.type)) return;

    switch (node.type) {
      case "binary_expression":
      case "interpolated_string_expression": {
        const parts = stringParts(node);
        if (parts) this.recordStringUse(parts, scope);
        break;
      }
      case "invocation_expression": {
        const callee   = node.childForFieldName("function") ?? node.namedChildren[0];
        const nameNode = callee?.type === "member_access_expression" ? callee.childForFieldName("name") : callee;
        const name     = nameNode?.type === "generic_name" ? identifierChain(nameNode)?.[0] : nameNode?.type === "identifier" ? nameNode.text : undefined;
        if (name && name in HTTP_CLIENT_METHODS) {
          const argument = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
          this.recordRouteUse(HTTP_CLIENT_METHODS[name], argument?.namedChildren[0], scope);
        }
        break;
      }
      case "using_directive":
        this.recordUsing(node, scope.namespace);
        return;
      case "namespace_declaration":
        this.visitDeclaration(node, scope);
        return;
      case "qualified_name": {
        const chain = identifierChain(node);
        if (chain) this.recordNameUse(chain, scope, arityChain(node));
        this.visitChainGenericArguments(node, scope);
        return;
      }
      case "member_access_expression": {
        const chain    = identifierChain(node);
        const nameNode = node.childForFieldName("name");
        const expression = node.childForFieldName("expression");
        if (chain) {
          this.recordNameUse(chain, scope, arityChain(node));
          this.visitChainGenericArguments(node, scope);
          return;
        } else if (isThis(expression)) {
          // `this.member` names a member of this type, never a type: in a partial type, one a peer half may declare.
          const member = identifierChain(nameNode)?.[0];
          if (member && scope.partial) this.facts.peerMemberUses.push({ chain: [member], scope });
        } else if (expression) {
          this.visitExpression(expression, scope);
        }
        if (nameNode?.type === "generic_name") this.visitGenericArguments(nameNode, scope);
        return;
      }
      case "generic_name": {
        const identifier = node.namedChildren.find((child) => child.type === "identifier");
        if (identifier) this.recordNameUse([identifier.text], scope, [typeArgumentCount(node)]);
        this.visitGenericArguments(node, scope);
        return;
      }
      case "alias_qualified_name": {
        const nameNode = node.childForFieldName("name");
        if (nameNode) this.visitExpression(nameNode, scope);
        return;
      }
      case "identifier":
        if (!isDeclaredName(node)) this.recordNameUse([node.text], scope, [0]);
        return;
      case "attribute": {
        const nameNode = node.childForFieldName("name");
        const chain    = identifierChain(nameNode);
        if (chain) {
          this.recordNameUse(chain, scope);
          const last = chain[chain.length - 1];
          if (!last.endsWith("Attribute")) this.recordNameUse([...chain.slice(0, -1), `${last}Attribute`], scope);
        }
        for (const child of node.namedChildren) {
          if (!nameNode || !child.equals(nameNode)) this.visitExpression(child, scope);
        }
        return;
      }
      case "element_access_expression":
        this.recordConfigSubscript(node, scope);
        break;
      case "object_creation_expression":
        this.recordChannelFactory(node, scope);
        this.recordHttpRequestMessage(node, scope);
        break;
      case "lambda_expression": {
        const parameters = node.childForFieldName("parameters");
        for (const child of node.namedChildren) {
          if (parameters && child.equals(parameters) && parameters.type === "identifier") continue;
          this.visitExpression(child, scope);
        }
        return;
      }
      case "foreach_statement": {
        const left = node.childForFieldName("left");
        for (const child of node.namedChildren) {
          if (left && child.equals(left) && left.type === "identifier") continue;
          this.visitExpression(child, scope);
        }
        return;
      }
      default:
        break;
    }

    for (const child of node.namedChildren) {
      this.visitExpression(child, scope);
    }
  }

  /** `ConfigurationManager.AppSettings[key]` and `ConnectionStrings[name]`, with the key as a literal or a constant. */
  private recordConfigSubscript(node: SyntaxNode, scope: Scope): void {
    const chain = identifierChain(node.childForFieldName("expression"));
    if (!chain) return;
    const last = chain[chain.length - 1];
    const kind: ConfigUse["kind"] | undefined =
      last === "AppSettings" ? "appSetting" : last === "ConnectionStrings" ? "connectionString" : undefined;
    if (!kind) return;
    const argument = node.childForFieldName("subscript")?.namedChildren.find((child) => child.type === "argument");
    this.recordConfigArgument(kind, argument?.namedChildren[0] ?? null, scope);
  }

  /** `new ChannelFactory<TContract>(endpointName)`: the endpoint name is a client endpoint in the configuration. */
  private recordChannelFactory(node: SyntaxNode, scope: Scope): void {
    const typeNode = node.childForFieldName("type");
    const typeName = typeNode?.type === "generic_name" ? identifierChain(typeNode)?.[0] : typeNode?.text;
    if (typeName !== "ChannelFactory" && typeName !== "DuplexChannelFactory") return;
    const argument = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
    this.recordConfigArgument("endpoint", argument?.namedChildren[0] ?? null, scope);
  }

  /** `new HttpRequestMessage(HttpMethod.Post, url)`: the method is the member named, the URL the second argument. */
  private recordHttpRequestMessage(node: SyntaxNode, scope: Scope): void {
    if (node.childForFieldName("type")?.text !== "HttpRequestMessage") return;
    const arguments_ = node.childForFieldName("arguments")?.namedChildren.filter((child) => child.type === "argument") ?? [];
    if (arguments_.length < 2) return;
    const method = identifierChain(arguments_[0].namedChildren[0] ?? null);
    this.recordRouteUse(method && method[0] === "HttpMethod" ? method[1]?.toUpperCase() : undefined, arguments_[1].namedChildren[0], scope);
  }

  private recordConfigArgument(kind: ConfigUse["kind"], expression: SyntaxNode | null, scope: Scope): void {
    if (!expression) return;
    const parts = stringParts(expression) ?? (identifierChain(expression) ? [{ chain: identifierChain(expression)! }] : null);
    if (parts) this.facts.configUses.push({ kind, parts, scope });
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

/** A line that is a conditional directive, `#if`, `#elif`, `#else` or `#endif`, with what follows its name. */
const CONDITIONAL_DIRECTIVE = /^[ \t]*#[ \t]*(if|elif|else|endif)\b(.*)$/u;

/**
 * The value of a directive's condition when it names no symbol: one made only of `true`, `false`, `!`, `&&`, `||`,
 * `==`, `!=` and brackets, which every configuration decides alike. Undefined when it names a symbol (`DEBUG`), which
 * a build may define or not, or when it is not read whole. A trailing `//` comment is no part of it.
 */
function constantCondition(written: string): boolean | undefined {
  const text = written.replace(/\/\/.*$/u, "").trim();
  if (text === "") return undefined;
  const tokens = text.match(/true|false|&&|\|\||==|!=|!|\(|\)|\S+/gu) ?? [];
  let at = 0;
  const peek = (): string | undefined => tokens[at];
  // C#'s order: `!` binds tightest, then `==` and `!=`, then `&&`, then `||`.
  const primary = (): boolean | undefined => {
    const token = tokens[at++];
    if (token === "true") return true;
    if (token === "false") return false;
    if (token === "!") { const value = primary(); return value === undefined ? undefined : !value; }
    if (token === "(") { const value = or(); if (tokens[at++] !== ")") return undefined; return value; }
    return undefined;
  };
  const equality = (): boolean | undefined => {
    let value = primary();
    while (peek() === "==" || peek() === "!=") {
      const operator = tokens[at++];
      const right = primary();
      if (value === undefined || right === undefined) return undefined;
      value = operator === "==" ? value === right : value !== right;
    }
    return value;
  };
  const and = (): boolean | undefined => {
    let value = equality();
    while (peek() === "&&") {
      at++;
      const right = equality();
      if (value === undefined || right === undefined) return undefined;
      value = value && right;
    }
    return value;
  };
  const or = (): boolean | undefined => {
    let value = and();
    while (peek() === "||") {
      at++;
      const right = and();
      if (value === undefined || right === undefined) return undefined;
      value = value || right;
    }
    return value;
  };
  const value = or();
  return at === tokens.length ? value : undefined;
}

/**
 * The file's text with each section no configuration compiles written over in spaces ({@link inSpaces}), its lines
 * kept: a section whose condition is constant and false (`#if false`, `#if !true`, `#elif false && x` where `x` is
 * constant), and every section after a branch whose condition is constant and true (the `#elif` and `#else` of
 * `#if true`). C# lexes no such section ("Conditional compilation directives": "skipped source code is not subject
 * to lexical analysis"), and no configuration compiles it, so the syntax tree, which parses every branch, must not see
 * it. A condition that names a symbol (`#if DEBUG`) is read in every branch, as before: which symbols a build defines
 * is the open question of a declaration in any branch of `#if`; and a branch after such a one is read too, unless a
 * constant true branch stands before it. A line inside a verbatim or raw string that looks like a directive is taken
 * for one. The comment guard of 2026-11-21 (`commentGuard.test.ts`), read whole on 2026-12-03 after a review found
 * the `#else` of `#if true` and `#if !true` read.
 */
function withoutFalseSections(text: string): string {
  const pieces = text.split(/(\r\n|\n|\r)/u);
  /** For each open conditional: whether a section around it skips, whether its current section does, and whether a constant true branch has been met. */
  const open: Array<{ outer: boolean; skipping: boolean; taken: boolean }> = [];
  let changed = false;
  for (let index = 0; index < pieces.length; index += 2) {
    const line = pieces[index];
    const directive = CONDITIONAL_DIRECTIVE.exec(line);
    const skipping = open.length > 0 && open[open.length - 1].skipping;
    if (directive) {
      const [, name, rest] = directive;
      if (name === "if") {
        const value = constantCondition(rest);
        open.push({ outer: skipping, skipping: skipping || value === false, taken: value === true });
      } else if (name === "endif") {
        open.pop();
      } else if (open.length > 0) {
        const top = open[open.length - 1];
        if (name === "elif") {
          const value = constantCondition(rest);
          top.skipping = top.outer || top.taken || value === false;
          if (value === true) top.taken = true;
        } else {
          top.skipping = top.outer || top.taken;
        }
      }
      continue;
    }
    if (skipping && line.length > 0) {
      pieces[index] = inSpaces(line);
      changed = true;
    }
  }
  return changed ? pieces.join("") : text;
}

async function fileFacts(absolutePath: string, reads: SourceReads | undefined): Promise<FileFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) {
    return cached;
  }
  const content = withoutFalseSections(await readSourceText(absolutePath, reads));
  const facts   = await readTree("c-sharp", content, (root) => ({ ...new FileExtractor().extract(root), comments: rangesOf(root) }));
  factsCache.set(absolutePath, facts);
  return facts;
}

// ---------------------------------------------------------------------------
// The workspace's types, by qualified name
// ---------------------------------------------------------------------------

interface TypeRecord {
  file: string;
  type: DeclaredType;
}

interface TypeTable {
  byQualifiedName: Map<string, TypeRecord[]>;
  namespaces:      Set<string>;
  /** Every declared namespace and every namespace that contains one, so that a `using` is known in one lookup. */
  namespacePrefixes: Set<string>;
  /** The last segment of every qualified name, so that a name no type ends with is set aside in one lookup. */
  lastSegments:    Set<string>;
  /** The namespaces each file's `global using` directives open, by file. */
  globalUsings:    Map<string, string[]>;
  /** Each file's facts, so that a name a declaration writes, as a base class, is resolved where it is written. */
  facts:           Map<string, FileFacts>;
  /** What each file's project lets it see. */
  reach:           ProjectReach;
}

const tableCache = new WeakMap<WorkspaceFileIndex, Promise<TypeTable>>();

const STANDALONE_IGNORED_FOLDERS: ReadonlySet<string> = new Set(["node_modules", "bin", "obj"]);

async function listCSharpFiles(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<string[]> {
  if (fileIndex) {
    return Array.from(fileIndex).filter((file) => file.toLowerCase().endsWith(".cs")).sort();
  }
  return requireDiskFallback("csharpAdapter").listFilesOnDisk(workspaceRoot, ".cs", STANDALONE_IGNORED_FOLDERS, true);
}

async function buildTypeTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<TypeTable> {
  const table: TypeTable = {
    byQualifiedName:   new Map(),
    namespaces:        new Set(),
    namespacePrefixes: new Set(),
    lastSegments:      new Set(),
    globalUsings:      new Map(),
    facts:             new Map(),
    reach:             await projectReach(workspaceRoot, fileIndex)
  };
  const pause = fileIndex?.pause;
  for (const file of await listCSharpFiles(workspaceRoot, fileIndex)) {
    // The host's turn, where it has one (a page), between one file and the next: this table is built over every `.cs`
    // file on the first one's analysis, and a slowed page held still through it (2026-12-03).
    if (pause) await pause();
    let facts: FileFacts;
    try {
      facts = await fileFacts(path.join(workspaceRoot, file), fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    table.facts.set(file, facts);
    if (facts.globalUsings.length > 0) table.globalUsings.set(file, facts.globalUsings);
    for (const namespace of facts.namespaces) {
      table.namespaces.add(namespace);
      for (let prefix = namespace; prefix; prefix = prefix.slice(0, Math.max(prefix.lastIndexOf("."), 0))) table.namespacePrefixes.add(prefix);
    }
    for (const type of facts.types) {
      table.lastSegments.add(type.qualifiedName.slice(type.qualifiedName.lastIndexOf(".") + 1));
      const records = table.byQualifiedName.get(type.qualifiedName) ?? [];
      records.push({ file, type });
      table.byQualifiedName.set(type.qualifiedName, records);
    }
  }
  return table;
}

function typeTable(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<TypeTable> {
  if (!fileIndex) {
    return buildTypeTable(workspaceRoot, undefined);
  }
  let pending = tableCache.get(fileIndex);
  if (!pending) {
    pending = buildTypeTable(workspaceRoot, fileIndex);
    tableCache.set(fileIndex, pending);
  }
  return pending;
}

function namespaceChain(namespace: string): string[] {
  const chain: string[] = [];
  let current = namespace;
  while (current) {
    chain.push(current);
    const dot = current.lastIndexOf(".");
    current   = dot === -1 ? "" : current.slice(0, dot);
  }
  chain.push("");
  return chain;
}

/**
 * The declarations of one qualified name that a file can see: undefined when it
 * sees none of them, so that the search goes on as the compiler's would; empty
 * when the name is ambiguous where it sees it.
 */
type Narrow = (records: TypeRecord[]) => TypeRecord[] | undefined;

/** Why a type name has no link although the workspace declares it. */
export const TYPE_NAME_REASONS = {
  ambiguous: "type names several projects in reach declare, left unlinked",
  outside:   "type names declared only outside the project's reach, left unlinked"
} as const;

/** What a search for a name met on the way: declarations it could not see, or an ambiguity where it stopped. */
interface SearchOutcome {
  outside?:   boolean;
  ambiguous?: boolean;
}

/** Every declaration, as a reflection lookup by name sees them. */
const WHOLE_WORKSPACE: Narrow = (records) => records;

/**
 * True when the declarations are not an ambiguity: a single type, the halves of
 * one partial type in one project, or types of one name told apart by their
 * number of type parameters (`Helper` and `Helper<T>`), each declared once or
 * in halves in one project. A use whose type arguments the reader counts is
 * narrowed to its arity before this (`resolveSegments`); where it cannot count
 * them, such a name links every arity.
 */
function oneType(records: TypeRecord[], reach: ProjectReach): boolean {
  if (records.length <= 1) return true;
  const byArity = new Map<number, TypeRecord[]>();
  for (const record of records) byArity.set(record.type.arity, [...(byArity.get(record.type.arity) ?? []), record]);
  const project = reach.projectOf(records[0].file);
  return Array.from(byArity.values()).every((group) =>
    group.length === 1 || group.every((record) => record.type.partial && reach.projectOf(record.file) === project));
}

/**
 * What a file sees of a name, as the compiler binds it: the declarations in the
 * file's own project, else in the projects it references directly, else in
 * those it reaches further (see `dotnetProjects`). Where several declarations
 * at that nearest tier are not halves of one partial type, the name is
 * ambiguous and nothing is linked. A declaration outside the project's reach
 * is never linked. A file no project holds sees every declaration, unless
 * there are several namesakes.
 */
function narrowFor(file: string, reach: ProjectReach): Narrow {
  const tiers = reach.tiersOf(file);
  if (!tiers) return (records) => (oneType(records, reach) ? records : []);
  return (records) => {
    for (const tier of tiers) {
      const here = records.filter((record) => {
        const project = reach.projectOf(record.file);
        return project !== undefined && tier.includes(project);
      });
      if (here.length > 0) return oneType(here, reach) ? here : [];
    }
    return undefined;
  };
}

/** The kinds of type a class or record inherits members from: its base class, never an interface it implements. */
const CLASS_KINDS = new Set(["class", "record"]);

/**
 * The types a declaration inherits members from directly, as C# looks a name
 * up in them: a class's or record's base class, an interface's base
 * interfaces. Each is the name its base list writes, resolved from the scope
 * the declaration stands in, in its own file, with what its project sees; a
 * base the workspace does not declare, or the project cannot see, adds none.
 */
const directBasesCache = new WeakMap<DeclaredType, TypeRecord[]>();
function directBases(record: TypeRecord, table: TypeTable): TypeRecord[] {
  const cached = directBasesCache.get(record.type);
  if (cached) return cached;
  // A base list that leads back to its own type, as namesakes can make it, ends there.
  directBasesCache.set(record.type, []);
  const facts = table.facts.get(record.file);
  const bases: TypeRecord[] = [];
  if (facts && record.type.bases.length > 0) {
    const seen   = withProjectUsings(facts, record.file, table, table.reach);
    const narrow = narrowFor(record.file, table.reach);
    for (const use of record.type.bases) {
      for (const base of resolveChain(use.chain, use.scope, seen, table, narrow, use.arities)) {
        if (record.type.kind === "interface" ? base.type.kind === "interface" : CLASS_KINDS.has(record.type.kind) && CLASS_KINDS.has(base.type.kind)) bases.push(base);
      }
    }
  }
  directBasesCache.set(record.type, bases);
  return bases;
}

/** The qualified names of the types the declarations inherit from, nearest first, up every chain. */
function inheritedTypes(records: TypeRecord[], table: TypeTable): string[] {
  const names: string[] = [];
  const visited = new Set<DeclaredType>();
  for (let level = records; level.length > 0; ) {
    const next: TypeRecord[] = [];
    for (const record of level) {
      if (visited.has(record.type)) continue;
      visited.add(record.type);
      next.push(...directBases(record, table));
    }
    for (const base of next) if (!names.includes(base.type.qualifiedName)) names.push(base.type.qualifiedName);
    level = next;
  }
  return names;
}

/**
 * The containers the compiler searches for a name used in a scope, nearest
 * first, in C#'s order: the enclosing types from the innermost out, each
 * followed by the types it inherits members from, up the chain as far as the
 * project's reach shows it; then each namespace declaration from the
 * innermost out, its own members and then the `using` directives written
 * inside that declaration (a file-scoped namespace holds the directives after
 * it); last the global namespace with the compilation unit's own `using`
 * directives and the `global using` directives of the file's project.
 */
const containersCache = new WeakMap<Scope, { projectUsings: string[] | undefined; table: TypeTable; containers: string[] }>();
function containersOf(scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow): string[] {
  let cached = containersCache.get(scope);
  if (!cached || cached.projectUsings !== facts.projectUsings || cached.table !== table) {
    const containers: string[] = [];
    for (const type of scope.enclosingTypes) {
      containers.push(type);
      for (const inherited of inheritedTypes(narrow(table.byQualifiedName.get(type) ?? []) ?? [], table)) {
        if (!containers.includes(inherited)) containers.push(inherited);
      }
    }
    for (const namespace of namespaceChain(scope.namespace).filter(Boolean)) {
      containers.push(namespace, ...(facts.usingsIn.get(namespace) ?? []));
    }
    containers.push("", ...(facts.usingsIn.get("") ?? []), ...(facts.projectUsings ?? []));
    cached = { projectUsings: facts.projectUsings, table, containers };
    containersCache.set(scope, cached);
  }
  return cached.containers;
}

/**
 * The file's facts as name resolution reads them: its own `using` directives
 * and, after them, the `global using` directives any file of its project
 * declares, which C# applies to every file of the project.
 */
const projectUsingsCache = new WeakMap<TypeTable, Map<string, string[]>>();
function withProjectUsings(facts: FileFacts, thisFile: string, table: TypeTable, reach: ProjectReach): FileFacts {
  if (table.globalUsings.size === 0) return facts;
  const project = reach.projectOf(thisFile);
  if (project === undefined) return facts;
  let byProject = projectUsingsCache.get(table);
  if (!byProject) {
    byProject = new Map();
    for (const [file, namespaces] of table.globalUsings) {
      const owner = reach.projectOf(file);
      if (owner !== undefined) byProject.set(owner, [...(byProject.get(owner) ?? []), ...namespaces]);
    }
    projectUsingsCache.set(table, byProject);
  }
  const own   = facts.usingsIn.get("") ?? [];
  const extra = (byProject.get(project) ?? []).filter((namespace) => !own.includes(namespace));
  return extra.length === 0 ? facts : { ...facts, projectUsings: [...new Set(extra)] };
}

/** Resolves a dotted name from a scope: exact, then relative to each container the compiler would search. */
function resolveSegments(segments: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, arity: number | undefined, outcome?: SearchOutcome): TypeRecord[] | undefined {
  if (!table.lastSegments.has(segments[segments.length - 1])) return undefined;
  const dotted = segments.join(".");
  for (const container of containersOf(scope, facts, table, narrow)) {
    const records  = table.byQualifiedName.get(joinNames(container, dotted));
    const matching = records && arity !== undefined ? records.filter((record) => record.type.arity === arity) : records;
    const seen     = matching && matching.length > 0 ? narrow(matching) : undefined;
    if (matching && matching.length > 0 && !seen && outcome) outcome.outside = true;
    if (seen) {
      if (seen.length === 0 && outcome) outcome.ambiguous = true;
      return seen;
    }
  }
  return undefined;
}

/** Resolves the longest prefix of a name chain that names a type the file can see. */
function resolveChain(chain: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, arities?: number[], outcome?: SearchOutcome): TypeRecord[] {
  return resolvePrefix(chain, scope, facts, table, narrow, arities, outcome)?.records ?? [];
}

/** {@link resolveChain}, and the segments after the prefix that names the type: what a member access names in it. */
function resolvePrefix(chain: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, arities?: number[], outcome?: SearchOutcome): { records: TypeRecord[]; rest: string[] } | undefined {
  const alias    = facts.aliases.get(chain[0]);
  const expanded = alias ? [...alias.chain, ...chain.slice(1)] : chain;
  // An alias stands for its target as written, type arguments and all: `using H = Lib.Helper;` names the type with none.
  const counts: Array<number | undefined> | undefined = alias
    ? [...(alias.arities ?? alias.chain.map(() => undefined)), ...(arities?.slice(1) ?? chain.slice(1).map(() => undefined))]
    : arities;
  for (let length = expanded.length; length >= 1; length -= 1) {
    const records = resolveSegments(expanded.slice(0, length), scope, facts, table, narrow, counts?.[length - 1], outcome);
    if (records) return { records, rest: expanded.slice(length) };
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Documentation references
// ---------------------------------------------------------------------------

/** C#'s keywords for the framework's types, as a parameter of a reference or a declaration may write them. */
const TYPE_KEYWORDS: Readonly<Record<string, string>> = {
  bool: "Boolean", byte: "Byte", sbyte: "SByte", char: "Char", decimal: "Decimal", double: "Double", float: "Single",
  int: "Int32", uint: "UInt32", long: "Int64", ulong: "UInt64", short: "Int16", ushort: "UInt16", object: "Object",
  string: "String", nint: "IntPtr", nuint: "UIntPtr"
};

/**
 * A parameter as the reader can compare it with a reference's, keeping what tells overloads apart as C# does: the
 * passing modifier (`ref`, `out`, `in`, `ref readonly`), and the type's simple name with its type arguments, each read
 * the same way, and its array marks with their rank, pointer marks and `?`, in order. `params`, `this` and `scoped`
 * tell no overload apart, and a reference does not write them. A keyword is the framework's name (`int` is `Int32`).
 * The reader resolves no parameter's type, so two types of one simple name in different namespaces are alike to it.
 */
function parameterShape(written: string, annotations = true, positions: ReadonlyMap<string, string> = new Map()): string {
  const words = written.replace(/\s+/gu, " ").trim().split(" ");
  const modifiers: string[] = [];
  while (words.length > 1 && /^(?:ref|out|in|params|this|scoped|readonly)$/u.test(words[0])) modifiers.push(words.shift()!);
  const passing = modifiers.filter((modifier) => modifier === "ref" || modifier === "out" || modifier === "in" || (modifier === "readonly" && modifiers.includes("ref")));
  return [...passing, typeShape(words.join(""), annotations, positions)].join(" ");
}

/** The framework's types C# writes by a keyword that are values, whose `?` makes another type (`int?` is `Nullable<int>`). */
const VALUE_KEYWORDS = new Set(Object.values(TYPE_KEYWORDS).filter((name) => name !== "String" && name !== "Object"));

/**
 * A type as {@link parameterShape} compares it: `Lib.Pair{Lib.Calc}[]` is `Pair<Calc>[]`, `System.Int32*` is `Int32*`.
 * Without `annotations`, a `?` is dropped but on a value the reader knows to be one: on a reference type it is a
 * nullable annotation, which no overload is told apart by; on a struct it is another type, which the reader cannot tell.
 */
function typeShape(written: string, annotations = true, positions: ReadonlyMap<string, string> = new Map()): string {
  const text = written.replace(/\s+/gu, "").replace(/^global::/u, "").replace(/\{/gu, "<").replace(/\}/gu, ">");
  const marks = /(?:\[,*\]|\*|\?)*$/u.exec(text)?.[0] ?? "";
  const base  = text.slice(0, text.length - marks.length);
  let name = base;
  let args = "";
  if (base.endsWith(">")) {
    let depth = 0;
    for (let index = base.length - 1; index >= 0; index -= 1) {
      if (base[index] === ">") depth += 1;
      else if (base[index] === "<" && --depth === 0) {
        name = base.slice(0, index);
        args = `<${splitTypeArguments(base.slice(index + 1, -1)).map((argument) => typeShape(argument, annotations, positions)).join(",")}>`;
        break;
      }
    }
  }
  const last   = name.slice(name.lastIndexOf(".") + 1);
  // A type parameter is named by its position, as the compiler binds it: `Echo{U}(U)` is `Echo<T>(T)`.
  const simple = (!name.includes(".") && args === "" ? positions.get(last) : undefined) ?? TYPE_KEYWORDS[last] ?? last;
  return `${simple}${args}${annotations || (VALUE_KEYWORDS.has(simple) && args === "") ? marks : marks.replace(/\?/gu, "")}`;
}

/** Type arguments split at the commas outside every bracket. */
function splitTypeArguments(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    if ("<([".includes(text[index])) depth += 1;
    else if (">)]".includes(text[index])) depth -= 1;
    else if (depth === 0 && text[index] === ",") {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** A declaration a reference lands on: the member, where the file shows it as a symbol, else the type that declares it. */
function memberTarget(record: TypeRecord, member: DeclaredMember): SymbolDocumentationTarget {
  return member.published
    ? { path: record.file, symbol: member.name, line: member.line }
    : { path: record.file, symbol: record.type.name, line: record.type.line };
}

function typeTarget(record: TypeRecord): SymbolDocumentationTarget {
  return { path: record.file, symbol: record.type.name, line: record.type.line };
}

/**
 * The members of a type a reference names, by name, in the parts the type is declared in, and never in a type it
 * inherits from: the compiler binds a reference to a member only in the type it names the member through, or the type
 * the comment stands in, as asked of it on 2026-11-22 (`Derived.Shrink(Calc)`, `Derived.Layout` and, inside `Derived`,
 * `Shrink(Calc)`, where only `Base` declares them, resolve to nothing, and the build warns CS1574 for each), and the
 * link is what the compiler binds. Where the reference writes a parameter list, the overloads whose parameters match
 * it, by number and by each one's shape ({@link parameterShape}), a type parameter by its position in the type's list
 * or the method's whatever the reference calls it (`Box{X}.Put(X)` is `Box<T>.Put(T)`), and a `?` on a type not known
 * to be a value counted only where no overload matches with it; where none matches, none: a name no overload answers
 * is left as text, as the compiler leaves it, and never linked to an overload that only looks alike ("a suggestion is
 * never a fact"). A constructor is named `#ctor` or by the type's own name; a name alone never finds one.
 */
function namedMembers(records: TypeRecord[], name: string, parameters: string[] | undefined, constructors: boolean, written: WrittenTypeParameters = {}): SymbolDocumentationTarget[] {
  // A type that declares no constructor has the one C# gives it, declared where the type is.
  const constructor = constructors && (name === "#ctor" || records.some((record) => record.type.name === name));
  if (constructor && parameters?.length === 0 && !records.some((record) => record.type.members.some((member) => member.kind === "constructor"))) return records.map(typeTarget);
  const found: Array<{ record: TypeRecord; member: DeclaredMember }> = [];
  for (const record of records) {
    const wanted = name === "#ctor" ? record.type.name : name;
    for (const member of record.type.members) {
      if (member.name !== wanted) continue;
      if ((member.kind === "constructor") !== (constructors && (name === "#ctor" || name === record.type.name))) continue;
      if (written.method && written.method.length > 0 && (member.typeParameters?.length ?? 0) !== written.method.length) continue;
      found.push({ record, member });
    }
  }
  let chosen = found;
  if (parameters !== undefined) {
    const counted  = found.filter(({ member }) => member.parameterTypes?.length === parameters.length);
    const matching = (annotations: boolean) => counted.filter(({ record, member }) => {
      const declared = positionsOf(record.type.typeParameters, member.typeParameters ?? []);
      const named    = positionsOf(written.type ?? record.type.typeParameters, written.method && written.method.length > 0 ? written.method : member.typeParameters ?? []);
      return member.parameterTypes!.every((type, index) => parameterShape(type, annotations, declared) === parameterShape(parameters[index], annotations, named));
    });
    const exact = matching(true);
    chosen = exact.length > 0 ? exact : matching(false);
  }
  const targets = new Map<string, SymbolDocumentationTarget>();
  for (const { record, member } of chosen) {
    const target = memberTarget(record, member);
    targets.set(`${target.path}\u0000${target.line}`, target);
  }
  return Array.from(targets.values());
}

/** The type parameters a reference writes: those of the type it names a member through, and those of the method. */
interface WrittenTypeParameters {
  type?:   string[];
  method?: string[];
}

/** Each type parameter's name by its position: a type's as `!0`, `!1`, a method's as `!!0`, as the compiler's documentation IDs write them. */
function positionsOf(type: readonly string[], method: readonly string[]): Map<string, string> {
  const positions = new Map<string, string>();
  type.forEach((parameter, index) => positions.set(parameter, `!${index}`));
  method.forEach((parameter, index) => positions.set(parameter, `!!${index}`));
  return positions;
}

/**
 * The declarations a documentation reference (`cref`) names, resolved as the reader resolves a type's name in code:
 * the containers C# searches from the scope of the declaration the comment documents, with what its project can see
 * ({@link resolvePrefix}). A name alone may be a member the type documented declares, or a type enclosing it, which
 * C# finds before a type of a namespace; a member they only inherit it does not find, as the compiler's answers on DNN
 * Platform showed (2026-11-22: `<see cref="Settings"/>` in a class `Settings` that inherits a property `Settings` is
 * the class, `<see cref="Layout"/>` in an appender that inherits a property `Layout` the namespace `log4net.Layout`). A
 * member named through its type (`Base.Gadget`) is found only where that type declares it. A type's name lands on each
 * part that declares it; a member's on the part that declares it, among overloads by their parameters
 * ({@link namedMembers}). A namespace, a name nothing here declares, and a member the reader does not hold (an
 * operator, an indexer, a conversion) resolve to none.
 */
function resolveReference(written: string, scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow): SymbolDocumentationTarget[] {
  const name = crefName(written);
  if (!name) return [];
  const chain = name.segments.map((segment) => segment.name);
  const last  = name.segments[name.segments.length - 1];
  if (chain.length === 1 && chain[0] !== "#ctor") {
    for (const enclosing of scope.enclosingTypes) {
      const records = narrow(table.byQualifiedName.get(enclosing) ?? []) ?? [];
      const members = records.length > 0 ? namedMembers(records, chain[0], name.parameters, false, { method: last.typeArguments }) : [];
      if (members.length > 0) return members;
    }
  }
  const found = resolvePrefix(chain, scope, facts, table, narrow, name.segments.map((segment) => segment.arity));
  if (!found || found.records.length === 0) return [];
  if (found.rest.length === 0) {
    // A type's name with a parameter list names its constructor, and only that: none that matches, nothing.
    return name.parameters !== undefined ? namedMembers(found.records, "#ctor", name.parameters, true, { type: last.typeArguments.length > 0 ? last.typeArguments : undefined }) : found.records.map(typeTarget);
  }
  const holder = name.segments[name.segments.length - 2];
  return found.rest.length === 1 ? namedMembers(found.records, found.rest[0], name.parameters, true, { type: holder && holder.typeArguments.length > 0 ? holder.typeArguments : undefined, method: last.typeArguments }) : [];
}

/** A declaration's documentation with each of its references' targets, as {@link resolveReference} finds them. */
function withTargets(documentation: SymbolDocumentation | undefined, scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow): SymbolDocumentation | undefined {
  if (!documentation?.links?.some((link) => link.kind === "cref")) return documentation;
  return {
    ...documentation,
    links: documentation.links.map((link) => {
      if (link.kind !== "cref") return link;
      const targets = resolveReference(link.target, scope, facts, table, narrow);
      return targets.length > 0 ? { ...link, targets } : link;
    })
  };
}

// ---------------------------------------------------------------------------
// Adapter output
// ---------------------------------------------------------------------------

/** The file's symbols, each documentation's references given the declarations they name (`resolve`). */
function toSymbols(
  facts: FileFacts,
  resolve: (documentation: SymbolDocumentation | undefined, scope: Scope) => SymbolDocumentation | undefined,
  bind: (references: TypeReference[] | undefined, scope: Scope) => TypeReference[] | undefined
): PublicSymbolEntry[] {
  const entries: PublicSymbolEntry[] = [];
  for (const type of facts.types) {
    // A type's base list and constraints are read where the type stands, outside it.
    const outside: Scope = { ...type.docScope, enclosingTypes: type.docScope.enclosingTypes.slice(1) };
    entries.push({
      name:           type.name,
      kind:           type.kind,
      qualifiedName:  type.qualifiedName !== type.name ? type.qualifiedName : undefined,
      location:       { line: type.line, character: type.character },
      documentation:  resolve(type.documentation, type.docScope),
      typeReferences: bind(type.typeReferences.length > 0 ? type.typeReferences : undefined, outside)
    });
    for (const member of type.members) {
      if (!member.published) continue;
      entries.push({
        name:           member.name,
        kind:           member.kind,
        location:       { line: member.line, character: member.character },
        documentation:  resolve(member.documentation, member.docScope),
        typeReferences: bind(member.typeReferences, member.docScope)
      });
    }
    for (const route of type.routes) {
      entries.push({ name: route.name, kind: ROUTE_KIND, location: { line: route.line, character: route.character } });
    }
  }
  return entries.sort((left, right) =>
    (left.location!.line - right.location!.line) ||
    (left.location!.character - right.location!.character) ||
    compareText(left.name, right.name)
  );
}

/**
 * A signature's type references, each bound as the compiler would bind its name from where it is written: to the one
 * type the file's project can see by that name, through the file's `using` directives, its namespaces and its
 * enclosing types (`resolveChain`), linked to the file that declares it; or, where the name finds none or several,
 * left as text. A link is never made by the simple name alone to whatever workspace type bears it: on 2026-12-03 a
 * review found a public parameter of ADO.NET's `CommandType` linked to another namespace's private nested enum.
 */
function boundReferences(references: TypeReference[] | undefined, scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, thisFile: string): TypeReference[] | undefined {
  if (!references) return undefined;
  return references.map((reference) => {
    if (reference.binding) return reference;
    const written = writtenTypeNames.get(reference);
    // A reference copied with a new role (a base list's `implements`) is read from its name as written.
    const records = written ? resolveChain(written.chain, scope, facts, table, narrow, written.arities) : resolveChain(reference.name.split("."), scope, facts, table, narrow);
    const types = new Set(records.map((record) => record.type.qualifiedName));
    if (records.length === 0 || types.size !== 1) return { ...reference, binding: { kind: "bound" as const } };
    // The file's own declaration links within its doc, by name, as the doc's own anchors read.
    if (records.some((record) => record.file === thisFile)) return reference;
    const file = records.map((record) => record.file).sort(compareText)[0];
    return { ...reference, binding: { kind: "import" as const, specifier: file, exportedName: records[0].type.name } };
  });
}

/** A constant's initializer as the compiler folds it: literals and names of constants joined by `+`; null otherwise. */
function constantExpression(node: SyntaxNode | null | undefined): StringPart[] | null {
  if (!node) return null;
  const literal = stringLiteralValue(node);
  if (literal !== undefined) return [{ literal }];
  if (node.type === "parenthesized_expression") return constantExpression(node.namedChildren[0]);
  if (node.type === "binary_expression" && node.children.some((child) => child.type === "+")) {
    const left  = constantExpression(node.childForFieldName("left") ?? node.namedChildren[0]);
    const right = constantExpression(node.childForFieldName("right") ?? node.namedChildren[1]);
    return left && right ? [...left, ...right] : null;
  }
  const chain = identifierChain(node);
  return chain ? [{ chain }] : null;
}

/** How deep a constant may be folded through others: a cycle, which the compiler refuses, ends here and folds to nothing. */
const CONSTANT_DEPTH = 16;

/**
 * A constant's value as the compiler folds it. A one-part name is looked for in the enclosing types from the innermost
 * out, each followed by the types it inherits from; the first type that declares any member of that name decides: its
 * constant's value, or nothing when the member is no constant. A qualified name is looked for in the type it names.
 */
function constantValue(chain: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, depth = 0): string | undefined {
  if (depth > CONSTANT_DEPTH) return undefined;
  const fromType = (record: TypeRecord, name: string): string | null | undefined => {
    const value = record.type.constants.get(name);
    if (value !== undefined) return value;
    const parts = record.type.constantParts.get(name);
    if (parts) {
      const owner = table.facts.get(record.file);
      if (!owner) return null;
      let text = "";
      for (const part of parts) {
        const folded = "literal" in part ? part.literal : constantValue(part.chain, record.type.docScope, owner, table, narrowFor(record.file, table.reach), depth + 1);
        if (folded === undefined) return null;
        text += folded;
      }
      return text;
    }
    return record.type.members.some((member) => member.name === name) ? null : undefined;
  };
  if (chain.length === 1) {
    for (const qualified of scope.enclosingTypes) {
      const records = narrow(table.byQualifiedName.get(qualified) ?? []) ?? [];
      const levels = [records, ...inheritedTypes(records, table).map((name) => narrow(table.byQualifiedName.get(name) ?? []) ?? [])];
      for (const level of levels) {
        for (const record of level) {
          const value = fromType(record, chain[0]);
          if (value === null) return undefined;
          if (value !== undefined) return value;
        }
      }
    }
    return undefined;
  }
  const member = chain[chain.length - 1];
  for (const record of resolveChain(chain.slice(0, -1), scope, facts, table, narrow)) {
    const value = fromType(record, member);
    if (value === null) return undefined;
    if (value !== undefined) return value;
  }
  return undefined;
}

/**
 * The text of a string expression, its names folded through the constants they
 * name. A name that folds to nothing makes the text `unknown`, or undefined
 * when there is no stand-in for it.
 */
function foldString(use: StringUse, facts: FileFacts, table: TypeTable, narrow: Narrow, unknown: string | undefined): string | undefined {
  let text = "";
  for (const part of use.parts) {
    if ("literal" in part) {
      text += part.literal;
      continue;
    }
    const value = part.chain.length > 0 ? constantValue(part.chain, use.scope, facts, table, narrow) : undefined;
    if (value !== undefined) {
      text += value;
    } else if (unknown !== undefined) {
      text += unknown;
    } else {
      return undefined;
    }
  }
  return text;
}

/** A connection name as Entity Framework reads it: `name=X` or a bare name; a whole connection string is not a name. */
function connectionName(value: string): string | undefined {
  const named = /^\s*name\s*=\s*(.+?)\s*$/iu.exec(value);
  if (named) return named[1];
  return value.includes("=") ? undefined : value.trim() || undefined;
}

/** A type's members by name, the first of each name, as a search of the list in order would find it. */
const membersCache = new WeakMap<DeclaredType, Map<string, DeclaredMember>>();
function membersByName(type: DeclaredType): Map<string, DeclaredMember> {
  let members = membersCache.get(type);
  if (!members) {
    members = new Map();
    for (const member of type.members) if (!members.has(member.name)) members.set(member.name, member);
    membersCache.set(type, members);
  }
  return members;
}

function isWorkspaceNamespace(namespace: string, table: TypeTable): boolean {
  return table.namespacePrefixes.has(namespace);
}

function toDependencies(
  facts: FileFacts,
  thisFile: string,
  content: string,
  table: TypeTable,
  reach: ProjectReach,
  fileIndex: WorkspaceFileIndex | undefined,
  symbolIndex: WorkspaceSymbolIndex | undefined
): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const narrow   = narrowFor(thisFile, reach);
  const seen     = withProjectUsings(facts, thisFile, table, reach);
  const noticed  = new Map<string, SourceNotice>();
  const byTarget = new Map<string, Set<string>>();
  const link = (file: string, symbol?: string) => {
    const symbols = byTarget.get(file) ?? new Set<string>();
    if (symbol) symbols.add(symbol);
    byTarget.set(file, symbols);
  };

  for (const use of facts.nameUses) {
    const outcome: SearchOutcome = {};
    const records = resolveChain(use.chain, use.scope, seen, table, narrow, use.arities, outcome);
    if (records.length === 0 && (outcome.ambiguous || outcome.outside)) {
      const reason = outcome.ambiguous ? TYPE_NAME_REASONS.ambiguous : TYPE_NAME_REASONS.outside;
      // The generator names the file before each subject, so the subject is the name as written.
      noticed.set(`${reason}\u0000${use.chain.join(".")}`, { reason, subject: use.chain.join(".") });
    }
    if (records.length === 0 || records.some((record) => record.file === thisFile)) continue;
    for (const record of records) link(record.file, record.type.name);
  }

  for (const use of facts.peerMemberUses) {
    const enclosing = use.scope.enclosingTypes[0];
    const own       = facts.types.find((type) => type.qualifiedName === enclosing);
    if (!enclosing || (own && membersByName(own).has(use.chain[0]))) continue;
    for (const peer of table.byQualifiedName.get(enclosing) ?? []) {
      // The halves of a partial type are compiled together, so a peer lies in this file's own project.
      if (peer.file === thisFile || reach.projectOf(peer.file) !== reach.projectOf(thisFile)) continue;
      const member = membersByName(peer.type).get(use.chain[0]);
      if (member) link(peer.file, member.published ? member.name : undefined);
    }
  }

  const configReferences: ConfigReference[] = [];
  for (const use of facts.configUses) {
    const folded = foldString(use, seen, table, narrow, undefined);
    const name   = folded === undefined ? undefined : use.kind === "connectionString" ? connectionName(folded) : folded;
    if (name) configReferences.push({ kind: use.kind, name });
  }

  const fileScope: Scope = { namespace: "", enclosingTypes: [], partial: false };
  const resolveType = (typeName: string): ResolvedTypeTarget[] => {
    const scopes: Scope[] = [fileScope, ...Array.from(facts.namespaces).map((namespace) => ({ namespace, enclosingTypes: [], partial: false }))];
    const targets = new Map<string, ResolvedTypeTarget>();
    for (const scope of scopes) {
      // A type named in a string is loaded by reflection, from whatever assembly is loaded, not bound by the compiler.
      for (const record of resolveChain(typeName.split("."), scope, seen, table, WHOLE_WORKSPACE)) {
        if (record.file !== thisFile) targets.set(record.file, { file: record.file, name: record.type.name });
      }
    }
    return Array.from(targets.values());
  };

  // The patterns run over the text with its comments written over, so that a commented-out key, type or job is not read.
  const dynamic = extractDynamicDependencies({ content: writtenOver(content, facts.comments), thisFile, fileIndex, configReferences, resolveType });
  for (const entry of dynamic) {
    if (!entry.resolvedPath) continue;
    link(entry.resolvedPath);
    for (const symbol of entry.symbols) link(entry.resolvedPath, symbol);
  }

  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const }));

  dependencies.push(...contractDependencies(seen, thisFile, table, narrow, fileIndex, symbolIndex));

  const external = facts.usings
    .filter((namespace) => namespace !== "System" && !namespace.startsWith("System.") && !isWorkspaceNamespace(namespace, table))
    .sort();
  for (const namespace of new Set(external)) {
    dependencies.push({ specifier: namespace, symbols: [], kind: "import" });
  }

  return { dependencies, notices: Array.from(noticed.values()) };
}

/**
 * True when a type name, read from where it is written, finds a workspace type, or several so that the compiler would
 * refuse it: the name is then not the .NET Framework's of that name (`SqlCommand`, `CommandType`, `SqlHelper`), and a
 * rule that leans on it draws nothing.
 */
function namesWorkspaceType(name: string, scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow): boolean {
  const outcome: SearchOutcome = {};
  return resolveChain([name], scope, facts, table, narrow, undefined, outcome).length > 0 || outcome.ambiguous === true;
}

/** A method a call reaches, with the type record that declares it. */
interface CalledMethod {
  record: TypeRecord;
  member: DeclaredMember;
}

/**
 * The method a call with no receiver but `this` or `base` reaches, as the reader can know it without inferring any
 * variable's type: among the methods of that name its own type declares (every partial half its project sees), else
 * the nearest type it inherits from that declares one, the one that takes that many arguments; with `base.`, the
 * search starts above the type's own level. Undefined when there is none, or more than one, at that level: an
 * overload the reader cannot tell apart is not guessed.
 */
function calledMethod(method: string, argCount: number, viaBase: boolean, scope: Scope, table: TypeTable, narrow: Narrow): CalledMethod | undefined {
  const own = scope.enclosingTypes[0];
  if (own === undefined) return undefined;
  const records = narrow(table.byQualifiedName.get(own) ?? []) ?? [];
  const inherited = inheritedTypes(records, table).map((name) => narrow(table.byQualifiedName.get(name) ?? []) ?? []);
  const levels: TypeRecord[][] = viaBase ? inherited : [records, ...inherited];
  for (const level of levels) {
    const named = level.flatMap((record) => record.type.members.filter((member) => member.name === method && member.kind === "method").map((member) => ({ record, member })));
    if (named.length === 0) continue;
    const fitting = named.filter(({ member }) => member.procedures !== undefined && member.procedures.required <= argCount && argCount <= member.procedures.count);
    return fitting.length === 1 ? fitting[0] : undefined;
  }
  return undefined;
}

/**
 * The names this file's calls hand a method of the workspace as a stored procedure's: where the method's own body sets
 * a command's type from one parameter and its text from another (`ProcedureParameters.typedText`), and the call gives
 * `CommandType.StoredProcedure` at the first and a name at the second, each argument placed by position or by name.
 */
function procedureCallNames(facts: FileFacts, table: TypeTable, narrow: Narrow): ProcedureUse[] {
  const uses: ProcedureUse[] = [];
  for (const call of facts.procedureCalls) {
    const target = calledMethod(call.method, call.args.length, call.viaBase, call.scope, table, narrow);
    const procedures = target?.member.procedures;
    if (!procedures || procedures.typedText.length === 0) continue;
    const placed = placedArguments(call.args, procedures.names);
    if (!placed) continue;
    // The helper's command type is read where the helper is written.
    const helperFacts = table.facts.get(target.record.file);
    if (!helperFacts) continue;
    const seenThere = withProjectUsings(helperFacts, target.record.file, table, table.reach);
    if (procedures.leans.some((name) => namesWorkspaceType(name, target.member.docScope, seenThere, table, narrowFor(target.record.file, table.reach)))) continue;
    for (const [type, text] of procedures.typedText) {
      const parts = placed.get(text)?.parts;
      if (placed.get(type)?.procedureType && parts) uses.push({ parts, scope: call.scope, leans: ["CommandType"] });
    }
  }
  return uses;
}

/**
 * The edges observed from a contract: the routes this file calls, the
 * procedures and tables it names, each matched to the file that serves it, or
 * kept by name when nothing in the workspace does.
 */
function contractDependencies(
  facts: FileFacts,
  thisFile: string,
  table: TypeTable,
  narrow: Narrow,
  fileIndex: WorkspaceFileIndex | undefined,
  symbolIndex: WorkspaceSymbolIndex | undefined
): DependencyEntry[] {
  const byTarget = new Map<string, Set<string>>();
  const unresolved = new Set<string>();
  const link = (file: string, symbol: string) => {
    if (file === thisFile) return;
    const symbols = byTarget.get(file) ?? new Set<string>();
    symbols.add(symbol);
    byTarget.set(file, symbols);
  };

  for (const use of facts.routeUses) {
    const url = foldString(use, facts, table, narrow, "{}");
    if (url === undefined) continue;
    const segments = routeSegments(url);
    if (segments.length === 0) continue;
    const servers = symbolIndex ? chooseServers(matchRoute({ method: use.method, segments }, symbolIndex), thisFile, fileIndex, false) : [];
    if (servers.length === 0) {
      if (!/\.[a-z0-9]{1,5}$/iu.test(segments[segments.length - 1])) unresolved.add(routeSymbolName(use.method, url));
      continue;
    }
    for (const server of servers) link(server.location.sourcePath, server.name);
  }

  const objects: Array<{ name: SqlObjectName; raw: string }> = [];
  for (const use of facts.sqlUses) {
    const text = foldString(use, facts, table, narrow, undefined);
    if (text === undefined) continue;
    for (const reference of sqlReferences(text)) {
      objects.push({ name: reference.name, raw: reference.raw });
    }
  }
  for (const use of facts.tableUses) {
    const text = foldString(use, facts, table, narrow, undefined);
    if (text) objects.push({ name: sqlObjectName(text), raw: text });
  }
  // A name the syntax makes a stored procedure's binds to a procedure alone, never to a table or view of that name.
  for (const use of [...facts.procedureUses, ...procedureCallNames(facts, table, narrow)]) {
    // A type name the rule leans on that finds a workspace type from where it is written is the workspace's, not the
    // data providers': nothing is drawn, not even a name.
    if (use.leans.some((name) => namesWorkspaceType(name, use.scope, facts, table, narrow))) continue;
    const text = foldString(use, facts, table, narrow, undefined)?.trim();
    if (!text || !PROCEDURE_NAME.test(text)) continue;
    const name     = sqlObjectName(text);
    const declared = bindSqlName({ name }, symbolIndex ? matchSqlObject(name, symbolIndex).filter((object) => object.location.kind === "procedure") : []);
    if (declared.length === 0) {
      unresolved.add(text);
      continue;
    }
    for (const target of declared) link(target.location.sourcePath, target.name);
  }
  for (const object of objects) {
    // A name in a C# string is no module's, so a one-part name binds as a loose script's does: to `dbo`'s object.
    const declared = bindSqlName({ name: object.name }, symbolIndex ? matchSqlObject(object.name, symbolIndex) : []);
    if (declared.length === 0) {
      unresolved.add(object.raw);
      continue;
    }
    for (const target of declared) link(target.location.sourcePath, target.name);
  }

  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const, basis: "contract" as const }));
  for (const name of Array.from(unresolved).sort()) {
    dependencies.push({ specifier: name, symbols: [], kind: "import", basis: "contract" });
  }
  return dependencies;
}

/** The workspace files that declare a qualified type name, for adapters of other file kinds. */
export async function resolveWorkspaceTypes(
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined,
  qualifiedName: string
): Promise<ResolvedTypeTarget[]> {
  beginRun(fileIndex);
  const table = await typeTable(workspaceRoot, fileIndex);
  return (table.byQualifiedName.get(qualifiedName) ?? []).map((record) => ({ file: record.file, name: record.type.name }));
}

/** Language adapter for C# (`.cs`): tree-sitter symbols and compiler-style name resolution across the workspace. */
export const csharpAdapter: LanguageAdapter = {
  id:         "csharp",
  extensions: [".cs"],
  async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    const facts    = await fileFacts(absolutePath, fileIndex);
    const table    = await typeTable(workspaceRoot, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    // The text the syntax tree was read from, its comments' places counted in it.
    const content  = withoutFalseSections(await readSourceText(absolutePath, fileIndex));
    const reach    = await projectReach(workspaceRoot, fileIndex);
    // `resolved.notices` says why each type name left unlinked has no link, for the run to count at its end.
    const resolved = toDependencies(facts, thisFile, content, table, reach, fileIndex, symbolIndex);
    // A documentation reference is resolved as a name in code is, from the file with what its project sees.
    const seen     = withProjectUsings(facts, thisFile, table, reach);
    const narrow   = narrowFor(thisFile, reach);
    const result: SourceAnalysisResult = {
      symbols:      toSymbols(facts, (documentation, scope) => withTargets(documentation, scope, seen, table, narrow), (references, scope) => boundReferences(references, scope, seen, table, narrow, thisFile)),
      dependencies: resolved.dependencies
    };
    if (facts.program) result.program = facts.program;
    if (resolved.notices.length > 0) result.notices = resolved.notices;
    return result;
  }
};
