import { expect, test, type Page } from "@playwright/test";

import { observeGraph, rayAt, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";

/**
 * The hand is a press's promise (2026-12-02). The owner, pointing at a bubble of documents in the Structure layout and
 * pressing it to no end: "An un-poppable steel bubble!" The bubble was `.mdmd · 18`, eighteen documents and no file:
 * the Live Docs hold no directory there (`npm run live-docs:link -- --open .mdmd` says so), so the bubble has nothing to
 * open, and the hand the canvas showed over every sphere promised what a press could not do. Every bubble a picture
 * draws is walked here, in both layouts, on the owner's picture and on `types.ts` pinned: where the canvas shows the
 * hand, a press changes the address or what is drawn; where a press can do nothing, the canvas keeps the arrow and the
 * bubble's name says why.
 */
test.use({ viewport: { width: 1440, height: 900 } });

type Layout = "structure" | "flow";

/** The owner's picture: `tests` opened, every Display switch on. */
const ownersPicture = (layout: Layout): string => `/?s=${linkCode({
  start: "room",
  room: layout,
  held: ["tests/"],
  display: {}
})}`;

/** `types.ts` pinned, every Display switch on. */
const typesPicture = (layout: Layout): string => `/?s=${linkCode({
  start: "room",
  room: layout,
  subject: "packages/explorer/src/shared/types.ts",
  held: ["packages/explorer/src/shared/types.ts"],
  display: {}
})}`;

/** At rest: not busy, not building, for half a second. */
async function atRest(page: Page): Promise<void> {
  await expect.poll(async () => {
    const calm = (): Promise<boolean> => page.evaluate(() => {
      const map = document.getElementById("graph-svg");
      return map?.getAttribute("aria-busy") === "false" && !map.dataset.building;
    });
    if (!await calm()) return false;
    await page.waitForTimeout(500);
    return calm();
  }, { timeout: 120_000, intervals: [200] }).toBe(true);
}

async function open(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
  await atRest(page);
  // A pointer that has not moved since the picture began building starts nothing; move it off the picture first.
  await page.mouse.move(2, 2);
  await page.mouse.move(4, 4);
}

/** The bubbles drawn on screen, each with a point where the page's own picker gives it. */
async function bubbles(page: Page): Promise<Array<{ id: string; x: number; y: number }>> {
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  const drawn = (await renderedNodes(page)).filter(node => (node.id.startsWith("directory:") || node.id.startsWith("shell:"))
    && node.opacity > 0 && node.x > box.x + 8 && node.x < box.x + box.width - 8 && node.y > box.y + 8 && node.y < box.y + box.height - 8);
  const found: Array<{ id: string; x: number; y: number }> = [];
  for (const node of drawn) {
    const r = Math.max(1, node.screenRadius);
    const tries = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([dx, dy]) => ({ x: node.x + dx * r, y: node.y + dy * r }));
    const rays = await rayAt(page, tries);
    const at = rays.findIndex(ray => ray.canvas && ray.pick === node.id);
    if (at >= 0) found.push({ id: node.id, ...tries[at] });
  }
  return found;
}

/** Whether the canvas shows the hand with the pointer at this point (returns as soon as pointer shows, or waits 250 ms before saying none). */
async function handAt(page: Page, point: { x: number; y: number }): Promise<boolean> {
  await page.mouse.move(point.x + 3, point.y + 3);
  await page.mouse.move(point.x, point.y);
  const deadline = Date.now() + 250;
  for (;;) {
    const pointer = await page.evaluate(() => getComputedStyle(document.querySelector("#graph-svg canvas")!).cursor === "pointer");
    if (pointer) return true;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return false;
    await page.waitForTimeout(Math.min(35, remaining));
  }
}

for (const [name, picture] of [["the owner's picture, tests opened", ownersPicture], ["types.ts pinned", typesPicture]] as const) {
  for (const layout of ["structure", "flow"] as const) {
    test(`on ${name} in ${layout}, every bubble that shows the hand does something when pressed, and one that cannot shows none (2026-12-02)`, async ({ page }) => {
      test.setTimeout(900_000);
      await observeGraph(page);
      const address = picture(layout);
      await open(page, address);
      const walked = await bubbles(page);
      expect(walked.length, "the picture draws bubbles to walk").toBeGreaterThan(0);
      const report: string[] = [];
      // The picture is loaded again only after a press that changed it (2026-12-04): a bubble that shows no hand, or whose
      // press changed nothing, leaves the picture as the walk found it. Loaded before every bubble, the owner's picture
      // in Flow, which takes about a minute to come to rest on this repository, did not finish inside five minutes.
      let changed = false;
      for (const bubble of walked) {
        if (changed) await open(page, address);
        changed = false;
        const before = { url: page.url(), drawn: (await renderedNodes(page)).map(node => node.id).sort().join("\n") };
        const hand = await handAt(page, bubble);
        if (!hand) {
          // No hand: a press can do nothing, and the bubble's name, where drawn, says why.
          const title = await page.locator(`.force-graph-label[data-node-id="${bubble.id}"]`).getAttribute("title").catch(() => null);
          report.push(`${bubble.id}: no hand${title ? ` (${title})` : ""}`);
          if (title !== null) expect.soft(title, `${bubble.id}'s name says why a press does nothing`).toContain("nothing to open");
          continue;
        }
        await page.mouse.down();
        await page.mouse.up();
        // Where two shells stand one behind the other, the press asks which was meant (2026-12-16). Asking is the press
        // doing something; the walked bubble's own entry is then chosen, and the picture must change as for any other.
        const picker = page.locator('.force-graph-picker[role="menu"]');
        const asked = await picker.waitFor({ state: "visible", timeout: 400 }).then(() => true, () => false);
        let chosen = false;
        if (asked) {
          const own = picker.locator(`[role="menuitem"][title="${bubble.id.slice(bubble.id.indexOf(":") + 1)}"]`);
          chosen = await own.count() === 1;
          if (chosen) await own.click();
          else await page.keyboard.press("Escape");
          await expect(picker).toBeHidden();
        }
        // Once both the address and drawn nodes have changed, no need to wait out the full 3D physics cool-down
        // on a picture we immediately navigate away from; otherwise wait for full rest before concluding.
        let after: { url: string; drawn: string };
        let calmSince: number | null = null;
        const deadline = Date.now() + 120_000;
        for (;;) {
          await page.waitForTimeout(150);
          after = { url: page.url(), drawn: (await renderedNodes(page)).map(node => node.id).sort().join("\n") };
          if (after.url !== before.url && after.drawn !== before.drawn) break;
          const calm = await page.evaluate(() => {
            const map = document.getElementById("graph-svg");
            return map?.getAttribute("aria-busy") === "false" && !map.dataset.building;
          });
          if (calm) {
            calmSince ??= Date.now();
            if (Date.now() - calmSince >= 500) break;
          } else {
            calmSince = null;
          }
          if (Date.now() >= deadline) break;
        }
        changed = after.url !== before.url || after.drawn !== before.drawn;
        report.push(`${bubble.id}: hand; pressed, ${asked ? `asked which folder${chosen ? " and its own was chosen" : ""}, ` : ""}${after.url !== before.url ? "the address changed" : "the address kept"}, ${after.drawn !== before.drawn ? "what is drawn changed" : "what is drawn kept"}`);
        // A question whose list does not hold the bubble's own folder was answered with Escape: asking was all the press did.
        expect.soft(changed || (asked && !chosen), `${bubble.id} shows the hand, so a press on it changes the picture, or asks which folder was meant`).toBe(true);
      }
      console.log(`${name}, ${layout}:\n  ${report.join("\n  ")}`);
      if (picture === ownersPicture && layout === "structure") {
        // With unified Show Docs (2026-12-06), `docs` is a real openable documentation directory rather than a dead bubble.
        expect(report.find(line => line.startsWith("directory:docs:")), "the docs bubble is walked").toBeDefined();
        expect(report.find(line => line.startsWith("directory:docs:")), "the docs bubble opens when pressed").toContain("hand; pressed, the address changed, what is drawn changed");
      }
    });
  }
}
