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
import { reducedParameterList } from "./address";
import { isClassicScript, scriptGlobals } from "./classicScripts";
import type { PublicSymbolEntry, TypeReference } from "./coreTypes";
import {
  hasExportModifier,
  hasDefaultModifier,
  getNodeLocation,
  resolveExportAssignmentName
} from "./coreUtils";
import { extractJsDocDocumentation } from "./jsDoc";
import { partsOfDeclaration } from "./typeScriptParts";
import {
  declares,
  deduplicateTypeReferences,
  extractTypeReferencesFromTypeNode,
  PRIMITIVE_TYPE_NAMES,
  reducedParametersOf,
  typeBindings,
  typeParameterNamesOf,
  type TypeBindingResolver
} from "./typeScriptTypes";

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
  const bindingOf = typeBindings(sourceFile);
  if (isClassicScript(sourceFile, path.extname(sourceFile.fileName).toLowerCase())) {
    return scriptGlobals(sourceFile).map((global) => ({
      name: global.name,
      kind: global.kind,
      isGlobal: true,
      documentation: extractJsDocDocumentation(global.statement),
      location: global.location,
      parts: global.declaration && partsOfDeclaration(global.declaration, bindingOf)
    }));
  }
  const collected: PublicSymbolEntry[] = [];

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
        reducedParameters: reducedParameterList(reducedParametersOf(statement.parameters), typeParameterNamesOf(statement)),
        parts: partsOfDeclaration(statement, bindingOf)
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
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement)),
        parts: partsOfDeclaration(statement, bindingOf)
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
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement)),
        parts: partsOfDeclaration(statement, bindingOf)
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
        reducedParameters: reducedParameterList(undefined, typeParameterNamesOf(statement)),
        parts: partsOfDeclaration(statement, bindingOf)
      });
      continue;
    }

    if (ts.isEnumDeclaration(statement)) {
      record({
        name: statement.name.text,
        kind: "enum",
        documentation: extractJsDocDocumentation(statement),
        location: getNodeLocation(statement.name, sourceFile),
        parts: partsOfDeclaration(statement, bindingOf)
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
        // `const { a, b } = made()` names two things and says what neither is made of.
        const parts = ts.isIdentifier(declaration.name) ? partsOfDeclaration(declaration, bindingOf) : undefined;
        for (const name of names) {
          record({
            name,
            kind,
            documentation: extractJsDocDocumentation(statement),
            location: getNodeLocation(declaration.name, sourceFile),
            typeReferences: typeRefs.length > 0 ? typeRefs : undefined,
            parts
          });
        }
      }
      continue;
    }
  }

  return collected;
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
// Signature type references
// ============================================================================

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
