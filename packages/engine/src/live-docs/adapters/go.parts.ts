/**
 * What a Go symbol is made of: a structure's fields with their types, what an interface asks for, what a function takes
 * and gives; and how the language writes a type in names and shape. Read from the syntax alone. Values, tags and the
 * length of an array are never read.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolPart, TypeReference } from "../coreTypes";
import type { PartShape } from "../symbolParts";
import type { SyntaxNode } from "./treeSitter";

/** Reads the names a type mentions, each where the workspace could declare it. */
export type NamesInType = (type: SyntaxNode) => TypeReference[];

/** A type in names and shape: `[]*Order`, `map[string]Order`, `Box[int]`. A qualified name is its last name. */
function reducedType(node: SyntaxNode | null | undefined): string {
  switch (node?.type) {
    case "type_identifier":
      return node.text;
    case "qualified_type":
      return node.childForFieldName("name")?.text ?? UNSPELLED_TYPE;
    case "pointer_type":
      return `*${reducedType(node.namedChildren[0])}`;
    case "slice_type":
    case "array_type":
      return `[]${reducedType(node.childForFieldName("element"))}`;
    case "map_type":
      return `map[${reducedType(node.childForFieldName("key"))}]${reducedType(node.childForFieldName("value"))}`;
    case "channel_type":
      return `chan ${reducedType(node.childForFieldName("value"))}`;
    case "generic_type":
      return `${reducedType(node.childForFieldName("type"))}[${(node.childForFieldName("type_arguments")?.namedChildren ?? []).map((argument) => reducedType(argument.type === "type_elem" ? argument.namedChildren[0] : argument)).join(",")}]`;
    case "parenthesized_type":
      return reducedType(node.namedChildren[0]);
    case "struct_type":
      return "{}";
    case "interface_type":
      return node.namedChildCount === 0 ? "any" : UNSPELLED_TYPE;
    case "function_type":
      return "function";
    default:
      return UNSPELLED_TYPE;
  }
}

/** What a written type says of the thing that has it. */
export function shapeOfType(node: SyntaxNode | null | undefined, names: NamesInType): PartShape {
  if (!node) return {};
  const type = reducedType(node);
  const typed = type.includes(UNSPELLED_TYPE) ? {} : { type };
  switch (node.type) {
    case "slice_type":
    case "array_type":
    case "map_type":
    case "channel_type": {
      const each = shapeOfType(node.childForFieldName("element") ?? node.childForFieldName("value"), names);
      return { ...typed, many: true, ...(each.parts ? { parts: each.parts } : linked(node, names)) };
    }
    case "pointer_type":
    case "parenthesized_type":
      return { ...shapeOfType(node.namedChildren[0], names), ...typed };
    case "struct_type":
      return { ...typed, parts: fieldParts(node, names) };
    case "function_type":
      return { ...typed, parts: signatureParts(node, names) };
    default:
      return { ...typed, ...linked(node, names) };
  }
}

function linked(node: SyntaxNode, names: NamesInType): PartShape {
  const references = names(node);
  return references.length > 0 ? { references } : {};
}

/** The fields of a structure another package can name; an embedded type is what the structure takes its own from (`Extends`). */
export function fieldParts(structure: SyntaxNode, names: NamesInType): SymbolPart[] {
  return structure.namedChildren.flatMap((list) => list.namedChildren).filter((field) => field.type === "field_declaration").flatMap((field) => {
    const shape = shapeOfType(field.childForFieldName("type"), names);
    return field.namedChildren.filter((child) => child.type === "field_identifier" && /^\p{Lu}/u.test(child.text)).map((name) => ({ name: name.text, ...shape }));
  });
}

/** What a function, a method or a function type takes, in order, and gives, each result by its name where it has one. */
export function signatureParts(node: SyntaxNode, names: NamesInType): SymbolPart[] {
  const result = node.childForFieldName("result");
  const listed = (list: SyntaxNode | null, role: "takes" | "gives"): SymbolPart[] => (list?.namedChildren ?? []).flatMap((parameter) => {
    const type = parameter.childForFieldName("type");
    if (!type) return [];
    const shape = shapeOfType(type, names);
    const tail = parameter.type === "variadic_parameter_declaration" ? { many: true, ...(shape.type ? { type: `...${shape.type}` } : {}) } : {};
    const written = parameter.namedChildren.filter((child) => child.type === "identifier").map((child) => child.text);
    return (written.length > 0 ? written : [""]).map((name) => ({ name: name === "_" ? "" : name, role, ...shape, ...tail }));
  });
  return [
    ...listed(node.childForFieldName("parameters"), "takes"),
    ...(result?.type === "parameter_list" ? listed(result, "gives") : result ? [{ name: "", role: "gives" as const, ...shapeOfType(result, names) }] : [])
  ];
}
