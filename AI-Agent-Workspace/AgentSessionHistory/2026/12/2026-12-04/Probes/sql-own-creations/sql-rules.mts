/**
 * Counts, for every SQL script of a folder, the lines each candidate rule would draw from it to other scripts, by the
 * reason each line is drawn, and draws a seeded sample of each class for reading by hand in the source.
 *
 *   npx tsx sql-rules.mts <folder> [--sample n] [--seed s] [--json out.json]
 *
 * Reads the scripts as the SQL reader of the checkout reads them (`readSql`, `sqlNameMatches`, `bindSqlName`): every
 * object a script creates, every name it uses, each name bound as T-SQL binds it among every object of the folder.
 * Each bound use then falls in one class:
 *   own      the script itself creates an object the name binds to (it may be created elsewhere too)
 *   unique   the script creates none, and exactly one other script creates one
 *   several  the script creates none, and two or more other scripts create one
 * and each candidate rule draws, from the bound objects of other scripts:
 *   today        every one
 *   own          none for an own name; every one otherwise
 *   own+unique   none for an own name; the one for a unique name; none for a name several create
 *   own+nearest  none for an own name; the one for a unique name; for a name several create, the one in the folder
 *                nearest the script (longest shared folder path), when exactly one is nearest; none otherwise
 *   own+named    none for an own name; the one for a unique name; for a name several create, the one script named
 *                for the object (a dot-separated piece of its file name, the extension off, is the object's name,
 *                as `tSQLt.TableToText.ssp.sql` or `CommandExecute.sql`), when exactly one is; none otherwise
 * A line is a file pair, as the map draws it: a pair is drawn when any use draws it.
 *
 * 2026-12-04, builder sql. Run from the repository root. Prints paths, names and counts only.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const openings = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/openings.ts")).href);
const { readSourceText } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/sourceText.ts")).href);
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const [root, ...rest] = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = rest.indexOf(`--${name}`); return at === -1 ? undefined : rest[at + 1]; };
const sampleSize = Number(arg("sample") ?? "0");
const seed = Number(arg("seed") ?? "20261204");

function walk(folder: string, into: string[]): string[] {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(full, into);
    else if (/\.sql$/iu.test(entry.name)) into.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return into;
}
const files = walk(root, []).sort();

type Declared = { file: string; name: string; parts: string[]; kind: string; inBody: boolean };
type Use = { file: string; raw: string; verb: string; bound: Declared[] };
const declared: Declared[] = [];
const references = new Map<string, Array<{ name: { parts: string[]; linked: boolean }; raw: string; verb: string; moduleSchema?: string }>>();
const texts = new Map<string, string>();
for (const file of files) {
  const text: string = await readSourceText(path.join(root, file));
  texts.set(file, text);
  const read = openings.readSql(text);
  for (const declaration of read.declarations) declared.push({ file, name: declaration.name, parts: openings.sqlObjectName(declaration.name).parts, kind: declaration.kind, inBody: declaration.inBody });
  references.set(file, read.references);
}
// As the reader has it: what a module's body creates when it runs is no symbol, so other scripts never bind to it; the
// script itself binds to everything it creates.
const byLast = new Map<string, Declared[]>();
for (const object of declared) {
  const last = object.parts[object.parts.length - 1];
  byLast.set(last, [...(byLast.get(last) ?? []), object]);
}

const uses: Use[] = [];
for (const file of files) {
  for (const reference of references.get(file)!) {
    const candidates = (byLast.get(reference.name.parts[reference.name.parts.length - 1]) ?? [])
      .filter((object) => (object.file === file || !object.inBody) && openings.sqlNameMatches(reference.name, { parts: object.parts, linked: false }));
    const bound: Declared[] = openings.bindSqlName(reference, candidates);
    if (bound.length > 0) uses.push({ file, raw: reference.raw, verb: reference.verb, bound });
  }
}

const folderOf = (file: string): string => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const shared = (left: string, right: string): number => {
  const a = folderOf(left).split("/");
  const b = folderOf(right).split("/");
  let count = 0;
  while (count < a.length && count < b.length && a[count] === b[count]) count += 1;
  return count;
};

type Class = "own" | "unique" | "several";
const classOf = (use: Use): Class => {
  if (use.bound.some((object) => object.file === use.file)) return "own";
  return new Set(use.bound.map((object) => object.file)).size === 1 ? "unique" : "several";
};
const RULES = ["today", "own", "own+unique", "own+nearest", "own+named"] as const;
type Rule = typeof RULES[number];
/** Whether a script's file is named for the object: one of the dot-separated pieces of its name, the extension off, is the object's name. */
const namedFor = (file: string, object: Declared): boolean =>
  file.slice(file.lastIndexOf("/") + 1).replace(/\.sql$/iu, "").toLowerCase().split(".").includes(object.parts[object.parts.length - 1]);
function drawn(rule: Rule, use: Use): string[] {
  const others = [...new Set(use.bound.map((object) => object.file).filter((file) => file !== use.file))];
  const kind = classOf(use);
  if (rule === "today") return others;
  if (kind === "own") return [];
  if (rule === "own" || kind === "unique") return others;
  if (rule === "own+unique") return [];
  if (rule === "own+named") {
    const named = [...new Set(use.bound.filter((object) => namedFor(object.file, object)).map((object) => object.file))];
    return named.length === 1 ? named : [];
  }
  const best = Math.max(...others.map((other) => shared(use.file, other)));
  const nearest = others.filter((other) => shared(use.file, other) === best);
  return nearest.length === 1 ? nearest : [];
}

const pairs = new Map<Rule, Set<string>>(RULES.map((rule) => [rule, new Set<string>()]));
const usesByClass: Record<Class, number> = { own: 0, unique: 0, several: 0 };
/** Each file pair today, with the classes of the uses that draw it and one name of each. */
const today = new Map<string, Map<Class, string>>();
for (const use of uses) {
  const kind = classOf(use);
  usesByClass[kind] += 1;
  for (const rule of RULES) for (const other of drawn(rule, use)) pairs.get(rule)!.add(`${use.file} > ${other}`);
  for (const other of drawn("today", use)) {
    const key = `${use.file} > ${other}`;
    const classes = today.get(key) ?? new Map<Class, string>();
    if (!classes.has(kind)) classes.set(kind, use.raw);
    today.set(key, classes);
  }
}

/** A pair's fate: kept by every rule, or the first rule that drops it. */
const fate = (pair: string): string => RULES.filter((rule) => !pairs.get(rule)!.has(pair)).join(",") || "kept by all";

function seeded(value: number): () => number {
  let state = value >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let next = state;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}
function draw<T>(items: T[], count: number): T[] {
  const shuffled = [...items];
  const random = seeded(seed);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

/** The lines of a file that name the object (its last part, as a word), for reading by hand. */
function linesNaming(file: string, raw: string): number[] {
  const last = openings.sqlObjectName(raw).parts.at(-1)!.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const pattern = new RegExp(`(^|[^\\w@#$])${last}($|[^\\w$#])`, "iu");
  return texts.get(file)!.split(/\r\n|\r|\n/u).flatMap((text, index) => (pattern.test(text) ? [index + 1] : [])).slice(0, 4);
}

const report = {
  folder: root,
  scripts: files.length,
  objectsCreated: declared.length,
  usesBound: uses.length,
  usesByClass,
  pairs: Object.fromEntries(RULES.map((rule) => [rule, pairs.get(rule)!.size])),
  /** Today's pairs by the classes of the uses that draw them. */
  pairsTodayByClasses: {} as Record<string, number>,
  /** Today's pairs by the rules that drop them. */
  pairsTodayByFate: {} as Record<string, number>,
  samples: {} as Record<string, Array<{ pair: string; names: Record<string, string>; namedAt: Record<string, number[]> }>>
};
for (const [pair, classes] of today) {
  const key = [...classes.keys()].sort().join("+");
  report.pairsTodayByClasses[key] = (report.pairsTodayByClasses[key] ?? 0) + 1;
  const fateKey = fate(pair);
  report.pairsTodayByFate[fateKey] = (report.pairsTodayByFate[fateKey] ?? 0) + 1;
}
if (sampleSize > 0) {
  const byFate = new Map<string, string[]>();
  for (const pair of today.keys()) byFate.set(fate(pair), [...(byFate.get(fate(pair)) ?? []), pair]);
  // What own+nearest draws among names several scripts create, which today draws too.
  const nearestPicks = [...pairs.get("own+nearest")!].filter((pair) => !pairs.get("own+unique")!.has(pair));
  byFate.set("own+nearest only", nearestPicks);
  for (const [key, list] of [...byFate].sort()) {
    report.samples[key] = draw(list.sort(), sampleSize).map((pair) => {
      const classes = today.get(pair) ?? new Map<Class, string>();
      const [from] = pair.split(" > ");
      return {
        pair,
        names: Object.fromEntries(classes),
        namedAt: Object.fromEntries([...classes].map(([kind, raw]) => [kind, linesNaming(from, raw)]))
      };
    });
  }
}
const json = arg("json");
// `--all`: every pair today draws, with the classes of the uses that draw it and its fate, for counting by hand rules.
const all = rest.includes("--all") ? [...today].map(([pair, classes]) => ({ pair, classes: [...classes.keys()].sort(), names: Object.fromEntries(classes), fate: fate(pair), nearest: pairs.get("own+nearest")!.has(pair) })) : undefined;
if (json) fs.writeFileSync(json, JSON.stringify(all ? { ...report, all } : report, null, 1) + "\n");
console.log(JSON.stringify({ ...report, samples: Object.fromEntries(Object.entries(report.samples).map(([key, list]) => [key, list.length])) }, null, 1));
