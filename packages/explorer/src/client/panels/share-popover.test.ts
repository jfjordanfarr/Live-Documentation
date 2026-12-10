import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../persistence/compressed-url-state";
import { encodeViewCode } from "../persistence/view-code";
import {
  applySharedViewInput,
  buildSharePopoverModel,
  clampSharePopoverPosition,
  INVALID_SHARE_INPUT_ERROR,
  OFFLINE_VIEW_CODE_HINT,
  SHARE_ICON
} from "./share-popover";

const sampleCompressed = compressSnapshot({
  ...DEFAULT_SNAPSHOT,
  view: "map",
  perspective: "3d",
  spatialLayout: "structure",
  selectedNodeId: "src/index.ts"
});

describe("buildSharePopoverModel", () => {
  it("offers Share link, View code, and Open shared view on hosted web surfaces", () => {
    const link = `https://docs.example.com/explorer/?s=${sampleCompressed}`;
    const model = buildSharePopoverModel({
      snapshotCode: sampleCompressed,
      shareLink: link,
      isShareableLinkAvailable: true
    });

    expect(model.showShareLink).toBe(true);
    expect(model.shareLink).toBe(link);
    expect(model.viewCode).toBe(`ld:${sampleCompressed}`);
    expect(model.viewCodeLabel).toBe("View code");
    expect(model.viewCodeHint).toBeNull();
    expect(model.openPlaceholder).toBe("Paste view code or link…");
  });

  it("omits Share link completely and elevates Copy view code on non-shareable surfaces (file://, read-only HTML, in-page scan)", () => {
    const model = buildSharePopoverModel({
      snapshotCode: encodeViewCode(sampleCompressed),
      shareLink: "file:///C:/Users/Alice/map.html?s=ignored",
      isShareableLinkAvailable: false
    });

    expect(model.showShareLink).toBe(false);
    expect(model.shareLink).toBeNull();
    expect(model.viewCode).toBe(`ld:${sampleCompressed}`);
    expect(model.viewCodeLabel).toBe("Copy view code");
    expect(model.viewCodeHint).toBe(OFFLINE_VIEW_CODE_HINT);
    expect(model.openPlaceholder).toBe("Paste a view code…");
  });

  it("also omits Share link when getShareLink returns null or whitespace even if web surface was reported", () => {
    const model = buildSharePopoverModel({
      snapshotCode: sampleCompressed,
      shareLink: null,
      isShareableLinkAvailable: true
    });

    expect(model.showShareLink).toBe(false);
    expect(model.shareLink).toBeNull();
    expect(model.viewCodeLabel).toBe("Copy view code");
    expect(model.viewCodeHint).toBe(OFFLINE_VIEW_CODE_HINT);
  });
});

describe("applySharedViewInput", () => {
  it("accepts ld: view codes, ?s= URLs, #s= URLs, and bare compressed snapshots and invokes onApplyCode", () => {
    const onApply = vi.fn(() => true);

    expect(applySharedViewInput(`ld:${sampleCompressed}`, onApply)).toEqual({ ok: true, compressed: sampleCompressed });
    expect(applySharedViewInput(`https://docs.example.com/?csf=1&s=${sampleCompressed}`, onApply)).toEqual({ ok: true, compressed: sampleCompressed });
    expect(applySharedViewInput(`https://docs.example.com/map.html?csf=1#s=${sampleCompressed}`, onApply)).toEqual({ ok: true, compressed: sampleCompressed });
    expect(applySharedViewInput(sampleCompressed, onApply)).toEqual({ ok: true, compressed: sampleCompressed });
    expect(onApply).toHaveBeenCalledTimes(4);
    for (const call of onApply.mock.calls) {
      expect(call).toEqual([sampleCompressed]);
    }
  });

  it("rejects empty or gibberish text with the inline error message without calling onApplyCode", () => {
    const onApply = vi.fn(() => true);

    for (const bad of ["", "   ", "gibberish", "ld:not-real", "https://example.com/?s=fake", "src/index.ts"]) {
      expect(applySharedViewInput(bad, onApply), bad).toEqual({ ok: false, error: INVALID_SHARE_INPUT_ERROR });
    }
    expect(onApply).not.toHaveBeenCalled();
  });

  it("surfaces the inline error without crashing when onApplyCode rejects or throws", () => {
    expect(applySharedViewInput(`ld:${sampleCompressed}`, () => false)).toEqual({
      ok: false,
      error: INVALID_SHARE_INPUT_ERROR
    });
    expect(applySharedViewInput(`ld:${sampleCompressed}`, () => { throw new Error("boom"); })).toEqual({
      ok: false,
      error: INVALID_SHARE_INPUT_ERROR
    });
  });
});

describe("clampSharePopoverPosition", () => {
  it("opens below and stays inside the viewport from a top-right trigger at 1280x720", () => {
    const placed = clampSharePopoverPosition(
      { left: 1228, top: 10, right: 1264, bottom: 42 },
      { width: 360, height: 290 },
      { width: 1280, height: 720 }
    );
    expect(placed.side).toBe("below");
    expect(placed.left).toBeGreaterThanOrEqual(8);
    expect(placed.left + 360).toBeLessThanOrEqual(1280 - 8);
    expect(placed.top).toBe(50);
    expect(placed.top + 290).toBeLessThanOrEqual(720 - 8);
  });

  it("flips above a bottom-strip trigger at 1280x720 so it never clips off the bottom edge", () => {
    const placed = clampSharePopoverPosition(
      { left: 620, top: 664, right: 656, bottom: 700 },
      { width: 360, height: 290 },
      { width: 1280, height: 720 }
    );
    expect(placed.side).toBe("above");
    expect(placed.top).toBe(664 - 290 - 8);
    expect(placed.top).toBeGreaterThanOrEqual(8);
    expect(placed.top + 290).toBeLessThanOrEqual(720 - 8);
    expect(placed.left).toBeGreaterThanOrEqual(8);
    expect(placed.left + 360).toBeLessThanOrEqual(1280 - 8);
  });

  it("clamps cleanly inside a narrow 390x844 mobile viewport from top-right and bottom-right triggers", () => {
    const topRight = clampSharePopoverPosition(
      { left: 342, top: 8, right: 378, bottom: 40 },
      { width: 360, height: 300 },
      { width: 390, height: 844 }
    );
    expect(topRight.left).toBeGreaterThanOrEqual(8);
    expect(topRight.left + 360).toBeLessThanOrEqual(390 - 8);
    expect(topRight.top).toBeGreaterThanOrEqual(8);
    expect(topRight.top + 300).toBeLessThanOrEqual(844 - 8);

    const bottomRight = clampSharePopoverPosition(
      { left: 342, top: 796, right: 378, bottom: 832 },
      { width: 360, height: 300 },
      { width: 390, height: 844 }
    );
    expect(bottomRight.side).toBe("above");
    expect(bottomRight.left).toBeGreaterThanOrEqual(8);
    expect(bottomRight.left + 360).toBeLessThanOrEqual(390 - 8);
    expect(bottomRight.top).toBeGreaterThanOrEqual(8);
    expect(bottomRight.top + 300).toBeLessThanOrEqual(844 - 8);
  });
});

describe("share icon and stylesheet invariants", () => {
  it("defines SHARE_ICON with clean vector paths and zero hardcoded colour literals or emoji", () => {
    expect(SHARE_ICON).toContain("<path");
    expect(SHARE_ICON).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/iu);
    expect(SHARE_ICON).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("styles share.css with design-system tokens only and keeps every font at or above the 11px chrome floor", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../styles/share.css"), "utf8");
    expect(css).toContain("var(--ground-card)");
    expect(css).toContain("var(--line-border)");
    expect(css).toContain("var(--text-normal)");
    expect(css).toContain("var(--state-selected)");
    expect(css).not.toMatch(/\p{Extended_Pictographic}/u);
    for (const match of css.matchAll(/font-size:\s*(\d+)px/gu)) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(11);
    }
  });
});
