import { describe, expect, it } from "vitest";

import { parentDirectory } from "./directory-bands";
import { besidePanel, firstView, foldersOut, gather, inView, READ_SCALE, stepBack, withThoseOut, type Room, type Touch } from "./things";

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
  const out = (opened: string[], withOwn: string[] = []) => foldersOut(new Set(opened), folder => withOwn.includes(folder));

  it("comes out of the open folder round it, whose line it is, unless it has something of its own here", () => {
    expect([...out(["src", "src/deep", "src/deep/er"])]).toEqual([["src/deep", { thing: "src", key: "src/deep" }], ["src/deep/er", { thing: "src/deep", key: "src/deep/er" }]]);
    expect([...out(["src", "src/deep"], ["src/deep"])], "one with a card here is an outline of its own already").toEqual([]);
    expect([...out(["src/deep"])], "one whose folder is not open is no line of it").toEqual([]);
    expect([...out(["", "src"])], "the scan's own folder has lines too, and lies in none").toEqual([["src", { thing: "", key: "src" }]]);
  });

  it("puts back with a folder every folder that came out of it, and no other", () => {
    const all = out(["src", "src/deep", "src/deep/er", "lib", "lib/a"]);
    expect(withThoseOut(all, "src")).toEqual(["src", "src/deep", "src/deep/er"]);
    expect(withThoseOut(all, "src/deep/er")).toEqual(["src/deep/er"]);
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

  it("keeps a folder's name still under the hand, and only slides where what came under it would else be out of sight", () => {
    const pressed = { x: 100, y: 0, screenX: 300, screenY: 300 }, list = { left: 100, top: 24, width: 288, height: 260 }, from = { k: 1, dx: 200, dy: 300 };
    expect(stepBack(from, pressed, [list], [], [], room, false)).toEqual(from);
    const low = { ...pressed, screenY: 700 }, view = stepBack({ k: 1, dx: 200, dy: 700 }, low, [list], [], [], room, false);
    expect(view.k).toBe(READ_SCALE);
    expect(onScreen(view, list)).toBe(true);
    expect(view.dy + 0.5, "no further than it must").toBeGreaterThan(room.top + room.height - (list.top + list.height) * view.k - 1);
  });

  it("keeps a title in sight that a press would lose, by the least slide, and gives it up where it does not fit with what came", () => {
    const pressed = { x: 100, y: 100, screenX: 300, screenY: 300 }, title = { left: 100, top: -900, width: 288, height: 34 }, from = { k: READ_SCALE, dx: 230, dy: 230 };
    const view = stepBack(from, pressed, [], [], [], room, true, [title]);
    expect(onScreen(view, title)).toBe(true);
    expect(title.top * view.k + view.dy).toBeCloseTo(room.top, 0);
    const came = { left: 100, top: 100, width: 288, height: 900 };
    expect(onScreen(stepBack(from, pressed, [came], [], [], room, true, [{ ...title, top: -9000 }]), came)).toBe(true);
  });

  it("never steps back past reading by itself, and leaves a smaller view a person chose at its size", () => {
    const vast = { left: 0, top: 0, width: 9000, height: 9000 }, pressed = { x: 0, y: 0, screenX: 400, screenY: 400 };
    expect(stepBack({ k: 1, dx: 400, dy: 400 }, pressed, [vast], [], [], room).k).toBe(READ_SCALE);
    expect(stepBack({ k: 0.4, dx: 400, dy: 400 }, pressed, [vast], [], [], room).k).toBe(0.4);
  });
});

describe("everything asked for at once", () => {
  const window: Room = { left: 0, top: 0, width: 1500, height: 800 }, panel: Room = { left: 0, top: 400, width: 400, height: 400 };
  it("is shown on the side of the panel where it is largest", () => {
    expect(besidePanel(window, panel, [{ left: 0, top: 0, width: 900, height: 900 }])).toEqual({ left: 400, top: 0, width: 1100, height: 800 });
    expect(besidePanel(window, panel, [{ left: 0, top: 0, width: 3000, height: 300 }])).toEqual({ left: 0, top: 0, width: 1500, height: 400 });
    expect(besidePanel(window, { ...panel, left: 1100 }, [{ left: 0, top: 0, width: 900, height: 900 }])).toEqual({ left: 0, top: 0, width: 1100, height: 800 });
    expect(besidePanel(window, { ...panel, top: 900 }, [{ left: 0, top: 0, width: 900, height: 900 }]), "a panel outside the room takes nothing of it").toEqual(window);
  });
  it("is shown whole, below the size that is read where it must be", () => {
    const boxes = [{ left: 0, top: 0, width: 200, height: 200 }, { left: 2800, top: 1500, width: 200, height: 200 }], from = { k: 1, dx: 100, dy: 100 };
    expect(stepBack(from, null, boxes, [], [], window).k).toBe(READ_SCALE);
    const view = stepBack(from, null, boxes, [], [], window, true, [], 0);
    for (const box of boxes) expect(inView(box, view, window)).toBe(true);
    // What is in view already moves nothing.
    expect(stepBack(from, null, boxes.slice(0, 1), [], [], window, true, [], 0)).toEqual(from);
  });
});
