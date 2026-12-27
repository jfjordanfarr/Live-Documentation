/**
 * What the steps of a board's stories stand on.
 *
 * @remarks
 * A person writes a step as they would say it: a thing of the board, a door of one, a connection between two, or a
 * file or a public name in the scan. {@link resolveStories} finds what each means on this board and in this scan, as
 * the one spelling a held thing has everywhere (`address.ts`), so that the page, a link and the command line show the
 * same thing for the same step. A step that means nothing any more is kept, with its fault said: a story must not
 * lose a step in silence, and must not show another thing in its place.
 *
 * What a step shows beside its subject is not written here or in the board. It follows from the map's own rule: the
 * thing pressed, and what is one step from it (the owner's work map, 2026-12-26: "it would all be based on one simple
 * ruleset").
 *
 * A path that a search found is a story nobody wrote. {@link tellPath} tells it in the scan's own words, and from one
 * system into the next it goes out over the board (the owner, 2026-12-12).
 *
 * @module
 */
import { formatAddress, formatHeld, parseAddress, resolveAddress, type Address, type Held } from "./address";
import type { Board, Story, StoryStep, Thing } from "./board";
import { symbolName } from "./document";
import { fileAt, type EdgeBasis, type GraphEdge, type LiveDocGraph } from "./graph";
import { stepAddress, type Route } from "./pathfind";

/** What a step needs to know of a thing on the board: its name, whether it holds others, and the doors it serves. */
interface Told {
  thing: Thing;
  doors: readonly { name: string }[];
}

/** What a step needs to know of a wire between two of them. */
interface Joined {
  from: string;
  to: string;
  door?: { name: string };
  basis: EdgeBasis | "source" | "declared";
  dependency?: true;
  incidental?: true;
  over?: string;
}

/** The same two as the join gives them, with the files of each thing and the references behind each wire. */
type WithFiles = Told & { files: readonly string[] };
type Scanned = Joined & { lines: readonly { from: string; to: string }[] };

/** A step and what it stands on. */
export interface ToldStep extends StoryStep {
  /** What it stands on, as a held thing is written; absent where it stands on nothing any more. */
  held?: string;
  /** All that it shows at once, where it is about a whole way: the lines of the board, in the order walked. */
  all?: string[];
  /** Why it stands on nothing. */
  fault?: string;
}

/** A story with its steps found. */
export interface ToldStory extends Story {
  steps: ToldStep[];
}

type Found = { held: Held } | { fault: string };

/** Finds what every step of a board's stories stands on. `inFolder` spells a path written from the board's folder as the scan spells it. */
export function resolveStories(board: Board, things: readonly Told[], wires: readonly Joined[], graph: LiveDocGraph, inFolder: (path: string) => string | undefined): ToldStory[] {
  const byName = new Map(things.map((entry) => [entry.thing.name, entry]));

  const thingAt = (name: string): Address | undefined => {
    const entry = byName.get(name);
    return entry && addressOfThing(entry.thing);
  };
  /** A door by its thing and its name; the first dot parts the two, as on a connection's line. */
  const doorAt = (text: string): { thing: string; door: string } | undefined => {
    const dot = text.indexOf(".");
    return dot > 0 && byName.has(text.slice(0, dot)) ? { thing: text.slice(0, dot), door: text.slice(dot + 1) } : undefined;
  };

  const connection = (from: string, to: string): Found => {
    const door = byName.has(to) ? undefined : doorAt(to);
    const target = door?.thing ?? to;
    const start = thingAt(from), end = thingAt(target);
    if (!start || !end) return { fault: `${start ? target : from} is not on this board` };
    const between = wires.filter((wire) => wire.from === from && wire.to === target && !wire.incidental && (door === undefined || wire.door?.name === door.door));
    // A call before a dependency of one's code on the other's, and what the scan found before what a person wrote.
    const best = [...between].sort((a, b) => weight(a) - weight(b))[0];
    if (!best) return { fault: `nothing joins ${from} to ${to}: say it under Connections` };
    return { held: heldWire(best, start, end) };
  };

  const inScan = (text: string): Found => {
    const hash = text.indexOf("#");
    const path = inFolder(hash === -1 ? text : text.slice(0, hash));
    const parsed = path === undefined ? undefined : parseAddress(`${path}${text.endsWith("/") ? "/" : ""}${hash === -1 ? "" : text.slice(hash)}`);
    if (!parsed?.ok) return { fault: `${text} is not a thing of this board or a file under it` };
    const found = resolveAddress({ files: graph.files }, parsed.value);
    if (found.outcome === "one") return { held: found.thing.kind === "row" && found.thing.address ? found.thing.address : parsed.value };
    return { fault: found.outcome === "several" ? `${text} names ${found.candidates.length} things of the scan` : `${text} is not in this scan` };
  };

  const subject = (step: StoryStep): Found => {
    if (step.to !== undefined) return connection(step.at, step.to);
    const thing = thingAt(step.at);
    if (thing) return { held: thing };
    const door = doorAt(step.at);
    if (door && byName.get(door.thing)!.doors.some((served) => served.name === door.door)) return { held: { kind: "door", name: step.at } };
    // A file at the board's own folder also has a dot in its name: the scan is asked before a door is called missing.
    const scanned = inScan(step.at);
    return "held" in scanned || !door ? scanned : { fault: `${door.thing} serves no ${door.door}` };
  };

  return (board.stories ?? []).map((story) => ({
    ...story,
    steps: story.steps.map((step) => {
      const found = subject(step);
      return "held" in found ? { ...step, held: formatHeld(found.held) } : { ...step, fault: found.fault };
    })
  }));
}

const addressOfThing = (thing: Pick<Thing, "name" | "holds">): Address => ({ kind: thing.holds.length > 0 ? "region" : "system", name: thing.name });

/** A wire of the board as a thing held: from its start to the door it lands on, or to the thing at its end. */
function heldWire(wire: Joined, from: Address, to: Address): Held {
  const label = wire.basis === "declared" ? [wire.dependency ? "depends on" : "", wire.over !== undefined ? `over ${wire.over}` : ""].filter(Boolean).join(" ") : "";
  return { from, to: wire.door ? { kind: "door", name: `${wire.to}.${wire.door.name}` } : to, kind: wire.basis, ...(label ? { label } : {}) };
}

// ============================================================================
// A found path, told
// ============================================================================

/**
 * Tells a found path as a story, from the end asked from to the end asked for: a step for each file, and on a board one
 * for each way out of a system into the next, before them one that shows the whole way. Every sentence is the scan's:
 * what the author wrote of the file or the name, or else which names lead from one file to the other. The direction the
 * code runs in is the sentences' own, whichever end was asked from.
 */
export function tellPath(route: Pick<Route, "direction" | "steps">, graph: LiveDocGraph, board?: { things: readonly WithFiles[]; wires: readonly Scanned[] }): ToldStory {
  const { steps: files } = route, name = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
  const owner = new Map((board?.things ?? []).flatMap((entry) => entry.files.map((file) => [file, entry.thing] as const)));
  const systems = files.map((step) => owner.get(step.path));

  /** What leads from the file before to this one, or back, as the code has it. */
  const joints = files.slice(1).map((step, i) => {
    const [user, provider] = route.direction === "outbound" ? [files[i], step] : [step, files[i]];
    const edges = (fileAt(graph.files, user.path)?.edges ?? []).filter((edge) => edge.to === provider.path);
    // Where the path goes by rows, only the references of those rows are its joint.
    const exact = edges.filter((edge) => (!user.row || edge.from === user.row.slug) && (!provider.row || edge.toSymbol === provider.row.slug));
    return { user: user.path, provider: provider.path, edges: exact.length > 0 ? exact : edges };
  });
  const names = ({ provider, edges }: typeof joints[number]): { list: string; plain: boolean } => {
    const rows = new Map((fileAt(graph.files, provider)?.symbols ?? []).map((row) => [row.slug, row]));
    const said = [...new Set(edges.flatMap((edge: GraphEdge) => {
      const row = edge.toSymbol === undefined ? undefined : rows.get(edge.toSymbol);
      // Another process calls an opening by its own name; code in the same one, by the symbol's.
      return row ? edge.basis !== undefined && row.openings?.length ? row.openings.map((opening) => opening.name) : [symbolName(row)] : [];
    }))];
    const some = said.slice(0, said.length > 3 ? 2 : 3), more = said.length - some.length;
    return {
      list: some.length < 2 ? some.join("") : more ? `${some.join(", ")} and ${more} more` : `${some.slice(0, -1).join(", ")} and ${some.at(-1)}`,
      // An opening, an address and a name that repeats its file's need no file beside them.
      plain: edges.some((edge) => edge.basis !== undefined) || said.some((each) => each.includes(name(provider).split(".")[0]))
    };
  };
  const uses = (joint: typeof joints[number]): string => {
    const { list, plain } = names(joint);
    return `${name(joint.user)} uses ${list ? plain ? list : `${list} of ${name(joint.provider)}` : name(joint.provider)}.`;
  };
  const written = (index: number): string | undefined => {
    const { path, row } = files[index], file = fileAt(graph.files, path);
    const summary = row?.sections.find((section) => section.title === "Summary")?.body.join(" ");
    return firstSentence(summary) ?? firstSentence(file?.description);
  };
  /** The wire of the board that this joint is one of, as a thing held. */
  const wireOf = (index: number): string | undefined => {
    const joint = joints[index - 1], from = owner.get(joint.user), to = owner.get(joint.provider);
    if (!from || !to || from === to) return undefined;
    const lines = (wire: Scanned): number => wire.lines.filter((line) => line.from === joint.user && line.to === joint.provider).length;
    const best = board!.wires.filter((wire) => wire.from === from.name && wire.to === to.name && lines(wire) > 0).sort((a, b) => weight(a) - weight(b) || lines(b) - lines(a))[0];
    return best && formatHeld(heldWire(best, addressOfThing(from), addressOfThing(to)));
  };

  const told: ToldStep[] = [], ways: string[] = [];
  files.forEach((step, index) => {
    const way = index > 0 && systems[index] !== systems[index - 1] ? wireOf(index) : undefined;
    if (way) {
      ways.push(way);
      told.push({ at: systems[index - 1]!.name, to: systems[index]!.name, words: uses(joints[index - 1]), held: way });
    }
    const joint = joints[Math.max(0, index - 1)];
    // Just told of the way in, the next words say what stands at its end.
    const arrived = way !== undefined && route.direction === "outbound" && names(joint).list;
    told.push({ at: step.path, words: written(index) ?? (arrived ? `${name(step.path)} offers ${arrived}.` : joint ? uses(joint) : name(step.path)), held: formatAddress(stepAddress(graph, step).address) });
  });
  const entered = new Set(systems.filter((system) => system !== undefined)).size;
  const whole: ToldStep[] = ways.length > 0 ? [{ at: systems[0]!.name, words: `${files.length} files in ${entered} systems.`, all: ways }] : [];
  return { title: `${name(files[0].path)} → ${name(files.at(-1)!.path)}`, steps: [...whole, ...told] };
}

/** The first sentence of what an author wrote, on one line; nothing where they wrote nothing. */
function firstSentence(words: string | undefined): string | undefined {
  const line = words?.replace(/\s+/gu, " ").trim();
  return line ? /^.*?[.!?](?= |$)/u.exec(line)?.[0] ?? line : undefined;
}

function weight(wire: Joined): number {
  return (wire.dependency || (!wire.door && wire.basis === "source") ? 2 : 0) + (wire.basis === "declared" ? 1 : 0);
}
