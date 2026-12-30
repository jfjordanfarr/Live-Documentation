/**
 * Unit tests for off-screen directional exit portals (`exit-portals.ts`).
 *
 * Verifies ray-box intersection, camera & mirrored coordinate projection, off-screen margin
 * filtering, partner deduplication, edge clustering (28 px), max-4-per-edge capping without
 * losing partners, border obstacle avoidance (`.map-cut-sign` 44 px clearance), and WCAG SC
 * 2.5.3 Label in Name compliance.
 */

import { describe, expect, it } from "vitest";

import {
  boundsToFrame,
  computeExitPortals,
  DEFAULT_EDGE_INSET,
  layoutToFrame,
  portalLabels,
  rayBoxIntersect,
  type FocusedWireEndpoint,
  type PortalFrame
} from "./exit-portals";
import type { Bounds } from "./layout-measure";

const FRAME: PortalFrame = { left: 0, top: 0, width: 1000, height: 800 };
const IDENTITY = { x: 0, y: 0, k: 1 };

function boxAt(cx: number, cy: number, width = 160, height = 80): Bounds {
  return {
    left: cx - width / 2,
    top: cy - height / 2,
    right: cx + width / 2,
    bottom: cy + height / 2,
    width,
    height
  };
}

function wireTo(
  partnerId: string,
  partnerName: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  role: "offers" | "uses" = "uses",
  partnerSize = { width: 160, height: 80 }
): FocusedWireEndpoint {
  return {
    from,
    to,
    role,
    partnerId,
    partnerName,
    partnerBounds: boxAt(to.x, to.y, partnerSize.width, partnerSize.height),
    originBounds: boxAt(from.x, from.y)
  };
}

describe("exit-portals", () => {
  describe("layoutToFrame & boundsToFrame", () => {
    it("projects unmirrored coordinates with scale and translation", () => {
      const p = layoutToFrame({ x: 100, y: 50 }, { x: 20, y: -10, k: 2 });
      expect(p).toEqual({ x: 220, y: 90 });

      const r = boundsToFrame({ left: 100, top: 50, right: 200, bottom: 100, width: 100, height: 50 }, { x: 20, y: -10, k: 2 });
      expect(r).toEqual({ left: 220, right: 420, top: 90, bottom: 190 });
    });

    it("reflects X across reflectionAxis when mirrored", () => {
      const axis = 500;
      const p = layoutToFrame({ x: 300, y: 100 }, IDENTITY, true, axis);
      expect(p).toEqual({ x: 700, y: 100 });

      const r = boundsToFrame({ left: 200, top: 0, right: 300, bottom: 50, width: 100, height: 50 }, IDENTITY, true, axis);
      expect(r).toEqual({ left: 700, right: 800, top: 0, bottom: 50 });
    });
  });

  describe("rayBoxIntersect", () => {
    it("hits right, left, top, and bottom inset edges accurately", () => {
      const right = rayBoxIntersect({ x: 500, y: 400 }, { x: 1500, y: 400 }, FRAME, 10);
      expect(right).toEqual({ edge: "right", x: 990, y: 400 });

      const left = rayBoxIntersect({ x: 500, y: 400 }, { x: -500, y: 400 }, FRAME, 10);
      expect(left).toEqual({ edge: "left", x: 10, y: 400 });

      const top = rayBoxIntersect({ x: 500, y: 400 }, { x: 500, y: -400 }, FRAME, 10);
      expect(top).toEqual({ edge: "top", x: 500, y: 10 });

      const bottom = rayBoxIntersect({ x: 500, y: 400 }, { x: 500, y: 1400 }, FRAME, 10);
      expect(bottom).toEqual({ edge: "bottom", x: 500, y: 790 });
    });

    it("intersects diagonal rays at the exact border point", () => {
      // From (500, 400) toward (1500, 900): slope = 0.5; at x = 990 (dx = 490), y = 400 + 245 = 645
      const hit = rayBoxIntersect({ x: 500, y: 400 }, { x: 1500, y: 900 }, FRAME, 10);
      expect(hit?.edge).toBe("right");
      expect(hit?.x).toBeCloseTo(990, 5);
      expect(hit?.y).toBeCloseTo(645, 5);
    });

    it("returns null for degenerate zero-length rays or collapsed frames", () => {
      expect(rayBoxIntersect({ x: 500, y: 400 }, { x: 500, y: 400 }, FRAME, 10)).toBeNull();
      expect(rayBoxIntersect({ x: 5, y: 5 }, { x: 100, y: 5 }, { left: 0, top: 0, width: 10, height: 10 }, 10)).toBeNull();
    });
  });

  describe("computeExitPortals", () => {
    it("returns no portals when both endpoints are visible or both are off-screen", () => {
      const visible = wireTo("b", "B.ts", { x: 300, y: 300 }, { x: 700, y: 300 });
      const bothOff = wireTo("c", "C.ts", { x: -400, y: 300 }, { x: 1500, y: 300 });
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires: [visible, bothOff] });
      expect(portals).toEqual([]);
    });

    it("ignores partners that are still substantially inside the frame or within the off-screen margin", () => {
      // Partner box width 160 centered at x=980 -> left=900 (100px visible inside 1000px frame)
      const halfVisible = wireTo("half", "Half.ts", { x: 400, y: 400 }, { x: 980, y: 400 });
      // Tiny box centered 5px past right edge (within default 12px margin)
      const barelyPast = wireTo("tiny", "Tiny.ts", { x: 400, y: 400 }, { x: 1005, y: 400 }, "uses", { width: 4, height: 4 });
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires: [halfVisible, barelyPast] });
      expect(portals).toEqual([]);
    });

    it("makes no portal for a partner below the frame that nothing covers, as beside a story's card", () => {
      const frame = { ...FRAME, height: 500, under: 300 }, card = { left: 16, top: 508, right: 416, bottom: 760 };
      const portals = computeExitPortals({ frame, transform: IDENTITY, covers: [card], wires: [
        wireTo("beside.ts", "beside.ts", { x: 500, y: 200 }, { x: 700, y: 640 }),
        wireTo("under.ts", "under.ts", { x: 500, y: 200 }, { x: 200, y: 640 }),
        wireTo("past.ts", "past.ts", { x: 500, y: 200 }, { x: 700, y: 900 })
      ] });
      expect(portals.map(({ partnerId }) => partnerId).sort()).toEqual(["past.ts", "under.ts"]);
    });

    it("projects off-screen partners with correct edge, role, and WCAG SC 2.5.3 Label in Name", () => {
      const offersWire = wireTo("src/provider.ts", "provider.ts", { x: 500, y: 400 }, { x: -300, y: 400 }, "offers");
      const usesWire = wireTo("src/consumer.ts", "consumer.ts", { x: 500, y: 400 }, { x: 1400, y: 400 }, "uses");
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires: [offersWire, usesWire] });

      expect(portals).toHaveLength(2);
      const left = portals.find(p => p.edge === "left")!;
      const right = portals.find(p => p.edge === "right")!;

      expect(left.x).toBe(DEFAULT_EDGE_INSET);
      expect(left.y).toBe(400);
      expect(left.role).toBe("offers");
      expect(left.roles).toEqual(["offers"]);
      expect(left.label).toBe("provider.ts");
      expect(left.ariaLabel.startsWith(left.label)).toBe(true);

      expect(right.x).toBe(FRAME.width - DEFAULT_EDGE_INSET);
      expect(right.y).toBe(400);
      expect(right.role).toBe("uses");
      expect(right.roles).toEqual(["uses"]);
      expect(right.label).toBe("consumer.ts");
      expect(right.ariaLabel.startsWith(right.label)).toBe(true);
    });

    it("leaves the on-screen card readable on a phone, including on the return trip", () => {
      const frame = { left: 0, top: 0, width: 342, height: 410 };
      const wire = wireTo("web", "Web.config", { x: 171, y: 205 }, { x: -320, y: 205 });
      wire.originBounds = boxAt(171, 205, 310, 165);
      for (const mirrored of [true, false]) {
        const [portal] = computeExitPortals({ frame, transform: IDENTITY, wires: [wire], mirrored, reflectionAxis: 171 });
        expect(portal.edge).toBe(mirrored ? "right" : "left");
        expect(portal.y + 15 <= wire.originBounds.top || portal.y - 15 >= wire.originBounds.bottom).toBe(true);
      }
    });

    it("keeps all partners when a tall card occupies the entire edge on either side", () => {
      const frame = { left: 0, top: 0, width: 390, height: 550 };
      const wires = [220, 225, 231, 238, 330].map((y, i) => ({
        ...wireTo(String(i), `Partner${i}.ts`, { x: 195, y }, { x: -330, y }),
        originBounds: boxAt(195, 275, 330, 530)
      }));
      for (const mirrored of [false, true]) {
        const portals = computeExitPortals({ frame, transform: IDENTITY, wires, mirrored, reflectionAxis: 195 });
        expect(portals.map(p => p.count)).toEqual([4, 1]);
        expect(portals.map(p => p.edge)).toEqual(Array(2).fill(mirrored ? "right" : "left"));
        expect(portals.every(p => p.labelWidth <= 20)).toBe(true);
        expect(portals[0].ariaLabel).toContain("nearest of 4");
      }
    });

    it("separates bottom-edge targets from each other and the Help control without losing destinations", () => {
      const frame = { left: 0, top: 0, width: 390, height: 550 };
      const help = { left: 336, right: 380, top: 494, bottom: 538 };
      const wires = [135, 245, 305, 356].map((x, i) =>
        wireTo(String(i), `Partner${i}.ts`, { x, y: 240 }, { x, y: 800 }));
      const portals = computeExitPortals({ frame, transform: IDENTITY, wires, obstacles: [help] });
      expect(portals.reduce((sum, p) => sum + p.count, 0)).toBe(wires.length);
      for (const [i, portal] of portals.entries()) {
        expect(portal.edge).toBe("bottom");
        const right = portal.x + Math.max(44, portal.labelWidth) / 2;
        expect(right).toBeLessThan(help.left);
        if (portals[i + 1]) expect(right).toBeLessThan(portals[i + 1].x - Math.max(44, portals[i + 1].labelWidth) / 2);
      }
    });

    it("flips exit edge cleanly when the 2D map is mirrored", () => {
      // Unmirrored: origin at x=500, partner at x=1400 -> right edge.
      // Mirrored about axis=500: origin stays at 500, partner reflects to x=-400 -> left edge!
      const w = wireTo("src/consumer.ts", "consumer.ts", { x: 500, y: 400 }, { x: 1400, y: 400 }, "uses");
      const mirroredPortals = computeExitPortals({
        frame: FRAME,
        transform: IDENTITY,
        mirrored: true,
        reflectionAxis: 500,
        wires: [w]
      });
      expect(mirroredPortals).toHaveLength(1);
      expect(mirroredPortals[0].edge).toBe("left");
      expect(mirroredPortals[0].role).toBe("uses");
    });

    it("deduplicates multiple symbol wires reaching the same off-screen partner and merges roles", () => {
      const w1 = wireTo("src/target.ts", "target.ts", { x: 500, y: 380 }, { x: 1400, y: 380 }, "uses");
      const w2 = wireTo("src/target.ts", "target.ts", { x: 500, y: 420 }, { x: 1400, y: 420 }, "offers");
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires: [w1, w2] });
      expect(portals).toHaveLength(1);
      expect(portals[0].count).toBe(1);
      expect(portals[0].roles).toEqual(["offers", "uses"]);
    });

    it("clusters nearby partners within 28 px along the same edge and puts the nearest partner first", () => {
      // Three partners exiting right edge around y = 300, 312, 326 (gaps 12px and 14px <= 28px)
      const far = wireTo("src/far.ts", "far.ts", { x: 500, y: 300 }, { x: 2200, y: 300 }, "uses");
      const near = wireTo("src/near.ts", "near.ts", { x: 500, y: 312 }, { x: 1200, y: 312 }, "offers");
      const mid = wireTo("src/mid.ts", "mid.ts", { x: 500, y: 326 }, { x: 1600, y: 326 }, "uses");
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires: [far, near, mid] });

      expect(portals).toHaveLength(1);
      expect(portals[0].count).toBe(3);
      expect(portals[0].partnerId).toBe("src/near.ts");
      expect(portals[0].label).toBe("near.ts +2");
      expect(portals[0].ariaLabel).toContain("near.ts +2");
      expect(portals[0].roles).toEqual(["offers", "uses"]);
    });

    it("caps each edge to at most 4 portals while preserving every partner in cluster counts", () => {
      // 7 well-spaced partners exiting the right edge
      const ys = [80, 180, 280, 380, 480, 580, 680];
      const wires = ys.map((y, idx) => wireTo(`p${idx}`, `File${idx}.ts`, { x: 500, y }, { x: 1500, y }));
      const portals = computeExitPortals({ frame: FRAME, transform: IDENTITY, wires });

      expect(portals.length).toBeLessThanOrEqual(4);
      const totalPartners = portals.reduce((sum, p) => sum + p.count, 0);
      expect(totalPartners).toBe(7);
      for (const p of portals) {
        expect(p.ariaLabel.startsWith(p.label)).toBe(true);
      }
    });

    it("clears visible .map-cut-sign obstacles by at least 44 px on vertical and horizontal edges", () => {
      // Cut sign pill centered at right edge midpoint (y = 386..414)
      const rightCutSign = { left: 944, top: 386, right: 992, bottom: 414 };
      // Cut sign pill centered at top edge midpoint (x = 478..522)
      const topCutSign = { left: 478, top: 8, right: 522, bottom: 36 };
      const rightWire = wireTo("src/right.ts", "right.ts", { x: 500, y: 400 }, { x: 1500, y: 400 });
      const topWire = wireTo("src/top.ts", "top.ts", { x: 500, y: 400 }, { x: 500, y: -400 }, "offers");
      const portals = computeExitPortals({
        frame: FRAME,
        transform: IDENTITY,
        wires: [rightWire, topWire],
        obstacles: [rightCutSign, topCutSign]
      });

      expect(portals).toHaveLength(2);
      const rightPortal = portals.find(p => p.edge === "right")!;
      expect(rightPortal.y <= rightCutSign.top - 44 + 1e-6 || rightPortal.y >= rightCutSign.bottom + 44 - 1e-6).toBe(true);

      const topPortal = portals.find(p => p.edge === "top")!;
      expect(topPortal.x <= topCutSign.left - 44 + 1e-6 || topPortal.x >= topCutSign.right + 44 - 1e-6).toBe(true);
    });

    it("satisfies WCAG SC 2.5.3 Label in Name for single and clustered portals", () => {
      const single = portalLabels({
        partnerId: "a/PaymentsController.cs",
        partnerName: "PaymentsController.cs",
        partnerBounds: boxAt(0, 0),
        role: "offers",
        roles: ["offers"],
        distance: 500
      }, 1);
      expect(single.label).toBe("PaymentsController.cs");
      expect(single.ariaLabel).toContain(single.label);

      const multi = portalLabels({
        partnerId: "a/PaymentsController.cs",
        partnerName: "PaymentsController.cs",
        partnerBounds: boxAt(0, 0),
        role: "uses",
        roles: ["uses"],
        distance: 500
      }, 4);
      expect(multi.label).toBe("PaymentsController.cs +3");
      expect(multi.ariaLabel).toContain(multi.label);
    });

    it("slides border portals clear of the active pointer so hover never spawns a pill under the cursor", () => {
      const portals = computeExitPortals({
        frame: FRAME,
        transform: IDENTITY,
        pointer: { x: 960, y: 300 },
        wires: [{
          from: { x: 500, y: 300 },
          to: { x: 1600, y: 300 },
          role: "uses",
          partnerId: "b/Service.ts",
          partnerName: "Service.ts",
          partnerBounds: boxAt(1600, 300),
          originBounds: boxAt(500, 300)
        }]
      });
      expect(portals).toHaveLength(1);
      expect(portals[0].edge).toBe("right");
      expect(Math.abs(portals[0].y - 300)).toBeGreaterThanOrEqual(36 - 1e-6);
    });

    it("omits a portal if a tight frame forces it to overlap the active pointer", () => {
      const tightFrame = { left: 0, top: 0, width: 220, height: 70 };
      const portals = computeExitPortals({
        frame: tightFrame,
        transform: IDENTITY,
        pointer: { x: 110, y: 35 },
        wires: [{
          from: { x: 110, y: 35 },
          to: { x: 900, y: 35 },
          role: "uses",
          partnerId: "b/Service.ts",
          partnerName: "Service.ts",
          partnerBounds: boxAt(900, 35),
          originBounds: boxAt(110, 35)
        }]
      });
      expect(portals).toEqual([]);
    });
  });
});
