/**
 * The grammar of a board.
 *
 * @remarks
 * A board is the text a person writes about an estate: the things on it, what
 * each one is and where its docs come from, what it holds, the doors it
 * promises, the connections no scan can see, how each kind is drawn, and where
 * each thing sits. It is a markdown file in the Live Doc family, and this
 * module is the only place that knows its shape: {@link renderBoard} writes a
 * {@link Board} out and {@link parseBoard} reads one back, refusing anything the
 * grammar does not describe, and the two are inverses as `renderLiveDoc` and
 * `parseLiveDoc` are. The strict sections carry no `LIVE-DOC` markers, because
 * a person writes them; {@link lintBoard} checks what the grammar alone cannot.
 * Nothing here reads the docs: `boardGraph.ts` joins a board to the graph.
 *
 * @module
 */

import { LiveDocSyntaxError, Reader, symbolName, type SymbolBlock } from "./document";
import { OPENING_KINDS } from "./openings";

// ============================================================================
// The model
// ============================================================================

/** A board, as written to disk: everything the file says and nothing else. */
export interface Board {
  /** The title line. */
  title: string;
  /** The `Layer` line: one above a file's doc. */
  layer: number;
  /** The authored block, verbatim, with no leading or trailing blank lines. */
  authored: string;
  /** The `Things` section, in order. */
  things: Thing[];
  /** The `Connections` section, in order. */
  connections: Connection[];
  /** The `Legend` section; empty when the section is absent. */
  legend: LegendEntry[];
  /** The `Layout` section; empty when the section is absent. */
  layout: Placement[];
  /** The `Stories` section, in order; absent when the board tells none. */
  stories?: Story[];
}

/** An ordered account of the board in its author's words, told one step at a time. */
export interface Story {
  /** Unique on the board: a link names a story by it. */
  title: string;
  steps: StoryStep[];
}

/** One step of a story: what it stands on, and the sentence said there. What the map shows of it follows from the map's own rules. */
export interface StoryStep {
  /** A thing of the board, a door of one (`gateway.POST api/payments`), or an address in the scan from the board's folder. */
  at: string;
  /** For a step along a connection: the thing, or the door, at its other end. */
  to?: string;
  /** What is said, as plain text. */
  words: string;
  /** The moment this step and those after it belong to, where the story moves in time: "That night". */
  when?: string;
}

/** An authored external hyperlink attached to a thing on the board (for example a repository, branch, or runbook). */
export interface BoardLink {
  label: string;
  url: string;
}

/** Anything on the board: a system, a database, a person, a region that holds others. */
export interface Thing {
  /** Unique on the board; letters, digits, `_` and `-`. */
  name: string;
  /** Any word, drawn through the legend. */
  kind?: string;
  /** Not built yet: drawn as clear glass. A thing without it and without a folder exists, and its inside was not read. */
  proposed?: true;
  /** What the thing is for, in one sentence of the author's. */
  about?: string;
  /** A folder, live or a snapshot, as a plain path relative to the board. Absent when no folder represents this thing in the scan. */
  from?: string;
  /** Doors the thing promises, whether or not a scan finds them. */
  serves: Door[];
  /** The things inside this one, which is drawn around them. */
  holds: string[];
  /** External web links authored on the board (for example a repo, primary branch, or runbook). */
  links?: BoardLink[];
}

/** An opening a thing serves: its name and the opening kind the docs use. */
export interface Door {
  name: string;
  kind: string;
}

/** A connection no scan can see, with `declared` as its basis. */
export interface Connection {
  from: string;
  to: string;
  /** A dependency beneath the piece, separate from its exchanges through doors. */
  dependency?: true;
  /** An opening the target serves or declares. */
  door?: string;
  /** The technology, when the door does not say it. */
  over?: string;
  /** Not built yet. */
  proposed?: true;
}

/** How a kind is drawn: a shape for a thing that holds nothing, a tint for one that holds things. */
export interface LegendEntry {
  kind: string;
  as: string;
}

/** Where a thing sits on the board plane, in board units. */
export interface Placement {
  name: string;
  x: number;
  y: number;
}

/** The shapes the tool ships. */
export const SHAPES: ReadonlySet<string> = new Set(["cube", "tile", "drum", "figure", "sheet", "cloud"]);

/** The tints the tool ships, drawn light on the white board and deep on the dark one. */
export const TINTS: ReadonlySet<string> = new Set(["blue", "orange", "green", "grey", "violet", "rose"]);

/** The opening kinds a door may have: the kinds the docs already publish. */
export const DOOR_KINDS: ReadonlySet<string> = OPENING_KINDS;

/**
 * The doors one symbol of a doc is: the symbol itself where its kind is an opening's (a procedure, a table, an address a
 * configuration listens on, a route no named symbol answers), and each opening it carries (`SymbolBlock.openings`: a
 * controller's action and the routes it answers). A contract it declares (`SymbolBlock.contracts`) is no door.
 */
export function symbolDoors(symbol: Pick<SymbolBlock, "name" | "kind" | "openings">): Door[] {
  const doors: Door[] = DOOR_KINDS.has(symbol.kind) ? [{ name: symbolName(symbol), kind: symbol.kind }] : [];
  for (const opening of symbol.openings ?? []) {
    if (DOOR_KINDS.has(opening.kind)) doors.push({ name: opening.name, kind: opening.kind });
  }
  return doors;
}

/**
 * The door of a symbol a dependency line lands on: the one whose name the line's label ends with (a line to an action
 * is labelled by the route it calls, `PaymentsController.POST api/payments`), else the symbol's only door; none where it
 * is no door, or where it is several and the label names none of them.
 */
export function doorLandedOn(symbol: Pick<SymbolBlock, "name" | "kind" | "openings">, label: string): Door | undefined {
  const doors = symbolDoors(symbol);
  return doors.find((door) => label === door.name || label.endsWith(`.${door.name}`)) ?? (doors.length === 1 ? doors[0] : undefined);
}

/** How the tool draws the kinds it knows when the legend does not say. */
export const DEFAULT_LEGEND: ReadonlyArray<LegendEntry> = [
  { kind: "web",      as: "cube"   },
  { kind: "service",  as: "cube"   },
  { kind: "program",  as: "cube"   },
  { kind: "library",  as: "tile"   },
  { kind: "database", as: "drum"   },
  { kind: "person",   as: "figure" },
  { kind: "cloud",    as: "blue"   },
  { kind: "on-prem",  as: "orange" }
];

// ============================================================================
// Vocabulary
// ============================================================================

const NO_THINGS = "_No things declared_";
const NO_CONNECTIONS = "_No connections declared_";

const NAME = "[A-Za-z0-9_-]+";
const THING_HEADING = new RegExp(`^#### \`(${NAME})\`$`, "u");
const KIND_LINE = /^- Kind: ([A-Za-z0-9_-]+)$/u;
const PROPOSED_LINE = /^- Proposed$/u;
const ABOUT_LINE = /^- About: (\S(?:.*\S)?)$/u;
const FROM_LINE = /^- From: `([^`]+)`$/u;
const SERVES_LINE = /^- Serves: (.+)$/u;
const SERVES_ITEM = /^`([^`]+)` \(([A-Za-z-]+)\)$/u;
const HOLDS_LINE = /^- Holds: (.+)$/u;
const HOLDS_ITEM = new RegExp(`^\`(${NAME})\`$`, "u");
const LINKS_LINE = /^- Links: (.+)$/u;
const CONNECTION_LINE = new RegExp(`^- \`(${NAME})\` (to|depends on) \`(${NAME})(?:\\.([^\`]+))?\`(?: over \`([^\`]+)\`)?(, proposed)?$`, "u");
const STORY_HEADING = /^### (\S(?:.*\S)?)$/u;
const WHEN_HEADING = /^#### (\S(?:.*\S)?)$/u;
const STEP_LINE = /^\d+\. `([^`]+)`(?: to `([^`]+)`)?: (\S(?:.*\S)?)$/u;
const LEGEND_LINE = new RegExp(`^- \`(${NAME})\` as ([a-z]+)$`, "u");
const NUMBER = "-?\\d+(?:\\.\\d+)?";
const PLACEMENT_LINE = new RegExp(`^- \`(${NAME})\` at (${NUMBER}), (${NUMBER})$`, "u");

/** Maximum character length accepted for an external board link URL. */
export const MAX_BOARD_LINK_URL_LENGTH = 2048;

/** Maximum character length accepted for an external board link label. */
export const MAX_BOARD_LINK_LABEL_LENGTH = 160;

// C0/C1 control characters, DEL, line/paragraph separators, and Unicode bidi overrides/isolates/marks.
// eslint-disable-next-line no-control-regex
const UNSAFE_BOARD_LINK_CHARS = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;

/**
 * Checks whether an authored external board URL satisfies the strict web-link contract:
 * literal `http://` or `https://` scheme parsed via `URL` with a non-empty hostname,
 * no embedded credentials, no whitespace or backslashes, no control/newline/bidi characters,
 * and within {@link MAX_BOARD_LINK_URL_LENGTH}.
 */
export function isSafeExternalBoardUrl(url: string): boolean {
  if (typeof url !== "string" || url.length === 0 || url.length > MAX_BOARD_LINK_URL_LENGTH) {
    return false;
  }
  if (url !== url.trim() || UNSAFE_BOARD_LINK_CHARS.test(url) || /[\s\\]/u.test(url)) {
    return false;
  }
  if (!/^https?:\/\/[^/]/iu.test(url)) {
    return false;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (!parsed.hostname) {
      return false;
    }
    if (parsed.username !== "" || parsed.password !== "") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isSafeBoardLinkLabel(label: string): boolean {
  const trimmed = label.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_BOARD_LINK_LABEL_LENGTH && !UNSAFE_BOARD_LINK_CHARS.test(label);
}

/** Filters authored board links down to entries with a safe label and a safe `http://` or `https://` URL. */
export function safeBoardLinks(links: readonly BoardLink[] | undefined): BoardLink[] {
  if (!links || links.length === 0) {
    return [];
  }
  const safe: BoardLink[] = [];
  for (const link of links) {
    if (isSafeBoardLinkLabel(link.label) && isSafeExternalBoardUrl(link.url)) {
      safe.push({ label: link.label.trim(), url: link.url });
    }
  }
  return safe;
}

// ============================================================================
// Rendering
// ============================================================================

/** Writes a board as markdown. The output always ends with one newline. */
export function renderBoard(board: Board): string {
  const lines: string[] = [];
  lines.push(`# ${board.title}`, "", "## Metadata", `- Layer: ${board.layer}`, "", "## Authored", ...board.authored.split("\n"), "", "## Declared", "", "### Things");
  if (board.things.length === 0) {
    lines.push(NO_THINGS);
  }
  for (const thing of board.things) {
    lines.push("", `#### \`${thing.name}\``);
    if (thing.kind) {
      lines.push(`- Kind: ${thing.kind}`);
    }
    if (thing.proposed) {
      lines.push("- Proposed");
    }
    if (thing.about) {
      lines.push(`- About: ${thing.about}`);
    }
    if (thing.from) {
      lines.push(`- From: \`${thing.from}\``);
    }
    if (thing.serves.length) {
      lines.push(`- Serves: ${thing.serves.map((door) => `\`${door.name}\` (${door.kind})`).join(", ")}`);
    }
    if (thing.holds.length) {
      lines.push(`- Holds: ${thing.holds.map((name) => `\`${name}\``).join(", ")}`);
    }
    if (thing.links?.length) {
      lines.push(`- Links: ${thing.links.map((link) => `[${link.label}](${link.url})`).join(", ")}`);
    }
  }
  lines.push("", "### Connections", ...(board.connections.length ? board.connections.map(renderConnection) : [NO_CONNECTIONS]));
  if (board.legend.length) {
    lines.push("", "## Legend", ...board.legend.map((entry) => `- \`${entry.kind}\` as ${entry.as}`));
  }
  if (board.layout.length) {
    lines.push("", "## Layout", ...board.layout.map((placement) => `- \`${placement.name}\` at ${placement.x}, ${placement.y}`));
  }
  if (board.stories?.length) {
    lines.push("", "## Stories");
    for (const story of board.stories) {
      lines.push("", `### ${story.title}`);
      let when: string | undefined;
      story.steps.forEach((step, index) => {
        if (step.when !== undefined && step.when !== when) {
          lines.push("", `#### ${step.when}`);
        }
        if (index === 0 || step.when !== when) {
          lines.push("");
        }
        when = step.when;
        lines.push(`${index + 1}. \`${step.at}\`${step.to ? ` to \`${step.to}\`` : ""}: ${step.words}`);
      });
    }
  }
  return `${lines.join("\n")}\n`;
}

function renderConnection(connection: Connection): string {
  const target = connection.door ? `${connection.to}.${connection.door}` : connection.to;
  return `- \`${connection.from}\` ${connection.dependency ? "depends on" : "to"} \`${target}\`${connection.over ? ` over \`${connection.over}\`` : ""}${connection.proposed ? ", proposed" : ""}`;
}

// ============================================================================
// Parsing
// ============================================================================

/** Reads a board back from markdown, refusing anything outside the grammar. */
export function parseBoard(text: string): Board {
  const reader = new Reader(text);
  const title = reader.expect(/^# (.+)$/u, "the title")[1];
  reader.expectBlank();
  reader.expectLine("## Metadata");
  const layer = Number(reader.expect(/^- Layer: (\d+)$/u, "the Layer line")[1]);
  reader.expectBlank();
  reader.expectLine("## Authored");
  const authored = reader.until((line) => line === "## Declared", "the Declared heading");
  if (authored.length === 0 || authored[authored.length - 1] !== "") {
    reader.fail("the authored block must end with one blank line");
  }
  authored.pop();
  if (authored.length === 0 || authored[0] === "" || authored[authored.length - 1] === "") {
    reader.fail("the authored block must not start or end with a blank line");
  }
  reader.expectLine("## Declared");
  reader.expectBlank();
  reader.expectLine("### Things");
  const things = parseThings(reader);
  // A board may end after its last thing, as one does that somebody has just begun by hand.
  if (!reader.atEnd()) reader.expectLine("### Connections");
  const connections = reader.atEnd() ? [] : parseListSection(reader, NO_CONNECTIONS, parseConnection);

  const board: Board = { title, layer, authored: authored.join("\n"), things, connections, legend: [], layout: [] };
  if (reader.atEnd()) {
    return board;
  }
  reader.expectBlank();
  if (reader.peek(0) === "## Legend") {
    reader.expectLine("## Legend");
    board.legend = parseListSection(reader, undefined, parseLegendEntry);
    if (reader.atEnd()) {
      return board;
    }
    reader.expectBlank();
  }
  if (reader.peek(0) === "## Layout") {
    reader.expectLine("## Layout");
    board.layout = parseListSection(reader, undefined, parsePlacement);
    if (reader.atEnd()) {
      return board;
    }
    reader.expectBlank();
  }
  reader.expectLine("## Stories");
  board.stories = parseStories(reader);
  return board;
}

/** The `Stories` section, to the end of the text: each story a heading, then its numbered steps, with a heading before those of another moment. */
function parseStories(reader: Reader): Story[] {
  const stories: Story[] = [];
  while (!reader.atEnd()) {
    reader.expectBlank();
    const story: Story = { title: reader.expect(STORY_HEADING, "a story's title")[1], steps: [] };
    let when: string | undefined;
    while (!reader.atEnd() && !STORY_HEADING.test(reader.peek(1) ?? "")) {
      reader.expectBlank();
      const moment = reader.take(WHEN_HEADING);
      if (moment) {
        when = moment[1];
        reader.expectBlank();
      }
      do {
        const step = reader.expect(STEP_LINE, "a step, as 1. `gateway`: what is said there");
        story.steps.push({ at: step[1], ...(step[2] ? { to: step[2] } : {}), words: step[3], ...(when !== undefined ? { when } : {}) });
      } while (!reader.atEnd() && reader.peek(0) !== "");
    }
    if (story.steps.length === 0) {
      reader.fail(`${story.title} has no steps`);
    }
    stories.push(story);
  }
  if (stories.length === 0) {
    reader.fail("the Stories section is empty");
  }
  return stories;
}

/** The `Things` section: each thing a heading and its detail lines, separated by blank lines, up to the Connections heading or the end. */
function parseThings(reader: Reader): Thing[] {
  const things: Thing[] = [];
  if (reader.peek(0) === NO_THINGS) {
    reader.expectLine(NO_THINGS);
    if (!reader.atEnd()) reader.expectBlank();
    return things;
  }
  while (!reader.atEnd() && reader.peek(0) !== "### Connections") {
    reader.expectBlank();
    if (reader.peek(0) === "### Connections") {
      break;
    }
    const heading = reader.expect(THING_HEADING, "a thing heading");
    const thing: Thing = { name: heading[1], serves: [], holds: [] };
    const kind = reader.take(KIND_LINE);
    if (kind) {
      thing.kind = kind[1];
    }
    if (reader.take(PROPOSED_LINE)) {
      thing.proposed = true;
    }
    const about = reader.take(ABOUT_LINE);
    if (about) {
      thing.about = about[1];
    }
    const from = reader.take(FROM_LINE);
    if (from) {
      thing.from = from[1];
    }
    const serves = reader.take(SERVES_LINE);
    if (serves) {
      thing.serves = serves[1].split(", ").map((item) => {
        const door = SERVES_ITEM.exec(item);
        if (!door) {
          throw new LiveDocSyntaxError(reader.lineNumber() - 1, `unexpected door ${JSON.stringify(item)} on ${thing.name}`);
        }
        return { name: door[1], kind: door[2] };
      });
    }
    const holds = reader.take(HOLDS_LINE);
    if (holds) {
      thing.holds = holds[1].split(", ").map((item) => {
        const held = HOLDS_ITEM.exec(item);
        if (!held) {
          throw new LiveDocSyntaxError(reader.lineNumber() - 1, `unexpected name ${JSON.stringify(item)} held by ${thing.name}`);
        }
        return held[1];
      });
    }
    const links: BoardLink[] = [];
    for (let linkLine = reader.take(LINKS_LINE); linkLine; linkLine = reader.take(LINKS_LINE)) {
      links.push(...parseLinksLine(linkLine[1], thing.name, reader.lineNumber() - 1));
    }
    if (links.length > 0) {
      thing.links = links;
    }
    if (!reader.atEnd() && reader.peek(0) !== "") {
      reader.fail(`unexpected line ${JSON.stringify(reader.peek(0))} under ${thing.name}`);
    }
    things.push(thing);
  }
  if (things.length === 0) {
    reader.fail(`the Things section is empty; say ${NO_THINGS}`);
  }
  return things;
}

/** Derives a safe display label (`host/path`, never credentials or query parameters) for a bare `http(s)://` URL. */
function deriveBareLinkLabel(raw: string): string {
  try {
    const parsed = new URL(raw);
    const cleanPath = parsed.pathname.replace(/\/+$/u, "");
    const base = `${parsed.hostname}${cleanPath}`;
    if (base) {
      return base.length > MAX_BOARD_LINK_LABEL_LENGTH ? base.slice(0, MAX_BOARD_LINK_LABEL_LENGTH) : base;
    }
  } catch {
    // Fall through to generic label when bare URL fails URL parsing.
  }
  return "link";
}

/**
 * Parses one `- Links:` detail value into {@link BoardLink} entries.
 * Accepts comma-separated Markdown links (`[Label](url)`) and bare `http(s)://` URLs.
 */
function parseLinksLine(rest: string, thingName: string, lineNumber: number): BoardLink[] {
  const parsed: BoardLink[] = [];
  let pos = 0;
  while (pos < rest.length) {
    if (rest[pos] === "[") {
      const closeBracket = rest.indexOf("]", pos + 1);
      if (closeBracket === -1 || rest[closeBracket + 1] !== "(") {
        throw new LiveDocSyntaxError(lineNumber, `unexpected link ${JSON.stringify(rest.slice(pos))} on ${thingName}`);
      }
      const label = rest.slice(pos + 1, closeBracket).trim();
      let depth = 1;
      let cursor = closeBracket + 2;
      while (cursor < rest.length && depth > 0) {
        if (rest[cursor] === "(") depth += 1;
        else if (rest[cursor] === ")") depth -= 1;
        if (depth > 0) cursor += 1;
      }
      if (depth !== 0) {
        throw new LiveDocSyntaxError(lineNumber, `unclosed link URL ${JSON.stringify(rest.slice(pos))} on ${thingName}`);
      }
      const url = rest.slice(closeBracket + 2, cursor).trim();
      if (!label || !url) {
        throw new LiveDocSyntaxError(lineNumber, `empty link label or URL on ${thingName}`);
      }
      parsed.push({ label, url });
      pos = cursor + 1;
    } else {
      const nextSep = rest.indexOf(", ", pos);
      const raw = (nextSep === -1 ? rest.slice(pos) : rest.slice(pos, nextSep)).trim();
      if (!/^https?:\/\/\S+$/iu.test(raw)) {
        throw new LiveDocSyntaxError(lineNumber, `unexpected link ${JSON.stringify(raw)} on ${thingName}`);
      }
      const label = deriveBareLinkLabel(raw);
      parsed.push({ label, url: raw });
      pos = nextSep === -1 ? rest.length : nextSep;
    }
    if (pos < rest.length) {
      if (rest.slice(pos, pos + 2) !== ", " || pos + 2 >= rest.length) {
        throw new LiveDocSyntaxError(lineNumber, `expected ", " between links on ${thingName}`);
      }
      pos += 2;
    }
  }
  if (parsed.length === 0) {
    throw new LiveDocSyntaxError(lineNumber, `empty Links line on ${thingName}`);
  }
  return parsed;
}

/** A section of `- ` lines running to a blank line or the end; `placeholder` is what an empty section says, when it may be empty. */
function parseListSection<T>(reader: Reader, placeholder: string | undefined, parse: (line: string, lineNumber: number) => T): T[] {
  const entries: T[] = [];
  if (placeholder !== undefined && reader.peek(0) === placeholder) {
    reader.expectLine(placeholder);
    return entries;
  }
  while (!reader.atEnd() && reader.peek(0) !== "") {
    const lineNumber = reader.lineNumber();
    entries.push(parse(reader.take(/^.*$/u)![0], lineNumber));
  }
  if (entries.length === 0) {
    reader.fail("the section is empty");
  }
  return entries;
}

function parseConnection(line: string, lineNumber: number): Connection {
  const match = CONNECTION_LINE.exec(line);
  if (!match) {
    throw new LiveDocSyntaxError(lineNumber, `unexpected connection line ${JSON.stringify(line)}`);
  }
  const [, from, verb, to, door, over, proposed] = match;
  const connection: Connection = { from, to };
  if (verb === "depends on") connection.dependency = true;
  if (door) connection.door = door;
  if (over) connection.over = over;
  if (proposed) connection.proposed = true;
  return connection;
}

function parseLegendEntry(line: string, lineNumber: number): LegendEntry {
  const match = LEGEND_LINE.exec(line);
  if (!match) {
    throw new LiveDocSyntaxError(lineNumber, `unexpected legend line ${JSON.stringify(line)}`);
  }
  return { kind: match[1], as: match[2] };
}

function parsePlacement(line: string, lineNumber: number): Placement {
  const match = PLACEMENT_LINE.exec(line);
  if (!match) {
    throw new LiveDocSyntaxError(lineNumber, `unexpected layout line ${JSON.stringify(line)}`);
  }
  return { name: match[1], x: Number(match[2]), y: Number(match[3]) };
}

// ============================================================================
// Lint
// ============================================================================

/** Something wrong with a board that the grammar alone cannot refuse. */
export interface BoardIssue {
  message: string;
}

/**
 * Checks what the grammar cannot: names unique and declared, a thing held by
 * at most one other and never by itself through any chain, door kinds and
 * legend words the tool knows, and a layout that names each thing once. What
 * needs the docs, a `From` that resolves and a door that is served, is checked
 * where the board meets the graph.
 */
export function lintBoard(board: Board): BoardIssue[] {
  const issues: BoardIssue[] = [];
  const names = new Set<string>();
  for (const thing of board.things) {
    if (names.has(thing.name)) {
      issues.push({ message: `${thing.name} is declared twice` });
    }
    names.add(thing.name);
    if (thing.proposed && thing.from !== undefined) {
      issues.push({ message: `${thing.name} is proposed and comes from ${thing.from}: what has a folder is built` });
    }
  }
  const declared = (name: string, where: string): void => {
    if (!names.has(name)) {
      issues.push({ message: `${where} names ${name}, which is not declared` });
    }
  };

  const heldBy = new Map<string, string>();
  const holds = new Map<string, string[]>();
  for (const thing of board.things) {
    const doors = new Set<string>();
    for (const door of thing.serves) {
      if (!DOOR_KINDS.has(door.kind)) {
        issues.push({ message: `${thing.name} serves ${door.name} as ${door.kind}, which is not an opening kind` });
      }
      if (doors.has(door.name)) {
        issues.push({ message: `${thing.name} serves ${door.name} twice` });
      }
      doors.add(door.name);
    }
    for (const held of thing.holds) {
      declared(held, thing.name);
      const other = heldBy.get(held);
      if (other !== undefined) {
        issues.push({ message: `${held} is held by both ${other} and ${thing.name}` });
      }
      heldBy.set(held, thing.name);
      holds.set(thing.name, [...(holds.get(thing.name) ?? []), held]);
    }
    for (const link of thing.links ?? []) {
      const labelOk = isSafeBoardLinkLabel(link.label);
      if (!labelOk) {
        issues.push({ message: `${thing.name} has a link with an invalid label` });
      }
      if (!isSafeExternalBoardUrl(link.url)) {
        const ref = labelOk ? `link "${link.label.trim()}"` : "a link";
        issues.push({
          message: `${thing.name} has ${ref} with an unsafe or invalid external URL (only http:// and https:// URLs without credentials or control characters are allowed)`
        });
      }
    }
  }
  for (const name of names) {
    const through = holdsItself(name, holds);
    if (through) {
      issues.push({ message: `${name} holds itself through ${through.join(", ")}` });
    }
  }

  for (const connection of board.connections) {
    declared(connection.from, "a connection");
    declared(connection.to, "a connection");
    if (connection.dependency) {
      const label = `${connection.from} depends on ${connection.to}`;
      if (holds.has(connection.from) || holds.has(connection.to)) {
        issues.push({ message: `${label}: a dependency joins two pieces` });
      }
      if (connection.door) {
        issues.push({ message: `${label}: a dependency cannot name a door` });
      }
    }
    if (connection.from === connection.to) {
      issues.push({ message: `${connection.from} connects to itself` });
    }
  }
  for (const entry of board.legend) {
    if (!SHAPES.has(entry.as) && !TINTS.has(entry.as)) {
      issues.push({ message: `the legend draws ${entry.kind} as ${entry.as}, which is neither a shape nor a tint` });
    }
  }
  const placed = new Set<string>();
  for (const placement of board.layout) {
    declared(placement.name, "the layout");
    if (placed.has(placement.name)) {
      issues.push({ message: `the layout places ${placement.name} twice` });
    }
    placed.add(placement.name);
  }
  const told = new Set<string>();
  for (const story of board.stories ?? []) {
    if (told.has(story.title)) {
      issues.push({ message: `two stories are called ${story.title}` });
    }
    told.add(story.title);
  }
  return issues;
}

/** The things a thing reaches by holding, if they lead back to it: the ones in between, or nothing. */
function holdsItself(name: string, holds: Map<string, string[]>): string[] | undefined {
  const visited = new Set<string>();
  const walk = (current: string, path: string[]): string[] | undefined => {
    for (const held of holds.get(current) ?? []) {
      if (held === name) {
        return path;
      }
      if (!visited.has(held)) {
        visited.add(held);
        const found = walk(held, [...path, held]);
        if (found) {
          return found;
        }
      }
    }
    return undefined;
  };
  return walk(name, []);
}

/** The legend entry for a kind: the board's own, or the tool's default, or nothing. */
export function legendFor(board: Board, kind: string | undefined): LegendEntry | undefined {
  if (kind === undefined) {
    return undefined;
  }
  return board.legend.find((entry) => entry.kind === kind) ?? DEFAULT_LEGEND.find((entry) => entry.kind === kind);
}
