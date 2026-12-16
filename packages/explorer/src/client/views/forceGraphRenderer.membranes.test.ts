/** A layout switch must never draw, capture or use the previous layout's free-sphere membranes. */
import { Scene } from "three";
import { describe, expect, it, vi } from "vitest";

import { createSpatialMembranes, type MembraneSceneInput } from "./forceGraphMembranes";
import { DUAL_KAWASE_DOWN_OFFSET, DUAL_KAWASE_UP_OFFSET, MembraneDraw } from "./forceGraphRenderer";

function scene(mode: "structure" | "flow", file: string): MembraneSceneInput {
  return { enabled: true, mode, groups: [{
    id: "group",
    nodes: [{ id: "a", x: -18, y: 0, z: 0, radius: 7 }, { id: file, x: 18, y: 0, z: 0, radius: 7 }],
    edges: [{ a: 0, b: 1, refCount: 2 }], alphaMemberIds: ["a", file]
  }] };
}

function setup() {
  const mesh = createSpatialMembranes(new Scene());
  const wires = vi.fn();
  return { mesh, wires, draw: new MembraneDraw(mesh, wires) };
}

describe("membrane lifetime", () => {
  it.each(["structure", "flow"] as const)("hides %s immediately and installs only the final picture on release", mode => {
    const { draw, mesh, wires } = setup();
    const next = mode === "structure" ? "flow" : "structure";
    draw.sync(0, "first", () => scene(mode, "old"));
    expect(mesh.getState().visible).toBe(true);
    expect(mesh.groupIndexOf("old")).toBe(0);
    expect(mesh.captureTunnels()).toHaveLength(mode === "flow" ? 1 : 0);

    draw.setDeferred(true, next);
    expect(mesh.getState()).toMatchObject({ mode: next, visible: false, drawCalls: 0, groupCount: 0 });
    expect(mesh.groupIndexOf("old")).toBe(-1);
    expect(mesh.captureTunnels()).toEqual([]);
    expect(draw.membershipSig()).toBe("off");
    const collect = vi.fn(() => scene(next, "new"));
    draw.sync(1, "moving", collect);
    draw.sync(300, "final", collect);
    expect(draw.due(500)).toBe(false);
    expect(collect).not.toHaveBeenCalled();
    draw.setDeferred(false, next);
    draw.sync(501, "final", collect);
    draw.sync(1000, "final", collect);
    expect(collect).toHaveBeenCalledTimes(1);
    expect(mesh.getState()).toMatchObject({ mode: next, visible: true, drawCalls: 1 });
    expect(mesh.groupIndexOf("old")).toBe(-1);
    expect(mesh.groupIndexOf("new")).toBe(0);
    expect(wires).toHaveBeenCalledTimes(3);
    mesh.dispose();
  });

  it("clears same-size replacements inside the throttle and wakes a quiet canvas once", () => {
    const { draw, mesh } = setup();
    draw.sync(0, "first", () => scene("flow", "old"));
    const first = draw.membershipSig();
    draw.clear("flow");
    const collect = vi.fn(() => scene("flow", "replacement"));
    draw.sync(20, "next", collect);
    expect(mesh.getState().visible).toBe(false);
    expect(draw.due(119)).toBe(false);
    expect(draw.due(120)).toBe(true);
    draw.sync(120, "next", collect);
    expect(draw.due(400)).toBe(false);
    expect(collect).toHaveBeenCalledTimes(1);
    expect(mesh.groupIndexOf("replacement")).toBe(0);
    expect(draw.membershipSig()).not.toBe(first);
    mesh.dispose();
  });

  it("keeps small position updates smooth, cancels a stale pending flush and permits a rapid return", () => {
    const { draw, mesh } = setup();
    const collect = vi.fn(() => scene("flow", "b"));
    draw.sync(0, "original", collect);
    draw.sync(20, "position", collect);
    expect(mesh.getState().visible).toBe(true);
    expect(draw.due(120)).toBe(true);
    draw.setDeferred(true, "structure");
    draw.clear("flow");
    expect(draw.due(120)).toBe(false);
    draw.setDeferred(false, "flow");
    draw.sync(40, "original", collect);
    expect(mesh.getState()).toMatchObject({ mode: "flow", visible: true });
    expect(collect).toHaveBeenCalledTimes(2);
    mesh.dispose();
  });

  it("keeps calibrated Dual-Kawase DoF blur offsets gentle enough for unfocused doorways and bounce glints to remain legible", () => {
    expect(DUAL_KAWASE_DOWN_OFFSET).toBeCloseTo(0.72, 4);
    expect(DUAL_KAWASE_UP_OFFSET).toBeCloseTo(0.60, 4);
    expect(DUAL_KAWASE_DOWN_OFFSET).toBeGreaterThan(0.5);
    expect(DUAL_KAWASE_DOWN_OFFSET).toBeLessThan(0.8);
    expect(DUAL_KAWASE_UP_OFFSET).toBeGreaterThan(0.45);
    expect(DUAL_KAWASE_UP_OFFSET).toBeLessThan(0.7);
  });
});
