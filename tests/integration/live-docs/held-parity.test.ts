/**
 * The headless answer for held things (`heldAnswer`, behind `inspect --held`) against what the page draws for the
 * same things (`getVisibleConnections` over the page's own links), on twenty seeded sets of files, folders, rows and
 * files' internals: twelve on the estate sample, eight on the TypeScript Rosetta program. Both are pure functions of
 * one scan, so no browser is needed.
 *
 * They agree exactly here: the same connections, each with the same number of references. One kind of reference
 * could part them, and neither sample holds one, which the last case checks so that the agreement is not read as
 * more than it is: a signature type that resolves to a file and to no row of it. The scan says it lands on that file
 * at no row; the page's link carries the type's written name where a row's heading would be, so a pin on the file's
 * Internals or on another of its rows would not show it, where the headless answer holds every end that names no row.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import type { GraphSymbol, LiveDocGraph } from "../../../packages/engine/src/live-docs/graph";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { heldAnswer, type HeldEnd, type HeldThing } from "../../../packages/engine/src/live-docs/held";
import { addPin, EMPTY_PIN_SET, getVisibleConnections, INTERNAL_SYMBOL, type PinSet } from "../../../packages/explorer/src/client/views/pin-state";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import type { ExplorerLinkPayload } from "../../../packages/explorer/src/shared/types";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { NOT_FIXTURE } from "../../../scripts/oracle/fixture";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const PROGRAMS = path.join(repoRoot, "tests", "integration", "programs");
const temporary: string[] = [];

/** A scan of a copy of a sample program, and the links the page makes of it. */
async function scanned(program: string): Promise<{ graph: LiveDocGraph; links: ExplorerLinkPayload[] }> {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "held-parity-"));
  temporary.push(workspace);
  fs.cpSync(path.join(PROGRAMS, program), workspace, { recursive: true, filter: (from) => !NOT_FIXTURE.has(path.basename(from)) });
  const config = normalizeLiveDocumentationConfig();
  await generateLiveDocs({ workspaceRoot: workspace, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
  return { graph, links: explorerGraphOf(graph).links };
}

/** A small seeded generator (mulberry32), so that a set that fails can be made again from its seed. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** One to five held things, drawn by the seed from the scan's files, their rows and their folders. */
function heldSet(graph: LiveDocGraph, seed: number): HeldThing[] {
  const random = seeded(seed);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(random() * from.length)];
  const files = Object.keys(graph.files).sort();
  // A row a pin can hold: it has an anchor, and no other row of its file has its heading.
  const pinnable = (file: string): GraphSymbol[] => graph.files[file].symbols.filter((row, _, rows) => row.slug && rows.filter((other) => other.name === row.name).length === 1);
  const withRows = files.filter((file) => pinnable(file).length > 0);
  const folders = [...new Set(files.flatMap((file) => {
    const parts = file.split("/").slice(0, -1);
    return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
  }))].sort();
  const things: HeldThing[] = [];
  const count = 1 + Math.floor(random() * 5);
  while (things.length < count) {
    const roll = random();
    if (roll < 0.35) things.push({ kind: "file", path: pick(files) });
    else if (roll < 0.65) {
      const file = pick(withRows);
      things.push({ kind: "row", path: file, row: pick(pinnable(file)) });
    } else if (roll < 0.8) things.push({ kind: "internals", path: pick(files) });
    else {
      const folder = pick(folders);
      things.push({ kind: "folder", path: folder, files: files.filter((file) => file.startsWith(`${folder}/`)) });
    }
  }
  return things;
}

/** The same things as the page holds them: a file whole, a row by its heading, Internals, and an opened folder as its files. */
function pinsOf(things: readonly HeldThing[]): PinSet {
  let pins = EMPTY_PIN_SET;
  for (const thing of things) {
    if (thing.kind === "folder") for (const file of thing.files) pins = addPin(pins, file, "*");
    else pins = addPin(pins, thing.path, thing.kind === "file" ? "*" : thing.kind === "internals" ? INTERNAL_SYMBOL : thing.row.name);
  }
  return pins;
}

const idOf = (end: ExplorerLinkPayload["source"]): string => (typeof end === "string" ? end : end.id);

/** A connection by its two files and the row at each end, the grain the page's links and the scan's references share. */
type Key = string;

/** The two answers for one set: each connection with how many references make it, sorted. */
interface Compared {
  headless: Array<[Key, number]>;
  page: Array<[Key, number]>;
}

function compare(graph: LiveDocGraph, links: readonly ExplorerLinkPayload[], things: readonly HeldThing[]): Compared {
  const answer = heldAnswer(graph, things);
  const spelled = (end: HeldEnd): string => end.row?.name ?? end.anchor ?? "";
  const headless = new Map<Key, number>();
  for (const reference of [...answer.among, ...answer.beyond]) {
    const key = JSON.stringify([reference.from.path, reference.to.path, spelled(reference.from), spelled(reference.to)]);
    headless.set(key, (headless.get(key) ?? 0) + 1);
  }
  const page = new Map<Key, number>();
  for (const { link } of getVisibleConnections(pinsOf(things), links)) {
    const key = JSON.stringify([idOf(link.source), idOf(link.target), link.sourceSymbol ?? "", link.targetSymbol ?? ""]);
    page.set(key, (page.get(key) ?? 0) + (link.referenceCount ?? 1));
  }
  const sorted = (found: Map<Key, number>): Array<[Key, number]> => [...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return { headless: sorted(headless), page: sorted(page) };
}

let estate: { graph: LiveDocGraph; links: ExplorerLinkPayload[] };
let rosetta: { graph: LiveDocGraph; links: ExplorerLinkPayload[] };

beforeAll(async () => {
  estate = await scanned(path.join("csharp", "estate"));
  rosetta = await scanned(path.join("typescript", "rosetta"));
}, 240_000);

afterAll(() => {
  for (const workspace of temporary) fs.rmSync(workspace, { recursive: true, force: true });
});

describe("the headless answer for held things against what the page draws", () => {
  const cases: Array<{ name: string; scan: () => { graph: LiveDocGraph; links: ExplorerLinkPayload[] }; seeds: number[] }> = [
    { name: "the estate sample", scan: () => estate, seeds: Array.from({ length: 12 }, (_, index) => 20261216 + index) },
    { name: "the TypeScript Rosetta program", scan: () => rosetta, seeds: Array.from({ length: 8 }, (_, index) => 7700 + index) }
  ];

  for (const { name, scan, seeds } of cases) {
    it(`holds the connections the page draws, each with as many references, on ${seeds.length} seeded sets of ${name}`, () => {
      const { graph, links } = scan();
      let connections = 0;
      const kinds = new Set<string>();
      for (const seed of seeds) {
        const things = heldSet(graph, seed);
        for (const thing of things) kinds.add(thing.kind);
        const said = `seed ${seed}: ${things.map((thing) => `${thing.kind} ${thing.path}${thing.kind === "row" ? `#${thing.row.name}` : ""}`).join(", ")}`;
        const compared = compare(graph, links, things);
        expect(compared.headless, said).toEqual(compared.page);
        connections += compared.headless.length;
      }
      // The sets are not empty answers, and between them they hold every kind of thing.
      expect(connections).toBeGreaterThan(seeds.length * 3);
      expect([...kinds].sort()).toEqual(["file", "folder", "internals", "row"]);
    });
  }

  it("agrees on the whole scan held: every reference between two files is among, and none is beyond", () => {
    for (const { graph, links } of [estate, rosetta]) {
      const files = Object.keys(graph.files).sort();
      const everything: HeldThing[] = [{ kind: "folder", path: "", files }];
      const compared = compare(graph, links, everything);
      expect(compared.headless).toEqual(compared.page);
      const answer = heldAnswer(graph, everything);
      expect(answer.beyond).toEqual([]);
      expect(answer.among.length).toBe(links.reduce((sum, link) => sum + (link.referenceCount ?? 1), 0));
    }
  });

  it("rests on these samples naming, at a link's far end, only rows the scan holds", () => {
    // The one kind of reference that could part the two answers (see the head of this file). Neither sample has one;
    // if a sample gains one, this fails first and says why the comparisons above then differ.
    for (const { graph, links } of [estate, rosetta]) {
      const unrowed = links.filter((link) => link.targetSymbol !== undefined && !graph.files[idOf(link.target)]?.symbols.some((row) => row.name === link.targetSymbol));
      expect(unrowed.map((link) => `${idOf(link.source)} -> ${idOf(link.target)} at ${link.targetSymbol}`)).toEqual([]);
    }
  });
});
