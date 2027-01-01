/** What a system stands on, day by day: from what its files name to what the page draws of it. */
import { describe, expect, it } from "vitest";

import type { LockFile } from "@live-documentation/engine/live-docs/lockFiles";
import { PackagesUnder, type Named } from "@live-documentation/engine/live-docs/packageNames";

import { groundOf, Said, type NamedDay } from "./beneath";
import { Footing } from "./footing";
import { growth, shapeUnder } from "./roots";

/** A lock file from `name@version` to what each asks for, with what the folder itself asks for under "". */
const lockOf = (all: Record<string, string[]>): LockFile => ({ packages: new Map(Object.entries(all).filter(([key]) => key).map(([key, brings]) => [key, { name: key.slice(0, key.lastIndexOf("@")), version: key.slice(key.lastIndexOf("@") + 1), brings }])), declared: new Map([["", new Map(all[""].map(key => [key.slice(0, key.lastIndexOf("@")), key]))]]) });
const names = (...labels: string[]): Named => ({ manifest: false, labels }), asks = (...labels: string[]): Named => ({ manifest: true, labels }), FILES = ["package.json", "a.ts", "b.ts", "c.ts"];
const under = (days: readonly NamedDay[], libraries: Parameters<typeof groundOf>[0]["libraries"] = []): Footing => {
  const packages = new Said(), versions = new Said(), all = new PackagesUnder(path => FILES.includes(path) ? "app" : undefined), asked = days.map(({ changed }) => { all.turn(changed); return all.under("app"); }), slim = groundOf({ days, asked: day => asked[day], libraries, stand: new Map(FILES.map((path, i) => [path, [i * 10 - 15, 5] as const])), half: [50, 40, 50], placeOf: path => FILES.indexOf(path), names: packages, versions })!; return new Footing(JSON.parse(JSON.stringify(slim)) as typeof slim, packages.list, versions.list);
};
const seen = (footing: Footing, day: number): unknown[] => footing.stands(day, [50, 50]).map(({ name, version, by, brings, below }) => [name, version, by.map(i => FILES[i]).sort(), brings, below.map(one => one.name)]);

describe("what a system stands on from day to day", () => {
  const days: NamedDay[] = [
    { lock: lockOf({ "": ["web@1.0.0"], "web@1.0.0": ["small@1.0.0"], "small@1.0.0": [] }), changed: [["package.json", asks("web@^1", "idle@1")], ["a.ts", names("web")], ["b.ts", names("web/part", "./c")], ["other/x.ts", names("web")]] },
    { lock: lockOf({ "": ["web@2.0.0", "tool@1.0.0"], "web@2.0.0": ["small@1.0.0", "deep@1.0.0"], "deep@1.0.0": ["small@2.0.0"], "small@1.0.0": [], "small@2.0.0": [], "tool@1.0.0": ["small@1.0.0"] }), changed: [["package.json", asks("web@^2", "tool@1")], ["c.ts", names("tool")]] },
    { lock: null, changed: [["a.ts", null]] },
    { lock: lockOf({ "": ["small@2.0.0"], "small@2.0.0": [] }), changed: [["package.json", asks("small@2")], ["b.ts", null]] }
  ];
  it("is what its own manifests ask for, with who uses each, and what each brings along, once and under whoever is nearest", () => {
    const footing = under(days);
    expect(seen(footing, 0)).toEqual([["web", "1.0.0", ["a.ts", "b.ts"], 1, ["small@1.0.0"]], ["idle", undefined, [], null, []]]);
    expect(seen(footing, 1)).toEqual([["web", "2.0.0", ["a.ts", "b.ts"], 3, ["small@1.0.0", "deep@1.0.0", "small@2.0.0"]], ["tool", "1.0.0", ["c.ts"], 1, []]]);
    // Without a lock file it is known what is asked for, and not what comes with that.
    expect(seen(footing, 2)).toEqual([["tool", undefined, ["c.ts"], null, []], ["web", undefined, ["b.ts"], null, []]]);
    expect(seen(footing, 3)).toEqual([["small", "2.0.0", [], 0, []]]);
    // Whichever way one came to a day, it is the same.
    expect(seen(footing, 1)).toEqual(seen(under(days), 1));
  });
  it("keeps every package in its place, also at another version", () => {
    const footing = under(days), at = (day: number, name: string): unknown => footing.stands(day, [50, 50]).filter(one => one.name === name).map(({ id, x, z, foot }) => [id, x, z, foot])[0]; expect(at(1, "web")).toEqual(at(0, "web")); expect(at(2, "tool")).toEqual(at(1, "tool"));
    const deep = (day: number, name: string): unknown => footing.stands(day, [50, 50]).flatMap(({ below }) => below).find(one => one.name === name)?.foot; expect(deep(0, "small@1.0.0")).toEqual(deep(1, "small@1.0.0")); expect(deep(1, "small@2.0.0")).not.toEqual(deep(1, "small@1.0.0"));
    // In a building that is half as large on that day, everything is half as far from the middle.
    expect(footing.stands(1, [25, 25])[0].x).toBeCloseTo(footing.stands(1, [50, 50])[0].x / 2);
  });
  it("says what came, left and is another version, and tells the life of one", () => {
    const footing = under(days); expect(footing.turnedOn(0)).toEqual({ came: [], left: [], other: [], along: [0, 0] }); expect(footing.turnedOn(1)).toEqual({ came: ["tool"], left: ["idle"], other: [["web", "1.0.0", "2.0.0"]], along: [2, 0] }); expect(footing.turnedOn(3)).toMatchObject({ came: ["small"], left: ["tool", "web"] });
    const web = footing.stands(0, [50, 50])[0].id; expect(footing.life(web).map(({ day, what, version }) => [day, what, version])).toEqual([[0, "came", "1.0.0"], [1, "other", "2.0.0"], [3, "left", ""]]);
  });
  it("has a library that has a building of its own for as long as both are there and it is used", () => {
    const footing = under(days, [{ name: "kit", users: day => day === 1 ? ["a.ts", "c.ts"] : null }]); expect(footing.stands(0, [50, 50]).some(({ own }) => own)).toBe(false); expect(footing.stands(1, [50, 50]).find(({ own }) => own)).toMatchObject({ name: "kit", used: 2, brings: null }); expect(footing.stands(2, [50, 50]).some(({ own }) => own)).toBe(false);
  });
});

describe("the way from one day's roots to the next", () => {
  const web = { id: 0, name: "web", used: 2, x: 1, z: 2, foot: [1, 2] as const, high: 0.2, by: [], brings: 1, below: [{ id: 1, name: "small@1", by: -1, foot: [4, 2] as const }] }, one = shapeUnder("s", [web], [0, 100, 0], 60, 3).map(curve => ({ curve })), more = shapeUnder("s", [{ ...web, below: [...web.below, { id: 2, name: "deep@1", by: 0, foot: [6, 6] as const }, { id: 3, name: "end@1", by: 1, foot: [8, 8] as const }] }], [0, 100, 0], 60, 3).map(curve => ({ curve }));
  const now = (list: typeof one): Map<string, { curve: (typeof one)[number]["curve"]; at: number[] }> => new Map(growth(new Map(), list).map(({ curve, to }) => [curve.id, { curve, at: [...to] }]));
  it("lets what is new grow out of the end of whom it hangs on that was there already", () => { const all = growth(now(one), more), end = [...one[1].curve.to]; for (const id of ["s 2", "s 3"]) { const { from } = all.find(({ curve }) => curve.id === id)!; expect([from.slice(0, 3), from.slice(12, 15), from[3], from[15]]).toEqual([end, end, 0, 0]); } expect(all.find(({ curve }) => curve.id === "s 0")!.gone).toBe(false); });
  it("draws what is gone back into the same", () => { const all = growth(now(more), one), end = [...one[1].curve.to]; expect(all.filter(({ gone }) => gone).map(({ curve, to }) => [curve.id, to.slice(0, 3), to.slice(12, 15)])).toEqual([["s 2", end, end], ["s 3", end, end]]); });
  it("leaves alone what stays as it is", () => { for (const { from, to } of growth(now(one), one)) expect(from).toBe(to); });
  it("makes a step as long on every day, and a chain as deep as it goes", () => { const deep = more[3].curve; expect(deep.to[1]).toBeCloseTo(100 - 4 * Math.min(6.2, 56 / 3)); expect(shapeUnder("s", [web], [0, 100, 0], 60, 40)[1].to[1]).toBeCloseTo(100 - 2 * 56 / 40); });
});
