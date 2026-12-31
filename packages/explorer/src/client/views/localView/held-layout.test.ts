import { describe, expect, it } from "vitest";

import { CARD, LANES, layoutHeld, STEP, WEIGHTS, type Box, type HeldCard, type HeldLayout, type HeldLine } from "./held-layout";
import { layRoads, trackOf, type RoadLine } from "./line-roads";
import { drawWay, findWay, isClear, roomBetween, type Port } from "./line-ways";

/** The same numbers on every run, so that a failure can be found again. */
function dice(seed: number): (below: number) => number {
  let state = seed * 7919 + 1;
  return below => { state = (state * 1_103_515_245 + 12_345) % 2_147_483_648; return Math.floor(state / 2_147_483_648 * below); };
}
const FOLDERS = ["", "app", "app/ui", "app/ui/parts", "app/data", "lib", "lib/core", "docs/guides", "tests/unit/deep"];
interface Picture { cards: HeldCard[]; lines: HeldLine[] }

/** A held file or a few, what they use and what uses them, some of it in lists, some of it opened under a card. */
function pictureOf(seed: number): Picture {
  const roll = dice(seed), cards: HeldCard[] = [], lines: HeldLine[] = [], count = 1 + roll(4), folders = FOLDERS.slice(0, 2 + roll(FOLDERS.length - 1));
  const add = (id: string, held = false): HeldCard => { const card = { id, folder: folders[roll(folders.length)], rows: 2 + roll(held ? 20 : 6), held }; cards.push(card); return card; };
  const join = (from: HeldCard, to: HeldCard): void => { lines.push({ from: from.id, at: roll(from.rows), to: to.id, on: roll(to.rows) }); };
  for (let index = 0; index < count; index++) { const card = add(`held${index}`, true); if (seed % 5 === index) card.wide = 2; }
  for (const held of cards.slice(0, count)) for (let index = roll(8); index > 0; index--) {
    const other = roll(4) === 0 ? cards[roll(cards.length)] : add(`near${cards.length}`);
    if (other !== held) for (let more = 1 + roll(3); more > 0; more--) if (roll(2)) join(held, other); else join(other, held);
  }
  for (const folder of folders) if (roll(4) === 0) cards.push({ id: folder, folder, rows: 1 + roll(12), list: true, wide: 1 + Math.max(0, roll(6) - 2) });
  if (roll(3) === 0) cards.push({ id: "held0#part", folder: cards[0].folder, rows: 4, under: "held0" }, { id: "held0#part/of", folder: cards[0].folder, rows: 3, under: "held0#part" });
  return { cards, lines };
}
const PICTURES = Array.from({ length: 150 }, (_, index) => pictureOf(index + 1)).map(picture => ({ ...picture, layout: layoutHeld(picture.cards, picture.lines) }));
const each = (check: (picture: Picture & { layout: HeldLayout }, seed: number) => void): void => PICTURES.forEach((picture, index) => check(picture, index + 1));

const meet = (a: Box, b: Box): boolean => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const under = (inner: string, outer: string): boolean => outer === "" || inner === outer || inner.startsWith(`${outer}/`);
const boxesOf = (folder: HeldLayout["folders"][number]): Box[] => folder.segments.map(({ left, right, top, bottom }) => ({ left, top, width: right - left, height: bottom - top }));
/** A list's box, cut where its columns of names stand. */
const columnsOf = (box: Box): Box[] => Array.from({ length: Math.round((box.width - CARD) / (CARD + LANES)) + 1 }, (_, index) => ({ ...box, left: box.left + index * (CARD + LANES), width: CARD }));
const within = (box: Box, round: Box): boolean => box.left >= round.left && box.top >= round.top && box.left + box.width <= round.left + round.width && box.top + box.height <= round.top + round.height;

describe("where the cards of a held picture stand", () => {
  it("gives every card one width, a long one that of the columns it reaches over, and each whole rows and a place of its own", () => {
    each(({ cards, layout: { places } }, seed) => {
      expect(places.size, `seed ${seed}`).toBe(cards.length);
      const all = [...places], first = all[0][1];
      for (const [index, [id, box]] of all.entries()) {
        expect([box.width, (box.top - first.top) % STEP, (box.left - first.left) % (CARD + LANES)].map(Math.abs), `seed ${seed}: ${id}`).toEqual([CARD + ((cards.find(card => card.id === id)!.wide ?? 1) - 1) * (CARD + LANES), 0, 0]);
        for (const [other, place] of all.slice(index + 1)) expect(meet(box, place), `seed ${seed}: ${id} over ${other}`).toBe(false);
      }
    });
  });

  it("stands what is used left of what uses it, except in a circle, where the fewest lines run back", () => {
    each(({ lines, layout: { places } }, seed) => {
      const users = new Map<string, Set<string>>();
      for (const { from, to } of lines) (users.get(from) ?? users.set(from, new Set()).get(from)!).add(to);
      const reaches = (from: string, to: string, seen = new Set<string>()): boolean => [...users.get(from) ?? []].some(next => next === to || !seen.has(next) && reaches(next, to, seen.add(next)));
      for (const { from, to } of lines) if (!reaches(to, from)) expect(places.get(from)!.left + places.get(from)!.width, `seed ${seed}: ${from} is used by ${to}`).toBeLessThan(places.get(to)!.left);
    });
    // As the browser tests stand to the picture they take: forty of their lines need it, and it needs three of theirs.
    const cards: HeldCard[] = [{ id: "a/instrument.ts", folder: "a", rows: 12, held: true }, { id: "a", folder: "a", rows: 9 }];
    const lines = [...Array.from({ length: 40 }, (_, index) => ({ from: "a/instrument.ts", at: index % 12, to: "a", on: index % 9 })), ...[1, 2, 3].map(at => ({ from: "a", at, to: "a/instrument.ts", on: at }))];
    const { places } = layoutHeld(cards, lines);
    expect(places.get("a/instrument.ts")!.left).toBeLessThan(places.get("a")!.left);
  });

  it("stands what came out of a card right under it, and what came out of that under that", () => {
    each(({ cards, layout: { places } }, seed) => {
      for (const { id, under: above } of cards) if (above) {
        const [box, over] = [places.get(id)!, places.get(above)!];
        expect([box.left, box.top], `seed ${seed}`).toEqual([over.left, over.top + over.height + STEP / 2]);
      }
    });
  });

  it("stands a file that a line of a list brought beside that list, level with the line as far as there is room", () => {
    const list: HeldCard = { id: "docs", folder: "docs", rows: 30, list: true }, held: HeldCard = { id: "app/held.ts", folder: "app", rows: 6, held: true }, alone: HeldCard = { id: "docs/alone.md", folder: "docs", rows: 5, held: true };
    const { places } = layoutHeld([held, list, alone], [], [{ list: "docs", at: 17, card: "docs/alone.md" }]);
    expect(places.get("docs/alone.md")!.left).toBe(places.get("docs")!.left + CARD + LANES);
    expect(places.get("docs/alone.md")!.top).toBe(places.get("docs")!.top + 17 * STEP);
  });

  it("stands what a press brings where the window has room for it, of orders that are as good as one another", () => {
    const cards: HeldCard[] = [{ id: "a/pressed.ts", folder: "a", rows: 6, held: true }, { id: "a/beside.ts", folder: "a", rows: 6 }, ...[1, 2, 3, 4].map(at => ({ id: `b/${at}.ts`, folder: "b", rows: 4 }))];
    // The other folder stands over this one or under it, and the lines are as long either way.
    const lines = [{ from: "a/beside.ts", at: 2, to: "a/pressed.ts", on: 2 }, ...[1, 2, 3, 4].map(at => ({ from: `b/${at}.ts`, at: 1, to: "a/pressed.ts", on: 2 }))];
    const topOf = (above: number, below: number): number => { const { places, folders } = layoutHeld(cards, lines, [], null, { hand: { id: "a/pressed.ts", folder: false, above, below } }); return places.get("a/pressed.ts")!.top - folders[0].top; };
    expect(topOf(600, 200), "low in the window, most of it comes above").toBeGreaterThan(topOf(60, 740));
  });

  it("comes out under the folder's name where that stands, though the folder begins further left", () => {
    const card = (id: string, rows: number, held = false): HeldCard => ({ id, folder: "a", rows, held }), list: HeldCard = { id: "a", folder: "a", rows: 5, list: true, column: 1 };
    const { places } = layoutHeld([card("a/one.ts", 6, true), card("a/two.ts", 6), list], [{ from: "a/one.ts", at: 2, to: "a/two.ts", on: 2 }]);
    expect(places.get("a")!.left).toBe(places.get("a/two.ts")!.left);
  });

  it("leaves the picture alone where the same is asked for again, unless a cheaper one is found", () => {
    const from = (places: ReadonlyMap<string, Box>) => { const all = [...places].sort(([a], [b]) => a < b ? -1 : 1), [[, first]] = all; return all.map(([id, box]) => [id, box.left - first.left, box.top - first.top].join(" ")); };
    const some = PICTURES.slice(0, 60);
    let moved = 0;
    for (const { cards, lines, layout } of some) if (from(layoutHeld(cards, lines, [], { places: layout.places }).places).join() !== from(layout.places).join()) moved++;
    expect(moved).toBeLessThanOrEqual(some.length / 6);
  }, 60_000); // Sixty pictures are laid out: over a second alone, and past the usual five on a machine that others work on as well.

  it("lays out the scan's own files as a list beside lines that pass them", () => {
    // Read as "above the first card" by the steps it shares with the other pictures, the empty path of the scan's root had one lane placed twice, and no picture could be made.
    const cards: HeldCard[] = [{ id: "Contracts/IPaymentHub.cs", folder: "Contracts", rows: 6, held: true }, { id: "Gateway/Wcf/HubProxy.cs", folder: "Gateway/Wcf", rows: 7, held: true }, { id: "expected/csharp.json", folder: "expected", rows: 3 }, { id: "", folder: "", rows: 6 }];
    const lines = [["Contracts/IPaymentHub.cs", "Gateway/Wcf/HubProxy.cs"], ["Contracts/IPaymentHub.cs", ""], ["Contracts/IPaymentHub.cs", "expected/csharp.json"], ["Gateway/Wcf/HubProxy.cs", "expected/csharp.json"]].map(([from, to]) => ({ from, at: 1, to, on: 1 }));
    expect(layoutHeld(cards, lines).places.size).toBe(4);
  });
});

describe("where they stand when something more is asked for", () => {
  it("is nearer to where they stood, up and down, the more that is worth", () => {
    // Half of a picture stands; then the whole of it does. How far has each thing moved beside the first of them?
    const moved = (stay: number): number => PICTURES.slice(0, 20).reduce((sum, { cards, lines }) => {
      const some = cards.slice(0, Math.ceil(cards.length / 2)), stood = new Set(some.map(({ id }) => id)), from = some[0].id;
      const before = layoutHeld(some, lines.filter(line => stood.has(line.from) && stood.has(line.to))).places, room = { id: from, folder: false, above: 400, below: 400 };
      const after = layoutHeld(cards, lines, [], { places: before }, { weights: { ...WEIGHTS, stay }, hand: room }).places, off = after.get(from)!.top - before.get(from)!.top;
      return sum + some.reduce((all, { id }) => all + Math.abs(after.get(id)!.top - before.get(id)!.top - off), 0);
    }, 0);
    const [none, two, ten] = [moved(0), moved(2), moved(10)];
    expect(two).toBeLessThan(none);
    expect(ten).toBeLessThan(two);
  }, 20_000);
});

describe("the folders drawn round them", () => {
  it("are every folder that goes round something here, and never two round the same things", () => {
    each(({ cards, layout: { folders } }, seed) => {
      const inside = (folder: string): string => cards.filter(card => under(card.folder, folder)).map(card => card.id).sort().join("\n");
      const all = new Set(cards.flatMap(({ folder }) => folder.split("/").reduce<string[]>((found, _, index, parts) => [...found, parts.slice(0, index + 1).join("/")], [""])));
      const wanted = new Map<string, string>();
      // Of folders round the same things the innermost is drawn, and the others are said in its name.
      for (const folder of [...all].sort((a, b) => a.length - b.length)) wanted.set(inside(folder), folder);
      expect(folders.map(({ directory }) => directory).sort(), `seed ${seed}`).toEqual([...wanted.values()].sort());
      expect(folders[0].holds.length, "the first goes round everything").toBe(cards.length);
      expect(folders.map(({ directory, depth }) => [directory, depth]), "each says how many go round it").toEqual(folders.map(({ directory }) => [directory, folders.filter(other => other.directory !== directory && under(directory, other.directory)).length]));
    });
  });

  it("go round all of their own cards and no other, and lie in one another as they do on the disk", () => {
    each(({ cards, layout: { places, folders } }, seed) => {
      for (const folder of folders) {
        const parts = boxesOf(folder);
        for (const card of cards) {
          const box = places.get(card.id)!;
          if (under(card.folder, folder.directory)) expect(columnsOf(box).every(column => parts.some(part => within(column, part))), `seed ${seed}: ${card.id} in ${folder.directory}`).toBe(true);
          else expect(parts.some(part => meet(box, part)), `seed ${seed}: ${card.id} is no part of ${folder.directory}`).toBe(false);
        }
        for (const other of folders) if (other !== folder) for (const part of boxesOf(other)) {
          if (under(other.directory, folder.directory)) expect(parts.some(round => within(part, round)), `seed ${seed}: ${other.directory} in ${folder.directory}`).toBe(true);
          else if (!under(folder.directory, other.directory)) expect(parts.some(round => meet(part, round)), `seed ${seed}: ${other.directory} beside ${folder.directory}`).toBe(false);
        }
        for (const [index, { top, bottom }] of folder.segments.slice(1).entries()) expect(Math.min(bottom, folder.segments[index].bottom) - Math.max(top, folder.segments[index].top), `seed ${seed}: ${folder.directory} is one shape`).toBeGreaterThan(STEP);
      }
    });
  });

  it("keep a row free for their name above everything in them, and a list in the column their name stands in", () => {
    each(({ cards, layout: { places, folders } }, seed) => {
      for (const folder of folders) for (const id of folder.holds) for (const part of boxesOf(folder)) if (meet(places.get(id)!, part)) expect(places.get(id)!.top - part.top, `seed ${seed}: ${id} under ${folder.directory}`).toBeGreaterThanOrEqual(20);
      for (const card of cards) if (card.list) {
        const folder = folders.find(({ directory }) => directory === card.folder)!;
        expect(within(columnsOf(places.get(card.id)!)[0], boxesOf(folder)[0]), `seed ${seed}: the list of ${card.folder}`).toBe(true);
      }
    });
  });

  it("have their name on the part their list is in, or else on the highest", () => {
    each(({ cards, layout: { places, folders } }, seed) => {
      for (const { directory, segments, named } of folders) {
        const list = cards.find(card => card.list && card.folder === directory), under = segments[named];
        if (list) expect(places.get(list.id)!.left, `seed ${seed}: the list of ${directory}`).toBeGreaterThan(under.left);
        if (list) expect(places.get(list.id)!.left, `seed ${seed}: the list of ${directory}`).toBeLessThan(under.right);
        else expect(under.top, `seed ${seed}: ${directory}`).toBe(Math.min(...segments.map(({ top }) => top)));
      }
    });
  });

  it("say their path from the folder they stand in", () => {
    const card = (id: string): HeldCard => ({ id, folder: id.split("/").slice(0, -1).join("/"), rows: 3, held: true });
    const { folders } = layoutHeld([card("packages/engine/src/live-docs/a.ts"), card("packages/engine/src/config/b.ts"), card("packages/explorer/src/c.ts")], []);
    expect(folders.map(({ name }) => name).sort()).toEqual(["config", "engine/src", "explorer/src", "live-docs", "packages"]);
  });

  it("are square where that is cheap, and give way where it is not, by the prices they are asked at", () => {
    // A short search for each of the 72 pictures: it leaves as many steps as the whole one, in half the time.
    const steps = ({ folders }: HeldLayout): number => folders.reduce((sum, { segments }) => sum + segments.slice(1).filter((one, index) => one.top !== segments[index].top).length + segments.slice(1).filter((one, index) => one.bottom !== segments[index].bottom).length, 0);
    const total = (weights: typeof WEIGHTS): number => PICTURES.slice(0, 24).reduce((sum, { cards, lines }) => sum + steps(layoutHeld(cards, lines, [], null, { weights, starts: 2, turns: 0 })), 0);
    const [free, asked, law] = [{ ...WEIGHTS, evenness: 0, steps: 0 }, WEIGHTS, { ...WEIGHTS, evenness: 100, steps: 20_000 }].map(total);
    expect(asked).toBeLessThan(free / 4);
    expect(law).toBeLessThanOrEqual(asked);
  });

  it("are kept out of the way of lines that have no end in them, by the price that asks for it", () => {
    // Between two neighbouring columns: a line from over a folder to under it, or back, where the folder reaches over both.
    const passings = ({ lines }: Picture, { places, folders }: HeldLayout): number => lines.reduce((sum, { from, at, to, on }) => {
      const [a, b] = [places.get(from)!, places.get(to)!], ends = [a.top + at * STEP, b.top + on * STEP];
      if (b.left - a.left - a.width !== LANES) return sum;
      return sum + folders.filter(({ holds, segments }) => {
        const [left, right] = [segments.find(part => part.left < a.left + a.width && part.right > a.left), segments.find(part => part.left < b.left + b.width && part.right > b.left)];
        return !holds.includes(from) && !holds.includes(to) && left && right && Math.min(...ends) < Math.max(left.top, right.top) && Math.max(...ends) > Math.min(left.bottom, right.bottom);
      }).length;
    }, 0);
    const total = (through: number): number => PICTURES.slice(0, 40).reduce((sum, picture) => sum + passings(picture, layoutHeld(picture.cards, picture.lines, [], null, { weights: { ...WEIGHTS, through } })), 0);
    const [free, asked] = [0, WEIGHTS.through].map(total);
    expect(free).toBeGreaterThan(20);
    expect(asked).toBeLessThan(free * 0.7);
  }, 60_000); // Eighty pictures, as above.
});

describe("the lines between them", () => {
  it("stay in the folder that holds both their ends, off its name, and go round every card and every column of a folder that holds neither, also where a circle leads back", () => {
    let railed = 0, returning = 0;
    const faults: string[] = [];
    each(({ lines, layout: { places, folders } }, seed) => {
      // A card's buttons stand above its top edge.
      const items = new Map([...places].map(([id, box]) => [id, { id, host: "", ...box, above: 13 }]));
      for (const { from, at, to, on } of lines) {
        const [a, b] = [places.get(from)!, places.get(to)!], level = (box: Box, row: number): number => box.top + Math.min(row * STEP + STEP / 2, box.height - STEP / 2);
        const start: Port = { x: a.left + a.width, y: level(a, at), edge: "right" }, end: Port = { x: b.left, y: level(b, on), edge: "left" };
        const room = roomBetween(from, to, folders, { left: 0, top: 0 }, items)!, check = (kept: boolean, fault: string): void => { if (!kept) faults.push(`seed ${seed}: ${from} to ${to} ${fault}`); };
        if (isClear(start, end, [from, to], items, room)) continue;
        const found = findWay(start, end, items, room);
        check(found !== null, "finds no way");
        if (!found) continue;
        railed += 1;
        if (a.left >= b.left) returning += 1;
        const numbers = drawWay(start, end, found.way, items).match(/-?[\d.]+(?:e-?\d+)?/gu)!.map(Number), points = Array.from({ length: numbers.length / 2 }, (_, index) => ({ x: numbers[2 * index], y: numbers[2 * index + 1] }));
        const home = folders.filter(({ holds }) => holds.includes(from) && holds.includes(to)).at(-1)!, strangers = folders.filter(({ holds }) => !holds.includes(from) && !holds.includes(to)).flatMap(boxesOf);
        for (const [index, point] of points.slice(1).entries()) {
          const last = points[index], leg = { left: Math.min(last.x, point.x), top: Math.min(last.y, point.y), width: Math.abs(point.x - last.x), height: Math.abs(point.y - last.y) };
          if (index && index < points.length - 2) for (const [id, box] of places) check(!meet(leg, box), `runs over ${id}`);
          check(!strangers.some(box => meet(leg, box)), "runs through a folder that holds neither");
          const under = home.segments.find(({ left, right }) => point.x > left && point.x < right);
          check((!under || point.y > under.top + 19 && point.y < under.bottom) && point.x > home.left && point.x < home.left + home.width, `leaves ${home.directory}`);
        }
      }
    });
    expect(faults).toEqual([]);
    expect(railed).toBeGreaterThan(100);
    expect(returning).toBeGreaterThan(50);
  });

  it("run together as roads that go over no card, through no folder but their own, and never on one another", () => {
    const faults: string[] = [], width = 2;
    let laid = 0, together = 0;
    each(({ cards, lines }, seed) => {
      const { places, folders } = layoutHeld(cards, lines, [], null, { weights: { ...WEIGHTS, roadWidth: width } }), items = new Map([...places].map(([id, box]) => [id, { id, host: "", ...box, above: 13 }]));
      const level = (box: Box, row: number): number => box.top + Math.min(row * STEP + STEP / 2, box.height - STEP / 2);
      const roads = lines.map(({ from, at, to, on }, index): RoadLine => {
        const [a, b] = [places.get(from)!, places.get(to)!], of = from.startsWith("held") ? from : to;
        return { id: String(index), road: `${of} ${of === from ? "out" : "in"} ${a.left >= b.left}`, from: { x: a.left + a.width, y: level(a, at), edge: "right" }, to: { x: b.left, y: level(b, on), edge: "left" }, room: roomBetween(from, to, folders, { left: 0, top: 0 }, items), ownItems: [from, to] };
      });
      const ways = layRoads(roads, items, { price: 1, width, apart: 10 }, folders.flatMap(({ segments }) => [...segments])), levels: Array<{ road: string; y: number; left: number; right: number }> = [];
      roads.forEach((road, index) => {
        const found = ways.get(road.id), { from, to } = lines[index];
        if (!found) { faults.push(`seed ${seed}: ${from} to ${to} finds no way`); return; }
        laid++;
        const track = trackOf(road.from, road.to, found.way, items);
        const strangers = folders.filter(({ holds }) => !holds.includes(from) && !holds.includes(to)).flatMap(folder => boxesOf(folder).map(box => ({ ...box, directory: folder.directory })));
        for (let at = 2; at < track.length - 1; at++) {
          const [p, q] = [track[at - 1], track[at]], leg = { left: Math.min(p.x, q.x), top: Math.min(p.y, q.y), width: Math.abs(q.x - p.x), height: Math.abs(q.y - p.y) };
          for (const [id, box] of places) if (meet(leg, box)) faults.push(`seed ${seed}: ${from} to ${to} runs over ${id}`);
          for (const box of strangers) if (meet(leg, box)) faults.push(`seed ${seed}: ${from} to ${to} runs through ${box.directory || "the root"}`);
          if (leg.height < 0.5 && leg.width > 1) levels.push({ road: road.road, y: p.y, left: leg.left, right: leg.left + leg.width });
        }
      });
      for (const [index, a] of levels.entries()) for (const b of levels.slice(index + 1)) if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1) {
        if (a.road === b.road && a.y === b.y) together++;
        else if (a.road !== b.road && Math.abs(a.y - b.y) < width) faults.push(`seed ${seed}: ${a.road} lies on ${b.road} at ${a.y.toFixed(1)} and ${b.y.toFixed(1)}`);
      }
    });
    expect(faults).toEqual([]);
    expect(laid).toBeGreaterThan(1000);
    expect(together).toBeGreaterThan(50);
  }, 20_000);
});
