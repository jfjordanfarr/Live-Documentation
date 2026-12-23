/**
 * How C and C++ write a type and a name around each other: the specifier, the declarators that wrap the name
 * (`*name[3]`), and both together in names and shape, for a row's address and for what a symbol is made of.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SyntaxNode } from "./treeSitter";

/** The kind each type specifier declares. */
export const TYPE_SPECIFIER_KINDS = new Map([
  ["struct_specifier", "struct"],
  ["union_specifier", "union"],
  ["enum_specifier", "enum"],
  ["class_specifier", "class"]
]);

/** Declarators that wrap the one holding the name: `*name`, `&name`, `name[3]`, `name = 1`, `(name)`, `name(int)`. */
export const WRAPPING_DECLARATORS = new Set([
  "pointer_declarator",
  "reference_declarator",
  "array_declarator",
  "init_declarator",
  "parenthesized_declarator",
  "attributed_declarator",
  "function_declarator"
]);

/** What a declarator names, and the scopes a qualified one spells: `Box<T>::grow` gives `["Box"]`. */
export interface DeclaredName {
  node: SyntaxNode;
  name: string;
  qualifier: string[];
}

/** The declarator a wrapping one holds. */
export function innerDeclarator(node: SyntaxNode): SyntaxNode | null {
  return node.childForFieldName("declarator") ?? node.namedChildren[0] ?? null;
}

/** The function declarator among a declaration's wrappers, which holds its parameter list: `*name(int)` is a function returning a pointer. */
export function functionDeclaratorOf(declarator: SyntaxNode | null): SyntaxNode | null {
  for (let current = declarator; current; current = WRAPPING_DECLARATORS.has(current.type) ? innerDeclarator(current) : null) {
    if (current.type === "function_declarator") return current;
  }
  return null;
}

/**
 * A type specifier as a row's address may hold it: names and shape, never the text as written. A qualified name is
 * its last segment, so that no namespace, and with it no folder's name, is kept (`acme::billing::Invoice` is
 * `Invoice`); a template keeps its type arguments; anything this does not spell (`decltype`, an expression) is one
 * fixed mark.
 */
export function reducedSpecifier(node: SyntaxNode | null): string {
  switch (node?.type) {
    case "primitive_type":
    case "type_identifier":
    case "sized_type_specifier":
    case "placeholder_type_specifier":
      return node.text.replace(/\s+/gu, " ").trim();
    case "qualified_identifier":
    case "dependent_type":
      return reducedSpecifier(node.childForFieldName("name") ?? node.namedChildren[node.namedChildren.length - 1] ?? null);
    case "template_type": {
      const list = node.childForFieldName("arguments")?.namedChildren ?? [];
      const reduced = list.map((argument) => (argument.type === "type_descriptor" ? reducedDeclared(argument) : UNSPELLED_TYPE));
      return `${reducedSpecifier(node.childForFieldName("name"))}<${reduced.join(",")}>`;
    }
    case "struct_specifier":
    case "class_specifier":
    case "union_specifier":
    case "enum_specifier":
      return reducedSpecifier(node.childForFieldName("name"));
    default:
      return UNSPELLED_TYPE;
  }
}

/** What a declarator adds to its type's shape, read from the name outward: `*` for a pointer, `&` or `&&` for a reference, `[]` for an array. A function's own parameters are not read: it is `()`. */
export function declaratorShape(node: SyntaxNode | null): string {
  switch (node?.type) {
    case "pointer_declarator":
    case "abstract_pointer_declarator":
      return `*${declaratorShape(node.childForFieldName("declarator") ?? node.namedChildren.find((child) => child.type.endsWith("declarator")) ?? null)}`;
    case "reference_declarator":
    case "abstract_reference_declarator":
      return `${node.text.startsWith("&&") ? "&&" : "&"}${declaratorShape(node.namedChildren.find((child) => child.type.endsWith("declarator")) ?? null)}`;
    case "array_declarator":
    case "abstract_array_declarator":
      return `${declaratorShape(node.childForFieldName("declarator"))}[]`;
    case "parenthesized_declarator":
    case "abstract_parenthesized_declarator":
      return declaratorShape(node.namedChildren.find((child) => child.type.endsWith("declarator")) ?? null);
    case "function_declarator":
    case "abstract_function_declarator":
      return `${declaratorShape(node.childForFieldName("declarator"))}()`;
    default:
      return "";
  }
}

/** One declared type: its `const`, its specifier and its declarator's shape. A parameter's name and default are not read. */
export function reducedDeclared(node: SyntaxNode, declarator = node.childForFieldName("declarator")): string {
  const constant = node.namedChildren.some((child) => child.type === "type_qualifier" && child.text === "const");
  return `${constant ? "const " : ""}${reducedSpecifier(node.childForFieldName("type"))}${declaratorShape(declarator)}`;
}

/** The name a declarator declares, through the wrappers around it. */
export function declaredName(declarator: SyntaxNode | null): DeclaredName | undefined {
  let current = declarator;
  while (current) {
    switch (current.type) {
      case "identifier":
      case "field_identifier":
      case "type_identifier":
      case "destructor_name":
      case "operator_name":
        return { node: current, name: current.text.replace(/\s+/g, " "), qualifier: [] };
      case "qualified_identifier": {
        const inner = declaredName(current.childForFieldName("name"));
        if (!inner) return undefined;
        const scope = current.childForFieldName("scope");
        const head = scope ? [scope.childForFieldName("name")?.text ?? scope.text] : [];
        return { ...inner, qualifier: [...head, ...inner.qualifier] };
      }
      case "template_function":
      case "template_method":
        current = current.childForFieldName("name");
        break;
      default:
        current = WRAPPING_DECLARATORS.has(current.type) ? innerDeclarator(current) : null;
    }
  }
  return undefined;
}
