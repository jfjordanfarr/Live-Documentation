/**
 * Unit tests for pan-zoom pure functions.
 *
 * Tests cover the mathematical computations for zoom, clamping, and easing
 * without requiring DOM or runtime dependencies.
 */

import { describe, expect, it, vi } from "vitest";

import { animateMapTransform, clamp, easeOutCubic, handleWheel, interpolateMapTransform, WHEEL_ZOOM_DURATION_MS, zoomAtPoint } from "./pan-zoom";
import type { LocalViewRuntime } from "./runtime";
import type { MapTransform } from "./types";
import { UNMEASURED_FLOOR } from "./zoom-limits";

describe("pan-zoom", () => {
  describe("clamp", () => {
    it("returns value when within range", () => {
      expect(clamp(5, 0, 10)).toBe(5);
      expect(clamp(0, 0, 10)).toBe(0);
      expect(clamp(10, 0, 10)).toBe(10);
    });

    it("clamps to minimum when below range", () => {
      expect(clamp(-5, 0, 10)).toBe(0);
      expect(clamp(-100, 0, 10)).toBe(0);
    });

    it("clamps to maximum when above range", () => {
      expect(clamp(15, 0, 10)).toBe(10);
      expect(clamp(1000, 0, 10)).toBe(10);
    });

    it("handles floating point values", () => {
      expect(clamp(0.5, 0, 1)).toBe(0.5);
      expect(clamp(-0.1, 0, 1)).toBe(0);
      expect(clamp(1.1, 0, 1)).toBe(1);
    });

    it("handles negative ranges", () => {
      expect(clamp(-5, -10, -2)).toBe(-5);
      expect(clamp(-15, -10, -2)).toBe(-10);
      expect(clamp(0, -10, -2)).toBe(-2);
    });

    it("handles equal min and max", () => {
      expect(clamp(5, 3, 3)).toBe(3);
      expect(clamp(0, 3, 3)).toBe(3);
    });
  });

  describe("easeOutCubic", () => {
    it("returns 0 at t=0", () => {
      expect(easeOutCubic(0)).toBe(0);
    });

    it("returns 1 at t=1", () => {
      expect(easeOutCubic(1)).toBe(1);
    });

    it("decelerates over time (derivative decreases)", () => {
      // Cubic ease-out should accelerate quickly then slow down
      // Check that values grow faster in first half than second half
      const quarter = easeOutCubic(0.25);
      const half = easeOutCubic(0.5);
      const threeQuarter = easeOutCubic(0.75);

      // First quarter should cover more distance than last quarter
      const firstQuarterDistance = quarter;
      const lastQuarterDistance = 1 - threeQuarter;
      expect(firstQuarterDistance).toBeGreaterThan(lastQuarterDistance);

      // Value should be monotonically increasing
      expect(quarter).toBeGreaterThan(0);
      expect(half).toBeGreaterThan(quarter);
      expect(threeQuarter).toBeGreaterThan(half);
    });

    it("passes through midpoint above 0.5 (ease-out characteristic)", () => {
      // Ease-out starts fast, so at t=0.5 we should be more than halfway
      const half = easeOutCubic(0.5);
      expect(half).toBeGreaterThan(0.5);
    });

    it("handles values outside 0-1 range", () => {
      // The formula still works mathematically, even if not intended use
      expect(easeOutCubic(-0.5)).toBeLessThan(0);
      expect(easeOutCubic(1.5)).toBeGreaterThan(1);
    });
  });

  describe("zoomAtPoint", () => {
    /**
     * Creates a minimal mock runtime for testing zoom calculations.
     */
    function createMockRuntime(initialTransform: MapTransform): {
      runtime: LocalViewRuntime;
      getTransform: () => MapTransform;
    } {
      let currentTransform = { ...initialTransform };

      const runtime = {} as LocalViewRuntime;

      // Use defineProperty to set up getter/setter for mapTransform
      Object.defineProperty(runtime, "mapTransform", {
        get: () => currentTransform,
        set: (t: MapTransform) => {
          currentTransform = t;
        },
        enumerable: true,
        configurable: true
      });

      return {
        runtime,
        getTransform: () => currentTransform
      };
    }

    it("zooms in with positive delta", () => {
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 1 });
      let callbackCalled = false;

      zoomAtPoint(runtime, 100, 100, 0.5, () => {
        callbackCalled = true;
      });

      const newTransform = getTransform();
      expect(newTransform.k).toBeGreaterThan(1);
      expect(callbackCalled).toBe(true);
    });

    it("zooms out with negative delta", () => {
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 1 });

      zoomAtPoint(runtime, 100, 100, -0.5, () => {});

      const newTransform = getTransform();
      expect(newTransform.k).toBeLessThan(1);
    });

    it("zooms out to the map's farthest zoom while preserving the point under the cursor", () => {
      // The floor the controller derives from the map (zoom-limits.ts) replaced the fixed 0.05 on 2026-11-06.
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 0.5 });
      runtime.zoomFloor = 0.16;

      // Large negative delta should hit the floor
      zoomAtPoint(runtime, 100, 100, -10, () => {});

      expect(getTransform().k).toBe(0.16);
      expect((100 - getTransform().x) / getTransform().k).toBeCloseTo(200, 5);
      expect((100 - getTransform().y) / getTransform().k).toBeCloseTo(200, 5);
    });

    it("before the map is measured, keeps only a guard that the scale stays positive", () => {
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 0.5 });
      runtime.zoomFloor = null;
      zoomAtPoint(runtime, 100, 100, -10, () => {});
      expect(getTransform().k).toBe(UNMEASURED_FLOOR);
    });

    it("clamps zoom level to maximum 3", () => {
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 2.5 });

      // Large positive delta should hit the ceiling
      zoomAtPoint(runtime, 100, 100, 10, () => {});

      expect(getTransform().k).toBe(3);
    });

    it("zooms centered on the specified point", () => {
      // Zooming at the transform origin (0,0) should not change x,y
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 1 });

      zoomAtPoint(runtime, 0, 0, 0.5, () => {});

      const t = getTransform();
      // At origin, zooming should keep x,y at 0
      expect(t.x).toBeCloseTo(0, 5);
      expect(t.y).toBeCloseTo(0, 5);
    });

    it("preserves point under cursor after zoom", () => {
      // When zooming at point (100, 100), that point should remain fixed
      const { runtime, getTransform } = createMockRuntime({ x: 0, y: 0, k: 1 });

      // Point in local coordinates before zoom
      const pointX = 100;
      const pointY = 100;
      const localXBefore = (pointX - 0) / 1; // = 100
      const localYBefore = (pointY - 0) / 1; // = 100

      zoomAtPoint(runtime, pointX, pointY, 0.5, () => {});

      const t = getTransform();
      // After zoom, the same point should map to the same local coordinates
      const localXAfter = (pointX - t.x) / t.k;
      const localYAfter = (pointY - t.y) / t.k;

      expect(localXAfter).toBeCloseTo(localXBefore, 5);
      expect(localYAfter).toBeCloseTo(localYBefore, 5);
    });

    it("handles off-center initial transform", () => {
      const { runtime, getTransform } = createMockRuntime({ x: 50, y: 30, k: 1.5 });

      zoomAtPoint(runtime, 200, 150, 0.3, () => {});

      const t = getTransform();
      // Verify the zoom happened
      expect(t.k).toBeGreaterThan(1.5);
      // The point (200, 150) in viewport coords should still map to the same local coords
      const localXBefore = (200 - 50) / 1.5;
      const localYBefore = (150 - 30) / 1.5;
      const localXAfter = (200 - t.x) / t.k;
      const localYAfter = (150 - t.y) / t.k;
      expect(localXAfter).toBeCloseTo(localXBefore, 5);
      expect(localYAfter).toBeCloseTo(localYBefore, 5);
    });
  });

  it("consumes wheel notches at both limits without moving or restarting a pending zoom", () => {
    for (const k of [0.16, 3]) {
      const target = { x: 25, y: -30, k };
      for (const moving of [false, true]) {
        const current = moving ? { x: 0, y: 0, k: 1 } : target;
        const runtime = {
          mapTransform: current, mapAnimationTarget: moving ? target : null, zoomFloor: 0.16,
          viewport: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }
        } as LocalViewRuntime;
        const preventDefault = vi.fn(), changed = vi.fn();
        handleWheel(runtime, {
          deltaY: k < 1 ? 120 : -120, deltaX: 0, deltaMode: 0, preventDefault
        } as unknown as WheelEvent, changed);
        expect(preventDefault).toHaveBeenCalledOnce();
        expect(changed).not.toHaveBeenCalled();
        expect(runtime.mapTransform).toBe(current);
        expect(runtime.mapAnimationTarget).toBe(moving ? target : null);
      }
    }
  });

  // A step of a story waited for ever for an ease that another move of the camera had cut off (2026-12-30).
  it("ends an ease that somebody waits for as soon as another move takes the camera", () => {
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 7));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    try {
      const runtime = { mapTransform: { x: 0, y: 0, k: 1 }, mapAnimationTarget: { x: 9, y: 9, k: 1 }, mapEase: { ride: false }, zoomFloor: 0.16 } as LocalViewRuntime;
      animateMapTransform(runtime, { x: 40, y: 0, k: 1 }, () => {});
      expect(runtime.mapEase).toBeNull();
      expect(runtime.mapAnimationTarget).toEqual({ x: 40, y: 0, k: 1 });
    } finally { vi.unstubAllGlobals(); }
  });

  describe("interpolateMapTransform", () => {
    it("interpolates scale logarithmically (geometric midpoint at eased = 0.5)", () => {
      const from: MapTransform = { x: 0, y: 0, k: 1 };
      const to: MapTransform = { x: 0, y: 0, k: 0.25 };

      expect(interpolateMapTransform(from, to, 0).k).toBeCloseTo(1, 10);
      expect(interpolateMapTransform(from, to, 0.5).k).toBeCloseTo(0.5, 10);
      expect(interpolateMapTransform(from, to, 1).k).toBeCloseTo(0.25, 10);

      // Zooming in follows the exact symmetric geometric progression
      const zoomedIn = interpolateMapTransform({ x: 0, y: 0, k: 0.5 }, { x: 0, y: 0, k: 2 }, 0.5);
      expect(zoomedIn.k).toBeCloseTo(1, 10);
    });

    it("keeps the pixel under the zoom cursor locked with 0.00 px drift at t = 0.25, 0.5, 0.75", () => {
      const cursor = { x: 420, y: 310 };
      const from: MapTransform = { x: 110, y: -45, k: 1.0 };
      const worldX = (cursor.x - from.x) / from.k;
      const worldY = (cursor.y - from.y) / from.k;

      for (const targetK of [0.25, 0.4, 2.5]) {
        const to: MapTransform = {
          x: cursor.x - worldX * targetK,
          y: cursor.y - worldY * targetK,
          k: targetK
        };

        for (const t of [0.25, 0.5, 0.75]) {
          const mid = interpolateMapTransform(from, to, t);
          const screenX = mid.x + worldX * mid.k;
          const screenY = mid.y + worldY * mid.k;
          expect(Math.abs(screenX - cursor.x)).toBeLessThan(1e-9);
          expect(Math.abs(screenY - cursor.y)).toBeLessThan(1e-9);
        }
      }
    });

    it("moves every world point along a straight screen-space line during simultaneous pan and zoom", () => {
      const from: MapTransform = { x: 50, y: 20, k: 1.0 };
      const to: MapTransform = { x: -320, y: 180, k: 0.25 };
      const world = { x: 300, y: 220 };
      const startScreen = { x: from.x + world.x * from.k, y: from.y + world.y * from.k };
      const endScreen = { x: to.x + world.x * to.k, y: to.y + world.y * to.k };
      const dx = endScreen.x - startScreen.x;
      const dy = endScreen.y - startScreen.y;

      for (const t of [0.25, 0.5, 0.75]) {
        const mid = interpolateMapTransform(from, to, t);
        const mx = mid.x + world.x * mid.k;
        const my = mid.y + world.y * mid.k;
        // Cross product with (start -> end) must be 0: exact collinearity, zero curved drift.
        const cross = (mx - startScreen.x) * dy - (my - startScreen.y) * dx;
        expect(Math.abs(cross)).toBeLessThan(1e-9);
      }
    });

    it("falls back linearly for pure pan and is continuous across equal scales", () => {
      const from: MapTransform = { x: 100, y: 200, k: 1.2 };
      const to: MapTransform = { x: 300, y: -100, k: 1.2 };
      const mid = interpolateMapTransform(from, to, 0.25);
      expect(mid.x).toBeCloseTo(150, 10);
      expect(mid.y).toBeCloseTo(125, 10);
      expect(mid.k).toBeCloseTo(1.2, 10);

      // Tiny scale difference must match pure-pan limit smoothly
      const near = interpolateMapTransform(from, { ...to, k: 1.2 + 1e-5 }, 0.25);
      expect(near.x).toBeCloseTo(150, 3);
      expect(near.y).toBeCloseTo(125, 3);
    });

    it("uses a crisp 180 ms wheel zoom duration", () => {
      expect(WHEEL_ZOOM_DURATION_MS).toBe(180);
    });
  });
});
