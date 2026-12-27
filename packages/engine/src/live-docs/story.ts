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
 * @module
 */
import { formatHeld, parseAddress, resolveAddress, type Address, type Held } from "./address";
import type { Board, Story, StoryStep, Thing } from "./board";
import type { EdgeBasis, LiveDocGraph } from "./graph";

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

/** A step and what it stands on. */
export interface ToldStep extends StoryStep {
  /** What it stands on, as a held thing is written; absent where it stands on nothing any more. */
  held?: string;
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
    return entry && { kind: entry.thing.holds.length > 0 ? "region" : "system", name };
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
    const label = best.basis === "declared" ? [best.dependency ? "depends on" : "", best.over !== undefined ? `over ${best.over}` : ""].filter(Boolean).join(" ") : "";
    return { held: { from: start, to: best.door ? { kind: "door", name: `${target}.${best.door.name}` } : end, kind: best.basis, ...(label ? { label } : {}) } };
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

function weight(wire: Joined): number {
  return (wire.dependency || (!wire.door && wire.basis === "source") ? 2 : 0) + (wire.basis === "declared" ? 1 : 0);
}
