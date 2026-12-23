/**
 * What a Ruby symbol is made of: what a method takes, the fields a `Struct.new` names, and what a class or a module
 * holds and does. Ruby writes no types, so a part is a name and whether it may be left out; a default is never read.
 */
import type { SymbolPart } from "../coreTypes";
import type { SyntaxNode } from "./treeSitter";

/** What the declarations of a file say they take or hold, by the line and column each starts at. */
export function declaredParts(root: SyntaxNode): Map<string, SymbolPart[]> {
  const parts = new Map<string, SymbolPart[]>();
  const add = (node: SyntaxNode, found: SymbolPart[]): void => {
    if (found.length > 0) parts.set(placeOf(node.startPosition.row + 1, node.startPosition.column + 1), found);
  };
  const visit = (node: SyntaxNode): void => {
    if (node.type === "method" || node.type === "singleton_method") add(node, (node.childForFieldName("parameters")?.namedChildren ?? []).flatMap(takenBy));
    if (node.type === "assignment") add(node, structFields(node.childForFieldName("right")));
    for (const child of node.namedChildren) visit(child);
  };
  visit(root);
  return parts;
}

/** Where a declaration starts, as one word both readers of the file can look up. */
export function placeOf(line: number, character: number): string {
  return `${line}:${character}`;
}

function takenBy(parameter: SyntaxNode): SymbolPart[] {
  if (parameter.type === "identifier") return [{ name: parameter.text, role: "takes" }];
  if (parameter.type === "destructured_parameter") return [{ name: "", role: "takes", parts: parameter.namedChildren.flatMap(takenBy).map(({ role: _role, ...part }) => part) }];
  const name = parameter.childForFieldName("name")?.text;
  if (!name) return [];
  const many = parameter.type === "splat_parameter" || parameter.type === "hash_splat_parameter";
  // Any method may be called without its block.
  const optional = parameter.type === "block_parameter" || (parameter.childForFieldName("value") !== null && !many);
  return [{ name, role: "takes", ...(many ? { many: true } : {}), ...(optional ? { optional: true } : {}) }];
}

/** `Struct.new(:product, :price)`, `Data.define(:product)`. */
function structFields(call: SyntaxNode | null): SymbolPart[] {
  if (call?.type !== "call" || !/^(?:::)?(?:Struct\.new|Data\.define)$/u.test(`${call.childForFieldName("receiver")?.text}.${call.childForFieldName("method")?.text}`)) return [];
  return (call.childForFieldName("arguments")?.namedChildren ?? []).filter((argument) => argument.type === "simple_symbol").map((argument) => ({ name: argument.text.slice(1) }));
}
