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
 * SQL string or a `Table` attribute, and a data context's connection name are
 * matched, through the workspace symbol index, to the file that serves them;
 * those edges are observed from a contract, and the ones nothing serves stay
 * as the opening's name. A string of SQL with a verb names what its own text
 * holds, read by the function the PowerShell reader shares
 * (`sqlStringObjects`), and a name its holes touch is no name. One name is
 * read, and only there: inside a string of SQL, a constant the same class
 * declares is read with its value (`ownConstantValue`; a single identifier, a
 * `const string` the innermost enclosing type's own body declares, and
 * nothing else in the file declaring that identifier). A configuration key, a
 * route and a `Table` attribute are read from their own text. Otherwise a
 * line is drawn for what a plain string of the file's own names. A string constant whose whole value is a setting or connection
 * string the scan declares is that key where the constant is declared, as a
 * procedure's name in a constant is.
 *
 * The by-name rule, in one sentence a colleague can write their code toward:
 * a C# file is joined to a stored procedure when the procedure's name stands
 * as a plain string where a command's text is set, or is the whole value of a
 * string constant (`procedureNamePlaces`). Its claim is of the text, not of
 * the run: "this file holds that procedure's name there". No constant is
 * folded into it, no use followed, no name resolved; a string that names no
 * procedure, or several, draws nothing and keeps no name. Rules that proved a
 * call from the syntax were taken out on 2026-12-03 after two independent
 * reviews (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
 * csharp-to-procedures/README.md, sections 11 and 12). A signature's type, a
 * base's among them, links only to the one type its name as written finds
 * from where it is written, else stays text.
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
  SQL_STRING_VERB,
  bindSqlName,
  chooseServers,
  expandRouteTemplate,
  matchRoute,
  matchSqlObject,
  parseRouteSymbol,
  routeSegments,
  routeShapesOverlap,
  routeSymbolName,
  sqlObjectName,
  sqlStringObjects,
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
  /** An attribute route's path as its templates write it, its inline constraints and optional marks kept. */
  template?: string;
}

/** An action Web API 2's convention routes may select: its name in a URL, the HTTP methods it answers, the route values it requires (`uriParameters`), and where its method is declared. */
interface ConventionAction {
  name:      string;
  verbs:     string[];
  required:  string[];
  line:      number;
  character: number;
}

/**
 * A registration in a project's route table, read from its own text (`MapHttpRoute`, `MapRoute`, `MapPageRoute`,
 * `IgnoreRoute`): its template when a plain string writes it, the parameters its defaults give a value, in lower case
 * (undefined when the defaults are not an object of plain members: any trailing parameter may then be left off), and,
 * for a Web API 2 convention route whose text settles what it serves (`httpRouteTemplate`), the parameters it makes
 * optional. Every registration may take a URL before another, so each is a shape that may shadow another's.
 */
interface HttpRouteTemplate {
  template?:   string;
  defaulted?:  Set<string>;
  convention?: { optional: Set<string> };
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
  /** True for a controller: named so, or derived from one, or given a route prefix. */
  isController:    boolean;
  /** The template a `RoutePrefix` attribute puts before the route of each action that has a `Route` of its own. */
  routePrefix?:    string;
  /** The template a class-level `Route` attribute gives each action, joined before an action's own as ASP.NET Core joins them; null when it is not a plain string. */
  classRoute?:     string | null;
  routes:          DeclaredRoute[];
  /** The prefix MVC 5's `RouteArea` puts before the `RoutePrefix`; null when it is not a plain string. */
  areaPrefix?:     string | null;
  /** Whose attribute routing its routes follow (`frameworkOf`). */
  framework?:      "webapi" | "mvc5" | "core";
  /**
   * Set for a class Web API 2 takes for a controller of convention routing: public, not abstract or static, named
   * `…Controller` (in any case), with `ApiController` written as its base. Its actions are the public methods it
   * declares that no attribute routes (`webApiActions`).
   */
  webApi?:         { controller: string; actions: ConventionAction[] };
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
  /** The Web API 2 convention routes the file registers (`httpRouteTemplate`). */
  httpRoutes:     HttpRouteTemplate[];
  /** String expressions that read like SQL: they may name procedures and tables. */
  sqlUses:        StringUse[];
  /** Tables named by `Table` attributes, schema first when given. */
  tableUses:      StringUse[];
  /** The program's entry point: top-level statements, or a static `Main`. Top-level statements are the entry even beside a `Main`, as they are to the compiler. */
  program?:       ProgramEntry;
  /** Where the file's comments lie (`rangesOf`), so that the patterns of `csharp.dependencies` read the text with them written over. */
  comments:       number[];
  /** The plain strings that may be a stored procedure's name, by the by-name rule (`procedureNamePlaces`). */
  procedureNames: string[];
  /** The whole literal value of each string constant the file declares, for the configuration keys among them. */
  constantStrings: string[];
  /** Each type's own `const string`s of whole literal value, by its qualified name; null where two types of that name share the file. */
  ownConstants:   Map<string, { partial: boolean; constants: Map<string, string> } | null>;
  /** How many times the file declares each identifier, of any kind, anywhere: a name declared once is read with its value. */
  declarations:   Map<string, number>;
}

// Maps, not object literals: a name the code writes, such as `[constructor]` or `http.toString(…)`, must not be found
// through a prototype (the route reader threw on `$.hasOwnProperty(…)` in bootstrap.js on 2026-12-04).
const HTTP_VERB_ATTRIBUTES: ReadonlyMap<string, string> = new Map([
  ["HttpGet", "GET"], ["HttpPost", "POST"], ["HttpPut", "PUT"], ["HttpDelete", "DELETE"], ["HttpPatch", "PATCH"], ["HttpHead", "HEAD"], ["HttpOptions", "OPTIONS"]
]);

const HTTP_CLIENT_METHODS: ReadonlyMap<string, string> = new Map([
  ["GetAsync", "GET"], ["GetStringAsync", "GET"], ["GetStreamAsync", "GET"], ["GetByteArrayAsync", "GET"], ["GetFromJsonAsync", "GET"],
  ["PostAsync", "POST"], ["PostAsJsonAsync", "POST"], ["PostAsXmlAsync", "POST"],
  ["PutAsync", "PUT"], ["PutAsJsonAsync", "PUT"], ["PutAsXmlAsync", "PUT"],
  ["PatchAsync", "PATCH"], ["PatchAsJsonAsync", "PATCH"],
  ["DeleteAsync", "DELETE"], ["DeleteFromJsonAsync", "DELETE"]
]);

const CONTROLLER_BASES = new Set(["ApiController", "Controller", "ControllerBase"]);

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
// The by-name rule: a stored procedure's name standing as a plain string
// ---------------------------------------------------------------------------

/** A stored procedure's name as written: one or two parts, each a plain or bracketed identifier, and nothing else. */
const PROCEDURE_NAME = /^(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)(?:\s*\.\s*(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*))?$/u;
/** `CommandType.StoredProcedure`, written short or qualified. */
const STORED_PROCEDURE_TYPE = /^(?:global::)?(?:System\.Data\.)?CommandType\.StoredProcedure$/u;
/** A type member, whose body is where a command's text and type are read together. */
const TYPE_MEMBERS: ReadonlySet<string> = new Set(["method_declaration", "constructor_declaration", "destructor_declaration", "operator_declaration", "conversion_operator_declaration", "property_declaration", "indexer_declaration", "event_declaration"]);

/** A string literal's value, whole: regular, verbatim or raw; undefined for anything else, an interpolation among them. */
function wholeLiteral(node: SyntaxNode | null | undefined): string | undefined {
  if (node?.type !== "raw_string_literal") return stringLiteralValue(node);
  const match = /^("{3,})([\s\S]*?)\1$/u.exec(node.text);
  if (!match) return undefined;
  if (!match[2].includes("\n")) return match[2];
  // A raw string over several lines drops its first and last line breaks and the closing line's indentation from each line.
  const lines  = match[2].split(/\r?\n/u);
  const indent = lines[lines.length - 1];
  return lines.slice(1, -1).map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line)).join("\n");
}

/** The value an argument gives, its name (`name: value`) and modifiers left off. */
function argumentValue(argument: SyntaxNode): SyntaxNode | null {
  const named = argument.childForFieldName("name");
  return argument.namedChildren.filter((child) => !(named && child.equals(named)) && child.type !== "modifier").pop() ?? null;
}

/**
 * The strings a file holds that may be a stored procedure's name, by what the text literally holds and nothing else:
 * no constant folded, no use followed, no name resolved. A string literal, whole, standing where a command's text is set
 * (the first argument of `new …Command(…)` or `new …DataAdapter(…)`, the value given to `CommandText`, or the argument
 * written right after `CommandType.StoredProcedure`) in a member whose body writes `CommandType.StoredProcedure`; or the
 * whole literal value of a string constant (`const string`, a field or a local, or a `static readonly string` field),
 * wherever it is declared. Whether a string is a procedure's name is the scan's to say (`contractDependencies`).
 */
function procedureNamePlaces(root: SyntaxNode): { names: string[]; constants: string[] } {
  const names: string[] = [];
  const constants: string[] = [];
  const take = (node: SyntaxNode | null | undefined): void => {
    const value = wholeLiteral(node);
    if (value !== undefined) names.push(value);
  };
  const writesStoredProcedure = (node: SyntaxNode): boolean =>
    (node.type === "member_access_expression" && STORED_PROCEDURE_TYPE.test(node.text.replace(/\s+/gu, ""))) || node.namedChildren.some(writesStoredProcedure);
  const commandTexts = (node: SyntaxNode): void => {
    if (node.type === "object_creation_expression") {
      const type = identifierChain(node.childForFieldName("type"))?.at(-1);
      const first = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
      if (type && /(?:Command|DataAdapter)$/u.test(type) && first) take(argumentValue(first));
    } else if (node.type === "assignment_expression" && node.children.some((child) => child.type === "=")) {
      const left = node.childForFieldName("left");
      const name = left?.type === "identifier" ? left.text : left?.type === "member_access_expression" ? left.childForFieldName("name")?.text : undefined;
      if (name === "CommandText") take(node.childForFieldName("right"));
    } else if (node.type === "argument_list") {
      const values = node.namedChildren.filter((child) => child.type === "argument").map(argumentValue);
      values.forEach((value, index) => {
        if (value && STORED_PROCEDURE_TYPE.test(value.text.replace(/\s+/gu, ""))) take(values[index + 1]);
      });
    }
    for (const child of node.namedChildren) commandTexts(child);
  };
  const visit = (node: SyntaxNode): void => {
    if (TYPE_MEMBERS.has(node.type) && writesStoredProcedure(node)) commandTexts(node);
    if (node.type === "field_declaration" || node.type === "local_declaration_statement") {
      const modifiers = node.children.filter((child) => child.type === "modifier" || child.type === "const").map((child) => child.text);
      const constant  = modifiers.includes("const") || (node.type === "field_declaration" && modifiers.includes("static") && modifiers.includes("readonly"));
      const declaration = node.namedChildren.find((child) => child.type === "variable_declaration");
      const type = declaration?.childForFieldName("type")?.text.replace(/\s+/gu, "");
      if (constant && (type === "string" || type === "String" || type === "System.String")) {
        for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
          const value = declarator.namedChildren.find((child) => child.type !== "identifier");
          const constant = wholeLiteral(value?.type === "equals_value_clause" ? value.namedChildren[0] : value);
          if (constant !== undefined) { names.push(constant); constants.push(constant); }
        }
      }
    }
    // Inside a member only its local constants are read further: its command texts were read above, once.
    for (const child of node.namedChildren) (TYPE_MEMBERS.has(node.type) ? localConstants : visit)(child);
  };
  const localConstants = (node: SyntaxNode): void => {
    if (node.type === "local_declaration_statement") visit(node);
    else for (const child of node.namedChildren) localConstants(child);
  };
  visit(root);
  return { names, constants };
}

/** The single string literal an attribute argument holds, if that is what it is. */
function literalOf(node: SyntaxNode | undefined): string | undefined {
  return node ? stringLiteralValue(node) : undefined;
}

/**
 * A class Web API 2's default type resolver takes for a controller, as its declaration writes it: a public class, not
 * abstract, static or generic, named `…Controller` in any case and longer than that, whose base is written
 * `ApiController` (or `System.Web.Http.ApiController`). A class deriving through a base of the project's own is not
 * read: the base's name would have to be followed.
 */
function isWebApiController(type: DeclaredType, modifiers: ReadonlySet<string>): boolean {
  // A partial class's other part may make it abstract, or not public; a nested one's enclosing type may hide it.
  if (type.kind !== "class" || type.arity > 0 || !modifiers.has("public") || modifiers.has("abstract") || modifiers.has("static") || modifiers.has("partial")) return false;
  if (type.name.length <= "controller".length || !type.name.toLowerCase().endsWith("controller")) return false;
  const base = type.bases[0];
  const written = base?.chain.join(".");
  return (written === "ApiController" || written === "System.Web.Http.ApiController") && (base.arities ?? []).every((arity) => arity === 0);
}

const ROUTE_PARAMETER_OPTIONAL = /^(?:global::)?(?:System\.Web\.Http\.)?RouteParameter\.Optional$/u;

/**
 * A Web API 2 convention route as `config.Routes.MapHttpRoute(name, routeTemplate, defaults)` registers it, read only
 * where its text settles what it serves: the template a plain string holding `{controller}`; the defaults absent,
 * `null`, or an anonymous object each of whose members is a parameter set to `RouteParameter.Optional`; and no
 * constraints or handler but `null`. A default that names a controller or an action, a constraint, a handler, or a
 * template built at run time is not read, and the route serves nothing the docs can see.
 */
/** A call's arguments, the positional ones in order and the named ones by name. */
function callArguments(call: SyntaxNode): { positional: SyntaxNode[]; named: Map<string, SyntaxNode> } | undefined {
  const positional: SyntaxNode[] = [];
  const named = new Map<string, SyntaxNode>();
  for (const argument of call.childForFieldName("arguments")?.namedChildren ?? []) {
    if (argument.type !== "argument") continue;
    const expression = argument.namedChildren[argument.namedChildren.length - 1];
    const label = argument.namedChildren.find((child) => child.type === "name_colon");
    if (!expression || expression === label) return undefined;
    if (label) named.set(label.text.replace(/\s*:$/u, "").trim(), expression);
    else positional.push(expression);
  }
  return { positional, named };
}

/** The members of a route's defaults written as `new { a = x, b = y }`, each name in lower case with its value; undefined for any other expression. */
function defaultMembers(defaults: SyntaxNode): Map<string, SyntaxNode> | undefined {
  if (defaults.type !== "anonymous_object_creation_expression") return undefined;
  // The grammar writes a member as its name, `=` and its value; a member with no `=` (`new { id }`) takes its value from a name.
  const members = new Map<string, SyntaxNode>();
  let pending: string | undefined;
  const children = defaults.children;
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (!child.isNamed) continue;
    if (child.type === "identifier" && children[index + 1]?.type === "=") {
      pending = child.text.toLowerCase();
      index += 1;
      continue;
    }
    if (pending === undefined) return undefined;
    members.set(pending, child);
    pending = undefined;
  }
  return pending === undefined ? members : undefined;
}

/** Each route-table registration a call makes, by its method's name: where its template and defaults stand. */
const ROUTE_REGISTRATIONS: ReadonlyMap<string, { template: [string, number]; defaults?: [string, number] }> = new Map([
  ["MapHttpRoute", { template: ["routeTemplate", 1], defaults: ["defaults", 2] }],
  ["MapRoute",     { template: ["url", 1], defaults: ["defaults", 2] }],
  ["MapPageRoute", { template: ["routeUrl", 1] }],
  ["IgnoreRoute",  { template: ["url", 0] }]
]);

/**
 * A registration in a project's route table, as `HttpRouteTemplate` holds it. Of a `MapHttpRoute`, the convention
 * route read where its text settles what it serves: the template a plain string holding `{controller}` as a whole
 * segment and no parameter with an inline constraint, default or optional mark (Web API 2's convention routes read none
 * of them: `api/{controller}/{id:int}` answers nothing); the defaults absent, `null`, or an anonymous object each of
 * whose members is a parameter set to `RouteParameter.Optional`; and no constraints or handler but `null`. A default
 * that names a controller or an action, a constraint, a handler, or a template built at run time is not read, and the
 * route serves nothing the docs can see.
 */
function routeRegistration(call: SyntaxNode, method: string): HttpRouteTemplate | undefined {
  const shape = ROUTE_REGISTRATIONS.get(method);
  const args = shape ? callArguments(call) : undefined;
  if (!shape || !args) return shape ? {} : undefined;
  const { positional, named } = args;
  const at = ([name, index]: [string, number]): SyntaxNode | undefined => named.get(name) ?? (named.size === 0 || index < positional.length ? positional[index] : undefined);
  const template = stringLiteralValue(at(shape.template));
  if (template === undefined) return {};
  const defaultsNode = shape.defaults ? at(shape.defaults) : undefined;
  const members = defaultsNode && defaultsNode.type !== "null_literal" ? defaultMembers(defaultsNode) : new Map<string, SyntaxNode>();
  const registration: HttpRouteTemplate = { template, ...(shape.defaults && members ? { defaulted: new Set(members.keys()) } : {}) };
  if (method !== "MapHttpRoute" || !members || !/(?:^|\/)\{controller\}(?:\/|$)/iu.test(template) || /\{[^{}]*[:=?][^{}]*\}/u.test(template)) return registration;
  for (const [name, value] of named) if (name !== "name" && name !== "routeTemplate" && name !== "defaults" && value.type !== "null_literal") return registration;
  for (const value of positional.slice(3)) if (value.type !== "null_literal") return registration;
  for (const [name, value] of members) {
    if (name === "controller" || name === "action" || !ROUTE_PARAMETER_OPTIONAL.test(value.text.replace(/\s+/gu, ""))) return registration;
  }
  return { ...registration, convention: { optional: new Set(members.keys()) } };
}

/** The types Web API 2 binds from the URI by default (`TypeHelper.CanConvertFromString`), as C# writes them. */
const URI_BOUND_TYPES: ReadonlySet<string> = new Set([
  "bool", "byte", "sbyte", "char", "decimal", "double", "float", "int", "uint", "long", "ulong", "short", "ushort", "string",
  "Boolean", "Byte", "SByte", "Char", "Decimal", "Double", "Single", "Int16", "Int32", "Int64", "UInt16", "UInt32", "UInt64", "String",
  "Guid", "DateTime", "DateTimeOffset", "TimeSpan", "Uri"
]);

/** Types Web API 2 never binds from the URI by default, as C# writes them: they come from the body, or from the request. */
const BODY_BOUND_TYPES: ReadonlySet<string> = new Set(["object", "dynamic", "HttpRequestMessage", "CancellationToken", "JObject", "JToken", "JArray"]);
const BODY_BOUND_GENERICS = /^(?:List|IList|IEnumerable|ICollection|IReadOnlyList|IReadOnlyCollection|Collection|Dictionary|IDictionary|IReadOnlyDictionary|HashSet|ISet)<.*>$/u;

/**
 * The route values an action needs before Web API 2 will select it (`ApiControllerActionSelector`): the name of each
 * parameter of a simple type with no default value and no `[FromBody]`. A request
 * whose route gives none of a needed value does not reach the action (measured: `[HttpPut] Update(string item)` answers
 * no `PUT api/Shelves`). Undefined when a parameter's type is one the text cannot settle, a type of the project's own,
 * which may be an enum or carry a converter from text: the action is not read.
 */
function uriParameters(parameterList: SyntaxNode | null): string[] | undefined {
  const required: string[] = [];
  for (const parameter of parameterList?.namedChildren ?? []) {
    if (parameter.type !== "parameter") continue;
    const name = parameter.childForFieldName("name")?.text;
    const type = parameter.childForFieldName("type")?.text.replace(/\s+/gu, "").replace(/^global::/u, "");
    if (!name || !type) return undefined;
    // A default value: the grammar writes `=` and the value as the parameter's own children.
    if (parameter.children.some((child) => child.type === "=" || child.type === "equals_value_clause")) continue;
    // `[FromBody]` takes a value from the body; `[FromUri]` and `[ModelBinder]` on a simple type still need it from the
    // URI (measured: `Get([FromUri] int id)` answers no `GET api/FromUri`).
    if (attributesOf(parameter).some((attribute) => attribute.name === "FromBody")) continue;
    const written = type.replace(/^(?:System\.)+/u, "");
    const simple = written.replace(/\?$/u, "").replace(/^Nullable<(.*)>$/u, "$1").replace(/^(?:System\.)+/u, "");
    if (URI_BOUND_TYPES.has(simple)) required.push(name.toLowerCase());
    else if (!(BODY_BOUND_TYPES.has(written) || written.endsWith("[]") || BODY_BOUND_GENERICS.test(written))) return undefined;
  }
  return required;
}

/**
 * Whose attribute routing a controller's attributes follow, as its text says: ASP.NET Web API 2's for a class whose
 * base is written `ApiController` or a file that opens `System.Web.Http`; MVC 5's for a file that opens
 * `System.Web.Mvc` or a class with a `RoutePrefix`, which only the .NET Framework's two have; ASP.NET Core's otherwise.
 */
function frameworkOf(type: DeclaredType, usings: readonly string[]): "webapi" | "mvc5" | "core" {
  const base = type.bases[0]?.chain.join(".");
  if (base === "ApiController" || base === "System.Web.Http.ApiController" || usings.includes("System.Web.Http")) return "webapi";
  if (usings.includes("System.Web.Mvc") || type.routePrefix !== undefined || type.areaPrefix !== undefined) return "mvc5";
  return "core";
}

/** The HTTP methods Web API 2 lets an action answer by its name when no attribute says (`ReflectedHttpActionDescriptor`): the one its name starts with, in any case, else POST. */
function webApiVerbsByName(methodName: string): string[] {
  const upper = methodName.toUpperCase();
  const verb = ["GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS", "PATCH"].find((candidate) => upper.startsWith(candidate));
  return [verb ?? "POST"];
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
        name:      child.childForFieldName("name")?.text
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
    // The base keeps the name as written, whole and with its type arguments' count, so that it is bound as a parameter
    // written with the same words is: `Other.Ns.A` by its qualifier, `V<T>` apart from a non-generic `V`.
    const reference: TypeReference = { name: outer.name, role };
    const written = writtenTypeNames.get(outer);
    if (written) writtenTypeNames.set(reference, written);
    references.push(reference);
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
    httpRoutes:     [],
    sqlUses:        [],
    tableUses:      [],
    comments:       [],
    procedureNames: [],
    constantStrings: [],
    ownConstants:    new Map(),
    declarations:    new Map()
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

  /**
   * The `const string`s of whole literal value a type's own body declares, for the one place the reader reads a name
   * (`ownConstantValue`). Two types of one qualified name in the file (`Ledger` and `Ledger<T>`) are not told apart
   * there, so neither's constants are read; the halves of one partial type are one body.
   */
  private recordOwnConstants(node: SyntaxNode, qualifiedName: string, partial: boolean): void {
    const known = this.facts.ownConstants.get(qualifiedName);
    if (known !== undefined && !(partial && known?.partial)) {
      this.facts.ownConstants.set(qualifiedName, null);
      return;
    }
    const constants = known?.constants ?? new Map<string, string>();
    for (const field of node.childForFieldName("body")?.namedChildren.filter((child) => child.type === "field_declaration") ?? []) {
      if (!modifiersOf(field).has("const")) continue;
      const declaration = field.namedChildren.find((child) => child.type === "variable_declaration");
      const type = declaration?.childForFieldName("type")?.text.replace(/\s+/gu, "");
      if (type !== "string" && type !== "String" && type !== "System.String") continue;
      for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
        const name  = declarator.childForFieldName("name")?.text;
        const value = declarator.namedChildren.find((child) => child.type !== "identifier");
        const text  = stringLiteralValue(value?.type === "equals_value_clause" ? value.namedChildren[0] : value);
        if (name && text !== undefined) constants.set(name, text);
      }
    }
    this.facts.ownConstants.set(qualifiedName, { partial, constants });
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
      isController:   /Controller$/u.test(nameNode.text),
      routes:         [],
      docScope:       scope
    };
    const inner: Scope = { namespace: scope.namespace, enclosingTypes: [qualifiedName, ...scope.enclosingTypes], partial: declared.partial };
    declared.docScope = inner;
    this.recordOwnConstants(node, qualifiedName, declared.partial);

    for (const attribute of attributesOf(node)) {
      if (attribute.name === "RoutePrefix" || attribute.name === "Route") {
        const template = attribute.positional.length === 0 ? "" : literalOf(attribute.positional[0]);
        const written  = template?.replace(/\[controller\]/giu, nameNode.text.replace(/Controller$/u, ""));
        if (attribute.name === "Route") {
          declared.classRoute = written ?? null;
          declared.isController = true;
        } else if (written !== undefined) {
          declared.routePrefix = written;
          declared.isController = true;
        }
      } else if (attribute.name === "RouteArea") {
        // MVC 5 puts an area's prefix, its name unless `AreaPrefix` says otherwise, before the `RoutePrefix`.
        const area = attribute.named.has("AreaPrefix") ? literalOf(attribute.named.get("AreaPrefix")) : attribute.positional.length === 0 ? "" : literalOf(attribute.positional[0]);
        declared.areaPrefix = area ?? null;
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
          if (isWebApiController(declared, modifiers) && scope.enclosingTypes.length === 0 && !this.facts.usings.includes("System.Web.Mvc")) {
            declared.webApi = { controller: declared.name.slice(0, -"controller".length), actions: [] };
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
          declared.framework = frameworkOf(declared, this.facts.usings);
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
        if (nameNode && published) this.recordRoutes(node, nameNode, owner, modifiers, typeParameters.length > 0);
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
   * The routes an action serves by attribute: each `Route` template, or ASP.NET Core's verb attribute with one
   * (`[HttpGet("{id}")]`), under the controller's `RoutePrefix`; or, for an action with none of its own, the class's
   * `Route`. A verb attribute without a template is no route: under no class-level `Route` it only says which methods
   * the action answers, and Web API 2 reaches the action by convention (`webApi`), not at its prefix (measured against
   * Web API 2 itself on 2026-12-04: `[RoutePrefix("api/other")]` and a bare `[HttpPut]` answer nothing at `api/other`).
   * A template that is not a plain string is read as no route: the action's path is not in the text.
   */
  private recordRoutes(node: SyntaxNode, nameNode: SyntaxNode, owner: DeclaredType, modifiers: ReadonlySet<string>, generic: boolean): void {
    const methodName = nameNode.text;
    const verbs: string[] = [];
    // Each template the action's own attributes write; undefined where one is not a plain string.
    const templates: Array<string | undefined> = [];
    let verbsWritten = false;
    let verbsUnread = false;
    let nonAction = false;
    let actionName: string | null | undefined;
    let first: SyntaxNode | undefined;
    for (const attribute of attributesOf(node)) {
      const verb = HTTP_VERB_ATTRIBUTES.get(attribute.name);
      if (verb !== undefined) {
        verbsWritten = true;
        verbs.push(verb);
        first ??= attribute.node;
        if (attribute.positional.length > 0) templates.push(literalOf(attribute.positional[0]));
      } else if (attribute.name === "AcceptVerbs") {
        verbsWritten = true;
        first ??= attribute.node;
        for (const argument of attribute.positional) {
          const value = literalOf(argument);
          if (value) verbs.push(value.toUpperCase());
          else verbsUnread = true;
        }
      } else if (attribute.name === "Route") {
        first ??= attribute.node;
        templates.push(attribute.positional.length === 0 ? "" : literalOf(attribute.positional[0]));
      } else if (attribute.name === "NonAction") {
        nonAction = true;
      } else if (attribute.name === "ActionName") {
        actionName = literalOf(attribute.positional[0]) ?? null;
      }
    }
    const action = modifiers.has("public") && !modifiers.has("static") && !modifiers.has("override") && !nonAction;
    const framework = owner.framework;

    if (templates.length === 0 && owner.classRoute === undefined) {
      // No attribute routes it: Web API 2's convention routes may, for a controller it discovers.
      const required = owner.webApi && action && !generic && !verbsUnread && actionName !== null ? uriParameters(node.childForFieldName("parameters")) : undefined;
      if (owner.webApi && required) {
        owner.webApi.actions.push({
          name:      actionName ?? methodName,
          verbs:     verbsWritten ? Array.from(new Set(verbs)) : webApiVerbsByName(methodName),
          required,
          line:      nameNode.startPosition.row + 1,
          character: nameNode.startPosition.column + 1
        });
      }
      return;
    }
    if (!(owner.isController || owner.routePrefix !== undefined)) return;
    // ASP.NET Web API 2 and MVC 5 take a class for a controller only by its name (measured: `[Route("api")]` on
    // `CatalogController2 : ApiController` answers nothing).
    if (framework !== "core" && !/controller$/iu.test(owner.name)) return;
    // An action with no template of its own takes the class's `Route` if it is one the framework would select.
    if (templates.length === 0 && !action) return;
    // Web API 2 and MVC 5 put the `RoutePrefix` before the class's `Route` and before an action's own, which replaces
    // the class's; ASP.NET Core, which has no `RoutePrefix`, joins the class's `Route` before an action's own (measured
    // for Web API 2: `[RoutePrefix("api/orders")] [Route("{id?}")]` serves `api/orders/{id}`, and an action's
    // `[Route("{id}/details")]` `api/orders/{id}/details`). A template that is not a plain string leaves unknown every
    // path joined to it; `~/` sets a template apart from the prefix.
    // MVC 5's `RouteArea` prefix goes before all of it, and a template that is not a plain string leaves it unknown.
    const prefix = owner.areaPrefix === null ? null : joinRoute(owner.areaPrefix ?? "", owner.routePrefix ?? "");
    const before = framework === "core" ? owner.classRoute : prefix;
    const fulls = templates.length > 0
      ? templates.map((template) => (template === undefined || (before === null && !template.startsWith("~/")) ? undefined : joinRoute(before ?? "", template)))
      : [owner.classRoute === null || owner.classRoute === undefined || prefix === null ? undefined : framework === "core" ? owner.classRoute : joinRoute(prefix, owner.classRoute)];
    // Web API 2 lets an action answer the method its name starts with, else POST; MVC 5 and ASP.NET Core answer any.
    const inferred = framework === "webapi" ? webApiVerbsByName(methodName) : [undefined];
    const methods: Array<string | undefined> = verbs.length > 0 ? Array.from(new Set(verbs)) : verbsUnread ? [undefined] : inferred;
    for (const full of fulls) {
      if (full === undefined) continue;
      // An attribute route's `{action}` takes only the action's own name, as ASP.NET Core's `[action]` does.
      const path = full.replace(/\[action\]|\{action(?:[=:?][^{}]*)?\}/giu, actionName ?? methodName);
      for (const method of methods) {
        const name = routeSymbolName(method, path);
        if (!owner.routes.some((route) => route.name === name)) {
          owner.routes.push({ name, line: (first ?? node).startPosition.row + 1, character: (first ?? node).startPosition.column + 1, template: path });
        }
      }
    }
  }

  /** A string expression that reads like SQL is kept, to be folded and searched for the objects it names. */
  private recordStringUse(parts: StringPart[], scope: Scope): void {
    const written = parts.map((part) => ("literal" in part ? part.literal : " ")).join("");
    if (SQL_STRING_VERB.test(written)) this.facts.sqlUses.push({ parts, scope });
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
        const method   = name === undefined ? undefined : HTTP_CLIENT_METHODS.get(name);
        if (method !== undefined) {
          const argument = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
          this.recordRouteUse(method, argument?.namedChildren[0], scope);
        }
        if (name && ROUTE_REGISTRATIONS.has(name) && callee?.type === "member_access_expression" && !/Extensions$/u.test(callee.childForFieldName("expression")?.text ?? "")) {
          const route = routeRegistration(node, name);
          if (route) this.facts.httpRoutes.push(route);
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
  const facts   = await readTree("c-sharp", content, (root) => {
    const places = procedureNamePlaces(root);
    return { ...new FileExtractor().extract(root), comments: rangesOf(root), procedureNames: places.names, constantStrings: places.constants, declarations: declarationCounts(root) };
  });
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
/**
 * The namespace a `using` written inside a namespace opens: C# looks its name up from that namespace outward, so
 * `using Massive;` in `namespace Appleseed.Framework.DAL` opens `Appleseed.Framework.DAL.Massive`, else
 * `Appleseed.Framework.Massive`, and so on out to the global `Massive`: the first of these the workspace declares.
 * A name the workspace does not declare at any of them is taken as written, a namespace outside it.
 */
function usingTarget(opened: string, namespace: string, table: TypeTable): string {
  for (const outer of namespaceChain(namespace)) {
    const candidate = outer ? `${outer}.${opened}` : opened;
    if (table.namespacePrefixes.has(candidate)) return candidate;
  }
  return opened;
}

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
      containers.push(namespace, ...(facts.usingsIn.get(namespace) ?? []).map((opened) => usingTarget(opened, namespace, table)));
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

/** C#'s keywords for the framework's types, as a parameter of a reference or a declaration may write them. A Map, so that a type the code names `constructor` is not found through a prototype. */
const TYPE_KEYWORDS: ReadonlyMap<string, string> = new Map(Object.entries({
  bool: "Boolean", byte: "Byte", sbyte: "SByte", char: "Char", decimal: "Decimal", double: "Double", float: "Single",
  int: "Int32", uint: "UInt32", long: "Int64", ulong: "UInt64", short: "Int16", ushort: "UInt16", object: "Object",
  string: "String", nint: "IntPtr", nuint: "UIntPtr"
}));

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
const VALUE_KEYWORDS = new Set(Array.from(TYPE_KEYWORDS.values()).filter((name) => name !== "String" && name !== "Object"));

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
  const simple = (!name.includes(".") && args === "" ? positions.get(last) : undefined) ?? TYPE_KEYWORDS.get(last) ?? last;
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
  bind: (references: TypeReference[] | undefined, scope: Scope) => TypeReference[] | undefined,
  conventionRoutes: ReadonlyMap<DeclaredType, DeclaredRoute[]> = new Map()
): PublicSymbolEntry[] {
  const entries: PublicSymbolEntry[] = [];
  for (const type of facts.types) {
    for (const route of conventionRoutes.get(type) ?? []) {
      if (type.routes.some((own) => own.name === route.name)) continue;
      entries.push({ name: route.name, kind: ROUTE_KIND, location: { line: route.line, character: route.character } });
    }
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
    // A reference whose written name could not be read as a chain of identifiers is read from its simple name.
    const records = written ? resolveChain(written.chain, scope, facts, table, narrow, written.arities) : resolveChain(reference.name.split("."), scope, facts, table, narrow);
    const types = new Set(records.map((record) => record.type.qualifiedName));
    if (records.length === 0 || types.size !== 1) return { ...reference, binding: { kind: "bound" as const } };
    // The file's own declaration links within its doc, by name, as the doc's own anchors read.
    if (records.some((record) => record.file === thisFile)) return reference;
    const file = records.map((record) => record.file).sort(compareText)[0];
    return { ...reference, binding: { kind: "import" as const, specifier: file, exportedName: records[0].type.name } };
  });
}

/** The node kinds whose `name` field declares an identifier: a member, a type, a local function, a catch's or pattern's variable. */
const NAMED_DECLARATIONS: ReadonlySet<string> = new Set([
  "variable_declarator", "parameter", "local_function_statement", "method_declaration", "property_declaration", "event_declaration",
  "enum_member_declaration", "catch_declaration", "declaration_expression", "delegate_declaration", "class_declaration", "struct_declaration",
  "interface_declaration", "enum_declaration", "record_declaration", "record_struct_declaration"
]);

/**
 * How many times a file declares each identifier, of any kind and anywhere: a member, a type, a parameter, a local, a
 * local function, a loop's, a catch's, a pattern's, a lambda's or a query's variable. Both branches of a conditional
 * section are read, so a name declared under `#if` and again under `#else` counts twice.
 */
function declarationCounts(root: SyntaxNode): Map<string, number> {
  const counts = new Map<string, number>();
  const declare = (name: string | undefined) => { if (name) counts.set(name, (counts.get(name) ?? 0) + 1); };
  const visit = (node: SyntaxNode): void => {
    if (NAMED_DECLARATIONS.has(node.type)) declare(node.childForFieldName("name")?.text ?? node.namedChildren.find((child) => child.type === "identifier")?.text);
    else if (node.type === "single_variable_designation" && node.parent?.type !== "declaration_expression") declare(node.text);
    else if (node.type === "foreach_statement" && node.childForFieldName("left")?.type === "identifier") declare(node.childForFieldName("left")!.text);
    else if (node.type === "implicit_parameter" || (node.type === "lambda_expression" && node.childForFieldName("parameters")?.type === "identifier")) declare(node.type === "implicit_parameter" ? node.text : node.childForFieldName("parameters")!.text);
    else if (["from_clause", "let_clause", "join_clause", "join_into_clause", "query_continuation"].includes(node.type)) declare(node.namedChildren.find((child) => child.type === "identifier")?.text);
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
  return counts;
}

/**
 * The one place the reader reads a name: inside a string of SQL with a verb, a single identifier is read with the value
 * of the `const string` the innermost type enclosing the use declares in its own body, when nothing else in the file
 * declares that identifier. A qualified name, an outer type's or a base's constant, and a name declared twice are not
 * read. In a sentence: inside a string of SQL, a constant the same class declares is read with its value (the record of
 * 2026-12-03, section 14).
 */
function ownConstantValue(chain: string[], scope: Scope, facts: FileFacts): string | undefined {
  if (chain.length !== 1 || facts.declarations.get(chain[0]) !== 1) return undefined;
  const own = scope.enclosingTypes[0];
  return own === undefined ? undefined : facts.ownConstants.get(own)?.constants.get(chain[0]);
}

/**
 * A string expression's own text: its literal pieces, and for each name or expression in it `hole`, or undefined where
 * there is no stand-in for one. No name is looked up: since the night of 2026-12-03 nothing is folded (the record of
 * that day, section 14).
 */
function ownText(use: StringUse, hole: string | undefined): string | undefined {
  let text = "";
  for (const part of use.parts) {
    if ("literal" in part) text += part.literal;
    else if (hole !== undefined) text += hole;
    else return undefined;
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
    const text = ownText(use, undefined);
    const name = text === undefined ? undefined : use.kind === "connectionString" ? connectionName(text) : text;
    if (name) configReferences.push({ kind: use.kind, name });
  }
  // A string constant whose whole value is a setting, connection string or WCF endpoint a configuration file of the scan declares is
  // that key where it is declared, as a procedure's name in a constant is: no use of the constant is followed.
  for (const value of new Set(facts.constantStrings)) {
    const kinds = new Set((symbolIndex?.get(value) ?? []).map((location) => location.kind));
    if (kinds.has("setting")) configReferences.push({ kind: "appSetting", name: value });
    else if (kinds.has("connection-string")) configReferences.push({ kind: "connectionString", name: value });
    else if (kinds.has("endpoint")) configReferences.push({ kind: "endpoint", name: value });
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
    const url = ownText(use, "{}");
    if (url === undefined) continue;
    const segments = routeSegments(url);
    // A route all of whose segments are holes says nothing of its own: it is no route this file names.
    if (segments.length === 0 || segments.every((segment) => segment === "{}")) continue;
    const servers = symbolIndex ? chooseServers(matchRoute({ method: use.method, segments }, symbolIndex), thisFile, fileIndex, false) : [];
    if (servers.length === 0) {
      if (!/\.[a-z0-9]{1,5}$/iu.test(segments[segments.length - 1])) unresolved.add(routeSymbolName(use.method, url));
      continue;
    }
    for (const server of servers) link(server.location.sourcePath, server.name);
  }

  // A string of SQL with a verb names what its own text holds, read by the function the PowerShell reader shares, a
  // name in it read only as `ownConstantValue` allows; any other name is a hole, and a name a hole touches no name.
  for (const use of facts.sqlUses) {
    const pieces = use.parts.map((part) => ("literal" in part ? part.literal : ownConstantValue(part.chain, use.scope, facts) ?? null));
    const named  = sqlStringObjects(pieces, symbolIndex);
    for (const target of named?.declared ?? []) link(target.location.sourcePath, target.name);
    // A name nothing declares is kept only from a string with no hole: an interpolated sentence of English
    // (`$"Please wait while {x} is sent from page {n}"`) reads like SQL around its holes, and its words are no names.
    if (pieces.every((piece) => piece !== null)) for (const raw of named?.unresolved ?? []) unresolved.add(raw);
  }
  const objects: Array<{ name: SqlObjectName; raw: string }> = [];
  for (const use of facts.tableUses) {
    const text = ownText(use, undefined);
    if (text) objects.push({ name: sqlObjectName(text), raw: text });
  }
  // The by-name rule: a plain string that is, whole, the name of exactly one procedure the scan holds, bound as a name in
  // a C# string is. Each script that creates that procedure is joined. A string that names none, or several, draws
  // nothing and keeps no name: most such strings are no procedure's.
  for (const text of new Set(facts.procedureNames)) {
    if (!PROCEDURE_NAME.test(text)) continue;
    const name     = sqlObjectName(text);
    const declared = bindSqlName({ name }, symbolIndex ? matchSqlObject(name, symbolIndex).filter((object) => object.location.kind === "procedure") : []);
    // One procedure, however many scripts create it: its schema (`dbo` when none is written) and its name.
    if (new Set(declared.map((object) => (object.parts.length >= 2 ? object.parts.slice(-2) : ["dbo", ...object.parts]).join(".").toLowerCase())).size !== 1) continue;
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

/** A project's route table as its text writes it, and the shapes of the attribute routes its controllers declare, each with its method. */
interface WebApiProject {
  registrations: HttpRouteTemplate[];
  attributeRoutes: Array<{ method?: string; shapes: string[][] }>;
}

/** The workspace's route tables by project folder, and its classes named `…Controller` by that name less the suffix, in lower case. */
interface WebApiWorkspace {
  projects:    Map<string, WebApiProject>;
  controllers: Map<string, Set<string>>;
}

const webApiWorkspaceCache = new WeakMap<TypeTable, WebApiWorkspace>();

/**
 * A route shape and each shape it has with trailing parameters left off: those `droppable` names, any parameter when it
 * is undefined, or, for an attribute route's template (`"marked"`), each marked optional or given a default inline.
 */
function routeShapes(template: string, droppable: ReadonlySet<string> | "marked" | undefined): string[][] {
  const segments = template.trim().replace(/^~?\/+/u, "").split("/").filter((segment) => segment.length > 0);
  const shapes = [segments];
  for (let end = segments.length; end > 0; end -= 1) {
    const segment = segments[end - 1];
    const parameter = /^\{\*?([^{}:=?]+)[^{}]*\}$/u.exec(segment)?.[1]?.toLowerCase();
    if (parameter === undefined) break;
    if (droppable === "marked" ? !/[?=][^{}]*\}$|^\{\*/u.test(segment) : droppable !== undefined && !droppable.has(parameter)) break;
    shapes.push(segments.slice(0, end - 1));
  }
  return shapes;
}

/** What the workspace registers and declares for Web API 2's convention routing, read once per type table. */
function webApiWorkspace(table: TypeTable): WebApiWorkspace {
  let workspace = webApiWorkspaceCache.get(table);
  if (!workspace) {
    workspace = { projects: new Map(), controllers: new Map() };
    for (const [file, facts] of table.facts) {
      for (const type of facts.types) {
        if (type.kind !== "class" || type.name.length <= "controller".length || !/controller$/iu.test(type.name)) continue;
        const name = type.name.slice(0, -"controller".length).toLowerCase();
        workspace.controllers.set(name, (workspace.controllers.get(name) ?? new Set()).add(type.qualifiedName));
      }
      const key = table.reach.projectOf(file);
      if (key === undefined) continue;
      const project = workspace.projects.get(key) ?? { registrations: [], attributeRoutes: [] };
      workspace.projects.set(key, project);
      project.registrations.push(...facts.httpRoutes);
      for (const type of facts.types) {
        for (const route of type.routes) {
          const pattern = parseRouteSymbol(route.name);
          project.attributeRoutes.push({ method: pattern.method, shapes: route.template === undefined ? routeShapes(pattern.segments.join("/"), undefined) : routeShapes(route.template, "marked") });
        }
      }
    }
    webApiWorkspaceCache.set(table, workspace);
  }
  return workspace;
}

/**
 * The routes Web API 2's convention routing serves from each controller of this file, by the rule a colleague can be
 * told in one sentence: *a Web API 2 controller serves each route its own project registers with `MapHttpRoute` as a
 * plain string, `{controller}` read as its name less `Controller` and `{action}` as each action's name, and each
 * action answers the HTTP method its attribute names, or the one its name starts with, or else POST; a path another
 * registration of the project could also take is left.* What is read of a registration is in `routeRegistration`, of
 * a controller in `isWebApiController` and `recordRoutes`. Only the registrations of the controller's own project are
 * read: a test project's, or another application's that loads the same assembly, is no route of this one; a file no
 * project holds serves no convention route. Web API 2 takes a URL by the first registration that matches it and does
 * not try the next, and the order of registrations across files is not in the text, so a path any other registration
 * of the project, or any attribute route, could match is left out; a registration whose template is not a plain string
 * could match any, and leaves out every one. A name two classes of the scan share as `…Controller` serves nothing:
 * Web API 2 refuses a name two controllers of the loaded assemblies share (measured against Web API 2 itself,
 * 2026-12-04, AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-api-routes/README.md).
 */
function webApiConventionRoutes(facts: FileFacts, thisFile: string, table: TypeTable): Map<DeclaredType, DeclaredRoute[]> {
  const routes = new Map<DeclaredType, DeclaredRoute[]>();
  if (!facts.types.some((type) => type.webApi && type.webApi.actions.length > 0)) return routes;
  const projectFolder = table.reach.projectOf(thisFile);
  if (projectFolder === undefined) return routes;
  const workspace = webApiWorkspace(table);
  const project = workspace.projects.get(projectFolder);
  if (!project || project.registrations.some((registration) => registration.template === undefined)) return routes;
  const others = (index: number) => project.registrations.flatMap((registration, at) => (at === index ? [] : routeShapes(registration.template!, registration.defaulted)));
  for (const type of facts.types) {
    if (!type.webApi || type.webApi.actions.length === 0) continue;
    if ((workspace.controllers.get(type.webApi.controller.toLowerCase())?.size ?? 0) !== 1) continue;
    const served: DeclaredRoute[] = [];
    const add = (method: string, path: string, action: ConventionAction) => {
      const name = routeSymbolName(method, path);
      if (!served.some((route) => route.name === name)) served.push({ name, line: action.line, character: action.character });
    };
    project.registrations.forEach((route, index) => {
      if (!route.convention || route.template === undefined) return;
      const shadows = others(index);
      const byAction = /(?:^|\/)\{action\}(?:\/|$)/iu.test(route.template);
      for (const action of type.webApi!.actions) {
        const paths = expandRouteTemplate(route.template, route.convention.optional, byAction ? { controller: type.webApi!.controller, action: action.name } : { controller: type.webApi!.controller });
        for (const path of paths ?? []) {
          // The route values this path gives: its parameters, the controller, and the action where the template names one.
          const values = new Set(["controller", ...(byAction ? ["action"] : []), ...routeSegments(path).filter((segment) => segment.startsWith("{")).map((segment) => segment.slice(1, -1).toLowerCase())]);
          if (!action.required.every((name) => values.has(name))) continue;
          const shape = path.split("/").filter((segment) => segment.length > 0);
          if (shadows.some((other) => routeShapesOverlap(shape, other))) continue;
          for (const verb of action.verbs) {
            if (project.attributeRoutes.some((other) => (other.method === undefined || other.method === verb) && other.shapes.some((otherShape) => routeShapesOverlap(shape, otherShape)))) continue;
            add(verb, path, action);
          }
        }
      }
    });
    if (served.length > 0) routes.set(type, served);
  }
  return routes;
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
      symbols:      toSymbols(facts, (documentation, scope) => withTargets(documentation, scope, seen, table, narrow), (references, scope) => boundReferences(references, scope, seen, table, narrow, thisFile), webApiConventionRoutes(facts, thisFile, table)),
      dependencies: resolved.dependencies
    };
    if (facts.program) result.program = facts.program;
    if (resolved.notices.length > 0) result.notices = resolved.notices;
    return result;
  }
};
