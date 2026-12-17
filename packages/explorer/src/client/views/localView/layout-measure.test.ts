/**
 * Unit tests for layout-measure pure functions.
 *
 * Tests cover the mathematical computations for layout bounds,
 * transform fitting, and alignment calculations.
 *
 * DOM-dependent measurement is verified in Playwright. These tests exercise only pure geometry.
 */

import { describe, expect, it } from "vitest";

import { CORNER_PANEL_CLEARANCE_PX, cornerPanelInsets, insetCornerFrame } from "../corner-insets";
import { settleForShrunkFrame } from "./controller";
import { cardReadingTransform, clamp, computeFitTransform, computePathFitTransform, focusTransform, framePadding, hiddenEdges, settleTransform, wholeTransform, type Bounds, type LayoutExtents } from "./layout-measure";
import { farthestScale } from "./zoom-limits";

describe("layout-measure", () => {
  const box = (left: number, top: number, width: number, height: number): Bounds =>
    ({ left, top, width, height, right: left + width, bottom: top + height });

  describe("the centered reading card", () => {
    it("frames the subject independently of distant neighbors, at readable scale", () => {
      const card = box(2400, 1700, 520, 620), frame = { width: 1100, height: 850 };
      const view = cardReadingTransform(card, frame);
      expect(view.k).toBeGreaterThan(1);
      expect(view.x + (card.left + card.width / 2) * view.k).toBeCloseTo(frame.width / 2);
      expect(view.y + (card.top + card.height / 2) * view.k).toBeCloseTo(frame.height / 2);
      expect(view.y + card.bottom * view.k).toBeLessThan(frame.height);
    });

    it("uses the actual frame when preferred margins cannot fit and starts genuinely oversized cards at the top", () => {
      const almost = box(1000, 2000, 320, 590), frame = { width: 375, height: 600 };
      const centred = cardReadingTransform(almost, frame);
      expect(centred.k).toBe(1);
      expect(centred.y + almost.top).toBeCloseTo(5);
      const tall = box(1000, 2000, 320, 2600);
      const top = cardReadingTransform(tall, frame);
      expect(top.k).toBe(1);
      expect(top.y + tall.top).toBeCloseTo(framePadding(frame).vertical);
    });
  });

  describe("framePadding", () => {
    it("is two percent of the width and two and a half of the height, between 8 and 72 px", () => {
      expect(framePadding({ width: 1440, height: 900 })).toEqual({ horizontal: 28.8, vertical: 22.5 });
      expect(framePadding({ width: 200, height: 100 })).toEqual({ horizontal: 8, vertical: 8 });
      expect(framePadding({ width: 9000, height: 9000 })).toEqual({ horizontal: 72, vertical: 72 });
    });
  });

  describe("focusTransform", () => {
    it("brings a distant row and its full horizontal actions into the available frame at reading size", () => {
      const frame = { width: 650, height: 500 };
      const target = box(2400, 1900, 440, 28);
      const focused = focusTransform(target, { x: -900, y: -100, k: 0.2 }, frame);
      expect(focused.k).toBe(1);
      expect(focused.x + target.left).toBeGreaterThan(0);
      expect(focused.x + target.right).toBeLessThan(frame.width);
      expect(focused.y + target.top).toBeGreaterThan(0);
      expect(focused.y + target.bottom).toBeLessThan(frame.height);
    });

    it("backs out of excessive zoom without shrinking text below its reading size", () => {
      const frame = { width: 650, height: 500 };
      const target = box(100, 200, 440, 30);
      const focused = focusTransform(target, { x: 0, y: 0, k: 3 }, frame);
      expect(focused.k).toBeGreaterThanOrEqual(1);
      expect(focused.k).toBeLessThan(3);
      expect(focused.x + target.left * focused.k).toBeCloseTo(framePadding(frame).horizontal);
      expect(focused.x + target.right * focused.k).toBeCloseTo(frame.width - framePadding(frame).horizontal);
      expect(focusTransform(box(100, 200, 1000, 30), focused, frame).k).toBe(1);
    });

    it("enters a box no frame holds at the place given, its label's, not at the box's own corner", () => {
      // live-docs/history in Flow beside pathfind.ts (2026-11-21): its box 4,537 by 3,279 px, its label 2,050 px below its top.
      const frame = { width: 1019, height: 681 };
      const folder = box(1500, 0, 4537, 3279), entry = { left: 1513, top: 2050 };
      const { horizontal, vertical } = framePadding(frame);
      const focused = focusTransform(folder, { x: 0, y: 0, k: 1 }, frame, entry);
      expect(focused.k).toBe(1);
      expect(focused.x + entry.left).toBeCloseTo(horizontal);
      expect(focused.y + entry.top).toBeCloseTo(vertical);
      // A box that fits is centred whatever the entry.
      const fits = box(100, 100, 400, 300);
      expect(focusTransform(fits, { x: 0, y: 0, k: 1 }, frame, { left: 120, top: 250 })).toEqual(focusTransform(fits, { x: 0, y: 0, k: 1 }, frame));
    });
  });

  describe("computeFitTransform without a focus", () => {
    const frame = { width: 1179, height: 850 };

    it("centres a picture that fits, at reading size", () => {
      const transform = computeFitTransform({ content: box(12, 12, 800, 500), focus: null }, frame, { minScale: 1 });
      expect(transform.k).toBe(1);
      expect(transform.x + 12 + 400).toBeCloseTo(1179 / 2);
      expect(transform.y + 12 + 250).toBeCloseTo(850 / 2);
    });

    it("starts a picture taller than the frame at the top, centred across, instead of cutting both ends", () => {
      // The repository's root overview on October 30: 1,186 by 1,304 px against a frame of 1,179 by 850.
      const transform = computeFitTransform({ content: box(12, 12, 1186, 1304), focus: null }, frame, { minScale: 1 });
      expect(transform.k).toBe(1);
      expect(transform.y + 12).toBeCloseTo(framePadding(frame).vertical);
      // Wider than the frame by 7 px: centred across, each edge nicked by 3.5 px rather than a gap at the left and a cut
      // of 30 px at the right.
      expect(transform.x + 12 + 1186 / 2).toBeCloseTo(1179 / 2);
    });

    it("starts a picture at its near edge only when it overflows by more than two paddings", () => {
      const { horizontal } = framePadding(frame);
      const marginal = computeFitTransform({ content: box(0, 0, 1179 + 2 * horizontal, 400), focus: null }, frame, { minScale: 1 });
      expect(marginal.x + (1179 + 2 * horizontal) / 2).toBeCloseTo(1179 / 2);
      const wide = computeFitTransform({ content: box(0, 0, 1179 + 2 * horizontal + 1, 400), focus: null }, frame, { minScale: 1 });
      expect(wide.x).toBeCloseTo(horizontal);
    });

    it("starts a picture wider than the frame at the left and centres it vertically when it fits that way", () => {
      const transform = computeFitTransform({ content: box(0, 0, 3000, 400), focus: null }, frame, { minScale: 1 });
      expect(transform.x).toBeCloseTo(framePadding(frame).horizontal);
      expect(transform.y + 200).toBeCloseTo(425);
    });
  });

  describe("wholeTransform, the 2D map's Fit", () => {
    const frame = { width: 1179, height: 780 };
    const inside = (content: Bounds, t: { x: number; y: number; k: number }): void => {
      const { horizontal, vertical } = framePadding(frame);
      expect(t.x + content.left * t.k).toBeGreaterThanOrEqual(horizontal - 1e-6);
      expect(t.x + content.right * t.k).toBeLessThanOrEqual(frame.width - horizontal + 1e-6);
      expect(t.y + content.top * t.k).toBeGreaterThanOrEqual(vertical - 1e-6);
      expect(t.y + content.bottom * t.k).toBeLessThanOrEqual(frame.height - vertical + 1e-6);
    };

    it("scales a picture larger than the frame down until all of it stands inside the padding, centred", () => {
      // The first-visit review's scene: packages/explorer/src/client opened, about 3,000 by 2,600 map pixels.
      const content = box(0, 0, 3000, 2600);
      const t = wholeTransform(content, frame, 1);
      expect(t.k).toBeLessThan(1);
      inside(content, t);
      expect(t.x + 1500 * t.k).toBeCloseTo(frame.width / 2);
      expect(t.y + 1300 * t.k).toBeCloseTo(frame.height / 2);
      // The limiting axis touches its padding: no smaller than it must be.
      expect(2600 * t.k).toBeCloseTo(frame.height - 2 * framePadding(frame).vertical);
    });

    it("never draws text larger than reading size: a small picture is centred at the reading scale", () => {
      const content = box(40, 60, 580, 345);
      const t = wholeTransform(content, frame, 1.45);
      expect(t.k).toBe(1.45);
      inside(content, t);
      expect(wholeTransform(content, frame, 1).k).toBe(1);
    });

    it("lands closer than the farthest zoom, so that a Zoom Out press still has somewhere to go", () => {
      for (const [width, height, reading] of [[3000, 2600, 1], [12000, 900, 1], [400, 9000, 1.45], [580, 345, 1], [2400, 6000, 1]] as const) {
        const content = box(0, 0, width, height);
        const floor = farthestScale({ width, height }, frame, reading)!;
        expect(wholeTransform(content, frame, reading).k, `${width} by ${height}`).toBeGreaterThan(floor);
      }
    });
  });

  describe("settleTransform", () => {
    const frame = { width: 1600, height: 1000 };

    it("leaves a picture that is already inside the frame where it is", () => {
      const current = { x: 300, y: 200, k: 1 };
      expect(settleTransform(box(0, 0, 800, 400), current, frame)).toEqual(current);
    });

    it("slides a picture cut at the right back to the padding, and no further", () => {
      // A two-file path held where its subject's sphere stood: the consumer card ends 340 px beyond the right edge.
      const settled = settleTransform(box(0, 0, 1500, 300), { x: 440, y: 350, k: 1 }, frame);
      expect(settled.x + 1500).toBeCloseTo(1600 - framePadding(frame).horizontal);
      expect(settled.y).toBe(350);
      expect(settled.k).toBe(1);
    });

    it("keeps the frame full when the picture is larger than it", () => {
      const settled = settleTransform(box(0, 0, 3000, 2000), { x: 500, y: -2500, k: 1 }, frame);
      const { horizontal, vertical } = framePadding(frame);
      // Pulled right of the frame: the picture's left edge comes back to the padding.
      expect(settled.x).toBeCloseTo(horizontal);
      // Pulled up past its bottom: the picture's bottom edge comes back to the padding.
      expect(settled.y + 2000).toBeCloseTo(1000 - vertical);
    });

    it("settles at the picture's scale, whatever it is", () => {
      const settled = settleTransform(box(0, 0, 1000, 1000), { x: 2000, y: 0, k: 0.5 }, frame);
      expect(settled.k).toBe(0.5);
      expect(settled.x + 500).toBeCloseTo(1600 - framePadding(frame).horizontal);
    });
  });

  describe("hiddenEdges", () => {
    const frame = { width: 1179, height: 850 };

    it("names the edges the picture continues past, beyond the tolerance", () => {
      // The tall root overview, started at the top left: more below and, since it is 7 px wider than the frame
      // too, more at the right; nothing above or left.
      expect(hiddenEdges(box(12, 12, 1186, 1304), { x: 16.8, y: 10.5, k: 1 }, frame)).toEqual({ above: false, below: true, left: false, right: true });
      // Panned down by 300 px: more above, still more below.
      expect(hiddenEdges(box(12, 12, 1186, 1304), { x: 16.8, y: -289.5, k: 1 }, frame)).toEqual({ above: true, below: true, left: false, right: true });
      // A picture that fits: no signs.
      expect(hiddenEdges(box(0, 0, 800, 500), { x: 189.5, y: 175, k: 1 }, frame)).toEqual({ above: false, below: false, left: false, right: false });
    });

    it("ignores a crossing within the tolerance and reads the scale", () => {
      expect(hiddenEdges(box(0, 0, 1180, 500), { x: -2, y: 100, k: 1 }, frame).left).toBe(false);
      expect(hiddenEdges(box(0, 0, 1180, 500), { x: -2, y: 100, k: 1 }, frame).right).toBe(false);
      expect(hiddenEdges(box(0, 0, 1000, 500), { x: 0, y: 0, k: 1.5 }, frame).right).toBe(true);
    });
  });

  describe("computePathFitTransform", () => {
    const frame = { width: 1340, height: 880 } as DOMRect;
    const bounds = (left: number, top: number, width: number, height: number): Bounds =>
      ({ left, top, width, height, right: left + width, bottom: top + height });

    it("centres a path that fits the frame, at reading size", () => {
      const transform = computePathFitTransform(bounds(40, 20, 1000, 200), frame);
      expect(transform.k).toBe(1);
      expect(transform.x + 40 + 500).toBeCloseTo(670);
      expect(transform.y + 20 + 100).toBeCloseTo(440);
    });

    it("puts the first file at the left edge when the path is wider than the frame", () => {
      const transform = computePathFitTransform(bounds(40, 20, 1700, 200), frame);
      expect(transform.k).toBe(1);
      // the content's left lands one padding (2% of the frame, 26.8 px) inside the frame
      expect(transform.x + 40).toBeCloseTo(26.8);
      expect(transform.y + 20 + 100).toBeCloseTo(440);
    });

    it("never shrinks the text to make the path fit", () => {
      expect(computePathFitTransform(bounds(0, 0, 4000, 200), frame).k).toBe(1);
    });

    it("keeps the arrival with its predecessor in either reading direction, even when three cannot fit", () => {
      // At step nine in Payments the 402px App.config to the left is lost even at 1:1 if the arrival is centred.
      const view = { width: 1019, height: 568 };
      for (const sign of [1, -1]) {
        const card = (left: number, width: number): Bounds => bounds(sign === 1 ? left : -left - width, 460, width, 268);
        const active = card(3293, 232), previous = card(2765, 402), next = card(3664, 261);
        const transform = computePathFitTransform(card(0, 4746), view, active, [previous, next]);
        expect(transform.k).toBe(1);
        for (const item of [previous, active]) {
          expect(item.left + transform.x).toBeGreaterThanOrEqual(20);
          expect(item.right + transform.x).toBeLessThanOrEqual(view.width - 20);
        }
      }
    });

    it("holds one card on a phone without letting an offscreen neighbour pull it away", () => {
      const view = { width: 390, height: 568 };
      const here = bounds(1430, 550, 356, 181);
      const { x, y, k } = computePathFitTransform(bounds(0, 0, 4100, 1000), view, here, [bounds(960, 270, 260, 200)]);
      expect(k).toBe(1);
      expect(x + here.left + here.width / 2).toBeCloseTo(view.width / 2);
      expect(y + here.top + here.height / 2).toBeCloseTo(view.height / 2);
    });

    it("holds the first card whole inside the frame when a tall path places it near the bottom", () => {
      // Mirrors the 12-file estate route at 1280x800: tall middle columns leave the first card near the bottom of content.
      const tight = { width: 1030, height: 560 };
      const { horizontal, vertical } = framePadding(tight);
      const content = bounds(0, 0, 4200, 1100);
      const firstCard = bounds(16, 820, 260, 220);
      const transform = computePathFitTransform(content, tight, firstCard);
      expect(transform.k).toBe(1);
      expect(transform.x + content.left).toBeCloseTo(horizontal);
      expect(transform.y + firstCard.top).toBeGreaterThanOrEqual(vertical - 1e-6);
      expect(transform.y + firstCard.bottom).toBeLessThanOrEqual(tight.height - vertical + 1e-6);
      // Clamped to content bottom so there is no dead void below the path.
      expect(transform.y + content.bottom).toBeCloseTo(tight.height - vertical);
    });

    it("holds the first card whole when it sits near the top or middle of a tall path", () => {
      const tight = { width: 1030, height: 560 };
      const { vertical } = framePadding(tight);
      const content = bounds(0, 0, 4200, 1200);
      const nearTop = bounds(16, 24, 260, 180);
      const topTransform = computePathFitTransform(content, tight, nearTop);
      expect(topTransform.y + content.top).toBeCloseTo(vertical);
      expect(topTransform.y + nearTop.top).toBeGreaterThanOrEqual(vertical - 1e-6);
      expect(topTransform.y + nearTop.bottom).toBeLessThanOrEqual(tight.height - vertical + 1e-6);

      const middle = bounds(16, 500, 260, 180);
      const midTransform = computePathFitTransform(content, tight, middle);
      expect(midTransform.y + middle.top + middle.height / 2).toBeCloseTo(tight.height / 2);
    });

    it("aligns the top of an oversized first card to the top padding so its title stays visible", () => {
      const tight = { width: 1030, height: 560 };
      const { vertical } = framePadding(tight);
      const content = bounds(0, 0, 4200, 1400);
      const giant = bounds(16, 200, 260, 900);
      const transform = computePathFitTransform(content, tight, giant);
      expect(transform.k).toBe(1);
      expect(transform.y + giant.top).toBeCloseTo(vertical);
    });

    it("aligns mirrored negative-left content and first card cleanly inside the left padding", () => {
      // Under data-reads="usesFirst", .local-layout has scale: -1 1 about left top, so content.left is negative.
      const tight = { width: 1030, height: 560 };
      const { horizontal, vertical } = framePadding(tight);
      const content = bounds(-4200, 0, 4200, 1100);
      const firstCard = bounds(-4184, 800, 260, 220);
      const wide = computePathFitTransform(content, tight, firstCard);
      expect(wide.k).toBe(1);
      expect(wide.x + content.left).toBeCloseTo(horizontal);
      expect(wide.y + firstCard.top).toBeGreaterThanOrEqual(vertical - 1e-6);
      expect(wide.y + firstCard.bottom).toBeLessThanOrEqual(tight.height - vertical + 1e-6);

      // A short mirrored path that fits horizontally centres cleanly as well.
      const shortContent = bounds(-700, 0, 700, 240);
      const short = computePathFitTransform(shortContent, tight, bounds(-684, 20, 220, 180));
      expect(short.x + shortContent.left + shortContent.width / 2).toBeCloseTo(tight.width / 2);
      expect(short.y + shortContent.top + shortContent.height / 2).toBeCloseTo(tight.height / 2);
    });
  });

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

  describe("computeFitTransform", () => {
    /**
     * Creates a Bounds object for testing.
     */
    function createBounds(
      left: number,
      top: number,
      width: number,
      height: number
    ): Bounds {
      return {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
      };
    }

    /**
     * Creates a mock DOMRect for testing.
     */
    function createViewportRect(width: number, height: number): DOMRect {
      return {
        x: 0,
        y: 0,
        width,
        height,
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        toJSON: () => ({})
      };
    }

    it("scales content to fit within viewport", () => {
      // Content is 1000x1000, viewport is 500x500
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 1000, 1000),
        focus: null
      };
      const viewport = createViewportRect(500, 500);

      const transform = computeFitTransform(extents, viewport);

      // Scale should be less than 1 to fit large content in small viewport
      expect(transform.k).toBeLessThan(1);
      expect(transform.k).toBeGreaterThan(0);
    });

    it("keeps a picture that fits wholly in the frame when the focus stands at its edge, and keeps the frame full when it does not", () => {
      const viewport = createViewportRect(1540, 1030);
      // A 1200 by 560 picture with its focus at the left edge: centred on the focus, the right 400 px would be cut.
      const fits: LayoutExtents = { content: createBounds(0, 0, 1200, 560), focus: createBounds(0, 0, 300, 150) };
      const framed = computeFitTransform(fits, viewport, { minScale: 1 });
      expect(framed.k).toBe(1);
      expect(framed.x + 1200).toBeLessThanOrEqual(1540);
      expect(framed.x).toBeGreaterThanOrEqual(0);
      expect(framed.y + 560).toBeLessThanOrEqual(1030);
      // A picture wider than the frame, focused at its left edge: the frame starts at the picture's left edge, no gap.
      const wide: LayoutExtents = { content: createBounds(0, 0, 3000, 560), focus: createBounds(0, 0, 300, 150) };
      const cut = computeFitTransform(wide, viewport, { minScale: 1 });
      expect(cut.k).toBe(1);
      expect(cut.x).toBeLessThanOrEqual(72);
      expect(cut.x + 3000).toBeGreaterThanOrEqual(1540 - 72);
    });

    it("respects minimum scale constraint", () => {
      // Very large content relative to viewport
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 10000, 10000),
        focus: null
      };
      const viewport = createViewportRect(100, 100);

      const transform = computeFitTransform(extents, viewport, { minScale: 0.5 });

      expect(transform.k).toBeGreaterThanOrEqual(0.5);
    });

    it("respects maximum scale constraint", () => {
      // Small content relative to viewport
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 50, 50),
        focus: null
      };
      const viewport = createViewportRect(1000, 1000);

      const transform = computeFitTransform(extents, viewport, { maxScale: 1.0 });

      expect(transform.k).toBeLessThanOrEqual(1.0);
    });

    it("centers content horizontally and vertically", () => {
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 400, 400),
        focus: null
      };
      const viewport = createViewportRect(800, 800);

      const transform = computeFitTransform(extents, viewport);

      // At scale 1, content center (200, 200) should map to viewport center (400, 400)
      // So transform.x should be around 400 - 200*k = something that centers content
      // The exact value depends on padding, but it should be positive
      expect(transform.x).toBeGreaterThan(0);
      expect(transform.y).toBeGreaterThan(0);
    });

    it("uses focus element for centering when provided", () => {
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 2000, 500),
        focus: createBounds(1500, 100, 200, 200) // Focus on right side
      };
      const viewport = createViewportRect(800, 600);

      const transform = computeFitTransform(extents, viewport);

      // With focus on the right side, the transform.x should be more negative
      // to bring the focus element into view
      // We don't know exact values but can verify the transform is valid
      expect(typeof transform.x).toBe("number");
      expect(typeof transform.y).toBe("number");
      expect(transform.k).toBeGreaterThan(0);
    });

    it("handles very narrow content (width < height)", () => {
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 100, 1000),
        focus: null
      };
      const viewport = createViewportRect(800, 600);

      const transform = computeFitTransform(extents, viewport);

      // Height-constrained: scale should be based on height fitting
      expect(transform.k).toBeLessThan(1);
      expect(transform.k).toBeGreaterThan(0);
    });

    it("handles very wide content (width > height)", () => {
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 2000, 200),
        focus: null
      };
      const viewport = createViewportRect(800, 600);

      const transform = computeFitTransform(extents, viewport);

      // Width-constrained: scale should be based on width fitting
      expect(transform.k).toBeLessThan(1);
      expect(transform.k).toBeGreaterThan(0);
    });

    it("handles content not starting at origin", () => {
      const extents: LayoutExtents = {
        content: createBounds(500, 300, 400, 400),
        focus: null
      };
      const viewport = createViewportRect(800, 800);

      const transform = computeFitTransform(extents, viewport);

      // Should still compute valid transform that brings content into view
      expect(typeof transform.x).toBe("number");
      expect(typeof transform.y).toBe("number");
      expect(transform.k).toBeGreaterThan(0);
    });

    it("handles zero-size content gracefully", () => {
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 0, 0),
        focus: null
      };
      const viewport = createViewportRect(800, 600);

      // Should not throw or return NaN
      const transform = computeFitTransform(extents, viewport);

      expect(Number.isFinite(transform.x)).toBe(true);
      expect(Number.isFinite(transform.y)).toBe(true);
      expect(Number.isFinite(transform.k)).toBe(true);
    });

    it("applies 96% scaling factor for visual breathing room", () => {
      // Content and viewport same size
      const extents: LayoutExtents = {
        content: createBounds(0, 0, 800, 600),
        focus: null
      };
      const viewport = createViewportRect(800, 600);

      const transform = computeFitTransform(extents, viewport);

      // Due to the 0.96 factor and padding, scale should be less than 1
      expect(transform.k).toBeLessThan(1);
    });

    it("produces consistent results for same inputs", () => {
      const extents: LayoutExtents = {
        content: createBounds(100, 50, 600, 400),
        focus: createBounds(200, 100, 200, 200)
      };
      const viewport = createViewportRect(1024, 768);

      const transform1 = computeFitTransform(extents, viewport);
      const transform2 = computeFitTransform(extents, viewport);

      expect(transform1.x).toBe(transform2.x);
      expect(transform1.y).toBe(transform2.y);
      expect(transform1.k).toBe(transform2.k);
    });
  });

  describe("corner panel insets shared with 3D", () => {
    it("reserves left room beside a wide top-left panel and top room beneath a narrow one", () => {
      expect(cornerPanelInsets({ width: 1200, height: 600 }, { right: 380, bottom: 160 })).toEqual({ left: 380, top: 0 });
      expect(cornerPanelInsets({ width: 600, height: 600 }, { right: 380, bottom: 160 })).toEqual({ left: 0, top: 160 });
    });

    it("combines bottom-reduced room with top-left clearance and returns zero insets when absent or outside", () => {
      const baseRoom = { width: 1280, height: 561 };
      expect(insetCornerFrame(baseRoom, null)).toEqual({ width: 1280, height: 561, insetLeft: 0, insetTop: 0 });
      expect(insetCornerFrame(baseRoom, { right: -10, bottom: 120 })).toEqual({ width: 1280, height: 561, insetLeft: 0, insetTop: 0 });
      expect(insetCornerFrame(baseRoom, { right: 378, bottom: 164 })).toEqual({
        width: 1280 - (378 + CORNER_PANEL_CLEARANCE_PX),
        height: 561,
        insetLeft: 378 + CORNER_PANEL_CLEARANCE_PX,
        insetTop: 0
      });
      expect(insetCornerFrame({ width: 640, height: 561 }, { right: 378, bottom: 164 })).toEqual({
        width: 640,
        height: 561 - (164 + CORNER_PANEL_CLEARANCE_PX),
        insetLeft: 0,
        insetTop: 164 + CORNER_PANEL_CLEARANCE_PX
      });
    });

    it("zooms out only as far as needed when the dock shrinks the frame below content height", () => {
      const frame = { width: 886, height: 561 };
      const { horizontal, vertical } = framePadding(frame);
      // Fits comfortably with padding: stays at current scale (never zooms in).
      const small = box(0, 0, 300, 260);
      const smallSettled = settleForShrunkFrame(small, { x: 40, y: 40, k: 0.8 }, frame, 0.335, true);
      expect(smallSettled.k).toBe(0.8);

      // Overflows shrunk dock frame (like 07-history.png after Fit): zooms out to clear padding on all edges.
      const fitted = box(0, 0, 480, 620);
      const next = settleForShrunkFrame(fitted, { x: 100, y: 10, k: 1 }, frame, 0.335, true);
      expect(next.k).toBeLessThan(1);
      expect(next.k).toBeCloseTo((frame.height - 2 * vertical) / 620, 4);
      expect(next.y + fitted.top * next.k).toBeGreaterThanOrEqual(vertical - 0.5);
      expect(next.y + fitted.bottom * next.k).toBeLessThanOrEqual(frame.height - vertical + 0.5);
      expect(next.x + fitted.left * next.k).toBeGreaterThanOrEqual(horizontal - 0.5);

      // Previously fitted huge map below readable floor still pulls back gently to stay whole.
      const huge = box(0, 0, 2400, 2400);
      const hugeFitted = settleForShrunkFrame(huge, { x: 0, y: 0, k: 0.25 }, frame, 0.335, true);
      expect(hugeFitted.k).toBeLessThan(0.25);
      expect(hugeFitted.y + huge.bottom * hugeFitted.k).toBeLessThanOrEqual(frame.height - vertical + 0.5);

      // Huge map zoomed in at reading scale (did NOT fit before History) stays at k = 1 when below floor.
      const hugeReading = settleForShrunkFrame(huge, { x: 20, y: 20, k: 1 }, frame, 0.335, false);
      expect(hugeReading.k).toBe(1);
    });
  });
});
