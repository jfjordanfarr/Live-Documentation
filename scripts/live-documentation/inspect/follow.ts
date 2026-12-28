/**
 * What `inspect --follow` reads and prints: where the name of one field, column or argument goes on, through the files
 * that use one another. It is the headless form of pressing such a name in an open sheet of the map, by the same rule
 * (`sameNameFrom`), and says as plainly that it is a likeness of names and no use that the code shows.
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { sameNameFrom, type Alike, type PartPlace } from "@live-documentation/engine/live-docs/sameName";

import { UsageError } from "../cli";
import { namedStep, said, sanitizeSingleLineTerminalText, stringifyTerminalSafeJson } from "./emit";
import { readThing } from "./resolve";

/** So many places are printed as text; `--json` has them all. */
const LISTED = 40;

/** Reads the `--follow` value: a symbol, and the way to a part of it as `--made-of` prints them, `file#Symbol/part/part`. */
export function readFollow(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): PartPlace {
  const hash = typed.indexOf("#"), pieces = typed.slice(hash + 1).split("/");
  if (hash < 1 || pieces.length < 2) throw new UsageError(`--follow takes a part of a symbol (path#Symbol/part), as --made-of lists them; ${typed} names none.`);
  // A symbol's own name may hold a slash, such as a route's, so the longest text that names one is its name.
  let thing: ReturnType<typeof readThing>, taken = pieces.length - 1;
  for (; ; taken -= 1) {
    try {
      thing = readThing(`${typed.slice(0, hash)}#${pieces.slice(0, taken).join("/")}`, workspaceRoot, config, graph);
      break;
    } catch (error) {
      if (taken === 1 || !(error instanceof UsageError)) throw error;
    }
  }
  if (thing?.kind !== "row") throw new UsageError(`Unable to resolve --follow '${typed}'.`);
  const way: PartPlace["way"][number][] = [];
  for (const step of pieces.slice(taken)) {
    const parts = (way.at(-1) ?? thing.row).parts ?? [], next = parts.find((part) => part.name === decode(step)) ?? parts.find((part) => part.name.toLowerCase() === decode(step).toLowerCase());
    if (!next) throw new UsageError(`${thing.row.name} has no part ${decode(step)}. inspect --made-of lists what it is made of.`);
    way.push(next);
  }
  return { path: thing.path, row: thing.row, way };
}

function decode(step: string): string {
  try {
    return decodeURIComponent(step);
  } catch {
    return step;
  }
}

const partSaid = (graph: LiveDocGraph, { path, row, way }: PartPlace): string => {
  const last = way.at(-1)!;
  return `${said(namedStep(graph, { path, row }))}/${sanitizeSingleLineTerminalText(way.map((part) => part.name).join("/"))}${last.type === undefined ? "" : `: ${sanitizeSingleLineTerminalText(last.type)}`}`;
};

/** Prints the start and every place its name goes on to, each under the one it was come to from. */
export function emitFollow(start: PartPlace, graph: LiveDocGraph, json: boolean): void {
  const all = sameNameFrom(graph, start);
  if (json) {
    const place = ({ path, row, way }: PartPlace): object => ({ ...namedStep(graph, { path, row }), part: way.map((part) => part.name), ...(way.at(-1)!.type !== undefined ? { type: way.at(-1)!.type } : {}) });
    console.log(stringifyTerminalSafeJson({ kind: "same-name" as const, start: place(start), places: all.map((each) => ({ ...place(each), ...(each.from !== undefined ? { from: each.from } : {}), through: each.through })) }));
    return;
  }
  console.log(partSaid(graph, start));
  if (!all.length) {
    console.log("  Its name stands nowhere else along the uses that lead from here.");
    return;
  }
  console.log("The same name along the uses between files, nearest first. This is a likeness: the scan does not show that the value goes on.");
  const under = new Map<number | undefined, number[]>();
  all.forEach(({ from }, index) => under.set(from, [...under.get(from) ?? [], index]));
  const print = (from: number | undefined, indent: string): void => {
    for (const index of under.get(from) ?? []) {
      if (index >= LISTED) continue;
      const each: Alike = all[index];
      console.log(`${indent}${partSaid(graph, each)}${each.through.length ? `  (through ${each.through.map(sanitizeSingleLineTerminalText).join(", ")})` : ""}`);
      print(index, `${indent}  `);
    }
  };
  print(undefined, "  ");
  if (all.length > LISTED) console.log(`  … and ${all.length - LISTED} more, not listed (--json has them all)`);
}
