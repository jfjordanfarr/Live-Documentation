import { test, expect, type Page } from "@playwright/test";

import { describeFaults, outlines, overlapsAmong, textBoxes, textOverShapes, truncations, type TextBox } from "./design-audit";
import { boardAddress, linkOf } from "./link-state";
import { expectSubject, goToWorldMap, setDisplay } from "./shell-nav";
import { LOCAL_MAP, localMapStill } from "./still-picture";


/**
 * The estate sample over its own board: the owner's target shape.
 *
 * `npm run live-documentation:visualize:estate` builds it into the bundle's
 * `samples/estate/`, docs generated into a copy of the sample, so that the
 * same server serves it. These specs check what the World Map draws of it
 * and that its words stay off each other, outside and inside.
 */

const ESTATE = "/samples/estate/index.html?view=world";
const BOARD_TEXT = ["#view-world svg text"];
const LOCAL_TEXT = [...LOCAL_MAP.text, "#controls .control-btn"];

async function openEstate(page: Page): Promise<void> {
  await page.goto(ESTATE);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
  await page.evaluate(() => {
    window.__worldMap!.instant(true);
    window.localStorage.clear();
    window.__worldMap!.reset();
  });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#view-world")!).opacity === "1");
}

/** A point both lines can reach in this view. Press the rendered stroke, including the browser’s hit test. */
async function clickWire(page: Page, id: string): Promise<void> {
  const point = await page.locator(`[data-road="${id}"] .w-road`).evaluate((node: SVGPathElement) => {
    const p = node.getPointAtLength(0.4 * node.getTotalLength()).matrixTransform(node.getScreenCTM()!);
    return { x: p.x, y: p.y };
  });
  await page.mouse.click(point.x, point.y);
}

test.describe("The estate on the World Map", () => {
  // Every blind tester met "payments" opening PaymentService/ with nothing to say so until it was opened (2026-11-19).
  test("the payments box says it opens PaymentService, in its accessible name", async ({ page }) => {
    await openEstate(page);
    await expect(page.locator('#view-world [data-focus="payments"]')).toHaveAttribute("aria-label", /^payments, service, opens PaymentService, \d+ files$/u);
  });

  test("draws seven things in two regions, the declared crossing, a call in the air and the library the services stand on", async ({ page }) => {
    await openEstate(page);
    const pieces = await page.evaluate(() => window.__worldMap!.pieces());
    expect(pieces.sort()).toEqual(["contracts", "gateway", "hub", "oracle", "payments", "portal", "sqlserver"]);
    expect(await page.locator("#view-world .w-region").count()).toBe(2);
    // Resting connections and their crossing tags start hidden until toggled On or inspected.
    await expect(page.locator("#view-world text.w-tag:visible")).toHaveCount(0);
    await page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true }).click();
    await expect(page.locator("#view-world text.w-tag:visible").first()).toContainText("IPsec tunnel");
    const roads = await page.evaluate(() => window.__worldMap!.roads());
    expect(roads).toContain("hub>contracts::source");
    expect(roads.some((id) => id.startsWith("gateway>hub:") && !id.endsWith(":source"))).toBe(true);
  });

  test("draws the hub's ghost, the staging address nothing on the board serves, as a dashed door with a stub, named in its panel", async ({ page }) => {
    await openEstate(page);
    const key = "ghost:hub:configuration:net.tcp://payments-staging.onprem.example:8732/PaymentService";
    const doors = await page.evaluate(() => window.__worldMap!.doors());
    expect(doors.filter((door) => door.startsWith("ghost:"))).toEqual([key]);
    await expect(page.locator("#view-world .w-door.ghost")).toHaveCount(1);
    await expect(page.locator("#view-world .w-stub")).toHaveCount(1);
    await page.evaluate((id) => window.__worldMap!.pin("door", id), key);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    await expect(evidence).toContainText("unmatched reference");
    await expect(evidence).toContainText("nothing on this board provides it");
    await expect(evidence).toContainText("Hub/App.config");
    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    const stagingUri = "net.tcp://payments-staging.onprem.example:8732/PaymentService";
    await expect(evidence).toContainText("Unmatched");
    await expect(evidence).toContainText(stagingUri);
    // Editorial hierarchy places Used by, Uses, and Unmatched above routine Offers and Files inventories.
    const panelText = (await evidence.innerText()).replace(/\s+/gu, " ");
    const order = ["Used by", "Uses", "Unmatched", "Offers", "Files"].map((heading) => panelText.indexOf(heading));
    expect(order.every((at) => at >= 0), `hub panel text: ${panelText}`).toBe(true);
    expect(order, "Used by, Uses, Unmatched before Offers and Files").toEqual([...order].sort((a, b) => a - b));
    // Raw scheme-prefixed URIs never float inside the board SVG text, and redundant "to payments" stays suppressed on piece-pin.
    const svgTexts = await page.locator("#view-world svg text").allTextContents();
    expect(svgTexts.filter((text) => text.includes("://"))).toEqual([]);
    await expect(page.locator("#view-world text.w-doorlabel:visible")).toHaveCount(0);
    const boxes = await textBoxes(page, BOARD_TEXT);
    const overlaps = overlapsAmong(boxes);
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
  });

  test("a pinned panel stands in at most half the view, scrolls inside, and names its files at the panel's own size and face, each a link", async ({ page }) => {
    // The October 23 review found the pinned panel up to 70% of the view tall, its file names in 11 px monospace
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    // Since 2026-11-12 a piece's files are folded behind their count, last in its panel; unfolded, portal's evidence is
    // again longer than the cap, which is what this case measures.
    await evidence.locator("details.files summary").click();
    await expect(evidence.locator("details.files")).toHaveAttribute("open", "");
    // Opening queues a native toggle event. Its handler builds the file list and measures the new panel.
    await expect(evidence.locator("details.files .f")).toHaveCount(11);
    const measured = await evidence.evaluate(panel => {
      const box = panel.getBoundingClientRect();
      const view = document.querySelector("#view-world")!.getBoundingClientRect();
      const scroller = panel.querySelector<HTMLElement>(".ev-body") ?? panel;
      const style = getComputedStyle(scroller);
      const panelStyle = getComputedStyle(panel);
      const names = [...panel.querySelectorAll(".f")].map(name => ({
        size: parseFloat(getComputedStyle(name).fontSize), family: getComputedStyle(name).fontFamily, linked: !!name.querySelector("a")
      }));
      return { height: box.height, width: box.width, viewWidth: view.width, scrolls: scroller.scrollHeight > scroller.clientHeight, overflow: style.overflowY, family: panelStyle.fontFamily, names };
    });
    expect(measured.height, "at most half the viewport's height").toBeLessThanOrEqual(800 / 2);
    expect(measured.scrolls, "portal's evidence is longer than the cap, so the cap is what is measured").toBe(true);
    expect(measured.overflow).toBe("auto");
    expect(measured.width, "the map stays in sight beside the panel").toBeLessThan(measured.viewWidth / 2);
    expect(measured.names.length).toBeGreaterThan(10);
    for (const name of measured.names) {
      expect(name.size).toBeGreaterThanOrEqual(12);
      expect(name.family, "the panel's own sans-serif").toBe(measured.family);
    }
    expect(measured.names.every(name => name.linked), "every file, door and package line links to where it was found").toBe(true);
  });

  // A newcomer pinned the hub and its panel covered payments, sqlserver and oracle, the next links of the chain it
  // explained (2026-11-12, the first visit's finding 7; extended 2026-11-24 to verify visible labels stay clear too).
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }] as const) {
    test(`the hub's pinned panel stands clear of wired pieces and visible labels at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openEstate(page);
      const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("hub"));
      await page.mouse.click(sx, sy);
      const evidence = page.locator("#view-world .world-evidence");
      await expect(evidence).toHaveClass(/pinned/);
      const box = (await evidence.boundingBox())!;
      const view = (await page.locator("#view-world").boundingBox())!;
      const panel: TextBox = { text: "the pinned panel", tag: "div", x: box.x, y: box.y, w: box.width, h: box.height };
      const wired = new Set(["hub", "gateway", "payments", "contracts"]);
      const covered = textOverShapes([panel], (await outlines(page, "#view-world .w-piece .w-face", "data-piece")).filter((outline) => wired.has(outline.owner)));
      expect(covered.map((strike) => strike.outline.owner)).toEqual([]);
      const labelHits = await page.evaluate(() => {
        const p = document.querySelector("#view-world .world-evidence")!.getBoundingClientRect();
        return [...document.querySelectorAll<SVGElement>("#view-world svg text")]
          .filter(el => el.style.display !== "none" && el.getBoundingClientRect().width > 0)
          .map(el => ({ text: el.textContent ?? "", r: el.getBoundingClientRect() }))
          .filter(({ r }) => Math.min(p.right, r.right) - Math.max(p.left, r.left) > 1 && Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top) > 1)
          .map(({ text }) => text);
      });
      expect(labelHits, "hub pinned panel must not slice visible piece or door labels").toEqual([]);
      expect(box.x).toBeGreaterThanOrEqual(view.x);
      expect(box.y).toBeGreaterThanOrEqual(view.y);
      expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width);
      expect(box.y + box.height).toBeLessThanOrEqual(view.y + view.height);
    });
  }

  test("hovering a wire places its panel clear of endpoints and door labels, deduplicates the door name, and uses plain reference wording", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const roadId = await page.evaluate(() => window.__worldMap!.roads().find(r => r.startsWith("payments>sqlserver") && r.includes("usp_PostPayment"))!);
    expect(roadId).toBeTruthy();
    await page.evaluate((id) => window.__worldMap!.hover("road", id), roadId);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toBeVisible();
    await expect(evidence).toContainText("1 reference in this scan");
    await expect(evidence).not.toContainText("edge in the docs");
    // The door heading names dbo.usp_PostPayment once; the matching .via line is not duplicated beneath it.
    await expect(evidence.locator(".via")).toHaveCount(0);
    const box = (await evidence.boundingBox())!;
    const panel: TextBox = { text: "wire evidence panel", tag: "div", x: box.x, y: box.y, w: box.width, h: box.height };
    const endpoints = new Set(["payments", "sqlserver"]);
    const covered = textOverShapes([panel], (await outlines(page, "#view-world .w-piece .w-face", "data-piece")).filter((outline) => endpoints.has(outline.owner)));
    expect(covered.map((strike) => strike.outline.owner)).toEqual([]);
    const labelHits = await page.evaluate(() => {
      const p = document.querySelector("#view-world .world-evidence")!.getBoundingClientRect();
      return [...document.querySelectorAll<SVGElement>("#view-world svg text")]
        .filter(el => el.style.display !== "none" && el.getBoundingClientRect().width > 0)
        .map(el => ({ text: el.textContent ?? "", r: el.getBoundingClientRect() }))
        .filter(({ r }) => Math.min(p.right, r.right) - Math.max(p.left, r.left) > 1 && Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top) > 1)
        .map(({ text }) => text);
    });
    expect(labelHits, "wire evidence panel must not smother endpoints or door labels").toEqual([]);
  });

  test("a wire press picks the closer of two routes and shows both door names, including spaces", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const id = "portal>gateway:GET api/payments/{paymentId}:contract";
    const panel = page.locator("#view-world .world-evidence");
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    await clickWire(page, id);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "road", id });
    expect((await page.locator("#view-world .w-doorlabel:visible").allTextContents()).sort()).toEqual(["GET api/payments/{paymentId}", "to gateway"]);
    await expect(panel.locator(".also")).toHaveCount(0);
    await expect(panel.locator(".reference a[data-file]")).toHaveCount(2);
    await expect(panel.locator(".follow")).toHaveAccessibleName(/GatewayClient.cs → PaymentsController.cs · Get in Local Map/u);
  });

  test("a second wire within the same press is available for that selection only", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    await page.evaluate(() => {
      window.__worldMap!.pin("piece", "payments");
      // Zoom out to the overview scale where the two staggered wires sit within the 3 px pick-tie threshold (at enlarged
      // pin framing they separate far enough to click individually).
      window.__worldMap!.zoom(0.66);
    });
    const table = "payments>sqlserver:dbo.Payment:contract";
    const procedure = "payments>sqlserver:dbo.usp_PostPayment:contract";
    await clickWire(page, table);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "road", id: table });
    const alternatives = page.locator("#view-world .world-evidence .also");
    await alternatives.getByRole("button", { name: /dbo\.usp_PostPayment/u }).click();
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "road", id: procedure });
    await expect(alternatives).toHaveCount(0);
  });

  test("a narrow panel keeps the names, wire controls and both file links in reach", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openEstate(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "gateway"));
    const panel = page.locator("#view-world .world-evidence");
    const overflow = () => panel.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(1);
    const toHub = panel.getByRole("button", { name: /Show gateway → hub/u });
    await expect(toHub).toBeInViewport({ ratio: 1 });
    await toHub.click();
    expect(await overflow()).toBeLessThanOrEqual(1);
    // Raw WCF address stays out of the board SVG and renders verbatim inside the pinned evidence panel without clipping.
    await expect(page.locator('.w-doorlabel[data-door-label^="offers:hub:net.tcp:"]')).toHaveCount(0);
    await expect(panel).toContainText("net.tcp://hub.onprem.example:8731/PaymentHub");
    await expect(panel.locator(".reference a[data-file]")).toHaveCount(2);
    await expect(panel.getByRole("button", { name: /Web\.config .*App\.config/u })).toBeInViewport({ ratio: 1 });
  });

  test("its labels stay off each other at rest and with the built-on layer showing", async ({ page }) => {
    await openEstate(page);
    let boxes = await textBoxes(page, BOARD_TEXT);
    expect(boxes.length).toBeGreaterThan(10);
    let overlaps = overlapsAmong(boxes);
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
    await page.evaluate(() => window.__worldMap!.under(true));
    boxes = await textBoxes(page, BOARD_TEXT);
    expect(boxes.length).toBeGreaterThan(10);
    overlaps = overlapsAmong(boxes);
    expect(overlaps, describeFaults(overlaps)).toEqual([]);
  });

  for (const [thing, folder] of [["gateway", "Gateway"], ["hub", "Hub"]]) {
    test(`${thing} opens into the Local Map on its folder, where nothing collides and nothing is cut off`, async ({ page }) => {
      await openEstate(page);
      await page.evaluate((name) => window.__worldMap!.enter(name), thing);
      await expect(page.locator("#view-map.active")).toHaveCount(1);
      await expect(page.locator(`#view-map .local-directory-label[data-directory="${folder}"]`)).toHaveCount(1);
      await page.waitForFunction(() => getComputedStyle(document.querySelector("#view-map")!).opacity === "1");
      await page.waitForTimeout(800);
      const boxes = await textBoxes(page, LOCAL_TEXT);
      expect(boxes.length).toBeGreaterThan(5);
      const overlaps = overlapsAmong(boxes);
      const cut = await truncations(page, LOCAL_TEXT);
      expect([...overlaps, ...cut], describeFaults(overlaps, cut)).toEqual([]);
    });
  }

  // The owner (2026-12-05 / 2026-12-15): one unified Show Connections toggle across World Map, 3D, and 2D with
  // multi-pin hop-by-hop dimming, click-active-to-unpin, empty-canvas clear, and zero piece movement.
  test("Show connections toggles resting wires without moving pieces, supports multi-pin hop trail dimming, active-click unpin, and clean hover peek", async ({ page }) => {
    await openEstate(page);
    const toggle = page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true });
    await expect(toggle, "Show connections defaults Off on World Map").toHaveAttribute("aria-pressed", "false");
    await expect(page.locator('#view-world .world-tools button[data-act="structure"]')).toHaveCount(0);
    await expect(page.locator('#view-world .world-tools button[data-act="flow"]')).toHaveCount(0);

    // The roads drawn, by their ids, read from what the page shows rather than from what it was asked.
    const drawn = (): Promise<string[]> => page.locator("#view-world .w-road-group").evaluateAll((groups) => groups
      .filter((group) => getComputedStyle(group).visibility !== "hidden")
      .map((group) => (group as SVGElement).dataset.road ?? (group as SVGElement).dataset.crossing ?? ""));
    const tags = page.locator("#view-world text.w-tag:visible");
    const picture = (): Promise<{ positions: Record<string, [number, number]>; faces: string[] }> => page.evaluate(() => ({
      positions: window.__worldMap!.state().positions,
      faces: [...document.querySelectorAll("#view-world .w-face")].map((face) => face.getAttribute("points") ?? "")
    }));
    const before = await picture();
    const restCamera = await page.evaluate(() => {
      const s = window.__worldMap!.state();
      return { theta: s.theta, phi: s.phi, k: s.k };
    });

    await expect(toggle, "honest sign of hidden connections at rest").toHaveClass(/has-unshown-connections/);
    await expect.poll(drawn).toEqual([]);
    await expect(tags).toHaveCount(0);
    // The doors stay on their things: what a thing offers and uses is the thing's, not a connection.
    expect(await page.locator("#view-world .w-door").count()).toBeGreaterThan(0);
    // Labels stay off each other and off pieces at quiet rest.
    const quietBoxes = await textBoxes(page, BOARD_TEXT);
    const quietOverlaps = overlapsAmong(quietBoxes);
    expect(quietOverlaps, describeFaults(quietOverlaps)).toEqual([]);

    // Hovering at rest reveals direct connections without moving the camera.
    await page.evaluate(() => window.__worldMap!.hover("piece", "hub"));
    await expect.poll(async () => (await drawn()).length).toBeGreaterThan(0);
    expect(await page.evaluate(() => {
      const s = window.__worldMap!.state();
      return { theta: s.theta, phi: s.phi, k: s.k };
    })).toEqual(restCamera);
    await page.evaluate(() => window.__worldMap!.hover(null));
    await expect.poll(drawn).toEqual([]);

    // Multi-pin hopping (hub → portal): active hop's roads stay bright, earlier hop's non-direct roads stay dimmed (.dim-trail), and plain Clear 2 pins appears.
    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    await expect.poll(async () => (await drawn()).length).toBeGreaterThan(0);
    const hubOwn = await drawn();
    for (const id of hubOwn) {
      expect(id, "only hub's own connections show").toMatch(/^hub>|>hub:/u);
    }

    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    const stateAfterHop = await page.evaluate(() => window.__worldMap!.state());
    expect(stateAfterHop.pins.map(p => p.id)).toEqual(["hub", "portal"]);
    expect(stateAfterHop.pinned).toEqual({ kind: "piece", id: "portal" });
    const clearPinsBtn = page.locator("#view-world .world-evidence .world-clear-pins");
    await expect(clearPinsBtn).toHaveText("Clear 2 pins");
    await expect(clearPinsBtn).not.toHaveAttribute("aria-pressed");
    const dimTrailCount = await page.locator("#view-world .w-road-group.dim-trail").count();
    expect(dimTrailCount, "earlier hop's non-direct roads stay gently visible as .dim-trail rather than snapping off").toBeGreaterThan(0);

    // Clicking the active pinned piece (portal) unpins it and promotes hub back to active.
    const portalPt = await page.evaluate(() => window.__worldMap!.screenPointOf("portal"));
    await page.mouse.click(portalPt[0], portalPt[1]);
    await expect.poll(() => page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: "hub" });
    await expect(clearPinsBtn).toHaveCount(0);

    // Clicking empty board canvas dismisses only the panel while keeping held pins and their roads undimmed; Escape clears explicitly and restores pre-pin camera.
    const worldSvgBox = await page.locator("#view-world svg.world-svg").boundingBox();
    expect(worldSvgBox).not.toBeNull();
    await page.mouse.click(worldSvgBox!.x + worldSvgBox!.width - 36, worldSvgBox!.y + 120);
    await expect.poll(() => page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
    expect(await page.evaluate(() => window.__worldMap!.state().pins)).toEqual([{ kind: "piece", id: "hub" }]);
    await expect(page.locator("#view-world .world-evidence")).toBeHidden();
    await expect.poll(() => page.locator("#view-world .w-road-group.dim-trail").count()).toBe(0);
    await expect.poll(async () => (await drawn()).sort()).toEqual([...hubOwn].sort());
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
    expect(await page.evaluate(() => window.__worldMap!.state().pins)).toEqual([]);
    await expect.poll(drawn).toEqual([]);
    const restoredCamera = await page.evaluate(() => {
      const s = window.__worldMap!.state();
      return { theta: s.theta, phi: s.phi, k: s.k };
    });
    expect(restoredCamera.theta).toBeCloseTo(restCamera.theta, 6);
    expect(restoredCamera.phi).toBeCloseTo(restCamera.phi, 6);
    expect(restoredCamera.k).toBeCloseTo(restCamera.k, 5);

    // Built on asks for what things are built on: its stand lines come back with its tokens, and no call does.
    await page.evaluate(() => window.__worldMap!.under(true));
    const standFlags = (): Promise<boolean[]> => page.locator("#view-world .w-road-group").evaluateAll((groups) => groups
      .filter((group) => getComputedStyle(group).visibility !== "hidden")
      .map((group) => group.classList.contains("w-stand-group")));
    await expect.poll(async () => (await standFlags()).length).toBeGreaterThan(0);
    const stands = await standFlags();
    expect(stands.every(Boolean), "only stand lines").toBe(true);
    await page.evaluate(() => window.__worldMap!.under(false));

    // Toggling Show connections On draws all roads without moving pieces or camera, and is remembered across reload.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).not.toHaveClass(/has-unshown-connections/);
    await expect.poll(async () => (await drawn()).length).toBeGreaterThan(3);
    const all = await drawn();
    await expect(tags).not.toHaveCount(0);
    expect(await picture(), "nothing on the board moves").toEqual(before);

    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await drawn()).sort()).toEqual([...all].sort());

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveClass(/has-unshown-connections/);
    await expect(toggle).toHaveAttribute("aria-description", new RegExp(`^${all.length} connections hidden on this board\\.`));
    await expect.poll(drawn).toEqual([]);
  });

  test("the board omits decorative sky glyphs, uses direct dark region tints without brightness filter, and draws scanned cylinders solid", async ({ page }) => {
    await openEstate(page);
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((next) => window.__worldMap!.theme(next), theme);
      await expect(page.locator("#view-world .world-sky")).toHaveCount(0);
      await expect(page.locator("#view-world .w-moon")).toHaveCount(0);
      await expect(page.locator("#view-world .w-star")).toHaveCount(0);
    }
    const regionFilter = await page.locator("#view-world .w-region").first().evaluate((el) => getComputedStyle(el).filter);
    expect(regionFilter).toBe("none");
    const sqlFaces = page.locator('#view-world .w-piece[data-piece="sqlserver"] .w-face');
    await expect(sqlFaces).toHaveCount(2);
    for (const face of await sqlFaces.all()) {
      await expect(face).not.toHaveAttribute("stroke-dasharray", /.+/u);
    }
  });

  // The owner (2026-12-05): "We definitely want to keep the style separate for libraries that many other things import."
  test("a hollow ring is always a door: where a stand line meets a thing is a filled foot", async ({ page }) => {
    await openEstate(page);
    const look = await page.evaluate(() => {
      const board = getComputedStyle(document.querySelector("#view-world .w-bench")!).fill;
      const fills = (selector: string): string[] => [...document.querySelectorAll(selector)].map((node) => getComputedStyle(node).fill);
      return { board, doors: fills("#view-world .w-door"), feet: fills("#view-world .w-stand-group circle.w-station") };
    });
    expect(look.doors.length).toBeGreaterThan(0);
    expect(look.feet.length).toBeGreaterThan(0);
    expect(new Set(look.doors)).toEqual(new Set([look.board]));
    for (const fill of look.feet) {
      expect(fill).not.toBe(look.board);
    }
  });

  // The owner (2026-12-05 Turn 9): "if a 'door' maps to a symbol, the user should be able to go into that door from
  // the world map, drifting all the way in to the 2D local map, pinned to that symbol (potentially even defaulting to
  // Flow layout?)"
  test("entering an estate door lands in 2D Flow pinned to its real declaring symbol, with Back returning to the World Map", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const postKey = "offers:gateway:POST api/payments";
    const doorPt = await page.evaluate((key) => window.__worldMap!.doorPointOf(key), postKey);
    expect(doorPt).not.toBeNull();

    // 1. Clicking a door ring pins the door and offers direct entry to the real C# symbol (Post).
    await page.mouse.click(doorPt![0], doorPt![1]);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "door", id: postKey });
    await expect(page.locator("#view-world .w-doorlabel:visible")).toHaveText(["POST api/payments"]);
    await expect(page.locator(`.w-door-group[data-door="${postKey}"]`)).not.toHaveClass(/dim-soft/u);
    await expect(page.locator('.w-door-group[data-door^="offers:gateway:GET "]')).toHaveClass(/dim-soft/u);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    await expect(evidence).toContainText("POST api/payments");
    await expect(evidence).toContainText("symbol Post in Gateway/Controllers/PaymentsController.cs");
    const openLink = evidence.locator(`a[data-open-door="${postKey}"]`);
    await expect(openLink).toHaveText("Open Post in Local Map");

    await openLink.click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await localMapStill(page);
    await expect(page.getByRole("button", { name: "2D", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".perspective-controls").getByRole("button", { name: "Flow", exact: true }).filter({ visible: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".perspective-controls").getByRole("button", { name: "Structure", exact: true }).filter({ visible: true })).toHaveAttribute("aria-pressed", "false");
    const snapshot = linkOf(page);
    expect(snapshot.picture).toBe("cards");
    expect(snapshot.cards).toBe("flow");
    expect(snapshot.subject).toBe("Gateway/Controllers/PaymentsController.cs");
    expect([...snapshot.openFolders]).toEqual([]);
    expect(snapshot.pins).toEqual(["Gateway/Controllers/PaymentsController.cs#Post"]);
    const postRow = page.locator('#view-map .node-card[data-id="Gateway/Controllers/PaymentsController.cs"] .symbol-row[data-symbol="Post"]');
    await expect(postRow).toHaveCount(1);
    await expect(postRow.getByRole("button", { name: "Pin Post in PaymentsController.cs", exact: true })).toHaveAttribute("aria-pressed", "true");
    // Inbound caller and outbound contract type connected to Post appear immediately in Flow.
    await expect(page.locator('#view-map .node-card[data-id="Portal/Services/GatewayClient.cs"]')).toHaveCount(1);
    await expect(page.locator('#view-map .node-card[data-id="Contracts/PaymentRequest.cs"]')).toHaveCount(1);

    // Back returns cleanly to the World Map; Forward returns to 2D Flow pinned to Post.
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
    await page.goForward();
    await expect(page.locator("#view-map.active")).toBeVisible();
    expect(linkOf(page).pins).toEqual(["Gateway/Controllers/PaymentsController.cs#Post"]);

    // 2. Double-clicking a standalone SQL procedure door enters 2D Flow pinned to dbo.usp_PostPayment.
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
    // Back restores the gateway close-up. Release it and fit the board before pointing across the estate.
    await expect(openLink).toBeVisible();
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "door", id: postKey });
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => window.__worldMap!.state().pins)).toEqual([]);
    await page.locator("#view-world .world-tools").getByRole("button", { name: "Fit", exact: true }).click();
    const procKey = "offers:sqlserver:dbo.usp_PostPayment";
    await expect(page.locator(`.w-door-group[data-door="${procKey}"] .w-door`)).toBeInViewport();
    const procPt = await page.evaluate((key) => window.__worldMap!.doorPointOf(key), procKey);
    expect(procPt).not.toBeNull();
    await page.mouse.dblclick(procPt![0], procPt![1]);
    await expect(page.locator("#view-map.active")).toBeVisible();
    await localMapStill(page);
    const procSnapshot = linkOf(page);
    expect(procSnapshot.picture).toBe("cards");
    expect(procSnapshot.cards).toBe("flow");
    expect(procSnapshot.pins).toEqual(["Database/SqlServer/dbo.usp_PostPayment.sql#dbo.usp_PostPayment"]);
    await expect(page.locator('#view-map .node-card[data-id="PaymentService/Data/PaymentsContext.cs"]')).toHaveCount(1);

    // 3. Clicking a served WCF service-contract door in a pinned piece panel resolves to the real C# service class.
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    await evidence.locator("details.offers summary").click();
    const wcfLink = evidence.locator('a[data-open-served-symbol="PaymentHub"]');
    await expect(wcfLink).toHaveCount(1);
    await wcfLink.click();
    await expect(page.locator("#view-map.active")).toBeVisible();
    await localMapStill(page);
    expect(linkOf(page).pins).toEqual(["Hub/PaymentHub.cs#PaymentHub"]);
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
  });

  // Entering a system tile under Folder Alone preserves the viewer's remembered Local Map perspective and layout
  // cleanly regardless of whether World Map resting roads are toggled On or Off (2026-12-15).
  test("entering a system tile preserves remembered Local Map perspective and Back returns to the board cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const toggle = page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    await page.locator('#view-world .world-evidence a[data-open="hub"]').click();
    await expect(page.locator("#view-map.active")).toBeVisible();
    await expect(page.locator('#view-map .local-directory-label[data-directory="Hub"]')).toHaveCount(1);
    await expectSubject(page, "Hub");

    const snapshot = linkOf(page);
    expect(snapshot.place).toBe("map");
    expect(snapshot.picture).toBe("cards");
    expect([...snapshot.openFolders]).toEqual(["Hub/"]);
    expect(snapshot.pins).toEqual([]);
    expect(snapshot.subject).toBeNull();

    // Back returns cleanly to the World Map (still with Show connections Off); Forward returns to Hub.
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page.goForward();
    await expect(page.locator("#view-map.active")).toBeVisible();
    await expect(page.locator('#view-map .local-directory-label[data-directory="Hub"]')).toHaveCount(1);
  });

  test("help popover stays inside 1280x800 viewport and wheeling over help or pinned panel scrolls them without zooming the canvas", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const kBefore = await page.evaluate(() => window.__worldMap!.state().k);

    await page.getByRole("button", { name: "Help", exact: true }).click();
    const help = page.locator("#view-world .world-help");
    await expect(help).toBeVisible();

    const helpMetrics = await help.evaluate((panel) => {
      const box = panel.getBoundingClientRect();
      const view = document.querySelector("#view-world")!.getBoundingClientRect();
      const tools = document.querySelector("#view-world .world-tools")!.getBoundingClientRect();
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        viewTop: view.top,
        viewBottom: view.bottom,
        viewRight: view.right,
        toolsTop: tools.top,
        overflowY: getComputedStyle(panel).overflowY,
        scrollHeight: panel.scrollHeight,
        clientHeight: panel.clientHeight
      };
    });
    expect(helpMetrics.overflowY).toBe("auto");
    expect(helpMetrics.top, "stays inside top viewport").toBeGreaterThanOrEqual(helpMetrics.viewTop);
    expect(helpMetrics.bottom, "clears bottom-centre dock").toBeLessThanOrEqual(helpMetrics.toolsTop);
    expect(helpMetrics.right, "stays inside right viewport").toBeLessThanOrEqual(helpMetrics.viewRight);

    // Wheeling over the help popover never zooms the World Map canvas behind it.
    await page.mouse.move((helpMetrics.left + helpMetrics.right) / 2, (helpMetrics.top + helpMetrics.bottom) / 2);
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.__worldMap!.state().k), "canvas zoom unchanged after wheeling help").toBeCloseTo(kBefore, 6);
    if (helpMetrics.scrollHeight > helpMetrics.clientHeight) {
      expect(await help.evaluate((panel) => panel.scrollTop), "help popover scrolled instead of canvas").toBeGreaterThan(0);
    }

    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();

    // Unfolded pinned panel also scrolls via wheel without zooming the canvas.
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    const evidence = page.locator("#view-world .world-evidence");
    await evidence.locator("details.files summary").click();
    await expect(evidence.locator("details.files .f")).toHaveCount(11);
    const evBox = (await evidence.boundingBox())!;
    const kBeforePanel = await page.evaluate(() => window.__worldMap!.state().k);
    await page.mouse.move(evBox.x + evBox.width / 2, evBox.y + evBox.height / 2);
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.__worldMap!.state().k), "canvas zoom unchanged after wheeling pinned panel").toBeCloseTo(kBeforePanel, 6);
    expect(await evidence.evaluate((panel) => (panel.querySelector<HTMLElement>(".ev-body") ?? panel).scrollTop), "pinned panel scrolled on wheel").toBeGreaterThan(0);
  });

  test("pinned panels wrap long WCF addresses and contract URIs cleanly without horizontal clipping", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const evidence = page.locator("#view-world .world-evidence");
    for (const target of [
      { kind: "piece" as const, id: "payments" },
      { kind: "piece" as const, id: "hub" },
      { kind: "door" as const, id: "ghost:hub:configuration:net.tcp://payments-staging.onprem.example:8732/PaymentService" }
    ]) {
      await page.evaluate(({ kind, id }) => window.__worldMap!.pin(kind, id), target);
      await expect(evidence).toHaveClass(/pinned/);
      const offersSummary = evidence.locator("details.offers summary");
      if (await offersSummary.count()) {
        await offersSummary.click();
      }
      const fit = await evidence.evaluate((panel) => {
        const scroller = panel.querySelector<HTMLElement>(".ev-body") ?? panel;
        const panelBox = panel.getBoundingClientRect();
        const linksRight = [...panel.querySelectorAll("a, .h")].reduce((max, el) => Math.max(max, el.getBoundingClientRect().right), 0);
        return {
          scrollWidth: scroller.scrollWidth,
          clientWidth: scroller.clientWidth,
          panelOverflow: panel.scrollWidth - panel.clientWidth,
          linksOverflow: linksRight - panelBox.right
        };
      });
      expect(fit.scrollWidth, `${target.id} scrollWidth <= clientWidth`).toBeLessThanOrEqual(fit.clientWidth + 1);
      expect(fit.panelOverflow, `${target.id} panel scrollWidth <= clientWidth`).toBeLessThanOrEqual(1);
      expect(fit.linksOverflow, `${target.id} child links stay inside right edge`).toBeLessThanOrEqual(1);
    }
  });

  test("clicking doorway symbol links like Post and Get inside portal's pinned panel lands in 2D Flow with 1 pin", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);

    // Clicking the symbol link "Post" inside portal's pinned panel opens Portal/Controllers/PaymentsController.cs with 1 pin in 2D Flow.
    await evidence.locator("details.offers summary").click();
    const postLink = evidence.locator('a.door-symbol[data-open-served-symbol-name="Post"]');
    await expect(postLink).toHaveText("Post");
    await postLink.click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await localMapStill(page);
    await expect(page.locator("#pin-tray-count")).toHaveText("1 pin");
    await expect(page.getByRole("button", { name: "2D", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".perspective-controls").getByRole("button", { name: "Flow", exact: true }).filter({ visible: true })).toHaveAttribute("aria-pressed", "true");
    const postSnap = linkOf(page);
    expect(postSnap.subject).toBe("Portal/Controllers/PaymentsController.cs");
    expect(postSnap.pins).toEqual(["Portal/Controllers/PaymentsController.cs#Post"]);
    const postRow = page.locator('#view-map .node-card[data-id="Portal/Controllers/PaymentsController.cs"] .symbol-row[data-symbol="Post"]');
    await expect(postRow.getByRole("button", { name: "Pin Post in PaymentsController.cs", exact: true })).toHaveAttribute("aria-pressed", "true");

    // Returning to World Map and clicking "Get" (on the same file!) still refreshes and pins Get cleanly.
    await page.goBack();
    await expect(page.locator("#view-world.active")).toBeVisible();
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    await evidence.locator("details.offers summary").click();
    const getLink = evidence.locator('a.door-symbol[data-open-served-symbol-name="Get"]');
    await expect(getLink).toHaveText("Get");
    await getLink.click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await localMapStill(page);
    await expect(page.locator("#pin-tray-count")).toHaveText("1 pin");
    expect(linkOf(page).pins).toEqual(["Portal/Controllers/PaymentsController.cs#Get"]);
  });

  test("entering a second system's door after returning via the World Map breadcrumb retains earlier Local Map pins", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);
    const evidence = page.locator("#view-world .world-evidence");

    // 1. Enter Gateway's POST api/payments door -> 1 pin on Gateway/Controllers/PaymentsController.cs#Post.
    const gatewayPostDoor = "offers:gateway:POST api/payments";
    await page.evaluate((key) => window.__worldMap!.pin("door", key), gatewayPostDoor);
    await expect(evidence).toHaveClass(/pinned/);
    await evidence.locator(`a[data-open-door="${gatewayPostDoor}"]`).click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await localMapStill(page);
    await expect(page.locator("#pin-tray-count")).toHaveText("1 pin");
    expect(linkOf(page).pins).toEqual(["Gateway/Controllers/PaymentsController.cs#Post"]);

    // 2. Return via the World Map breadcrumb (unlike Back, this keeps retained pins across views).
    await goToWorldMap(page);
    await expect(page.locator("#view-world.active")).toBeVisible();

    // 3. Enter Portal's POST api/payments symbol link -> retains both Gateway and Portal Post pins (2 pins).
    await page.evaluate(() => window.__worldMap!.pin("piece", "portal"));
    await expect(evidence).toHaveClass(/pinned/);
    await evidence.locator("details.offers summary").click();
    await evidence.locator('a.door-symbol[data-open-served-symbol-name="Post"]').click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await localMapStill(page);
    await expect(page.locator("#pin-tray-count")).toHaveText("2 pins");
    expect(linkOf(page).pins).toEqual([
      "Gateway/Controllers/PaymentsController.cs#Post",
      "Portal/Controllers/PaymentsController.cs#Post"
    ]);
  });

  test("clicking a piece's lower footprint selects the piece rather than its enclosing region, and toolbar buttons show accessible visible tooltips", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);

    // Click portal's lower ground footprint / shadow (directly below its floating cube, over the CLOUD region).
    const shadowPt = await page.evaluate(() => {
      const shadow = document.querySelector<SVGPolygonElement>('#view-world polygon.w-shadow[data-piece="portal"]')!;
      const box = shadow.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height * 0.7 };
    });
    await page.mouse.click(shadowPt.x, shadowPt.y);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned), "lower footprint hits portal, not CLOUD").toEqual({ kind: "piece", id: "portal" });

    // Hovering and focusing toolbar buttons shows a visible, viewport-clamped tooltip that dismisses on Escape.
    const tooltip = page.locator("#view-world .world-tooltip");
    await expect(tooltip).toBeHidden();
    const builtOn = page.locator("#view-world .world-tools").getByRole("button", { name: "Built on", exact: true });
    await builtOn.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText("Built on (U)");
    const tipMetrics = await page.evaluate(() => {
      const tip = document.querySelector("#view-world .world-tooltip")!.getBoundingClientRect();
      const tools = document.querySelector("#view-world .world-tools")!.getBoundingClientRect();
      const world = document.querySelector("#view-world .world")!.getBoundingClientRect();
      return {
        tipBottom: tip.bottom,
        tipLeft: tip.left,
        tipRight: tip.right,
        toolsTop: tools.top,
        worldLeft: world.left,
        worldRight: world.right
      };
    });
    expect(tipMetrics.tipBottom, "tooltip sits above bottom dock without overlapping buttons").toBeLessThanOrEqual(tipMetrics.toolsTop);
    expect(tipMetrics.tipLeft).toBeGreaterThanOrEqual(tipMetrics.worldLeft);
    expect(tipMetrics.tipRight).toBeLessThanOrEqual(tipMetrics.worldRight);

    // Focusing rightmost button ("More board options") keeps tooltip cleanly inside viewport and Escape dismisses it.
    const moreBtn = page.locator("#view-world .world-tools").getByRole("button", { name: "More board options", exact: true });
    await moreBtn.focus();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText("More board options");
    const rightTip = await page.evaluate(() => ({
      tipRight: document.querySelector("#view-world .world-tooltip")!.getBoundingClientRect().right,
      worldRight: document.querySelector("#view-world .world")!.getBoundingClientRect().right
    }));
    expect(rightTip.tipRight).toBeLessThanOrEqual(rightTip.worldRight);
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
  });

  test("World Map pinned target, built on toggle, and Show connections encode in ?s= and restore across reload and fresh contexts", async ({ browser, page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openEstate(page);

    await page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true }).click();
    await page.locator("#view-world .world-tools").getByRole("button", { name: "Built on", exact: true }).click();
    await page.evaluate(() => window.__worldMap!.pin("piece", "payments"));

    await expect.poll(() => linkOf(page).board).toEqual({
      pinned: boardAddress("piece", "payments"),
      builtOn: true,
      connections: true
    });
    const sharedUrl = page.url();

    // Reloading restores the exact pinned piece, built-on layer, and Show connections On.
    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    const reloaded = await page.evaluate(() => window.__worldMap!.state());
    expect(reloaded.pinned).toEqual({ kind: "piece", id: "payments" });
    expect(reloaded.under).toBe(true);
    expect(reloaded.connections).toBe(true);
    await expect(page.locator("#view-world .world-evidence")).toHaveClass(/pinned/);
    await expect(page.locator("#view-world .world-evidence")).toContainText("payments");

    // Opening the shared URL in a fresh context with Show connections Off saved locally honors the link without overwriting recipient localStorage.
    const recipient = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const rPage = await recipient.newPage();
      await rPage.goto(ESTATE);
      await rPage.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
      await rPage.evaluate(() => window.__worldMap!.connections(false));
      const connKey = await rPage.evaluate(() => Object.keys(localStorage).find((k) => k.endsWith(".connections"))!);
      expect(await rPage.evaluate((key) => localStorage.getItem(key), connKey)).toBe("off");

      await rPage.goto(sharedUrl);
      await rPage.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
      const rState = await rPage.evaluate(() => window.__worldMap!.state());
      expect(rState.pinned).toEqual({ kind: "piece", id: "payments" });
      expect(rState.under).toBe(true);
      expect(rState.connections).toBe(true);
      expect(await rPage.evaluate((key) => localStorage.getItem(key), connKey), "shared link does not overwrite recipient localStorage").toBe("off");
    } finally {
      await recipient.close();
    }

    // Wire pin also round-trips cleanly in ?s=.
    const roadId = await page.evaluate(() => window.__worldMap!.roads().find((id) => id.startsWith("gateway>hub:"))!);
    await page.evaluate((id) => window.__worldMap!.pin("road", id), roadId);
    await expect.poll(() => linkOf(page).board?.pinned).toEqual(boardAddress("road", roadId));
    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "road", id: roadId });
  });

  test("the 2D Local Map's line of counts shows honest filtered counts when Display filters are unchecked and stays clean when all are checked", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?view=local&mode=2d&dir=packages/explorer/src/client");
    await page.locator("#map-container .branch-mode").waitFor({ timeout: 30_000 });
    await localMapStill(page);

    const stats = page.locator("#stats-line");
    // Unfiltered (all 5 checked): clean default stats line with no "shown" suffix.
    await expect(stats).not.toContainText("shown");

    // Unchecking Show Code displays "· X of Y files shown" matching 3D phrasing.
    await setDisplay(page, "code", false);
    await expect(stats).toHaveText(/· [\d,]+ of [\d,]+ files shown$/u);

    // Unchecking all file kinds except Show Docs displays "· X of Y documents shown" matching 3D docs-only mode.
    await setDisplay(page, "tests", false);
    await setDisplay(page, "assets", false);
    await setDisplay(page, "unsupported", false);
    await expect(stats).toHaveText(/· [1-9][\d,]* of [1-9][\d,]* documents? shown$/u);

    // Unchecking Show Docs too (all 5 off) shows "· 0 of Y files shown".
    await setDisplay(page, "docs", false);
    await expect(stats).toHaveText(/· 0 of [\d,]+ files shown$/u);

    // Re-checking all 5 restores the clean default footer.
    for (const kind of ["code", "tests", "assets", "docs", "unsupported"] as const) {
      await setDisplay(page, kind, true);
    }
    await expect(stats).not.toContainText("shown");
  });
});
