/**
 * Pure syntax-tree reader and whole-scan route composer for ASP.NET Core Minimal API and SignalR registrations.
 *
 * A Minimal API file rarely holds its whole URL in one place: a host calls `endpoints.MapGroup("/leases")`, hands the
 * group to an extension method `MapLeaseEndpoints(this RouteGroupBuilder group)`, and that method registers
 * `group.MapGet("active", ...)`. {@link readEndpointFacts} reads one C# syntax tree into raw registrations, group
 * mounts and group-method declarations without guessing across files; {@link composeEndpoints} joins them across a
 * scan so every route carries its full path, dropping anything whose prefix or verb is not a plain string literal or
 * whose mount target is missing or ambiguous.
 *
 * @module csharp.minimalApis
 */
import { isHttpMethod, routeSegments, routeSymbolName } from "../openings";
import type { SyntaxNode } from "./treeSitter";

/**
 * The literal `MapGroup` prefix segments leading to a registration or mount, from the chain's root outward.
 *
 * A `builder` root is a concrete host builder (`WebApplication`, a `UseEndpoints` lambda parameter, a non-extension
 * route-builder parameter, or a local `app`/`endpoints` root); its segments already start at the application root.
 * A `parameter` root is the `this` parameter of an enclosing extension method whose concrete prefixes come from every
 * call site that mounts that method.
 */
export interface EndpointPrefix {
  segments: string[];
  root: { kind: "builder" } | { kind: "parameter"; method: string; parameterType: string };
}

/**
 * One Minimal API route registration (`MapGet`, `MapPost`, `MapPut`, `MapDelete`, `MapPatch`, or one literal verb of
 * `MapMethods`) whose template and prefix chain are plain string literals.
 */
export interface MappedEndpoint {
  verb?: string;
  template: string;
  line: number;
  character: number;
  prefix: EndpointPrefix;
  handler?: string;
}

/**
 * One SignalR hub registration (`MapHub<T>("template", ...)`) whose template and prefix chain are plain string
 * literals, with `hubType` recording the type argument as written.
 */
export interface MappedHub {
  hubType: string[];
  template: string;
  line: number;
  character: number;
  prefix: EndpointPrefix;
}

/**
 * A candidate extension-method mount (`<chain>.SomeMethod(...)`) invoked on a resolved route-builder chain.
 *
 * {@link composeEndpoints} retains a mount only when `method` is declared as a {@link GroupMethod} by exactly one
 * declaration across the scan.
 */
export interface GroupMount {
  method: string;
  prefix: EndpointPrefix;
  line: number;
}

/**
 * An extension method whose `this` parameter is a route builder (`RouteGroupBuilder`, `IEndpointRouteBuilder` or
 * `WebApplication`), making it a candidate mount target during route composition.
 */
export interface GroupMethod {
  name: string;
  parameterType: string;
  line: number;
}

/**
 * All Minimal API and SignalR facts read from one C# syntax tree before cross-file mount composition.
 */
export interface EndpointFacts {
  maps: MappedEndpoint[];
  hubs: MappedHub[];
  mounts: GroupMount[];
  groupMethods: GroupMethod[];
}

/**
 * A Minimal API route after resolving its prefix chain and mounts, named via {@link routeSymbolName}.
 */
export interface ComposedEndpoint {
  name: string;
  line: number;
  character: number;
  handler?: string;
}

/**
 * A SignalR hub route after resolving its prefix chain and mounts, named via {@link routeSymbolName} without a verb.
 */
export interface ComposedHub {
  hubType: string[];
  name: string;
  line: number;
  character: number;
}

const SINGLE_VERB_MAPS: Readonly<Record<string, string>> = {
  MapGet:    "GET",
  MapPost:   "POST",
  MapPut:    "PUT",
  MapDelete: "DELETE",
  MapPatch:  "PATCH"
};

const TERMINATING_MAPS: ReadonlySet<string> = new Set([
  "MapGet",
  "MapPost",
  "MapPut",
  "MapDelete",
  "MapPatch",
  "MapMethods",
  "MapHub"
]);

const ROUTE_BUILDER_TYPES: ReadonlySet<string> = new Set([
  "RouteGroupBuilder",
  "IEndpointRouteBuilder",
  "WebApplication"
]);

const ROOT_BUILDER_TYPES: ReadonlySet<string> = new Set([
  "IEndpointRouteBuilder",
  "WebApplication"
]);

const WEB_APP_BUILDER_FACTORIES: ReadonlySet<string> = new Set([
  "CreateBuilder",
  "CreateSlimBuilder",
  "CreateEmptyBuilder"
]);

const CONDITIONAL_BRANCHES: ReadonlySet<string> = new Set([
  "preproc_if",
  "preproc_elif",
  "preproc_else"
]);

const TYPE_DECLARATIONS: ReadonlySet<string> = new Set([
  "class_declaration",
  "struct_declaration",
  "record_declaration",
  "record_struct_declaration",
  "interface_declaration"
]);

const SIMPLE_ESCAPES: Readonly<Record<string, string>> = {
  "'": "'",
  "\"": "\"",
  "\\": "\\",
  "0": "\0",
  a: "\x07",
  b: "\b",
  e: "\x1b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v"
};

type Binding =
  | { kind: "prefix"; prefix: EndpointPrefix }
  | { kind: "unknown" }
  | { kind: "app-builder" }
  | { kind: "untyped-param" }
  | { kind: "other" };

interface Scope {
  parent?: Scope;
  bindings: Map<string, Binding>;
  isTypeScope?: boolean;
}

type LambdaHint =
  | { kind: "use-endpoints" }
  | { kind: "delegate-params"; paramTypes: readonly (SyntaxNode | undefined)[] };

// ============================================================================
// Public API
// ============================================================================

/**
 * Reads ASP.NET Core Minimal API routes, SignalR hubs, candidate group mounts and route-builder extension methods
 * from a parsed C# syntax tree.
 *
 * Only registrations with plain string-literal templates and literal `MapGroup` chains are kept; a non-literal
 * template, a `MapMethods` verb list containing any non-literal or non-HTTP verb, or a non-literal `MapGroup` prefix
 * drops every registration beneath it rather than guessing a path.
 */
export function readEndpointFacts(root: SyntaxNode): EndpointFacts {
  const facts: EndpointFacts = { maps: [], hubs: [], mounts: [], groupMethods: [] };
  const topScope: Scope = { bindings: new Map() };
  walkNode(root, topScope, facts);
  return facts;
}

/**
 * Joins per-file Minimal API and SignalR facts across a scan into concrete endpoint and hub routes.
 *
 * A `builder`-rooted registration keeps its prefix segments as written. A `parameter`-rooted registration inside
 * extension method `M` is composed with every mount prefix of `M` found anywhere in `files` (recursively, guarding
 * cycles); if `M` has zero mounts, or if more than one declaration in `files` shares the name `M`, its registrations
 * are omitted rather than guessed. Templates are joined like ASP.NET Core's `RoutePatternFactory.Combine`: slashes
 * collapse, empty segments vanish, and a leading `/` or `~/` on a segment or leaf never resets an outer `MapGroup`
 * prefix. Only files that yield at least one composed endpoint or hub appear in the returned map.
 */
export function composeEndpoints(
  files: ReadonlyMap<string, EndpointFacts>
): Map<string, { endpoints: ComposedEndpoint[]; hubs: ComposedHub[] }> {
  const declarationCounts = new Map<string, number>();
  for (const facts of files.values()) {
    for (const groupMethod of facts.groupMethods) {
      declarationCounts.set(groupMethod.name, (declarationCounts.get(groupMethod.name) ?? 0) + 1);
    }
  }

  const uniqueGroupMethods = new Set<string>();
  for (const [name, count] of declarationCounts) {
    if (count === 1) uniqueGroupMethods.add(name);
  }

  const mountsByMethod = new Map<string, EndpointPrefix[]>();
  for (const facts of files.values()) {
    for (const mount of facts.mounts) {
      if (!uniqueGroupMethods.has(mount.method)) continue;
      let list = mountsByMethod.get(mount.method);
      if (!list) {
        list = [];
        mountsByMethod.set(mount.method, list);
      }
      list.push(mount.prefix);
    }
  }

  const resolvedMethodCache = new Map<string, string[][]>();

  const resolvePrefix = (prefix: EndpointPrefix, visiting: Set<string>): { paths: string[][]; hitCycle: boolean } => {
    const localSegments = normalizedSegments(prefix.segments);
    if (prefix.root.kind === "builder") {
      return { paths: [localSegments], hitCycle: false };
    }

    const method = prefix.root.method;
    if (!uniqueGroupMethods.has(method)) {
      return { paths: [], hitCycle: false };
    }
    if (visiting.has(method)) {
      return { paths: [], hitCycle: true };
    }

    let basePaths = resolvedMethodCache.get(method);
    let hitCycle = false;
    if (basePaths === undefined) {
      const mounts = mountsByMethod.get(method);
      if (!mounts || mounts.length === 0) {
        resolvedMethodCache.set(method, []);
        return { paths: [], hitCycle: false };
      }
      visiting.add(method);
      const collected: string[][] = [];
      const seenKeys = new Set<string>();
      for (const mountPrefix of mounts) {
        const resolved = resolvePrefix(mountPrefix, visiting);
        if (resolved.hitCycle) hitCycle = true;
        for (const segments of resolved.paths) {
          const key = segments.join("/");
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          collected.push(segments);
        }
      }
      visiting.delete(method);
      basePaths = collected;
      if (!hitCycle) {
        resolvedMethodCache.set(method, basePaths);
      }
    }

    if (localSegments.length === 0) {
      return { paths: basePaths, hitCycle };
    }

    const joined: string[][] = [];
    const seenKeys = new Set<string>();
    for (const base of basePaths) {
      const combined = [...base, ...localSegments];
      const key = combined.join("/");
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      joined.push(combined);
    }
    return { paths: joined, hitCycle };
  };

  const composed = new Map<string, { endpoints: ComposedEndpoint[]; hubs: ComposedHub[] }>();

  for (const [file, facts] of files) {
    const endpoints: ComposedEndpoint[] = [];
    const hubs: ComposedHub[] = [];
    const seenEndpoints = new Set<string>();
    const seenHubs = new Set<string>();

    for (const mapped of facts.maps) {
      if (!isHttpMethod(mapped.verb)) continue;
      const leafSegments = routeSegments(mapped.template);
      const { paths } = resolvePrefix(mapped.prefix, new Set());
      for (const prefixSegments of paths) {
        const joinedPath = [...prefixSegments, ...leafSegments].join("/");
        const name = routeSymbolName(mapped.verb, joinedPath);
        const key = `${name}\0${mapped.line}\0${mapped.character}\0${mapped.handler ?? ""}`;
        if (seenEndpoints.has(key)) continue;
        seenEndpoints.add(key);
        const entry: ComposedEndpoint = { name, line: mapped.line, character: mapped.character };
        if (mapped.handler !== undefined) entry.handler = mapped.handler;
        endpoints.push(entry);
      }
    }

    for (const mapped of facts.hubs) {
      const leafSegments = routeSegments(mapped.template);
      const { paths } = resolvePrefix(mapped.prefix, new Set());
      for (const prefixSegments of paths) {
        const joinedPath = [...prefixSegments, ...leafSegments].join("/");
        const name = routeSymbolName(undefined, joinedPath);
        const key = `${mapped.hubType.join(".")}\0${name}\0${mapped.line}\0${mapped.character}`;
        if (seenHubs.has(key)) continue;
        seenHubs.add(key);
        hubs.push({
          hubType: [...mapped.hubType],
          name,
          line: mapped.line,
          character: mapped.character
        });
      }
    }

    if (endpoints.length > 0 || hubs.length > 0) {
      composed.set(file, { endpoints, hubs });
    }
  }

  return composed;
}

// ============================================================================
// AST traversal and scope tracking
// ============================================================================

function walkNode(node: SyntaxNode, scope: Scope, facts: EndpointFacts, lambdaHint?: LambdaHint): void {
  if (TYPE_DECLARATIONS.has(node.type)) {
    walkTypeDeclaration(node, scope, facts);
    return;
  }

  switch (node.type) {
    case "method_declaration":
      walkMethodDeclaration(node, scope, facts);
      return;
    case "local_function_statement":
      walkLocalFunction(node, scope, facts);
      return;
    case "constructor_declaration":
      walkParameterisedMember(node, scope, facts);
      return;
    case "lambda_expression":
    case "anonymous_method_expression":
      walkLambda(node, scope, facts, lambdaHint);
      return;
    case "block":
      walkBlock(node, childScope(scope), facts);
      return;
    case "local_declaration_statement":
      walkLocalDeclaration(node, scope, facts);
      return;
    case "using_statement":
      walkUsingStatement(node, scope, facts);
      return;
    case "assignment_expression":
      walkAssignment(node, scope, facts);
      return;
    case "invocation_expression":
      walkInvocation(node, scope, facts);
      return;
    case "cast_expression": {
      const targetType = node.childForFieldName("type");
      const value = node.childForFieldName("value");
      if (value) walkNode(value, scope, facts, delegateHintFromType(targetType));
      return;
    }
    case "object_creation_expression": {
      const targetType = node.childForFieldName("type");
      const hint = delegateHintFromType(targetType);
      const args = node.childForFieldName("arguments");
      if (args) {
        const argNodes = args.namedChildren.filter((child) => child.type === "argument");
        for (const arg of argNodes) {
          const expr = argumentExpression(arg);
          if (expr) walkNode(expr, scope, facts, argNodes.length === 1 ? hint : undefined);
        }
      }
      const initializer = node.childForFieldName("initializer");
      if (initializer) walkNode(initializer, scope, facts);
      return;
    }
    case "if_statement":
      walkIfStatement(node, scope, facts);
      return;
    case "switch_statement":
      walkSwitchStatement(node, scope, facts);
      return;
    case "try_statement":
      walkTryStatement(node, scope, facts);
      return;
    case "for_statement":
    case "foreach_statement":
    case "while_statement":
    case "do_statement":
      walkLoopStatement(node, scope, facts);
      return;
    case "preproc_if":
    case "preproc_elif":
    case "preproc_else":
      walkPreprocessorBranch(node, scope, facts);
      return;
    default:
      for (const child of node.namedChildren) {
        walkNode(child, scope, facts);
      }
  }
}

function walkTypeDeclaration(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts): void {
  const typeScope: Scope = { parent: parentScope, bindings: new Map(), isTypeScope: true };

  // Primary constructor parameters (C# 12): `class Startup(WebApplication app)`.
  const primaryParams = node.childForFieldName("parameters");
  if (primaryParams) {
    bindNonExtensionParameters(primaryParams, typeScope);
  }

  const body = node.childForFieldName("body");
  if (!body) return;

  const members = sectionedChildren(body);
  for (const member of members) {
    if (member.type === "field_declaration") {
      const declaration = member.namedChildren.find((child) => child.type === "variable_declaration");
      if (declaration) {
        const binding = bindingFromDeclaredType(declaration.childForFieldName("type"), true);
        for (const declarator of declaration.namedChildren) {
          if (declarator.type !== "variable_declarator") continue;
          const name = declarator.childForFieldName("name")?.text;
          if (name) typeScope.bindings.set(name, binding);
        }
      }
    } else if (member.type === "property_declaration") {
      const name = member.childForFieldName("name")?.text;
      if (name) {
        typeScope.bindings.set(name, bindingFromDeclaredType(member.childForFieldName("type"), true));
      }
    }
  }

  for (const member of members) {
    walkNode(member, typeScope, facts);
  }
}

function walkMethodDeclaration(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts): void {
  const methodScope = childScope(parentScope);
  const nameNode = node.childForFieldName("name");
  const parameterList = node.childForFieldName("parameters");
  const isStatic = hasModifier(node, "static");
  const constraints = typeParameterConstraintsOf(node);

  const parameters = parameterList ? parameterList.namedChildren.filter((child) => child.type === "parameter") : [];
  let firstWasExtension = false;

  if (isStatic && nameNode && parameters.length > 0 && hasModifier(parameters[0], "this")) {
    const first = parameters[0];
    const typeNode = first.childForFieldName("type");
    const paramName = first.childForFieldName("name")?.text;
    if (typeNode && isRouteBuilderType(typeNode, constraints)) {
      const parameterType = writtenTypeText(typeNode);
      facts.groupMethods.push({
        name: nameNode.text,
        parameterType,
        line: nameNode.startPosition.row + 1
      });
      if (paramName) {
        methodScope.bindings.set(paramName, {
          kind: "prefix",
          prefix: {
            segments: [],
            root: { kind: "parameter", method: nameNode.text, parameterType }
          }
        });
      }
      firstWasExtension = true;
    }
  }

  for (let index = firstWasExtension ? 1 : 0; index < parameters.length; index += 1) {
    bindParameter(parameters[index], methodScope, constraints);
  }

  const body = node.childForFieldName("body");
  if (body) walkNode(body, methodScope, facts);
}

function walkLocalFunction(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts): void {
  const fnScope = childScope(parentScope);
  const parameterList = node.childForFieldName("parameters");
  const constraints = typeParameterConstraintsOf(node);
  if (parameterList) {
    bindNonExtensionParameters(parameterList, fnScope, constraints);
  }
  const body = node.childForFieldName("body");
  if (body) walkNode(body, fnScope, facts);
}

function walkParameterisedMember(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts): void {
  const memberScope = childScope(parentScope);
  const parameterList = node.childForFieldName("parameters");
  if (parameterList) bindNonExtensionParameters(parameterList, memberScope);
  const body = node.childForFieldName("body");
  if (body) walkNode(body, memberScope, facts);
}

function walkLambda(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts, hint?: LambdaHint): void {
  const lambdaScope = childScope(parentScope);
  const paramsNode = node.childForFieldName("parameters");

  if (paramsNode) {
    if (paramsNode.type === "implicit_parameter" || paramsNode.type === "identifier") {
      lambdaScope.bindings.set(paramsNode.text, bindingForUntypedLambdaParam(hint, 0));
    } else if (paramsNode.type === "parameter_list") {
      const params = paramsNode.namedChildren.filter((child) => child.type === "parameter");
      for (let index = 0; index < params.length; index += 1) {
        const param = params[index];
        const name = param.childForFieldName("name")?.text;
        if (!name) continue;
        const explicitType = param.childForFieldName("type");
        if (explicitType) {
          lambdaScope.bindings.set(name, bindingFromDeclaredType(explicitType, false));
        } else {
          lambdaScope.bindings.set(name, bindingForUntypedLambdaParam(hint, index));
        }
      }
    }
  }

  const body = node.childForFieldName("body");
  if (body) walkNode(body, lambdaScope, facts);
}

function walkBlock(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  for (const child of node.namedChildren) {
    walkNode(child, scope, facts);
  }
}

function walkLocalDeclaration(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const declaration = node.namedChildren.find((child) => child.type === "variable_declaration");
  if (!declaration) return;
  bindVariableDeclaration(declaration, scope, facts);
}

function walkUsingStatement(node: SyntaxNode, parentScope: Scope, facts: EndpointFacts): void {
  const usingScope = childScope(parentScope);
  for (const child of node.namedChildren) {
    if (child.type === "variable_declaration") {
      bindVariableDeclaration(child, usingScope, facts);
    } else {
      walkNode(child, usingScope, facts);
    }
  }
}

function bindVariableDeclaration(declaration: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const typeNode = declaration.childForFieldName("type");
  const isImplicitVar = !typeNode || typeNode.type === "implicit_type";
  const lambdaHint = isImplicitVar ? undefined : delegateHintFromType(typeNode);

  for (const declarator of declaration.namedChildren) {
    if (declarator.type !== "variable_declarator") continue;
    const nameNode = declarator.childForFieldName("name");
    const init = declaratorInitializer(declarator, nameNode);
    if (init) {
      walkNode(init, scope, facts, lambdaHint);
    }
    if (!nameNode) continue;

    const binding = resolveVariableBinding(typeNode, isImplicitVar, init, scope);
    scope.bindings.set(nameNode.text, binding);
  }
}

function walkAssignment(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const left = node.childForFieldName("left");
  const right = node.childForFieldName("right");
  if (right) walkNode(right, scope, facts);
  if (left && left.type !== "identifier") walkNode(left, scope, facts);

  if (left?.type === "identifier" && right) {
    const existing = findOwningScope(scope, left.text);
    if (existing && !existing.isTypeScope) {
      existing.bindings.set(left.text, resolveExpressionBinding(right, scope));
    }
  }
}

function walkIfStatement(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const condition = node.childForFieldName("condition");
  if (condition) walkNode(condition, scope, facts);

  const consequence = node.childForFieldName("consequence");
  const alternative = node.childForFieldName("alternative");
  const before = snapshotLocalScopes(scope);

  const branchStates: Map<Scope, Map<string, Binding>>[] = [];
  if (consequence) {
    walkNode(consequence, childScope(scope), facts);
    branchStates.push(snapshotLocalScopes(scope));
    restoreLocalScopes(before);
  }
  if (alternative) {
    walkNode(alternative, childScope(scope), facts);
    branchStates.push(snapshotLocalScopes(scope));
    restoreLocalScopes(before);
  }

  mergeBranchSnapshots(before, branchStates, Boolean(consequence && alternative));
}

function walkSwitchStatement(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const value = node.childForFieldName("value");
  if (value) walkNode(value, scope, facts);
  const body = node.childForFieldName("body");
  if (!body) return;

  const before = snapshotLocalScopes(scope);
  const branchStates: Map<Scope, Map<string, Binding>>[] = [];
  let hasDefault = false;

  for (const section of body.namedChildren) {
    if (section.type !== "switch_section") {
      walkNode(section, childScope(scope), facts);
      continue;
    }
    if (section.children.some((child) => child.type === "default")) {
      hasDefault = true;
    }
    walkNode(section, childScope(scope), facts);
    branchStates.push(snapshotLocalScopes(scope));
    restoreLocalScopes(before);
  }

  mergeBranchSnapshots(before, branchStates, hasDefault);
}

function walkTryStatement(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const before = snapshotLocalScopes(scope);
  const branchStates: Map<Scope, Map<string, Binding>>[] = [];
  let finallyClause: SyntaxNode | null = null;

  for (const child of node.namedChildren) {
    if (child.type === "finally_clause") {
      finallyClause = child;
      continue;
    }
    walkNode(child, childScope(scope), facts);
    branchStates.push(snapshotLocalScopes(scope));
    restoreLocalScopes(before);
  }

  mergeBranchSnapshots(before, branchStates, false);
  if (finallyClause) walkNode(finallyClause, childScope(scope), facts);
}

function walkLoopStatement(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const loopScope = childScope(scope);
  // A loop body that reassigns an outer group variable (e.g. `g = g.MapGroup(...)`) runs an unknown number of times.
  const assigned = new Set<string>();
  collectAssignedIdentifiers(node, assigned);
  for (const name of assigned) {
    const owner = findOwningScope(scope, name);
    if (owner && !owner.isTypeScope) {
      owner.bindings.set(name, { kind: "unknown" });
    }
  }
  for (const child of node.namedChildren) {
    walkNode(child, loopScope, facts);
  }
}

function walkPreprocessorBranch(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const condition = node.childForFieldName("condition");
  const alternative = node.childForFieldName("alternative");
  const bodyChildren = node.namedChildren.filter((child) => !condition?.equals(child) && !alternative?.equals(child));

  if (!alternative) {
    for (const child of bodyChildren) {
      walkNode(child, scope, facts);
    }
    return;
  }

  const before = snapshotLocalScopes(scope);
  const branchStates: Map<Scope, Map<string, Binding>>[] = [];

  for (const child of bodyChildren) {
    walkNode(child, scope, facts);
  }
  branchStates.push(snapshotLocalScopes(scope));
  restoreLocalScopes(before);

  walkNode(alternative, scope, facts);
  branchStates.push(snapshotLocalScopes(scope));
  restoreLocalScopes(before);

  mergeBranchSnapshots(before, branchStates, alternative.type === "preproc_else");
}

// ============================================================================
// Invocation reading (MapGet/Post/Put/Delete/Patch, MapMethods, MapHub, mounts)
// ============================================================================

function walkInvocation(node: SyntaxNode, scope: Scope, facts: EndpointFacts): void {
  const fn = node.childForFieldName("function");
  const argsNode = node.childForFieldName("arguments");
  const args = argsNode ? argsNode.namedChildren.filter((child) => child.type === "argument") : [];

  // Walk the receiver expression first so chains read in source order from innermost call outward.
  if (fn?.type === "member_access_expression") {
    const receiver = fn.childForFieldName("expression");
    if (receiver) walkNode(receiver, scope, facts);
  } else if (fn) {
    walkNode(fn, scope, facts);
  }

  const memberAccess = fn?.type === "member_access_expression" ? fn : null;
  const receiver = memberAccess?.childForFieldName("expression") ?? null;
  const memberNameNode = memberAccess?.childForFieldName("name") ?? null;
  const invoked = memberNameNode ? invokedMethodName(memberNameNode) : null;

  // Walk arguments, marking `UseEndpoints(endpoints => ...)` so its lambda parameter starts as a root builder.
  const argHint: LambdaHint | undefined = invoked?.name === "UseEndpoints" ? { kind: "use-endpoints" } : undefined;
  for (const arg of args) {
    const expr = argumentExpression(arg);
    if (expr) walkNode(expr, scope, facts, argHint);
  }

  if (!receiver || !memberNameNode || !invoked) return;
  const { name: methodName, typeArgs, positionNode } = invoked;
  const line = positionNode.startPosition.row + 1;
  const character = positionNode.startPosition.column + 1;

  // 1. Single-verb Minimal API endpoints: MapGet / MapPost / MapPut / MapDelete / MapPatch.
  if (methodName in SINGLE_VERB_MAPS) {
    if (typeArgs.length > 0 || args.length !== 2) return;
    const patternArg = findArgument(args, 0, ["pattern"]);
    const handlerArg = findArgument(args, 1, ["handler", "requestDelegate"]);
    const template = stringLiteralValue(patternArg);
    if (template === undefined) return;
    const resolved = resolveChain(receiver, scope, true);
    if (resolved.kind !== "prefix") return;
    const handler = handlerMethodGroupName(handlerArg);
    const entry: MappedEndpoint = {
      verb: SINGLE_VERB_MAPS[methodName],
      template,
      line,
      character,
      prefix: clonePrefix(resolved.prefix)
    };
    if (handler !== undefined) entry.handler = handler;
    facts.maps.push(entry);
    return;
  }

  // 2. Multi-verb Minimal API endpoints: MapMethods(pattern, httpMethods, handler).
  if (methodName === "MapMethods") {
    if (typeArgs.length > 0 || args.length !== 3) return;
    const patternArg = findArgument(args, 0, ["pattern"]);
    const verbsArg = findArgument(args, 1, ["httpMethods"]);
    const handlerArg = findArgument(args, 2, ["handler", "requestDelegate"]);
    const template = stringLiteralValue(patternArg);
    const verbs = literalHttpVerbList(verbsArg);
    if (template === undefined || !verbs) return;
    const resolved = resolveChain(receiver, scope, true);
    if (resolved.kind !== "prefix") return;
    const handler = handlerMethodGroupName(handlerArg);
    for (const verb of verbs) {
      const entry: MappedEndpoint = {
        verb,
        template,
        line,
        character,
        prefix: clonePrefix(resolved.prefix)
      };
      if (handler !== undefined) entry.handler = handler;
      facts.maps.push(entry);
    }
    return;
  }

  // 3. SignalR hub registrations: MapHub<THub>(pattern[, configureOptions]).
  if (methodName === "MapHub") {
    if (typeArgs.length !== 1 || args.length < 1 || args.length > 2) return;
    const hubType = identifierChain(typeArgs[0]);
    if (!hubType || hubType.length === 0) return;
    const patternArg = findArgument(args, 0, ["pattern"]);
    const template = stringLiteralValue(patternArg);
    if (template === undefined) return;
    const resolved = resolveChain(receiver, scope, true);
    if (resolved.kind !== "prefix") return;
    facts.hubs.push({
      hubType,
      template,
      line,
      character,
      prefix: clonePrefix(resolved.prefix)
    });
    return;
  }

  // 4. `MapGroup` builds prefixes rather than mounting another group method.
  if (methodName === "MapGroup") return;

  // 5. Any other call on a known route-builder chain is a candidate group mount.
  const resolved = resolveChain(receiver, scope, false);
  if (resolved.kind === "prefix") {
    facts.mounts.push({
      method: methodName,
      prefix: clonePrefix(resolved.prefix),
      line
    });
  }
}

// ============================================================================
// Receiver chain & variable resolution
// ============================================================================

function resolveChain(expr: SyntaxNode, scope: Scope, allowWeakRoot: boolean): Binding {
  if (expr.type === "parenthesized_expression") {
    const inner = expr.namedChildren[0];
    return inner ? resolveChain(inner, scope, allowWeakRoot) : { kind: "other" };
  }

  if (expr.type === "cast_expression") {
    const targetType = expr.childForFieldName("type");
    const value = expr.childForFieldName("value");
    if (targetType && value && isRouteBuilderType(targetType)) {
      return resolveChain(value, scope, allowWeakRoot);
    }
    return { kind: "other" };
  }

  if (expr.type === "identifier") {
    const existing = lookupBinding(scope, expr.text);
    if (existing) {
      if (existing.kind === "prefix" || existing.kind === "unknown") return existing;
      if (existing.kind === "untyped-param") {
        return allowWeakRoot ? builderPrefixBinding() : { kind: "other" };
      }
      return { kind: "other" };
    }
    if (allowWeakRoot || expr.text === "app" || expr.text === "endpoints") {
      return builderPrefixBinding();
    }
    return { kind: "other" };
  }

  if (expr.type === "invocation_expression") {
    const fn = expr.childForFieldName("function");
    if (fn?.type !== "member_access_expression") return { kind: "other" };

    const inner = fn.childForFieldName("expression");
    const memberNameNode = fn.childForFieldName("name");
    const invoked = memberNameNode ? invokedMethodName(memberNameNode) : null;
    if (!inner || !invoked) return { kind: "other" };

    const { name: methodName } = invoked;

    if (methodName === "Create" && isWebApplicationTypeRef(inner)) {
      return builderPrefixBinding();
    }
    if (methodName === "Build" && isWebAppBuilderExpr(inner, scope)) {
      return builderPrefixBinding();
    }

    if (methodName === "MapGroup") {
      const argsNode = expr.childForFieldName("arguments");
      const args = argsNode ? argsNode.namedChildren.filter((child) => child.type === "argument") : [];
      if (args.length !== 1) return { kind: "other" };
      const prefixArg = findArgument(args, 0, ["prefix"]);
      const segment = stringLiteralValue(prefixArg);
      if (segment === undefined) return { kind: "unknown" };
      const base = resolveChain(inner, scope, true);
      if (base.kind === "prefix") {
        return {
          kind: "prefix",
          prefix: {
            segments: [...base.prefix.segments, segment],
            root: base.prefix.root
          }
        };
      }
      if (base.kind === "unknown") return { kind: "unknown" };
      return { kind: "other" };
    }

    if (TERMINATING_MAPS.has(methodName)) {
      return { kind: "other" };
    }

    // Any other fluent call on a builder chain (`.WithTags()`, `.RequireAuthorization()`, `.WithPamDefaults()`,
    // `.MapOrganizationScopedGroup()`, etc.) passes the builder prefix through unchanged.
    return resolveChain(inner, scope, allowWeakRoot);
  }

  return { kind: "other" };
}

function resolveVariableBinding(
  typeNode: SyntaxNode | null,
  isImplicitVar: boolean,
  init: SyntaxNode | null,
  scope: Scope
): Binding {
  if (init) {
    const fromInit = resolveExpressionBinding(init, scope);
    if (fromInit.kind !== "other") return fromInit;
  }
  if (!isImplicitVar && typeNode) {
    return bindingFromDeclaredType(typeNode, true);
  }
  return { kind: "other" };
}

function resolveExpressionBinding(expr: SyntaxNode, scope: Scope): Binding {
  if (isWebAppBuilderExpr(expr, scope)) return { kind: "app-builder" };
  return resolveChain(expr, scope, false);
}

function isWebAppBuilderExpr(expr: SyntaxNode, scope: Scope): boolean {
  if (expr.type === "parenthesized_expression") {
    const inner = expr.namedChildren[0];
    return inner ? isWebAppBuilderExpr(inner, scope) : false;
  }
  if (expr.type === "identifier") {
    const binding = lookupBinding(scope, expr.text);
    if (binding) return binding.kind === "app-builder";
    return expr.text === "builder";
  }
  if (expr.type === "invocation_expression") {
    const fn = expr.childForFieldName("function");
    if (fn?.type !== "member_access_expression") return false;
    const inner = fn.childForFieldName("expression");
    const memberNameNode = fn.childForFieldName("name");
    const invoked = memberNameNode ? invokedMethodName(memberNameNode) : null;
    if (!inner || !invoked) return false;
    if (WEB_APP_BUILDER_FACTORIES.has(invoked.name) && isWebApplicationTypeRef(inner)) {
      return true;
    }
    if (invoked.name === "Build") return false;
    return isWebAppBuilderExpr(inner, scope);
  }
  return false;
}

function isWebApplicationTypeRef(expr: SyntaxNode): boolean {
  const chain = identifierChain(expr);
  return chain !== null && chain[chain.length - 1] === "WebApplication";
}

function builderPrefixBinding(): Binding {
  return { kind: "prefix", prefix: { segments: [], root: { kind: "builder" } } };
}

function clonePrefix(prefix: EndpointPrefix): EndpointPrefix {
  return {
    segments: [...prefix.segments],
    root: prefix.root.kind === "builder" ? { kind: "builder" } : { ...prefix.root }
  };
}

// ============================================================================
// Type, parameter, argument, handler and literal helpers
// ============================================================================

function bindNonExtensionParameters(
  parameterList: SyntaxNode,
  scope: Scope,
  constraints?: ReadonlyMap<string, readonly SyntaxNode[]>
): void {
  for (const param of parameterList.namedChildren) {
    if (param.type !== "parameter") continue;
    bindParameter(param, scope, constraints);
  }
}

function bindParameter(
  param: SyntaxNode,
  scope: Scope,
  constraints?: ReadonlyMap<string, readonly SyntaxNode[]>
): void {
  const name = param.childForFieldName("name")?.text;
  if (!name) return;
  const typeNode = param.childForFieldName("type");
  scope.bindings.set(name, bindingFromDeclaredType(typeNode, false, constraints));
}

function bindingFromDeclaredType(
  typeNode: SyntaxNode | null | undefined,
  treatGroupAsUnknown: boolean,
  constraints?: ReadonlyMap<string, readonly SyntaxNode[]>
): Binding {
  if (!typeNode) return { kind: "other" };
  const tail = tailTypeName(typeNode);
  if (tail === "WebApplicationBuilder") return { kind: "app-builder" };
  if (treatGroupAsUnknown) {
    if (tail && ROOT_BUILDER_TYPES.has(tail)) return builderPrefixBinding();
    if (tail === "RouteGroupBuilder") return { kind: "unknown" };
  } else if (isRouteBuilderType(typeNode, constraints)) {
    return builderPrefixBinding();
  }
  return { kind: "other" };
}

function isRouteBuilderType(
  typeNode: SyntaxNode,
  constraints?: ReadonlyMap<string, readonly SyntaxNode[]>
): boolean {
  const tail = tailTypeName(typeNode);
  if (tail && ROUTE_BUILDER_TYPES.has(tail)) return true;
  if (constraints && typeNode.type === "identifier") {
    const constrained = constraints.get(typeNode.text);
    if (constrained) {
      return constrained.some((bound) => {
        const boundTail = tailTypeName(bound);
        return boundTail !== null && ROUTE_BUILDER_TYPES.has(boundTail);
      });
    }
  }
  return false;
}

function tailTypeName(node: SyntaxNode | null | undefined): string | null {
  if (!node) return null;
  if (node.type === "nullable_type") {
    return tailTypeName(node.namedChildren[0]);
  }
  const chain = identifierChain(node);
  return chain && chain.length > 0 ? chain[chain.length - 1] : null;
}

function writtenTypeText(node: SyntaxNode): string {
  return node.text.replace(/\s+/gu, "");
}

function typeParameterConstraintsOf(node: SyntaxNode): Map<string, SyntaxNode[]> {
  const result = new Map<string, SyntaxNode[]>();
  for (const clause of node.namedChildren) {
    if (clause.type !== "type_parameter_constraints_clause") continue;
    const typeParam = clause.namedChildren.find((child) => child.type === "identifier");
    if (!typeParam) continue;
    const types: SyntaxNode[] = [];
    for (const constraint of clause.namedChildren) {
      if (constraint.type !== "type_parameter_constraint") continue;
      const bound = constraint.childForFieldName("type") ?? constraint.namedChildren[0];
      if (bound) types.push(bound);
    }
    if (types.length > 0) result.set(typeParam.text, types);
  }
  return result;
}

function delegateHintFromType(typeNode: SyntaxNode | null | undefined): LambdaHint | undefined {
  if (!typeNode) return undefined;
  let target: SyntaxNode | null = typeNode;
  if (target.type === "nullable_type") target = target.namedChildren[0] ?? null;
  if (target?.type === "qualified_name") target = target.childForFieldName("name");
  if (target?.type !== "generic_name") return undefined;

  const name = target.namedChildren.find((child) => child.type === "identifier")?.text;
  const typeArgs = target.namedChildren.find((child) => child.type === "type_argument_list")?.namedChildren ?? [];
  if (name === "Action" && typeArgs.length > 0) {
    return { kind: "delegate-params", paramTypes: typeArgs };
  }
  if (name === "Func" && typeArgs.length > 1) {
    return { kind: "delegate-params", paramTypes: typeArgs.slice(0, -1) };
  }
  return undefined;
}

function bindingForUntypedLambdaParam(hint: LambdaHint | undefined, index: number): Binding {
  if (hint?.kind === "use-endpoints" && index === 0) {
    return builderPrefixBinding();
  }
  if (hint?.kind === "delegate-params") {
    const paramType = hint.paramTypes[index];
    if (paramType) return bindingFromDeclaredType(paramType, false);
  }
  return { kind: "untyped-param" };
}

function hasModifier(node: SyntaxNode, modifier: string): boolean {
  return node.namedChildren.some((child) => child.type === "modifier" && child.text === modifier);
}

function declaratorInitializer(declarator: SyntaxNode, nameNode: SyntaxNode | null): SyntaxNode | null {
  for (const child of declarator.namedChildren) {
    if (nameNode?.equals(child)) continue;
    if (child.type === "bracketed_argument_list") continue;
    if (child.type === "equals_value_clause") return child.namedChildren[0] ?? null;
    return child;
  }
  return null;
}

function invokedMethodName(
  node: SyntaxNode
): { name: string; typeArgs: SyntaxNode[]; positionNode: SyntaxNode } | null {
  if (node.type === "identifier") {
    return { name: node.text, typeArgs: [], positionNode: node };
  }
  if (node.type === "generic_name") {
    const ident = node.namedChildren.find((child) => child.type === "identifier");
    if (!ident) return null;
    const typeArgs = node.namedChildren.find((child) => child.type === "type_argument_list")?.namedChildren ?? [];
    return { name: ident.text, typeArgs, positionNode: ident };
  }
  return null;
}

function argumentName(arg: SyntaxNode): string | undefined {
  return arg.childForFieldName("name")?.text;
}

function argumentExpression(arg: SyntaxNode): SyntaxNode | null {
  const nameNode = arg.childForFieldName("name");
  for (let index = arg.namedChildren.length - 1; index >= 0; index -= 1) {
    const child = arg.namedChildren[index];
    if (!nameNode?.equals(child)) return child;
  }
  return null;
}

function findArgument(args: readonly SyntaxNode[], position: number, names: readonly string[]): SyntaxNode | null {
  for (const arg of args) {
    const name = argumentName(arg);
    if (name !== undefined && names.includes(name)) {
      return argumentExpression(arg);
    }
  }
  const positional = args[position];
  if (positional && argumentName(positional) === undefined) {
    return argumentExpression(positional);
  }
  return null;
}

function handlerMethodGroupName(expr: SyntaxNode | null | undefined): string | undefined {
  if (!expr) return undefined;
  if (expr.type === "parenthesized_expression") {
    return handlerMethodGroupName(expr.namedChildren[0]);
  }
  if (expr.type === "identifier") {
    return expr.text;
  }
  if (expr.type === "generic_name") {
    return expr.namedChildren.find((child) => child.type === "identifier")?.text;
  }
  if (expr.type === "member_access_expression") {
    const target = expr.childForFieldName("expression");
    const nameNode = expr.childForFieldName("name");
    if (!nameNode) return undefined;
    const validTarget = isThis(target) || identifierChain(target) !== null;
    if (!validTarget) return undefined;
    if (nameNode.type === "identifier") return nameNode.text;
    if (nameNode.type === "generic_name") {
      return nameNode.namedChildren.find((child) => child.type === "identifier")?.text;
    }
  }
  return undefined;
}

function isThis(node: SyntaxNode | null | undefined): boolean {
  if (!node) return false;
  if (node.type === "parenthesized_expression") {
    const inner = node.children.filter((child) => child.type !== "(" && child.type !== ")");
    return inner.length === 1 && isThis(inner[0]);
  }
  return node.type === "this";
}

function identifierChain(node: SyntaxNode | null | undefined): string[] | null {
  if (!node) return null;
  switch (node.type) {
    case "identifier":
      return [node.text];
    case "generic_name": {
      const ident = node.namedChildren.find((child) => child.type === "identifier");
      return ident ? [ident.text] : null;
    }
    case "qualified_name": {
      const qualifier = identifierChain(node.childForFieldName("qualifier"));
      const name = identifierChain(node.childForFieldName("name"));
      return qualifier && name ? [...qualifier, ...name] : null;
    }
    case "member_access_expression": {
      const expression = identifierChain(node.childForFieldName("expression"));
      const name = identifierChain(node.childForFieldName("name"));
      return expression && name ? [...expression, ...name] : null;
    }
    case "alias_qualified_name":
      return identifierChain(node.childForFieldName("name"));
    default:
      return null;
  }
}

function literalHttpVerbList(expr: SyntaxNode | null | undefined): string[] | undefined {
  if (!expr) return undefined;
  if (expr.type === "parenthesized_expression") {
    return literalHttpVerbList(expr.namedChildren[0]);
  }

  let items: SyntaxNode[] | null = null;

  if (expr.type === "implicit_array_creation_expression" || expr.type === "array_creation_expression") {
    const initializer = expr.namedChildren.find((child) => child.type === "initializer_expression");
    if (initializer) items = initializer.namedChildren;
  } else if (expr.type === "collection_expression") {
    const collected: SyntaxNode[] = [];
    for (const element of expr.namedChildren) {
      if (element.type !== "collection_element") return undefined;
      const inner = element.namedChildren[0];
      if (!inner || inner.type !== "expression_element") return undefined;
      const value = inner.namedChildren[0];
      if (!value) return undefined;
      collected.push(value);
    }
    items = collected;
  } else if (expr.type === "object_creation_expression") {
    const argsNode = expr.childForFieldName("arguments");
    const hasArgs = (argsNode?.namedChildren.length ?? 0) > 0;
    const initializer = expr.childForFieldName("initializer");
    if (!hasArgs && initializer?.type === "initializer_expression") {
      items = initializer.namedChildren;
    }
  }

  if (!items || items.length === 0) return undefined;

  const verbs: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const literal = stringLiteralValue(item);
    if (literal === undefined) return undefined;
    const upper = literal.trim().toUpperCase();
    if (!isHttpMethod(upper)) return undefined;
    if (!seen.has(upper)) {
      seen.add(upper);
      verbs.push(upper);
    }
  }
  return verbs.length > 0 ? verbs : undefined;
}

function stringLiteralValue(node: SyntaxNode | null | undefined): string | undefined {
  if (!node) return undefined;
  if (node.type === "parenthesized_expression") {
    return stringLiteralValue(node.namedChildren[0]);
  }
  if (node.type === "string_literal" || node.type === "verbatim_string_literal") {
    const match = /^(@?)"([\s\S]*)"$/u.exec(node.text);
    return match ? decodeCSharpString(match[2], match[1] === "@") : undefined;
  }
  if (node.type === "raw_string_literal") {
    return decodeRawString(node);
  }
  return undefined;
}

function decodeCSharpString(written: string, verbatim: boolean): string {
  if (verbatim) return written.replace(/""/gu, "\"");
  return written.replace(
    /\\(?:u([0-9A-Fa-f]{4})|U([0-9A-Fa-f]{8})|x([0-9A-Fa-f]{1,4})|([\s\S]))/gu,
    (whole: string, four?: string, eight?: string, hex?: string, simple?: string) => {
      const code = four ?? eight ?? hex;
      if (code !== undefined) {
        const point = Number.parseInt(code, 16);
        return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
      }
      return simple !== undefined && simple in SIMPLE_ESCAPES ? SIMPLE_ESCAPES[simple] : whole;
    }
  );
}

function decodeRawString(node: SyntaxNode): string | undefined {
  const start = node.namedChildren.find((child) => child.type === "raw_string_start");
  const end = node.namedChildren.find((child) => child.type === "raw_string_end");
  if (!start || !end) return undefined;
  const content = node.text.slice(start.text.length, node.text.length - end.text.length);
  if (!content.includes("\n") && !content.includes("\r")) return content;
  // Multi-line raw string: strip the opening line break, the closing line break, and the closing quote's indentation.
  const lines = content.replace(/\r\n/gu, "\n").split("\n");
  if (lines.length < 2) return content;
  const indent = lines[lines.length - 1];
  const body = lines.slice(1, -1).map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line));
  return body.join("\n");
}

function normalizedSegments(templates: readonly string[]): string[] {
  const segments: string[] = [];
  for (const template of templates) {
    segments.push(...routeSegments(template));
  }
  return segments;
}

// ============================================================================
// Scope & AST utilities
// ============================================================================

function childScope(parent: Scope): Scope {
  return { parent, bindings: new Map() };
}

function lookupBinding(scope: Scope, name: string): Binding | undefined {
  for (let current: Scope | undefined = scope; current !== undefined; current = current.parent) {
    const found = current.bindings.get(name);
    if (found !== undefined) return found;
  }
  return undefined;
}

function findOwningScope(scope: Scope, name: string): Scope | undefined {
  for (let current: Scope | undefined = scope; current !== undefined; current = current.parent) {
    if (current.bindings.has(name)) return current;
  }
  return undefined;
}

function snapshotLocalScopes(scope: Scope): Map<Scope, Map<string, Binding>> {
  const snap = new Map<Scope, Map<string, Binding>>();
  for (let current: Scope | undefined = scope; current !== undefined && !current.isTypeScope; current = current.parent) {
    snap.set(current, new Map(current.bindings));
  }
  return snap;
}

function restoreLocalScopes(snapshot: Map<Scope, Map<string, Binding>>): void {
  for (const [scope, bindings] of snapshot) {
    scope.bindings = new Map(bindings);
  }
}

function mergeBranchSnapshots(
  before: Map<Scope, Map<string, Binding>>,
  branches: readonly Map<Scope, Map<string, Binding>>[],
  exhaustive: boolean
): void {
  if (branches.length === 0) return;
  for (const [scope, original] of before) {
    for (const [name, beforeBinding] of original) {
      const outcomes: Binding[] = exhaustive ? [] : [beforeBinding];
      for (const branch of branches) {
        const after = branch.get(scope)?.get(name) ?? beforeBinding;
        outcomes.push(after);
      }
      const first = outcomes[0];
      const allEqual = outcomes.every((item) => bindingsEqual(first, item));
      scope.bindings.set(name, allEqual ? first : { kind: "unknown" });
    }
  }
}

function bindingsEqual(left: Binding, right: Binding): boolean {
  if (left.kind !== right.kind) return false;
  if (left.kind !== "prefix" || right.kind !== "prefix") return true;
  if (left.prefix.segments.length !== right.prefix.segments.length) return false;
  for (let index = 0; index < left.prefix.segments.length; index += 1) {
    if (left.prefix.segments[index] !== right.prefix.segments[index]) return false;
  }
  const leftRoot = left.prefix.root;
  const rightRoot = right.prefix.root;
  if (leftRoot.kind !== rightRoot.kind) return false;
  if (leftRoot.kind === "parameter" && rightRoot.kind === "parameter") {
    return leftRoot.method === rightRoot.method && leftRoot.parameterType === rightRoot.parameterType;
  }
  return true;
}

function collectAssignedIdentifiers(node: SyntaxNode, names: Set<string>): void {
  if (node.type === "assignment_expression") {
    const left = node.childForFieldName("left");
    if (left?.type === "identifier") names.add(left.text);
  }
  for (const child of node.namedChildren) {
    collectAssignedIdentifiers(child, names);
  }
}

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
