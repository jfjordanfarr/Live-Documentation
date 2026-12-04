import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

import { dropFolder, openSlowed, SCANNER_HTML } from "./scanner-drop";
import { makeScaleShapedSample } from "./scanner-sample";

/**
 * Nothing a person can press moves under their pointer while the dropped folder is still being listed (root,
 * 2026-12-04). Since 2026-12-03 the leave-out screen can be used while its walk goes, and its counts grow as it goes;
 * the folder rows were sorted by those counts and drawn afresh at every part of the walk, so a row could move under the
 * pointer, a press held across a part was lost with the button it began on, and a button reached by keyboard lost its
 * focus at the next part. Each row has a control that leaves its folder out: a press could land on another folder.
 *
 * The cases, on a made folder shaped like the owner's with every folder listing slowed so that the walk goes on for
 * seconds: a press aimed at a named row while the counts grow lands on that row, by mouse with a part drawn while the
 * hand travels and another while the button is held down, and by keyboard with parts drawn while the button has focus;
 * while the walk goes, no button of the screen's lists moves from one part to the next; and at the walk's end the
 * lists take their order by size only once the hand has left them.
 */

/** Long enough a wait per folder listing that the walk goes on for many parts on a fast machine. */
const LISTING_WAITS_MS = 60;

interface Snap {
  walk: string | undefined;
  at: Record<string, [number, number]>;
}

declare global {
  interface Window {
    __parts: number;
    __snaps: Snap[];
  }
}

/**
 * From the leave-out screen's first part on: counts the parts drawn (each rewrites the totals line) and, a frame after
 * each, where every button of the three columns stands, by its accessible name.
 */
async function watchParts(page: Page): Promise<void> {
  await expect(page.locator("#scanner-leave-out"), "the screen is drawn while its walk goes").toHaveAttribute("data-walk", "going", { timeout: 30_000 });
  await page.evaluate(() => {
    const layout = document.querySelector<HTMLElement>("#scanner-leave-out")!;
    const totals = document.querySelector("#scanner-totals")!;
    window.__parts = 0;
    window.__snaps = [];
    const snap = (): void => {
      const at: Record<string, [number, number]> = {};
      const seen = new Set<string>();
      for (const button of document.querySelectorAll<HTMLElement>("#scanner-leave-out .scanner-columns button")) {
        const box = button.getBoundingClientRect();
        if (box.width === 0 && box.height === 0) continue;
        const name = button.getAttribute("aria-label") ?? button.textContent?.trim() ?? "";
        if (seen.has(name)) delete at[name];
        else at[name] = [Math.round(box.left * 10) / 10, Math.round(box.top * 10) / 10];
        seen.add(name);
      }
      window.__snaps.push({ walk: layout.dataset.walk, at });
    };
    new MutationObserver(() => {
      window.__parts += 1;
      requestAnimationFrame(snap);
    }).observe(totals, { childList: true, characterData: true, subtree: true });
    snap();
  });
}

async function nextPart(page: Page): Promise<void> {
  const seen = await page.evaluate(() => window.__parts);
  await page.waitForFunction((n) => window.__parts > n, seen, { timeout: 20_000 });
}

/** The list's lines that act: neither empty nor a comment or heading. */
async function actingLines(page: Page): Promise<string[]> {
  return (await page.locator("#scanner-list").inputValue()).split("\n").map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
}

/** Buttons that stood in two snapshots taken while the walk went, and moved between them. */
function movedWhileGoing(snaps: Snap[]): string[] {
  const moved: string[] = [];
  for (let i = 1; i < snaps.length; i++) {
    const [before, after] = [snaps[i - 1], snaps[i]];
    if (before.walk !== "going" || after.walk !== "going") continue;
    for (const [name, [x, y]] of Object.entries(after.at)) {
      const was = before.at[name];
      if (was && (Math.abs(was[0] - x) > 0.5 || Math.abs(was[1] - y) > 0.5)) moved.push(`part ${i}: "${name}" (${was[0]}, ${was[1]}) → (${x}, ${y})`);
    }
  }
  return moved;
}

test.describe("the leave-out screen's rows hold their places while the folder is listed", () => {
  let sample: { root: string; files: number; folders: number } | undefined;
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    sample = makeScaleShapedSample();
  });
  test.afterAll(() => {
    if (sample) fs.rmSync(sample.root, { recursive: true, force: true });
  });

  test("a press aimed at a named row while counts grow lands on that row, by mouse and by keyboard", async ({ context }) => {
    test.setTimeout(120_000);

    // By mouse: the row read where it stands, a part drawn while the hand travels to it from the list's column, and
    // another while the button is held down.
    const mouse = await context.newPage();
    await mouse.setViewportSize({ width: 1280, height: 800 });
    await openSlowed(mouse, "", LISTING_WAITS_MS);
    await dropFolder(mouse, sample!.root);
    await watchParts(mouse);
    const aimed = mouse.locator("#scanner-will-read button[aria-label='Leave out Contoso.Part0/']");
    await expect(aimed).toBeVisible({ timeout: 20_000 });
    const list = (await mouse.locator("#scanner-list").boundingBox())!;
    await mouse.mouse.move(list.x + list.width / 2, list.y + list.height / 2);
    const box = (await aimed.boundingBox())!;
    await nextPart(mouse);
    await mouse.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await mouse.mouse.down();
    await nextPart(mouse);
    await expect(mouse.locator("#scanner-leave-out"), "pressed while the walk goes").toHaveAttribute("data-walk", "going");
    await mouse.mouse.up();
    await expect.poll(() => actingLines(mouse), { message: "the press left out the folder it was aimed at, and nothing else" }).toEqual(["/Contoso.Part0/"]);
    await mouse.close();

    // By keyboard: the row's button given focus, parts drawn, then Enter.
    const keys = await context.newPage();
    await keys.setViewportSize({ width: 1280, height: 800 });
    await openSlowed(keys, "", LISTING_WAITS_MS);
    await dropFolder(keys, sample!.root);
    await watchParts(keys);
    const focused = keys.locator("#scanner-will-read button[aria-label='Leave out Contoso.Part1/']");
    await expect(focused).toBeVisible({ timeout: 20_000 });
    await focused.focus();
    await nextPart(keys);
    await nextPart(keys);
    await expect(keys.locator("#scanner-leave-out"), "pressed while the walk goes").toHaveAttribute("data-walk", "going");
    expect(await keys.evaluate(() => document.activeElement?.getAttribute("aria-label")), "focus stays on the button it was given to").toBe("Leave out Contoso.Part1/");
    await keys.keyboard.press("Enter");
    await expect.poll(() => actingLines(keys), { message: "Enter left out the folder whose button had focus, and nothing else" }).toEqual(["/Contoso.Part1/"]);
    await keys.close();
  });

  test("while the walk goes, no button of the screen's lists moves from one part to the next", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    // Lines that leave out files only, so that the walk still enters every folder and the Left Out column's lines grow
    // as it goes, beside the Will Be Read column's folders and kinds.
    await openSlowed(page, "*.png\n*.SqlDataProvider\n*.xml\n*.targets\n*.pdb\n", LISTING_WAITS_MS);
    await dropFolder(page, sample!.root);
    await watchParts(page);
    // The hand away from the lists, on the screen's foot: what holds the rows still must not be the hand.
    await page.mouse.move(640, 790);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 90_000 });
    const snaps = await page.evaluate(() => window.__snaps);
    const going = snaps.filter((snap) => snap.walk === "going");
    expect(going.length, "parts drawn while the walk went").toBeGreaterThanOrEqual(5);
    expect(Object.keys(going[going.length - 1].at).filter((name) => name.startsWith("Remove rule")).length, "the Left Out column's lines were drawn while the walk went").toBeGreaterThanOrEqual(3);
    expect(movedWhileGoing(snaps), "buttons that moved between two parts").toEqual([]);
  });

  test("at the walk's end the lists take their order by size only once the hand has left them", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openSlowed(page, "", LISTING_WAITS_MS);
    await dropFolder(page, sample!.root);
    await watchParts(page);
    const rowNames = (): Promise<string[]> =>
      page.locator("#scanner-will-read > ul").first().locator(":scope > li button[aria-label^='Leave out']").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")!.slice("Leave out ".length, -1)));
    // The hand rests on a folder's row in the Will Be Read column as the walk ends.
    const resting = page.locator("#scanner-will-read button[aria-label='Leave out ContosoTools/']");
    await expect(resting).toBeVisible({ timeout: 20_000 });
    const box = (await resting.boundingBox())!;
    await page.mouse.move(box.x - 60, box.y + box.height / 2);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 90_000 });
    const atEnd = await rowNames();
    await page.waitForTimeout(500);
    const snaps = await page.evaluate(() => window.__snaps);
    const lastGoing = snaps.filter((snap) => snap.walk === "going").pop()!;
    const now = snaps[snaps.length - 1];
    const moved = Object.entries(now.at).filter(([name, [x, y]]) => name.startsWith("Leave out") && lastGoing.at[name] && (lastGoing.at[name][0] !== x || lastGoing.at[name][1] !== y)).map(([name]) => name);
    expect(moved, "rows that moved at the walk's end under the hand").toEqual([]);
    expect(await rowNames(), "the order while the hand stays").toEqual(atEnd);

    // The hand leaves the lists: the folders take their order by size, largest first.
    await page.mouse.move(640, 790);
    await expect.poll(rowNames, { message: "the largest folder, packages, first once the hand has left" }).toEqual(expect.arrayContaining(["packages"]));
    await expect.poll(async () => (await rowNames())[0]).toBe("packages");
    expect(atEnd[0], "the order the hand left was not yet by size").not.toBe("packages");
  });
});
