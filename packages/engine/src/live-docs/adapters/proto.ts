/**
 * Protocol Buffers (`.proto`): the services programs of several languages offer one another, their calls, and the messages
 * they send. What is read here is the contract alone; who answers it and who calls it is found in the code (`grpc.ts`).
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult } from "../core";
import type { SymbolPart, TypeReference } from "../coreTypes";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { inSpaces } from "./spaces";

/** What a `.proto` file declares, each with the comment that stands before it. */
export interface Proto {
  package: string;
  imports: string[];
  services: { name: string; line: number; says?: string; calls: { name: string; line: number; takes: string; gives: string; says?: string }[] }[];
  /** Messages and enumerations, one inside another by its whole name. */
  types: { name: string; kind: "struct" | "enum"; line: number; says?: string; fields: { name: string; type?: string; many?: true; optional?: true }[] }[];
}

const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/gu;

/** Reads a `.proto` file by its brackets; whatever it does not know it passes over. */
export function readProto(text: string): Proto {
  // Texts stay, since an import's path is one; what a comment holds is no code.
  const code = text.replace(/"(?:[^"\\\n]|\\.)*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/gu, (found) => (found.startsWith("\"") ? found : inSpaces(found)));
  const lines = [0]; for (let at = code.indexOf("\n"); at >= 0; at = code.indexOf("\n", at + 1)) lines.push(at + 1);
  const lineOf = (at: number): number => { let low = 0, high = lines.length - 1; while (low < high) { const middle = (low + high + 1) >> 1; if (lines[middle] <= at) low = middle; else high = middle - 1; } return low + 1; };
  const comments = [...text.matchAll(COMMENTS)].map((found) => ({ from: found.index, to: found.index + found[0].length, text: found[0] }));
  const saysBefore = (at: number): string | undefined => {
    const said: string[] = []; let edge = lines[lineOf(at) - 1];
    for (let i = comments.length - 1; i >= 0; i -= 1) { const one = comments[i]; if (one.from >= edge) continue; if (text.slice(one.to, edge).trim() !== "" || /\n\s*\n/u.test(text.slice(one.to, edge))) break; said.unshift(one.text.replace(/^\/\*+|\*+\/$/gu, "").split("\n").map((line) => line.replace(/^\s*(?:\/\/+|\*)?\s?/u, "").trim()).join(" ").trim()); edge = one.from; }
    const whole = said.filter((one) => /\p{L}/u.test(one)).join(" ").replace(/^[-=\s]+|[-=\s]+$/gu, ""); return whole || undefined;
  };
  const endOf = (open: number): number => { let depth = 0; for (let at = open; at < code.length; at += 1) { if (code[at] === "\"") { at = code.indexOf("\"", at + 1); if (at < 0) return code.length; } else if (code[at] === "{") depth += 1; else if (code[at] === "}" && (depth -= 1) === 0) return at; } return code.length; };
  const found: Proto = { package: /^\s*package\s+([\w.]+)\s*;/mu.exec(code)?.[1] ?? "", imports: [...code.matchAll(/^\s*import\s+(?:public\s+|weak\s+)?"([^"]+)"\s*;/gmu)].map((one) => one[1]), services: [], types: [] };
  const read = (from: number, to: number, within: string): void => {
    const blocks = /\b(service|message|enum|extend|oneof)\s+([\w.]+)\s*\{/gu; blocks.lastIndex = from;
    for (let block = blocks.exec(code); block && block.index < to; block = blocks.exec(code)) {
      const [, what, name] = block, open = block.index + block[0].length - 1, end = endOf(open), at = { line: lineOf(block.index), ...(saysBefore(block.index) ? { says: saysBefore(block.index)! } : {}) };
      if (what === "service") found.services.push({ name, ...at, calls: [...code.slice(open, end).matchAll(/\brpc\s+(\w+)\s*\(\s*(?:stream\s+)?([\w.]+)\s*\)\s*returns\s*\(\s*(?:stream\s+)?([\w.]+)\s*\)/gu)].map((call) => { const says = saysBefore(open + call.index); return { name: call[1], line: lineOf(open + call.index), takes: call[2], gives: call[3], ...(says ? { says } : {}) }; }) });
      else if (what === "message") {
        const whole = within ? `${within}.${name}` : name, nested = found.types.length; found.types.push({ name: whole, kind: "struct", ...at, fields: [] }); read(open + 1, end, whole);
        // Its own fields, without those of the messages inside it; a `oneof` offers its fields as the message's.
        let own = code.slice(open + 1, end); own = own.replace(/\b(?:message|enum|extend)\s+[\w.]+\s*\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/gu, inSpaces);
        found.types[nested].fields = [...own.matchAll(/(?:^|[;{}])\s*(repeated\s+|optional\s+|required\s+)?(map\s*<[^>]*>|[\w.]+)\s+(\w+)\s*=\s*\d+/gu)].map((field) => ({ name: field[3], type: field[2].startsWith("map") ? /,\s*([\w.]+)/u.exec(field[2])?.[1] ?? "map" : field[2], ...(field[1]?.startsWith("repeated") || field[2].startsWith("map") ? { many: true as const } : {}), ...(field[1]?.startsWith("optional") ? { optional: true as const } : {}) }));
      } else if (what === "enum") found.types.push({ name: within ? `${within}.${name}` : name, kind: "enum", ...at, fields: [...code.slice(open + 1, end).matchAll(/(?:^|[;{}])\s*(\w+)\s*=\s*-?(?:0x)?\w+/gu)].map((choice) => ({ name: choice[1] })).filter(({ name: choice }) => choice !== "option") });
      if (what !== "oneof") blocks.lastIndex = end;
    }
  };
  read(0, code.length, ""); return found;
}

/** The file an import names: from the folder of the importing file or one above it, or else the one file of the scan whose path ends so. */
function imported(asked: string, from: string, files: WorkspaceFileIndex | undefined): string | undefined {
  if (!files) return undefined;
  for (let folder = path.posix.dirname(from); ; folder = path.posix.dirname(folder)) { const file = folder === "." ? asked : `${folder}/${asked}`; if (files.has(file)) return file; if (folder === "." || folder === "/") break; }
  const ending = [...files].filter((file) => file.endsWith(`/${asked}`)); return ending.length === 1 ? ending[0] : undefined;
}

/** Language adapter for Protocol Buffers: services with their calls, messages and enumerations as symbols, imports as dependencies. */
export const protoAdapter: LanguageAdapter = {
  id: "proto",
  extensions: [".proto"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const proto = readProto(await readSourceText(absolutePath, fileIndex)), file = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)), own = new Set(proto.types.map(({ name }) => name));
    const typed = (type: string): { references?: TypeReference[] } => { const name = own.has(type) ? type : type.split(".").at(-1)!; return own.has(name) ? { references: [{ name, role: "property", binding: { kind: "local" } }] } : {}; };
    const documented = (says: string | undefined): Pick<PublicSymbolEntry, "documentation"> => (says ? { documentation: { source: "unknown", summary: says } } : {});
    const symbols = [
      ...proto.services.flatMap(({ name, line, says, calls }): PublicSymbolEntry[] => [
        { name, kind: "interface", location: { line, character: 1 }, ...documented(says), parts: calls.map((call): SymbolPart => ({ name: call.name, role: "does", symbol: { name: call.name, line: call.line } })) },
        ...calls.map((call): PublicSymbolEntry => ({ name: call.name, kind: "method", owner: name, qualifiedName: `${name}.${call.name}`, location: { line: call.line, character: 1 }, ...documented(call.says), parts: [{ name: "request", role: "takes", type: call.takes.split(".").at(-1)!, ...typed(call.takes) }, { name: "", role: "gives", type: call.gives.split(".").at(-1)!, ...typed(call.gives) }] }))
      ]),
      ...proto.types.map(({ name, kind, line, says, fields }): PublicSymbolEntry => ({ name: name.split(".").at(-1)!, kind, ...(name.includes(".") ? { owner: name.slice(0, name.lastIndexOf(".")), qualifiedName: name } : {}), location: { line, character: 1 }, ...documented(says), parts: fields.map((field): SymbolPart => ({ name: field.name, ...(field.type ? { type: field.type.split(".").at(-1)!, ...typed(field.type) } : {}), ...(field.many ? { many: true } : {}), ...(field.optional ? { optional: true } : {}) })) }))
    ].sort((left, right) => left.location!.line - right.location!.line);
    const dependencies = proto.imports.map((asked): DependencyEntry => { const resolvedPath = imported(asked, file, fileIndex); return { specifier: asked, ...(resolvedPath ? { resolvedPath } : {}), symbols: [], kind: "import" }; }).sort((left, right) => compareText(left.specifier, right.specifier));
    return { symbols, dependencies };
  }
};
