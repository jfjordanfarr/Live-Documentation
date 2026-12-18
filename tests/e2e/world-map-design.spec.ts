import { test, expect, type Page } from "@playwright/test";

import { describeFaults, outlines, overlapsAmong, textBoxes, textOverShapes, truncations } from "./design-audit";
import { LOCAL_MAP } from "./still-picture";


/**
 * The World Map's words must not land on each other, nor on the pieces.
 *
 * Each test puts the view in one state and asks the design audit whether any
 * two visible labels collide, any label is drawn across a piece's outline,
 * its own or another's, or any text is cut off. A failure names the words,
 * which a screenshot would show but a test on the DOM would not.
 */

const BOARD_TEXT = ["#view-world svg text"];
const PIECE_FACES = "#view-world .w-piece .w-face";
const LOCAL_TEXT = [...LOCAL_MAP.text, "#controls .control-btn"];

async function openWorldMap(page: Page, address = "/?view=world"): Promise<void> {
  await page.goto(address);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
  await page.evaluate(() => {
    window.__worldMap!.instant(true);
    window.localStorage.clear();
    window.__worldMap!.reset();
  });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#view-world")!).opacity === "1");
}

async function boardLabels(page: Page) {
  const boxes = await textBoxes(page, BOARD_TEXT);
  expect(boxes.length).toBeGreaterThan(5);
  return boxes;
}

test.describe("World Map design audit", () => {
  test("no two labels collide on the board at rest", async ({ page }) => {
    await openWorldMap(page);
    const overlaps = overlapsAmong(await boardLabels(page));
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
  });

  test("no two labels collide with the built-on layer showing", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.under(true));
    const overlaps = overlapsAmong(await boardLabels(page));
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
  });

  test("nor after a turn and a zoom, when labels keep their size and the world does not", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.under(true));
    await page.evaluate(() => window.__worldMap!.rotate(1));
    await page.evaluate(() => window.__worldMap!.zoom(0.6));
    const overlaps = overlapsAmong(await boardLabels(page));
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
  });

  test("nor with each thing pinned in turn, when its door labels show", async ({ page }) => {
    await openWorldMap(page);
    for (const name of await page.evaluate(() => window.__worldMap!.pieces())) {
      await page.evaluate((id) => window.__worldMap!.pin("piece", id), name);
      const overlaps = overlapsAmong(await boardLabels(page));
      expect(overlaps, `${name} pinned: ${describeFaults(overlaps)}`).toEqual([]);
    }
    await page.evaluate(() => window.__worldMap!.unpin());
  });

  test("on a phone, a piece name can change the pin with every other name clear of the dock", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorldMap(page);
    const names = page.locator(".w-label .w-name");
    await page.locator('.w-label[data-piece="browser"] .w-name').click();
    const panel = page.locator(".world-evidence.pinned");
    await expect(panel.locator(".h")).toHaveText(/^browser/u);
    expect(await panel.evaluate(el => {
      const scroller = el.querySelector<HTMLElement>(".ev-body") ?? el;
      return scroller.scrollHeight - scroller.clientHeight;
    })).toBe(0);
    const floor = (await panel.boundingBox())!.y;
    for (const name of await names.all()) {
      const box = (await name.boundingBox())!;
      expect(box.y + box.height).toBeLessThan(floor);
    }
    await page.locator('.w-label[data-piece="live-documentation"] .w-name').click();
    await expect(panel.locator(".h")).toHaveText(/^live-documentation/u);
  });

  test("from above the two routes still read as Gateway's, including when pressed", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openWorldMap(page, "/samples/estate/?view=world");
    await page.evaluate(() => {
      window.__worldMap!.pin("piece", "gateway");
      return window.__worldMap!.tilt();
    });
    const gateway = (await page.locator('.w-piece[data-piece="gateway"]').boundingBox())!;
    const portal = (await page.locator('.w-piece[data-piece="portal"]').boundingBox())!;
    const labels = page.locator('.w-doorlabel[data-door-label^="offers:gateway:"]:visible');
    await expect(labels).toHaveCount(2);
    for (const label of await labels.all()) {
      const box = (await label.boundingBox())!;
      expect(box.x).toBeGreaterThan(portal.x + portal.width);
      expect(box.x).toBeLessThan(gateway.x + gateway.width);
    }
    const get = labels.filter({ hasText: "GET" });
    await get.click();
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "door", id: "offers:gateway:GET api/payments/{paymentId}" });
  });

  test("a thing opened into the Local Map: no two words collide and nothing is cut off", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.enter("live-documentation"));
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#view-map")!).opacity === "1");
    await page.waitForTimeout(800);
    const mapBoxes = await textBoxes(page, LOCAL_MAP.text);
    const controlBoxes = await textBoxes(page, ["#controls .control-btn"]);
    expect(mapBoxes.length + controlBoxes.length).toBeGreaterThan(5);
    // Keep full offscreen map-vs-map collision auditing, while clipping map text against `#view-map`'s `overflow: clip`
    // viewport boundary (local.css) before comparing against `#controls` seated outside `#view-map` below it.
    const viewRect = (await page.locator("#view-map").boundingBox())!;
    const clippedMap = mapBoxes.flatMap(b => {
      const x1 = Math.max(b.x, viewRect.x), y1 = Math.max(b.y, viewRect.y);
      const x2 = Math.min(b.x + b.w, viewRect.x + viewRect.width), y2 = Math.min(b.y + b.h, viewRect.y + viewRect.height);
      return x2 > x1 + 0.5 && y2 > y1 + 0.5 ? [{ ...b, x: x1, y: y1, w: x2 - x1, h: y2 - y1 }] : [];
    });
    const overlaps = [...overlapsAmong(mapBoxes), ...overlapsAmong([...clippedMap, ...controlBoxes])];
    const cut = await truncations(page, LOCAL_TEXT);
    expect([...overlaps, ...cut], describeFaults(overlaps, cut)).toEqual([]);
  });
});

/**
 * A newcomer found every piece's second line drawn through the piece's own outline, and in the view from above the
 * names too, with the edges of the thin pieces striking through their words (2026-11-12,
 * `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/`, finding 6). An edge through a word reads as struck out
 * whichever piece the edge belongs to, so every label is held off every piece's outline as well as off every other
 * label, on both boards, as the board first opens, from straight above, and at two angles of orbit.
 */
test.describe("World Map labels clear the pieces", () => {
  const boards = [
    { name: "this repository's board", address: "/?view=world" },
    { name: "the estate", address: "/samples/estate/index.html?view=world" }
  ];
  const states: Array<{ name: string; set: (page: Page) => Promise<unknown> }> = [
    { name: "as it first opens", set: async () => undefined },
    { name: "seen from straight above", set: (page) => page.evaluate(() => window.__worldMap!.tilt()) },
    { name: "turned a quarter", set: (page) => page.evaluate(() => window.__worldMap!.orbit(90, 30)) },
    { name: "orbited as the walkthrough orbits", set: (page) => page.evaluate(() => window.__worldMap!.orbit(-35, 42)) }
  ];
  for (const board of boards) {
    for (const state of states) {
      test(`${board.name} ${state.name}: no label crosses a piece or another label`, async ({ page }) => {
        await openWorldMap(page, board.address);
        await state.set(page);
        const boxes = await textBoxes(page, BOARD_TEXT, "data-piece");
        expect(boxes.length).toBeGreaterThan(5);
        const shapes = await outlines(page, PIECE_FACES, "data-piece");
        expect(shapes.length).toBeGreaterThan(5);
        const overlaps = overlapsAmong(boxes);
        const strikes = textOverShapes(boxes, shapes);
        expect([...overlaps, ...strikes], describeFaults(overlaps, [], strikes)).toEqual([]);
      });
    }
  }

  for (const board of boards) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }] as const) {
      test(`${board.name} at ${viewport.width}x${viewport.height}: no label overlaps HUD controls or another label`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await openWorldMap(page, board.address);
        const faults = await page.evaluate(() => {
          const chrome = [...document.querySelectorAll("#view-world .world-crumbs, #view-world .world-tools, #view-world .world-help-btn")]
            .map(el => ({ name: el.className, rect: el.getBoundingClientRect() }))
            .filter(item => item.rect.width > 0 && item.rect.height > 0);
          const labels = [...document.querySelectorAll<SVGElement>("#view-world svg text")]
            .filter(el => el.style.display !== "none" && el.getBoundingClientRect().width > 0)
            .map(el => ({ text: el.textContent ?? "", rect: el.getBoundingClientRect() }));
          const hits: string[] = [];
          const area = (a: DOMRect, b: DOMRect) =>
            Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          for (const label of labels) {
            for (const hud of chrome) {
              const overlap = area(label.rect, hud.rect);
              if (overlap > 0) hits.push(`"${label.text}" overlaps ${hud.name} (${Math.round(overlap)}px²)`);
            }
          }
          for (let i = 0; i < labels.length; i += 1) {
            for (let j = i + 1; j < labels.length; j += 1) {
              const overlap = area(labels[i].rect, labels[j].rect);
              if (overlap > 0) hits.push(`"${labels[i].text}" overlaps "${labels[j].text}" (${Math.round(overlap)}px²)`);
            }
          }
          return hits;
        });
        expect(faults).toEqual([]);
      });
    }
  }
});
