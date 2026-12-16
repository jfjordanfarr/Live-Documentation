/** Check the hit order and the space for choosing a folder through overlapping translucent skins. */
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { createSpatialBuffers } from "./forceGraphBatches";
import type { LabelBox } from "./forceGraphLabels";
import { directoryShellsAt } from "./forceGraphRenderer";
import { shellPickerOrder, shellPickerPosition } from "./forceGraphView";
import { wrapperHull } from "./forceGraphWrappers";

function picture(options: { sphere?: boolean; bursting?: string; middle?: string } = {}) {
  const camera = new PerspectiveCamera(60, 1, .1, 2000);
  camera.position.z = 1000;
  camera.updateMatrixWorld();
  const buffers = createSpatialBuffers(new Scene(), {
    radius: () => 6, nodeColor: () => "white", linkColor: () => "white",
    linkWidth: () => 1, linkVisible: () => true, arrowLength: () => 0, ring: () => null,
    sphere: node => node.id === "file"
  });
  const node = (id: string, z: number) => ({ id, x: 0, y: 0, z, publicSymbols: [] });
  // Reverse storage order. Every closed shell has both an entry and an exit face on the ray.
  const nodes = [node("history", -200), node(options.middle ?? "community", 0), node("explorer", 200)];
  const hulls = new Map(nodes.map(({ id }) => [id, wrapperHull({ seed: id, members: [
    { id: "a", x: 0, y: 0, z: 0, radius: 6 }, { id: "b", x: 32, y: 0, z: 0, radius: 6 }
  ] }, 6)]));
  if (options.sphere) nodes.push(node("file", -400));
  buffers.setData({ nodes, links: [] });
  buffers.setWrappers([...hulls.keys()], id => hulls.get(id), "skin");
  buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set(options.bursting ? [options.bursting] : []) });
  buffers.update(camera, 1000, 1000, 0, 0, new Vector3());
  const ray = new Raycaster(camera.position.clone(), new Vector3(0, 0, -1));
  const bounds = (id: string) => {
    const center = nodes.find(node => node.id === id), hull = hulls.get(id);
    return center && hull ? { center, radius: hull.radius } : undefined;
  };
  return { ray, buffers, bounds, hits: () => directoryShellsAt(ray, buffers, id => id !== "community") };
}

describe("overlapping directory shells", () => {
  it("lists the nearest face of each actual shell once, without moving the caller's ray", () => {
    const { ray, hits, buffers } = picture({ middle: "engine" });
    expect(hits()).toEqual(["explorer", "engine", "history"]);
    expect(ray.ray.origin.z).toBe(1000);
    expect(buffers.pickWrapper(ray)?.seed).toBe("explorer");
    ray.ray.direction.z = 1;
    ray.ray.origin.z = -1000;
    expect(hits()).toEqual(["history", "engine", "explorer"]);
    buffers.dispose();
  });

  it("leaves a sphere visible through all three skins on its direct path", () => {
    const { hits, buffers, ray } = picture({ sphere: true });
    expect(buffers.pickNodeHit(ray)?.node.id).toBe("file");
    expect(hits()).toEqual([]);
    buffers.dispose();
  });

  it("skips non-directory and bursting skins and never invents a second choice", () => {
    const { hits, buffers, ray } = picture({ bursting: "history" });
    expect(hits()).toEqual(["explorer"]);
    ray.ray.origin.x = -30; // Within the bounding radius, outside the actual triangles.
    expect(hits()).toEqual([]);
    buffers.dispose();
  });

  it("keeps a frontmost community on its own path", () => {
    const { hits, buffers } = picture({ bursting: "explorer" });
    expect(hits()).toEqual([]);
    buffers.dispose();
  });
});

describe("first folder preview", () => {
  it("prefers the bright enclosed folder while keeping every other hit in depth order", () => {
    const { ray, buffers, bounds, hits } = picture({ middle: "engine" });
    const depth = hits();
    expect(shellPickerOrder(depth, new Set(["history"]), ray.ray.origin, bounds)).toEqual(["history", "explorer", "engine"]);
    expect(depth).toEqual(["explorer", "engine", "history"]);
    expect(buffers.pickWrapper(ray)?.seed).toBe("explorer");
    buffers.dispose();
  });

  const eye = { x: 100, y: 0, z: 0 };
  const front = { center: { x: 60, y: 0, z: 0 }, radius: 10 };
  const rear = { center: { x: 0, y: 0, z: 0 }, radius: 15 };
  const hits = ["front", "rear"];
  const pinned = new Set(["rear"]);
  const aligned = (id: string) => id === "front" ? front : rear;

  it("compares apparent size from the current eye, even when the rear folder is larger in world space", () => {
    expect(shellPickerOrder(hits, pinned, eye, aligned)).toEqual(["rear", "front"]);
    expect(shellPickerOrder(hits, pinned, { ...eye, x: 300 }, aligned)).toEqual(hits);
  });

  it("keeps depth order when even one intervening shell overlaps only part of the bright folder", () => {
    const depth = ["front", "middle", "rear"];
    const middle = { center: { x: 30, y: 10, z: 0 }, radius: 13 };
    expect(shellPickerOrder(depth, pinned, eye, id => id === "middle" ? middle : aligned(id))).toEqual(depth);
  });

  it("keeps depth order for tied emphasis, missing hulls or a camera inside the front hull", () => {
    expect(shellPickerOrder(hits, new Set(), eye, aligned)).toEqual(hits);
    expect(shellPickerOrder(hits, new Set(hits), eye, aligned)).toEqual(hits);
    expect(shellPickerOrder(hits, pinned, eye, id => id === "rear" ? rear : undefined)).toEqual(hits);
    expect(shellPickerOrder(hits, pinned, front.center, aligned)).toEqual(hits);
  });
});

describe("folder menu placement", () => {
  function check(x: number, y: number, width: number, height: number, labels: LabelBox[]) {
    const size = { width: 204, height: 136 };
    const spot = shellPickerPosition({ x, y }, size, { width, height }, labels);
    expect(spot.x).toBeGreaterThanOrEqual(8);
    expect(spot.y).toBeGreaterThanOrEqual(8);
    expect(spot.x + size.width).toBeLessThanOrEqual(width - 8);
    expect(spot.y + size.height).toBeLessThanOrEqual(height - 8);
    for (const box of [...labels, { x, y, width: 0, height: 0 }]) {
      expect(spot.x + size.width + 10 <= box.x || spot.x >= box.x + box.width + 10
        || spot.y + size.height + 10 <= box.y || spot.y >= box.y + box.height + 10).toBe(true);
    }
  }

  it("keeps history · 32 and explorer/src · 26 readable at the aligned camera", () => {
    check(770.5, 425, 1280, 800, [
      { x: 731, y: 505, width: 79, height: 24 }, { x: 716, y: 667, width: 109, height: 24 }
    ]);
  });

  it("finds a free spot beyond both names at a narrow right edge", () => {
    check(333, 270, 342, 640, [
      { x: 200, y: 182, width: 100, height: 24 }, { x: 212, y: 354, width: 120, height: 24 }
    ]);
  });
});
