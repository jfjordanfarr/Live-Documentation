import { describe, expect, it } from "vitest";

import { parentDirectory } from "./directory-bands";
import { ABOVE, firstView, foldersOut, gather, meet, nameColumns, nearestFree, placesNear, READ_SCALE, standThings, stepBack, THING_GAP, withThoseOut, type CameOut, type Place, type Room, type Standing, type Touch } from "./things";

/** The same numbers on every run, so that a failure can be found again. */
function dice(seed: number): (below: number) => number {
  let state = seed;
  return below => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor(state / 2_147_483_648 * below);
  };
}
const uses = (source: string, ...targets: string[]): Touch[] => targets.map(target => ({ source, target }));
const usedBy = (target: string, ...sources: string[]): Touch[] => sources.map(source => ({ source, target }));
const files = (directory: string, count: number): string[] => Array.from({ length: count }, (_, index) => `${directory}/${index}.ts`);

describe("what an opened folder came out of", () => {
  const out = (opened: string[], standing: string[], gathered: string[] = [], kept: Array<[string, CameOut]> = []) => foldersOut(opened, standing, new Set(gathered), parentDirectory, new Map(kept));

  it("comes out of the first standing file that says it, or of the one that was pressed", () => {
    expect([...out(["src"], ["src/a.ts", "src/b.ts"])]).toEqual([["src", { thing: "src/a.ts", key: ABOVE }]]);
    const pressed: CameOut = { thing: "src/b.ts", key: ABOVE };
    expect(out(["src"], ["src/a.ts", "src/b.ts"], [], [["src", pressed]]).get("src")).toEqual(pressed);
    expect(out(["src"], ["src/a.ts"], [], [["src", pressed]]).get("src"), "what was pressed is gone").toEqual({ thing: "src/a.ts", key: ABOVE });
  });

  it("comes out of a folder's own line, and the folder above out of the folder below, each after what it came out of", () => {
    expect([...out(["src/deep", "src/deep/er", "src"], ["src/deep/a.ts"])]).toEqual([
      ["src/deep", { thing: "src/deep/a.ts", key: ABOVE }],
      ["src/deep/er", { thing: "src/deep", key: "src/deep/er" }],
      ["src", { thing: "src/deep", key: ABOVE }]
    ]);
  });

  it("leaves a folder that gathers what is touched where that stands, and says a line of it only once it is whole", () => {
    expect([...out(["src", "src/deep"], ["a.ts"], ["src"])]).toEqual([["src/deep", { thing: "src", key: "src/deep" }]]);
    expect([...out(["src/deep"], ["a.ts"], ["src"])], "a folder not shown whole has no line for the folders in it").toEqual([]);
  });

  it("puts back with a folder every folder that came out of it, and no other", () => {
    const all = out(["src/deep", "src/deep/er", "src", "lib"], ["src/deep/a.ts", "lib/b.ts"]);
    expect(withThoseOut(all, "src/deep")).toEqual(["src/deep", "src/deep/er", "src"]);
    expect(withThoseOut(all, "src")).toEqual(["src"]);
  });
});

describe("what stands beside a held file", () => {
  it("puts what it uses on the left and what uses it on the right", () => {
    const { standsIn, beside, folders } = gather(["a/held.ts"], [...uses("a/held.ts", "a/used.ts"), ...usedBy("a/held.ts", "b/user.ts")], parentDirectory);
    expect(beside.get("a/used.ts")).toEqual({ of: "a/held.ts", side: -1 });
    expect(beside.get("b/user.ts")).toEqual({ of: "a/held.ts", side: 1 });
    expect(standsIn.get("a/used.ts")).toBe("a/used.ts");
    expect(folders.size).toBe(0);
  });

  it("shows every file with its own names while there is room for them, and only then a folder", () => {
    const few = gather(["held.ts"], usedBy("held.ts", ...files("two", 2), ...files("three", 3)), parentDirectory);
    expect(few.folders.size).toBe(0);
    expect(few.beside.size).toBe(5);
    const many = gather(["held.ts"], usedBy("held.ts", ...files("two", 2), ...files("three", 3), ...files("twenty", 20)), parentDirectory);
    expect([...many.folders.keys()], "the folder with the most in it is gathered, and the rest still stand as files").toEqual(["twenty"]);
    expect(many.folders.get("twenty")).toEqual(new Set(files("twenty", 20)));
    expect([many.standsIn.get("two/0.ts"), many.standsIn.get("three/2.ts"), many.standsIn.get("twenty/7.ts")]).toEqual(["two/0.ts", "three/2.ts", "twenty"]);
  });

  it("counts the names a card will say: files of many touched names need more room", () => {
    const names = (count: number): Touch[] => files("few", 4).flatMap(target => Array.from({ length: count }, (_, index) => ({ source: "held.ts", target, targetName: `name${index}` })));
    expect(gather(["held.ts"], names(2), parentDirectory).folders.size).toBe(0);
    expect([...gather(["held.ts"], names(12), parentDirectory).folders.keys()]).toEqual(["few"]);
  });

  it("gathers small folders into their parents where even folders are too many for one side", () => {
    const users = Array.from({ length: 30 }, (_, index) => files(`src/part${index}`, 3)).flat();
    const { standsIn, beside } = gather(["held.ts"], usedBy("held.ts", ...users), parentDirectory);
    expect(beside.size).toBeLessThanOrEqual(8);
    for (const user of users) expect(user.startsWith(`${standsIn.get(user)}`), user).toBe(true);
  });

  it("gives a file that two held files touch one place, and loses none", () => {
    const { standsIn, beside, folders } = gather(["a.ts", "b.ts"], [...usedBy("a.ts", "x/shared.ts"), ...usedBy("b.ts", "x/shared.ts", "x/own.ts")], parentDirectory);
    expect(beside.get("x/shared.ts")).toEqual({ of: "a.ts", side: 1 });
    expect(beside.get("x/own.ts")).toEqual({ of: "b.ts", side: 1 });
    expect(standsIn.size).toBe(4);
    expect(folders.size).toBe(0);
  });

  it("still names a held file inside the folder it was pressed in", () => {
    const { standsIn, folders } = gather(["held.ts", "x/1.ts"], usedBy("held.ts", ...files("x", 20)), parentDirectory);
    expect(folders.get("x")).toContain("x/1.ts");
    expect(standsIn.get("x/1.ts")).toBe("x/1.ts");
  });

  it("keeps each folder that a file was pressed in, over 300 pictures, so that the same press lets it go", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const roll = dice(seed), all = Array.from({ length: 4 }, (_, index) => files(`src/part${index}`, 1 + roll(9))).flat();
      const touches = Array.from({ length: 160 }, () => ({ source: all[roll(all.length)], target: all[roll(all.length)], sourceName: `s${roll(9)}`, targetName: `t${roll(9)}` }));
      const held = [all[0]];
      let before = gather(held, touches, parentDirectory);
      while (before.beside.size && held.length < 5) {
        const pressed = [...before.standsIn.keys()].filter(each => !held.includes(each));
        held.push(pressed[roll(pressed.length)]);
        const now = gather(held, touches, parentDirectory);
        for (const [folder, named] of before.folders) for (const each of named) expect(now.folders.get(folder), `seed ${seed}: ${folder} names ${each}`).toContain(each);
        for (const [file, at] of before.standsIn) expect(now.standsIn.get(file), `seed ${seed}: ${file}`).toBe(held.includes(file) ? file : at);
        before = now;
      }
    }
  });

  it("asks nothing of a file that touches only itself", () => {
    expect(gather(["a.ts"], uses("a.ts", "a.ts"), parentDirectory).beside.size).toBe(0);
  });

  it("says names in more columns as they grow, so that no card is a pillar", () => {
    expect([13, 14, 26, 27, 45, 46, 163].map(count => nameColumns(count))).toEqual([1, 2, 2, 3, 3, 4, 4]);
    expect([46, 90, 163].map(count => nameColumns(count, 7)), "a card with the room for them takes more").toEqual([4, 5, 7]);
    expect(nameColumns(163, 3), "and one without it no fewer than before").toBe(4);
  });
});

describe("where things stand", () => {
  const overlaps = (places: ReadonlyMap<string, Place>): string[] => {
    const all = [...places];
    return all.flatMap(([a, box], index) => all.slice(index + 1).filter(([, other]) => meet(box, other)).map(([b]) => `${a} meets ${b}`));
  };
  const file = (id: string, height = 200, width = 280): Standing => ({ id, width, height, held: true });
  const near = (id: string, of: string, side: -1 | 1, reach = 0, height = 80): Standing => ({ id, width: 200, height, held: false, beside: { of, side, reach } });
  const sheet = (id: string, thing: string, below: boolean, height = 160): Standing => ({ id, width: 240, height, held: true, from: { thing, below, left: 6, bottom: 60 } });

  it("stands neighbours beside the held file, in the order of the names they touch", () => {
    const places = standThings([file("held"), near("low", "held", 1, 90), near("high", "held", 1, 10), near("used", "held", -1)], new Map(), null);
    const held = places.get("held")!;
    expect(places.get("high")!.top).toBeLessThan(places.get("low")!.top);
    expect(places.get("high")!.left).toBeGreaterThan(held.left + held.width);
    expect(places.get("used")!.left + places.get("used")!.width).toBeLessThan(held.left);
    expect(overlaps(places)).toEqual([]);
  });

  it("opens a sheet below a file's card, and beside another sheet", () => {
    const places = standThings([file("held"), sheet("held#A", "held", true), sheet("held#A/b", "held#A", false)], new Map(), null);
    const [held, first, second] = ["held", "held#A", "held#A/b"].map(id => places.get(id)!);
    expect(first.top).toBeGreaterThanOrEqual(held.top + held.height + THING_GAP);
    expect(second.left).toBeGreaterThanOrEqual(first.left + first.width + THING_GAP);
  });

  it("opens a sheet beside its line where the card is higher than the window and the room below it is out of reach", () => {
    const high = { id: "a", width: 300, height: 1500, held: true }, parts = { ...sheet("s", "a", true), from: { thing: "a", below: true, left: 6, bottom: 200 } };
    const far = { seen: (box: { top: number }) => box.top > 900 ? { still: 0.1, risen: 0.1, slid: 0.1 } : { still: 1, risen: 1, slid: 1 } };
    const place = standThings([high, parts], new Map(), null, far).get("s")!;
    expect(place.left).toBeGreaterThan(300);
    expect(place.top).toBe(170);
    const neither = { seen: (box: { top: number }) => ({ still: 0.1, risen: 0.1, slid: box.top > 900 ? 0.4 : 0.8 }) };
    expect(standThings([high, parts], new Map(), null, neither).get("s")!.top, "and where the hand can stay in neither, the place that keeps the line in view").toBe(170);
    expect(standThings([high, parts], new Map(), null).get("s")!.top, "and below it where that is in reach").toBeGreaterThan(1500);
  });

  it("opens a sheet below another where the window has no room to the right", () => {
    const things = [file("held"), sheet("held#A", "held", true), sheet("held#A/b", "held#A", false)];
    const narrow = (box: { left: number; width: number }): { still: number; risen: number; slid: number } => box.left + box.width > 500 ? { still: 0.2, risen: 0.2, slid: 0.2 } : { still: 1, risen: 1, slid: 1 };
    const places = standThings(things, new Map(), null, { seen: narrow });
    expect(places.get("held#A/b")!.top).toBeGreaterThanOrEqual(places.get("held#A")!.top + places.get("held#A")!.height + THING_GAP);
  });

  it("keeps every held thing where it is when something comes, and lets nothing overlap, over 400 journeys", () => {
    for (let seed = 1; seed <= 400; seed++) {
      const roll = dice(seed);
      const things: Standing[] = [file("f0", 100 + roll(500), 200 + roll(300))];
      let was: ReadonlyMap<string, Place> = standThings(things, new Map(), null);
      for (let turn = 0; turn < 7; turn++) {
        const id = `t${turn}`, parents = things.filter(thing => thing.held);
        const parent = parents[roll(parents.length)];
        const size = { width: 150 + roll(300), height: 40 + roll(500) };
        const pressed = parent.id;
        if (roll(3) === 0) things.push({ id, ...size, held: true, from: { thing: parent.id, below: !parent.from, left: 6, bottom: roll(parent.height) } });
        else if (roll(2) === 0) things.push({ id, ...size, held: true });
        const holder = things.at(-1)!;
        for (let count = roll(5); count > 0; count--) things.push({ id: `${id}n${count}`, width: 120 + roll(200), height: 30 + roll(200), held: false, beside: { of: holder.held ? holder.id : "f0", side: roll(2) ? 1 : -1, reach: roll(100) } });
        const places = standThings(things, was, pressed);
        expect(overlaps(places), `seed ${seed}, turn ${turn}`).toEqual([]);
        for (const [held, place] of was) if (things.find(thing => thing.id === held)?.held) expect(places.get(held), `seed ${seed}: ${held}`).toEqual(place);
        was = places;
      }
    }
  });

  it("stands a sheet where its ribbon passes over nothing else that is held", () => {
    // Three files held one under another, as a link opens them, and a name of the middle one open (2026-12-22: its sheet stood under the last, and its ribbon ran over that file's card).
    const things = [file("a", 73, 435), file("b", 73, 199), file("c", 97, 218), sheet("b#Name", "b", true, 190)];
    const places = standThings(things, new Map(), null), [b, c, name] = ["b", "c", "b#Name"].map(id => places.get(id)!);
    expect(overlaps(places)).toEqual([]);
    expect(name.left).toBeGreaterThanOrEqual(c.left + c.width);
    expect(name.top).toBe(b.top + b.height + 40);
  });

  it("leaves the picture alone when the same things are asked for again", () => {
    const things = [file("held"), sheet("held#A", "held", true), near("a", "held", 1), near("b", "held", -1)];
    const first = standThings(things, new Map(), null);
    expect(standThings(things, first, "held")).toEqual(first);
  });

  it("steps outward or along to a free place, never back inward", () => {
    const taken = [{ left: 0, top: 0, width: 100, height: 100 }], want = { left: 50, top: 50, width: 40, height: 40 };
    expect(nearestFree(want, taken, 1).left).toBeGreaterThanOrEqual(want.left);
    expect(nearestFree(want, taken, -1).left).toBeLessThanOrEqual(want.left);
    expect(nearestFree(want, taken, "below").top).toBeGreaterThanOrEqual(want.top);
    expect(nearestFree({ ...want, left: 400 }, taken, 1)).toEqual({ left: 400, top: 50 });
  });

  it("steps to a place on the screen before a nearer one off it", () => {
    const taken = [{ left: 0, top: 100, width: 100, height: 300 }], want = { left: 0, top: 120, width: 100, height: 60 };
    expect(nearestFree(want, taken, 1).top, "above is nearer").toBeLessThan(100);
    const { left, top } = nearestFree(want, taken, 1, { band: { left: 0, top: 90, right: 600, bottom: 600 } });
    expect(left >= 0 && left + 100 <= 600 && top >= 90 && top + 60 <= 600, `${left}, ${top}`).toBe(true);
  });

  it("offers a newly held file a place on every side of what it is pressed in, and none over anything held, over 200 pictures", () => {
    const alone = placesNear(file("new"), ["held"], standThings([file("held")], new Map(), null)), held = { left: 0, top: 0, width: 280, height: 200 };
    const sides = [alone.some(place => place.left >= held.width), alone.some(place => place.left + place.width <= 0), alone.some(place => place.top >= held.height), alone.some(place => place.top + place.height <= 0)];
    expect(sides).toEqual([true, true, true, true]);
    for (let seed = 1; seed <= 200; seed++) {
      const roll = dice(seed), all = Array.from({ length: 2 + roll(4) }, (_, index) => file(`f${index}`, 80 + roll(500), 150 + roll(500)));
      const places = standThings(all, new Map(), null), fresh = file("new", 80 + roll(500), 150 + roll(500));
      for (const place of placesNear(fresh, all.map(({ id }) => id), places)) {
        expect([...places.values()].filter(other => meet(place, other)), `seed ${seed}`).toEqual([]);
        expect(standThings([...all, fresh], places, null, { at: place }).get("new"), "it stands where it is told").toEqual(place);
      }
    }
  });

  it("stands what a file brings on the screen where the screen has room for it", () => {
    const things = [file("held"), near("a", "held", 1, 10, 200), near("b", "held", 1, 20, 200), near("c", "held", 1, 30, 200), near("d", "held", -1)];
    const was = new Map([["held", { left: 0, top: 0, width: 280, height: 200, side: 1 as const }]]);
    const loose = standThings(things, was, "held"), band = { left: -310, top: 0, right: 590, bottom: 700 }, kept = standThings(things, was, "held", { band });
    const off = (places: ReadonlyMap<string, Place>): string[] => [...places].filter(([, { left, top, width, height }]) => left < band.left || top < band.top || left + width > band.right || top + height > band.bottom).map(([id]) => id);
    expect(off(loose).length, "as it would stand in an endless window").toBeGreaterThan(0);
    expect(off(kept)).toEqual([]);
    expect(kept.get("held")).toEqual(was.get("held"));
    expect(overlaps(kept)).toEqual([]);
  });
});

describe("how the camera answers", () => {
  const room: Room = { left: 20, top: 60, width: 1400, height: 760 };
  const onScreen = (view: { k: number; dx: number; dy: number }, box: { left: number; top: number; width: number; height: number }): boolean =>
    box.left * view.k + view.dx >= room.left - 0.5 && (box.left + box.width) * view.k + view.dx <= room.left + room.width + 0.5
    && box.top * view.k + view.dy >= room.top - 0.5 && (box.top + box.height) * view.k + view.dy <= room.top + room.height + 0.5;

  it("starts a small picture at the top of the room, in the middle, no larger than life", () => {
    const box = { left: 0, top: 0, width: 400, height: 200 };
    const view = firstView([box], [box], room);
    expect(view.k).toBe(1);
    expect(view.dy).toBe(room.top);
    expect(view.dx).toBe(room.left + (room.width - 400) / 2);
  });

  it("enters a picture too large to read whole at what was asked for, still readable", () => {
    const boxes = [{ left: 0, top: 0, width: 300, height: 200 }, { left: 0, top: 5000, width: 300, height: 200 }];
    const view = firstView(boxes, [boxes[1]], room);
    expect(view.k).toBe(READ_SCALE);
    expect(onScreen(view, boxes[1])).toBe(true);
  });

  it("does not move for something that already shows", () => {
    const from = { k: 1, dx: 100, dy: 100 }, came = { left: 200, top: 200, width: 200, height: 100 };
    expect(stepBack(from, { x: 50, y: 50, screenX: 150, screenY: 150 }, [came], [], [], room)).toEqual(from);
  });

  it("keeps the pressed name where it is while a step back is enough", () => {
    const pressed = { x: 100, y: 100, screenX: 300, screenY: 300 }, came = { left: 100, top: 100, width: 1200, height: 100 };
    const view = stepBack({ k: 1, dx: 200, dy: 200 }, pressed, [came], [], [], room);
    expect(view.k).toBeLessThan(1);
    expect(pressed.x * view.k + view.dx).toBeCloseTo(pressed.screenX);
    expect(pressed.y * view.k + view.dy).toBeCloseTo(pressed.screenY);
    expect(onScreen(view, came)).toBe(true);
  });

  it("rises into the empty room above before names get small", () => {
    const pressed = { x: 100, y: 0, screenX: 300, screenY: 600 }, came = { left: 100, top: 40, width: 300, height: 600 };
    const view = stepBack({ k: 1, dx: 200, dy: 600 }, pressed, [came], [], [], room);
    expect(view.k).toBeGreaterThanOrEqual(0.8);
    expect(onScreen(view, came)).toBe(true);
  });

  it("never steps back past reading by itself, and leaves a smaller view a person chose at its size", () => {
    const vast = { left: 0, top: 0, width: 9000, height: 9000 }, pressed = { x: 0, y: 0, screenX: 400, screenY: 400 };
    expect(stepBack({ k: 1, dx: 400, dy: 400 }, pressed, [vast], [], [], room).k).toBe(READ_SCALE);
    expect(stepBack({ k: 0.4, dx: 400, dy: 400 }, pressed, [vast], [], [], room).k).toBe(0.4);
  });
});
