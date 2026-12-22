/**
 * What a PowerShell symbol is made of: what a function's parameters take and which words they accept, what it says it
 * gives, and what a class holds and does or an enumeration can be. A type is read in names and shape from the syntax
 * alone; a default is never read.
 */
import type { SymbolPart } from "../coreTypes";
import type { PartShape } from "../symbolParts";
import type { SyntaxNode } from "./treeSitter";

/** The library's collections, by their last name, that hold many of their last argument. */
const HOLDS_MANY: ReadonlySet<string> = new Set(["list", "ilist", "icollection", "ienumerable", "collection", "hashset", "queue", "stack", "dictionary", "idictionary", "sorteddictionary", "observablecollection"]);

function childOf(node: SyntaxNode | undefined, type: string): SyntaxNode | undefined {
  return node?.namedChildren.find((child) => child.type === type);
}

function nameOf(variable: SyntaxNode | undefined): string {
  return variable?.text.replace(/^\$\{?|\}$/gu, "") ?? "";
}

/** The last name of a type's path: `List` of `System.Collections.Generic.List`. */
function lastName(node: SyntaxNode | undefined): string {
  return node?.text.split(".").at(-1) ?? "";
}

/** A type in names and shape, and what it says of the thing that has it. The file's own types lead to where they are declared. */
function shapeOfType(spec: SyntaxNode | undefined, own: ReadonlySet<string>): PartShape {
  const written = spec?.namedChildren[0];
  if (!spec || !written) return {};
  if (written.type === "array_type_name") {
    const { type = "", ...element } = named(written.namedChildren[0], own);
    return { ...element, type: `${type}[]`, many: true };
  }
  if (written.type !== "generic_type_name") return named(written, own);
  const name = lastName(written.namedChildren[0]);
  const held = (childOf(spec, "generic_type_arguments")?.namedChildren ?? []).filter((child) => child.type === "type_spec").map((child) => shapeOfType(child, own));
  const references = held.at(-1)?.references;
  return {
    type: `${name}<${held.map((each) => each.type ?? "").join(",")}>`,
    ...(HOLDS_MANY.has(name.toLowerCase()) ? { many: true } : {}),
    ...(references ? { references } : {})
  };
}

function named(node: SyntaxNode | undefined, own: ReadonlySet<string>): PartShape {
  const type = lastName(node);
  return { type, ...(own.has(type) ? { references: [{ name: type, role: "property", binding: { kind: "local" } }] } : {}) };
}

/** The attributes written on a parameter or a parameter block, by lower-cased name; a type stands among them. */
function attributesOf(node: SyntaxNode): { name: string; attribute: SyntaxNode }[] {
  return (childOf(node, "attribute_list")?.namedChildren ?? []).map((attribute) => ({ name: lastName(childOf(attribute, "attribute_name")).toLowerCase(), attribute }));
}

function argumentsOf(attribute: SyntaxNode): SyntaxNode[] {
  return (childOf(attribute, "attribute_arguments")?.namedChildren ?? []).filter((child) => child.type === "attribute_argument");
}

/** `Mandatory`, `Mandatory = $true`. */
function isMandatory(attribute: SyntaxNode): boolean {
  return argumentsOf(attribute).some((argument) => childOf(argument, "simple_name")?.text.toLowerCase() === "mandatory" && !/=\s*(?:\$false|0)\s*$/iu.test(argument.text));
}

/** What a function takes, in order, and gives, where `[OutputType()]` says so. A parameter not marked mandatory may be left out. */
export function functionParts(parameters: readonly SyntaxNode[], block: SyntaxNode | undefined, own: ReadonlySet<string>): SymbolPart[] {
  const takes = parameters.map((parameter): SymbolPart => {
    const attributes = attributesOf(parameter);
    const type = attributes.map(({ attribute }) => childOf(attribute, "type_literal")).find(Boolean);
    const words = attributes.filter(({ name }) => name === "validateset").flatMap(({ attribute }) => argumentsOf(attribute)).map((argument) => /^(?:'([^']*)'|"([^"$`]*)")$/u.exec(argument.text)).flatMap((word) => (word ? [word[1] ?? word[2]] : []));
    return {
      name: nameOf(childOf(parameter, "variable")),
      role: "takes",
      ...shapeOfType(childOf(type, "type_spec"), own),
      ...(attributes.some(({ name, attribute }) => name === "parameter" && isMandatory(attribute)) ? {} : { optional: true }),
      ...(words.length > 0 ? { parts: words.map((name): SymbolPart => ({ name, role: "choice" })) } : {})
    };
  });
  const gives = block ? attributesOf(block).filter(({ name }) => name === "outputtype").flatMap(({ attribute }) => argumentsOf(attribute)).flatMap((argument) => typeWithin(argument)) : [];
  return [...takes, ...gives.map((type): SymbolPart => ({ name: "", role: "gives", ...shapeOfType(childOf(type, "type_spec"), own) }))];
}

/** The type an attribute's argument is, under the layers of expression the grammar wraps it in. */
function typeWithin(node: SyntaxNode): SyntaxNode[] {
  if (node.type === "type_literal") return [node];
  return node.namedChildren.length === 1 ? typeWithin(node.namedChildren[0]) : [];
}

/** What a class holds and does, but what it hides, or the choices an enumeration gives. */
export function typeParts(node: SyntaxNode, own: ReadonlySet<string>): SymbolPart[] {
  return node.namedChildren.flatMap((member): SymbolPart[] => {
    if (member.type === "enum_member") return [{ name: childOf(member, "simple_name")?.text ?? "", role: "choice" }];
    if (member.namedChildren.some((child) => child.type === "class_attribute" && child.text.toLowerCase() === "hidden")) return [];
    const shape = shapeOfType(childOf(childOf(member, "type_literal"), "type_spec"), own);
    if (member.type === "class_property_definition") return [{ name: nameOf(childOf(member, "variable")), ...shape }];
    if (member.type !== "class_method_definition") return [];
    const takes = (childOf(member, "class_method_parameter_list")?.namedChildren ?? []).filter((child) => child.type === "class_method_parameter")
      .map((parameter): SymbolPart => ({ name: nameOf(childOf(parameter, "variable")), role: "takes", ...shapeOfType(childOf(childOf(parameter, "type_literal"), "type_spec"), own) }));
    const inner: SymbolPart[] = shape.type === undefined || shape.type.toLowerCase() === "void" ? takes : [...takes, { name: "", role: "gives", ...shape }];
    return [{ name: childOf(member, "simple_name")?.text ?? "", role: "does", ...(inner.length > 0 ? { parts: inner } : {}) }];
  });
}
