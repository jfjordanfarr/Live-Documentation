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
 * partial class that live in a peer file count as well. A direct read of a
 * static property in a published method links the method to the property
 * when both declarations can be identified. Configuration keys,
 * reflection targets and Hangfire jobs are handled by `csharp.dependencies`.
 *
 * Openings are the file's business too. A controller's route attributes become
 * route symbols. An HTTP client call, a stored procedure or table named in a
 * SQL string or a `Table` attribute, and a data context's connection name are
 * matched, through the workspace symbol index, to the file that serves them;
 * those edges are observed from a contract, and the ones nothing serves stay
 * as the opening's name. A WCF service contract and an ASMX service are
 * openings by their name in their namespace, and a generated proxy (a WCF
 * service reference's contract, an ASMX proxy's binding) is joined to the one
 * file that declares the contract it names (`recordServiceContracts`). A string of SQL with a verb names what its own text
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
 * string constant (`procedureNamePlaces`). A command's text is set by a
 * command's constructor, by `CommandText`, by a call that also passes
 * `CommandType.StoredProcedure` (Dapper's and `SqlHelper`'s among them), and
 * by Enterprise Library's `GetStoredProcCommand` (the census of 2026-12-04,
 * AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
 * sql-naming-census/README.md). Its claim is of the text, not of the run:
 * "this file holds that procedure's name there". No constant is folded into
 * it, no use followed, no name resolved; a string that names no procedure, or
 * several, draws nothing (`procedureByName`, shared with the PowerShell
 * reader). Where the code says outright that it runs a procedure (all but the
 * constant), a name nothing of the scan is called is kept as written
 * (`procedureNameKept`), for a map of several scans to match; from a call that
 * passes the type, only its one plain string. A concatenation is read once,
 * whole; the shared reading of a string of SQL takes it as SQL only where it
 * holds a statement where a statement begins, or a query's fragment. Rules that proved a call from the syntax were taken out
 * on 2026-12-03 after two independent reviews (AI-Agent-Workspace/
 * AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/
 * README.md, sections 11 and 12). A signature's type, a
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
import type { FactCodec } from "../../tooling/extractionCache";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import { requireDiskFallback } from "../../tooling/workspaceFiles";
import { reducedParameterList, UNSPELLED_TYPE } from "../address";
import type {
  DependencyEntry,
  PublicSymbolEntry,
  SourceAnalysisResult,
  SymbolDocumentation,
  SymbolDocumentationTarget,
  TypeReference
} from "../core";
import type { LineSpan, ProgramEntry, SourceNotice, SqlEngine, WorkspaceSymbolIndex } from "../coreTypes";
import {
  DEFAULT_SERVICE_NAMESPACE,
  ROUTE_KIND,
  SERVICE_CONTRACT_KIND,
  SQL_STRING_VERB,
  bindSqlName,
  DATABASE_OBJECT_KIND,
  chooseServers,
  homeOf,
  matchRoute,
  matchSqlObject,
  procedureByName,
  procedureCreatedBySeveral,
  procedureNameKept,
  routeSegments,
  routeSymbolName,
  serviceContractDeclarers,
  serviceContractName,
  soleCreator,
  sqlObjectName,
  sqlSeveralNotice,
  sqlStringObjects,
  type SqlObjectName
} from "../openings";
import { readDirectives, resolveDirectivePath, withoutMarkupComments } from "./aspnet";
import {
  extractDynamicFacts,
  resolveDynamicDependencies,
  type ConfigReference,
  type DynamicFileFacts,
  type ResolvedTypeTarget
} from "./csharp.dependencies";
import { composeEndpoints, readEndpointFacts, type ComposedEndpoint, type ComposedHub, type EndpointFacts } from "./csharp.minimalApis";
import { buildDocumentationFromLines, crefName } from "./csharp.xmldoc";
import { projectReach, type ProjectReach } from "./dotnetProjects";
import { solutionIndex, type SolutionIndex } from "./dotnetSolutions";
import { xmlAncestor, xmlElements } from "./dotnetXml";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { inSpaces } from "./spaces";
import { joinedSpans, rangesOf, readTree, unreadLines, writtenOver, type SyntaxNode } from "./treeSitter";

// ---------------------------------------------------------------------------
// What one file declares and names
// ---------------------------------------------------------------------------

/** Separate declarations of the same namespace have separate imports. Block zero is the compilation unit. */
interface NamespaceBlock {
  namespace: string;
  parent: number;
  usings: string[];
  aliases?: UsingAlias[];
}

interface UsingAlias {
  name: string;
  block: number;
  chain: string[];
  arities?: number[];
}

interface Scope {
  block:          number;
  /** Qualified names of the enclosing types, innermost first. */
  enclosingTypes: string[];
  /** Whether the innermost enclosing type is partial. */
  partial:        boolean;
  /** Type parameter names in scope from enclosing generic types and methods, which shadow workspace types of the same name. */
  typeParameters?: string[];
  /**
   * The enclosing types as a row's address spells what holds it, outermost first and without the namespace, each with
   * its own type parameters: `Outer<T>.Inner`. `Result` and `Result<T>` are two types of one name, and may stand in
   * one file with the same members.
   */
  holder?: string;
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
  /** A readable static property, with the getter's visibility. */
  staticGetter?:   "public" | "internal";
  /** A method's or constructor's parameter types as written, which tell one overload a documentation reference names from another. */
  parameterTypes?: string[];
  /** A generic method's type parameters' names, in order. */
  typeParameters?: string[];
  /** A method's or constructor's parameter list reduced to type names and their shape ({@link reducedParameters}), which tells one overload's row from another's. */
  reducedParameters?: string;
  /** The scope its documentation's references are resolved from: the type that declares it. */
  docScope:        Scope;
}

/** A route an action serves, as a symbol name, at the line of the attribute that declares it. */
interface DeclaredRoute {
  name:      string;
  line:      number;
  character: number;
  /** The line of the name of the member that answers it, an action's method, which carries it as an opening. */
  memberLine?: number;
}

/**
 * A route template as an attribute writes it: a plain string, a constant expression built from literals and `const string`
 * fields (`+`), or `null` when the argument is something the reader cannot fold (e.g. a non-constant expression).
 */
type RouteTemplateExpr = StringPart[] | null;

/** An action an attribute routes, as its own text writes it (`recordRoutes`); `attributeRoutes` names its routes. */
interface RoutedAction {
  methodName:  string;
  /** `[ActionName]`'s plain string; null when it is not one. */
  actionName?: string | null;
  /** The templates of its own `Route` attributes, and of ASP.NET Core's verb attributes that carry one; null where an argument cannot be folded. Empty: the class's `Route` serves it. */
  templates:   RouteTemplateExpr[];
  /** The methods its verb attributes name, in upper case, each with the attribute's name as written; unread when an `AcceptVerbs` names one the text does not settle. */
  verbs:       Array<{ verb: string; written: string[] }>;
  verbsUnread: boolean;
  /** Its `Route` attributes' names as written, which may say whose they are (`System.Web.Http.Route`). */
  routeNames:  string[][];
  /** True where a verb attribute carries the template, which only ASP.NET Core's do. */
  coreOnly:    boolean;
  line:        number;
  character:   number;
  /** The line of the method's name, where its symbol stands. */
  memberLine:  number;
}

/** The three frameworks whose route attributes the reader reads, by the namespace that declares them. */
const ROUTE_FRAMEWORKS: ReadonlyMap<string, RouteFramework> = new Map([
  ["System.Web.Http", "webapi"], ["System.Web.Mvc", "mvc5"], ["Microsoft.AspNetCore.Mvc", "core"]
]);

type RouteFramework = "webapi" | "mvc5" | "core";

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
  /** The template a `RoutePrefix` attribute (Web API 2's and MVC 5's) puts before each route of the class; null when it cannot be folded. */
  routePrefix?:    RouteTemplateExpr;
  /** The template a class-level `Route` attribute gives each action with none of its own; null when it cannot be folded. */
  classRoute?:     RouteTemplateExpr;
  /** The prefix MVC 5's `RouteArea` puts before the `RoutePrefix`; null when it cannot be folded. */
  areaPrefix?:     RouteTemplateExpr;
  /** A class the frameworks can take for a controller, as this part writes it: public, with every enclosing type public, not abstract, static or generic. */
  selectable:      boolean;
  /** Every type it is nested in is public: a class nested in a hidden one no framework sees. */
  enclosedVisible: boolean;
  /** This part's modifiers, which another part of a partial class may complete (`abstract`, `public`). */
  modifiers:       string[];
  /** The names as written of its class-level `Route`, `RoutePrefix` and `RouteArea` attributes. */
  routeNames:      string[][];
  /** The attribute-routed actions it declares, read from their own text; their routes are named in `attributeRoutes`, which knows the scan. */
  routedActions:   RoutedAction[];
  /** What it serves were an `.asmx` file to name it: its contract's name, at its `[WebService]` attribute or its name (`recordServiceContracts`). */
  asmx?:           DeclaredRoute & { attributed: boolean };
  /** The SOAP service contracts it declares (`recordServiceContracts`), each at the attribute that names it. */
  serviceContracts: DeclaredRoute[];
  /** A WCF contract's `[ServiceContract(ConfigurationName = "…")]`, by which `<endpoint contract>` names it. */
  configurationName?: string;
  /** A WCF service's `[ServiceBehavior(ConfigurationName = "…")]`, by which `<service name>` names it. */
  serviceConfigurationName?: string;
  /** The scope its documentation's references are resolved from: inside the type, where its own members are in scope. */
  docScope:        Scope;
}

/** Only the symbol survives extraction. The locals tell when a value may shadow a type in this particular method. */
interface ReadingMethod {
  symbol: NonNullable<DependencyEntry["fromSymbol"]>;
  locals?: Set<string>;
}

/** A dotted name used somewhere in the file, with the scope it was used from. */
interface NameUse {
  chain: string[];
  scope: Scope;
  /** The number of type arguments each segment writes (`X` 0, `X<T>` 1, `X<,>` 2), where the syntax tells it. */
  arities?: number[];
  /**
   * Written where a value may stand (a member access's first name, an identifier in any place but a type's), where C#
   * looks the name up among the variables in scope before any type.
   */
  value?: true;
  /** A member access starting with `global::` is independent of all enclosing types, aliases and usings. */
  global?: true;
  /** Published methods reading this chain directly. Resolution still visits the chain only once. */
  readers?: ReadingMethod["symbol"][];
}

/** The parents in which an identifier is a type's name and nothing else (`List<T>`, `T[]`, `T?`, `: Base`, `where T : U`). */
const TYPE_PARENTS: ReadonlySet<string> = new Set([
  "type_argument_list", "array_type", "nullable_type", "pointer_type", "ref_type", "scoped_type", "base_list", "type_parameter_constraint",
  "tuple_element", "function_pointer_type", "function_pointer_parameter", "explicit_interface_specifier", "typeof_expression",
  "default_expression", "sizeof_expression", "type_pattern", "primary_constructor_base_type", "array_creation_expression",
  "stackalloc_array_creation_expression", "qualified_name", "alias_qualified_name", "using_directive", "attribute"
]);

/**
 * Whether an identifier stands where only a type does: the type its parent declares or makes (`type` or `returns`), the
 * type after `as` or `is`, or a place {@link TYPE_PARENTS} holds. Anywhere else a value may stand, and a variable is
 * looked up first. A place not listed reads as a value's, where a variable of the name makes the use said and not drawn.
 */
function isTypePlace(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return false;
  // Tree-sitter parses `(Status) - 1` and `(Status) + 1` as `cast_expression` whose value is `prefix_unary_expression`,
  // though C# spec §12.9.7 forbids a cast before unary `+`/`-` on a simple identifier (it is a parenthesized value).
  if (parent.type === "cast_expression" && parent.childForFieldName("type")?.equals(node) === true) {
    const value = parent.childForFieldName("value");
    if (value?.type === "prefix_unary_expression") {
      const op = value.children[0]?.type;
      if (op === "+" || op === "-") return false;
    }
    return true;
  }
  // In C#, `x is Target` (parsed as `is_pattern_expression -> constant_pattern`) binds `Target` as a type even over a
  // local or `const` variable of the same name, unlike `switch` case patterns where `const` wins.
  if (parent.type === "constant_pattern" && parent.parent?.type === "is_pattern_expression") return true;
  if (TYPE_PARENTS.has(parent.type)) return true;
  if (parent.childForFieldName("type")?.equals(node) || parent.childForFieldName("returns")?.equals(node)) return true;
  return (parent.type === "as_expression" || parent.type === "is_expression") && parent.childForFieldName("right")?.equals(node) === true;
}

/**
 * Whether an identifier names a member, method, or statement label and never a type: a method called by its name
 * (`Status()`), a member an object initializer, `with` or an anonymous object's `Name = …` sets, a property pattern's
 * `{ Mode: 1 }`, or a `label:` / `goto label;` (the fresh reviews of 2026-12-04 and 2026-12-05).
 */
function isMemberNamePlace(node: SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return false;
  const next = node.nextSibling?.type;
  switch (parent.type) {
    case "invocation_expression":
      return parent.childForFieldName("function")?.equals(node) === true;
    case "assignment_expression":
      return parent.childForFieldName("left")?.equals(node) === true && parent.parent?.type === "initializer_expression";
    case "with_initializer":
    case "anonymous_object_creation_expression":
      return next === "=";
    case "subpattern":
      return next === ":";
    case "labeled_statement":
      return next === ":";
    case "goto_statement":
      return true;
    default:
      return false;
  }
}

/** A dotted member access may start with an alias qualifier (`global::Status.Ok`). */
function aliasQualifier(node: SyntaxNode): string | undefined {
  let current: SyntaxNode | null = node;
  while (current?.type === "member_access_expression" || current?.type === "qualified_name") {
    current = current.childForFieldName(current.type === "qualified_name" ? "qualifier" : "expression");
  }
  return current?.type === "alias_qualified_name" ? fieldText(current, "alias") : undefined;
}

/** True when a property pattern's `subpattern` matches directly against `this` (`this is { PeerProp: 42 }`). */
function isPatternOnThis(subpattern: SyntaxNode): boolean {
  let current: SyntaxNode | null = subpattern.parent;
  while (current && (current.type === "property_pattern_clause" || current.type === "recursive_pattern")) current = current.parent;
  return current?.type === "is_pattern_expression" && isThis(current.childForFieldName("expression"));
}

/**
 * Whether an identifier in a member-name place inside a partial type targets the enclosing type itself (a bare call
 * `Helper()`, `new Order { PeerProp = 42 }`, `this with { PeerProp = 42 }`, or `this is { PeerProp: 42 }`), so a peer
 * half of the partial type declaring that member is still linked.
 */
function isOwnPeerMemberPlace(node: SyntaxNode, scope: Scope): boolean {
  const parent = node.parent;
  if (!parent) return false;
  switch (parent.type) {
    case "invocation_expression":
      return parent.childForFieldName("function")?.equals(node) === true;
    case "with_initializer":
      return parent.parent?.type === "with_expression" && isThis(parent.parent.namedChildren[0]);
    case "subpattern":
      return isPatternOnThis(parent);
    case "assignment_expression": {
      const initializer = parent.parent;
      const creation = initializer?.type === "initializer_expression" ? initializer.parent : null;
      if (creation?.type !== "object_creation_expression") return false;
      const ownName = scope.enclosingTypes[0]?.split(".").at(-1);
      const created = identifierChain(creation.childForFieldName("type"))?.at(-1);
      return ownName !== undefined && created === ownName;
    }
    default:
      return false;
  }
}

/** A variable or method name declared in the file: its uniform unqualified type name and namespace, if every declaration agrees. */
interface DeclaredVariable {
  written: string | undefined;
  namespace: string | undefined;
}

/**
 * The names the file declares as variables or methods, anywhere and of any kind (a field, property, event, parameter,
 * `params` parameter, local, method, local function, or a loop's, catch's, pattern's, lambda's or query's variable),
 * each with the written type and enclosing namespace when every declaration agrees, `undefined` otherwise (`var`, none
 * written, several).
 */
function fileVariables(root: SyntaxNode, locals: Map<number, Set<string>>, outside: Set<string>): Map<string, DeclaredVariable> {
  const variables = new Map<string, DeclaredVariable>();
  // A parameter or local can hide a type within its own method, never within a neighbouring overload.
  // This table is needed only during extraction. The whole-file check still applies to ordinary type links.
  let method = outside;
  // The type a declaration writes, whole as written (`Other.Status`, `List<T>`); the "Color Color" exception holds only
  // where it is the variable's own name unqualified AND every declaration of the name lies in the same namespace as the
  // use (reviews of 2026-12-04 and 2026-12-05).
  const declare = (name: string | undefined, type: SyntaxNode | null | undefined, namespace: string): void => {
    if (!name) return;
    name = name.replace(/^@/u, "");
    method.add(name);
    const written = type && type.text !== "var" ? type.text.replace(/\s+/gu, "") : undefined;
    const existing = variables.get(name);
    if (!existing) {
      variables.set(name, { written, namespace });
    } else {
      variables.set(name, {
        written: existing.written === written ? written : undefined,
        namespace: existing.namespace === namespace ? namespace : undefined
      });
    }
  };
  /** The identifiers a node holds directly, not in a field of its own (a query continuation's `into x`, a join's variable). */
  const bare = (node: SyntaxNode): SyntaxNode[] => node.children.filter((child, index) => child.type === "identifier" && node.fieldNameForChild(index) === null);
  const visit = (node: SyntaxNode, namespace: string): void => {
    const innerNamespace = node.type === "namespace_declaration" || node.type === "file_scoped_namespace_declaration"
      ? joinNames(namespace, fieldText(node, "name"))
      : namespace;
    switch (node.type) {
      case "variable_declaration":
        for (const declarator of node.namedChildren) {
          if (declarator.type === "variable_declarator") declare(declarator.childForFieldName("name")?.text ?? declarator.namedChildren.find((child) => child.type === "identifier")?.text, node.childForFieldName("type"), innerNamespace);
        }
        break;
      case "parameter_list":
        // Tree-sitter parses `params T[] name` directly under `parameter_list`, not inside a `parameter` node.
        for (const param of writtenParameters(node)) {
          if (param.modifiers.includes("params")) declare(param.name, param.type, innerNamespace);
        }
        break;
      case "parameter":
      case "property_declaration":
      case "event_declaration":
      case "catch_declaration":
      case "declaration_pattern":
      case "declaration_expression":
      case "recursive_pattern":
      case "from_clause":
        declare(node.childForFieldName("name")?.text, node.childForFieldName("type"), innerNamespace);
        break;
      case "method_declaration":
      case "local_function_statement":
        // A method group passed as a value (`Action a = Status;`) binds to the method, never to a type of that name.
        declare(node.childForFieldName("name")?.text, null, innerNamespace);
        break;
      case "foreach_statement":
        if (node.childForFieldName("left")?.type === "identifier") declare(node.childForFieldName("left")!.text, node.childForFieldName("type"), innerNamespace);
        break;
      case "implicit_parameter":
      case "single_variable_designation":
        declare(node.text, null, innerNamespace);
        break;
      case "tuple_pattern":
        for (const child of node.namedChildren) if (child.type === "identifier") declare(child.text, null, innerNamespace);
        break;
      case "join_clause":
        for (const child of bare(node)) if (child.nextSibling?.type === "in") declare(child.text, node.childForFieldName("type"), innerNamespace);
        break;
      case "let_clause":
        for (const child of bare(node)) if (child.nextSibling?.type === "=") declare(child.text, null, innerNamespace);
        break;
      case "query_expression":
      case "join_into_clause":
        for (const child of bare(node)) if (child.previousSibling?.type === "into") declare(child.text, null, innerNamespace);
        break;
      default:
        if (node.type === "lambda_expression" && node.childForFieldName("parameters")?.type === "identifier") declare(node.childForFieldName("parameters")!.text, null, innerNamespace);
    }
    const outerMethod = method;
    if (node.type === "method_declaration") locals.set(node.startIndex, (method = new Set()));
    let currentNamespace = innerNamespace;
    for (const child of node.namedChildren) {
      if (child.type === "file_scoped_namespace_declaration") {
        currentNamespace = joinNames(namespace, fieldText(child, "name"));
      }
      visit(child, currentNamespace);
    }
    method = outerMethod;
  };
  visit(root, "");
  return variables;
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
  /** What the call stands on: true where that is surely an HTTP client's call (`new HttpClient()`, a request message); a name, to be found among `httpClients`; undefined for anything else. */
  client?: string | true;
}

interface SqlStringUse extends StringUse {
  /** Concrete ADO.NET database engine scoped to this SQL expression/helper/member (never file-level `using`). */
  provider?: SqlEngine;
}

interface ProcedureNameUse {
  text: string;
  provider?: SqlEngine;
}

interface FileFacts {
  blocks:         NamespaceBlock[];
  /** The namespaces this file's `global using` directives open to every file of its project. */
  globalUsings:   string[];
  /** The `global using` directives of the other files of this file's project, set for resolution only. */
  projectUsings?: string[];
  types:          DeclaredType[];
  nameUses:       NameUse[];
  /** Identifiers used inside partial types; a peer file may declare them. */
  peerMemberUses: NameUse[];
  configUses:     ConfigUse[];
  routeUses:      RouteUse[];
  /** How many times the file declares each name with the type `HttpClient` (`httpClientNames`). */
  httpClients?:   Map<string, number>;
  /** String expressions that read like SQL: they may name procedures and tables. */
  sqlUses:        SqlStringUse[];
  /**
   * Objects named by mapping attributes, schema first when given: Entity Framework's `[Table]`, bound to an object of
   * any kind, and LINQ to SQL's `[Table(Name=…)]` and `[Function(Name=…)]`, bound to the kinds they name (`kinds`).
   */
  tableUses:      Array<StringUse & { kinds?: ReadonlySet<string>; linqAttribute?: string[] }>;
  /** The program's entry point: top-level statements, or a static `Main`. Top-level statements are the entry even beside a `Main`, as they are to the compiler. */
  program?:       ProgramEntry;
  /** Configuration, reflection and Hangfire candidates read from the file's comment-stripped text (`csharp.dependencies`). */
  dynamic:        DynamicFileFacts;
  /** The lines the grammar could not read (`unreadLines`), which the file's doc names. */
  unreadLines:    LineSpan[];
  /** The plain strings that may be a stored procedure's name, by the by-name rule (`procedureNamePlaces`). */
  procedureNames: ProcedureNameUse[];
  /** Of them, those standing where the code says outright that it runs a procedure (all but the constants' values). */
  procedureCommands: ProcedureNameUse[];
  /** The whole literal value of each string constant the file declares, for the configuration keys among them. */
  constantStrings: string[];
  /** The SOAP service contracts a generated proxy of the file names (`recordServiceContracts`). */
  contractUses:   string[];
  /** Each type's own `const string`s of whole literal value, by its qualified name; null where two types of that name share the file. */
  ownConstants:   Map<string, { partial: boolean; constants: Map<string, string> } | null>;
  /** How many times the file declares each identifier, of any kind, anywhere: a name declared once is read with its value. */
  declarations:   Map<string, number>;
  /** The names the file declares as variables or methods, each with the type and namespace its declarations write ({@link fileVariables}). */
  variables:      Map<string, DeclaredVariable>;
  /** Minimal API (`MapGet`…`MapGroup`) and SignalR (`MapHub<T>`) registrations and mounts read from this file's syntax tree. */
  endpoints:      EndpointFacts;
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

/**
 * True for a contract's or a service's name XML writes as it stands: ASCII letters, digits, `_`, `.` and `-`, a letter or
 * `_` first, and no `_xHHHH_`. Any other name .NET writes through `XmlConvert.EncodeLocalName`, whose rules (XML's NCName
 * of the fourth edition, its own escape of `_x`, surrogate pairs) two reviews of 2026-12-04 found a simple imitation
 * getting wrong; such a name declares nothing, and a proxy's, which the generator wrote already escaped, is read as
 * written (the fourth milestone of `Probes/service-proxies/README.md`).
 */
function isPlainXmlName(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/u.test(name) && !/_x[0-9A-Fa-f]{4}_/u.test(name);
}

/** The bases of a generated ASMX proxy: .NET's `SoapHttpClientProtocol`, and WSE 2's and 3's `WebServicesClientProtocol`. */
const SOAP_CLIENT_BASES: ReadonlySet<string> = new Set(["SoapHttpClientProtocol", "WebServicesClientProtocol"]);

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

/** A conditional section's branches, as the grammar gives them: `#if`, then each `#elif` and `#else` as its alternative. */
const CONDITIONAL_BRANCHES: ReadonlySet<string> = new Set(["preproc_if", "preproc_elif", "preproc_else"]);

/**
 * A node's named children, with each conditional section among them replaced by the declarations every one of its
 * branches holds, in their place: the reader reads every branch whose condition names a symbol, as it reads every
 * other construct (the C# grammar keeps a section's declarations under its `preproc_if`, and until 2026-12-04 a type or a
 * member there was neither drawn nor said unread: log4net's `InterProcessLock` under `#if !NETCF`, an independent
 * review's finding). A condition is no declaration and is left out.
 */
function sectionedChildren(node: SyntaxNode): SyntaxNode[] {
  const children: SyntaxNode[] = [];
  for (const child of node.namedChildren) {
    if (!CONDITIONAL_BRANCHES.has(child.type)) {
      children.push(child);
      continue;
    }
    const condition = child.childForFieldName("condition");
    children.push(...sectionedChildren(child).filter((inner) => !condition?.equals(inner)));
  }
  return children;
}

/** A type's members, those of a conditional section's every branch among them ({@link sectionedChildren}). */
function sectionedBody(node: SyntaxNode): SyntaxNode[] {
  const body = node.childForFieldName("body");
  return body ? sectionedChildren(body) : [];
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

/** The kinds of database object a LINQ to SQL attribute's name binds to: a `Table` a table or view, a `Function` a procedure, or a function where it is composable. */
const LINQ_TABLE_KINDS: ReadonlySet<string> = new Set(["table", "view"]);
const LINQ_PROCEDURE_KINDS: ReadonlySet<string> = new Set(["procedure"]);
const LINQ_FUNCTION_KINDS: ReadonlySet<string> = new Set(["sql-function"]);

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
        // The grammar of 2026-12-04 (tree-sitter-c-sharp 0.24) gives a named argument, `Namespace = "…"`, a `name` field
        // and its `=`; one with a colon, `name: …`, names a parameter, and is positional.
        const named = argument.childForFieldName("name");
        if (named && named.nextSibling?.type === "=") {
          declared.named.set(named.text, expression);
        } else if (expression.type === "assignment_expression") {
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

/** `CommandType.StoredProcedure`, written short or qualified. */
const STORED_PROCEDURE_TYPE = /^(?:global::)?(?:System\.Data\.)?CommandType\.StoredProcedure$/u;
/** A type member, whose body is where a command's text and type are read together. */
const TYPE_MEMBERS: ReadonlySet<string> = new Set(["method_declaration", "constructor_declaration", "destructor_declaration", "operator_declaration", "conversion_operator_declaration", "property_declaration", "indexer_declaration", "event_declaration"]);

/** A string literal's value, whole: regular, verbatim or raw; undefined for anything else, an interpolation among them. */
function wholeLiteral(node: SyntaxNode | null | undefined): string | undefined {
  if (node?.type !== "raw_string_literal") return stringLiteralValue(node);
  const text = node.text;
  let leading = 0;
  while (leading < text.length && text.charCodeAt(leading) === 0x22) leading += 1;
  if (leading < 3) return undefined;
  let trailing = 0;
  while (trailing < text.length && text.charCodeAt(text.length - 1 - trailing) === 0x22) trailing += 1;
  const delim = Math.min(leading, trailing, Math.floor(text.length / 2));
  if (delim < 3) return undefined;
  const inner = text.slice(delim, text.length - delim);
  if (!inner.includes("\n")) return inner;
  // A raw string over several lines drops its first and last line breaks and the closing line's indentation from each line.
  const lines  = inner.split(/\r?\n/u);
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
 * (the first argument of `new …Command(…)` or `new …DataAdapter(…)`, the value given to `CommandText`, or any argument of
 * a call that also passes `CommandType.StoredProcedure`) in a member whose body writes `CommandType.StoredProcedure` (a
 * file's top-level statements are one such member, the program's entry); the
 * first argument of Enterprise Library's `GetStoredProcCommand`, in any member; or the
 * whole literal value of a string constant (`const string`, a field or a local, or a `static readonly string` field),
 * wherever it is declared. Whether a string is a procedure's name is the scan's to say (`contractDependencies`).
 */
/** Concrete ADO.NET provider type names mapped to their single SQL engine; never inferred from `using` directives alone. */
const SQL_PROVIDER_TYPES: ReadonlyMap<string, SqlEngine> = new Map<string, SqlEngine>([
  // SQL Server (System.Data.SqlClient / Microsoft.Data.SqlClient; never SqlCeConnection)
  ["SqlConnection", "sqlserver"],
  ["SqlCommand", "sqlserver"],
  ["SqlDataAdapter", "sqlserver"],
  ["SqlParameter", "sqlserver"],
  ["SqlDataReader", "sqlserver"],
  ["SqlTransaction", "sqlserver"],
  ["SqlBulkCopy", "sqlserver"],
  ["SqlHelper", "sqlserver"],
  ["SqlCommandBuilder", "sqlserver"],
  ["SqlDbType", "sqlserver"],
  // MySQL / MariaDB (MySql.Data.MySqlClient / MySqlConnector)
  ["MySqlConnection", "mysql"],
  ["MySqlCommand", "mysql"],
  ["MySqlDataAdapter", "mysql"],
  ["MySqlParameter", "mysql"],
  ["MySqlDataReader", "mysql"],
  ["MySqlTransaction", "mysql"],
  ["MySqlHelper", "mysql"],
  ["MySqlCommandBuilder", "mysql"],
  ["MySqlDbType", "mysql"],
  ["MySqlScript", "mysql"],
  // PostgreSQL (Npgsql)
  ["NpgsqlConnection", "postgresql"],
  ["NpgsqlCommand", "postgresql"],
  ["NpgsqlDataAdapter", "postgresql"],
  ["NpgsqlParameter", "postgresql"],
  ["NpgsqlDataReader", "postgresql"],
  ["NpgsqlTransaction", "postgresql"],
  ["NpgsqlHelper", "postgresql"],
  ["NpgsqlCommandBuilder", "postgresql"],
  ["NpgsqlDbType", "postgresql"],
  ["NpgsqlBatch", "postgresql"],
  ["NpgsqlBatchCommand", "postgresql"],
  // Oracle (Oracle.DataAccess.Client / Oracle.ManagedDataAccess.Client / System.Data.OracleClient)
  ["OracleConnection", "oracle"],
  ["OracleCommand", "oracle"],
  ["OracleDataAdapter", "oracle"],
  ["OracleParameter", "oracle"],
  ["OracleDataReader", "oracle"],
  ["OracleTransaction", "oracle"],
  ["OracleHelper", "oracle"],
  ["OracleCommandBuilder", "oracle"],
  ["OracleDbType", "oracle"],
  // SQLite (Microsoft.Data.Sqlite / System.Data.SQLite)
  ["SqliteConnection", "sqlite"],
  ["SqliteCommand", "sqlite"],
  ["SqliteDataAdapter", "sqlite"],
  ["SqliteParameter", "sqlite"],
  ["SqliteDataReader", "sqlite"],
  ["SqliteTransaction", "sqlite"],
  ["SqliteHelper", "sqlite"],
  ["SqliteCommandBuilder", "sqlite"],
  ["SqliteType", "sqlite"],
  ["SQLiteConnection", "sqlite"],
  ["SQLiteCommand", "sqlite"],
  ["SQLiteDataAdapter", "sqlite"],
  ["SQLiteParameter", "sqlite"],
  ["SQLiteDataReader", "sqlite"],
  ["SQLiteTransaction", "sqlite"],
  ["SQLiteHelper", "sqlite"],
  ["SQLiteCommandBuilder", "sqlite"]
]);

function providerEngineOfTypeNode(node: SyntaxNode | null | undefined): SqlEngine | undefined {
  if (!node) return undefined;
  const unwrapped = node.type === "array_type" || node.type === "nullable_type" ? node.namedChildren[0] : node;
  const last = identifierChain(unwrapped)?.at(-1);
  return last ? SQL_PROVIDER_TYPES.get(last) : undefined;
}

/** Collects all concrete ADO.NET provider engines referenced by types/constructors/helpers inside a subtree (never `using_directive`). */
function providerEnginesInNode(root: SyntaxNode): Set<SqlEngine> {
  const engines = new Set<SqlEngine>();
  const addType = (node: SyntaxNode | null | undefined): void => {
    const engine = providerEngineOfTypeNode(node);
    if (engine) engines.add(engine);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === "using_directive" || node.type === "string_literal" || node.type === "verbatim_string_literal" || node.type === "raw_string_literal") return;
    if (node.type === "object_creation_expression") {
      addType(node.childForFieldName("type"));
    } else if (node.type === "variable_declaration" || node.type === "parameter" || node.type === "cast_expression") {
      addType(node.childForFieldName("type"));
    } else if (node.type === "type_argument_list") {
      for (const arg of node.namedChildren) addType(arg);
    } else if (node.type === "member_access_expression") {
      addType(node.childForFieldName("expression"));
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
  return engines;
}

/** Finds the unique concrete provider engine declared for a local variable or field `varName` within its enclosing member or type. */
function declaredVariableProvider(varName: string, from: SyntaxNode): SqlEngine | undefined {
  const engines = new Set<SqlEngine>();
  let scope: SyntaxNode | null = from.parent;
  while (scope) {
    if (TYPE_MEMBERS.has(scope.type) || scope.type === "class_declaration" || scope.type === "struct_declaration" || scope.type === "record_declaration" || scope.type === "compilation_unit") {
      const scan = (node: SyntaxNode): void => {
        if (node.type === "variable_declaration") {
          const declaredType = providerEngineOfTypeNode(node.childForFieldName("type"));
          for (const decl of node.namedChildren.filter((child) => child.type === "variable_declarator")) {
            const nameNode = decl.childForFieldName("name") ?? decl.namedChildren.find((child) => child.type === "identifier");
            if (nameNode?.text !== varName) continue;
            if (declaredType) {
              engines.add(declaredType);
            } else {
              const init = decl.namedChildren.find((child) => child.type === "equals_value_clause")?.namedChildren[0] ?? decl.namedChildren[1];
              if (init?.type === "object_creation_expression") {
                const created = providerEngineOfTypeNode(init.childForFieldName("type"));
                if (created) engines.add(created);
              }
            }
          }
        } else if (node.type === "parameter") {
          const nameNode = node.childForFieldName("name") ?? node.namedChildren.find((child) => child.type === "identifier");
          if (nameNode?.text === varName) {
            const paramType = providerEngineOfTypeNode(node.childForFieldName("type"));
            if (paramType) engines.add(paramType);
          }
        }
        for (const child of node.namedChildren) scan(child);
      };
      scan(scope);
      if (engines.size > 0) return engines.size === 1 ? [...engines][0] : undefined;
    }
    scope = scope.parent;
  }
  return undefined;
}

/**
 * Resolves the concrete SQL provider engine for one C# SQL string or stored-procedure node without ever inspecting
 * file-level `using` directives:
 * - Tier 1: direct command/adapter constructor (`new MySqlCommand("...", conn)`), provider helper call (`MySqlHelper.*`),
 *   or `cmd.CommandText = "..."` / object initializer `new MySqlCommand { CommandText = "..." }`.
 * - Tier 2: same-class helper call (`ExecuteReader("...")` / `this.ExecuteReader("...")`), taking the union of concrete
 *   provider engines across ALL overloads of that helper name in the enclosing type (conflicting overloads → `undefined`).
 * - Tier 3: enclosing member body when it references concrete provider types for exactly one engine.
 */
function sqlProviderForNode(node: SyntaxNode): SqlEngine | undefined {
  let current: SyntaxNode | null = node;
  let sameClassHelper: string | undefined;
  while (current?.parent) {
    const parent: SyntaxNode = current.parent;
    if (parent.type === "parenthesized_expression" || parent.type === "binary_expression" || parent.type === "cast_expression" || parent.type === "argument" || parent.type === "argument_list") {
      current = parent;
      continue;
    }
    if (parent.type === "object_creation_expression") {
      const created = providerEngineOfTypeNode(parent.childForFieldName("type"));
      if (created) return created;
    } else if (parent.type === "invocation_expression") {
      const callee = parent.childForFieldName("function") ?? parent.namedChildren[0];
      if (callee?.type === "member_access_expression") {
        const receiver = callee.childForFieldName("expression");
        const direct = providerEngineOfTypeNode(receiver);
        if (direct) return direct;
        if (receiver?.type === "this_expression") {
          const methodName = callee.childForFieldName("name");
          if (methodName?.type === "identifier") sameClassHelper = methodName.text;
        }
      } else if (callee?.type === "identifier") {
        sameClassHelper = callee.text;
      }
    } else if (parent.type === "assignment_expression" && parent.childForFieldName("right")?.equals(current)) {
      const left = parent.childForFieldName("left");
      if (left?.type === "member_access_expression" && left.childForFieldName("name")?.text === "CommandText") {
        const receiver = left.childForFieldName("expression");
        if (receiver?.type === "identifier") {
          const varProvider = declaredVariableProvider(receiver.text, parent);
          if (varProvider) return varProvider;
        }
      } else if (left?.type === "identifier" && left.text === "CommandText" && parent.parent?.type === "initializer_expression" && parent.parent.parent?.type === "object_creation_expression") {
        const created = providerEngineOfTypeNode(parent.parent.parent.childForFieldName("type"));
        if (created) return created;
      }
    }
    break;
  }

  // Tier 2: same-class helper call (e.g. PowerDNS.ExecuteReader). Union ALL overloads so conflicting overloads stay undefined.
  if (sameClassHelper) {
    let typeDecl: SyntaxNode | null = node.parent;
    while (typeDecl && typeDecl.type !== "class_declaration" && typeDecl.type !== "struct_declaration" && typeDecl.type !== "record_declaration") {
      typeDecl = typeDecl.parent;
    }
    const body = typeDecl?.childForFieldName("body");
    if (body) {
      const overloads = body.namedChildren.filter((member) => {
        if (member.type !== "method_declaration") return false;
        const nameNode = member.childForFieldName("name") ?? member.namedChildren.find((child) => child.type === "identifier");
        return nameNode?.text === sameClassHelper;
      });
      if (overloads.length > 0) {
        const helperEngines = new Set<SqlEngine>();
        for (const overload of overloads) {
          for (const engine of providerEnginesInNode(overload)) helperEngines.add(engine);
        }
        if (helperEngines.size === 1) return [...helperEngines][0];
        if (helperEngines.size > 1) return undefined;
      }
    }
  }

  // Tier 3: enclosing member body (or top-level global statements) referencing concrete provider types for exactly one engine.
  let member: SyntaxNode | null = node.parent;
  while (member && !TYPE_MEMBERS.has(member.type) && member.type !== "compilation_unit") {
    member = member.parent;
  }
  if (!member) return undefined;
  const memberEngines = member.type === "compilation_unit"
    ? new Set(member.namedChildren.filter((child) => child.type === "global_statement").flatMap((stmt) => [...providerEnginesInNode(stmt)]))
    : providerEnginesInNode(member);
  return memberEngines.size === 1 ? [...memberEngines][0] : undefined;
}

function procedureNamePlaces(root: SyntaxNode): { names: ProcedureNameUse[]; constants: string[]; commands: ProcedureNameUse[] } {
  const names: ProcedureNameUse[] = [];
  const constants: string[] = [];
  const commands: ProcedureNameUse[] = [];
  const take = (node: SyntaxNode | null | undefined): void => {
    const value = wholeLiteral(node);
    if (value !== undefined && node) {
      const provider = sqlProviderForNode(node);
      const entry: ProcedureNameUse = provider ? { text: value, provider } : { text: value };
      names.push(entry);
      commands.push(entry);
    }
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
      // A call that passes `CommandType.StoredProcedure`, by place or by name (Dapper's `commandType:`), is given its
      // procedure's name as a plain string of its own arguments, wherever it stands among them.
      const values = node.namedChildren.filter((child) => child.type === "argument").map(argumentValue);
      if (values.some((value) => value && STORED_PROCEDURE_TYPE.test(value.text.replace(/\s+/gu, "")))) {
        // Every plain string of the call may bind to a procedure the scan creates; one is kept as a name only when it
        // is the call's only plain string (not beside a connection's name, or Dapper's `splitOn:`).
        const plain = values.filter((value): value is SyntaxNode => value !== null && wholeLiteral(value) !== undefined);
        for (const value of plain) {
          const literal = wholeLiteral(value)!;
          const provider = sqlProviderForNode(value);
          const entry: ProcedureNameUse = provider ? { text: literal, provider } : { text: literal };
          names.push(entry);
          if (plain.length === 1) commands.push(entry);
        }
      }
    }
    for (const child of node.namedChildren) commandTexts(child);
  };
  // Enterprise Library's `GetStoredProcCommand` (and its 2.0 name, `GetStoredProcCommandWrapper`) makes a command for the
  // stored procedure its first argument names; no command type is written beside it.
  const storedProcCommands = (node: SyntaxNode): void => {
    const callee = node.type === "invocation_expression" ? node.childForFieldName("function") : null;
    const called = callee?.type === "member_access_expression" ? callee.childForFieldName("name") : callee;
    if (called && /^GetStoredProcCommand(?:Wrapper)?$/u.test(identifierChain(called)?.at(-1) ?? "")) {
      const first = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
      if (first) take(argumentValue(first));
    }
    for (const child of node.namedChildren) storedProcCommands(child);
  };
  const visit = (node: SyntaxNode): void => {
    if (TYPE_MEMBERS.has(node.type) && writesStoredProcedure(node)) commandTexts(node);
    if (TYPE_MEMBERS.has(node.type)) storedProcCommands(node);
    if (node.type === "field_declaration" || node.type === "local_declaration_statement") {
      const modifiers = node.children.filter((child) => child.type === "modifier" || child.type === "const").map((child) => child.text);
      const constant  = modifiers.includes("const") || (node.type === "field_declaration" && modifiers.includes("static") && modifiers.includes("readonly"));
      const declaration = node.namedChildren.find((child) => child.type === "variable_declaration");
      const type = declaration?.childForFieldName("type")?.text.replace(/\s+/gu, "");
      if (constant && (type === "string" || type === "String" || type === "System.String")) {
        for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
          const value = declarator.namedChildren.find((child) => child.type !== "identifier");
          const expr = value?.type === "equals_value_clause" ? value.namedChildren[0] : value;
          const constantValue = wholeLiteral(expr);
          if (constantValue !== undefined) {
            const provider = expr ? sqlProviderForNode(expr) : undefined;
            names.push(provider ? { text: constantValue, provider } : { text: constantValue });
            constants.push(constantValue);
          }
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
  // A file's top-level statements are one method, the program's entry, and are read as a member's body is.
  const topLevel = root.namedChildren.filter((child) => child.type === "global_statement");
  if (topLevel.some(writesStoredProcedure)) topLevel.forEach(commandTexts);
  topLevel.forEach(storedProcCommands);
  visit(root);
  return { names, constants, commands };
}

/**
 * A route attribute's template expression as a flat list of literals and identifier chains joined by `+` (including a
 * bare `const string` identifier or `Type.Const`, e.g. `[RoutePrefix(ApiRoutes.Base + "/orders")]`); `null` when any
 * piece is neither a string literal nor an identifier chain.
 */
function routeExprOf(node: SyntaxNode | undefined): RouteTemplateExpr {
  if (!node) return null;
  if (node.type === "parenthesized_expression") return routeExprOf(node.namedChildren[0]);
  const literal = wholeLiteral(node);
  if (literal !== undefined) return [{ literal }];
  if (node.type === "binary_expression" && node.children.some((child) => child.type === "+")) {
    const left  = routeExprOf(node.childForFieldName("left")  ?? node.namedChildren[0]);
    const right = routeExprOf(node.childForFieldName("right") ?? node.namedChildren[1]);
    return left && right ? [...left, ...right] : null;
  }
  const chain = identifierChain(node);
  return chain && chain.length > 0 ? [{ chain }] : null;
}

/** The single string literal an attribute argument holds, if that is what it is. */
function literalOf(node: SyntaxNode | undefined): string | undefined {
  return node ? stringLiteralValue(node) : undefined;
}

/** The HTTP methods Web API 2 lets an action answer by its name when no attribute says (`ReflectedHttpActionDescriptor`): the one its name starts with, in any case, else POST. */
function webApiVerbsByName(methodName: string): string[] {
  const upper = methodName.toUpperCase();
  const verb = ["GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS", "PATCH"].find((candidate) => upper.startsWith(candidate));
  return [verb ?? "POST"];
}

/** An attribute's name as its text writes it, `global::` and spaces off, an alias's `::` read as a dot: `System.Web.Http.Route` is three segments and a name. */
function writtenName(attribute: DeclaredAttribute): string[] {
  return (attribute.node.childForFieldName("name")?.text ?? attribute.name).replace(/\s+/gu, "").replace(/^global::/u, "").split(/\.|::/u);
}

/** True where a type as written is `HttpClient` (or `System.Net.Http.HttpClient`, nullable or not). */
function isHttpClientType(node: SyntaxNode | null | undefined): boolean {
  return /^(?:global::)?(?:System\.Net\.Http\.)?HttpClient\??$/u.test(node?.text.replace(/\s+/gu, "") ?? "");
}

/**
 * What an HTTP client method's call stands on, for `contractDependencies` to read only an `HttpClient`'s: true for
 * `new HttpClient(…)`; the name for a name or `this.name`, which must be one the file declares only as an `HttpClient`
 * (`httpClientNames`); undefined for anything else (the third review of 2026-12-04 found a cache's `GetStringAsync`
 * joined to a route).
 */
function clientOf(receiver: SyntaxNode | null | undefined): string | true | undefined {
  if (!receiver) return undefined;
  if (receiver.type === "parenthesized_expression") return clientOf(receiver.namedChildren[0]);
  if (receiver.type === "object_creation_expression") return isHttpClientType(receiver.childForFieldName("type")) ? true : undefined;
  if (receiver.type === "identifier") return receiver.text;
  if (receiver.type === "member_access_expression" && isThis(receiver.childForFieldName("expression"))) return receiver.childForFieldName("name")?.text;
  return undefined;
}

/**
 * The names every declaration of which in the file, a field, property, local or parameter, writes the type `HttpClient`,
 * or `var` with `new HttpClient(…)`: the one sentence of the third milestone, *a call named like an `HttpClient` method
 * is read only on something the file declares as an `HttpClient`*. A name the file also declares as anything else is
 * not one.
 */
function httpClientNames(root: SyntaxNode): Map<string, number> {
  // How many times the file declares each name as an `HttpClient`; `contractDependencies` reads a name only where that is
  // every declaration of it the file holds, of any kind (`declarationCounts`: a `foreach` variable, a lambda's parameter,
  // a pattern's, an `out` variable's, a query's, a catch's; the fourth review of 2026-12-04 joined each).
  const clients = new Map<string, number>();
  const note = (name: string | undefined, isClient: boolean): void => {
    if (name && isClient) clients.set(name, (clients.get(name) ?? 0) + 1);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === "variable_declaration") {
      const type = node.childForFieldName("type");
      for (const declarator of node.namedChildren.filter((child) => child.type === "variable_declarator")) {
        const initializer = declarator.namedChildren.find((child) => child.type === "object_creation_expression") ?? declarator.namedChildren.find((child) => child.type === "equals_value_clause")?.namedChildren[0];
        const isClient = type?.text === "var" ? initializer?.type === "object_creation_expression" && isHttpClientType(initializer.childForFieldName("type")) : isHttpClientType(type);
        note(declarator.childForFieldName("name")?.text ?? declarator.namedChildren.find((child) => child.type === "identifier")?.text, isClient);
      }
    } else if (node.type === "property_declaration" || node.type === "parameter") {
      note(node.childForFieldName("name")?.text, isHttpClientType(node.childForFieldName("type")));
    }
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
  return clients;
}

/** What `attributeRoutes` needs of the scan: the other parts of a partial class, its inherited bases, constant resolution, and whose a route attribute's name may be. */
interface RouteContext {
  /** Every part of the type's partial class in its project, itself among them; just itself when it is not partial. */
  parts: DeclaredType[];
  /** Base classes nearest-first, so an action on a concrete controller inherits a base controller's `[RoutePrefix]`, `[Route]`, or `[RouteArea]`. */
  bases: Array<{ type: DeclaredType; context: () => RouteContext }>;
  /** Folds a route template expression (`literal` + `const string` references in the declaring type's scope); undefined when any constant cannot be resolved uniquely. */
  evalTemplate: (expr: RouteTemplateExpr | undefined) => string | null | undefined;
  /** The frameworks an attribute name as written may belong to; empty where the text does not say; null where it is none of theirs (the project's own, or another namespace's). */
  frameworksOf: (written: string[]) => Set<RouteFramework> | null;
}

/** Resolved class-level route attributes for a controller, combining its own attributes with any inherited from its base controller chain. */
interface EffectiveClassRoutes {
  routePrefix?: string | null;
  classRoute?:  string | null;
  areaPrefix?:  string | null;
  routeNames:   Array<{ written: string[]; frameworksOf: RouteContext["frameworksOf"] }>;
}

/**
 * Resolves a controller's own class-level `[RoutePrefix]`, `[Route]`, and `[RouteArea]`, falling back to its nearest
 * base class when the controller itself writes none (matching ASP.NET Web API 2's `Inherit = true` on `RoutePrefix` and
 * ASP.NET Core's inherited `[Route]` on abstract base controllers). Each attribute expression is evaluated in the scope
 * of the class that wrote it so base-class `const string` references and framework usings resolve in the base class.
 */
function effectiveClassRoutes(type: DeclaredType, context: RouteContext): EffectiveClassRoutes {
  const result: EffectiveClassRoutes = {
    routePrefix: context.evalTemplate(type.routePrefix),
    classRoute:  context.evalTemplate(type.classRoute),
    areaPrefix:  context.evalTemplate(type.areaPrefix),
    routeNames:  type.routeNames.map((written) => ({ written, frameworksOf: context.frameworksOf }))
  };
  for (const base of context.bases) {
    const baseCtx = base.context();
    const baseType = base.type;
    if (baseType.routeNames.some((written) => baseCtx.frameworksOf(written) === null)) continue;
    const baseNames = baseType.routeNames.map((written) => ({ written, frameworksOf: baseCtx.frameworksOf }));
    if (result.routePrefix === undefined && baseType.routePrefix !== undefined) {
      result.routePrefix = baseCtx.evalTemplate(baseType.routePrefix);
      result.routeNames.push(...baseNames);
    }
    if (result.classRoute === undefined && baseType.classRoute !== undefined) {
      result.classRoute = baseCtx.evalTemplate(baseType.classRoute);
      result.routeNames.push(...baseNames);
    }
    if (result.areaPrefix === undefined && baseType.areaPrefix !== undefined) {
      result.areaPrefix = baseCtx.evalTemplate(baseType.areaPrefix);
      result.routeNames.push(...baseNames);
    }
  }
  return result;
}

/**
 * The routes a type's attribute-routed actions serve, by the rule a colleague can be told: *an action's routes are its
 * own `Route` templates (or ASP.NET Core's `[HttpGet("t")]`), or, with none, the class's `Route`; a bare verb attribute
 * is no route; whose rules join them is the framework whose namespace the route attributes are read from (written on
 * them, through an alias, or opened by a `using` in scope), and where that is not one, a route is drawn only where every
 * framework the text leaves open would give the same path, its method open.* Web API 2 and MVC 5 put the `RouteArea`
 * and `RoutePrefix` first and let an action's own route replace the class's; ASP.NET Core joins the class's route before
 * an action's own, replaces `[controller]` and `[action]`, and sets a template beginning `/` apart. The method is the verb
 * attributes' (one written as another framework's is not the settled framework's); else, for Web API 2, the one the name
 * starts with in any case, or POST; else any. A part of a partial class draws no route unless it writes the class's
 * route attributes itself, or no part does. Only a class a framework takes for a controller serves, and only its public
 * instance actions; under Web API 2 and MVC 5 only one named `…Controller`. A prefix, route or action name that is not a
 * plain string leaves the paths under it unknown (2026-12-04, measured against Web API 2 itself and by three independent
 * reviews: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-api-routes/README.md).
 */
function attributeRoutes(type: DeclaredType, context: RouteContext): DeclaredRoute[] {
  // A class whose attribute routes are inherited from a base controller must not silently fail when a partial part
  // overrides class attributes, and a base controller's own `Route`/`RoutePrefix` does not duplicate on an abstract base.
  const inherited = effectiveClassRoutes(type, context);
  const hasClassRoute = inherited.classRoute !== undefined;
  const isController = type.isController || inherited.routePrefix !== undefined || hasClassRoute || context.bases.some((base) => base.type.isController);
  // An action whose class inherits `[Route("...")]` from a base controller may have empty `templates` and still be routed by that inherited class route.
  const candidateActions = type.routedActions.filter((action) => action.templates.length > 0 || hasClassRoute);
  if (candidateActions.length === 0 || !isController) return [];
  // A part draws nothing while another part writes route attributes of the class: what joins its routes is not all here
  // (the fourth review of 2026-12-04 found a part's own class `[Route]` taken while another part wrote the prefix).
  const others = context.parts.filter((part) => part !== type);
  if (others.some((part) => part.routePrefix !== undefined || part.classRoute !== undefined || part.areaPrefix !== undefined)) return [];
  // A part may leave `public` or `abstract` to another part; a class a framework selects is public and concrete in all.
  const modifiers = new Set(context.parts.flatMap((part) => part.modifiers));
  if (!type.selectable && !(type.partial && type.enclosedVisible && modifiers.has("public") && type.arity === 0)) return [];
  if (modifiers.has("abstract") || modifiers.has("static")) return [];
  // An attribute none of the frameworks declares (the project's own, or another namespace's) routes nothing.
  if (type.routeNames.some((written) => context.frameworksOf(written) === null)) return [];
  const actions = candidateActions.filter((action) => action.routeNames.every((written) => context.frameworksOf(written) !== null));
  // The frameworks the route attributes leave open: each attribute's, and only ASP.NET Core's where a verb carries the template.
  const all: RouteFramework[] = ["webapi", "mvc5", "core"];
  let open = new Set<RouteFramework>(all);
  const narrow = (written: string[], frameworksOf: RouteContext["frameworksOf"] = context.frameworksOf) => {
    const frameworks = frameworksOf(written);
    if (frameworks && frameworks.size > 0) open = new Set([...open].filter((framework) => frameworks.has(framework)));
  };
  for (const { written, frameworksOf } of inherited.routeNames) narrow(written, frameworksOf);
  for (const action of actions) {
    for (const written of action.routeNames) narrow(written);
    if (action.coreOnly) open = new Set([...open].filter((framework) => framework === "core"));
  }
  if (open.size === 0) open = new Set(all);
  const settled = open.size === 1 ? [...open][0] : undefined;

  const routes: DeclaredRoute[] = [];
  for (const action of actions) {
    const evaluatedTemplates = action.templates.map((expr) => {
      const value = context.evalTemplate(expr);
      return value === null ? undefined : value;
    });
    // The paths each framework left open gives; drawn only where they all give the same.
    const byFramework = [...open].map((framework) => actionPaths(type, inherited, action, evaluatedTemplates, framework));
    const paths = byFramework[0].filter((path) => byFramework.every((others) => others.includes(path)));
    const verbs = action.verbs
      .filter(({ written }) => { const of = context.frameworksOf(written); return settled === undefined || (of !== null && (of.size !== 1 || of.has(settled))); })
      .map(({ verb }) => verb);
    const methods: Array<string | undefined> = verbs.length > 0 ? Array.from(new Set(verbs))
      : action.verbsUnread || settled !== "webapi" ? [undefined]
      : webApiVerbsByName(action.methodName);
    for (const path of paths) {
      for (const method of methods) {
        const name = routeSymbolName(method, path);
        if (!routes.some((route) => route.name === name && route.memberLine === action.memberLine)) routes.push({ name, line: action.line, character: action.character, memberLine: action.memberLine });
      }
    }
  }
  return routes;
}

/**
 * The scan's part in `attributeRoutes` for one type of this file: its partial class's other parts in its project, and
 * whose a route attribute is, as its name is written (`System.Web.Http.Route`), through an alias of the file
 * (`using RouteAttribute = System.Web.Http.RouteAttribute;`), or by the framework namespaces the `using` directives in
 * scope open, the project's `global using`s among them; none where they open none.
 */
/**
 * Resolves a C# `const string` expression written inside a route attribute: a plain identifier looks in the declaring
 * type, its base classes, and enclosing types; a qualified reference (`Type.Const` or `Ns.Type.Const`) resolves the type
 * in the file's scope and reads its `const string` field. Returns `undefined` if any reference cannot be resolved
 * uniquely to a literal constant.
 */
function resolveRouteConstant(
  chain: string[],
  scope: Scope,
  facts: FileFacts,
  seen: FileFacts,
  table: TypeTable,
  narrow: Narrow,
  thisFile: string,
  depth = 0
): string | undefined {
  if (chain.length === 0 || depth > 8) return undefined;
  const constantOf = (record: TypeRecord, fieldName: string): string | undefined => {
    const ownerFacts = table.facts.get(record.file);
    return ownerFacts?.ownConstants.get(record.type.qualifiedName)?.constants.get(fieldName);
  };
  if (chain.length === 1) {
    const fieldName = chain[0];
    for (const enclosing of scope.enclosingTypes) {
      const own = facts.ownConstants.get(enclosing)?.constants.get(fieldName);
      if (own !== undefined) return own;
      const records = narrow(table.byQualifiedName.get(enclosing) ?? []) ?? [];
      for (const record of records) {
        const fromPart = constantOf(record, fieldName);
        if (fromPart !== undefined) return fromPart;
      }
      for (const baseName of inheritedTypes(records, table)) {
        const baseRecords = narrow(table.byQualifiedName.get(baseName) ?? []) ?? [];
        for (const baseRecord of baseRecords) {
          const fromBase = constantOf(baseRecord, fieldName);
          if (fromBase !== undefined) return fromBase;
        }
      }
    }
    return undefined;
  }
  const typeChain = chain.slice(0, -1);
  const fieldName = chain[chain.length - 1];
  const targets = resolveChain(typeChain, scope, seen, table, narrow);
  const values = new Set<string>();
  for (const target of targets) {
    const value = constantOf(target, fieldName);
    if (value !== undefined) values.add(value);
    else {
      for (const baseName of inheritedTypes([target], table)) {
        for (const baseRecord of narrow(table.byQualifiedName.get(baseName) ?? []) ?? []) {
          const inherited = constantOf(baseRecord, fieldName);
          if (inherited !== undefined) values.add(inherited);
        }
      }
    }
  }
  return values.size === 1 ? [...values][0] : undefined;
}

/**
 * Walks the concrete/abstract base class chain of `type` nearest-first, guarding cycles, for inheriting `[RoutePrefix]`
 * / `[Route]` / `[RouteArea]` on base controllers.
 */
function controllerBaseChain(record: TypeRecord, table: TypeTable): TypeRecord[] {
  const result: TypeRecord[] = [];
  const seen = new Set<DeclaredType>([record.type]);
  let queue: TypeRecord[] = directBases(record, table);
  while (queue.length > 0) {
    const next: TypeRecord[] = [];
    for (const base of queue) {
      if (seen.has(base.type)) continue;
      seen.add(base.type);
      result.push(base);
      next.push(...directBases(base, table));
    }
    queue = next;
  }
  return result;
}

function routeContext(type: DeclaredType, facts: FileFacts, seen: FileFacts, thisFile: string, table: TypeTable, narrow: Narrow): RouteContext {
  const project = table.reach.projectOf(thisFile);
  const parts = type.partial
    ? (table.byQualifiedName.get(type.qualifiedName) ?? []).filter((record) => record.type.partial && table.reach.projectOf(record.file) === project).map((record) => record.type)
    : [];
  const opened = new Set(containersOf(type.docScope, seen, table, narrow).flatMap(tier => tier.names).flatMap((container) => { const framework = ROUTE_FRAMEWORKS.get(container); return framework ? [framework] : []; }));
  const bases = controllerBaseChain({ file: thisFile, type }, table).map((baseRecord) => ({
    type: baseRecord.type,
    context: () => {
      const baseFacts = table.facts.get(baseRecord.file) ?? facts;
      const baseSeen = withProjectUsings(baseFacts, baseRecord.file, table, table.reach);
      const baseNarrow = narrowFor(baseRecord.file, table.reach);
      return routeContext(baseRecord.type, baseFacts, baseSeen, baseRecord.file, table, baseNarrow);
    }
  }));
  const evalTemplate = (expr: RouteTemplateExpr | undefined): string | null | undefined => {
    if (expr === undefined) return undefined;
    if (expr === null) return null;
    let out = "";
    for (const part of expr) {
      if ("literal" in part) {
        out += part.literal;
      } else {
        const value = resolveRouteConstant(part.chain, type.docScope, facts, seen, table, narrow, thisFile);
        if (value === undefined) return null;
        out += value;
      }
    }
    return out;
  };
  return {
    parts: parts.includes(type) ? parts : [type, ...parts],
    bases,
    evalTemplate,
    frameworksOf: (written) => {
      // An attribute of the project's own, by the name as written, is no framework's (the fourth review of 2026-12-04:
      // a `RouteAttribute` of the controller's namespace beat the file's `using System.Web.Http`).
      // An alias of the file is read first, as C# prefers it to a namespace's member.
      const alias = attributeAlias(type.docScope, facts, written[0], written.length === 1);
      const expanded = alias ? [...alias.chain, ...written.slice(1)] : written;
      const last = expanded[expanded.length - 1];
      for (const spelling of last.endsWith("Attribute") ? [last] : [last, `${last}Attribute`]) {
        if (resolveSegments([...expanded.slice(0, -1), spelling], alias ?? type.docScope, seen, table, narrow, undefined)) return null;
      }
      if (expanded.length === 1) return opened;
      const framework = ROUTE_FRAMEWORKS.get(expanded.slice(0, -1).join("."));
      return framework ? new Set([framework]) : null;
    }
  };
}

/** The paths one framework gives an action of a type, by its rules of joining and tokens (`attributeRoutes`); none where the text leaves them unknown. */
function actionPaths(type: DeclaredType, effective: EffectiveClassRoutes, action: RoutedAction, evaluatedTemplates: Array<string | undefined>, framework: RouteFramework): string[] {
  const core = framework === "core";
  // Web API 2 and MVC 5 take a class for a controller only by its name (measured: `CatalogController2` answers nothing).
  if (!core && !/.controller$/iu.test(type.name)) return [];
  const known = (value: string | null | undefined): value is string | undefined => value !== null;
  let fulls: Array<string | undefined>;
  if (core) {
    // ASP.NET Core has no `RoutePrefix` or `RouteArea`; a name that reads as one is an alias of its `Route`, or no route.
    if (effective.areaPrefix !== undefined || !known(effective.routePrefix) || !known(effective.classRoute)) return [];
    const before = joinRoute(effective.routePrefix ?? "", effective.classRoute ?? "");
    const hasBefore = effective.routePrefix !== undefined || effective.classRoute !== undefined;
    fulls = evaluatedTemplates.length > 0
      ? evaluatedTemplates.map((template) => (template === undefined ? undefined : template.startsWith("~/") || template.startsWith("/") ? template.replace(/^~?\//u, "") : joinRoute(before, template)))
      : [hasBefore ? before : undefined];
  } else {
    if (!known(effective.routePrefix) || !known(effective.areaPrefix)) {
      fulls = evaluatedTemplates.map((template) => (template?.startsWith("~/") ? template.slice(2) : undefined));
    } else {
      const prefix = joinRoute(effective.areaPrefix ?? "", effective.routePrefix ?? "");
      // A template beginning `/` makes Web API 2 refuse to start; `~/` sets one apart from the prefix.
      fulls = evaluatedTemplates.length > 0
        ? evaluatedTemplates.map((template) => (template === undefined || template.startsWith("/") ? undefined : joinRoute(prefix, template)))
        : [effective.classRoute === undefined || effective.classRoute === null ? undefined : joinRoute(prefix, effective.classRoute)];
    }
  }
  const paths: string[] = [];
  for (const full of fulls) {
    if (full === undefined) continue;
    // An attribute route's `{action}` takes only the action's own name; `[action]` and `[controller]` are ASP.NET Core's
    // tokens alone, which Web API 2 and MVC 5 keep as written (the third review: Web API 2's table holds `[controller]`).
    const token = core ? /\[action\]|\{action(?:[=:?][^{}]*)?\}/iu : /\{action(?:[=:?][^{}]*)?\}/iu;
    if (token.test(full) && action.actionName === null) continue;
    const named = full.replace(new RegExp(token.source, "giu"), action.actionName ?? action.methodName);
    const path = core ? named.replace(/\[controller\]/giu, type.name.replace(/Controller$/u, "")) : named;
    // Another ASP.NET Core token (`[area]`) is set by what the reader does not read: the path is unknown.
    if (core && /\[[A-Za-z_]\w*\]/u.test(path)) continue;
    paths.push(path);
  }
  return paths;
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
  if (parent.type === "let_clause" && node.nextSibling?.type === "=") return true;
  if (parent.type === "join_clause" && node.nextSibling?.type === "in") return true;
  if ((parent.type === "query_expression" || parent.type === "join_into_clause") && node.previousSibling?.type === "into") return true;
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

/**
 * A type as a row's address may hold it: names and shape, never the text as written. A qualified name is its last
 * segment, so that no namespace, and with it no folder's name, is kept (`Acme.Billing.Invoice` is `Invoice`); a tuple
 * is its elements' types without their names; a function pointer and anything this does not spell is one fixed mark.
 */
function reducedType(node: SyntaxNode | null): string {
  switch (node?.type) {
    case "identifier":
    case "predefined_type":
      return node.text;
    case "generic_name": {
      const name = node.namedChildren.find((child) => child.type === "identifier")?.text ?? UNSPELLED_TYPE;
      const list = node.namedChildren.find((child) => child.type === "type_argument_list");
      return `${name}<${(list?.namedChildren ?? []).map((argument) => reducedType(argument)).join(",")}>`;
    }
    case "qualified_name":
    case "alias_qualified_name":
      return reducedType(node.childForFieldName("name"));
    case "nullable_type":
      return `${reducedType(node.childForFieldName("type"))}?`;
    case "array_type": {
      const rank = node.childForFieldName("rank")?.text ?? "[]";
      return `${reducedType(node.childForFieldName("type"))}[${",".repeat(rank.split(",").length - 1)}]`;
    }
    case "pointer_type":
      return `${reducedType(node.childForFieldName("type"))}*`;
    case "ref_type":
    case "scoped_type":
      return reducedType(node.childForFieldName("type") ?? node.namedChildren[0] ?? null);
    case "tuple_type":
      return `(${node.namedChildren.map((element) => reducedType(element.childForFieldName("type") ?? element.namedChildren[0] ?? null)).join(",")})`;
    default:
      return UNSPELLED_TYPE;
  }
}

/** The modifiers that make two overloads two: `M(int)` and `M(ref int)` are told apart, `params` and `this` tell nothing apart. */
const OVERLOAD_MODIFIERS: ReadonlySet<string> = new Set(["ref", "out", "in"]);

/**
 * A method's or constructor's parameter list for its row's address: its type parameters' names, then each parameter's
 * reduced type with the modifier that is part of its overload. No parameter's name, default or attribute is read.
 */
function reducedParameters(parameterList: SyntaxNode, typeParameters: readonly string[]): string | undefined {
  return reducedParameterList(writtenParameters(parameterList).map((parameter) => {
    const modifier = parameter.modifiers.find((word) => OVERLOAD_MODIFIERS.has(word));
    return `${modifier ? `${modifier} ` : ""}${reducedType(parameter.type)}`;
  }), typeParameters);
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

/** Only getters visible outside the declaring class, including expression-bodied properties. */
function staticGetter(node: SyntaxNode, modifiers: Set<string>): DeclaredMember["staticGetter"] {
  if (node.type !== "property_declaration" || !modifiers.has("static") || node.hasError) return undefined;
  const getter = node.childForFieldName("accessors")?.namedChildren.find(accessor => fieldText(accessor, "name") === "get");
  if (!getter && node.childForFieldName("value")?.type !== "arrow_expression_clause") return undefined;
  const restricted = getter && modifiersOf(getter);
  const access = restricted?.size ? restricted : modifiers;
  if (access.has("public")) return "public";
  return access.has("internal") && !access.has("private") ? "internal" : undefined;
}

class FileExtractor {
  private readonly locals = new Map<number, Set<string>>();
  private readonly outside = new Set<string>();
  readonly facts: FileFacts = {
    blocks:         [{ namespace: "", parent: 0, usings: [] }],
    globalUsings:   [],
    types:          [],
    nameUses:       [],
    peerMemberUses: [],
    configUses:     [],
    routeUses:      [],
    sqlUses:        [],
    tableUses:      [],
    dynamic:        { appSettingsKeys: [], configurationIndexerKeys: [], reflectionTypeNames: [], hangfireTargets: [] },
    unreadLines:    [],
    procedureNames: [],
    procedureCommands: [],
    constantStrings: [],
    contractUses:    [],
    ownConstants:    new Map(),
    declarations:    new Map(),
    variables:       new Map(),
    endpoints:       { maps: [], hubs: [], mounts: [], groupMethods: [] }
  };

  extract(root: SyntaxNode): FileFacts {
    this.facts.variables = fileVariables(root, this.locals, this.outside);
    let scope: Scope = { block: 0, enclosingTypes: [], partial: false };
    for (const child of sectionedChildren(root)) {
      if (child.type === "file_scoped_namespace_declaration") {
        scope = this.enterNamespace(child, scope);
        continue;
      }
      if (child.type === "global_statement") this.facts.program = {};
      this.visitDeclaration(child, scope);
    }
    return this.facts;
  }

  private enterNamespace(node: SyntaxNode, scope: Scope): Scope {
    const namespace = joinNames(this.facts.blocks[scope.block].namespace, fieldText(node, "name"));
    const block = this.facts.blocks.push({ namespace, parent: scope.block, usings: [] }) - 1;
    return { ...scope, block };
  }

  private visitDeclaration(node: SyntaxNode, scope: Scope): void {
    if (node.type === "using_directive") {
      this.recordUsing(node, scope);
      return;
    }
    if (node.type === "namespace_declaration") {
      const inner = this.enterNamespace(node, scope);
      const body = node.childForFieldName("body");
      for (const child of body ? sectionedChildren(body) : []) {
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

  private recordUsing(node: SyntaxNode, scope: Scope): void {
    const alias   = node.childForFieldName("name");
    const targets = node.namedChildren.filter((child) => ["qualified_name", "identifier", "alias_qualified_name", "generic_name"].includes(child.type));
    if (alias) {
      const target = targets.find((candidate) => !candidate.equals(alias)) ?? null;
      const chain  = identifierChain(target);
      if (chain) {
        const block = target && aliasQualifier(target) === "global" ? 0 : scope.block;
        (this.facts.blocks[scope.block].aliases ??= []).unshift({ name: alias.text, block, chain, arities: arityChain(target) ?? undefined });
      }
      return;
    }
    if (node.children.some((child) => child.type === "static")) {
      const target = targets[0] ?? null;
      const chain  = identifierChain(target);
      if (chain) this.recordNameUse(chain, scope, arityChain(target));
      this.visitChainGenericArguments(target, scope);
      return;
    }
    const target = targets[0];
    if (!target) return;
    const opened = target.text.replace(/\s+/g, "").replace(/^global::/u, "");
    this.facts.blocks[scope.block].usings.push(opened);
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
    const pending: Array<{ name: string; expr: RouteTemplateExpr }> = [];
    for (const field of sectionedBody(node).filter((child) => child.type === "field_declaration")) {
      if (!modifiersOf(field).has("const")) continue;
      const declaration = field.namedChildren.find((child) => child.type === "variable_declaration");
      const type = declaration?.childForFieldName("type")?.text.replace(/\s+/gu, "");
      if (type !== "string" && type !== "String" && type !== "System.String") continue;
      for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
        const name  = declarator.childForFieldName("name")?.text;
        const value = declarator.namedChildren.find((child) => child.type !== "identifier");
        const inner = value?.type === "equals_value_clause" ? value.namedChildren[0] : value;
        const text  = stringLiteralValue(inner);
        if (name && text !== undefined) {
          constants.set(name, text);
        } else if (name && inner) {
          const expr = routeExprOf(inner);
          if (expr) pending.push({ name, expr });
        }
      }
    }
    // Fold intra-class `const string` concatenations (e.g. `const string Prefix = Base + "/orders";`) in a bounded fixed-point pass.
    for (let pass = 0; pass < 4 && pending.length > 0; pass += 1) {
      let progressed = false;
      for (let i = pending.length - 1; i >= 0; i -= 1) {
        const item = pending[i];
        let out = "";
        let ok = true;
        for (const part of item.expr ?? []) {
          if ("literal" in part) {
            out += part.literal;
          } else if (part.chain.length === 1 && constants.has(part.chain[0])) {
            out += constants.get(part.chain[0])!;
          } else {
            ok = false;
            break;
          }
        }
        if (ok) {
          constants.set(item.name, out);
          pending.splice(i, 1);
          progressed = true;
        }
      }
      if (!progressed) break;
    }
    this.facts.ownConstants.set(qualifiedName, { partial, constants });
  }

  private visitType(node: SyntaxNode, scope: Scope, enclosedVisible = true): void {
    const nameNode = node.childForFieldName("name");
    if (!nameNode) {
      this.visitExpression(node, scope);
      return;
    }
    const modifiers     = modifiersOf(node);
    const kind          = TYPE_KINDS[node.type];
    const qualifiedName = joinNames(scope.enclosingTypes[0] ?? this.facts.blocks[scope.block].namespace, nameNode.text);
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
      routedActions:  [],
      selectable:     kind === "class" && enclosedVisible && modifiers.has("public") && !modifiers.has("abstract") && !modifiers.has("static") && typeParameterNames(node).length === 0,
      enclosedVisible,
      modifiers:      [...modifiers],
      routeNames:     [],
      serviceContracts: [],
      docScope:       scope
    };
    const typeParams = [...(scope.typeParameters ?? []), ...declared.typeParameters];
    const spelled = `${declared.name}${declared.typeParameters.length > 0 ? `<${declared.typeParameters.join(",")}>` : ""}`;
    const inner: Scope = {
      ...scope,
      enclosingTypes: [qualifiedName, ...scope.enclosingTypes],
      partial: declared.partial,
      ...(typeParams.length > 0 ? { typeParameters: typeParams } : {}),
      holder: scope.holder ? `${scope.holder}.${spelled}` : spelled
    };
    declared.docScope = inner;
    this.recordOwnConstants(node, qualifiedName, declared.partial);

    for (const attribute of attributesOf(node)) {
      if (attribute.name === "RoutePrefix" || attribute.name === "Route") {
        // As written: ASP.NET Core's `[controller]` is replaced only where its joining applies (`attributeRoutes`). One that
        // is neither a plain string nor a resolvable `const string` expression leaves every path under it unknown, not empty.
        const written: RouteTemplateExpr = attribute.positional.length === 0 ? [{ literal: "" }] : routeExprOf(attribute.positional[0]);
        if (attribute.name === "Route") declared.classRoute = written;
        else declared.routePrefix = written;
        declared.isController = true;
        declared.routeNames.push(writtenName(attribute));
      } else if (attribute.name === "RouteArea") {
        // MVC 5 puts an area's prefix, its name unless `AreaPrefix` says otherwise, before the `RoutePrefix`.
        const area: RouteTemplateExpr = attribute.named.has("AreaPrefix")
          ? routeExprOf(attribute.named.get("AreaPrefix"))
          : attribute.positional.length === 0 ? [{ literal: "" }] : routeExprOf(attribute.positional[0]);
        declared.areaPrefix = area;
        declared.routeNames.push(writtenName(attribute));
      } else if (attribute.name === "Table") {
        const table  = literalOf(attribute.positional[0]);
        const schema = literalOf(attribute.named.get("Schema"));
        const mapped = this.linqToSqlName(attribute);
        if (table) this.facts.tableUses.push({ parts: [{ literal: schema ? `${schema}.${table}` : table }], scope: inner });
        // A type's attribute is bound where the type is declared, not inside it.
        else if (mapped) this.facts.tableUses.push({ parts: [{ literal: mapped.name }], scope, kinds: LINQ_TABLE_KINDS, linqAttribute: mapped.written });
      } else if (this.aliasedName(attribute, scope) === "Table") {
        const mapped = this.linqToSqlName(attribute);
        if (mapped) this.facts.tableUses.push({ parts: [{ literal: mapped.name }], scope, kinds: LINQ_TABLE_KINDS, linqAttribute: mapped.written });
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
          for (const member of sectionedChildren(child)) {
            if (member.type in TYPE_KINDS) {
              this.visitType(member, inner, enclosedVisible && modifiers.has("public"));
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
    this.recordServiceContracts(node, declared);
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
        if (nameNode && published) this.recordRoutes(node, nameNode, owner, modifiers);
        for (const attribute of attributesOf(node)) {
          const mapped = attribute.name === "Function" || this.aliasedName(attribute, scope) === "Function" ? this.linqToSqlName(attribute) : undefined;
          const composable = attribute.named.get("IsComposable")?.text.replace(/[\s()]/gu, "") === "true";
          if (mapped) this.facts.tableUses.push({ parts: [{ literal: mapped.name }], scope, kinds: composable ? LINQ_FUNCTION_KINDS : LINQ_PROCEDURE_KINDS, linqAttribute: mapped.written });
        }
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

    const getter = staticGetter(node, modifiers);
    let reader: ReadingMethod | undefined;
    for (const nameNode of names) {
      const member: DeclaredMember = {
        name:           nameNode.text,
        kind,
        line:           nameNode.startPosition.row + 1,
        character:      nameNode.startPosition.column + 1,
        documentation,
        typeReferences: typeReferences.length > 0 ? typeReferences : undefined,
        published,
        ...(getter ? { staticGetter: getter } : {}),
        ...(parameterTypes ? { parameterTypes } : {}),
        ...(typeParameters.length > 0 ? { typeParameters } : {}),
        ...(parameterList ? { reducedParameters: reducedParameters(parameterList, typeParameters) } : {}),
        docScope:       scope
      };
      owner.members.push(member);
      if (published && kind === "method") {
        const { name, line, character } = member;
        reader = { symbol: { name, kind, location: { line, character } }, locals: this.locals.get(node.startIndex) };
      }
    }

    const memberScope = typeParameters.length > 0
      ? { ...scope, typeParameters: [...(scope.typeParameters ?? []), ...typeParameters] }
      : scope;
    const body = reader && node.childForFieldName("body");
    for (const child of node.namedChildren) {
      if (child.type === "modifier") continue;
      this.visitExpression(child, memberScope, body?.equals(child) ? reader : undefined);
    }
  }

  /**
   * The name an attribute written as a `using` alias of a type stands for (`using Tbl = …TableAttribute;`), `Attribute` off.
   */
  private aliasedName(attribute: DeclaredAttribute, scope: Scope): string | undefined {
    const chain = attributeAlias(scope, this.facts, attribute.name)?.chain;
    return chain ? chain[chain.length - 1].replace(/Attribute$/u, "") : undefined;
  }

  /**
   * The name a mapping attribute that may be LINQ to SQL's gives (`[Table(Name = "dbo.X")]` on a class,
   * `[Function(Name = "dbo.usp_X")]` on a method), and the attribute's name as written: its `Name`, a string literal.
   * Whether the attribute is LINQ to SQL's is judged where the workspace's types are known ({@link isLinqToSqlAttribute}).
   * Entity Framework's `[Table("X")]` gives its name by place, and is read where `[Table]` is.
   */
  private linqToSqlName(attribute: DeclaredAttribute): { name: string; written: string[] } | undefined {
    const name = wholeLiteral(attribute.named.get("Name"));
    const written = (attribute.node.childForFieldName("name")?.text ?? "").replace(/\s+/gu, "").replace(/^global::/u, "").split(".");
    return name === undefined ? undefined : { name, written };
  }

  /**
   * An action an attribute routes, as its own text writes it, for `attributeRoutes` to name its routes: its `Route`
   * templates and ASP.NET Core's verb attributes that carry one, or, for an action with none, the class's `Route`. A
   * verb attribute without a template is no route (measured against Web API 2 itself on 2026-12-04:
   * `[RoutePrefix("api/other")]` and a bare `[HttpPut]` answer nothing at `api/other`; BlogEngine's `LookupsController`
   * carried the untrue route "PUT "). An action is one the framework would select: a public instance method that
   * overrides nothing and is not `[NonAction]`.
   */
  private recordRoutes(node: SyntaxNode, nameNode: SyntaxNode, owner: DeclaredType, modifiers: ReadonlySet<string>): void {
    const verbs: RoutedAction["verbs"] = [];
    const templates: RouteTemplateExpr[] = [];
    const routeNames: string[][] = [];
    let verbsUnread = false;
    let coreOnly = false;
    let nonAction = false;
    let actionName: string | null | undefined;
    let first: SyntaxNode | undefined;
    for (const attribute of attributesOf(node)) {
      const verb = HTTP_VERB_ATTRIBUTES.get(attribute.name);
      if (verb !== undefined) {
        verbs.push({ verb, written: writtenName(attribute) });
        first ??= attribute.node;
        if (attribute.positional.length > 0) {
          templates.push(routeExprOf(attribute.positional[0]));
          coreOnly = true;
        }
      } else if (attribute.name === "AcceptVerbs") {
        first ??= attribute.node;
        for (const argument of attribute.positional) {
          const value = literalOf(argument);
          if (value) verbs.push({ verb: value.toUpperCase(), written: writtenName(attribute) });
          else verbsUnread = true;
        }
        // ASP.NET Core's `[AcceptVerbs("GET", Route = "items")]` carries the action's own template.
        if (attribute.named.has("Route")) {
          templates.push(routeExprOf(attribute.named.get("Route")));
          coreOnly = true;
        }
      } else if (attribute.name === "Route") {
        first ??= attribute.node;
        templates.push(attribute.positional.length === 0 ? [{ literal: "" }] : routeExprOf(attribute.positional[0]));
        routeNames.push(writtenName(attribute));
      } else if (attribute.name === "NonAction") {
        nonAction = true;
      } else if (attribute.name === "ActionName") {
        actionName = literalOf(attribute.positional[0]) ?? null;
      }
    }
    // Only a public instance method that overrides nothing and is not `[NonAction]` is an action, with a route of its own
    // or not (the third review of 2026-12-04: Web API 2's route table holds no `[Route]` of an internal, protected,
    // static or `[NonAction]` member). Keep a method with verb attributes even when the class has no own `[Route]` so an
    // inherited base-controller `[Route]` can supply the template during `attributeRoutes`.
    if (!modifiers.has("public") || modifiers.has("static") || modifiers.has("override") || nonAction) return;
    if (templates.length === 0 && owner.classRoute === undefined && verbs.length === 0 && owner.bases.length === 0) return;
    const at = first ?? node;
    owner.routedActions.push({ methodName: nameNode.text, actionName, templates, verbs, verbsUnread, routeNames, coreOnly, line: at.startPosition.row + 1, character: at.startPosition.column + 1, memberLine: nameNode.startPosition.row + 1 });
  }

  /**
   * The SOAP service contract a type declares, or the ones a generated proxy names, by the rule in three sentences of
   * the probe of 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md),
   * each name written as `openings.ts` writes it (`serviceContractName`), a name XML would escape declaring nothing (`isPlainXmlName`):
   * - an interface or a class with `[ServiceContract]` declares its `Name` (else the type's name) in its `Namespace`
   *   (else `http://tempuri.org/`); one the generator marked `[GeneratedCode]` is a client's copy, and names it
   *   instead;
   * - a class an `.asmx` file's directive names, in the code-behind file it names (`<%@ WebService Class="…"
   *   CodeBehind="…" %>`), is an ASMX service, and declares its `[WebService]` `Name` (else, or when empty, the class's
   *   name) followed by `Soap`, in its `[WebService]` `Namespace` (else `http://tempuri.org/`): the attribute is read here,
   *   for every class (`DeclaredType.asmx`), and the door given where an `.asmx` names the class (`asmxServices`);
   * - a class deriving from `SoapHttpClientProtocol` or WSE's `WebServicesClientProtocol` is an ASMX proxy, and names
   *   each `[WebServiceBinding]`'s `Name` in its `Namespace`.
   * Each value is a string literal written in the attribute. One written otherwise, a constant or an expression, is not
   * followed, and the attribute then declares and names nothing; nor does a generic contract without a `Name`, whose
   * contract name WCF builds from its type arguments. The page method and the abstract and the partial service are the
   * first review's of 2026-12-04. A second sign of a client's copy, the type argument of a `ClientBase<>` of the same
   * file, was taken out after the second review found it read a service's own contract as a copy (a client's base over
   * another interface of the same last name): a copy without its mark reads as a second declaration, which joins
   * nothing, where the sign could draw a false line.
   */
  private recordServiceContracts(node: SyntaxNode, declared: DeclaredType): void {
    const attributes = attributesOf(node);
    /**
     * An argument's literal, by the property it sets (`Name = "…"`), by the constructor's parameter it names (`name: "…"`)
     * or by its place among the arguments that name none: undefined when the attribute does not write it, null when it
     * writes something else than a string literal.
     */
    const argument = (attribute: DeclaredAttribute, name: string, position?: number, parameter?: string): string | null | undefined => {
      const parameterOf = (value: SyntaxNode): string | undefined => {
        // The grammar gives `name: …` a `name` field followed by its `:` (and `Name = …` the same field followed by `=`).
        const named = value.parent?.type === "attribute_argument" ? value.parent.childForFieldName("name") : null;
        return named && named.nextSibling?.type === ":" ? named.text : undefined;
      };
      // An argument named by its parameter keeps its place when it stands in it (C#'s non-trailing named arguments), so a
      // place is counted over every argument, and one at the place that names another parameter is no value for it.
      const placed = position === undefined ? undefined : attribute.positional[position];
      const written = attribute.named.get(name)
        ?? (parameter === undefined ? undefined : attribute.positional.find((value) => parameterOf(value) === parameter))
        ?? (placed !== undefined && parameterOf(placed) === undefined ? placed : undefined);
      return written === undefined ? undefined : (wholeLiteral(written) ?? null);
    };
    const at = (attribute: DeclaredAttribute | undefined): Pick<DeclaredRoute, "line" | "character"> => {
      const place = attribute?.node ?? node.childForFieldName("name") ?? node;
      return { line: place.startPosition.row + 1, character: place.startPosition.column + 1 };
    };
    const typeName = declared.name.replace(/^@/u, "");
    const behavior = attributes.find((attribute) => attribute.name === "ServiceBehavior");
    if (behavior && declared.kind === "class") {
      const configuredService = argument(behavior, "ConfigurationName");
      if (typeof configuredService === "string" && configuredService !== "") declared.serviceConfigurationName = configuredService;
      else if (configuredService === null) declared.serviceConfigurationName = "";
    }
    const contract = attributes.find((attribute) => attribute.name === "ServiceContract");
    if (contract && (declared.kind === "interface" || declared.kind === "class")) {
      // The name a configuration's `contract` names the contract by, where it is not the type's full name: a generated
      // service reference writes `ConfigurationName = "ServiceReference.ISocialNetwork"` (the fresh review of 2026-12-04).
      // A non-literal ConfigurationName (null) stores "" so CLR full name does not match by mistake.
      const configured = argument(contract, "ConfigurationName");
      if (typeof configured === "string" && configured !== "") declared.configurationName = configured;
      else if (configured === null) declared.configurationName = "";
      const name      = argument(contract, "Name");
      const namespace = argument(contract, "Namespace");
      // An empty `Name` is no name: WCF and ASMX then take the type's (the second review of the ASMX rule, its c01).
      const named = name === "" ? undefined : name;
      if (named === null || namespace === null || (named === undefined && declared.arity > 0) || !isPlainXmlName(named ?? typeName)) return;
      const written = serviceContractName(namespace ?? DEFAULT_SERVICE_NAMESPACE, named ?? typeName);
      if (attributes.some((attribute) => attribute.name === "GeneratedCode")) this.facts.contractUses.push(written);
      else declared.serviceContracts.push({ name: written, ...at(contract) });
      return;
    }
    if (declared.kind !== "class") return;
    if (declared.bases.some((base) => SOAP_CLIENT_BASES.has(base.chain[base.chain.length - 1]))) {
      for (const binding of attributes.filter((attribute) => attribute.name === "WebServiceBinding")) {
        const name      = argument(binding, "Name", 0, "name");
        const namespace = argument(binding, "Namespace", 1, "ns");
        if (name && namespace !== null) this.facts.contractUses.push(serviceContractName(namespace ?? DEFAULT_SERVICE_NAMESPACE, name));
      }
      return;
    }
    // What the class would serve were an `.asmx` to name it; whether one does is the scan's to say (`asmxDoors`).
    const service   = attributes.find((attribute) => attribute.name === "WebService");
    const name      = service ? argument(service, "Name") : undefined;
    const namespace = service ? argument(service, "Namespace") : undefined;
    const named = name === "" ? undefined : name;
    if (named === null || namespace === null || !isPlainXmlName(named ?? typeName)) return;
    declared.asmx = { name: serviceContractName(namespace ?? DEFAULT_SERVICE_NAMESPACE, `${named ?? typeName}Soap`), ...at(service), attributed: service !== undefined };
  }

  /** A string expression that reads like SQL is kept, to be folded and searched for the objects it names. */
  private recordStringUse(parts: StringPart[], scope: Scope, node: SyntaxNode): void {
    const written = parts.map((part) => ("literal" in part ? part.literal : " ")).join("");
    if (SQL_STRING_VERB.test(written)) {
      const provider = sqlProviderForNode(node);
      this.facts.sqlUses.push(provider ? { parts, scope, provider } : { parts, scope });
    }
  }

  /** The URL of an HTTP client call: the argument itself, or the relative part of `new Uri(base, relative)`. */
  private recordRouteUse(method: string | undefined, argument: SyntaxNode | null | undefined, scope: Scope, client?: string | true): void {
    let expression = argument;
    if (expression?.type === "object_creation_expression" && expression.childForFieldName("type")?.text === "Uri") {
      const arguments_ = expression.childForFieldName("arguments")?.namedChildren.filter((child) => child.type === "argument") ?? [];
      expression = (arguments_.length > 1 ? arguments_[1] : arguments_[0])?.namedChildren[0] ?? null;
    }
    const parts = stringParts(expression);
    if (parts) this.facts.routeUses.push({ method, parts, scope, ...(client === undefined ? {} : { client }) });
  }

  /**
   * Keep direct reads apart from bare type uses. Each chain is stored once per scope and use, with a shared
   * reference to each distinct caller. A method's reads are visited together, so only the last can repeat. Every
   * file's uses are kept from the first pass to the second, and on WebsitePanel's trunk a file wrote each name in its
   * scope 2.7 times over, 64 MB of uses that drew nothing, and each identifier as a string of its own, 26,054 names
   * held 659,579 times (2026-12-04, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/README.md`).
   */
  private readonly usesByScope = new Map<Scope, Map<string, NameUse>>();
  private usesIn(scope: Scope): Map<string, NameUse> {
    let uses = this.usesByScope.get(scope);
    if (!uses) this.usesByScope.set(scope, (uses = new Map<string, NameUse>()));
    return uses;
  }

  private recordNameUse(chain: string[], scope: Scope, arities?: number[] | null, value = false, reader?: DependencyEntry["fromSymbol"], global = false): void {
    const kept = arities && arities.length === chain.length ? arities : undefined;
    const key = `${chain.join(".")}\u0000${kept?.join(",") ?? ""}\u0000${value ? "v" : ""}${reader ? "r" : ""}${global ? "g" : ""}`;
    const uses = this.usesIn(scope);
    let use = uses.get(key);
    if (!use) {
      use = { chain: chain.map(internedName), scope, ...(kept ? { arities: kept } : {}), ...(value ? { value: true } : {}), ...(global ? { global: true } : {}) };
      uses.set(key, use);
      this.facts.nameUses.push(use);
      if (scope.partial && !global) this.recordPeerMemberUse(use.chain[0], scope);
    }
    if (reader && use.readers?.at(-1) !== reader) (use.readers ??= []).push(reader);
  }

  /** An identifier used inside a partial type, which a peer half may declare, kept once in its scope as a name use is. */
  private recordPeerMemberUse(member: string, scope: Scope): void {
    const uses = this.usesIn(scope);
    const key = `\u0001${member}`;
    if (uses.has(key)) return;
    const use = { chain: [internedName(member)], scope };
    uses.set(key, use);
    this.facts.peerMemberUses.push(use);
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

  /** The operands of a concatenation read whole: each is walked for the names it may hold, but no string of it is read again. */
  private visitConcatenated(node: SyntaxNode, scope: Scope, method?: ReadingMethod): void {
    for (const child of node.namedChildren) {
      if (child.type === "string_literal" || child.type === "verbatim_string_literal" || child.type === "raw_string_literal") continue;
      if ((child.type === "binary_expression" || child.type === "parenthesized_expression") && stringParts(child)) this.visitConcatenated(child, scope, method);
      else if (child.type === "interpolated_string_expression") for (const part of child.namedChildren.filter((candidate) => candidate.type === "interpolation")) this.visitExpression(part, scope, method);
      else this.visitExpression(child, scope, method);
    }
  }

  /** Walks everything below a declaration, recording each name that may refer to a type. */
  private visitExpression(node: SyntaxNode, scope: Scope, reader?: ReadingMethod): void {
    if (node.type === "string_literal" || node.type === "verbatim_string_literal") {
      const parts = stringParts(node);
      if (parts) this.recordStringUse(parts, scope, node);
      return;
    }
    if (LITERAL_NODES.has(node.type)) return;

    switch (node.type) {
      // These can still name types. A write or a name is no read, and a nested function owns its own body.
      case "local_function_statement":
      case "anonymous_method_expression":
      case "ERROR":
        reader = undefined;
        break;
      case "argument":
        if (reader && node.children.some(child => child.type === "out" || child.type === "ref")) reader = undefined;
        break;
      case "assignment_expression": {
        const left = node.childForFieldName("left");
        for (const child of node.namedChildren) this.visitExpression(child, scope, left?.equals(child) ? undefined : reader);
        return;
      }
      case "binary_expression":
      case "interpolated_string_expression": {
        const parts = stringParts(node);
        if (parts) this.recordStringUse(parts, scope, node);
        // A concatenation is read once, whole, with its holes: its strings are not read again one by one, which would
        // read a name a hole touches (`"EXEC usp_Report" + period`) as whole.
        if (parts && node.type === "binary_expression") {
          this.visitConcatenated(node, scope, reader);
          return;
        }
        break;
      }
      case "invocation_expression": {
        const callee   = node.childForFieldName("function") ?? node.namedChildren[0];
        if (callee?.type === "identifier" && callee.text === "nameof") reader = undefined;
        const nameNode = callee?.type === "member_access_expression" ? callee.childForFieldName("name") : callee;
        const name     = nameNode?.type === "generic_name" ? identifierChain(nameNode)?.[0] : nameNode?.type === "identifier" ? nameNode.text : undefined;
        const method   = name === undefined ? undefined : HTTP_CLIENT_METHODS.get(name);
        if (method !== undefined) {
          const argument = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
          this.recordRouteUse(method, argument?.namedChildren[0], scope, callee?.type === "member_access_expression" ? clientOf(callee.childForFieldName("expression")) : undefined);
        }
        break;
      }
      case "using_directive":
        this.recordUsing(node, scope);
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
        // C# 10 extended property pattern (`item is { Sub.Target: 2 }`): names members of the matched value, never a static type.
        if (node.parent?.type === "subpattern" && node.nextSibling?.type === ":") {
          if (scope.partial && isPatternOnThis(node.parent)) {
            const first = identifierChain(node)?.[0];
            if (first) this.recordPeerMemberUse(first, scope);
          }
          return;
        }
        const chain    = identifierChain(node);
        const nameNode = node.childForFieldName("name");
        const expression = node.childForFieldName("expression");
        if (chain) {
          // A member access stands where a value does (`site.Version`), except inside `x is Model.Order` or after
          // `global::` (`global::Status.Ok`), neither of which can ever bind to a local variable.
          const pattern = node.parent?.type === "constant_pattern";
          const qualifier = aliasQualifier(node);
          const global = qualifier === "global";
          const value = !qualifier && !(pattern && node.parent?.parent?.type === "is_pattern_expression");
          const visible = global || (!qualifier && !reader?.locals?.has(chain[0]) && !this.outside.has(chain[0]));
          const source = reader && visible && !pattern && !node.hasError ? reader.symbol : undefined;
          this.recordNameUse(chain, scope, arityChain(node), value, source, global);
          this.visitChainGenericArguments(node, scope);
          return;
        } else if (isThis(expression)) {
          // `this.member` names a member of this type, never a type: in a partial type, one a peer half may declare.
          const member = identifierChain(nameNode)?.[0];
          if (member && scope.partial) this.recordPeerMemberUse(member, scope);
        } else if (expression) {
          this.visitExpression(expression, scope, reader);
        }
        if (nameNode?.type === "generic_name") this.visitGenericArguments(nameNode, scope);
        return;
      }
      case "generic_name": {
        const identifier = node.namedChildren.find((child) => child.type === "identifier");
        const isGenericCall = node.parent?.type === "invocation_expression" && node.parent.childForFieldName("function")?.equals(node) === true;
        if (isGenericCall) {
          if (scope.partial && identifier) this.recordPeerMemberUse(identifier.text, scope);
        } else if (identifier) {
          this.recordNameUse([identifier.text], scope, [typeArgumentCount(node)]);
        }
        this.visitGenericArguments(node, scope);
        return;
      }
      case "alias_qualified_name": {
        const nameNode = node.childForFieldName("name");
        if (nameNode) this.visitExpression(nameNode, scope);
        return;
      }
      case "identifier":
        if (isMemberNamePlace(node)) {
          if (scope.partial && isOwnPeerMemberPlace(node, scope)) {
            this.recordPeerMemberUse(node.text, scope);
          }
          return;
        }
        if (!isDeclaredName(node)) this.recordNameUse([node.text], scope, [0], !isTypePlace(node));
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
          this.visitExpression(child, scope, reader);
        }
        return;
      }
      default:
        break;
    }

    for (const child of node.namedChildren) {
      this.visitExpression(child, scope, reader);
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
    this.recordRouteUse(method && method[0] === "HttpMethod" ? method[1]?.toUpperCase() : undefined, arguments_[1].namedChildren[0], scope, true);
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
  if (fileIndex === undefined || fileIndex !== factsRun) {
    factsCache.clear();
    names.clear();
  }
  factsRun = fileIndex;
}

/** One string for each identifier the run's kept uses name, however many files and scopes write it. */
const names = new Map<string, string>();
function internedName(name: string): string {
  const kept = names.get(name);
  if (kept !== undefined) return kept;
  names.set(name, name);
  return name;
}

/** A line that is a conditional directive, `#if`, `#elif`, `#else` or `#endif`, with what follows its name. */
const CONDITIONAL_DIRECTIVE = /^[ \t]*#[ \t]*(if|elif|else|endif)\b(.*)$/u;

/**
 * The value of a directive's condition in the build the reader reads a split section as: one that defines the symbols
 * the file itself defines (`#define`, less those it undefines), and no other, as Roslyn reads a file given no symbol.
 * Every other name but `true` and `false` is taken as not defined. Undefined when the condition is not read whole.
 */
function conditionInBuild(written: string, defined: ReadonlySet<string>): boolean | undefined {
  return constantCondition(written.replace(/\/\/.*$/u, "").replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (name) => (name === "true" || name === "false" ? name : defined.has(name) ? "true" : "false")));
}

/** Whether a text holds a conditional directive at all, so that a file with none is parsed once. */
const CONDITIONAL_DIRECTIVE_ANYWHERE = /^[ \t]*#[ \t]*if\b/mu;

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

/**
 * The text with each conditional section that splits a construct read in one branch alone: a section any branch
 * of which leaves a brace, a parenthesis or a bracket open, or closes one it did not open (log4net's `#if !NETCF`
 * around a `try {` whose `} finally { … }` stands in a second `#if`), or that the grammar could not read a line of
 * (`readsInError`: a class's header in `#if NETCF` … `#else`, with no bracket in it). The grammar reads a section as one
 * construct of its own, so it cannot read one that splits a statement or a declaration: it pairs the braces otherwise
 * than any build does, and the methods after it were read as local functions, neither drawn nor said unread
 * (`RollingFileAppender.cs`, 2026-12-04). C# compiles one branch of each section; the reader reads the branch the
 * build that defines only the file's own `#define`s compiles ({@link conditionInBuild}: `#if !NETCF` and not
 * `#if NETCF`, an `#else` where no condition before it holds, none where none does), as Roslyn reads a file given no
 * symbol, with the section's directives and its other branches written over in spaces ({@link inSpaces}), their lines
 * kept and the other branches' lines that hold anything said unread. Not the first branch: log4net writes
 * `#if NETSTANDARD` before branches only an older build compiles, and its first branch, read alone, left a `using {`
 * open. A section whose every branch closes what it opens, and that the grammar reads, is read in every branch, as
 * before. Brackets are counted, and directives found, outside comments, strings, characters and interpolations
 * ({@link codeLines}); a section inside a chosen branch is judged on its own. Lines are counted at line feeds alone, as
 * the grammar counts its rows.
 */
function withoutSplitSections(text: string, readsInError: (from: number, to: number) => boolean = () => false): { text: string; unread: LineSpan[]; written: number[] } {
  const lines = text.split("\n");
  const code  = codeLines(lines);
  // The file's own symbols, as `#define` and `#undef` set them at its head.
  const defined = new Set<string>();
  for (const line of lines) {
    const definition = /^[ \t]*#[ \t]*(define|undef)[ \t]+([\p{L}_][\p{L}\p{N}_]*)/u.exec(line);
    if (definition) {
      if (definition[1] === "define") defined.add(definition[2]);
      else defined.delete(definition[2]);
    }
  }
  // The sections, outermost first, each with its branches' first lines and its #endif's line.
  interface Section { branches: number[]; end: number; split: boolean }
  const sections: Section[] = [];
  const open: Section[] = [];
  const directiveOf = (line: number): RegExpExecArray | null => (code.startsInCode[line] ? CONDITIONAL_DIRECTIVE.exec(lines[line].replace(/\r$/u, "")) : null);
  lines.forEach((_, index) => {
    const directive = directiveOf(index);
    if (!directive) return;
    const name = directive[1];
    if (name === "if") {
      const section: Section = { branches: [index], end: -1, split: false };
      sections.push(section);
      open.push(section);
    } else if (open.length > 0) {
      const top = open[open.length - 1];
      if (name === "endif") {
        top.end = index;
        open.pop();
      } else {
        top.branches.push(index);
      }
    }
  });
  for (const section of sections) {
    if (section.end < 0) continue;
    // Lines counted from 1, as the grammar's unread lines are.
    if (readsInError(section.branches[0] + 1, section.end + 1)) section.split = true;
    const bounds = [...section.branches, section.end];
    for (let branch = 0; branch + 1 < bounds.length && !section.split; branch += 1) {
      // A branch's brackets: the depth at its directive's end and before the next directive, and the lowest between.
      const from = bounds[branch];
      const to   = bounds[branch + 1];
      let lowest = code.after[from];
      for (let line = from + 1; line < to; line += 1) lowest = Math.min(lowest, code.lowest[line]);
      if (code.after[to - 1] !== code.after[from] || lowest < code.after[from]) section.split = true;
    }
  }
  const unreadSet = new Set<number>();
  const written   = new Set<number>();
  const blank = (line: number): void => {
    lines[line] = inSpaces(lines[line]);
    written.add(line);
  };
  for (const section of sections) {
    if (!section.split || section.branches.some((line) => written.has(line))) continue;
    const chosen = section.branches.findIndex((line) => {
      const [, name, rest] = directiveOf(line)!;
      return name === "else" || conditionInBuild(rest, defined) === true;
    });
    for (const line of [...section.branches, section.end]) blank(line);
    section.branches.forEach((start, branch) => {
      if (branch === chosen) return;
      const end = section.branches[branch + 1] ?? section.end;
      for (let line = start + 1; line < end; line += 1) {
        if (written.has(line)) continue;
        // A line of nothing, a section no build compiles among them (`withoutFalseSections`), is no line unread.
        if (lines[line].trim() !== "" && !directiveOf(line)) unreadSet.add(line + 1);
        blank(line);
      }
    });
  }
  // In order and apart: a section inside a chosen branch comes after the section around it, and lies before its end.
  const unread: LineSpan[] = [];
  for (const line of [...unreadSet].sort((a, b) => a - b)) {
    const last = unread[unread.length - 1];
    if (last !== undefined && last.to + 1 === line) last.to = line;
    else unread.push({ from: line, to: line });
  }
  return written.size === 0 ? { text, unread, written: [] } : { text: lines.join("\n"), unread, written: [...written].sort((a, b) => a - b) };
}

/**
 * For each line: whether it begins in code, rather than inside a block comment or a string that spans lines, so that a
 * directive written there is one; the depth of braces, parentheses and brackets open after it; and the lowest the
 * depth fell to on it. Counted from 0 across the whole text, outside comments, strings, characters and the holes of
 * interpolated strings (`$"{string.Join("[", items)}"`), whose strings and brackets are the string's own; a directive
 * line counts nothing.
 */
function codeLines(lines: readonly string[]): { startsInCode: boolean[]; after: number[]; lowest: number[] } {
  type Context =
    | { kind: "comment" }
    | { kind: "string"; interpolated: boolean; verbatim: boolean }
    | { kind: "raw"; quotes: number }
    | { kind: "hole"; braces: number };
  const stack: Context[] = [];
  const startsInCode: boolean[] = [];
  const after: number[] = [];
  const lowest: number[] = [];
  let depth = 0;
  for (const line of lines) {
    startsInCode.push(stack.length === 0);
    let low = depth;
    if (stack.length === 0 && /^[ \t]*#/u.test(line)) {
      after.push(depth);
      lowest.push(low);
      continue;
    }
    for (let at = 0; at < line.length; at += 1) {
      const character = line[at];
      const top = stack[stack.length - 1];
      if (top?.kind === "comment") {
        if (character === "*" && line[at + 1] === "/") { stack.pop(); at += 1; }
        continue;
      }
      if (top?.kind === "raw") {
        if (line.startsWith("\"".repeat(top.quotes), at)) { stack.pop(); at += top.quotes - 1; }
        continue;
      }
      if (top?.kind === "string") {
        if (!top.verbatim && character === "\\") { at += 1; continue; }
        if (character === "\"") {
          if (top.verbatim && line[at + 1] === "\"") { at += 1; continue; }
          stack.pop();
          continue;
        }
        if (top.interpolated && character === "{") {
          if (line[at + 1] === "{") { at += 1; continue; }
          stack.push({ kind: "hole", braces: 0 });
        }
        continue;
      }
      // Code, at the top or in an interpolation's hole.
      if (character === "/" && line[at + 1] === "/") break;
      if (character === "/" && line[at + 1] === "*") { stack.push({ kind: "comment" }); at += 1; continue; }
      const raw = /^\$*("{3,})/u.exec(line.slice(at));
      if (raw) { stack.push({ kind: "raw", quotes: raw[1].length }); at += raw[0].length - 1; continue; }
      const opening = /^(?:\$@|@\$|\$|@)?"/u.exec(line.slice(at, at + 3));
      if (opening) {
        stack.push({ kind: "string", interpolated: opening[0].includes("$"), verbatim: opening[0].includes("@") });
        at += opening[0].length - 1;
        continue;
      }
      if (character === "'") {
        const literal = /^'(?:\\.[^']*|[^'\\])'/u.exec(line.slice(at));
        if (literal) at += literal[0].length - 1;
        continue;
      }
      if (top?.kind === "hole") {
        if (character === "{") top.braces += 1;
        else if (character === "}") {
          if (top.braces === 0) stack.pop();
          else top.braces -= 1;
        }
        continue;
      }
      if (character === "{" || character === "(" || character === "[") depth += 1;
      else if (character === "}" || character === ")" || character === "]") { depth -= 1; low = Math.min(low, depth); }
    }
    // A regular string ends with its line, and the holes inside it with it: C# lets only a verbatim or raw one go on.
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top.kind === "hole" || (top.kind === "string" && !top.verbatim)) stack.pop();
      else break;
    }
    after.push(depth);
    lowest.push(low);
  }
  return { startsInCode, after, lowest };
}

interface PackedTypeReference {
  ref:      TypeReference;
  written?: { chain: string[]; arities?: number[] };
}

interface PackedNameUse extends Omit<NameUse, "scope"> {
  scope:    number;
}

interface PackedStringUse {
  parts: StringPart[];
  scope: number;
}

interface PackedConfigUse extends PackedStringUse {
  kind: ConfigReference["kind"];
}

interface PackedRouteUse extends PackedStringUse {
  method?: string;
  client?: string | true;
}

interface PackedSqlStringUse extends PackedStringUse {
  provider?: SqlEngine;
}

interface PackedTableUse extends PackedStringUse {
  kinds?:         string[];
  linqAttribute?: string[];
}

interface PackedDeclaredMember extends Omit<DeclaredMember, "typeReferences" | "docScope"> {
  typeReferences?: PackedTypeReference[];
  docScope:        number;
}

interface PackedDeclaredType extends Omit<DeclaredType, "typeReferences" | "members" | "bases" | "docScope"> {
  typeReferences: PackedTypeReference[];
  members:        PackedDeclaredMember[];
  bases:          PackedNameUse[];
  docScope:       number;
}

interface PackedCSharpFacts {
  scopes:            Scope[];
  blocks:            NamespaceBlock[];
  globalUsings:      string[];
  types:             PackedDeclaredType[];
  nameUses:          PackedNameUse[];
  peerMemberUses:    PackedNameUse[];
  configUses:        PackedConfigUse[];
  routeUses:         PackedRouteUse[];
  httpClients?:      Array<[string, number]>;
  sqlUses:           PackedSqlStringUse[];
  tableUses:         PackedTableUse[];
  program?:          ProgramEntry;
  dynamic:           DynamicFileFacts;
  unreadLines:       LineSpan[];
  procedureNames:    ProcedureNameUse[];
  procedureCommands: ProcedureNameUse[];
  constantStrings:   string[];
  contractUses:      string[];
  ownConstants:      Array<[string, { partial: boolean; constants: Array<[string, string]> } | null]>;
  declarations:      Array<[string, number]>;
  variables:         Array<[string, DeclaredVariable]>;
  endpoints:         EndpointFacts;
}

const CSHARP_FACTS_CODEC: FactCodec<FileFacts> = {
  pack(facts: FileFacts): PackedCSharpFacts {
    const scopes: Scope[] = [];
    const scopeIds = new Map<Scope, number>();
    const packScope = (scope: Scope): number => {
      const existing = scopeIds.get(scope);
      if (existing !== undefined) return existing;
      const id = scopes.length;
      scopes.push(scope);
      scopeIds.set(scope, id);
      return id;
    };
    const packTypeRef = (ref: TypeReference): PackedTypeReference => {
      const written = writtenTypeNames.get(ref);
      return written ? { ref, written } : { ref };
    };
    const packNameUse = (use: NameUse): PackedNameUse => ({ ...use, scope: packScope(use.scope) });
    const packMember = (member: DeclaredMember): PackedDeclaredMember => ({
      ...member,
      typeReferences: member.typeReferences?.map(packTypeRef),
      docScope: packScope(member.docScope)
    });
    const packType = (type: DeclaredType): PackedDeclaredType => ({
      ...type,
      typeReferences: type.typeReferences.map(packTypeRef),
      members: type.members.map(packMember),
      bases: type.bases.map(packNameUse),
      docScope: packScope(type.docScope)
    });

    const types = facts.types.map(packType);
    const nameUses = facts.nameUses.map(packNameUse);
    const peerMemberUses = facts.peerMemberUses.map(packNameUse);
    const configUses: PackedConfigUse[] = facts.configUses.map((u) => ({
      kind: u.kind,
      parts: u.parts,
      scope: packScope(u.scope)
    }));
    const routeUses: PackedRouteUse[] = facts.routeUses.map((u) => ({
      parts: u.parts,
      scope: packScope(u.scope),
      ...(u.method !== undefined ? { method: u.method } : {}),
      ...(u.client !== undefined ? { client: u.client } : {})
    }));
    const sqlUses: PackedSqlStringUse[] = facts.sqlUses.map((u) => ({
      parts: u.parts,
      scope: packScope(u.scope),
      ...(u.provider !== undefined ? { provider: u.provider } : {})
    }));
    const tableUses: PackedTableUse[] = facts.tableUses.map((u) => ({
      parts: u.parts,
      scope: packScope(u.scope),
      ...(u.kinds !== undefined ? { kinds: Array.from(u.kinds) } : {}),
      ...(u.linqAttribute !== undefined ? { linqAttribute: u.linqAttribute } : {})
    }));

    return {
      scopes,
      blocks: facts.blocks,
      globalUsings: facts.globalUsings,
      types,
      nameUses,
      peerMemberUses,
      configUses,
      routeUses,
      ...(facts.httpClients !== undefined ? { httpClients: Array.from(facts.httpClients.entries()) } : {}),
      sqlUses,
      tableUses,
      ...(facts.program !== undefined ? { program: facts.program } : {}),
      dynamic: facts.dynamic,
      unreadLines: facts.unreadLines,
      procedureNames: facts.procedureNames,
      procedureCommands: facts.procedureCommands,
      constantStrings: facts.constantStrings,
      contractUses: facts.contractUses,
      ownConstants: Array.from(facts.ownConstants.entries(), ([key, value]) => [
        key,
        value ? { partial: value.partial, constants: Array.from(value.constants.entries()) } : null
      ]),
      declarations: Array.from(facts.declarations.entries()),
      variables: Array.from(facts.variables.entries()),
      endpoints: facts.endpoints
    };
  },
  unpack(raw: unknown): FileFacts {
    const packed = raw as PackedCSharpFacts;
    const scopes = packed.scopes;
    const unpackScope = (id: number): Scope => scopes[id];
    const unpackTypeRef = (entry: PackedTypeReference): TypeReference => {
      const ref: TypeReference = { ...entry.ref };
      if (entry.written) writtenTypeNames.set(ref, entry.written);
      return ref;
    };
    const unpackNameUse = (use: PackedNameUse): NameUse => ({ ...use, scope: unpackScope(use.scope) });
    const unpackMember = (member: PackedDeclaredMember): DeclaredMember => ({
      ...member,
      typeReferences: member.typeReferences?.map(unpackTypeRef),
      docScope: unpackScope(member.docScope)
    });
    const unpackType = (type: PackedDeclaredType): DeclaredType => ({
      ...type,
      typeReferences: type.typeReferences.map(unpackTypeRef),
      members: type.members.map(unpackMember),
      bases: type.bases.map(unpackNameUse),
      docScope: unpackScope(type.docScope)
    });

    return {
      blocks: packed.blocks,
      globalUsings: packed.globalUsings,
      types: packed.types.map(unpackType),
      nameUses: packed.nameUses.map(unpackNameUse),
      peerMemberUses: packed.peerMemberUses.map(unpackNameUse),
      configUses: packed.configUses.map((u) => ({
        kind: u.kind,
        parts: u.parts,
        scope: unpackScope(u.scope)
      })),
      routeUses: packed.routeUses.map((u) => ({
        parts: u.parts,
        scope: unpackScope(u.scope),
        ...(u.method !== undefined ? { method: u.method } : {}),
        ...(u.client !== undefined ? { client: u.client } : {})
      })),
      ...(packed.httpClients !== undefined ? { httpClients: new Map(packed.httpClients) } : {}),
      sqlUses: packed.sqlUses.map((u) => ({
        parts: u.parts,
        scope: unpackScope(u.scope),
        ...(u.provider !== undefined ? { provider: u.provider } : {})
      })),
      tableUses: packed.tableUses.map((u) => ({
        parts: u.parts,
        scope: unpackScope(u.scope),
        ...(u.kinds !== undefined ? { kinds: new Set(u.kinds) } : {}),
        ...(u.linqAttribute !== undefined ? { linqAttribute: u.linqAttribute } : {})
      })),
      ...(packed.program !== undefined ? { program: packed.program } : {}),
      dynamic: packed.dynamic,
      unreadLines: packed.unreadLines,
      procedureNames: packed.procedureNames,
      procedureCommands: packed.procedureCommands,
      constantStrings: packed.constantStrings,
      contractUses: packed.contractUses,
      ownConstants: new Map(
        packed.ownConstants.map(([key, value]) => [
          key,
          value ? { partial: value.partial, constants: new Map(value.constants) } : null
        ])
      ),
      declarations: new Map(packed.declarations),
      variables: new Map(packed.variables),
      endpoints: packed.endpoints
    };
  }
};

async function fileFacts(absolutePath: string, workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<FileFacts> {
  const cached = factsCache.get(absolutePath);
  if (cached) {
    return cached;
  }
  const extract = async (): Promise<FileFacts> => {
    const text = withoutFalseSections(await readSourceText(absolutePath, fileIndex));
    let readable = withoutSplitSections(text);
    // The lines the grammar itself could not read, apart from those the reader wrote over.
    let grammarUnread: LineSpan[] = [];
    const read = (): Promise<FileFacts> => readTree("c-sharp", readable.text, (root) => {
      const places = procedureNamePlaces(root);
      grammarUnread = unreadLines(root);
      const dynamic = extractDynamicFacts(writtenOver(readable.text, rangesOf(root)));
      return { ...new FileExtractor().extract(root), dynamic, unreadLines: joinedSpans(grammarUnread, readable.unread), procedureNames: places.names, procedureCommands: places.commands, constantStrings: places.constants, declarations: declarationCounts(root), httpClients: httpClientNames(root), endpoints: readEndpointFacts(root) };
    });
    let facts = await read();
    // A conditional section the grammar could not read a line of is read again in one branch.
    if (grammarUnread.length > 0 && CONDITIONAL_DIRECTIVE_ANYWHERE.test(text)) {
      const errors = grammarUnread;
      const again  = withoutSplitSections(text, (from, to) => errors.some((span) => span.from <= to && span.to >= from));
      if (again.written.length > readable.written.length) {
        readable = again;
        facts = await read();
      }
    }
    return facts;
  };
  const extractionCache = fileIndex?.extractionCache;
  const facts = extractionCache
    ? await extractionCache.getOrExtract(
        normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)),
        absolutePath,
        "csharp",
        extract,
        CSHARP_FACTS_CODEC
      )
    : await extract();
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
  /** WCF contracts by their `[ServiceContract(ConfigurationName = "…")]`. */
  byConfigurationName: Map<string, TypeRecord[]>;
  /** WCF services by their `[ServiceBehavior(ConfigurationName = "…")]`. */
  byServiceConfigurationName: Map<string, TypeRecord[]>;
  /** Every declared namespace and every namespace that contains one, so that a `using` is known in one lookup. */
  namespacePrefixes: Set<string>;
  /** The last segment of every qualified name, so that a name no type ends with is set aside in one lookup. */
  lastSegments:    Set<string>;
  /** The namespaces each file's `global using` directives open, by file. */
  globalUsings:    Map<string, string[]>;
  /** Each file's facts, so that a name a declaration writes, as a base class, is resolved where it is written. */
  facts:           Map<string, FileFacts>;
  /** Composed Minimal API and SignalR hub routes across the scan, keyed by declaring file. */
  composedEndpoints: Map<string, { endpoints: ComposedEndpoint[]; hubs: ComposedHub[] }>;
  /** SignalR hub doors resolved from `MapHub<T>("path")` calls onto their Hub classes (`file -> HostedDoor[]`). */
  hubDoors: Map<string, HostedDoor[]>;
  /** For each file declaring `MapHub<T>`, the subset of its hubs that could not resolve to a workspace Hub class. */
  unresolvedHubs: Map<string, ComposedHub[]>;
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
    byConfigurationName: new Map(),
    byServiceConfigurationName: new Map(),
    namespacePrefixes: new Set(),
    lastSegments:      new Set(),
    globalUsings:      new Map(),
    facts:             new Map(),
    composedEndpoints: new Map(),
    hubDoors:          new Map(),
    unresolvedHubs:    new Map(),
    reach:             await projectReach(workspaceRoot, fileIndex)
  };
  for (const file of await listCSharpFiles(workspaceRoot, fileIndex)) {
    let facts: FileFacts;
    try {
      facts = await fileFacts(path.join(workspaceRoot, file), workspaceRoot, fileIndex);
    } catch (error) {
      throwIfMachineFailure(error);
      continue;
    }
    table.facts.set(file, facts);
    if (facts.globalUsings.length > 0) table.globalUsings.set(file, facts.globalUsings);
    for (const { namespace } of facts.blocks) {
      for (let prefix = namespace; prefix; prefix = prefix.slice(0, Math.max(prefix.lastIndexOf("."), 0))) table.namespacePrefixes.add(prefix);
    }
    for (const type of facts.types) {
      table.lastSegments.add(type.qualifiedName.slice(type.qualifiedName.lastIndexOf(".") + 1));
      const records = table.byQualifiedName.get(type.qualifiedName) ?? [];
      records.push({ file, type });
      table.byQualifiedName.set(type.qualifiedName, records);
      if (type.configurationName) table.byConfigurationName.set(type.configurationName, [...(table.byConfigurationName.get(type.configurationName) ?? []), { file, type }]);
      if (type.serviceConfigurationName) table.byServiceConfigurationName.set(type.serviceConfigurationName, [...(table.byServiceConfigurationName.get(type.serviceConfigurationName) ?? []), { file, type }]);
    }
  }
  // Compose Minimal API and SignalR hub routes across the scan, stripping mounts from test paths so test harnesses do
  // not inject synthetic prefixes onto production endpoint extension libraries.
  const endpointInput = new Map<string, EndpointFacts>();
  for (const [file, facts] of table.facts) {
    const isTestFile = /(?:^|\/)(?:test|tests|__tests__)\/|Tests?\.cs$/iu.test(file);
    endpointInput.set(file, isTestFile ? { ...facts.endpoints, mounts: [] } : facts.endpoints);
  }
  table.composedEndpoints = composeEndpoints(endpointInput);
  // Resolve SignalR `MapHub<T>("path")` registrations onto the real Hub class symbol (`openings` of kind `route`)
  // whenever `T` resolves cleanly in the registration file's scope; fall back to standalone `route` on the registration
  // file only when `T` lives outside the scan.
  for (const [regFile, { hubs }] of table.composedEndpoints) {
    if (hubs.length === 0) continue;
    const regFacts = table.facts.get(regFile);
    if (!regFacts) continue;
    const regSeen = withProjectUsings(regFacts, regFile, table, table.reach);
    const regNarrow = narrowFor(regFile, table.reach);
    const rootScope: Scope = { block: regFacts.blocks.length > 1 ? 1 : 0, enclosingTypes: [], partial: false };
    const unresolved: ComposedHub[] = [];
    for (const hub of hubs) {
      const scope = regFacts.types[0]?.docScope ?? rootScope;
      const resolved = resolveChain(hub.hubType, scope, regSeen, table, regNarrow).filter((record) => record.type.kind === "class");
      if (resolved.length > 0) {
        const carrier = resolved.sort((a, b) => compareText(a.file, b.file) || a.type.line - b.type.line)[0];
        const placed = table.hubDoors.get(carrier.file) ?? [];
        const door = placed.find((candidate) => candidate.type === carrier.type.qualifiedName && candidate.line === carrier.type.line && candidate.kind === ROUTE_KIND);
        if (door) {
          if (!door.names.includes(hub.name)) door.names.push(hub.name);
        } else {
          placed.push({ type: carrier.type.qualifiedName, line: carrier.type.line, names: [hub.name], kind: ROUTE_KIND });
        }
        table.hubDoors.set(carrier.file, placed);
      } else {
        unresolved.push(hub);
      }
    }
    if (unresolved.length > 0) table.unresolvedHubs.set(regFile, unresolved);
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
  usings:    "type names several imported namespaces declare, left unlinked",
  outside:   "type names declared only outside the project's reach, left unlinked"
} as const;

/**
 * Why a name with a type of its name in reach has no link: the file also declares a variable of that name, and the
 * name stands where a value may (a review of 2026-12-04 broke two readings of which one C# takes; the reader does not
 * work out a variable's scope).
 */
export const VARIABLE_OR_TYPE_REASON = "names that may be the file's variable or a type, left unlinked";

/** What a search for a name met on the way: declarations it could not see, or an ambiguity where it stopped. */
interface SearchOutcome {
  reason?: string;
}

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
  // One file's declarations of one name are one type: C# allows two only in the branches of a conditional section
  // (`#if NETCF` … `#else` …), which the reader reads both of (log4net's `PropertiesDictionary`, 2026-12-04).
  return Array.from(byArity.values()).every((group) =>
    group.length === 1 ||
    group.every((record) => record.file === group[0].file) ||
    group.every((record) => record.type.partial && reach.projectOf(record.file) === project));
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

/**
 * What a type named as text (a string reflection loads by name, `Type.GetType("…")`; a configuration's `service name`
 * or `contract`) is taken to be, for a file at `file`, only where the text itself places it:
 *
 * - a name qualified by its assembly (`"DotNetNuke.Common.Globals, DotNetNuke"`): the declaration in a project that
 *   may build that assembly, and no other;
 * - any other name: the declaration in the file's own project, where a bare `Type.GetType` looks first; for a file no
 *   project holds, the scan's, unless several;
 * - for a configuration's type (`fromOutput`), else the declaration in the projects its output holds, all at once: WCF
 *   loads a service's and a contract's type from the program's own assemblies (the estate's gateway and hub name a
 *   contract their shared Contracts project declares).
 *
 * A name the scan declares only elsewhere is said, not drawn ("declared only outside the project's reach"), and so are
 * several declarations at the one place; a name the scan does not declare gives nothing and says nothing. Which other
 * assembly a running program loads a name from depends on what is deployed beside it, which the text does not hold: a
 * VB.NET or out-of-scan project, a vendor's DLL, an `.asmx` or a page script may declare it unread.
 *
 * Until 2026-12-04 such a name was looked up in the whole scan at once, and every declaration of it was linked: in
 * Microsoft's WCF samples each sample's `Properties.Resources` was linked to the 158 other samples' (25,845 lines), and
 * each sample's configuration to every sample that declares its contract. Two forms that went on past the own project
 * (the compiler's tiers, the output, the whole scan) were each broken by an independent review, the second through
 * code no reader reads; by the stop rule this is the reading that does not need to know where a loader looks
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/what-a-file-sees/README.md). Its cost: DNN's
 * library loading `DotNetNuke.Web.Mvc.MvcModuleControlFactory` by its bare name from an assembly beside it is said.
 */
function nearestFor(file: string | undefined, reach: ProjectReach, assembly?: string, fromOutput = false): (records: TypeRecord[]) => { records: TypeRecord[]; reason?: string } {
  const own = file === undefined ? undefined : reach.projectOf(file);
  // A file no project holds is bounded by none: its place is the scan, as for a name in its code (`narrowFor`).
  const places: Array<string[] | undefined> = assembly !== undefined ? [reach.projectsBuilding(assembly)]
    : own === undefined ? [undefined]
    : [[own], ...(fromOutput && file !== undefined ? [reach.outputOf(file) ?? []] : [])];
  return (records) => {
    if (records.length === 0) return { records: [] };
    for (const place of places) {
      const here = place === undefined ? records : records.filter((record) => {
        const project = reach.projectOf(record.file);
        return project !== undefined && place.includes(project);
      });
      if (here.length > 0) return oneType(here, reach) ? { records: here } : { records: [], reason: TYPE_NAME_REASONS.ambiguous };
    }
    return { records: [], reason: TYPE_NAME_REASONS.outside };
  };
}


/** A type named as text, its assembly apart: `"Ns.Type, Assembly, Version=…"`; a nested type's `+` read as a dot and trailing `` `N `` as its generic arity. */
function textTypeName(written: string): { name: string; arity: number; assembly?: string } {
  // Strip bracketed generic type arguments (`Repo`1[[System.Int32, mscorlib]]`) before splitting on `,`, so a comma
  // inside a type argument is never mistaken for the outer type's assembly.
  let withoutArgs = "";
  let depth = 0;
  for (const ch of written) {
    if (ch === "[") depth += 1;
    else if (ch === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0) withoutArgs += ch;
  }
  const [rawName, assembly] = withoutArgs.split(",").map((part) => part.trim());
  const parts = rawName.split("+");
  const last = parts[parts.length - 1] ?? "";
  const arityMatch = /`(\d+)$/u.exec(last);
  const arity = arityMatch ? Number.parseInt(arityMatch[1], 10) : 0;
  const name = parts.map((part) => part.replace(/`\d+$/u, "")).join(".");
  return { name, arity, ...(assembly ? { assembly } : {}) };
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

/** External attributes can have aliases even when their declarations are outside this scan. */
function attributeAlias(scope: Scope, facts: FileFacts, name: string, suffix = false): UsingAlias | undefined {
  for (let block = scope.block; ; block = facts.blocks[block].parent) {
    const alias = facts.blocks[block].aliases?.find(a => a.name === name || (suffix && a.name === `${name}Attribute`));
    if (alias || !block) return alias;
  }
}

interface LookupTier {
  names: string[];
  aliases?: UsingAlias[];
}

const containersCache = new WeakMap<Scope | UsingAlias, { projectUsings: string[] | undefined; table: TypeTable; containers: LookupTier[] }>();
/** Each tier is searched as a unit. Two namespaces opened by neighbouring using directives have equal priority. */
function containersOf(scope: Scope | UsingAlias, facts: FileFacts, table: TypeTable, narrow: Narrow): LookupTier[] {
  let cached = containersCache.get(scope);
  if (!cached || cached.projectUsings !== facts.projectUsings || cached.table !== table) {
    const containers: LookupTier[] = [];
    const inCode = "enclosingTypes" in scope;
    for (const type of inCode ? scope.enclosingTypes : []) {
      containers.push({ names: [type] });
      for (const inherited of inheritedTypes(narrow(table.byQualifiedName.get(type) ?? []) ?? [], table)) {
        containers.push({ names: [inherited] });
      }
    }
    let block = facts.blocks[scope.block];
    for (const namespace of namespaceChain(block.namespace)) {
      containers.push({ names: [namespace] });
      // A dotted namespace can skip a level. Only lexical ancestors contribute imports, and a using
      // alias cannot see the other directives in its own block.
      if (namespace !== block.namespace) continue;
      const current = block;
      block = facts.blocks[current.parent];
      if (!inCode && current === facts.blocks[scope.block]) continue;
      const imports = current.usings.map((opened) => usingTarget(opened, namespace, table));
      if (!namespace && facts.projectUsings) imports.push(...facts.projectUsings);
      if (imports.length || current.aliases) containers.push({ names: [...new Set(imports)], aliases: current.aliases });
    }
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
  const own   = facts.blocks[0].usings;
  const extra = (byProject.get(project) ?? []).filter((namespace) => !own.includes(namespace));
  return extra.length === 0 ? facts : { ...facts, projectUsings: [...new Set(extra)] };
}

/** A use in code starts at its scope. A using alias starts at its declaring namespace and global:: at the root. */
function resolveSegments(segments: string[], scope: Scope | UsingAlias | "", facts: FileFacts, table: TypeTable, narrow: Narrow, arity: number | undefined, outcome?: SearchOutcome): TypeRecord[] | undefined {
  if (!table.lastSegments.has(segments[segments.length - 1]) &&
      (segments.length > 1 || scope === "" || !facts.blocks.some(block => block.aliases))) return undefined;
  const dotted = segments.join(".");
  const tiers: LookupTier[] = scope === "" ? [{ names: [""] }] : containersOf(scope, facts, table, narrow);
  for (const tier of tiers) {
    // An alias wins over imports in its block. Its target is looked up without this block's
    // directives, so each further alias must be in a strictly enclosing scope.
    const alias = tier.aliases?.find(a => a.name === segments[0]);
    if (alias) {
      const count = segments.length === 1 ? alias.arities?.at(-1) : arity;
      return resolveSegments([...alias.chain, ...segments.slice(1)], alias, facts, table, narrow, count, outcome);
    }
    let selected: TypeRecord[] | undefined;
    for (const container of tier.names) {
      const records = table.byQualifiedName.get(joinNames(container, dotted));
      if (!records) continue;
      const matching = arity === undefined ? records : records.filter(record => record.type.arity === arity);
      if (!matching.length) continue;
      const seen = narrow(matching);
      if (!seen) {
        if (outcome) outcome.reason = TYPE_NAME_REASONS.outside;
        continue;
      }
      if (selected || !seen.length) {
        if (outcome) outcome.reason = selected ? TYPE_NAME_REASONS.usings : TYPE_NAME_REASONS.ambiguous;
        return [];
      }
      selected = seen;
    }
    if (selected) return selected;
  }
  return undefined;
}

/** Resolves the longest prefix of a name chain that names a type the file can see. */
function resolveChain(chain: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow, arities?: number[]): TypeRecord[] {
  return resolvePrefix(chain, scope, facts, table, narrow, arities)?.records ?? [];
}

/** {@link resolveChain}, and the segments after the prefix that names the type: what a member access names in it. */
function resolvePrefix(chain: string[], scope: Scope | "", facts: FileFacts, table: TypeTable, narrow: Narrow, arities?: number[], outcome?: SearchOutcome): { records: TypeRecord[]; rest: string[] } | undefined {
  for (let length = chain.length; length >= 1; length -= 1) {
    const records = resolveSegments(chain.slice(0, length), scope, facts, table, narrow, arities?.[length - 1], outcome);
    if (records) return { records, rest: chain.slice(length) };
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

/**
 * The file's symbols, each documentation's references given the declarations they name (`resolve`).
 *
 * @remarks
 * What a caller outside the scan reaches a symbol by is written on the symbol itself, never as a symbol beside it (the
 * owner's "third way", 2026-12-05 Turn 9, built 2026-12-06): an action's routes are its method's openings, the SOAP
 * contract a hosted service answers is its class's opening ({@link HostedDoor}), and a `[ServiceContract]` a type
 * declares is that type's contract, which joins a proxy to it and is no door. Before, each was a symbol of its own, and
 * Bitwarden's 115 controllers drew 689 route rows beside their 707 methods
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Probes/real-open-source-endpoints/README.md`).
 */
function toSymbols(
  facts: FileFacts,
  resolve: (documentation: SymbolDocumentation | undefined, scope: Scope) => SymbolDocumentation | undefined,
  bind: (references: TypeReference[] | undefined, scope: Scope) => TypeReference[] | undefined,
  routesOf: (type: DeclaredType) => DeclaredRoute[],
  hostedDoors: readonly HostedDoor[] = [],
  minimalRoutes: readonly ComposedEndpoint[] = [],
  hubRoutes: readonly ComposedHub[] = []
): PublicSymbolEntry[] {
  const entries: PublicSymbolEntry[] = [];
  const opened = (entry: PublicSymbolEntry, name: string, kind: string): void => {
    const openings = (entry.openings ??= []);
    if (!openings.some((opening) => opening.name === name && opening.kind === kind)) openings.push({ name, kind });
  };
  const allMethods = new Map<string, PublicSymbolEntry[]>();
  const allClasses = new Map<string, PublicSymbolEntry[]>();
  for (const type of facts.types) {
    // A type's base list and constraints are read where the type stands, outside it.
    const outside: Scope = { ...type.docScope, enclosingTypes: type.docScope.enclosingTypes.slice(1) };
    // What holds a row is types only: the type with the types it is nested in, its namespace left off, so that a
    // member is `Order.OrderId` however deep its file's namespace runs. A type at a namespace's own level is held by
    // nothing. Each type is spelled with its type parameters, so a member of `Result<T>` is not taken for one of `Result`.
    const chain = type.docScope.holder ?? type.name;
    const typeEntry: PublicSymbolEntry = {
      name:           type.name,
      kind:           type.kind,
      qualifiedName:  type.qualifiedName !== type.name ? type.qualifiedName : undefined,
      location:       { line: type.line, character: type.character },
      documentation:  resolve(type.documentation, type.docScope),
      typeReferences: bind(type.typeReferences.length > 0 ? type.typeReferences : undefined, outside),
      owner:          chain.includes(".") ? chain.slice(0, chain.lastIndexOf(".")) : "",
      reducedParameters: reducedParameterList(undefined, type.typeParameters)
    };
    entries.push(typeEntry);
    if (type.kind === "class") {
      allClasses.set(type.qualifiedName, [...(allClasses.get(type.qualifiedName) ?? []), typeEntry]);
      allClasses.set(type.name, [...(allClasses.get(type.name) ?? []), typeEntry]);
    }
    if (type.serviceContracts.length > 0) {
      typeEntry.contracts = type.serviceContracts.map((contract) => ({ name: contract.name, kind: SERVICE_CONTRACT_KIND }));
    }
    for (const door of hostedDoors) {
      if (door.type === type.qualifiedName && door.line === type.line) {
        const doorKind = door.kind ?? SERVICE_CONTRACT_KIND;
        for (const name of door.names) opened(typeEntry, name, doorKind);
      }
    }
    const members = new Map<number, PublicSymbolEntry>();
    for (const member of type.members) {
      if (!member.published) continue;
      const memberEntry: PublicSymbolEntry = {
        name:           member.name,
        kind:           member.kind,
        location:       { line: member.line, character: member.character },
        documentation:  resolve(member.documentation, member.docScope),
        typeReferences: bind(member.typeReferences, member.docScope),
        owner:          chain,
        reducedParameters: member.reducedParameters
      };
      entries.push(memberEntry);
      if (member.kind === "method") {
        members.set(member.line, memberEntry);
        allMethods.set(member.name, [...(allMethods.get(member.name) ?? []), memberEntry]);
      }
    }
    for (const route of routesOf(type)) {
      const answering = route.memberLine === undefined ? undefined : members.get(route.memberLine);
      if (answering) opened(answering, route.name, ROUTE_KIND);
      else entries.push({ name: route.name, kind: ROUTE_KIND, location: { line: route.line, character: route.character } });
    }
  }
  // Minimal API routes: attach to a uniquely named public handler method in this file when one exists; otherwise emit
  // a standalone `route` symbol (the owner's "third way": anonymous lambdas have no named public symbol to attach to).
  const standaloneSeen = new Set<string>();
  for (const endpoint of minimalRoutes) {
    const matching = endpoint.handler ? allMethods.get(endpoint.handler) : undefined;
    if (matching && matching.length === 1) {
      opened(matching[0], endpoint.name, ROUTE_KIND);
    } else if (!standaloneSeen.has(endpoint.name)) {
      standaloneSeen.add(endpoint.name);
      entries.push({ name: endpoint.name, kind: ROUTE_KIND, location: { line: endpoint.line, character: endpoint.character } });
    }
  }
  // SignalR hubs registered in this file whose hub class lives in this file attach to that class; cross-file hubs
  // are attached via `hubDoors` on the hub class itself, or fall back to standalone `route` if the hub class is external.
  for (const hub of hubRoutes) {
    const byQualified = allClasses.get(hub.hubType.join("."));
    const bySimple = allClasses.get(hub.hubType[hub.hubType.length - 1]);
    const matching = byQualified?.length === 1 ? byQualified : bySimple?.length === 1 ? bySimple : undefined;
    if (matching) {
      opened(matching[0], hub.name, ROUTE_KIND);
    } else if (!standaloneSeen.has(hub.name)) {
      standaloneSeen.add(hub.name);
      entries.push({ name: hub.name, kind: ROUTE_KIND, location: { line: hub.line, character: hub.character } });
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
    // The grammar of 2026-12-04 writes `o is ICache client` as a declaration pattern whose last identifier is the name,
    // and `var (client, n) = …` as a tuple pattern of the names it declares.
    if (node.type === "declaration_pattern") declare(node.childForFieldName("name")?.text ?? node.namedChildren.filter((child) => child.type === "identifier").at(-1)?.text);
    if (node.type === "tuple_pattern") for (const child of node.namedChildren) if (child.type === "identifier") declare(child.text);
    if (node.type === "parameter_list") {
      for (const param of writtenParameters(node)) if (param.modifiers.includes("params")) declare(param.name);
    }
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

/**
 * For `Flags.Enabled.ToString()` the first segment after the type is the property. A member of a base
 * class or peer part can hide a receiver even when this file declares no such variable. In that case
 * neither the type nor the property is justified.
 */
function staticProperty(
  use: NameUse, receiver: TypeRecord, rest: string[], table: TypeTable, narrow: Narrow, thisFile: string, index: WorkspaceSymbolIndex
): string | undefined | null {
  const name = rest[0];
  if (!name || use.arities?.[use.chain.length - rest.length]) return undefined;
  const property = membersByName(receiver.type).get(name);
  if (!property?.staticGetter) return undefined;
  if (property.staticGetter === "internal" && table.reach.projectOf(receiver.file) !== table.reach.projectOf(thisFile)) return undefined;
  // The index is by name. Never let a same-file namesake take this property's wire.
  const targets = index.get(name)?.filter(target => target.sourcePath === receiver.file);
  if (targets?.length !== 1 || targets[0].kind !== "property" || targets[0].line !== property.line) return undefined;
  if (use.value) {
    const partsOf = (type: string) => narrow(table.byQualifiedName.get(type) ?? []) ?? [];
    const hides = (record: TypeRecord) => {
      const first = use.chain[0];
      const members = membersByName(record.type);
      if (members.has(`@${first}`)) return true;
      const member = members.get(first);
      if (!member) return false;
      // C# permits a static access through the type in `Config Config` only when both names
      // mean that very type. Resolve the property's type where it was declared, even across files.
      if (member.kind !== "property" || use.chain.length !== rest.length + 1 || use.arities?.[0]) return true;
      const facts = table.facts.get(record.file);
      const scope = member.docScope;
      const variable = facts?.variables.get(first);
      if (!facts || variable?.written !== first || variable.namespace !== facts.blocks[scope.block].namespace || scope.typeParameters?.includes(first)) return true;
      const seen = withProjectUsings(facts, record.file, table, table.reach);
      const target = resolvePrefix([first], scope, seen, table, narrowFor(record.file, table.reach), [0]);
      return target?.records.length !== 1 || target.rest.length !== 0 || target.records[0] !== receiver;
    };
    for (const enclosing of use.scope.enclosingTypes) {
      const parts = partsOf(enclosing);
      if (parts.some(hides) || inheritedTypes(parts, table).some(base => partsOf(base).some(hides))) return null;
    }
  }
  return name;
}

function toDependencies(
  facts: FileFacts,
  thisFile: string,
  table: TypeTable,
  reach: ProjectReach,
  fileIndex: WorkspaceFileIndex | undefined,
  symbolIndex: WorkspaceSymbolIndex | undefined,
  solutions: SolutionIndex
): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const narrow   = narrowFor(thisFile, reach);
  const seen     = withProjectUsings(facts, thisFile, table, reach);
  const noticed  = new Map<string, SourceNotice>();
  const reads: DependencyEntry[] = [];
  const byTarget = new Map<string, Set<string>>();
  const link = (file: string, symbol?: string) => {
    const symbols = byTarget.get(file) ?? new Set<string>();
    if (symbol) symbols.add(symbol);
    byTarget.set(file, symbols);
  };

  for (const use of facts.nameUses) {
    // An enclosing generic type parameter shadows any workspace type of the same name.
    if (!use.global && use.scope.typeParameters?.includes(use.chain[0])) continue;
    const outcome: SearchOutcome = {};
    const found = resolvePrefix(use.chain, use.global ? "" : use.scope, seen, table, narrow, use.arities, outcome);
    const records = found?.records ?? [];
    if (symbolIndex && use.readers && found && records.length === 1 && records[0].file !== thisFile) {
      const property = staticProperty(use, records[0], found.rest, table, narrow, thisFile, symbolIndex);
      if (property === null) {
        noticed.set(`${VARIABLE_OR_TYPE_REASON}\u0000${use.chain.join(".")}`, { reason: VARIABLE_OR_TYPE_REASON, subject: use.chain.join(".") });
        continue;
      }
      if (property) {
        const file = records[0].file;
        for (const fromSymbol of use.readers) reads.push({ specifier: file, resolvedPath: file, symbols: [property], kind: "import", fromSymbol });
        continue;
      }
    }
    // A name written where a value may stand, which the file also declares as a variable or method, may be either: C#
    // takes the variable/method where one is in scope, which the reader does not work out. It is said and not drawn,
    // unless every declaration of the variable writes the type's own unqualified name (`Status Status`) in the same
    // namespace as the use, where C# lets the name stand for both.
    const declaredVar = facts.variables.get(use.chain[0]);
    if (use.value && declaredVar !== undefined && !(declaredVar.written === use.chain[0] && declaredVar.namespace === facts.blocks[use.scope.block].namespace)) {
      if (records.length > 0) noticed.set(`${VARIABLE_OR_TYPE_REASON}\u0000${use.chain.join(".")}`, { reason: VARIABLE_OR_TYPE_REASON, subject: use.chain.join(".") });
      continue;
    }
    if (records.length === 0 && outcome.reason) {
      const reason = outcome.reason;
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

  // A type named in a string is loaded by reflection by its full name, never relative to a namespace or a `using`, from
  // the place the running program finds it (`nearestFor`).
  const resolveText = (typeName: string): ResolvedTypeTarget[] => {
    const { name, arity, assembly } = textTypeName(typeName);
    const candidates = (table.byQualifiedName.get(name) ?? []).filter((record) => record.type.arity === arity);
    const found = nearestFor(thisFile, reach, assembly)(candidates);
    if (found.reason) noticed.set(`${found.reason}\u0000${typeName}`, { reason: found.reason, subject: typeName });
    return found.records.filter((record) => record.file !== thisFile).map((record) => ({ file: record.file, name: record.type.name }));
  };
  // A job's type written in code (`BackgroundJob.Enqueue<T>`) is a type name of the code, bound as the compiler binds it.
  const resolveCode = (typeName: string): ResolvedTypeTarget[] => {
    const targets = new Map<string, ResolvedTypeTarget>();
    for (const block of facts.blocks.keys()) {
      const scope: Scope = { block, enclosingTypes: [], partial: false };
      for (const record of resolveChain(typeName.split("."), scope, seen, table, narrow)) {
        if (record.file !== thisFile) targets.set(record.file, { file: record.file, name: record.type.name });
      }
    }
    return Array.from(targets.values());
  };

  // The patterns ran over the text with its comments written over, so that a commented-out key, type or job is not read.
  const dynamic = resolveDynamicDependencies({ facts: facts.dynamic, thisFile, fileIndex, configReferences, resolveType: resolveText, resolveCodeType: resolveCode });
  for (const entry of dynamic) {
    if (!entry.resolvedPath) continue;
    link(entry.resolvedPath);
    for (const symbol of entry.symbols) link(entry.resolvedPath, symbol);
  }

  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const }));

  for (const read of reads) dependencies.push(read);
  dependencies.push(...contractDependencies(seen, thisFile, table, narrow, fileIndex, symbolIndex, noticed));
  // A service contract's line to a file the file's other contracts already reach is one line, its names together.
  const contracts = serviceContractDependencies(facts, thisFile, symbolIndex, solutions);
  for (const entry of contracts.dependencies) {
    const same = dependencies.find((other) => other.basis === "contract" && other.specifier === entry.specifier);
    if (same) same.symbols = [...new Set([...same.symbols, ...entry.symbols])].sort(compareText);
    else dependencies.push(entry);
  }
  for (const notice of contracts.notices) noticed.set(`${notice.reason}\u0000${notice.subject}`, notice);

  const external = facts.blocks.flatMap(block => block.usings)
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
const LINQ_TO_SQL_MAPPING = ["System", "Data", "Linq", "Mapping"];

/**
 * True when an attribute written `written` (`Table`, `TableAttribute`, `M.Table`, `System.Data.Linq.Mapping.Function`)
 * is LINQ to SQL's where it stands, as the compiler would bind it: no type of the workspace answers its name from that
 * place (the compiler finds a type of an enclosing namespace before a `using`'s), and its name, a `using` alias
 * expanded, is written in `System.Data.Linq.Mapping`, or is a single name where that namespace is opened by a `using`
 * of the attribute's own namespace or of an enclosing one, the file's, or a `global using` of its project. Measured
 * and reviewed on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md):
 * an attribute of a project's own, or one a sibling namespace's `using` opened, is not LINQ to SQL's.
 */
function isLinqToSqlAttribute(written: string[], scope: Scope, facts: FileFacts, table: TypeTable, narrow: Narrow): boolean {
  const last = written[written.length - 1];
  const spellings = last.endsWith("Attribute") ? [last] : [last, `${last}Attribute`];
  for (const spelling of spellings) if (resolveSegments([...written.slice(0, -1), spelling], scope, facts, table, narrow, undefined)) return false;
  const alias = attributeAlias(scope, facts, written[0]);
  const expanded = alias ? [...alias.chain, ...written.slice(1)] : written;
  if (expanded.length > 1) return expanded.length === LINQ_TO_SQL_MAPPING.length + 1 && LINQ_TO_SQL_MAPPING.every((part, index) => expanded[index] === part);
  return containersOf(scope, facts, table, narrow).some(tier => tier.names.includes(LINQ_TO_SQL_MAPPING.join(".")));
}

function contractDependencies(
  facts: FileFacts,
  thisFile: string,
  table: TypeTable,
  narrow: Narrow,
  fileIndex: WorkspaceFileIndex | undefined,
  symbolIndex: WorkspaceSymbolIndex | undefined,
  noticed: Map<string, SourceNotice>
): DependencyEntry[] {
  const byTarget = new Map<string, Set<string>>();
  /**
   * Each name kept without a link, with the kind of opening it names (`KEPT_NAME_KINDS`): a route, a procedure, or a
   * database's object of a kind SQL does not say. A name two places of the file say different kinds of (`EXEC Foo` in one
   * string, `FROM Foo` in another) is any of a database's objects, as the SQL reader says it, whichever place comes first.
   */
  const unresolved = new Map<string, string>();
  const keep = (name: string, kind: string): void => {
    const before = unresolved.get(name);
    unresolved.set(name, before === undefined || before === kind ? kind : DATABASE_OBJECT_KIND);
  };
  // A SQL name two or more scripts create is joined to none, and said, as the SQL reader says it.
  const sayUnlinked = (name: string): void => { const notice = sqlSeveralNotice(name); noticed.set(`${notice.reason}\u0000${name}`, notice); };
  const link = (file: string, symbol: string) => {
    if (file === thisFile) return;
    const symbols = byTarget.get(file) ?? new Set<string>();
    symbols.add(symbol);
    byTarget.set(file, symbols);
  };

  for (const use of facts.routeUses) {
    // Only an `HttpClient`'s call, by what the file declares it to be (`clientOf`, `httpClientNames`).
    if (use.client !== true && (use.client === undefined || (facts.httpClients?.get(use.client) ?? 0) !== facts.declarations.get(use.client))) continue;
    const url = ownText(use, "{}");
    if (url === undefined) continue;
    const segments = routeSegments(url);
    // A route all of whose segments are holes says nothing of its own: it is no route this file names.
    if (segments.length === 0 || segments.every((segment) => segment === "{}")) continue;
    // A URL with a host of its own is never this project's: it is joined only away from home, as a script's is (the third
    // review of 2026-12-04 found a partner's URL joined to the calling project's own controller).
    const matches = symbolIndex ? matchRoute({ method: use.method, segments }, symbolIndex) : [];
    const servers = /^[a-z][a-z0-9+.-]*:\/\//iu.test(url)
      ? matches.filter((route) => homeOf(route.location.sourcePath, fileIndex) !== homeOf(thisFile, fileIndex))
      : chooseServers(matches, thisFile, fileIndex, false);
    if (servers.length === 0) {
      if (!/\.[a-z0-9]{1,5}$/iu.test(segments[segments.length - 1])) keep(routeSymbolName(use.method, url), ROUTE_KIND);
      continue;
    }
    for (const server of servers) link(server.location.sourcePath, server.name);
  }

  // A string of SQL with a verb names what its own text holds, read by the function the PowerShell reader shares, a
  // name in it read only as `ownConstantValue` allows; any other name is a hole, and a name a hole touches no name.
  for (const use of facts.sqlUses) {
    const pieces = use.parts.map((part) => ("literal" in part ? part.literal : ownConstantValue(part.chain, use.scope, facts) ?? null));
    const named  = sqlStringObjects(pieces, symbolIndex, use.provider);
    for (const target of named?.declared ?? []) link(target.location.sourcePath, target.name);
    for (const raw of named?.several ?? []) sayUnlinked(raw);
    // A name nothing declares is kept only from a string with no hole: an interpolated sentence of English
    // (`$"Please wait while {x} is sent from page {n}"`) reads like SQL around its holes, and its words are no names.
    if (pieces.every((piece) => piece !== null)) for (const raw of named?.unresolved ?? []) keep(raw, named?.kinds.get(raw) ?? DATABASE_OBJECT_KIND);
  }
  const objects: Array<{ name: SqlObjectName; raw: string; kinds?: ReadonlySet<string> }> = [];
  for (const use of facts.tableUses) {
    if (use.linqAttribute && !isLinqToSqlAttribute(use.linqAttribute, use.scope, facts, table, narrow)) continue;
    const text = ownText(use, undefined);
    if (text) objects.push({ name: sqlObjectName(text), raw: text, kinds: use.kinds });
  }
  // The by-name rule: a plain string that is, whole, the name of exactly one procedure the scan holds, bound as a name in
  // a C# string is. The one script that creates that procedure is joined, none when two or more do. A string that names none, or several, draws
  // nothing; where the code says outright that it runs a procedure (not a constant, whose place says nothing of what it
  // is), a name nothing of the scan is called is kept as written, so that a map of several scans can match it.
  const seenProcNames = new Set<string>();
  for (const { text, provider } of facts.procedureNames) {
    const key = `${text}\u0000${provider ?? ""}`;
    if (seenProcNames.has(key)) continue;
    seenProcNames.add(key);
    for (const target of procedureByName(text, symbolIndex, provider)) link(target.location.sourcePath, target.name);
    const several = procedureCreatedBySeveral(text, symbolIndex, provider);
    if (several !== undefined) sayUnlinked(several);
  }
  const seenProcCommands = new Set<string>();
  for (const { text, provider } of facts.procedureCommands) {
    const key = `${text}\u0000${provider ?? ""}`;
    if (seenProcCommands.has(key)) continue;
    seenProcCommands.add(key);
    const kept = procedureNameKept(text, symbolIndex, provider);
    if (kept !== undefined) keep(kept, "procedure");
  }
  for (const object of objects) {
    // A name in a C# string is no module's, so a one-part name binds as a loose script's does: to `dbo`'s object.
    const declared = bindSqlName({ name: object.name }, symbolIndex ? matchSqlObject(object.name, symbolIndex).filter((match) => !object.kinds || object.kinds.has(match.location.kind)) : []);
    if (declared.length === 0) {
      keep(object.raw, object.kinds?.size === 1 ? [...object.kinds][0] : DATABASE_OBJECT_KIND);
      continue;
    }
    // Joined to the one script that creates it, as every reader joins a SQL name (`soleCreator` in `openings.ts`).
    const chosen = soleCreator(declared);
    for (const target of chosen.linked) link(target.location.sourcePath, target.name);
    if (chosen.several) sayUnlinked(object.raw);
  }

  const dependencies: DependencyEntry[] = Array.from(byTarget.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(symbols).sort(), kind: "import" as const, basis: "contract" as const }));
  for (const [name, kind] of Array.from(unresolved).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))) {
    dependencies.push({ specifier: name, symbols: [], kind: "import", basis: "contract", opening: kind });
  }
  return dependencies;
}

/** Why a service contract a proxy names has no link although the scan declares it. */
export const SERVICE_CONTRACT_REASONS = {
  several: "service contracts two or more files of the scan declare, left unlinked"
} as const;

/**
 * The SOAP service contracts the file's generated proxies name, each joined, observed from a contract, to the one file
 * that declares it (`serviceContractDeclarers`), bound by the solution: *among the files that declare the contract,
 * those in a project a solution shares with the proxy's project; where that leaves none, every declarer of the scan*
 * (`dotnetSolutions.ts`). Then the rule every reader has: exactly one, joined; several, said and counted. One no file
 * declares is kept by its name, its line saying it names a service contract, so that a join of several scans matches it
 * only against another scan's contract doors. The bound was measured before it was built (2026-12-04, the fourth
 * milestone of `Probes/service-proxies/README.md`): on WebsitePanel's whole export it told 557 of 557 proxies' services
 * from their copies', and it only ever turns "several, left unlinked" into "one, joined to its own copy's".
 */
function serviceContractDependencies(facts: FileFacts, thisFile: string, symbolIndex: WorkspaceSymbolIndex | undefined, solutions: SolutionIndex): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const byTarget = new Map<string, string[]>();
  const kept: string[] = [];
  const notices: SourceNotice[] = [];
  for (const name of [...new Set(facts.contractUses)].sort(compareText)) {
    const every = serviceContractDeclarers(name, symbolIndex);
    const bound = every.length > 1 ? every.filter((declarer) => solutions.shareSolution(thisFile, declarer)) : [];
    const declarers = bound.length > 0 ? bound : every;
    if (declarers.length === 0) kept.push(name);
    else if (declarers.length > 1) notices.push({ reason: SERVICE_CONTRACT_REASONS.several, subject: name });
    else if (declarers[0] !== thisFile) byTarget.set(declarers[0], [...(byTarget.get(declarers[0]) ?? []), name]);
  }
  const dependencies: DependencyEntry[] = [...byTarget.entries()]
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, symbols]) => ({ specifier: file, resolvedPath: file, symbols, kind: "import" as const, basis: "contract" as const }));
  for (const name of kept) dependencies.push({ specifier: name, symbols: [], kind: "import", basis: "contract", opening: SERVICE_CONTRACT_KIND });
  return { dependencies, notices };
}

/**
 * A door a class of the file serves by the scan's word: an `.asmx`, an `.svc` or a configuration's `<service>` names it
 * (`asmxServices`, `wcfServices`). The class is its qualified name and the line it is declared at, which tells a partial
 * class's part apart; the names are the SOAP contracts it answers, each its opening.
 */
interface HostedDoor {
  type:  string;
  line:  number;
  names: string[];
  /** Opening kind (`service-contract` by default; `route` for hosted SignalR hubs). */
  kind?: string;
}

/** The ASMX doors of the scan, by the file each stands in: one for each class an `.asmx` file names that the scan finds. */
type AsmxDoors = Map<string, HostedDoor[]>;

/** What one `.asmx` file's `WebService` directive names, and what the scan made of it ({@link asmxServicesOf}). */
export interface AsmxService {
  /** The class as the directive writes it, an assembly after a comma dropped, `Outer+Inner` read as `Outer.Inner`. */
  className: string;
  /** The C# file whose class gives the service's door: the half of a partial class that carries `[WebService]`. */
  file?: string;
  /** The service's contract, `{namespace}nameSoap`, when the class gives a door. */
  contract?: string;
  /** Why the class gives no door, when it gives none ({@link ASMX_REASONS}). */
  unlinked?: string;
}

/** Why the class an `.asmx` names gives no door. */
export const ASMX_REASONS = {
  noCodeBehind: "ASMX services whose .asmx names no code-behind file of the scan (none written, one not found, or the class written in the .asmx itself), left without a door",
  none:     "ASMX services whose code-behind declares no class of the name, left without a door",
  several:  "ASMX services whose code-behind declares two classes of the name, left without a door",
  partial:  "ASMX services whose class is partial and carries no [WebService] in its code-behind, left without a door",
  unread:   "ASMX services whose class gives no contract of its own (a [WebService] name or namespace written otherwise than as a string, a proxy, a WCF contract), left without a door"
} as const;

/** The scan's ASMX services: the doors by the file each stands in, and what each `.asmx` file's directives name. */
interface AsmxServices {
  doors: AsmxDoors;
  byAsmx: Map<string, AsmxService[]>;
}

const asmxCache = new WeakMap<WorkspaceFileIndex, Promise<AsmxServices>>();

/**
 * The ASMX services the scan's `.asmx` files name, read once per run, each a door on the class it names: the directive's
 * `Class` (an assembly after a comma dropped, CLR's `Outer+Inner` read as `Outer.Inner`), *in the code-behind file the
 * directive names* (`CodeBehind`, resolved as the ASP.NET reader resolves a directive's path), and nowhere else. A
 * directive with no code-behind of the scan, a code-behind that declares no class of the name or two, a class that gives
 * no contract of its own, and a partial class whose code-behind half carries no `[WebService]` give no door, each said
 * (`ASMX_REASONS`). An `.asmx` is ASP.NET's own word that the class answers SOAP at that address; a class no `.asmx`
 * names serves none, whatever methods it marks.
 *
 * The simplest form, after the stop rule: the third milestone of 2026-12-04 looked for the class past its code-behind
 * (the `.asmx`'s project, then the whole scan) and gathered a partial class's halves, and two reviews broke "no false
 * door" by different means (a partial half's constant name, a VB or inline `.asmx` drawn to a C# class of another
 * project); this form needs no search, and on every real `.asmx` read (WebsitePanel's 161 branches' and the samples')
 * gives the same doors.
 */
function asmxServices(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, table: TypeTable): Promise<AsmxServices> {
  if (!fileIndex) return Promise.resolve({ doors: new Map<string, HostedDoor[]>(), byAsmx: new Map<string, AsmxService[]>() });
  let pending = asmxCache.get(fileIndex);
  if (!pending) {
    pending = (async () => {
      const doors: AsmxDoors = new Map();
      const byAsmx = new Map<string, AsmxService[]>();
      const say = (asmx: string, service: AsmxService): void => { byAsmx.set(asmx, [...(byAsmx.get(asmx) ?? []), service]); };
      const placed = new Set<string>();
      for (const file of Array.from(fileIndex).filter((candidate) => /\.asmx$/iu.test(candidate)).sort(compareText)) {
        let text: string;
        try {
          text = await readSourceText(path.join(workspaceRoot, file), fileIndex);
        } catch (error) {
          // A failure of the machine's is thrown on; a file that cannot be read for a cause of its own names no class.
          throwIfMachineFailure(error);
          continue;
        }
        for (const directive of readDirectives(text, "webservice").filter((candidate) => candidate.name === "webservice")) {
          const written = directive.attributes.get("class")?.split(",")[0]?.trim().replace(/\+/gu, ".");
          if (!written) continue;
          const codeBehind = directive.attributes.get("codebehind")?.trim();
          const resolved = codeBehind ? await resolveDirectivePath(codeBehind, file, workspaceRoot, fileIndex) : undefined;
          if (!resolved || !("file" in resolved)) {
            say(file, { className: written, unlinked: ASMX_REASONS.noCodeBehind });
            continue;
          }
          const declared = (table.byQualifiedName.get(written) ?? []).filter((record) => record.file === resolved.file && record.type.kind === "class");
          if (declared.length !== 1) {
            say(file, { className: written, unlinked: declared.length === 0 ? ASMX_REASONS.none : ASMX_REASONS.several });
            continue;
          }
          const carrier = declared[0];
          if (carrier.type.asmx === undefined || (carrier.type.partial && !carrier.type.asmx.attributed)) {
            say(file, { className: written, unlinked: carrier.type.asmx === undefined ? ASMX_REASONS.unread : ASMX_REASONS.partial });
            continue;
          }
          const contract = carrier.type.asmx.name;
          say(file, { className: written, file: carrier.file, contract });
          const key = `${carrier.file}\u0000${written}`;
          if (placed.has(key)) continue;
          placed.add(key);
          doors.set(carrier.file, [...(doors.get(carrier.file) ?? []), { type: carrier.type.qualifiedName, line: carrier.type.line, names: [contract] }]);
        }
      }
      return { doors, byAsmx };
    })();
    asmxCache.set(fileIndex, pending);
  }
  return pending;
}

/**
 * What each `.asmx` file of the scan names, by the file's path, and what the scan made of each: the C# file and the
 * contract of the class that gives its door, or why it gives none. For the readers of other kinds of file, as the
 * ASP.NET reader of the `.asmx` itself; read once per run, as the C# reader's own ASMX doors are.
 */
export async function asmxServicesOf(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<ReadonlyMap<string, readonly AsmxService[]>> {
  beginRun(fileIndex);
  const table = await typeTable(workspaceRoot, fileIndex);
  return (await asmxServices(workspaceRoot, fileIndex, table)).byAsmx;
}

// ---------------------------------------------------------------------------
// WCF services a host names
// ---------------------------------------------------------------------------

/** What one `.svc` file's `ServiceHost` directive names, and what the scan made of it ({@link svcServicesOf}). */
export interface SvcService {
  /** The service class as the directive's `Service` writes it, an assembly after a comma dropped, CLR's `Outer+Inner` read as `Outer.Inner`. */
  className: string;
  /** The C# file (or the `.svc` file itself for inline C# services) whose class the directive hosts. */
  file?: string;
  /** Line number of the inline service class declaration when hosted directly inside the `.svc` file. */
  line?: number;
  /** The SOAP contracts the class answers, its doors; absent when it implements none the scan declares. */
  contracts?: string[];
  /** Why the class is not drawn, or gives no door ({@link WCF_SERVICE_REASONS}, `TYPE_NAME_REASONS`). */
  unlinked?: string;
}

/** Why a WCF service a host names gives no door. */
export const WCF_SERVICE_REASONS = {
  undeclared: "WCF services an .svc names that no C# class of the scan declares, left without a door",
  noContract: "WCF services whose class implements no service contract the scan declares, left without a door"
} as const;

/** The scan's hosted WCF services: the doors by the file each stands in, and what each `.svc` file's directive names. */
interface WcfServices {
  doors: Map<string, HostedDoor[]>;
  bySvc: Map<string, SvcService[]>;
}

const wcfCache = new WeakMap<WorkspaceFileIndex, Promise<WcfServices>>();

/**
 * The WCF services the scan's hosts name, read once per run, each a door on the class it names: *a class is a WCF server
 * where an `.svc` file's `ServiceHost` directive names it in `Service`, or a configuration's `<service name>` does, and
 * its doors are the SOAP contracts it implements, its own `[ServiceContract]` and every one its interfaces and base
 * classes declare*. The class is the one WCF would load from where the host stands, as a configuration's types are found
 * (`resolveWorkspaceTypes`): the host's own project, else the projects its output holds. An `.svc` needs no `CodeBehind`:
 * 120 of 135 real `.svc` files write only `Service` (`Probes/real-open-source-endpoints/README.md`, 2026-12-05). A
 * `Factory` builds the host for the same class and changes nothing here. A contract a type declares is only its
 * contract; this is what makes it a door (the owner's "third way", 2026-12-05 Turns 7 and 9): a `[ServiceContract]` in
 * a shared library or a client's copy serves nothing (`Probes/service-contract-entries-vs-doors/README.md`).
 */
function wcfServices(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined, table: TypeTable): Promise<WcfServices> {
  if (!fileIndex) return Promise.resolve({ doors: new Map<string, HostedDoor[]>(), bySvc: new Map<string, SvcService[]>() });
  let pending = wcfCache.get(fileIndex);
  if (!pending) {
    pending = (async () => {
      const doors = new Map<string, HostedDoor[]>();
      const bySvc = new Map<string, SvcService[]>();
      const host = (written: string, from: string): SvcService => {
        const found = textTypeRecords(table, written, from, "service");
        const classes = found.records.filter((record) => record.type.kind === "class").sort((a, b) => compareText(a.file, b.file) || a.type.line - b.type.line);
        if (classes.length === 0) {
          const declared = (table.byQualifiedName.get(textTypeName(written).name) ?? []).length > 0;
          return { className: written, unlinked: found.reason ?? (declared ? TYPE_NAME_REASONS.outside : WCF_SERVICE_REASONS.undeclared) };
        }
        // A partial class's door is written once, on its first part.
        const carrier = classes[0];
        const contracts = servedContracts(classes, table);
        if (contracts.length === 0) return { className: written, file: carrier.file, unlinked: WCF_SERVICE_REASONS.noContract };
        const placed = doors.get(carrier.file) ?? [];
        const door = placed.find((candidate) => candidate.type === carrier.type.qualifiedName && candidate.line === carrier.type.line);
        if (door) door.names = [...new Set([...door.names, ...contracts])];
        else placed.push({ type: carrier.type.qualifiedName, line: carrier.type.line, names: contracts });
        doors.set(carrier.file, placed);
        return { className: written, file: carrier.file, contracts };
      };
      const files = Array.from(fileIndex).sort(compareText);
      const parseInlineSvc = async (text: string): Promise<FileFacts | undefined> => {
        const uncommented = withoutMarkupComments(text, false);
        const code = uncommented.replace(/<%@[\s\S]*?%>/gu, (block) => block.replace(/[^\r\n]/gu, " "));
        if (!/\S/u.test(code)) return undefined;
        const readable = withoutSplitSections(withoutFalseSections(code));
        return readTree("c-sharp", readable.text, (root) => ({
          ...new FileExtractor().extract(root),
          dynamic: extractDynamicFacts(""),
          unreadLines: [],
          procedureNames: [],
          procedureCommands: [],
          constantStrings: [],
          declarations: new Map(),
          endpoints: readEndpointFacts(root)
        }));
      };
      const hostInline = (written: string, file: string, inlineFacts: FileFacts): SvcService | undefined => {
        const { name, arity } = textTypeName(written);
        const classes = inlineFacts.types
          .filter((type) => type.kind === "class" && ((type.qualifiedName === name && type.arity === arity) || type.serviceConfigurationName === written.trim()))
          .sort((a, b) => a.line - b.line);
        if (classes.length === 0) return undefined;
        const carrier = classes[0];
        const contracts = servedInlineContracts(classes, inlineFacts, file, table);
        if (contracts.length === 0) return { className: written, file, line: carrier.line, unlinked: WCF_SERVICE_REASONS.noContract };
        return { className: written, file, line: carrier.line, contracts };
      };
      for (const file of files.filter((candidate) => /\.svc$/iu.test(candidate))) {
        const text = await readHostText(workspaceRoot, file, fileIndex);
        let inlineFacts: FileFacts | undefined | null = null;
        for (const directive of readDirectives(text ?? "", "servicehost").filter((candidate) => candidate.name === "servicehost")) {
          const written = directive.attributes.get("service")?.split(",")[0]?.trim().replace(/\+/gu, ".");
          const language = directive.attributes.get("language")?.trim();
          const isCSharpInline = language !== undefined && /^(?:c#|cs|csharp)$/iu.test(language);
          if (written) {
            let resolved: SvcService | undefined;
            if (isCSharpInline && text !== undefined) {
              if (inlineFacts === null) inlineFacts = await parseInlineSvc(text);
              if (inlineFacts) resolved = hostInline(written, file, inlineFacts);
            }
            bySvc.set(file, [...(bySvc.get(file) ?? []), resolved ?? host(written, file)]);
          }
          const factory = directive.attributes.get("factory")?.split(",")[0]?.trim().replace(/\+/gu, ".");
          if (factory && !/^System\.ServiceModel\./iu.test(factory)) {
            const factoryRecords = textTypeRecords(table, factory, file, "service");
            const factoryClasses = factoryRecords.records.filter((record) => record.type.kind === "class").sort((a, b) => compareText(a.file, b.file) || a.type.line - b.type.line);
            if (factoryClasses.length > 0) {
              const carrier = factoryClasses[0];
              bySvc.set(file, [...(bySvc.get(file) ?? []), { className: factory, file: carrier.file }]);
            } else if (!written) {
              const declared = (table.byQualifiedName.get(textTypeName(factory).name) ?? []).length > 0;
              bySvc.set(file, [...(bySvc.get(file) ?? []), { className: factory, unlinked: factoryRecords.reason ?? (declared ? TYPE_NAME_REASONS.outside : WCF_SERVICE_REASONS.undeclared) }]);
            }
          }
        }
      }
      for (const file of files.filter((candidate) => /\.config$/iu.test(candidate))) {
        const text = await readHostText(workspaceRoot, file, fileIndex);
        // Only a file that may hold a `<service>` is parsed: a scan may hold thousands of `.config` files of no service.
        if (text === undefined || !/<services\b/u.test(text)) continue;
        const { elements } = xmlElements(text);
        for (const element of elements) {
          if (element.prefix !== undefined || element.name !== "service" || xmlAncestor(element, "services") === undefined || xmlAncestor(element, "system.serviceModel") === undefined) continue;
          const name = [...element.attributes].find(([written]) => written.toLowerCase() === "name")?.[1]?.trim();
          if (name) host(name, file);
        }
      }
      return { doors, bySvc };
    })();
    wcfCache.set(fileIndex, pending);
  }
  return pending;
}

/** A host file's text, or undefined where it cannot be read for a cause of its own; a failure of the machine's is thrown on. */
async function readHostText(workspaceRoot: string, file: string, fileIndex: WorkspaceFileIndex): Promise<string | undefined> {
  try {
    return await readSourceText(path.join(workspaceRoot, file), fileIndex);
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
}

/**
 * The SOAP contracts a service class answers: the `[ServiceContract]` it declares itself, and every one declared by the
 * interfaces it or a base class implements, and by their base interfaces, each resolved as the compiler would from where
 * its base list is written (`directBases`); a base the scan does not declare adds none.
 */
function servedContracts(parts: TypeRecord[], table: TypeTable): string[] {
  const names: string[] = [];
  const seen = new Set<DeclaredType>();
  const visit = (record: TypeRecord): void => {
    if (seen.has(record.type)) return;
    seen.add(record.type);
    for (const contract of record.type.serviceContracts) if (!names.includes(contract.name)) names.push(contract.name);
    for (const base of [...directBases(record, table), ...implementedInterfaces(record, table)]) visit(base);
  };
  for (const part of parts) visit(part);
  return names;
}

/**
 * The SOAP contracts an inline `.svc` service class answers: its own `[ServiceContract]`, any inline interfaces/bases
 * declared inside the same `.svc` file, and any workspace interfaces/bases in reach of `svcFile`. Keeps inline `.svc`
 * types strictly scoped to that `.svc` endpoint without polluting `table.byQualifiedName`.
 */
function servedInlineContracts(classes: DeclaredType[], inlineFacts: FileFacts, svcFile: string, table: TypeTable): string[] {
  const localByQualified = new Map<string, TypeRecord[]>();
  const localNamespacePrefixes = new Set(table.namespacePrefixes);
  const localLastSegments = new Set(table.lastSegments);
  for (const { namespace } of inlineFacts.blocks) {
    for (let prefix = namespace; prefix; prefix = prefix.slice(0, Math.max(prefix.lastIndexOf("."), 0))) localNamespacePrefixes.add(prefix);
  }
  for (const type of inlineFacts.types) {
    localLastSegments.add(type.qualifiedName.slice(type.qualifiedName.lastIndexOf(".") + 1));
    localByQualified.set(type.qualifiedName, [...(localByQualified.get(type.qualifiedName) ?? []), { file: svcFile, type }]);
  }
  const mergedByQualified = new Map(table.byQualifiedName);
  for (const [qualified, records] of localByQualified) {
    mergedByQualified.set(qualified, [...(mergedByQualified.get(qualified) ?? []), ...records]);
  }
  const mergedFacts = new Map(table.facts);
  mergedFacts.set(svcFile, inlineFacts);
  const overlay: TypeTable = {
    ...table,
    byQualifiedName: mergedByQualified,
    namespacePrefixes: localNamespacePrefixes,
    lastSegments: localLastSegments,
    facts: mergedFacts
  };
  return servedContracts(classes.map((type) => ({ file: svcFile, type })), overlay);
}

/** The interfaces a class's base list names, resolved as `directBases` resolves its base class. */
function implementedInterfaces(record: TypeRecord, table: TypeTable): TypeRecord[] {
  const facts = table.facts.get(record.file);
  if (!facts || record.type.kind === "interface" || record.type.bases.length === 0) return [];
  const seen   = withProjectUsings(facts, record.file, table, table.reach);
  const narrow = narrowFor(record.file, table.reach);
  return record.type.bases.flatMap((use) => resolveChain(use.chain, use.scope, seen, table, narrow, use.arities).filter((base) => base.type.kind === "interface"));
}

/**
 * What each `.svc` file of the scan names, by the file's path, and what the scan made of each: the C# file of the class
 * it hosts and the contracts that class answers, or why it gives none. For the ASP.NET reader of the `.svc` itself; read
 * once per run, as the C# reader's own WCF doors are.
 */
export async function svcServicesOf(workspaceRoot: string, fileIndex: WorkspaceFileIndex | undefined): Promise<ReadonlyMap<string, readonly SvcService[]>> {
  beginRun(fileIndex);
  const table = await typeTable(workspaceRoot, fileIndex);
  return (await wcfServices(workspaceRoot, fileIndex, table)).bySvc;
}

/**
 * Resolves a WCF `<endpoint contract="…">` name written in a `.config` file to the SOAP contract name(s)
 * (`{namespace}Name`) declared on the matching workspace interface/class; returns an empty list when no workspace
 * `[ServiceContract]` type answers to that name in reach.
 */
export async function wcfServiceContracts(
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined,
  contractName: string,
  fromFile: string
): Promise<string[]> {
  beginRun(fileIndex);
  const table = await typeTable(workspaceRoot, fileIndex);
  const found = textTypeRecords(table, contractName, fromFile, "contract");
  const names: string[] = [];
  for (const record of found.records) {
    for (const contract of record.type.serviceContracts) {
      if (!names.includes(contract.name)) names.push(contract.name);
    }
  }
  return names;
}

/**
 * The workspace files that declare a qualified type name a file of another kind names (a configuration file's `type`
 * or `contract`), the declaration a running program loads from where that file stands ({@link nearestFor}); `reason`
 * the notice's reason where the scan declares the name and none is given.
 */
export async function resolveWorkspaceTypes(
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined,
  qualifiedName: string,
  fromFile: string,
  role: "contract" | "service" = "contract"
): Promise<{ targets: ResolvedTypeTarget[]; reason?: string }> {
  beginRun(fileIndex);
  const table   = await typeTable(workspaceRoot, fileIndex);
  const found   = textTypeRecords(table, qualifiedName, fromFile, role);
  return { targets: found.records.map((record) => ({ file: record.file, name: record.type.name })), ...(found.reason ? { reason: found.reason } : {}) };
}

/** The declarations a type named as text in a file of another kind stands for ({@link resolveWorkspaceTypes}), as records of the table. */
function textTypeRecords(table: TypeTable, qualifiedName: string, fromFile: string, role: "contract" | "service"): { records: TypeRecord[]; reason?: string } {
  const { name, arity, assembly } = textTypeName(qualifiedName);
  // WCF loads a configuration's service and contract types from the program's own assemblies, those its output holds;
  // a contract that writes `[ServiceContract(ConfigurationName = "…")]` is named by that for `<endpoint contract>`,
  // while `<service name>` still names the service class by its CLR type name.
  const byType = (table.byQualifiedName.get(name) ?? []).filter((record) => record.type.arity === arity);
  // A partial type whose `[ServiceContract(ConfigurationName)]` or `[ServiceBehavior(ConfigurationName)]` sits on one
  // half overrides the CLR name for every half in the same project.
  const keyOf = (record: TypeRecord): string => `${table.reach.projectOf(record.file) ?? ""}\u0000${record.type.qualifiedName}`;
  const overridden = new Set(byType.filter((record) => (role === "service" ? record.type.serviceConfigurationName : record.type.configurationName) !== undefined).map(keyOf));
  const byConfig = role === "service" ? table.byServiceConfigurationName : table.byConfigurationName;
  const named = [...byType.filter((record) => !overridden.has(keyOf(record))), ...(byConfig.get(qualifiedName.trim()) ?? [])];
  return nearestFor(fromFile, table.reach, assembly, true)(named);
}

/** Language adapter for C# (`.cs`): tree-sitter symbols and compiler-style name resolution across the workspace. */
export const csharpAdapter: LanguageAdapter = {
  id:         "csharp",
  extensions: [".cs"],
  async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
    beginRun(fileIndex);
    // Use the type table's spelling of the path. A second parse would make a partial class its own other half.
    const facts    = await fileFacts(path.normalize(absolutePath), workspaceRoot, fileIndex);
    const table    = await typeTable(workspaceRoot, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
    const reach    = await projectReach(workspaceRoot, fileIndex);
    // `resolved.notices` says why each type name left unlinked has no link, for the run to count at its end.
    const resolved = toDependencies(facts, thisFile, table, reach, fileIndex, symbolIndex, await solutionIndex(workspaceRoot, fileIndex));
    // A documentation reference is resolved as a name in code is, from the file with what its project sees.
    const seen     = withProjectUsings(facts, thisFile, table, reach);
    const narrow   = narrowFor(thisFile, reach);
    const composed = table.composedEndpoints.get(thisFile);
    const result: SourceAnalysisResult = {
      symbols:      toSymbols(
        facts,
        (documentation, scope) => withTargets(documentation, scope, seen, table, narrow),
        (references, scope) => boundReferences(references, scope, seen, table, narrow, thisFile),
        (type) => attributeRoutes(type, routeContext(type, facts, seen, thisFile, table, narrow)),
        [
          ...((await asmxServices(workspaceRoot, fileIndex, table)).doors.get(thisFile) ?? []),
          ...((await wcfServices(workspaceRoot, fileIndex, table)).doors.get(thisFile) ?? []),
          ...(table.hubDoors.get(thisFile) ?? [])
        ],
        composed?.endpoints ?? [],
        table.unresolvedHubs.get(thisFile) ?? []
      ),
      dependencies: resolved.dependencies
    };
    if (facts.program) result.program = facts.program;
    if (resolved.notices.length > 0) result.notices = resolved.notices;
    if (facts.unreadLines.length > 0) result.unreadLines = facts.unreadLines;
    return result;
  }
};
