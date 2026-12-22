/**
 * What a C or C++ symbol is made of: a structure's fields with their types, the choices of an enumeration, what a
 * function takes and gives, and the type an alias stands for. Read from the syntax alone. Values, defaults and the
 * length of an array are never read.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolPart, TypeReference } from "../coreTypes";
import { optionally, type PartShape } from "../symbolParts";
import { declaredName, functionDeclaratorOf, reducedDeclared, reducedSpecifier, TYPE_SPECIFIER_KINDS } from "./c.types";
import type { SyntaxNode } from "./treeSitter";

/** The library's templates that hold many things, and which of their arguments those are. */
const HOLDS_MANY: ReadonlyMap<string, number> = new Map([
  ...["vector", "list", "forward_list", "deque", "array", "span", "set", "multiset", "unordered_set", "queue", "stack", "priority_queue", "initializer_list"].map((name): [string, number] => [name, 0]),
  ...["map", "multimap", "unordered_map"].map((name): [string, number] => [name, 1])
]);
/** The library's templates that stand for their first argument: where it is kept, or who owns it. */
const STANDS_FOR: ReadonlySet<string> = new Set(["unique_ptr", "shared_ptr", "weak_ptr", "atomic", "reference_wrapper"]);

/** What the type and the declarator of one declared thing say of it; `node` holds the type. */
export function shapeOfDeclared(node: SyntaxNode | null, declarator = node?.childForFieldName("declarator") ?? null): PartShape {
  if (!node) return {};
  const callable = functionDeclaratorOf(declarator);
  // A pointer to a function: it is made of what that function takes and gives.
  if (callable) return { type: "function", parts: signatureParts(node, declarator) };
  const specifier = node.childForFieldName("type");
  const shape = shapeOfSpecifier(specifier);
  const type = reducedDeclared(node, declarator);
  return {
    ...shape,
    ...(type.includes(UNSPELLED_TYPE) || shape.optional ? {} : { type }),
    ...(declarator && holdsArray(declarator) ? { many: true } : {})
  };
}

function holdsArray(declarator: SyntaxNode): boolean {
  if (declarator.type === "array_declarator" || declarator.type === "abstract_array_declarator") return true;
  const inner = declarator.childForFieldName("declarator") ?? declarator.namedChildren.find((child) => child.type.endsWith("declarator"));
  return inner ? holdsArray(inner) : false;
}

function shapeOfSpecifier(node: SyntaxNode | null): PartShape {
  if (!node) return {};
  if (TYPE_SPECIFIER_KINDS.has(node.type) && !node.childForFieldName("name")) return { parts: bodyParts(node) };
  const template = templateOf(node);
  if (template) {
    const name = reducedSpecifier(template.childForFieldName("name"));
    const held = (template.childForFieldName("arguments")?.namedChildren ?? []).filter((child) => child.type === "type_descriptor");
    if (held.length > 0) {
      const each = shapeOfDeclared(held[HOLDS_MANY.get(name) ?? 0] ?? held[0]);
      if (name === "optional") return optionally(true, each);
      if (HOLDS_MANY.has(name)) return { many: true, ...(each.parts ? { parts: each.parts } : {}), ...(each.references ? { references: each.references } : {}) };
      if (STANDS_FOR.has(name)) return each;
    }
  }
  const references = namesIn(node);
  return references.length > 0 ? { references } : {};
}

/** The template a written type is, under the namespaces that qualify it. */
function templateOf(node: SyntaxNode): SyntaxNode | undefined {
  if (node.type === "template_type") return node;
  const name = node.type === "qualified_identifier" ? node.childForFieldName("name") : null;
  return name ? templateOf(name) : undefined;
}

/** Every name of a type the workspace could declare. */
function namesIn(node: SyntaxNode): TypeReference[] {
  if (node.type === "type_identifier") return [{ name: node.text, role: "property" }];
  if (node.type === "field_declaration_list" || node.type === "enumerator_list") return [];
  return node.namedChildren.flatMap(namesIn);
}

/** What a function takes, in order, and gives. `declaration` holds the type it gives. */
export function signatureParts(declaration: SyntaxNode, declarator: SyntaxNode | null): SymbolPart[] {
  const parts = (functionDeclaratorOf(declarator)?.childForFieldName("parameters")?.namedChildren ?? []).flatMap((parameter): SymbolPart[] => {
    if (!parameter.type.endsWith("parameter_declaration")) return [];
    const shape = shapeOfDeclared(parameter);
    const name = declaredName(parameter.childForFieldName("declarator"))?.name ?? "";
    // `f(void)` takes nothing.
    if (!name && shape.type === "void") return [];
    return [{ name, role: "takes", ...optionally(parameter.type === "optional_parameter_declaration", shape), ...(parameter.type === "variadic_parameter_declaration" ? { many: true } : {}) }];
  });
  const trailing = functionDeclaratorOf(declarator)?.namedChildren.find((child) => child.type === "trailing_return_type")?.namedChildren[0];
  const gives = trailing ? shapeOfDeclared(trailing) : declaration.childForFieldName("type") ? givenShape(declaration, declarator) : {};
  if (Object.keys(gives).length > 0 && gives.type !== "void") parts.push({ name: "", role: "gives", ...gives });
  return parts;
}

/** The type a function gives, with the `*` and `&` that wrap its declarator. */
function givenShape(declaration: SyntaxNode, declarator: SyntaxNode | null): PartShape {
  let marks = "";
  for (let current = declarator; current && current.type !== "function_declarator"; current = current.childForFieldName("declarator") ?? current.namedChildren.find((child) => child.type.endsWith("declarator")) ?? null) {
    if (current.type === "pointer_declarator") marks += "*";
    else if (current.type === "reference_declarator") marks += current.text.startsWith("&&") ? "&&" : "&";
  }
  const { type, ...shape } = shapeOfDeclared(declaration, null);
  return { ...shape, ...(type === undefined ? {} : { type: `${type}${marks}` }) };
}

/** What the body of a structure, a union or an enumeration holds. */
export function bodyParts(specifier: SyntaxNode): SymbolPart[] {
  return (specifier.childForFieldName("body")?.namedChildren ?? []).flatMap((member): SymbolPart[] => {
    if (member.type === "enumerator") return [{ name: member.childForFieldName("name")?.text ?? "", role: "choice" }];
    if (member.type !== "field_declaration") return [];
    return member.childrenForFieldName("declarator").flatMap((declarator) => {
      const name = declaredName(declarator)?.name;
      return name ? [{ name, ...shapeOfDeclared(member, declarator) }] : [];
    });
  });
}
