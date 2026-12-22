/**
 * What a Python symbol is made of: a class's annotated attributes, an enumeration's members, what a function takes and
 * gives; and how an annotation is written in names and shape. Read from the syntax alone, so what an author left
 * unannotated has a name and no type. Values and defaults are never read; the words a `Literal[...]` allows are kept,
 * as names of choices.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolDocumentation, SymbolPart, TypeReference } from "../coreTypes";
import { optionally, paragraph, type PartShape } from "../symbolParts";
import type { SyntaxNode } from "./treeSitter";

/** The types that hold many of their last argument. */
const HOLDS_MANY: ReadonlySet<string> = new Set([
  "list", "List", "set", "Set", "frozenset", "FrozenSet", "dict", "Dict", "DefaultDict", "defaultdict", "OrderedDict", "Counter", "deque", "Deque",
  "Iterable", "Iterator", "AsyncIterable", "AsyncIterator", "Collection", "Sequence", "MutableSequence", "AbstractSet", "MutableSet", "Mapping", "MutableMapping", "KeysView", "ValuesView", "ItemsView", "QuerySet"
]);
/** The types that stand for their first argument: a mark round the type itself, or what is waited for. */
const STANDS_FOR: ReadonlySet<string> = new Set(["Annotated", "ClassVar", "Final", "Required", "NotRequired", "ReadOnly", "Awaitable", "Coroutine", "InitVar", "Mapped"]);

/** Reads the names an annotation mentions, each where the workspace could declare it. */
export type NamesInType = (type: SyntaxNode) => TypeReference[];

/** What an annotation says of the thing that has it. */
export function shapeOfType(annotation: SyntaxNode | null | undefined, names: NamesInType): PartShape {
  if (!annotation) return {};
  const node = bare(annotation);
  const members = unionMembers(node);
  if (members) {
    const held = members.filter((member) => member.type !== "none");
    const optional = held.length < members.length;
    if (held.length === 1) return optionally(optional, shapeOfType(held[0], names));
    return optionally(optional, { ...typed(held.map(reducedType).join("|")), parts: held.map((member) => ({ name: "", role: "choice", ...shapeOfType(member, names) })) });
  }
  const generic = genericOf(node);
  const last = generic?.arguments.at(-1);
  if (generic && last) {
    if (generic.name === "Optional") return optionally(true, shapeOfType(last, names));
    if (generic.name === "Literal") return { ...typed(reducedType(node)), parts: generic.arguments.flatMap((argument) => choiceOf(bare(argument))) };
    if (HOLDS_MANY.has(generic.name)) {
      const each = shapeOfType(last, names);
      return { ...typed(reducedType(node)), many: true, ...(each.parts ? { parts: each.parts } : linked(node, names)) };
    }
    if (STANDS_FOR.has(generic.name)) return shapeOfType(generic.name === "Coroutine" ? last : generic.arguments[0], names);
  }
  return node.type === "none" ? {} : { ...typed(reducedType(node)), ...linked(node, names) };
}

/** One word or number a `Literal[...]` allows. */
function choiceOf(node: SyntaxNode): SymbolPart[] {
  if (node.type === "string") return [{ name: node.namedChildren.filter((child) => child.type === "string_content").map((child) => child.text).join(""), role: "choice" }];
  return node.type === "none" ? [] : [{ name: node.text, role: "choice" }];
}

/** The things a union can be: `A | None`, `Union[A, B]`. */
function unionMembers(node: SyntaxNode): SyntaxNode[] | undefined {
  if (node.type === "union_type" || (node.type === "binary_operator" && node.children.some((child) => child.type === "|"))) {
    return node.namedChildren.map(bare).flatMap((member) => unionMembers(member) ?? [member]);
  }
  const generic = genericOf(node);
  return generic?.name === "Union" ? generic.arguments.map(bare) : undefined;
}

/** An annotation without the node that only says it is one, and without brackets round it. */
function bare(node: SyntaxNode): SyntaxNode {
  return (node.type === "type" || node.type === "parenthesized_expression") && node.namedChildren.length === 1 ? bare(node.namedChildren[0]) : node;
}

function genericOf(node: SyntaxNode): { name: string; arguments: SyntaxNode[] } | undefined {
  if (node.type !== "generic_type" && node.type !== "subscript") return undefined;
  const [head, ...rest] = node.namedChildren;
  const name = head?.text.replace(/\s+/gu, "").split(".").pop();
  const listed = node.type === "generic_type" ? rest.flatMap((list) => list.namedChildren) : rest;
  return name ? { name, arguments: listed.flatMap((argument) => (argument.type === "tuple" ? argument.namedChildren : [argument])) } : undefined;
}

/** An annotation in names and shape: `dict[str,Order]`, `Order|None` as the author writes it, a dotted name as its last name. */
function reducedType(annotation: SyntaxNode): string {
  const node = bare(annotation);
  switch (node.type) {
    case "identifier":
      return node.text;
    case "none":
      return "None";
    case "attribute":
      return node.childForFieldName("attribute")?.text ?? UNSPELLED_TYPE;
    case "string": {
      // A name written ahead of its declaration.
      const text = node.namedChildren.filter((child) => child.type === "string_content").map((child) => child.text).join("").trim();
      return /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(text) ? text.slice(text.lastIndexOf(".") + 1) : UNSPELLED_TYPE;
    }
    case "list":
      return `[${node.namedChildren.map(reducedType).join(",")}]`;
    case "ellipsis":
      return "...";
    default: {
      const members = unionMembers(node);
      if (members) return members.map(reducedType).join("|");
      const generic = genericOf(node);
      if (generic?.name === "Literal") return [...new Set(generic.arguments.map((argument) => LITERAL_TYPES[bare(argument).type] ?? UNSPELLED_TYPE))].join("|");
      return generic ? `${generic.name}[${generic.arguments.map(reducedType).join(",")}]` : UNSPELLED_TYPE;
    }
  }
}

const LITERAL_TYPES: Readonly<Record<string, string>> = { string: "str", integer: "int", true: "bool", false: "bool", none: "None" };

function typed(type: string): PartShape {
  return type.split(/[^\p{ID_Continue}]+/u).includes(UNSPELLED_TYPE) ? {} : { type };
}

function linked(node: SyntaxNode, names: NamesInType): PartShape {
  const references = names(node);
  return references.length > 0 ? { references } : {};
}

/** What a function takes, in order, and gives; a method's own object is not something it is given. */
export function signatureParts(node: SyntaxNode, documentation: SymbolDocumentation | undefined, insideClass: boolean, names: NamesInType): SymbolPart[] {
  const parts: SymbolPart[] = [];
  const parameters = node.childForFieldName("parameters")?.namedChildren ?? [];
  parameters.forEach((parameter, at) => {
    const written = parameter.childForFieldName("name") ?? (parameter.type === "identifier" ? parameter : parameter.namedChildren[0]);
    const splat = [parameter, written].find((candidate) => candidate?.type === "list_splat_pattern" || candidate?.type === "dictionary_splat_pattern");
    const name = (splat ? splat.namedChildren[0] : written)?.text ?? "";
    if (!TAKES.has(parameter.type) || (insideClass && at === 0 && !splat && (name === "self" || name === "cls"))) return;
    parts.push({
      name,
      role: "takes",
      ...optionally(parameter.type.includes("default"), shapeOfType(parameter.childForFieldName("type"), names)),
      ...(splat ? { many: true } : {}),
      ...paragraph(documentation?.parameters?.find((entry) => entry.name === name)?.description)
    });
  });
  const returns = node.childForFieldName("return_type");
  const given = shapeOfType(returns, names);
  if (Object.keys(given).length > 0) parts.push({ name: "", role: "gives", ...given, ...paragraph(documentation?.returns) });
  return parts;
}

const TAKES: ReadonlySet<string> = new Set(["identifier", "typed_parameter", "default_parameter", "typed_default_parameter", "list_splat_pattern", "dictionary_splat_pattern"]);
