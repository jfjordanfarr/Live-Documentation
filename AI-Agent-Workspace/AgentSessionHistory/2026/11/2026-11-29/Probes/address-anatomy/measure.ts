/**
 * Measures the Explorer's address (2026-11-30): what each field of today's compressed payload costs, and how long the
 * address is in three encodings, over the twenty-one links of 2026-11-29 and states built with the link command's own
 * code from this repository's graph and the estate sample's. Run from the repository's root:
 *
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/Probes/address-anatomy/measure.ts
 *
 * It prints the tables of the README and writes them to `printed.txt` and every number to `measurements.json`, beside
 * this file. It writes nothing else; the estate's copy, in the system's temporary folder, is removed when it is done.
 */
import * as fs from "node:fs";
import * as path from "node:path";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig, type LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { explorerGraphOf } from "@live-documentation/explorer/shared/graph";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

import { compressSnapshot, DEFAULT_SNAPSHOT, snapshotToPayload, type UrlStateSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { parseNavigation } from "../../../../../../../packages/explorer/src/client/persistence/url-state";
import { readConfiguration } from "../../../../../../../scripts/live-docs/cli";
import { snapshotOf, type LinkRequest } from "../../../../../../../scripts/live-docs/link/address";
import { copyFixture } from "../../../../../../../scripts/oracle/fixture";
import { canonical, FIELD_NAMES, hybrid, LIST_FIELDS, readable, readBack, today, type Payload } from "./encodings";

const ROOT = process.cwd();
const DAY = path.join(ROOT, "AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29");
const HERE = path.join(DAY, "Probes", "address-anatomy");
/** The commit this probe was made at, carried as the history commit of the states that name one. */
const COMMIT = "6ddf91f81499305543802cc1483c8d193e7532e2";
/** The site the limits are measured against: a GitHub Pages project site, its account and repository names placeholders. */
const SITE = "https://example.github.io/live-documentation";
/** The server the day's links were written for. */
const LOCAL = "http://localhost:8999";
const PIN_SEED = 20261129;
const DIRECTORY_SEED = 20261130;

const printed: string[] = [];
const say = (line = ""): void => { printed.push(line); console.log(line); };

/** mulberry32: a small seeded generator, so that every built state can be made again. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The four forms' query text for one payload, each checked to read back to what it was made from. */
interface Forms { today: string; readable: string; hybridEach: string; hybridOne: string }
const FORM_NAMES: Record<keyof Forms, string> = { today: "Today", readable: "Readable", hybridEach: "Hybrid, each list", hybridOne: "Hybrid, lists in one" };

function formsOf(payload: Payload): Forms {
  const forms: Forms = { today: today(payload), readable: readable(payload), hybridEach: hybrid(payload, "each"), hybridOne: hybrid(payload, "one") };
  for (const [name, query] of Object.entries(forms)) {
    const back = readBack(query);
    const dropOrder = payload.o === undefined;
    if (canonical(back, dropOrder) !== canonical(payload, dropOrder)) {
      throw new Error(`${name} does not read back to its payload:\n${canonical(back, dropOrder)}\n${canonical(payload, dropOrder)}`);
    }
  }
  return forms;
}

/** What one field costs: its bytes in the JSON, and how much shorter the token is without it. */
function anatomyOf(payload: Payload): Record<string, { json: number; token: number }> {
  const whole = JSON.stringify(payload).length;
  const token = compressToEncodedURIComponent(JSON.stringify(payload)).length;
  const out: Record<string, { json: number; token: number }> = {};
  for (const key of Object.keys(payload)) {
    if (key === "v") continue;
    const without = { ...payload };
    delete without[key];
    out[key] = { json: whole - JSON.stringify(without).length, token: token - compressToEncodedURIComponent(JSON.stringify(without)).length };
  }
  return out;
}

interface Row {
  label: string;
  how: string;
  payload: Payload;
  base: string;
  jsonBytes: number;
  lengths: Record<keyof Forms, number>;
  forms: Forms;
  anatomy: Record<string, { json: number; token: number }>;
}

function rowOf(label: string, how: string, payload: Payload, base: string): Row {
  const forms = formsOf(payload);
  return {
    label, how, payload, base, forms,
    jsonBytes: JSON.stringify(payload).length,
    lengths: Object.fromEntries(Object.entries(forms).map(([key, query]) => [key, query.length])) as Record<keyof Forms, number>,
    anatomy: anatomyOf(payload)
  };
}

// ─── The day's twenty-one links ─────────────────────────────────────

/** The links of a record, in the order the record gives them, from its markdown links to the local server. */
function linksIn(file: string): string[] {
  const text = fs.readFileSync(file, "utf8");
  return [...text.matchAll(/^\[(http:\/\/localhost:8999\/\?[^\]]+)\]\(/gmu)].map(match => match[1]);
}

function realRows(): Row[] {
  const seen = linksIn(path.join(DAY, "Screenshots", "links-seen-again", "README.md"));
  const printedLinks = linksIn(path.join(DAY, "Screenshots", "link-command", "README.md"));
  if (seen.length !== 17 || printedLinks.length !== 4) throw new Error(`Expected 17 and 4 links, found ${seen.length} and ${printedLinks.length}.`);
  const labelled = [...seen.map((link, index) => [`L${String(index + 1).padStart(2, "0")}`, link] as const), ...printedLinks.map((link, index) => [`C${index + 1}`, link] as const)];
  return labelled.map(([label, link]) => {
    const query = link.slice(link.indexOf("?"));
    // The token as written: a query reader would turn its "+" into spaces, which the decompressor turns back.
    const token = /[?&]s=([^&]*)/u.exec(query)?.[1] ?? null;
    if (token !== null) {
      const payload = JSON.parse(decompressFromEncodedURIComponent(token)) as Payload;
      if (today(payload) !== `?s=${token}`) throw new Error(`${label}: its payload does not compress back to its token.`);
      return rowOf(label, label.startsWith("L") ? "links-seen-again" : "link-command", payload, LOCAL);
    }
    // A plain link: the state the page's own reader of plain links finds in it, written by the page's own writer.
    const nav = parseNavigation(query);
    const snapshot: UrlStateSnapshot = {
      ...DEFAULT_SNAPSHOT, view: nav.view, perspective: nav.perspective ?? "2d", spatialLayout: nav.spatialLayout ?? "connections",
      selectedNodeId: nav.nodeId, openDirectories: nav.openDirectories
    };
    const row = rowOf(label, `plain link (${query.length} characters as written)`, snapshotToPayload(snapshot) as Payload, LOCAL);
    if (`?s=${compressSnapshot(snapshot)}` !== row.forms.today) throw new Error(`${label}: the probe's today differs from compressSnapshot.`);
    return row;
  });
}

// ─── Built states ───────────────────────────────────────────────────

interface Estate { name: string; graph: LiveDocGraph; root: string; config: LiveDocumentationConfig; pins: string[]; directories: string[]; destinations: string[] }

/** A graph's seeded pin sequence (one per file, whole or one symbol), its seeded directories, and its path ends. */
function estateOf(name: string, graph: LiveDocGraph, root: string, config: LiveDocumentationConfig): Estate {
  const nodes = [...explorerGraphOf(graph).nodes].sort((a, b) => a.id.localeCompare(b.id));
  const random = seeded(PIN_SEED);
  const order = shuffled(nodes, random);
  const pins = order.map(node => {
    const symbolic = random() < 0.5 && node.publicSymbols.length > 0;
    return symbolic ? `${node.id}#${node.publicSymbols[Math.floor(random() * node.publicSymbols.length)]}` : node.id;
  });
  const directories = new Set<string>();
  for (const node of nodes) {
    const parts = node.id.split("/");
    for (let i = 1; i < parts.length; i += 1) directories.add(parts.slice(0, i).join("/"));
  }
  return { name, graph, root, config, pins, directories: shuffled([...directories].sort(), seeded(DIRECTORY_SEED)), destinations: order.map(node => node.id) };
}

interface Shape { pins: number; directories: number; reading: boolean; to: boolean; commit: boolean; threeD: boolean; layout: boolean }

const shapeName = (shape: Shape): string => [
  `${shape.pins} pin${shape.pins === 1 ? "" : "s"}`,
  shape.directories ? `${shape.directories} dirs` : "",
  shape.reading ? "reading" : "",
  shape.to ? "path end" : "",
  shape.commit ? "commit" : "",
  shape.threeD ? "3D Structure, related docs" : "",
  shape.layout ? "with l" : "no l"
].filter(Boolean).join(", ");

const snapshotCache = new Map<string, UrlStateSnapshot>();

/** The link command's own state for a shape, with the reading choices and commit the command does not take added on. */
function builtSnapshot(estate: Estate, shape: Shape): UrlStateSnapshot {
  const key = `${estate.name}|${JSON.stringify({ ...shape, layout: true })}`;
  let snapshot = snapshotCache.get(key);
  if (!snapshot) {
    const pinTyped = estate.pins.slice(0, shape.pins);
    const request: LinkRequest = {
      retained: [...pinTyped.map(typed => ({ kind: "pin" as const, typed })), ...estate.directories.slice(0, shape.directories).map(typed => ({ kind: "open" as const, typed }))],
      threeD: shape.threeD,
      ...(shape.threeD ? { layout: "structure" as const } : {}),
      ...(shape.to ? { to: estate.destinations[estate.destinations.length - 1] } : {}),
      display: shape.threeD ? { relatedDocs: true } : {}
    };
    snapshot = snapshotOf(request, estate.graph, estate.root, estate.config);
    if (shape.reading) {
      snapshot = { ...snapshot, reading: snapshot.pinSet.entries.map((pin, index) => ({ nodeId: pin.nodeId, ...(pin.symbol !== "*" ? { symbol: pin.symbol } : {}), open: index % 2 === 0 })) };
    }
    if (shape.commit) snapshot = { ...snapshot, commit: COMMIT };
    snapshotCache.set(key, snapshot);
  }
  if (shape.layout) return snapshot;
  const { layout: _layout, ...without } = snapshot;
  return without;
}

function builtRow(estate: Estate, shape: Shape): Row {
  const snapshot = builtSnapshot(estate, shape);
  const payload = snapshotToPayload(snapshot) as Payload;
  if (`?s=${compressSnapshot(snapshot)}` !== today(payload)) throw new Error("The probe's today differs from compressSnapshot.");
  return rowOf(`${estate.name}: ${shapeName(shape)}`, `snapshotOf over ${estate.name}`, payload, SITE);
}

const BASE: Omit<Shape, "pins" | "layout"> = { directories: 0, reading: false, to: false, commit: false, threeD: false };
const EVERYTHING: Omit<Shape, "pins" | "layout"> = { directories: 10, reading: true, to: true, commit: true, threeD: true };

/** The shapes built over a graph; a pin count above the graph's files is its every file, built once. */
function builtShapes(estate: Estate): Shape[] {
  const shapes: Shape[] = [];
  const cap = (pins: number): number => Math.min(pins, estate.pins.length);
  for (const layout of [true, false]) {
    for (const pins of [1, 5, 20, 50]) shapes.push({ ...BASE, pins: cap(pins), layout });
    for (const variant of [{ directories: 3 }, { directories: 10 }, { reading: true }, { to: true }, { commit: true }]) shapes.push({ ...BASE, ...variant, pins: cap(20), layout });
    for (const pins of [20, 50]) shapes.push({ ...EVERYTHING, pins: cap(pins), layout });
  }
  return [...new Map(shapes.map(shape => [shapeName(shape), shape])).values()];
}

// ─── The limits ─────────────────────────────────────────────────────

/** What is measured against a limit: the whole address, its path and query (what a server reads), or the address percent-encoded (what Safe Links wraps). */
type Measure = "address" | "request" | "wrapped";

interface Limit { name: string; characters: number; measure: Measure; note: string }

/** The limits, each with the source the README cites for it; `unconfirmed` where no primary source gave the number. */
const LIMITS: Limit[] = [
  { name: "Internet Explorer (legacy)", characters: 2083, measure: "address", note: "refused" },
  { name: "Outlook desktop before build 16116 (Safe Links wrapped)", characters: 2084, measure: "wrapped", note: "truncated; lower bound, the wrapper's own text not counted" },
  { name: "Slack's recommended message length", characters: 4000, measure: "address", note: "advice, not a cut" },
  { name: "RFC 9110's floor every server should accept", characters: 8000, measure: "request", note: "a floor, not a ceiling" },
  { name: "GitHub Pages (Fastly's and nginx's 8 KB, unconfirmed for Pages)", characters: 8192, measure: "request", note: "414 URI Too Long" },
  { name: "Outlook desktop from build 16116 (Safe Links wrapped)", characters: 8192, measure: "wrapped", note: "truncated; lower bound" },
  { name: "Chromium's address bar display", characters: 32768, measure: "address", note: "display cut only" },
  { name: "Slack message", characters: 40000, measure: "address", note: "truncated" },
  { name: "GitHub comment body (unconfirmed)", characters: 65536, measure: "address", note: "refused" },
  { name: "Teams message, recommended (80 KB)", characters: 81920, measure: "address", note: "delivery not guaranteed beyond" },
  { name: "Firefox standard URL", characters: 1048576, measure: "address", note: "refused" },
  { name: "Chromium and Edge", characters: 2097152, measure: "address", note: "navigation gets an empty URL" }
];

const SITE_PATH = new URL(`${SITE}/`).pathname;

function measured(query: string, measure: Measure): number {
  const address = `${SITE}/${query}`;
  return measure === "address" ? address.length : measure === "request" ? `${SITE_PATH}${query}`.length : encodeURIComponent(address).length;
}

/** Up to this many pins, every count is tried in turn, so the first crossing found is exact. */
const SCANNED = 200;

/**
 * The fewest pins at which a form passes a limit, over prefixes of the seeded pin sequence: every count up to
 * {@link SCANNED}, which is exact; beyond it, doubling then halving, which finds a count whose address passes and whose
 * one-fewer does not (compression is not strictly monotonic, so there a neighbouring count may also cross). Null means
 * that even every file pinned stays within.
 */
function crossing(estate: Estate, form: keyof Forms, limit: Limit, lengthAt: (pins: number) => Forms): number | null {
  return firstWhere(estate.pins.length, pins => measured(lengthAt(pins)[form], limit.measure) > limit.characters);
}

/** The fewest pins, from 1 to `max`, at which `passes` first holds, searched as {@link crossing} says. */
function firstWhere(max: number, passes: (pins: number) => boolean): number | null {
  for (let pins = 1; pins <= Math.min(max, SCANNED); pins += 1) if (passes(pins)) return pins;
  if (max <= SCANNED || !passes(max)) return null;
  let low = SCANNED;
  let high = Math.min(max, SCANNED * 2);
  while (high < max && !passes(high)) { low = high; high = Math.min(max, high * 2); }
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (passes(middle)) high = middle; else low = middle;
  }
  return high;
}

// ─── Printing ───────────────────────────────────────────────────────

const FORMS = Object.keys(FORM_NAMES) as Array<keyof Forms>;
const n = (value: number): string => value.toLocaleString("en-US");

function lengthsTable(rows: Row[], how: boolean): void {
  say(`| State | JSON bytes | ${FORMS.map(form => FORM_NAMES[form]).join(" | ")} |${how ? " Source |" : ""}`);
  say(`| --- | ---: | ${FORMS.map(() => "---:").join(" | ")} |${how ? " --- |" : ""}`);
  for (const row of rows) say(`| ${row.label} | ${n(row.jsonBytes)} | ${FORMS.map(form => n(row.lengths[form])).join(" | ")} |${how ? ` ${row.how} |` : ""}`);
}

function anatomyTable(rows: Row[]): void {
  const keys = Object.keys(FIELD_NAMES).filter(key => key !== "v" && rows.some(row => row.anatomy[key]));
  say(`| Field | ${rows.map(row => row.label).join(" | ")} |`);
  say(`| --- | ${rows.map(() => "---:").join(" | ")} |`);
  for (const key of keys) {
    say(`| \`${key}\` ${FIELD_NAMES[key]}${(LIST_FIELDS as readonly string[]).includes(key) ? " (list)" : ""} | ${rows.map(row => row.anatomy[key] ? `${n(row.anatomy[key].json)} / ${n(row.anatomy[key].token)}` : "").join(" | ")} |`);
  }
  say(`| whole: JSON / token | ${rows.map(row => `${n(row.jsonBytes)} / ${n(row.lengths.today - 3)}`).join(" | ")} |`);
}

function shareTable(rows: Row[]): Record<string, { json: number; token: number }> {
  const totals: Record<string, { json: number; token: number }> = {};
  let json = 0;
  let token = 0;
  for (const row of rows) {
    json += row.jsonBytes;
    token += row.lengths.today - 3;
    for (const [key, cost] of Object.entries(row.anatomy)) {
      totals[key] ??= { json: 0, token: 0 };
      totals[key].json += cost.json;
      totals[key].token += cost.token;
    }
  }
  const percent = (part: number, whole: number): string => `${(100 * part / whole).toFixed(1)}%`;
  say("| Field | Share of the JSON | Share of the token (left out alone) |");
  say("| --- | ---: | ---: |");
  const out: Record<string, { json: number; token: number }> = {};
  for (const [key, cost] of Object.entries(totals).sort((a, b) => b[1].json - a[1].json)) {
    out[key] = { json: cost.json / json, token: cost.token / token };
    say(`| \`${key}\` ${FIELD_NAMES[key]} | ${percent(cost.json, json)} | ${percent(cost.token, token)} |`);
  }
  return out;
}

async function main(): Promise<void> {
  const input = await readConfiguration(ROOT, undefined);
  const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...input });
  const repository = estateOf("repository", await readLiveDocGraph({ workspaceRoot: ROOT, config }), ROOT, config);

  const estateDir = copyFixture(path.join(ROOT, "tests/integration/programs/csharp/estate"), "address-anatomy-estate-");
  try {
    const estateConfig = normalizeLiveDocumentationConfig();
    const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };
    await generateLiveDocs({ workspaceRoot: estateDir, config: estateConfig, logger: quiet });
    const estate = estateOf("estate", await readLiveDocGraph({ workspaceRoot: estateDir, config: estateConfig }), estateDir, estateConfig);

    const real = realRows();
    const built = [repository, estate].flatMap(graph => builtShapes(graph).map(shape => builtRow(graph, shape)));

    say(`Measured at commit ${COMMIT}. Lengths are characters of the query, from its "?". Built states are written for ${SITE}/ (${SITE.length + 1} characters before the query); the day's links for ${LOCAL}/ (${LOCAL.length + 1}).`);
    say(`Graphs: repository ${repository.pins.length} files, estate ${estate.pins.length} files.`);
    say();
    say("## The twenty-one links of 2026-11-29");
    say();
    lengthsTable(real, true);
    say();
    say("## Built states");
    say();
    lengthsTable(built, false);
    say();

    const pick = (label: string): Row => [...real, ...built].find(row => row.label === label)!;
    const anatomyRows = [pick("L15"), pick("C3"), pick("repository: 20 pins, with l"), pick("repository: 20 pins, 10 dirs, reading, path end, commit, 3D Structure, related docs, with l"), pick(`estate: ${shapeName({ ...EVERYTHING, pins: estate.pins.length, layout: true })}`)];
    say("## Each field's cost: bytes in the JSON / characters the token loses when the field alone is left out");
    say();
    say(anatomyRows.map((row, index) => `${index + 1}. ${row.label}`).join("\n"));
    say();
    anatomyTable(anatomyRows);
    say();
    say("## Each field's share over every built state carrying the layout block");
    say();
    const sharesWith = shareTable(built.filter(row => row.payload.l));
    say();
    say("## Each field's share over every built state without it");
    say();
    const sharesWithout = shareTable(built.filter(row => !row.payload.l));
    say();

    // Limits: the fewest pins at which each form passes each limit, over two series and both graphs.
    const crossings: Array<Record<string, unknown>> = [];
    say("## The fewest pins at which each form passes each limit");
    say();
    say("Each cell: Today / Readable / Hybrid, each list / Hybrid, lists in one. \"-\" means not passed even with every file of the graph pinned.");
    for (const [seriesName, series] of [["pins only, 2D", BASE], ["pins with 10 dirs, reading choices, path end, commit, 3D", EVERYTHING]] as const) {
      for (const layout of [true, false]) {
        say();
        say(`### ${seriesName}, ${layout ? "with" : "without"} the layout block`);
        say();
        say(`| Limit | Characters | Measured | ${[repository, estate].map(graph => `${graph.name} (${graph.pins.length} files)`).join(" | ")} |`);
        say("| --- | ---: | --- | --- | --- |");
        const memo = new Map<string, Forms>();
        const lengthAt = (graph: Estate) => (pins: number): Forms => {
          const key = `${graph.name}|${pins}`;
          let forms = memo.get(key);
          if (!forms) {
            forms = formsOf(snapshotToPayload(builtSnapshot(graph, { ...series, pins, layout })) as Payload);
            memo.set(key, forms);
          }
          return forms;
        };
        for (const limit of LIMITS) {
          const cells = [repository, estate].map(graph => FORMS.map(form => {
            const count = crossing(graph, form, limit, lengthAt(graph));
            crossings.push({ series: seriesName, layout, graph: graph.name, form, limit: limit.name, characters: limit.characters, measure: limit.measure, pins: count });
            return count === null ? "-" : String(count);
          }).join(" / "));
          say(`| ${limit.name} | ${n(limit.characters)} | ${limit.measure} | ${cells.join(" | ")} |`);
        }
        const everyFile = [repository, estate].map(graph => FORMS.map(form => n(measured(lengthAt(graph)(graph.pins.length)[form], "address"))).join(" / "));
        say(`| Address with every file pinned | | address | ${everyFile.join(" | ")} |`);
        const overtakes = [repository, estate].map(graph => firstWhere(graph.pins.length, pins => lengthAt(graph)(pins).today.length < lengthAt(graph)(pins).readable.length));
        say(`| Fewest pins at which Today is shorter than Readable | | | ${overtakes.map(count => count === null ? "-" : String(count)).join(" | ")} |`);
        crossings.push({ series: seriesName, layout, todayShorterThanReadableFrom: Object.fromEntries([repository, estate].map((graph, index) => [graph.name, overtakes[index]])) });
        crossings.push({ series: seriesName, layout, everyFilePinned: Object.fromEntries([repository, estate].map(graph => [graph.name, Object.fromEntries(FORMS.map(form => [form, measured(lengthAt(graph)(graph.pins.length)[form], "address")]))])) });
      }
    }
    say();

    // Examples: the literal addresses a person would be handed.
    const examples = [pick("L05"), pick("C1"), pick("repository: 5 pins, no l"), pick("estate: 5 pins, no l"), pick("repository: 20 pins, 3 dirs, no l")];
    say("## Example addresses");
    for (const row of examples) {
      say();
      say(`### ${row.label}`);
      for (const form of FORMS) {
        say();
        say(`${FORM_NAMES[form]}, ${n(row.base.length + 1 + row.lengths[form])} characters:`);
        say();
        say("```text");
        say(`${row.base}/${row.forms[form]}`);
        say("```");
      }
    }

    fs.writeFileSync(path.join(HERE, "printed.txt"), `${printed.join("\n")}\n`);
    fs.writeFileSync(path.join(HERE, "measurements.json"), `${JSON.stringify({
      commit: COMMIT, site: SITE, local: LOCAL, pinSeed: PIN_SEED, directorySeed: DIRECTORY_SEED,
      graphs: { repository: repository.pins.length, estate: estate.pins.length },
      limits: LIMITS,
      rows: [...real, ...built].map(row => ({ label: row.label, how: row.how, jsonBytes: row.jsonBytes, lengths: row.lengths, anatomy: row.anatomy, payload: row.payload, forms: row.forms })),
      shares: { withLayout: sharesWith, withoutLayout: sharesWithout },
      crossings
    }, null, 1)}\n`);
  } finally {
    fs.rmSync(estateDir, { recursive: true, force: true });
  }
}

void main();
