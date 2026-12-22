/**
 * What a C# symbol is made of: a data model's fields with their types, an enumeration's names, what a method takes and
 * gives. So a reader can open a payment request and go on into the types it holds, down to the last plain one.
 *
 * Read from the syntax: the names in each type are bound later, with the rest of the file's (`toSymbols`, `csharp.ts`).
 * Values and defaults are never read.
 */
import { UNSPELLED_TYPE } from "../address";
import type { SymbolDocumentation, SymbolPart, TypeReference } from "../coreTypes";
import { optionally, paragraph, type PartShape } from "../symbolParts";
import { reducedType, typeReferencesOf, writtenParameters } from "./csharp.types";
import type { SyntaxNode } from "./treeSitter";

/** The framework's types that hold many of their last argument. */
const HOLDS_MANY: ReadonlySet<string> = new Set([
  "List", "IList", "ICollection", "IEnumerable", "IEnumerator", "IReadOnlyList", "IReadOnlyCollection", "IAsyncEnumerable", "IQueryable", "IOrderedEnumerable", "IOrderedQueryable",
  "Collection", "ReadOnlyCollection", "ObservableCollection", "BindingList", "LinkedList", "Queue", "Stack", "PriorityQueue",
  "HashSet", "ISet", "IReadOnlySet", "SortedSet", "FrozenSet",
  "Dictionary", "IDictionary", "IReadOnlyDictionary", "ReadOnlyDictionary", "SortedDictionary", "SortedList", "FrozenDictionary", "ILookup", "IGrouping", "KeyedCollection",
  "ConcurrentDictionary", "ConcurrentBag", "ConcurrentQueue", "ConcurrentStack", "BlockingCollection",
  "ImmutableArray", "ImmutableList", "IImmutableList", "ImmutableDictionary", "IImmutableDictionary", "ImmutableHashSet", "ImmutableSortedDictionary", "ImmutableSortedSet",
  "Span", "ReadOnlySpan", "Memory", "ReadOnlyMemory", "ArraySegment", "DbSet", "IDbSet", "EntitySet", "Table"
]);
/** The framework's types that stand for their argument: what is waited for, made when asked for, or answered. */
const STANDS_FOR: ReadonlySet<string> = new Set(["Task", "ValueTask", "Lazy", "ActionResult"]);

/** What a written type says of the thing that has it. */
export function shapeOfType(node: SyntaxNode | null): PartShape {
  if (!node) return {};
  switch (node.type) {
    case "nullable_type":
      return optionally(true, shapeOfType(node.childForFieldName("type")));
    case "ref_type":
    case "scoped_type":
      return shapeOfType(node.childForFieldName("type") ?? node.namedChildren[0] ?? null);
    case "array_type":
      return holdingMany(node, node.childForFieldName("type"));
    case "tuple_type":
      return {
        ...typed(node),
        parts: node.namedChildren.map((element) => ({ name: element.childForFieldName("name")?.text ?? "", ...shapeOfType(element.childForFieldName("type") ?? element.namedChildren[0] ?? null) }))
      };
    default: {
      const generic = genericOf(node);
      const last = generic?.arguments.at(-1);
      if (generic && last) {
        if (generic.name === "Nullable") return optionally(true, shapeOfType(last));
        if (HOLDS_MANY.has(generic.name)) return holdingMany(node, last);
        if (STANDS_FOR.has(generic.name)) return { ...shapeOfType(last), ...typed(node), ...linked(node) };
      }
      return { ...typed(node), ...linked(node) };
    }
  }
}

/** The type says the whole of what is held (`Dictionary<string,Order>`); what stands under it is one of them. */
function holdingMany(node: SyntaxNode, held: SyntaxNode | null): PartShape {
  const each = shapeOfType(held);
  return { ...typed(node), many: true, ...(each.parts ? { parts: each.parts } : linked(node)) };
}

function genericOf(node: SyntaxNode): { name: string; arguments: SyntaxNode[] } | undefined {
  if (node.type === "qualified_name" || node.type === "alias_qualified_name") {
    const last = node.childForFieldName("name");
    return last ? genericOf(last) : undefined;
  }
  if (node.type !== "generic_name") return undefined;
  const name = node.namedChildren.find((child) => child.type === "identifier")?.text;
  const list = node.namedChildren.find((child) => child.type === "type_argument_list");
  return name && list ? { name, arguments: list.namedChildren.filter((child): child is SyntaxNode => child !== null) } : undefined;
}

function typed(node: SyntaxNode): PartShape {
  const type = reducedType(node);
  return type.includes(UNSPELLED_TYPE) ? {} : { type };
}

function linked(node: SyntaxNode): PartShape {
  const met = new Set<string>();
  const references = typeReferencesOf(node, "property").filter((reference) => !met.has(reference.name) && met.add(reference.name));
  return references.length > 0 ? { references } : {};
}

/** What a method, a constructor or a delegate takes, in order, and gives: its return, and what its `out` parameters hand back. */
export function signatureParts(parameters: SyntaxNode | null, returns: SyntaxNode | null, documentation: SymbolDocumentation | undefined): SymbolPart[] {
  const parts: SymbolPart[] = writtenParameters(parameters).map((parameter) => ({
    name: parameter.name ?? "",
    role: parameter.modifiers.includes("out") ? "gives" as const : "takes" as const,
    ...optionally(parameter.optional, shapeOfType(parameter.type)),
    ...paragraph(documentation?.parameters?.find((entry) => entry.name === parameter.name)?.description)
  }));
  if (returns) {
    const given = shapeOfType(returns);
    if (given.type !== undefined && !GIVES_NOTHING.has(given.type)) parts.push({ name: "", role: "gives", ...given, ...paragraph(documentation?.returns) });
  }
  return parts;
}

const GIVES_NOTHING: ReadonlySet<string> = new Set(["void", "Task", "ValueTask"]);

/** A record's positional parameters are its properties. */
export function positionalParts(parameters: SyntaxNode, documentation: SymbolDocumentation | undefined): SymbolPart[] {
  return signatureParts(parameters, null, documentation).map(({ role: _role, ...part }) => part);
}

/**
 * Parts with the names in their types bound by `bind`. A type the workspace declares under a collection's name
 * (`Table<T>`) is that type, whatever the framework's of the same name holds.
 */
export function boundParts(parts: readonly SymbolPart[], bind: (references: TypeReference[]) => TypeReference[]): SymbolPart[] {
  return parts.map((part) => {
    const references = part.references && bind(part.references);
    const [outer] = references ?? [];
    const own = part.many && outer?.binding?.kind !== "bound" && outer !== undefined && part.type?.startsWith(`${outer.name}<`);
    const { many, ...rest } = part;
    return {
      ...rest,
      ...(many && !own ? { many } : {}),
      ...(references ? { references } : {}),
      ...(part.parts ? { parts: boundParts(part.parts, bind) } : {})
    };
  });
}
