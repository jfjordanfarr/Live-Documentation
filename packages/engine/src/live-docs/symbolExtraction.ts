/**
 * Extracts exported declarations (or top-level globals in classic browser
 * scripts) and their signature type references from a parsed TypeScript AST
 * without requiring a full compiler program.
 *
 * Resolves each type reference's lexical binding—type parameters, local
 * declarations, imports, or module globals—so cross-doc links target proven
 * declarations instead of matching unrelated same-name types, and marks
 * `export { ... }` / `export * as Name` entries as re-exports.
 */

import ts from "typescript";

import path from "../tooling/enginePath";
import { reducedParameterList, UNSPELLED_TYPE } from "./address";
import { isClassicScript, scriptGlobals } from "./classicScripts";
import type { PublicSymbolEntry, TypeReference } from "./coreTypes";
import {
  hasExportModifier,
  hasDefaultModifier,
  getNodeLocation,
  resolveExportAssignmentName
} from "./coreUtils";
import { extractJsDocDocumentation } from "./jsDoc";

// ============================================================================
// Script Kind Inference
// ============================================================================

/**
 * Infers the TypeScript ScriptKind from a file extension.
 *
 * @param extension - File extension including the dot (e.g., ".ts", ".tsx")
 * @returns The appropriate ScriptKind for parsing
 */
export function inferScriptKind(extension: string): ts.ScriptKind {
  switch (extension) {
    case ".ts":
    case ".mts":
    case ".cts":
      return ts.ScriptKind.TS;
    case ".tsx":
      return ts.ScriptKind.TSX;
    case ".jsx":
      return ts.ScriptKind.JSX;
    case ".js":
    case ".mjs":
    case ".cjs":
      return ts.ScriptKind.JS;
    default:
      return ts.ScriptKind.Unknown;
  }
}

// ============================================================================
// Symbol Extraction
// ============================================================================

/**
 * Scans a TypeScript source file for exported declarations and captures their metadata.
 *
 * @param sourceFile - Parsed TypeScript source file produced by the compiler host.
 *
 * @returns A location-sorted list of exported symbols suitable for Live Doc rendering.
 */
export function collectExportedSymbols(sourceFile: ts.SourceFile): PublicSymbolEntry[] {
  // A classic script exports nothing; what it offers the page is what it declares at its own level (2026-12-04).
  if (isClassicScript(sourceFile, path.extname(sourceFile.fileName).toLowerCase())) {
    return scriptGlobals(sourceFile).map((global) => ({
      name: global.name,
      kind: global.kind,
      isGlobal: true,
      documentation: extractJsDocDocumentation(global.statement),
      location: global.location
    }));
  }
  const collected: PublicSymbolEntry[] = [];
  const bindingOf = typeBindings(sourceFile);

  const record = (entry: PublicSymbolEntry): void => {
    if (!entry.name) return;
    collected.push(entry);
  };

  for (const statement of sourceFile.statements) {
    if (ts.isExportAssignment(statement)) {
      const name = resolveExportAssignmentName(statement.expression);
      if (!name) continue;
      record({
        name,
        kind: "default",
        isDefault: true,
        location: getNodeLocation(statement, sourceFile)
      });
      continue;
    }

    if (ts.isExportDeclaration(statement)) {
      const exportClause = statement.exportClause;
      if (exportClause && ts.isNamedExports(exportClause)) {
        for (const specifier of exportClause.elements) {
          const exportedName = specifier.name.text;
          // Its own `type` or its statement's, `export type { A }` (2026-11-22; before, only its own was read).
          const typeOnly = specifier.isTypeOnly || statement.isTypeOnly;
          const declarationKind = typeOnly ? "type" : "unknown";
          record({
            name: exportedName,
            kind: declarationKind,
            isTypeOnly: typeOnly,
            isReExport: true,
            ...(exportedName === "default" ? { isDefault: true } : {}),
            location: getNodeLocation(specifier.name, sourceFile)
          });
        }
      } else if (exportClause && ts.isNamespaceExport(exportClause)) {
        record({
          name: exportClause.name.text,
          kind: "namespace",
          isTypeOnly: statement.isTypeOnly,
          isReExport: true,
          location: getNodeLocation(exportClause.name, sourceFile)
        });
      }
      continue;
    }

    if (!hasExportModifier(statement)) {
      continue;
    }

    if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text ?? (hasDefaultModifier(statement) ? "default" : undefined);
      if (!name) continue;
      const typeRefs = deduplicateTypeReferences(collectTypeReferencesFromFunction(statement, bindingOf));
      record({
        name,
        kind: "function",
        isDefault: hasDefaultModifier(statement),
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name ?? statement, sourceFile),
        typeReferences: typeRefs.length > 0 ? typeRefs : undefined,
        reducedParameters: reducedParameterList(reducedParametersOf(statement.parameters), typeParameterNamesOf(statement))
      });
      continue;
    }

    if (ts.isClassDeclaration(statement)) {
      const name = statement.name?.text ?? (hasDefaultModifier(statement) ? "default" : undefined);
      if (!name) continue;
      const typeRefs = deduplicateTypeReferences(collectTypeReferencesFromClass(statement, bindingOf));
      record({
        name,
        kind: "class",
        isDefault: hasDefaultModifier(statement),
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name ?? statement, sourceFile),
        typeReferences: typeRefs.length > 0 ? typeRefs : undefined,
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement))
      });
      continue;
    }

    if (ts.isInterfaceDeclaration(statement)) {
      const typeRefs = deduplicateTypeReferences(collectTypeReferencesFromInterface(statement, bindingOf));
      record({
        name: statement.name.text,
        kind: "interface",
        ...(hasDefaultModifier(statement) ? { isDefault: true } : {}),
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name, sourceFile),
        typeReferences: typeRefs.length > 0 ? typeRefs : undefined,
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement))
      });
      continue;
    }

    if (ts.isTypeAliasDeclaration(statement)) {
      const typeRefs = deduplicateTypeReferences(collectTypeReferencesFromTypeAlias(statement, bindingOf));
      record({
        name: statement.name.text,
        kind: "type",
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name, sourceFile),
        typeReferences: typeRefs.length > 0 ? typeRefs : undefined,
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement))
      });
      continue;
    }

    if (ts.isEnumDeclaration(statement)) {
      record({
        name: statement.name.text,
        kind: "enum",
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name, sourceFile)
      });
      continue;
    }

    if (ts.isModuleDeclaration(statement)) {
      record({
        name: statement.name.getText(sourceFile),
        kind: "namespace",
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name, sourceFile)
      });
      continue;
    }

    if (ts.isVariableStatement(statement)) {
      const kind = inferVariableKind(statement);
      for (const declaration of statement.declarationList.declarations) {
        const names = collectBindingNames(declaration.name);
        const typeRefs = deduplicateTypeReferences(collectTypeReferencesFromVariable(declaration, bindingOf));
        for (const name of names) {
          record({
            name,
            kind,
            documentation: extractJsDocDocumentation(statement),
            location: getNodeLocation(declaration.name, sourceFile),
            typeReferences: typeRefs.length > 0 ? typeRefs : undefined
          });
        }
      }
      continue;
    }
  }

  return collected;
}

type TypeBindingResolver = (node: ts.Node, name: string) => TypeReference["binding"];

/**
 * Whether a binding names a declaration the file reaches (a type parameter, its own, an import): such a name is kept
 * whatever the language also supplies under it. A global's is the language's or an ambient declaration's, which the
 * list of primitive and built-in names stands for, as for a name of unknown binding.
 */
function declares(binding: TypeReference["binding"]): boolean {
  return binding !== undefined && binding.kind !== "global";
}

/** Read import identities once; lexical type parameters shadow them at each individual reference. */
function typeBindings(sourceFile: ts.SourceFile): TypeBindingResolver {
  const imports = new Map<string, { specifier: string; exportedName: string }>();
  const local = new Set<string>();
  let isModule = false;
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) || ts.isImportEqualsDeclaration(statement) || ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)
      || (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))) isModule = true;
    if ((ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement)) && statement.name) local.add(statement.name.text);
    if (ts.isModuleDeclaration(statement) && ts.isIdentifier(statement.name)) local.add(statement.name.text);
    if (ts.isImportEqualsDeclaration(statement)) local.add(statement.name.text);
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) || !statement.importClause) continue;
    const specifier = statement.moduleSpecifier.text, clause = statement.importClause;
    if (clause.name) imports.set(clause.name.text, { specifier, exportedName: "default" });
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) imports.set(bindings.name.text, { specifier, exportedName: "*" });
    else if (bindings && ts.isNamedImports(bindings)) for (const entry of bindings.elements) {
      imports.set(entry.name.text, { specifier, exportedName: entry.propertyName?.text ?? entry.name.text });
    }
  }
  return (node, name) => {
    const [root, ...tail] = name.split(".");
    // A class's `extends` expression is a value, where its own type parameters are not in scope (the review of 2026-12-04).
    const heritageValue = node.parent !== undefined && ts.isExpressionWithTypeArguments(node.parent) && node.parent.expression === node;
    let child = node;
    for (let scope: ts.Node | undefined = node; scope; child = scope, scope = scope.parent) {
      const parameters = heritageValue && ts.isClassLike(scope) ? undefined : (scope as ts.Node & { typeParameters?: readonly ts.TypeParameterDeclaration[] }).typeParameters;
      if (parameters?.some(parameter => parameter.name.text === root)
        || ts.isMappedTypeNode(scope) && scope.typeParameter.name.text === root) return { kind: "bound" };
      // An inferred name is bound in the true branch of its conditional, not in the false branch.
      if (ts.isConditionalTypeNode(scope) && child === scope.trueType) {
        let inferred = false;
        const visit = (part: ts.Node): void => {
          if (ts.isConditionalTypeNode(part)) return; // Its inference belongs to its own true branch.
          if (ts.isInferTypeNode(part) && part.typeParameter.name.text === root) inferred = true;
          if (!inferred) ts.forEachChild(part, visit);
        };
        visit(scope.extendsType);
        if (inferred) return { kind: "bound" };
      }
    }
    // Declared by the file itself, exported or not: it is that declaration, whatever other files name the same
    // (2026-12-04; before, an unexported local type was linked to a namesake another file exports). It wins over an
    // import of the same name, which can then bring only a value (`import { Order }` beside `type Order = …`).
    if (local.has(root)) return { kind: "local" };
    const imported = imports.get(root);
    if (!imported) {
      // In a module, a name neither imported nor declared here is a global the language or an ambient declaration
      // gives, never another module's export, which only an import brings into reach.
      return isModule ? { kind: "global" } : undefined;
    }
    const exportedName = imported.exportedName === "*" ? tail.join(".") || "*" : [imported.exportedName, ...tail].join(".");
    return { kind: "import", specifier: imported.specifier, exportedName };
  };
}

// ============================================================================
// Variable & Binding Helpers
// ============================================================================

function inferVariableKind(statement: ts.VariableStatement): string {
  const flags = ts.getCombinedNodeFlags(statement.declarationList);
  if (flags & ts.NodeFlags.Const) return "const";
  if (flags & ts.NodeFlags.Let) return "let";
  return "var";
}

function collectBindingNames(binding: ts.BindingName): string[] {
  const names: string[] = [];
  if (ts.isIdentifier(binding)) {
    names.push(binding.text);
    return names;
  }

  if (ts.isObjectBindingPattern(binding) || ts.isArrayBindingPattern(binding)) {
    for (const element of binding.elements) {
      if (ts.isBindingElement(element)) {
        names.push(...collectBindingNames(element.name));
      }
    }
  }

  return names;
}

// ============================================================================
// Type Reference Extraction
// ============================================================================

/**
 * Primitive and built-in type names that should not generate Live Doc links.
 *
 * @remarks
 * These types are either JavaScript/TypeScript primitives or globally available
 * types that are not defined in user code. Linking to them would not provide
 * useful navigation in the Live Documentation system.
 */
const PRIMITIVE_TYPE_NAMES = new Set([
  // JavaScript primitives
  "string",
  "number",
  "boolean",
  "symbol",
  "bigint",
  "undefined",
  "null",
  "void",
  "never",
  "unknown",
  "any",
  "object",
  // Common built-in types
  "Object",
  "String",
  "Number",
  "Boolean",
  "Symbol",
  "BigInt",
  "Function",
  "Array",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "Promise",
  "Date",
  "RegExp",
  "Error",
  "TypeError",
  "RangeError",
  "SyntaxError",
  "ReferenceError",
  "EvalError",
  "URIError",
  "JSON",
  "Math",
  "Intl",
  "ArrayBuffer",
  "SharedArrayBuffer",
  "DataView",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
  // TypeScript utility types
  "Partial",
  "Required",
  "Readonly",
  "Record",
  "Pick",
  "Omit",
  "Exclude",
  "Extract",
  "NonNullable",
  "Parameters",
  "ConstructorParameters",
  "ReturnType",
  "InstanceType",
  "ThisParameterType",
  "OmitThisParameter",
  "ThisType",
  "Awaited",
  "Uppercase",
  "Lowercase",
  "Capitalize",
  "Uncapitalize",
  // Node.js globals
  "Buffer",
  "Console",
  "NodeJS",
  // DOM types (commonly used but external)
  "HTMLElement",
  "Element",
  "Document",
  "Window",
  "Event",
  "EventTarget",
  "Node"
]);

/**
 * Extracts type references from a TypeScript AST node representing a type.
 *
 * @remarks
 * This function recursively traverses type nodes to extract all referenced type names,
 * handling unions, intersections, arrays, generics, and qualified names. Primitive types
 * are filtered out since they cannot be linked to Live Documentation.
 *
 * @param typeNode - The TypeScript type node to analyze.
 * @param role - The semantic role of this type in the parent symbol's signature.
 * @param options - Additional context for the extraction.
 *
 * @returns An array of type references found in the type node.
 *
 * @see TypeReference
 * @see collectTypeReferencesFromDeclaration
 */
function extractTypeReferencesFromTypeNode(
  typeNode: ts.TypeNode | undefined,
  role: TypeReference["role"],
  bindingOf: TypeBindingResolver,
  options?: {
    parameterName?: string;
    argumentIndex?: number;
    isUnionMember?: boolean;
    isIntersectionMember?: boolean;
    isArrayElement?: boolean;
    isPromiseResolution?: boolean;
  }
): TypeReference[] {
  if (!typeNode) {
    return [];
  }

  const references: TypeReference[] = [];

  // Handle union types: Widget | Error | null
  if (ts.isUnionTypeNode(typeNode)) {
    for (const member of typeNode.types) {
      references.push(
        ...extractTypeReferencesFromTypeNode(member, role, bindingOf, {
          ...options,
          isUnionMember: true
        })
      );
    }
    return references;
  }

  // Handle intersection types: Widget & Serializable
  if (ts.isIntersectionTypeNode(typeNode)) {
    for (const member of typeNode.types) {
      references.push(
        ...extractTypeReferencesFromTypeNode(member, role, bindingOf, {
          ...options,
          isIntersectionMember: true
        })
      );
    }
    return references;
  }

  // Handle array types: Widget[]
  if (ts.isArrayTypeNode(typeNode)) {
    references.push(
      ...extractTypeReferencesFromTypeNode(typeNode.elementType, role, bindingOf, {
        ...options,
        isArrayElement: true
      })
    );
    return references;
  }

  // Handle parenthesized types: (Widget | Error)
  if (ts.isParenthesizedTypeNode(typeNode)) {
    references.push(...extractTypeReferencesFromTypeNode(typeNode.type, role, bindingOf, options));
    return references;
  }

  // Handle type references: Widget, Promise<Widget>, Map<string, Widget>
  if (ts.isTypeReferenceNode(typeNode)) {
    const typeName = typeNode.typeName;
    let name: string;

    if (ts.isIdentifier(typeName)) {
      name = typeName.text;
    } else if (ts.isQualifiedName(typeName)) {
      // Handle qualified names like Namespace.Type
      name = getQualifiedNameText(typeName);
    } else {
      return references;
    }

    const binding = bindingOf(typeNode, name);
    // A known binding takes precedence over names usually supplied by the language.
    if (declares(binding) || !PRIMITIVE_TYPE_NAMES.has(name)) {
      // Special handling for Promise<T> - extract the resolution type
      if (!declares(binding) && name === "Promise" && typeNode.typeArguments && typeNode.typeArguments.length > 0) {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeNode.typeArguments[0], role, bindingOf, {
            ...options,
            isPromiseResolution: true
          })
        );
      } else {
        references.push({
          name,
          role,
          ...(binding ? { binding } : {}),
          ...options
        });
      }
    }

    // Process type arguments for generics: Map<K, V>, Array<T>, etc.
    if (typeNode.typeArguments) {
      typeNode.typeArguments.forEach((typeArg, index) => {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeArg, "type-argument", bindingOf, {
            argumentIndex: index
          })
        );
      });
    }

    return references;
  }

  // Handle tuple types: [Widget, Error]
  if (ts.isTupleTypeNode(typeNode)) {
    typeNode.elements.forEach((element, index) => {
      const elementNode = ts.isNamedTupleMember(element) ? element.type : element;
      references.push(
        ...extractTypeReferencesFromTypeNode(elementNode, "type-argument", bindingOf, {
          argumentIndex: index
        })
      );
    });
    return references;
  }

  // Handle function types: (widget: Widget) => Result
  if (ts.isFunctionTypeNode(typeNode)) {
    // Extract parameter types
    for (const param of typeNode.parameters) {
      if (param.type) {
        const paramName = ts.isIdentifier(param.name) ? param.name.text : undefined;
        references.push(
          ...extractTypeReferencesFromTypeNode(param.type, "parameter", bindingOf, {
            parameterName: paramName
          })
        );
      }
    }
    // Extract return type
    if (typeNode.type) {
      references.push(...extractTypeReferencesFromTypeNode(typeNode.type, "return", bindingOf));
    }
    return references;
  }

  // Handle type literals: { prop: Widget }
  if (ts.isTypeLiteralNode(typeNode)) {
    for (const member of typeNode.members) {
      if (ts.isPropertySignature(member) && member.type) {
        references.push(...extractTypeReferencesFromTypeNode(member.type, "property", bindingOf));
      }
    }
    return references;
  }

  // Handle conditional types: T extends Widget ? A : B
  if (ts.isConditionalTypeNode(typeNode)) {
    references.push(
      ...extractTypeReferencesFromTypeNode(typeNode.checkType, "generic-constraint", bindingOf)
    );
    references.push(
      ...extractTypeReferencesFromTypeNode(typeNode.extendsType, "generic-constraint", bindingOf)
    );
    references.push(...extractTypeReferencesFromTypeNode(typeNode.trueType, role, bindingOf));
    references.push(...extractTypeReferencesFromTypeNode(typeNode.falseType, role, bindingOf));
    return references;
  }

  // Handle indexed access types: Widget["property"]
  if (ts.isIndexedAccessTypeNode(typeNode)) {
    references.push(...extractTypeReferencesFromTypeNode(typeNode.objectType, role, bindingOf));
    return references;
  }

  // Handle mapped types: { [K in keyof Widget]: ... }
  if (ts.isMappedTypeNode(typeNode)) {
    if (typeNode.type) {
      references.push(...extractTypeReferencesFromTypeNode(typeNode.type, "property", bindingOf));
    }
    return references;
  }

  return references;
}

/**
 * Gets the full text representation of a qualified name (e.g., "Namespace.Type").
 */
function getQualifiedNameText(qualifiedName: ts.QualifiedName): string {
  const parts: string[] = [];
  let current: ts.EntityName = qualifiedName;

  while (ts.isQualifiedName(current)) {
    parts.unshift(current.right.text);
    current = current.left;
  }

  if (ts.isIdentifier(current)) {
    parts.unshift(current.text);
  }

  return parts.join(".");
}

// ============================================================================
// Reduced parameter lists
// ============================================================================

/** The names of a declaration's own type parameters, in order. */
function typeParameterNamesOf(declaration: { typeParameters?: ts.NodeArray<ts.TypeParameterDeclaration> }): string[] {
  return (declaration.typeParameters ?? []).map((parameter) => parameter.name.text);
}

/**
 * Each parameter's type as a row's address may hold it: {@link reducedTypeOf}, with `...` before a rest parameter and
 * `?` after one that may be left out. A parameter with no declared type is one fixed mark, so a JavaScript function
 * is told from another of its name by how many parameters it takes and nothing more. A parameter's name, its default
 * value and its decorators are never read; a declared `this` is no parameter.
 */
function reducedParametersOf(parameters: ts.NodeArray<ts.ParameterDeclaration>): string[] {
  return parameters
    .filter((parameter) => !(ts.isIdentifier(parameter.name) && parameter.name.text === "this"))
    .map((parameter) => `${parameter.dotDotDotToken ? "..." : ""}${reducedTypeOf(parameter.type)}${parameter.questionToken || parameter.initializer ? "?" : ""}`);
}

const KEYWORD_TYPES: ReadonlyMap<ts.SyntaxKind, string> = new Map([
  [ts.SyntaxKind.AnyKeyword, "any"], [ts.SyntaxKind.UnknownKeyword, "unknown"], [ts.SyntaxKind.NumberKeyword, "number"],
  [ts.SyntaxKind.BigIntKeyword, "bigint"], [ts.SyntaxKind.ObjectKeyword, "object"], [ts.SyntaxKind.BooleanKeyword, "boolean"],
  [ts.SyntaxKind.StringKeyword, "string"], [ts.SyntaxKind.SymbolKeyword, "symbol"], [ts.SyntaxKind.VoidKeyword, "void"],
  [ts.SyntaxKind.UndefinedKeyword, "undefined"], [ts.SyntaxKind.NeverKeyword, "never"]
]);

/** The last name of a dotted type name: `Models.Record` is `Record`. */
function lastNameOf(name: ts.EntityName): string {
  return ts.isIdentifier(name) ? name.text : name.right.text;
}

/**
 * A type as a row's address may hold it: names and shape, never the text as written (the security review of
 * 2026-12-16, section 4, measured on `import("../zzleftout/CanaryLambda").DeclaredLambda`, a literal type, an inline
 * member and a default value, none of which a scan held before).
 *
 * - A named type is the last segment of its name with its type arguments; an `import("…")` type is the name after it
 *   and never the module it names.
 * - A literal is its base type (`"internal-eu-prod"` is `string`); a template literal is `string`.
 * - An inline object type, of whatever members, is `{}`; a function type is `function`.
 * - Arrays, tuples, unions and intersections keep their shape; `readonly` is not shape.
 * - Anything else (a `typeof`, a `keyof`, an indexed or conditional type) is the one mark for a type not spelled.
 */
function reducedTypeOf(node: ts.TypeNode | undefined): string {
  if (!node) return UNSPELLED_TYPE;
  const keyword = KEYWORD_TYPES.get(node.kind);
  if (keyword) return keyword;
  // A union, intersection or function standing as an element keeps its parentheses, so `(A|B)[]` is not `A|B[]`.
  const element = (inner: ts.TypeNode): string => {
    const reduced = reducedTypeOf(inner);
    const bare = ts.isParenthesizedTypeNode(inner) ? inner.type : inner;
    return ts.isUnionTypeNode(bare) || ts.isIntersectionTypeNode(bare) ? `(${reduced})` : reduced;
  };
  if (ts.isTypeReferenceNode(node)) {
    const args = node.typeArguments?.length ? `<${node.typeArguments.map((argument) => reducedTypeOf(argument)).join(",")}>` : "";
    return `${lastNameOf(node.typeName)}${args}`;
  }
  if (ts.isImportTypeNode(node)) {
    const args = node.typeArguments?.length ? `<${node.typeArguments.map((argument) => reducedTypeOf(argument)).join(",")}>` : "";
    return node.qualifier ? `${lastNameOf(node.qualifier)}${args}` : UNSPELLED_TYPE;
  }
  if (ts.isArrayTypeNode(node)) return `${element(node.elementType)}[]`;
  if (ts.isParenthesizedTypeNode(node)) return reducedTypeOf(node.type);
  if (ts.isUnionTypeNode(node)) return [...new Set(node.types.map((part) => reducedTypeOf(part)))].join("|");
  if (ts.isIntersectionTypeNode(node)) return [...new Set(node.types.map((part) => reducedTypeOf(part)))].join("&");
  if (ts.isTupleTypeNode(node)) return `[${node.elements.map((part) => reducedTypeOf(part)).join(",")}]`;
  if (ts.isNamedTupleMember(node)) return `${node.dotDotDotToken ? "..." : ""}${reducedTypeOf(node.type)}${node.questionToken ? "?" : ""}`;
  if (ts.isOptionalTypeNode(node)) return `${element(node.type)}?`;
  if (ts.isRestTypeNode(node)) return `...${reducedTypeOf(node.type)}`;
  if (ts.isLiteralTypeNode(node)) {
    switch (node.literal.kind) {
      case ts.SyntaxKind.StringLiteral:
      case ts.SyntaxKind.NoSubstitutionTemplateLiteral: return "string";
      case ts.SyntaxKind.NumericLiteral:
      case ts.SyntaxKind.PrefixUnaryExpression: return "number";
      case ts.SyntaxKind.BigIntLiteral: return "bigint";
      case ts.SyntaxKind.TrueKeyword:
      case ts.SyntaxKind.FalseKeyword: return "boolean";
      case ts.SyntaxKind.NullKeyword: return "null";
      default: return UNSPELLED_TYPE;
    }
  }
  if (ts.isTemplateLiteralTypeNode(node)) return "string";
  if (ts.isTypeLiteralNode(node) || ts.isMappedTypeNode(node)) return "{}";
  if (ts.isFunctionTypeNode(node) || ts.isConstructorTypeNode(node)) return "function";
  if (ts.isTypeOperatorNode(node)) {
    if (node.operator === ts.SyntaxKind.ReadonlyKeyword) return reducedTypeOf(node.type);
    return node.operator === ts.SyntaxKind.UniqueKeyword ? "symbol" : UNSPELLED_TYPE;
  }
  return UNSPELLED_TYPE;
}

/**
 * Extracts type references from a function declaration's signature.
 *
 * @param declaration - The function declaration to analyze.
 * @returns An array of type references from parameters and return type.
 */
function collectTypeReferencesFromFunction(
  declaration: ts.FunctionDeclaration | ts.MethodDeclaration | ts.ArrowFunction,
  bindingOf: TypeBindingResolver
): TypeReference[] {
  const references: TypeReference[] = [];

  // Extract type parameters constraints: <T extends Widget>
  if (declaration.typeParameters) {
    for (const typeParam of declaration.typeParameters) {
      if (typeParam.constraint) {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeParam.constraint, "generic-constraint", bindingOf)
        );
      }
    }
  }

  // Extract parameter types
  for (const param of declaration.parameters) {
    if (param.type) {
      const paramName = ts.isIdentifier(param.name) ? param.name.text : undefined;
      references.push(
        ...extractTypeReferencesFromTypeNode(param.type, "parameter", bindingOf, {
          parameterName: paramName
        })
      );
    }
  }

  // Extract return type
  if (declaration.type) {
    references.push(...extractTypeReferencesFromTypeNode(declaration.type, "return", bindingOf));
  }

  return references;
}

/**
 * Extracts type references from a class declaration's heritage clauses and members.
 *
 * @param declaration - The class declaration to analyze.
 * @returns An array of type references from extends, implements, and properties.
 */
function collectTypeReferencesFromClass(declaration: ts.ClassDeclaration, bindingOf: TypeBindingResolver): TypeReference[] {
  const references: TypeReference[] = [];

  // Extract heritage clauses: extends BaseClass, implements Interface
  if (declaration.heritageClauses) {
    for (const clause of declaration.heritageClauses) {
      const role: TypeReference["role"] =
        clause.token === ts.SyntaxKind.ExtendsKeyword ? "extends" : "implements";

      for (const type of clause.types) {
        const typeName = type.expression;
        if (ts.isIdentifier(typeName)) {
          const binding = bindingOf(typeName, typeName.text);
          if (declares(binding) || !PRIMITIVE_TYPE_NAMES.has(typeName.text)) {
            references.push({ name: typeName.text, role, ...(binding ? { binding } : {}) });
          }
        } else if (ts.isPropertyAccessExpression(typeName)) {
          const fullName = typeName.getText();
          const binding = bindingOf(typeName, fullName);
          references.push({ name: fullName, role, ...(binding ? { binding } : {}) });
        }

        // Extract type arguments: extends Base<Widget>
        if (type.typeArguments) {
          type.typeArguments.forEach((typeArg, index) => {
            references.push(
              ...extractTypeReferencesFromTypeNode(typeArg, "type-argument", bindingOf, {
                argumentIndex: index
              })
            );
          });
        }
      }
    }
  }

  // Extract type parameters constraints
  if (declaration.typeParameters) {
    for (const typeParam of declaration.typeParameters) {
      if (typeParam.constraint) {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeParam.constraint, "generic-constraint", bindingOf)
        );
      }
    }
  }

  return references;
}

/**
 * Extracts type references from an interface declaration's heritage and members.
 *
 * @param declaration - The interface declaration to analyze.
 * @returns An array of type references from extends clauses.
 */
function collectTypeReferencesFromInterface(
  declaration: ts.InterfaceDeclaration,
  bindingOf: TypeBindingResolver
): TypeReference[] {
  const references: TypeReference[] = [];

  // Extract heritage clauses: extends OtherInterface
  if (declaration.heritageClauses) {
    for (const clause of declaration.heritageClauses) {
      for (const type of clause.types) {
        const typeName = type.expression;
        if (ts.isIdentifier(typeName)) {
          const binding = bindingOf(typeName, typeName.text);
          if (declares(binding) || !PRIMITIVE_TYPE_NAMES.has(typeName.text)) {
            references.push({ name: typeName.text, role: "extends", ...(binding ? { binding } : {}) });
          }
        } else if (ts.isPropertyAccessExpression(typeName)) {
          const fullName = typeName.getText();
          const binding = bindingOf(typeName, fullName);
          references.push({ name: fullName, role: "extends", ...(binding ? { binding } : {}) });
        }

        // Extract type arguments
        if (type.typeArguments) {
          type.typeArguments.forEach((typeArg, index) => {
            references.push(
              ...extractTypeReferencesFromTypeNode(typeArg, "type-argument", bindingOf, {
                argumentIndex: index
              })
            );
          });
        }
      }
    }
  }

  // Extract type parameters constraints
  if (declaration.typeParameters) {
    for (const typeParam of declaration.typeParameters) {
      if (typeParam.constraint) {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeParam.constraint, "generic-constraint", bindingOf)
        );
      }
    }
  }

  return references;
}

/**
 * Extracts type references from a type alias declaration.
 *
 * @param declaration - The type alias declaration to analyze.
 * @returns An array of type references from the aliased type.
 */
function collectTypeReferencesFromTypeAlias(
  declaration: ts.TypeAliasDeclaration,
  bindingOf: TypeBindingResolver
): TypeReference[] {
  const references: TypeReference[] = [];

  // Extract type parameters constraints
  if (declaration.typeParameters) {
    for (const typeParam of declaration.typeParameters) {
      if (typeParam.constraint) {
        references.push(
          ...extractTypeReferencesFromTypeNode(typeParam.constraint, "generic-constraint", bindingOf)
        );
      }
    }
  }

  // Extract references from the aliased type
  references.push(...extractTypeReferencesFromTypeNode(declaration.type, "return", bindingOf));

  return references;
}

/**
 * Extracts type references from a variable declaration.
 *
 * @param declaration - The variable declaration to analyze.
 * @returns An array of type references from the variable's type annotation.
 */
function collectTypeReferencesFromVariable(
  declaration: ts.VariableDeclaration,
  bindingOf: TypeBindingResolver
): TypeReference[] {
  if (declaration.type) {
    return extractTypeReferencesFromTypeNode(declaration.type, "return", bindingOf);
  }
  return [];
}

/**
 * Deduplicates type references by name and role, preserving metadata flags.
 *
 * @param references - The array of type references to deduplicate.
 * @returns A deduplicated array of type references.
 */
function deduplicateTypeReferences(references: TypeReference[]): TypeReference[] {
  const seen = new Map<string, TypeReference>();

  for (const ref of references) {
    const binding = ref.binding?.kind === "import" ? [ref.binding.kind, ref.binding.specifier, ref.binding.exportedName] : ref.binding?.kind;
    const key = JSON.stringify([ref.name, ref.role, ref.parameterName ?? "", binding ?? null]);
    const existing = seen.get(key);

    if (!existing) {
      seen.set(key, { ...ref });
    } else {
      // Merge flags
      if (ref.isUnionMember) existing.isUnionMember = true;
      if (ref.isIntersectionMember) existing.isIntersectionMember = true;
      if (ref.isArrayElement) existing.isArrayElement = true;
      if (ref.isPromiseResolution) existing.isPromiseResolution = true;
    }
  }

  return Array.from(seen.values());
}
