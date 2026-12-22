/**
 * What a browser's classic script offers other scripts.
 *
 * @remarks
 * A `.js` file a page loads with `<script src>` and no `type="module"` runs in the page's one global scope: what it
 * declares at its own level, a `function`, a `class`, a `var`, `let` or `const`, every other script of the page can name,
 * with no import. This module tells such a file from a module and names what it declares at its own level, read from the
 * compiler's syntax tree alone, so that nothing a comment or a string holds is read as code. Which script uses another's
 * globals is not drawn: no rule measured on 2026-12-04 drew such a use without false lines on real code
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md).
 *
 * @module
 */

import ts from "typescript";

import type { LocationInfo } from "./coreTypes";
import { getNodeLocation } from "./coreUtils";

/**
 * Whether a parsed file is a classic script: a `.js` file that is neither an ES module (an `import` or `export`
 * statement, an `export` modifier, `import.meta`, or an `await` outside every function, which only a module may hold)
 * nor CommonJS (a call of `require`, or any naming of `module.exports`, dotted or bracketed, or of a property of
 * `exports`, read or written), whose own-level declarations a bundler or Node would keep to the file. A library that
 * offers itself to Node and to a page alike (a guarded `module.exports = …`) is read as CommonJS: its globals are not
 * offered, which loses a symbol and draws no false one. Only `.js` is read so: `.mjs` is always a module, `.cjs` always
 * CommonJS, and a TypeScript file is compiled before a page loads it.
 */
export function isClassicScript(sourceFile: ts.SourceFile, extension: string): boolean {
  if (extension !== ".js") return false;
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) || ts.isImportEqualsDeclaration(statement) || ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) return false;
    if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) return false;
  }
  let marked = false;
  const visit = (node: ts.Node, inFunction: boolean): void => {
    if (marked) return;
    if (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) marked = true;
    else if (ts.isAwaitExpression(node) && !inFunction) marked = true;
    else if (ts.isForOfStatement(node) && node.awaitModifier && !inFunction) marked = true;
    else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require") marked = true;
    else if (namesExports(node)) marked = true;
    else ts.forEachChild(node, (child) => visit(child, inFunction || ts.isFunctionLike(node) || ts.isClassStaticBlockDeclaration(node)));
  };
  visit(sourceFile, false);
  return !marked;
}

/** `module.exports` or `module["exports"]`, or a property of `exports`: `exports.x`, `exports["x"]`. */
function namesExports(node: ts.Node): boolean {
  if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return false;
  const object = node.expression;
  if (ts.isIdentifier(object) && object.text === "exports") return true;
  if (!ts.isIdentifier(object) || object.text !== "module") return false;
  if (ts.isPropertyAccessExpression(node)) return node.name.text === "exports";
  return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === "exports";
}

/** A name a classic script declares at its own level. */
export interface ScriptGlobal {
  name: string;
  kind: "function" | "class" | "var" | "let" | "const";
  /** The declaration's statement, for its documentation. */
  statement: ts.Statement;
  /** What to read its parts from; absent for a name a destructuring pattern binds, of which the pattern says nothing. */
  declaration?: ts.Node;
  location: LocationInfo;
}

/**
 * The names a classic script declares at its own level, in the order written: each `function` and `class` statement,
 * and each name a `var`, `let` or `const` statement binds, a destructuring pattern's names among them. A declaration
 * inside a block, a function or a wrapping function expression is not one: what a library keeps inside its wrapper is
 * its own, and what it hands the page it hands by assignment (`window.jQuery = …`), which is not read here.
 */
export function scriptGlobals(sourceFile: ts.SourceFile): ScriptGlobal[] {
  const globals: ScriptGlobal[] = [];
  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      globals.push({ name: statement.name.text, kind: "function", statement, declaration: statement, location: getNodeLocation(statement.name, sourceFile) });
    } else if (ts.isClassDeclaration(statement) && statement.name) {
      globals.push({ name: statement.name.text, kind: "class", statement, declaration: statement, location: getNodeLocation(statement.name, sourceFile) });
    } else if (ts.isVariableStatement(statement)) {
      const flags = statement.declarationList.flags;
      const kind = flags & ts.NodeFlags.Const ? "const" : flags & ts.NodeFlags.Let ? "let" : "var";
      for (const declaration of statement.declarationList.declarations) {
        for (const name of boundNames(declaration.name)) {
          globals.push({ name: name.text, kind, statement, ...(ts.isIdentifier(declaration.name) ? { declaration } : {}), location: getNodeLocation(name, sourceFile) });
        }
      }
    }
  }
  return globals;
}

/** Every identifier a binding name binds: itself, or each name of a destructuring pattern, a default's own expression aside. */
function boundNames(name: ts.BindingName): ts.Identifier[] {
  if (ts.isIdentifier(name)) return [name];
  const names: ts.Identifier[] = [];
  for (const element of name.elements) {
    if (!ts.isOmittedExpression(element)) names.push(...boundNames(element.name));
  }
  return names;
}

