/**
 * What `inspect --made-of` reads and prints: what a symbol is made of, followed through every file that declares one of
 * its types down to the last plain type, as a tree of text or JSON. It is the headless form of opening a name in the
 * maps and going on into what comes out, by the same rule (`madeOf`).
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { madeOf, rowsHeldByNone, type MadeOfPart, type SymbolPlace } from "@live-documentation/engine/live-docs/madeOf";

import { UsageError } from "../cli";
import { namedStep, said, sanitizeSingleLineTerminalText, stringifyTerminalSafeJson } from "./emit";
import { readThing } from "./resolve";

/** Reads the `--made-of` value: a symbol, or a file for each of its symbols that is no part of another. */
export function readMadeOf(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): SymbolPlace[] {
  const thing = readThing(typed, workspaceRoot, config, graph);
  if (!thing) throw new UsageError(`Unable to resolve --made-of '${typed}'.`);
  if (thing.kind === "row") return [{ path: thing.path, row: thing.row }];
  if (thing.kind === "file") return rowsHeldByNone(graph.files[thing.path].symbols).map((row) => ({ path: thing.path, row }));
  throw new UsageError(`--made-of takes a symbol (path#Symbol) or a file; ${typed} names ${thing.kind === "folder" ? "a directory" : "a file's internals"}.`);
}

/** Prints each symbol with what it is made of. */
export function emitMadeOf(places: readonly SymbolPlace[], graph: LiveDocGraph, json: boolean, maxDepth?: number): void {
  const answers = places.map((place) => ({ place, parts: madeOf(graph, place, maxDepth) }));
  if (json) {
    const partJson = ({ leadsTo, parts, ...part }: MadeOfPart): unknown => ({
      ...part,
      ...(parts ? { parts: parts.map(partJson) } : {}),
      ...(leadsTo ? { leadsTo: leadsTo.map((lead) => ({ ...namedStep(graph, lead.place), ...(lead.seen ? { seen: lead.seen } : {}), ...(lead.parts ? { parts: lead.parts.map(partJson) } : {}) })) } : {})
    });
    console.log(stringifyTerminalSafeJson({ kind: "made-of", symbols: answers.map(({ place, parts }) => ({ ...namedStep(graph, place), symbolKind: place.row.kind, parts: parts.map(partJson) })) }));
    return;
  }
  if (answers.length === 0) console.log("The scan names no symbol in this file.");
  for (const { place, parts } of answers) {
    console.log(`${said(namedStep(graph, place))} (${sanitizeSingleLineTerminalText(place.row.kind)})`);
    if (parts.length === 0) console.log("  The scan does not say what it is made of.");
    for (const part of parts) print(part, "  ", graph);
  }
}

/** The word a part's line begins with, where the part is not simply a thing its holder has. */
const ROLE_WORDS: Readonly<Record<string, string>> = { takes: "takes ", gives: "gives ", choice: "= ", does: "does ", extends: "extends " };

function print(part: MadeOfPart, indent: string, graph: LiveDocGraph): void {
  const name = `${part.name}${part.optional ? "?" : ""}`;
  const type = part.type === undefined ? "" : `${name ? ": " : ""}${part.type}`;
  const leads = part.leadsTo ?? [];
  const [only] = leads.length === 1 ? leads : [];
  const line = `${part.role ? ROLE_WORDS[part.role] : ""}${name}${type}${part.many ? " (many)" : ""}${only ? leadWords(only, graph) : ""}`;
  console.log(`${indent}${sanitizeSingleLineTerminalText(line.trim() || "(unnamed)")}`);
  for (const inner of part.parts ?? []) print(inner, `${indent}  `, graph);
  for (const inner of only?.parts ?? []) print(inner, `${indent}  `, graph);
  if (only) return;
  for (const lead of leads) {
    console.log(`${indent}  ${leadWords(lead, graph).trim()}`);
    for (const inner of lead.parts ?? []) print(inner, `${indent}    `, graph);
  }
}

function leadWords(lead: NonNullable<MadeOfPart["leadsTo"]>[number], graph: LiveDocGraph): string {
  return `  [${said(namedStep(graph, lead.place))}${lead.seen === "above" ? ", listed once in this answer" : lead.seen === "deeper" ? ", not followed further" : ""}]`;
}
