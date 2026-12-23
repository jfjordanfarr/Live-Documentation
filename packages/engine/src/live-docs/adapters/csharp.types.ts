/**
 * How C# writes a type, read from the syntax: the names a type holds, each with the qualifier and type arguments it is
 * written with so that it can be bound as the compiler would bind it, a type reduced to names and shape for the scan,
 * and the parameters of a declaration.
 */
import { reducedParameterList, UNSPELLED_TYPE } from "../address";
import type { TypeReference } from "../core";
import type { SyntaxNode } from "./treeSitter";

/** Names that appear in nearly every file and would only clutter the Parameters and Returns lines. */
const FRAMEWORK_TYPES = new Set([
  "object", "Object", "string", "String", "int", "Int32", "Int64", "long", "short", "Int16", "uint", "ulong", "ushort",
  "float", "Single", "double", "Double", "decimal", "Decimal", "bool", "Boolean", "byte", "Byte", "sbyte", "SByte",
  "char", "Char", "void", "Void", "dynamic", "var",
  "ValueType", "Enum", "Array", "Delegate", "MulticastDelegate", "Type", "Exception",
  "IDisposable", "IAsyncDisposable", "IEnumerable", "IEnumerator", "IComparable", "IEquatable", "ICloneable", "IFormattable", "IConvertible",
  "Task", "ValueTask", "Nullable", "List", "IList", "ICollection", "IReadOnlyList", "IReadOnlyCollection",
  "Dictionary", "IDictionary", "IReadOnlyDictionary", "HashSet", "ISet", "Func", "Action", "EventHandler", "EventArgs",
  "DateTime", "DateTimeOffset", "TimeSpan", "Guid", "Uri", "CancellationToken", "Stream"
]);

/** The modifiers a declaration is written with (`public`, `static`). */
export function modifiersOf(node: SyntaxNode): Set<string> {
  return new Set(node.children.filter((child) => child.type === "modifier").map((child) => child.text));
}

/** The number of type arguments a generic name writes: `X<T>` 1, `X<,>` and `X<A, B>` 2; 0 for a plain name. */
export function typeArgumentCount(node: SyntaxNode): number {
  const list = node.namedChildren.find((child) => child.type === "type_argument_list");
  return list ? list.children.filter((child) => child.type === ",").length + 1 : 0;
}

/** The type-argument count of each segment of a dotted name, parallel to {@link identifierChain}. */
export function arityChain(node: SyntaxNode | null): number[] | null {
  if (!node) return null;
  switch (node.type) {
    case "identifier":
      return [0];
    case "generic_name":
      return [typeArgumentCount(node)];
    case "qualified_name": {
      const qualifier = arityChain(node.childForFieldName("qualifier"));
      const name      = arityChain(node.childForFieldName("name"));
      return qualifier && name ? [...qualifier, ...name] : null;
    }
    case "member_access_expression": {
      const expression = arityChain(node.childForFieldName("expression"));
      const name       = arityChain(node.childForFieldName("name"));
      return expression && name ? [...expression, ...name] : null;
    }
    case "alias_qualified_name":
      return arityChain(node.childForFieldName("name"));
    default:
      return null;
  }
}

/** The identifiers of a dotted name, or null when the expression is not a plain name chain. */
export function identifierChain(node: SyntaxNode | null): string[] | null {
  if (!node) return null;
  switch (node.type) {
    case "identifier":
      return [node.text];
    case "generic_name": {
      const identifier = node.namedChildren.find((child) => child.type === "identifier");
      return identifier ? [identifier.text] : null;
    }
    case "qualified_name": {
      const qualifier = identifierChain(node.childForFieldName("qualifier"));
      const name      = identifierChain(node.childForFieldName("name"));
      return qualifier && name ? [...qualifier, ...name] : null;
    }
    case "member_access_expression": {
      const expression = identifierChain(node.childForFieldName("expression"));
      const name       = identifierChain(node.childForFieldName("name"));
      return expression && name ? [...expression, ...name] : null;
    }
    case "alias_qualified_name":
      return identifierChain(node.childForFieldName("name"));
    default:
      return null;
  }
}

/** The name each type reference is written with, whole, and its type arguments' counts, for the reference to be resolved as the compiler would. */
export const writtenTypeNames = new WeakMap<TypeReference, { chain: string[]; arities?: number[] }>();

/** The simple names referenced by a type node, outermost first, with generic arguments and element types included. */
export function typeReferencesOf(node: SyntaxNode | null, role: TypeReference["role"], parameterName?: string, written?: SyntaxNode): TypeReference[] {
  if (!node) return [];
  const references: TypeReference[] = [];
  const add = (name: string | undefined) => {
    if (name && !FRAMEWORK_TYPES.has(name)) {
      const reference: TypeReference = parameterName ? { name, role, parameterName } : { name, role };
      const whole = written ?? node;
      const chain = identifierChain(whole);
      if (chain) writtenTypeNames.set(reference, { chain, arities: arityChain(whole) ?? undefined });
      references.push(reference);
    }
  };
  switch (node.type) {
    case "identifier":
      add(node.text);
      break;
    case "generic_name": {
      add(node.namedChildren.find((child) => child.type === "identifier")?.text);
      const arguments_ = node.namedChildren.find((child) => child.type === "type_argument_list");
      for (const argument of arguments_?.namedChildren ?? []) {
        references.push(...typeReferencesOf(argument, role, parameterName));
      }
      break;
    }
    case "qualified_name":
    case "alias_qualified_name":
      references.push(...typeReferencesOf(node.childForFieldName("name"), role, parameterName, written ?? node));
      break;
    case "nullable_type":
    case "array_type":
    case "pointer_type":
    case "ref_type":
    case "scoped_type":
      references.push(...typeReferencesOf(node.childForFieldName("type") ?? node.namedChildren[0] ?? null, role, parameterName));
      break;
    case "tuple_type":
      for (const element of node.namedChildren) {
        references.push(...typeReferencesOf(element.childForFieldName("type") ?? element.namedChildren[0] ?? null, role, parameterName));
      }
      break;
    default:
      break;
  }
  return references;
}

/** A parameter as written: its modifiers (`ref`, `out`, `this`, `params`), its type and its name. */
export interface WrittenParameter {
  modifiers: string[];
  type:      SyntaxNode | null;
  name:      string | undefined;
  /** It has a default, so a caller may leave it out. The default is a value and is not read. */
  optional:  boolean;
}

/**
 * A parameter list's parameters. The grammar reads a `params` parameter not as a parameter but as the keyword, its
 * array type and its name, each a child of the list; they are read here as the one parameter they are, so that its
 * type is a use like any other parameter's and its overload is told from another by it.
 */
export function writtenParameters(parameterList: SyntaxNode | null): WrittenParameter[] {
  const parameters: WrittenParameter[] = [];
  let pending: WrittenParameter | undefined;
  for (const child of parameterList?.children ?? []) {
    if (!child) continue;
    if (child.type === "params") pending = { modifiers: ["params"], type: null, name: undefined, optional: true };
    else if (child.type === "parameter") {
      parameters.push({
        modifiers: child.namedChildren.filter((part) => part.type === "modifier").map((part) => part.text),
        type:      child.childForFieldName("type"),
        name:      child.childForFieldName("name")?.text,
        optional:  child.children.some((part) => part.type === "=")
      });
    } else if (pending && child.isNamed) {
      if (pending.type === null) {
        pending.type = child;
        parameters.push(pending);
      } else {
        pending.name = child.text;
        pending = undefined;
      }
    }
  }
  return parameters;
}

/** A generic declaration's type parameters' names, in order: `Box<T, U>` is `T` and `U`. */
export function typeParameterNames(node: SyntaxNode): string[] {
  const list = node.namedChildren.find((child) => child.type === "type_parameter_list");
  return list?.namedChildren.filter((child) => child.type === "type_parameter").map((child) => (child.childForFieldName("name") ?? child.namedChildren.find((part) => part.type === "identifier") ?? child).text) ?? [];
}

/**
 * A type as a row's address may hold it: names and shape, never the text as written. A qualified name is its last
 * segment, so that no namespace, and with it no folder's name, is kept (`Acme.Billing.Invoice` is `Invoice`); a tuple
 * is its elements' types without their names; a function pointer and anything this does not spell is one fixed mark.
 */
export function reducedType(node: SyntaxNode | null): string {
  switch (node?.type) {
    case "identifier":
    case "predefined_type":
      return node.text;
    case "generic_name": {
      const name = node.namedChildren.find((child) => child.type === "identifier")?.text ?? UNSPELLED_TYPE;
      const list = node.namedChildren.find((child) => child.type === "type_argument_list");
      return `${name}<${(list?.namedChildren ?? []).map((argument) => reducedType(argument)).join(",")}>`;
    }
    case "qualified_name":
    case "alias_qualified_name":
      return reducedType(node.childForFieldName("name"));
    case "nullable_type":
      return `${reducedType(node.childForFieldName("type"))}?`;
    case "array_type": {
      const rank = node.childForFieldName("rank")?.text ?? "[]";
      return `${reducedType(node.childForFieldName("type"))}[${",".repeat(rank.split(",").length - 1)}]`;
    }
    case "pointer_type":
      return `${reducedType(node.childForFieldName("type"))}*`;
    case "ref_type":
    case "scoped_type":
      return reducedType(node.childForFieldName("type") ?? node.namedChildren[0] ?? null);
    case "tuple_type":
      return `(${node.namedChildren.map((element) => reducedType(element.childForFieldName("type") ?? element.namedChildren[0] ?? null)).join(",")})`;
    default:
      return UNSPELLED_TYPE;
  }
}

/** The modifiers that make two overloads two: `M(int)` and `M(ref int)` are told apart, `params` and `this` tell nothing apart. */
const OVERLOAD_MODIFIERS: ReadonlySet<string> = new Set(["ref", "out", "in"]);

/**
 * A method's or constructor's parameter list for its row's address: its type parameters' names, then each parameter's
 * reduced type with the modifier that is part of its overload. No parameter's name, default or attribute is read.
 */
export function reducedParameters(parameterList: SyntaxNode, typeParameters: readonly string[]): string | undefined {
  return reducedParameterList(writtenParameters(parameterList).map((parameter) => {
    const modifier = parameter.modifiers.find((word) => OVERLOAD_MODIFIERS.has(word));
    return `${modifier ? `${modifier} ` : ""}${reducedType(parameter.type)}`;
  }), typeParameters);
}

/** A parameter list's parameters as {@link parameterShape} compares them: `ref Calc`, `params Calc[]`. */
export function declaredParameters(parameterList: SyntaxNode): string[] {
  return writtenParameters(parameterList).map((parameter) => [...parameter.modifiers, parameter.type?.text.replace(/\s+/gu, "") ?? ""].join(" "));
}

/** The types a parameter list names, each with the parameter that has it. */
export function parameterReferences(parameterList: SyntaxNode | null): TypeReference[] {
  return writtenParameters(parameterList).flatMap((parameter) => typeReferencesOf(parameter.type, "parameter", parameter.name));
}

/** What a type derives from and what it implements, told apart by the place in the list and an interface's `I`. */
export function baseListReferences(baseList: SyntaxNode, kind: string): TypeReference[] {
  const references: TypeReference[] = [];
  baseList.namedChildren.forEach((entry, index) => {
    const typeNode = entry.type === "primary_constructor_base_type" ? (entry.childForFieldName("type") ?? entry.namedChildren[0] ?? null) : entry;
    const [outer]  = typeReferencesOf(typeNode, "extends");
    if (!outer) return;
    const looksLikeInterface = /^I[A-Z]/u.test(outer.name);
    const role: TypeReference["role"] =
      kind === "interface" ? "extends" : index === 0 && !looksLikeInterface ? "extends" : "implements";
    // The base keeps the name as written, whole and with its type arguments' count, so that it is bound as a parameter
    // written with the same words is: `Other.Ns.A` by its qualifier, `V<T>` apart from a non-generic `V`.
    const reference: TypeReference = { name: outer.name, role };
    const written = writtenTypeNames.get(outer);
    if (written) writtenTypeNames.set(reference, written);
    references.push(reference);
  });
  return references;
}

/** The types a `where` clause asks of a type parameter. */
export function constraintReferences(clause: SyntaxNode): TypeReference[] {
  const references: TypeReference[] = [];
  for (const constraint of clause.namedChildren) {
    if (constraint.type !== "type_parameter_constraint") continue;
    const typeNode = constraint.namedChildren[0];
    if (typeNode) references.push(...typeReferencesOf(typeNode, "generic-constraint"));
  }
  return references;
}
