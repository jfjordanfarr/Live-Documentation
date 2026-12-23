/**
 * Follows a string back through one script to where it is written, so that an id handed through a small function is read
 * as if it stood in the call that needs it.
 *
 * @remarks
 * Old pages wrap the browser's calls: `function readHidden(id) { return document.getElementById(id).value; }`, then
 * `readHidden("GatewayBaseUrl")`. The string is written in the file, one step away from the call that uses it. The trace
 * goes only where the text leaves no choice: a name declared once and never written again, an argument at every call of
 * a function the file names, and text joined around one of these (`"#" + id`). Everything else is an open end, returned
 * with what stands there: two unknown parts in one string, a name assigned twice, a function another file can call. A
 * choice between two written strings (`wide ? "map" : "list"`) is both of them, since the script can ask for either.
 *
 * @module
 */

import ts from "typescript";

/** A place where the file's text no longer says what the string is, with the part of the string already fixed before it. */
export interface OpenEnd {
  at: ts.Node;
  before: string;
}

/** Every whole string the file writes for an expression, and every way back that ends without one. */
export interface Written {
  texts: string[];
  open: OpenEnd[];
}

/** How many steps one expression is followed: real scripts take a handful, and helpers built to multiply would not end. */
const MOST_STEPS = 1000;

/** What one script's text says of its own expressions and names. Its names are read once, when first asked for. */
export class ScriptText {
  private read: Names | undefined;

  constructor(private readonly sourceFile: ts.SourceFile) {}

  private get names(): Names {
    return this.read ??= new Names(this.sourceFile);
  }

  /** What declares a name where it is used: the nearest scope's first declaration, or `undefined` when the file declares none. */
  declarationOf(use: ts.Identifier): ts.Node | undefined {
    return this.names.declarationsOf(use)[0];
  }

  /** The strings the text gives an expression. */
  writtenFor(expression: ts.Expression): Written {
    const texts = new Set<string>();
    const open: OpenEnd[] = [];
    const ways: Array<{ at: ts.Expression; before: string; after: string }> = [{ at: expression, before: "", after: "" }];
    const taken = new Map<ts.Node, Set<string>>();
    for (let step = 0; step < ways.length; step += 1) {
      const way = ways[step];
      const { lead, hole, trail } = joined(way.at);
      const before = way.before + lead;
      const after = trail + way.after;
      if (hole === undefined) {
        texts.add(before + after);
        continue;
      }
      if (step >= MOST_STEPS) {
        open.push({ at: hole, before });
        break;
      }
      if (ts.isConditionalExpression(hole)) {
        ways.push({ at: hole.whenTrue, before, after }, { at: hole.whenFalse, before, after });
        continue;
      }
      const given = ts.isIdentifier(hole) ? this.names.givenTo(hole) : undefined;
      if (!given) {
        open.push({ at: hole, before });
        continue;
      }
      // A function that calls itself with the string unchanged comes back here with nothing new to say.
      const around = `${before}\0${after}`;
      const been = taken.get(given.name) ?? new Set<string>();
      if (been.has(around)) continue;
      taken.set(given.name, been.add(around));
      for (const at of given.open) open.push({ at, before });
      for (const at of given.values) ways.push({ at, before, after });
    }
    return { texts: [...texts], open };
  }
}

/** An expression as text around at most one part the text does not fix; two such parts together are one open part. */
function joined(expression: ts.Expression): { lead: string; hole?: ts.Expression; trail: string } {
  let lead = "";
  let trail = "";
  let hole: ts.Expression | undefined;
  // The parts still to read, the next one last: a string joined from thousands of others is read by a loop, not by recursion.
  const parts: Array<ts.Expression | string> = [expression];
  while (parts.length > 0) {
    const part = parts.pop()!;
    const node = typeof part === "string" ? part : bare(part);
    if (typeof node === "string" || ts.isStringLiteralLike(node)) {
      const text = typeof node === "string" ? node : node.text;
      if (hole) trail += text;
      else lead += text;
    } else if (ts.isTemplateExpression(node)) {
      for (const span of [...node.templateSpans].reverse()) parts.push(span.literal.text, span.expression);
      parts.push(node.head.text);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      parts.push(node.right, node.left);
    } else if (hole) {
      return { lead, hole: expression, trail: "" };
    } else {
      hole = node;
    }
  }
  return { lead, hole, trail };
}

/** The expression inside parentheses, casts and `!`, none of which changes its value. */
function bare(expression: ts.Expression): ts.Expression {
  let node = expression;
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node) || ts.isTypeAssertionExpression(node)) node = node.expression;
  return node;
}

/** The outermost expression that is `node` inside parentheses, casts and `!`: the other way round from {@link bare}. */
function wrapped(node: ts.Expression): ts.Expression {
  let outer = node;
  while (ts.isExpression(outer.parent) && bare(outer.parent) === bare(outer)) outer = outer.parent;
  return outer;
}

type FunctionWithBody = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

/** What a name can hold: the expressions the file gives it, and the places that could give it something the file does not say. */
interface Given {
  name: ts.Node;
  values: ts.Expression[];
  open: ts.Node[];
}

/** The names a script declares, by the scope that holds each, and every use of them. */
class Names {
  private readonly declared = new Map<ts.Node, Map<string, ts.Node[]>>();
  private readonly uses = new Map<string, ts.Identifier[]>();
  private readonly given = new Map<ts.Node, Given | undefined>();
  /** Whether a name at the file's own level is every script's on the page: neither an ES module's nor a CommonJS one's. */
  private readonly shared: boolean;

  constructor(sourceFile: ts.SourceFile) {
    const visit = (node: ts.Node): void => {
      this.read(node);
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    this.shared = !ts.isExternalModule(sourceFile) && !["require", "module", "exports"].some((name) => this.uses.has(name));
  }

  /** What the text gives a name where it is used, or `undefined` when no single unchanging declaration stands behind it. */
  givenTo(use: ts.Identifier): Given | undefined {
    const declaration = this.oneDeclarationOf(use);
    if (!declaration) return undefined;
    if (!this.given.has(declaration)) this.given.set(declaration, this.holds(declaration));
    return this.given.get(declaration);
  }

  private holds(declaration: ts.Node): Given | undefined {
    if (this.usesOf(declaration).some(isWritten)) return undefined;
    if (ts.isVariableDeclaration(declaration)) {
      return declaration.initializer ? { name: declaration, values: [declaration.initializer], open: [] } : undefined;
    }
    return ts.isParameter(declaration) ? this.handedTo(declaration) : undefined;
  }

  /** The arguments every call the file writes hands to a parameter. */
  private handedTo(parameter: ts.ParameterDeclaration): Given | undefined {
    const holder = parameter.parent;
    if (parameter.dotDotDotToken || !(ts.isFunctionDeclaration(holder) || ts.isFunctionExpression(holder) || ts.isArrowFunction(holder))) return undefined;
    // `arguments[0] = …` writes to a parameter without naming it.
    if (this.uses.get("arguments")?.some((use) => within(use, holder))) return undefined;
    const { calls, handedOn } = this.callsOf(holder);
    const given: Given = { name: parameter, values: [], open: handedOn || calls.length === 0 ? [parameter] : [] };
    // TypeScript's `this` parameter takes no argument.
    const place = holder.parameters.filter((each) => !(ts.isIdentifier(each.name) && each.name.text === "this")).indexOf(parameter);
    for (const call of calls) {
      const handed = (call.arguments ?? []).slice(0, place + 1);
      const spread = handed.find(ts.isSpreadElement);
      const value = handed[place] ?? parameter.initializer;
      if (spread) given.open.push(spread);
      // A call that gives nothing to a parameter with no default asks for nothing.
      else if (value) given.values.push(value);
    }
    return given;
  }

  /** The calls the file writes of a function, and whether anything else can call it. */
  private callsOf(holder: FunctionWithBody): { calls: Array<ts.CallExpression | ts.NewExpression>; handedOn: boolean } {
    const calls: Array<ts.CallExpression | ts.NewExpression> = [];
    const names: ts.Node[] = [];
    let handedOn = false;
    if (ts.isFunctionDeclaration(holder)) names.push(holder);
    else {
      if (ts.isFunctionExpression(holder) && holder.name) names.push(holder);
      const outer = wrapped(holder);
      if (ts.isCallExpression(outer.parent) && outer.parent.expression === outer) calls.push(outer.parent);
      else if (ts.isVariableDeclaration(outer.parent) && outer.parent.initializer === outer && ts.isIdentifier(outer.parent.name)) names.push(outer.parent);
      else handedOn = true;
    }
    for (const name of names) {
      if (this.reachesOutside(name)) handedOn = true;
      for (const use of this.usesOf(name)) {
        // A name that can stand for another function too says nothing sure about any of its calls.
        if (isWritten(use)) return { calls: [], handedOn: true };
        const callee = wrapped(use);
        if ((ts.isCallExpression(callee.parent) || ts.isNewExpression(callee.parent)) && callee.parent.expression === callee) calls.push(callee.parent);
        else handedOn = true;
      }
    }
    return { calls, handedOn };
  }

  /** Whether another file can call what a declaration names: exported, or at the level a page's scripts share. */
  private reachesOutside(declaration: ts.Node): boolean {
    const statement = ts.isVariableDeclaration(declaration) ? declaration.parent.parent : declaration;
    if (ts.isFunctionExpression(statement)) return false;
    if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) return true;
    return this.shared && ts.isSourceFile(statement.parent);
  }

  /** Every declaration of a name in the nearest scope that declares it, from where it is used. */
  declarationsOf(use: ts.Identifier): readonly ts.Node[] {
    for (let scope: ts.Node | undefined = use.parent; scope; scope = scope.parent) {
      const found = this.declared.get(scope)?.get(use.text);
      if (found) return found;
    }
    return [];
  }

  private oneDeclarationOf(use: ts.Identifier): ts.Node | undefined {
    const found = this.declarationsOf(use);
    return found.length === 1 ? found[0] : undefined;
  }

  private usesOf(declaration: ts.Node): ts.Identifier[] {
    const name = (declaration as ts.NamedDeclaration).name;
    if (!name || !ts.isIdentifier(name)) return [];
    return (this.uses.get(name.text) ?? []).filter((use) => this.oneDeclarationOf(use) === declaration);
  }

  private read(node: ts.Node): void {
    if (ts.isIdentifier(node)) {
      if (!isUse(node)) return;
      const uses = this.uses.get(node.text);
      if (uses) uses.push(node);
      else this.uses.set(node.text, [node]);
    } else if (ts.isParameter(node)) {
      this.declare(node.parent, node);
    } else if (ts.isVariableDeclaration(node)) {
      const list = node.parent;
      if (ts.isCatchClause(list)) this.declare(list, node);
      else this.declare(scopeAround(list, (list.flags & ts.NodeFlags.BlockScoped) !== 0), node);
    } else if (ts.isBindingElement(node)) {
      const root = ts.walkUpBindingElementsAndPatterns(node);
      const list = root.parent;
      if (ts.isParameter(root) || ts.isCatchClause(list)) this.declare(list, node);
      else this.declare(scopeAround(list, (list.flags & ts.NodeFlags.BlockScoped) !== 0), node);
    } else if (ts.isFunctionDeclaration(node)) {
      // An overload's signature, which has no body, is the same function as the declaration that has one.
      if (node.body) this.declare(scopeAround(node.parent, true), node);
    } else if (ts.isFunctionExpression(node) || ts.isClassExpression(node)) {
      this.declare(node, node);
    } else if (ts.isClassDeclaration(node) || ts.isEnumDeclaration(node) || ts.isModuleDeclaration(node) || ts.isImportEqualsDeclaration(node)) {
      this.declare(scopeAround(node.parent, true), node);
    } else if (ts.isImportClause(node) || ts.isNamespaceImport(node) || ts.isImportSpecifier(node)) {
      this.declare(scopeAround(node, true), node);
    }
  }

  private declare(scope: ts.Node, declaration: ts.NamedDeclaration): void {
    if (!declaration.name || !ts.isIdentifier(declaration.name)) return;
    let names = this.declared.get(scope);
    if (!names) this.declared.set(scope, names = new Map<string, ts.NamedDeclaration[]>());
    const same = names.get(declaration.name.text);
    if (same) same.push(declaration);
    else names.set(declaration.name.text, [declaration]);
  }
}

/** The nearest node that holds what is declared at `node`: a block for `let`, `const`, functions and classes, the whole function for `var`. */
function scopeAround(node: ts.Node, block: boolean): ts.Node {
  let scope = node;
  while (scope.parent && !(ts.isFunctionLike(scope) || ts.isModuleBlock(scope) || ts.isClassStaticBlockDeclaration(scope)
    || block && (ts.isBlock(scope) || ts.isCaseBlock(scope) || ts.isForStatement(scope) || ts.isForInStatement(scope) || ts.isForOfStatement(scope)))) scope = scope.parent;
  return scope;
}

function within(node: ts.Node, holder: ts.Node): boolean {
  for (let up: ts.Node | undefined = node; up; up = up.parent) if (up === holder) return true;
  return false;
}

/** Whether an identifier uses a name, where it neither declares one nor says a member's. */
function isUse(node: ts.Identifier): boolean {
  const parent = node.parent as ts.Node & { name?: ts.Node; propertyName?: ts.Node };
  if (ts.isShorthandPropertyAssignment(parent)) return true;
  if (ts.isExportSpecifier(parent)) return (parent.propertyName ?? parent.name) === node;
  return parent.name !== node && parent.propertyName !== node && !(ts.isQualifiedName(parent) && parent.right === node);
}

/** Whether a use of a name puts a new value in it: `x = …`, `x += …`, `x++`, `[x] = …`, `for (x of …)`. */
function isWritten(use: ts.Identifier): boolean {
  let node: ts.Node = use;
  while (ts.isParenthesizedExpression(node.parent) || ts.isArrayLiteralExpression(node.parent) || ts.isObjectLiteralExpression(node.parent)
    || ts.isSpreadElement(node.parent) || ts.isSpreadAssignment(node.parent) || ts.isShorthandPropertyAssignment(node.parent)
    || ts.isPropertyAssignment(node.parent) && node.parent.initializer === node) node = node.parent;
  const parent = node.parent;
  if (ts.isBinaryExpression(parent)) return parent.left === node && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
  if (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) return parent.operator === ts.SyntaxKind.PlusPlusToken || parent.operator === ts.SyntaxKind.MinusMinusToken;
  return (ts.isForInStatement(parent) || ts.isForOfStatement(parent)) && parent.initializer === node;
}
