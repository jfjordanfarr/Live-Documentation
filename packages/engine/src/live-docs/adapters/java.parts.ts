/**
 * What a Java symbol is made of: a class's fields with their types, a record's components, an enumeration's constants,
 * what a method takes and gives; and how the language writes a type in names and shape. Read from the syntax alone:
 * `java.ts` binds the names to the types that declare them. Values are never read.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolDocumentation, SymbolPart, TypeReference } from "../coreTypes";
import { optionally, paragraph, type PartShape } from "../symbolParts";
import type { SyntaxNode } from "./treeSitter";

/** The library's types that hold many of their last argument. */
const HOLDS_MANY: ReadonlySet<string> = new Set([
  "Iterable", "Iterator", "Collection", "SequencedCollection", "List", "ArrayList", "LinkedList", "CopyOnWriteArrayList", "Vector", "Stack",
  "Set", "HashSet", "LinkedHashSet", "SortedSet", "NavigableSet", "TreeSet", "EnumSet", "Queue", "Deque", "ArrayDeque", "PriorityQueue", "BlockingQueue", "ConcurrentLinkedQueue",
  "Map", "HashMap", "LinkedHashMap", "SortedMap", "NavigableMap", "TreeMap", "EnumMap", "ConcurrentMap", "ConcurrentHashMap", "Stream", "Flux", "Page",
  "ImmutableList", "ImmutableSet", "ImmutableMap"
]);
/** The library's types that stand for their argument: what is waited for, or made when asked for. */
const STANDS_FOR: ReadonlySet<string> = new Set(["Future", "CompletableFuture", "CompletionStage", "Mono", "Supplier", "Provider", "Lazy", "ResponseEntity"]);

/** Reads the names a type mentions, each where the workspace could declare it. */
export type NamesInType = (type: SyntaxNode) => TypeReference[];

/**
 * What a written type says of the thing that has it.
 *
 * @param dimensions - The brackets a declaration writes after its name (`Order lines[]`).
 */
export function shapeOfType(node: SyntaxNode | null | undefined, names: NamesInType, dimensions?: SyntaxNode | null): PartShape {
  if (!node) return {};
  const type = `${reducedType(node)}${(dimensions?.text ?? "").replace(/[^[\]]/gu, "")}`;
  const typed = type.includes(UNSPELLED_TYPE) ? {} : { type };
  const references = names(node);
  const linked = { ...typed, ...(references.length > 0 ? { references } : {}) };
  if (node.type === "array_type" || dimensions) return { ...linked, many: true };
  if (node.type === "annotated_type") return shapeOfType(node.namedChildren.at(-1), names);
  if (node.type !== "generic_type") return linked;
  const name = reducedType(node.namedChildren.find((child) => child.type === "type_identifier" || child.type === "scoped_type_identifier"));
  const last = node.namedChildren.find((child) => child.type === "type_arguments")?.namedChildren.at(-1);
  if (name === "Optional" && last) return optionally(true, shapeOfType(last, names));
  if (HOLDS_MANY.has(name)) return { ...linked, many: true };
  if (STANDS_FOR.has(name) && last) return { ...shapeOfType(last, names), ...linked };
  return linked;
}

/** What a method or a constructor takes, in order, and gives. */
export function signatureParts(parameters: readonly SyntaxNode[], returns: SyntaxNode | null, documentation: SymbolDocumentation | undefined, names: NamesInType): SymbolPart[] {
  const parts: SymbolPart[] = parameters.map((parameter) => {
    const declarator = parameter.namedChildren.find((child) => child.type === "variable_declarator");
    const name = (declarator ?? parameter).childForFieldName("name")?.text ?? "";
    const shape = shapeOfType(typeOfParameter(parameter), names, (declarator ?? parameter).childForFieldName("dimensions"));
    return {
      name,
      role: "takes",
      ...shape,
      ...(parameter.type === "spread_parameter" ? { many: true, ...(shape.type ? { type: `${shape.type}...` } : {}) } : {}),
      ...paragraph(documentation?.parameters?.find((entry) => entry.name === name)?.description)
    };
  });
  if (returns && returns.type !== "void_type") parts.push({ name: "", role: "gives", ...shapeOfType(returns, names), ...paragraph(documentation?.returns) });
  return parts;
}

function typeOfParameter(parameter: SyntaxNode): SyntaxNode | undefined {
  return parameter.childForFieldName("type") ?? parameter.namedChildren.find((child) => child.type.endsWith("type") || child.type === "type_identifier" || child.type === "scoped_type_identifier");
}

/**
 * A type as a row's address may hold it: names and shape, never the text as written. A qualified name is its last
 * segment, so that no package, and with it no folder's name, is kept (`com.acme.billing.Invoice` is `Invoice`); a
 * wildcard is `?` whatever bounds it; an annotation on a type is not read.
 */
export function reducedType(node: SyntaxNode | null | undefined): string {
  switch (node?.type) {
    case "type_identifier":
    case "integral_type":
    case "floating_point_type":
    case "boolean_type":
    case "void_type":
      return node.text;
    case "scoped_type_identifier":
      return reducedType(node.namedChildren.filter((child) => child.type === "type_identifier").pop());
    case "generic_type": {
      const named = node.namedChildren.find((child) => child.type === "type_identifier" || child.type === "scoped_type_identifier");
      const list = node.namedChildren.find((child) => child.type === "type_arguments");
      return `${reducedType(named)}<${(list?.namedChildren ?? []).map((argument) => reducedType(argument)).join(",")}>`;
    }
    case "array_type":
      return `${reducedType(node.childForFieldName("element"))}${(node.childForFieldName("dimensions")?.text ?? "[]").replace(/[^[\]]/gu, "")}`;
    case "annotated_type":
      return reducedType(node.namedChildren.filter((child) => child.type !== "annotation" && child.type !== "marker_annotation").pop());
    case "wildcard":
      return "?";
    default:
      return UNSPELLED_TYPE;
  }
}

/** One declared parameter's reduced type; a variable-arity parameter keeps its `...`. Its name and annotations are not read. */
export function reducedParameter(parameter: SyntaxNode): string {
  return `${reducedType(typeOfParameter(parameter))}${parameter.type === "spread_parameter" ? "..." : ""}`;
}
