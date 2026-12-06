import { test, expect, type Page } from "@playwright/test";

import { describeFaults, outlines, overlapsAmong, textBoxes, textOverShapes, truncations, type TextBox } from "./design-audit";
import { LOCAL_MAP } from "./still-picture";


/**
 * The estate sample over its own board: the owner's target shape.
 *
 * `npm run live-docs:visualize:estate` builds it into the bundle's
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
    await expect(page.locator("#view-world text.w-tag").first()).toContainText("IPsec tunnel");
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
    await expect(evidence).toContainText("a ghost");
    await expect(evidence).toContainText("nothing on the board serves");
    await expect(evidence).toContainText("Hub/App.config");
    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    await expect(evidence).toContainText("calls out to");
    await expect(evidence).toContainText("payments-staging");
    // With the hub pinned its door labels show, the ghost's among them, and they stay off each other and off the names.
    await expect(page.locator("#view-world text.w-doorlabel:visible")).toHaveCount(3);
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
    const measured = await evidence.evaluate(panel => {
      const box = panel.getBoundingClientRect();
      const view = document.querySelector("#view-world")!.getBoundingClientRect();
      const style = getComputedStyle(panel);
      const names = [...panel.querySelectorAll(".f")].map(name => ({
        size: parseFloat(getComputedStyle(name).fontSize), family: getComputedStyle(name).fontFamily, linked: !!name.querySelector("a")
      }));
      return { height: box.height, width: box.width, viewWidth: view.width, scrolls: panel.scrollHeight > panel.clientHeight, overflow: style.overflowY, family: style.fontFamily, names };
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
    await expect(evidence).toContainText("1 reference in the docs");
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

  // The owner (2026-12-05): "I outright _needed_ to have a view of the world map with no connectors drawn at all"; and
  // (2026-12-06) "the world map might do less rearranging or even no rearranging between the two".
  test("Structure draws no wire, stand line or crossing and moves nothing; a pinned thing shows its own; Flow draws them all", async ({ page }) => {
    await openEstate(page);
    const structure = page.locator("#view-world .world-tools").getByRole("button", { name: "Structure", exact: true });
    const flow = page.locator("#view-world .world-tools").getByRole("button", { name: "Flow", exact: true });
    await expect(flow, "Flow until a person chooses").toHaveAttribute("aria-pressed", "true");
    await expect(structure).toHaveAttribute("aria-pressed", "false");
    // The roads drawn, by their ids, read from what the page shows rather than from what it was asked.
    const drawn = (): Promise<string[]> => page.locator("#view-world .w-road-group").evaluateAll((groups) => groups
      .filter((group) => getComputedStyle(group).visibility !== "hidden")
      .map((group) => (group as SVGElement).dataset.road ?? (group as SVGElement).dataset.crossing ?? ""));
    const tags = page.locator("#view-world text.w-tag:visible");
    const all = await drawn();
    expect(all.length).toBeGreaterThan(3);
    await expect(tags).not.toHaveCount(0);
    const picture = (): Promise<{ positions: Record<string, [number, number]>; faces: string[] }> => page.evaluate(() => ({
      positions: window.__worldMap!.state().positions,
      faces: [...document.querySelectorAll("#view-world .w-face")].map((face) => face.getAttribute("points") ?? "")
    }));
    const before = await picture();

    await structure.click();
    await expect(structure).toHaveAttribute("aria-pressed", "true");
    await expect(flow).toHaveAttribute("aria-pressed", "false");
    await expect(flow, "honest sign of hidden connections").toHaveClass(/has-unshown-connections/);
    await expect(flow).toHaveAttribute("aria-description", new RegExp(`^${all.length} connections hidden on this board\\.`));
    await expect.poll(drawn).toEqual([]);
    await expect(tags).toHaveCount(0);
    expect(await picture(), "nothing on the board moves").toEqual(before);
    // The doors stay on their things: what a thing offers and uses is the thing's, not a connection.
    expect(await page.locator("#view-world .w-door").count()).toBeGreaterThan(0);
    // And in Structure, labels stay off each other and off pieces.
    const structureBoxes = await textBoxes(page, BOARD_TEXT);
    const structureOverlaps = overlapsAmong(structureBoxes);
    expect(structureOverlaps, describeFaults(structureOverlaps)).toEqual([]);

    await page.evaluate(() => window.__worldMap!.pin("piece", "hub"));
    await expect.poll(async () => (await drawn()).length).toBeGreaterThan(0);
    const own = await drawn();
    for (const id of own) {
      expect(id, "only the hub's own connections show").toMatch(/^hub>|>hub:/u);
    }
    await page.evaluate(() => window.__worldMap!.unpin());
    await expect.poll(drawn).toEqual([]);

    // Built on asks for what things are built on: its stand lines come back with its tokens, and no call does.
    await page.evaluate(() => window.__worldMap!.under(true));
    const standFlags = (): Promise<boolean[]> => page.locator("#view-world .w-road-group").evaluateAll((groups) => groups
      .filter((group) => getComputedStyle(group).visibility !== "hidden")
      .map((group) => group.classList.contains("w-stand-group")));
    await expect.poll(async () => (await standFlags()).length).toBeGreaterThan(0);
    const stands = await standFlags();
    expect(stands.every(Boolean), "only stand lines").toBe(true);
    await page.evaluate(() => window.__worldMap!.under(false));

    // Remembered for this board.
    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    await expect(structure).toHaveAttribute("aria-pressed", "true");
    await expect.poll(drawn).toEqual([]);

    await flow.click();
    await expect(flow).toHaveAttribute("aria-pressed", "true");
    await expect(flow).not.toHaveClass(/has-unshown-connections/);
    await expect.poll(async () => (await drawn()).sort()).toEqual([...all].sort());
  });

  // The owner (2026-12-05): "Totally fine if you want a cute literal moon in the deep sky of dark mode in the world map".
  test("the dark board has a quiet moon in its sky, lit in the form's own text colour, and the light board has none", async ({ page }) => {
    await openEstate(page);
    const sky = page.locator("#view-world .world-sky");
    await page.evaluate(() => window.__worldMap!.theme("light"));
    await expect(sky).toBeHidden();
    await page.evaluate(() => window.__worldMap!.theme("dark"));
    await expect(sky).toBeVisible();
    const light = await page.evaluate(() => ({
      moon: getComputedStyle(document.querySelector("#view-world .w-moon")!).fill,
      text: getComputedStyle(document.querySelector("#view-world .world")!).color,
      pointer: getComputedStyle(document.querySelector("#view-world .world-sky")!).pointerEvents
    }));
    expect(light.moon, "no hue of its own").toBe(light.text);
    expect(light.pointer).toBe("none");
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
});
