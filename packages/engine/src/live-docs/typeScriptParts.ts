/**
 * What a TypeScript or JavaScript symbol is made of: the fields of an interface or a class, the values an enumeration
 * or a union can be, the keys of an object, what a function takes and what it gives. So a reader can open a data model
 * and go on into it, down to the last plain type.
 *
 * Read from the syntax alone, as everything here is: a type the source leaves to be inferred has no name in the scan.
 * Names and shapes are kept, values never are; the one text of the source kept is the words a union of literals allows
 * (`"paid" | "refused"`), which are names of choices as an enumeration's members are.
 */

import ts from "typescript";

import { UNSPELLED_TYPE } from "./address";
import type { SymbolPart } from "./coreTypes";
import { extractJsDocDocumentation } from "./jsDoc";
import { listOfType, optionally, paragraph, unionOfParts, unionOfTypes, type PartShape } from "./symbolParts";
import { declares, deduplicateTypeReferences, extractTypeReferencesFromTypeNode, reducedTypeOf, type TypeBindingResolver } from "./typeScriptTypes";

/** The language's own types that hold many of their last argument. */
const HOLDS_MANY = new Set(["Array", "ReadonlyArray", "Set", "ReadonlySet", "WeakSet", "Map", "ReadonlyMap", "WeakMap", "Record", "Iterable", "IterableIterator", "AsyncIterable", "AsyncIterableIterator", "Generator", "AsyncGenerator"]);
/** The language's own types that stand for their first argument: what is waited for, or the same thing with its marks changed. */
const STANDS_FOR = new Set(["Promise", "PromiseLike", "Awaited", "Readonly", "Partial", "Required", "NonNullable"]);

/** What a declaration that can be exported is made of; undefined where there is nothing to list. */
export function partsOfDeclaration(declaration: ts.Node, bindingOf: TypeBindingResolver): SymbolPart[] | undefined {
  const parts = partsOf(declaration, bindingOf);
  return parts.length > 0 ? parts : undefined;
}

function partsOf(declaration: ts.Node, bindingOf: TypeBindingResolver): SymbolPart[] {
  if (ts.isFunctionLike(declaration)) return signatureParts(declaration, bindingOf);
  if (ts.isInterfaceDeclaration(declaration)) return memberParts(declaration.members, bindingOf);
  if (ts.isClassLike(declaration)) return memberParts(declaration.members, bindingOf);
  if (ts.isEnumDeclaration(declaration)) {
    return declaration.members.map((member) => ({ name: memberName(member.name) ?? "", role: "choice" as const, ...summaryOf(member) }));
  }
  if (ts.isTypeAliasDeclaration(declaration)) return whole(shapeOf(declaration.type, bindingOf));
  if (ts.isVariableDeclaration(declaration)) {
    if (declaration.type) return whole(shapeOf(declaration.type, bindingOf));
    return declaration.initializer ? whole(shapeOfValue(declaration.initializer, bindingOf)) : [];
  }
  return [];
}

/** A symbol that is one type: that type's own parts where it is written on the spot, else the one nameless part it is. */
function whole(shape: PartShape): SymbolPart[] {
  if (shape.parts && !shape.many) return shape.parts;
  return shape.type === undefined && !shape.parts && !shape.references ? [] : [{ name: "", ...shape }];
}

// ============================================================================
// Members and signatures
// ============================================================================

/** The members of an interface, a class or an inline type that a user of it can name. */
function memberParts(members: Iterable<ts.TypeElement | ts.ClassElement>, bindingOf: TypeBindingResolver): SymbolPart[] {
  const parts: SymbolPart[] = [];
  const listed = [...members];
  // A class's overloaded method is declared by the signatures above its body; the body's own signature is no one's to call.
  const declaredBySignature = new Set(listed.filter((m) => ts.isMethodDeclaration(m) && !m.body && !isAbstract(m)).map((m) => memberName(m.name)));
  const accessors = new Set<string>();
  for (const member of listed) {
    if (ts.isConstructorDeclaration(member)) {
      // `constructor(readonly path: string)` declares a field of the class.
      for (const parameter of member.parameters) {
        if (!ts.isParameterPropertyDeclaration(parameter, member) || isHidden(parameter) || !ts.isIdentifier(parameter.name)) continue;
        parts.push({ name: parameter.name.text, ...optionally(parameter.questionToken !== undefined, shapeOf(parameter.type, bindingOf)), ...summaryOf(parameter) });
      }
      continue;
    }
    if (isHidden(member)) continue;
    if (ts.isIndexSignatureDeclaration(member)) {
      const key = member.parameters[0]?.name;
      parts.push({ name: `[${key && ts.isIdentifier(key) ? key.text : ""}]`, ...shapeOf(member.type, bindingOf), many: true, ...summaryOf(member) });
      continue;
    }
    if (ts.isCallSignatureDeclaration(member) || ts.isConstructSignatureDeclaration(member)) {
      parts.push(doing("", member, bindingOf));
      continue;
    }
    const name = memberName(member.name);
    if (name === undefined) continue;
    if (ts.isMethodSignature(member) || ts.isMethodDeclaration(member)) {
      if (ts.isMethodDeclaration(member) && member.body && declaredBySignature.has(name)) continue;
      parts.push(doing(name, member, bindingOf));
    } else if (ts.isPropertySignature(member) || ts.isPropertyDeclaration(member)) {
      const shape = member.type ? shapeOf(member.type, bindingOf)
        : ts.isPropertyDeclaration(member) && member.initializer ? shapeOfValue(member.initializer, bindingOf) : {};
      parts.push({ name, ...optionally(member.questionToken !== undefined, shape), ...summaryOf(member) });
    } else if (ts.isAccessor(member)) {
      if (accessors.has(name)) continue;
      accessors.add(name);
      parts.push({ name, ...shapeOf(ts.isGetAccessor(member) ? member.type : member.parameters[0]?.type, bindingOf), ...summaryOf(member) });
    }
  }
  return parts;
}

function doing(name: string, member: ts.SignatureDeclaration, bindingOf: TypeBindingResolver): SymbolPart {
  const parts = signatureParts(member, bindingOf);
  return { name, role: "does", ...(parts.length > 0 ? { parts } : {}), ...summaryOf(member) };
}

/** What a function takes, in order, and what it gives where it says it gives something. */
function signatureParts(signature: ts.SignatureDeclaration, bindingOf: TypeBindingResolver): SymbolPart[] {
  const documentation = extractJsDocDocumentation(signature);
  const parts: SymbolPart[] = [];
  for (const parameter of signature.parameters) {
    const name = boundName(parameter.name);
    // A declared `this` is what the function is called on, not something it is given.
    if (name === "this") continue;
    const words = documentation?.parameters?.find((entry) => entry.name === name)?.description;
    parts.push({
      name,
      role: "takes",
      ...optionally(parameter.questionToken !== undefined || parameter.initializer !== undefined, parameter.type ? shapeOf(parameter.type, bindingOf) : {}),
      ...paragraph(words)
    });
  }
  const given = signature.type && !ts.isTypePredicateNode(signature.type) ? shapeOf(signature.type, bindingOf) : signature.type ? { type: "boolean" } : undefined;
  if (given && given.type !== "void" && given.type !== "Promise<void>") parts.push({ name: "", role: "gives", ...given, ...paragraph(documentation?.returns) });
  return parts;
}

// ============================================================================
// Types
// ============================================================================

function shapeOf(typeNode: ts.TypeNode | undefined, bindingOf: TypeBindingResolver): PartShape {
  if (!typeNode) return {};
  const node = bare(typeNode);
  if (ts.isUnionTypeNode(node)) {
    const members = node.types.filter((member) => !isNothing(member));
    const optional = members.length < node.types.length;
    if (members.length === 1) return optionally(optional, shapeOf(members[0], bindingOf));
    if (members.length === 0) return typed(node);
    return optionally(optional, {
      ...spelled([...new Set(members.map((member) => reducedTypeOf(member)))].join("|")),
      parts: members.map((member) => choiceOf(member, bindingOf))
    });
  }
  const many = heldMany(node, bindingOf);
  if (many) {
    // The type says the whole of what is held (`Map<string,Order>`); what stands under it is one of them.
    const each = shapeOf(many, bindingOf);
    return { ...typed(node), many: true, ...(each.parts ? { parts: each.parts } : linked(node, bindingOf)) };
  }
  const inner = stoodFor(node, bindingOf);
  if (inner) {
    const each = shapeOf(inner, bindingOf);
    return { ...each, ...typed(node) };
  }
  if (ts.isTypeLiteralNode(node)) return { ...typed(node), parts: memberParts(node.members, bindingOf) };
  if (ts.isIntersectionTypeNode(node)) {
    // Everything each of them holds: an inline type's fields, and a named type whole, by its name.
    return { ...typed(node), parts: node.types.flatMap((member) => whole(shapeOf(member, bindingOf))) };
  }
  if (ts.isFunctionTypeNode(node) || ts.isConstructorTypeNode(node)) return { ...typed(node), parts: signatureParts(node, bindingOf) };
  if (ts.isTupleTypeNode(node)) {
    return {
      ...typed(node),
      parts: node.elements.map((element) => ts.isNamedTupleMember(element)
        ? { name: element.name.text, ...optionally(element.questionToken !== undefined, shapeOf(element.type, bindingOf)) }
        : { name: "", ...shapeOf(element, bindingOf) })
    };
  }
  if (ts.isMappedTypeNode(node)) return { ...typed(node), many: true, ...linked(node, bindingOf) };
  return { ...typed(node), ...linked(node, bindingOf) };
}

/** One of the things a union can be: the literal's own word, or a type. */
function choiceOf(member: ts.TypeNode, bindingOf: TypeBindingResolver): SymbolPart {
  const node = bare(member);
  if (ts.isLiteralTypeNode(node)) {
    const literal = node.literal;
    if (ts.isStringLiteralLike(literal) || ts.isNumericLiteral(literal)) return { name: literal.text, role: "choice" };
    if (ts.isPrefixUnaryExpression(literal) && ts.isNumericLiteral(literal.operand)) return { name: `-${literal.operand.text}`, role: "choice" };
    if (literal.kind === ts.SyntaxKind.TrueKeyword || literal.kind === ts.SyntaxKind.FalseKeyword) return { name: literal.kind === ts.SyntaxKind.TrueKeyword ? "true" : "false", role: "choice" };
  }
  return { name: "", role: "choice", ...shapeOf(node, bindingOf) };
}

/** What a type that holds many holds: an array's element, a set's, a dictionary's value. */
function heldMany(node: ts.TypeNode, bindingOf: TypeBindingResolver): ts.TypeNode | undefined {
  if (ts.isArrayTypeNode(node)) return node.elementType;
  return argumentOf(node, HOLDS_MANY, bindingOf, -1);
}

function stoodFor(node: ts.TypeNode, bindingOf: TypeBindingResolver): ts.TypeNode | undefined {
  return argumentOf(node, STANDS_FOR, bindingOf, 0);
}

function argumentOf(node: ts.TypeNode, names: ReadonlySet<string>, bindingOf: TypeBindingResolver, at: number): ts.TypeNode | undefined {
  if (!ts.isTypeReferenceNode(node) || !ts.isIdentifier(node.typeName) || !names.has(node.typeName.text)) return undefined;
  if (declares(bindingOf(node, node.typeName.text))) return undefined;
  return node.typeArguments?.at(at);
}

/** A type without its brackets and its `readonly`. */
function bare(node: ts.TypeNode): ts.TypeNode {
  let inner = node;
  while (ts.isParenthesizedTypeNode(inner) || (ts.isTypeOperatorNode(inner) && inner.operator === ts.SyntaxKind.ReadonlyKeyword)) inner = inner.type;
  return inner;
}

function isNothing(node: ts.TypeNode): boolean {
  return node.kind === ts.SyntaxKind.UndefinedKeyword || node.kind === ts.SyntaxKind.VoidKeyword
    || (ts.isLiteralTypeNode(node) && node.literal.kind === ts.SyntaxKind.NullKeyword);
}

function typed(node: ts.TypeNode): PartShape {
  return spelled(reducedTypeOf(node));
}

function spelled(type: string): PartShape {
  return type === UNSPELLED_TYPE ? {} : { type };
}

function linked(node: ts.TypeNode, bindingOf: TypeBindingResolver): PartShape {
  const references = deduplicateTypeReferences(extractTypeReferencesFromTypeNode(node, "property", bindingOf));
  return references.length > 0 ? { references } : {};
}

// ============================================================================
// Values: what an object says of its own shape where no type is written
// ============================================================================

function shapeOfValue(value: ts.Expression, bindingOf: TypeBindingResolver): PartShape {
  if (ts.isParenthesizedExpression(value) || ts.isNonNullExpression(value)) return shapeOfValue(value.expression, bindingOf);
  if (ts.isAsExpression(value) || ts.isTypeAssertionExpression(value) || ts.isSatisfiesExpression(value)) {
    const isConst = ts.isTypeReferenceNode(value.type) && ts.isIdentifier(value.type.typeName) && value.type.typeName.text === "const";
    return isConst ? shapeOfValue(value.expression, bindingOf) : shapeOf(value.type, bindingOf);
  }
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return { type: "function", parts: signatureParts(value, bindingOf) };
  if (ts.isClassExpression(value)) return { parts: memberParts(value.members, bindingOf) };
  if (ts.isObjectLiteralExpression(value)) return { type: "{}", parts: propertyParts(value, bindingOf) };
  if (ts.isArrayLiteralExpression(value)) return arrayShape(value, bindingOf);
  if (ts.isStringLiteralLike(value) || ts.isTemplateExpression(value)) return { type: "string" };
  if (ts.isNumericLiteral(value) || (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand))) return { type: "number" };
  if (ts.isBigIntLiteral(value)) return { type: "bigint" };
  if (value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword) return { type: "boolean" };
  if (ts.isRegularExpressionLiteral(value)) return { type: "RegExp" };
  // `Object.freeze({ … })` is the object it freezes.
  if (ts.isCallExpression(value) && value.arguments.length === 1 && ts.isPropertyAccessExpression(value.expression) && ts.isIdentifier(value.expression.expression)
    && value.expression.expression.text === "Object" && value.expression.name.text === "freeze") return shapeOfValue(value.arguments[0], bindingOf);
  if (ts.isNewExpression(value) && ts.isIdentifier(value.expression)) return shapeOfMade(value, value.expression, bindingOf);
  return {};
}

/** `new Map<string, Order>()` and `new Ledger()` name their type as a written type does. */
function shapeOfMade(value: ts.NewExpression, name: ts.Identifier, bindingOf: TypeBindingResolver): PartShape {
  const args = value.typeArguments;
  const type = `${name.text}${args?.length ? `<${args.map((argument) => reducedTypeOf(argument)).join(",")}>` : ""}`;
  const binding = bindingOf(value, name.text);
  if (!declares(binding)) {
    const many = HOLDS_MANY.has(name.text);
    const each = many ? args?.at(-1) : undefined;
    const held = each ? shapeOf(each, bindingOf) : undefined;
    return { type, ...(many ? { many } : {}), ...(held?.parts ? { parts: held.parts } : held?.references ? { references: held.references } : {}) };
  }
  return { type, references: [{ name: name.text, role: "property", ...(binding ? { binding } : {}) }] };
}

function propertyParts(object: ts.ObjectLiteralExpression, bindingOf: TypeBindingResolver): SymbolPart[] {
  const parts: SymbolPart[] = [];
  for (const property of object.properties) {
    if (ts.isSpreadAssignment(property)) {
      // Everything another object holds is in this one too, and only its name says so.
      parts.push({ name: `...${ts.isIdentifier(property.expression) ? property.expression.text : ""}` });
      continue;
    }
    const name = memberName(property.name);
    if (name === undefined) continue;
    if (ts.isMethodDeclaration(property)) parts.push(doing(name, property, bindingOf));
    else if (ts.isPropertyAssignment(property)) {
      const shape = shapeOfValue(property.initializer, bindingOf);
      parts.push(shape.type === "function" ? { name, role: "does", ...(shape.parts?.length ? { parts: shape.parts } : {}), ...summaryOf(property) } : { name, ...shape, ...summaryOf(property) });
    } else if (ts.isGetAccessor(property)) parts.push({ name, ...shapeOf(property.type, bindingOf), ...summaryOf(property) });
    else if (ts.isShorthandPropertyAssignment(property)) parts.push({ name });
  }
  return parts;
}

/** A list written out: the kinds its entries are, where each says its own; for a list of objects, the keys any of them has. */
function arrayShape(array: ts.ArrayLiteralExpression, bindingOf: TypeBindingResolver): PartShape {
  const shapes = array.elements.map((element) => shapeOfValue(element, bindingOf));
  const types = shapes.flatMap((shape) => shape.type ?? []);
  if (types.length === 0 || types.length < shapes.length) return { many: true };
  const parts = unionOfParts(shapes.flatMap((shape) => (shape.type === "{}" ? [shape.parts ?? []] : [])));
  return { type: listOfType(unionOfTypes(types)), many: true, ...(parts.length > 0 ? { parts } : {}) };
}

// ============================================================================
// Names and words
// ============================================================================

function memberName(name: ts.PropertyName | undefined): string | undefined {
  if (!name || ts.isPrivateIdentifier(name)) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) return name.text;
  // `[Symbol.iterator]` and `[KEYS.name]` are named by what stands in the brackets where that is a name.
  if (ts.isComputedPropertyName(name)) {
    if (ts.isStringLiteralLike(name.expression)) return name.expression.text;
    if (ts.isIdentifier(name.expression)) return `[${name.expression.text}]`;
    if (ts.isPropertyAccessExpression(name.expression) && ts.isIdentifier(name.expression.expression)) return `[${name.expression.expression.text}.${name.expression.name.text}]`;
  }
  return undefined;
}

/** An argument's name; one taken apart where it is received is the names it is taken apart into, never their defaults. */
function boundName(name: ts.BindingName): string {
  if (ts.isIdentifier(name)) return name.text;
  const names = (name.elements as ts.NodeArray<ts.ArrayBindingElement>).flatMap((element) => ts.isBindingElement(element) ? [boundName(element.name)] : []);
  return ts.isObjectBindingPattern(name) ? `{ ${names.join(", ")} }` : `[${names.join(", ")}]`;
}

/** Whether the source keeps the member to the class itself. */
function isHidden(member: ts.Node): boolean {
  if ((member as ts.NamedDeclaration).name && ts.isPrivateIdentifier((member as ts.NamedDeclaration).name as ts.Node)) return true;
  return ts.canHaveModifiers(member) && (ts.getModifiers(member) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.PrivateKeyword || modifier.kind === ts.SyntaxKind.ProtectedKeyword);
}

function isAbstract(member: ts.Node): boolean {
  return ts.canHaveModifiers(member) && (ts.getModifiers(member) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.AbstractKeyword);
}

function summaryOf(node: ts.Node): Pick<SymbolPart, "summary"> {
  return paragraph(extractJsDocDocumentation(node)?.summary);
}
