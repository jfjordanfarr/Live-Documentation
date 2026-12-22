/** Checks who counts as a user of a file, and that a cloud says that count and nothing about the file's size. */
import { Scene } from "three";
import { describe, expect, it } from "vitest";

import { cloudDensity, cloudReach, createClouds, usersOf } from "./forceGraphClouds";

describe("the cloud of a much-used file", () => {
  it("counts each file that uses it once, and neither the file itself nor a document", () => {
    const links = [
      { source: "a.ts", target: "money.ts" }, { source: "a.ts", target: "money.ts" }, { source: { id: "b.ts" }, target: "money.ts" },
      { source: "money.ts", target: "money.ts" }, { source: "guide.md", target: "money.ts" }, { source: "money.ts", target: "a.ts" }
    ];
    expect([...usersOf(links, id => id.endsWith(".md"))]).toEqual([["money.ts", 2], ["a.ts", 1]]);
  });

  it("is none for one or two users, and thicker and wider for every more, up to a full one", () => {
    expect([0, 1, 2].map(cloudDensity)).toEqual([0, 0, 0]);
    const seen = [3, 8, 20, 60, 160].map(cloudDensity);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(seen).size).toBe(5);
    expect(cloudDensity(5000)).toBe(cloudDensity(160));
    expect(cloudReach(seen[4])).toBeGreaterThan(cloudReach(seen[1]) * 4);
  });

  it("draws one where a file is much used, small or large, shrunk with a sphere that is drawn shrunk", () => {
    const scene = new Scene(), clouds = createClouds(scene, { uFocusPass: { value: 0 }, uFocusCutoff: { value: 0 } });
    const mesh = scene.children[0] as unknown as { visible: boolean; geometry: { instanceCount: number; getAttribute(name: string): { getX(i: number): number; getY(i: number): number } } };
    const users = new Map([["small.ts", 80], ["large.bin", 1], ["inside.ts", 80]]);
    clouds.draw(id => ({ users: users.get(id)!, radius: 8 }), () => [
      { id: "small.ts", x: 1, y: 0, z: 0, radius: 8, alpha: 1 }, { id: "large.bin", x: 2, y: 0, z: 0, radius: 60, alpha: 1 }, { id: "inside.ts", x: 3, y: 0, z: 0, radius: 2, alpha: 1 }
    ]);
    const place = mesh.geometry.getAttribute("cloudPlace"), look = mesh.geometry.getAttribute("cloudLook");
    expect([mesh.visible, mesh.geometry.instanceCount, place.getX(0), place.getX(1)]).toEqual([true, 2, 1, 3]);
    expect(look.getX(1)).toBe(look.getX(0));
    expect(look.getY(1)).toBeCloseTo(look.getY(0) / 4, 4);
    clouds.draw(undefined, () => []);
    expect(mesh.visible).toBe(false);
  });
});
