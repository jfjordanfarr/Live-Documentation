/**
 * What a Rust symbol is made of: a structure's fields with their types, what an enumeration can be and what each of its
 * forms holds, what a function takes and gives; and how the language writes a type in names and shape. Read from the
 * syntax alone. Values, lifetimes and the length of an array are never read.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolPart, TypeReference } from "../coreTypes";
import { optionally, type PartShape } from "../symbolParts";
import type { SyntaxNode } from "./treeSitter";

/** The library's types that hold many of their last argument. */
const HOLDS_MANY: ReadonlySet<string> = new Set(["Vec", "VecDeque", "LinkedList", "HashSet", "BTreeSet", "BinaryHeap", "HashMap", "BTreeMap", "IndexMap", "IndexSet", "SmallVec"]);
/** The library's types that stand for their argument: where it is kept, or how it is shared. */
const STANDS_FOR: ReadonlySet<string> = new Set(["Box", "Rc", "Arc", "Cow", "Cell", "RefCell", "Mutex", "RwLock", "OnceCell", "OnceLock", "Pin", "Weak"]);

/** Reads the names a type mentions, each where the workspace could declare it. */
export type NamesInType = (type: SyntaxNode) => TypeReference[];

/** A type in names and shape: `Option<Vec<Order>>`, `&Order`, `(i32,String)`. A path is its last name. */
function reducedType(node: SyntaxNode | null | undefined): string {
  switch (node?.type) {
    case "type_identifier":
    case "primitive_type":
      return node.text;
    case "scoped_type_identifier":
      return node.childForFieldName("name")?.text ?? UNSPELLED_TYPE;
    case "generic_type":
      return `${reducedType(node.childForFieldName("type"))}<${argumentsOf(node).map(reducedType).join(",")}>`;
    case "reference_type":
      return `&${reducedType(node.childForFieldName("type"))}`;
    case "pointer_type":
      return `*${reducedType(node.childForFieldName("type"))}`;
    case "array_type":
      return `[${reducedType(node.childForFieldName("element"))}]`;
    case "tuple_type":
      return `(${node.namedChildren.map(reducedType).join(",")})`;
    case "unit_type":
      return "()";
    case "function_type":
      return "function";
    case "dynamic_type":
    case "abstract_type":
      return reducedType(node.childForFieldName("trait"));
    default:
      return UNSPELLED_TYPE;
  }
}

/** A generic type's arguments that are types: a lifetime and a bound on an associated type are none. */
function argumentsOf(node: SyntaxNode): SyntaxNode[] {
  return (node.childForFieldName("type_arguments")?.namedChildren ?? []).filter((child) => child.type !== "lifetime" && child.type !== "type_binding");
}

/** What a written type says of the thing that has it. */
export function shapeOfType(node: SyntaxNode | null | undefined, names: NamesInType): PartShape {
  if (!node) return {};
  const type = reducedType(node);
  const typed = type.includes(UNSPELLED_TYPE) ? {} : { type };
  const holding = (each: PartShape): PartShape => ({ ...typed, many: true, ...(each.parts ? { parts: each.parts } : linked(node, names)) });
  switch (node.type) {
    case "reference_type":
    case "pointer_type":
      return { ...shapeOfType(node.childForFieldName("type"), names), ...typed };
    case "array_type":
      return holding(shapeOfType(node.childForFieldName("element"), names));
    case "tuple_type":
      return { ...typed, parts: node.namedChildren.map((element) => ({ name: "", ...shapeOfType(element, names) })) };
    case "generic_type": {
      const name = reducedType(node.childForFieldName("type"));
      const listed = argumentsOf(node);
      const last = listed.at(-1);
      if (!last) break;
      if (name === "Option") return optionally(true, shapeOfType(last, names));
      if (HOLDS_MANY.has(name)) return holding(shapeOfType(name.startsWith("Hash") && listed.length === 3 ? listed[1] : last, names));
      if (STANDS_FOR.has(name)) return { ...shapeOfType(last, names), ...typed };
      break;
    }
    default:
      break;
  }
  return { ...typed, ...linked(node, names) };
}

function linked(node: SyntaxNode, names: NamesInType): PartShape {
  const references = names(node);
  return references.length > 0 ? { references } : {};
}

/** What one form of an enumeration holds, each by its name, or by its place where it has none (`0`). */
export function formParts(body: SyntaxNode | null, names: NamesInType): SymbolPart[] {
  if (body?.type !== "field_declaration_list") return positionalParts(body, () => true, names);
  return body.namedChildren.filter((field) => field.type === "field_declaration").map((field) => ({ name: field.childForFieldName("name")?.text ?? "", ...shapeOfType(field.childForFieldName("type"), names) }));
}

/** The fields a structure or a form lists by place alone. */
export function positionalParts(body: SyntaxNode | null, shown: (visibility: SyntaxNode | undefined) => boolean, names: NamesInType): SymbolPart[] {
  if (body?.type !== "ordered_field_declaration_list") return [];
  const parts: SymbolPart[] = [];
  let visibility: SyntaxNode | undefined;
  let place = 0;
  for (const child of body.namedChildren) {
    if (child.type === "visibility_modifier") visibility = child;
    if (child.type === "visibility_modifier" || child.type === "attribute_item" || child.type.endsWith("comment")) continue;
    if (shown(visibility)) parts.push({ name: String(place), ...shapeOfType(child, names) });
    visibility = undefined;
    place += 1;
  }
  return parts;
}

/** What a function takes, in order, and gives. */
export function signatureParts(node: SyntaxNode, names: NamesInType): SymbolPart[] {
  const parts: SymbolPart[] = [];
  for (const parameter of node.childForFieldName("parameters")?.namedChildren ?? []) {
    // A method's own object is what it is called on, not something it is given.
    if (parameter.type !== "parameter") continue;
    const pattern = parameter.childForFieldName("pattern");
    parts.push({ name: pattern?.type === "identifier" && pattern.text !== "_" ? pattern.text : "", role: "takes", ...shapeOfType(parameter.childForFieldName("type"), names) });
  }
  const returns = node.childForFieldName("return_type");
  if (returns && returns.type !== "unit_type" && returns.type !== "never_type") parts.push({ name: "", role: "gives", ...shapeOfType(returns, names) });
  return parts;
}
