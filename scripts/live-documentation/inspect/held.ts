/**
 * What `inspect --held` reads and prints: the things a person holds, every scanned reference among them, and what
 * joins them to files outside, as text or JSON. It is the headless form of what the maps draw for a set of pins and
 * an opened folder, answered by the engine's one rule (`heldAnswer`).
 *
 * @module
 */
import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { beyondByThing, heldAnswer, type HeldEnd, type HeldReference } from "@live-documentation/engine/live-docs/held";

import { UsageError } from "../cli";
import { namedStep, notReadLines, said, sanitizeSingleLineTerminalText, stringifyTerminalSafeJson, type Named } from "./emit";
import { addressText, filesOf, readThing, type Thing } from "./resolve";

/** How many references of each list the text prints before the rest are counted; `--json` carries them all. */
export const HELD_LISTED = 200;

/**
 * Reads each `--held` value as one thing of the scan, in the order given. Refuses a name the scan does not hold, a
 * name several rows share (with the candidates), and a thing named twice.
 */
export function readHeld(typed: readonly string[], workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): Thing[] {
  const things: Thing[] = [];
  const seen = new Set<string>();
  for (const name of typed) {
    const thing = readThing(name, workspaceRoot, config, graph);
    if (!thing) throw new UsageError(`Unable to resolve --held '${name}'.`);
    // Two rows that nothing tells apart share one address; each is its own thing.
    const key = thing.kind === "row" ? `${thing.path}\0${thing.row.slug ?? thing.row.name}` : addressText(thing);
    if (seen.has(key)) throw new UsageError(`--held ${name} is named twice; name it once.`);
    seen.add(key);
    things.push(thing);
  }
  return things;
}

/** A held thing as the answer names it. */
function namedThing(graph: LiveDocGraph, thing: Thing): Named {
  if (thing.kind === "row") return namedStep(graph, { path: thing.path, row: thing.row });
  return { address: addressText(thing), kind: thing.kind, path: thing.path };
}

/** An end of a reference as the answer names it: its row where it names one, else its file. */
function namedEnd(graph: LiveDocGraph, end: HeldEnd): Named & { anchor?: string } {
  return { ...namedStep(graph, { path: end.path, ...(end.row ? { row: end.row } : {}) }), ...(end.anchor !== undefined ? { anchor: end.anchor } : {}) };
}

const count = (n: number, noun: string, plural = `${noun}s`): string => `${n} ${n === 1 ? noun : plural}`;

/** The held things counted by kind: "2 files, 1 directory (4 files) and 1 symbol". */
function heldWords(things: readonly Thing[]): string {
  const of = (kind: Thing["kind"]): Thing[] => things.filter((thing) => thing.kind === kind);
  const folders = of("folder");
  const under = folders.reduce((sum, thing) => sum + filesOf(thing).length, 0);
  const parts = [
    ...(of("file").length ? [count(of("file").length, "file")] : []),
    ...(folders.length ? [`${count(folders.length, "directory", "directories")} (${count(under, "file")})`] : []),
    ...(of("row").length ? [count(of("row").length, "symbol")] : []),
    ...(of("internals").length ? [`the internals of ${count(of("internals").length, "file")}`] : [])
  ];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "nothing";
}

/**
 * Answers `--held`: the things, the references among them in full, and the references beyond them, counted for each
 * thing or, with `--beyond`, listed.
 */
export function emitHeld(things: readonly Thing[], graph: LiveDocGraph, json: boolean, listBeyond: boolean): void {
  const answer = heldAnswer(graph, things);
  const held = things.map((thing) => namedThing(graph, thing));
  const reference = (line: HeldReference) => ({
    from: namedEnd(graph, line.from),
    to: namedEnd(graph, line.to),
    kind: line.kind,
    label: line.label,
    ...(line.parameter !== undefined ? { parameter: line.parameter } : {}),
    ...(line.basis ? { basis: line.basis } : {}),
    ...(line.typeOnly ? { typeOnly: true } : {})
  });
  const outside = beyondByThing(answer);
  const listed = (files: Map<string, number>) => [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([file, references]) => ({ file, references }));

  if (json) {
    console.log(stringifyTerminalSafeJson({
      kind: "held" as const,
      held: held.map((named, index) => ({ ...named, ...(things[index].kind === "folder" ? { files: filesOf(things[index]).length } : {}), uses: listed(outside[index].uses), usedBy: listed(outside[index].usedBy) })),
      files: answer.files,
      among: answer.among.map(reference),
      beyond: answer.beyond.map((line) => ({ ...reference(line), held: line.held })),
      notRead: answer.notRead
    }));
    return;
  }

  const clean = sanitizeSingleLineTerminalText;
  const line = (each: HeldReference): string => {
    const from = namedEnd(graph, each.from);
    const to = namedEnd(graph, each.to);
    const unknown = (end: Named & { anchor?: string }): string => (end.anchor === undefined ? "" : ` (at ${clean(end.anchor)}, which names no symbol of it)`);
    return `  ${said(from)}${unknown(from)} uses ${said(to)}${unknown(to)}  (${each.kind}${each.parameter ? ` ${clean(each.parameter)}` : ""}: ${clean(each.label)})`;
  };
  const cut = (lines: readonly HeldReference[]): void => {
    for (const each of lines.slice(0, HELD_LISTED)) console.log(line(each));
    if (lines.length > HELD_LISTED) console.log(`  … and ${lines.length - HELD_LISTED} more, not listed (--json lists them all)`);
  };

  console.log(`Held: ${heldWords(things)}.`);
  held.forEach((named, index) => {
    const thing = things[index];
    console.log(`  ${said(named)}${thing.kind === "folder" ? `  (${count(filesOf(thing).length, "file")})` : ""}`);
  });
  console.log(`Among them: ${count(answer.among.length, "reference")}.`);
  cut(answer.among);
  // The far end of each: a file with nothing held, or a symbol of a held symbol's own file that is not the one held.
  const others = new Set(answer.beyond.map((each) => (each.held === "from" ? each.to.path : each.from.path)));
  console.log(`Beyond them: ${count(answer.beyond.length, "reference")} to or from what is not held, in ${count(others.size, "file")}${listBeyond || answer.beyond.length === 0 ? "." : " (--beyond lists them)."}`);
  if (listBeyond) cut(answer.beyond);
  else if (answer.beyond.length > 0) {
    held.forEach((named, index) => {
      console.log(`  ${said(named)}: uses ${count(outside[index].uses.size, "file")}, is used by ${count(outside[index].usedBy.size, "file")}`);
    });
  }
  for (const words of notReadLines(answer.notRead, "held")) console.log(words);
}
