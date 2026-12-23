import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { copyFixture } from "../../scripts/oracle/fixture";
import { observeGraph, rayAt, renderedNodes } from "./force-graph-observation";
import { type LinkAsk, linkCode } from "./link-state";
import { localMapStill, localRetainUrl } from "./still-picture";

/**
 * Copying what is on the page with the keyboard and the menus (2026-12-02). The owner, 2026-11-30: "I am a copy-paste
 * monster in most of my work, and it saves me tons of typo grief"; and 2026-12-02, asked about Copy name and Copy path in
 * a card's More: "Bah, I guess. It really should be easier than that. The best softwares are the ones which are just
 * copypaste heaven." So Ctrl+C with nothing selected copies the thing the pointer is on, in the command line's form
 * (`path`, `path#Symbol`, a directory's path), and the menus' Copy entries copy the same text. A selection, or a field
 * with the focus, keeps the browser's own copy. The rule is in the design system's Interaction and Accessibility, 2.2.
 *
 * The clipboard is read as the page wrote it: through the Clipboard API with its permission granted on a served page,
 * and from the `copy` event's own data on a page opened from disk, where no permission is asked.
 */

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const SENTINEL = "nothing copied yet";

test.use({ viewport: { width: 1920, height: 1080 } });

async function openRosetta(page: Page, file = `${ROOT}main.ts`): Promise<void> {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(localRetainUrl("/", [file]));
  await page.locator(".node-card").first().waitFor();
  await localMapStill(page);
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
}

const clipboard = (page: Page): Promise<string> => page.evaluate(() => navigator.clipboard.readText());

/** A point on the text of the first element matching `selector` whose text stands wholly in the window, and what it lies in. */
interface Pointed { x: number; y: number; card: string | null; symbol: string | null; directory: string | null; file: string | null }

async function pointAt(page: Page, selector: string): Promise<Pointed> {
  const point = await page.evaluate(selector => {
    for (const element of document.querySelectorAll(selector)) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = [...range.getClientRects()].find(each => each.width > 6 && each.height > 6);
      if (!rect || rect.left < 0 || rect.top < 60 || rect.right > innerWidth || rect.bottom > innerHeight - 60) continue;
      const x = rect.left + Math.min(rect.width / 2, 20), y = rect.top + rect.height / 2;
      if (!element.contains(document.elementFromPoint(x, y))) continue;
      return {
        x, y,
        card: element.closest<HTMLElement>(".node-card")?.dataset.id ?? null,
        symbol: element.closest<HTMLElement>(".symbol-row")?.dataset.symbol ?? null,
        directory: element.closest<HTMLElement>("[data-directory]")?.dataset.directory ?? null,
        file: element.closest<HTMLElement>("[data-copy-file]")?.dataset.copyFile ?? null
      };
    }
    return null;
  }, selector);
  if (!point) throw new Error(`nothing of ${selector} stands in the window to point at`);
  return point;
}

async function copyAt(page: Page, point: { x: number; y: number }): Promise<string> {
  await page.mouse.move(point.x, point.y);
  await page.keyboard.press("Control+C");
  return clipboard(page);
}

test("Ctrl+C with the pointer on a card copies its file's path, and says so at the card without taking the focus", async ({ page }) => {
  await openRosetta(page);
  const point = await pointAt(page, `.node-card[data-id="${ROOT}main.ts"] .local-file-name-text`);
  const focusBefore = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80));
  expect(await copyAt(page, point)).toBe(`${ROOT}main.ts`);
  const sign = page.locator(".copied-sign");
  await expect(sign).toBeVisible();
  await expect(sign).toContainText("Copied");
  await expect(sign).toContainText(`${ROOT}main.ts`);
  expect(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)), "the focus").toBe(focusBefore);
  await expect(page.locator("#page-status")).toHaveText(`Copied ${ROOT}main.ts`);
  // It stands above the card, in the window.
  const placed = await page.evaluate(() => {
    const sign = document.querySelector(".copied-sign")!.getBoundingClientRect();
    return { top: sign.top, bottom: sign.bottom, left: sign.left, right: sign.right };
  });
  expect(placed.top).toBeGreaterThanOrEqual(0);
  expect(placed.right).toBeLessThanOrEqual(1920);
  expect(placed.bottom).toBeLessThanOrEqual(point.y);
  // And it goes, in about a second and a half.
  await expect(sign).toHaveCount(0, { timeout: 3000 });
});

const NAMED_SYMBOL = ".node-card .symbol-row:not(.internals-row)[data-symbol] .symbol-label";

test("Ctrl+C with the pointer on a symbol's row copies path#Symbol, the form the command line takes", async ({ page }) => {
  await openRosetta(page);
  const point = await pointAt(page, NAMED_SYMBOL);
  expect(await copyAt(page, point)).toBe(`${point.card}#${point.symbol}`);
});

test("Ctrl+C with the pointer on a directory copies the directory's path", async ({ page }) => {
  // So many files use these types that they are gathered into their folders.
  await openRosetta(page, "packages/explorer/src/client/types.ts");
  const point = await pointAt(page, "#map-container .thing-folder[data-directory] .thing-name span");
  expect(point.directory, "a directory drawn in the window").not.toBeNull();
  expect(await copyAt(page, point)).toBe(point.directory || ".");
});

test("Ctrl+C on a folder's line copies the file it names, and beside a card's title the folder", async ({ page }) => {
  await openRosetta(page, "packages/explorer/src/client/types.ts");
  const row = await pointAt(page, "#map-container .thing-folder .thing-row[data-copy-file] span");
  expect(row.file, "a file named on a folder's line").not.toBeNull();
  expect(await copyAt(page, row)).toBe(row.file);
  const above = await pointAt(page, "#map-container .thing--held .thing-above");
  expect(await copyAt(page, above)).toBe("packages/explorer/src/client");
});

test("with text selected, the browser's own copy stands and the page adds nothing", async ({ page }) => {
  await openRosetta(page);
  const selected = await page.evaluate(root => {
    const path = document.querySelector(`.node-card[data-id="${root}main.ts"] .node-path`)!;
    const range = document.createRange();
    range.selectNodeContents(path);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
    return getSelection()!.toString();
  }, ROOT);
  expect(selected.length).toBeGreaterThan(0);
  // The pointer on another card, the selection standing.
  const point = await pointAt(page, `.node-card:not([data-id="${ROOT}main.ts"]) :is(.local-file-name-text, .symbol-label)`);
  await page.mouse.move(point.x, point.y);
  await page.keyboard.press("Control+C");
  expect(await clipboard(page)).toBe(selected);
  await expect(page.locator(".copied-sign")).toHaveCount(0);
});

test("with the search field focused, Ctrl+C is the field's and the page adds nothing", async ({ page }) => {
  await openRosetta(page);
  const point = await pointAt(page, `.node-card[data-id="${ROOT}main.ts"] .local-file-name-text`);
  await page.locator("#search-subject").focus();
  await page.mouse.move(point.x, point.y);
  // What the field itself holds selected, which is the browser's to copy.
  const inField = await page.locator("#search-subject").evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0));
  await page.keyboard.press("Control+C");
  expect(await clipboard(page)).toBe(inField || SENTINEL);
  await expect(page.locator(".copied-sign")).toHaveCount(0);
});

test("a card's and a symbol's menus copy the same text as the keyboard does", async ({ page }) => {
  await openRosetta(page);
  const card = page.locator(`.node-card[data-id="${ROOT}main.ts"]`);
  const namePoint = await pointAt(page, `.node-card[data-id="${ROOT}main.ts"] .local-file-name-text`);
  const byKeyboard = await copyAt(page, namePoint);
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
  await card.locator(".local-file-more").click();
  const menu = page.locator(".item-menu:not([hidden])");
  await expect(menu.getByRole("menuitem", { name: "Copy name" })).toHaveText("Copy name");
  await menu.getByRole("menuitem", { name: "Copy path" }).click();
  await expect.poll(() => clipboard(page)).toBe(byKeyboard);
  await expect(page.locator(".copied-sign")).toContainText(byKeyboard);

  const symbolPoint = await pointAt(page, NAMED_SYMBOL);
  const symbolByKeyboard = await copyAt(page, symbolPoint);
  expect(symbolByKeyboard).toBe(`${symbolPoint.card}#${symbolPoint.symbol}`);
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
  await page.mouse.click(symbolPoint.x, symbolPoint.y, { button: "right" });
  await menu.getByRole("menuitem", { name: "Copy reference" }).click();
  await expect.poll(() => clipboard(page)).toBe(symbolByKeyboard);
});

test("on the estate's World Map, Ctrl+C on a thing copies its folder, and on a region, which has none, its name", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/samples/estate/index.html?view=world");
  await page.waitForFunction(() => (window as unknown as { __worldMap?: { ready: boolean } }).__worldMap?.ready === true, null, { timeout: 20_000 });
  await page.evaluate(() => {
    const map = (window as unknown as { __worldMap: { instant(on: boolean): void; reset(): void } }).__worldMap;
    map.instant(true);
    localStorage.clear();
    map.reset();
  });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#view-world")!).opacity === "1");
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
  const nameOf = async (piece: string): Promise<string> => {
    // A point where the piece's own block is what the pointer meets, not a door or a wire drawn over it.
    const point = await page.evaluate(piece => {
      const box = document.querySelector(`#view-world .w-piece[data-piece="${piece}"]`)!.getBoundingClientRect();
      for (let y = box.top + 2; y < box.bottom; y += 4) {
        for (let x = box.left + 2; x < box.right; x += 4) {
          const top = document.elementFromPoint(x, y);
          if (top?.closest(".w-piece")?.getAttribute("data-piece") === piece) return { x, y };
        }
      }
      return null;
    }, piece);
    expect(point, `a point on ${piece}'s block`).not.toBeNull();
    return copyAt(page, point!);
  };
  expect(await nameOf("payments")).toBe("PaymentService");
  expect(await nameOf("sqlserver")).toBe("Database/SqlServer");
  // A region holds things and has no folder of its own: its board name.
  const ground = await page.evaluate(() => {
    const box = document.querySelector('#view-world [data-region="ON-PREM"]')!.getBoundingClientRect();
    for (let y = box.top + 2; y < box.bottom; y += 4) {
      for (let x = box.left + 2; x < box.right; x += 4) {
        const top = document.elementFromPoint(x, y);
        if (top?.getAttribute("data-region") === "ON-PREM") return { x, y };
      }
    }
    return null;
  });
  expect(ground, "a point on the ON-PREM region's own ground").not.toBeNull();
  expect(await copyAt(page, ground!)).toBe("ON-PREM");
});

test("Ctrl+C on the board book, the repository and the scanner download copies the path, root and full address", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/?view=world");
  const book = page.getByRole("button", { name: "Read Browser scanner" });
  await book.hover();
  await page.keyboard.press("Control+C");
  expect(await clipboard(page)).toBe("board.md");
  await page.locator('.w-label[data-piece="live-documentation"]').hover();
  await page.keyboard.press("Control+C");
  expect(await clipboard(page)).toBe(".");
  const address = "https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html";
  const door = page.locator(`.w-door-group[data-piece="github-pages"][data-copy-name="${address}"] .w-door`);
  await door.hover();
  await page.keyboard.press("Control+C");
  expect(await clipboard(page)).toBe(address);
  await expect(page.locator("#view-world.active")).toBeVisible();
});

const SCANNER_HTML = path.resolve(__dirname, "..", "..", "dist", "scanner", "live-documentation-scanner.html");
const ESTATE_FIXTURE = path.resolve(__dirname, "..", "integration", "programs", "csharp", "estate");

test("on a page opened from disk, under its policy, Ctrl+C on a card copies its path with no permission asked", async ({ page }) => {
  test.setTimeout(90_000);
  expect(fs.existsSync(SCANNER_HTML), "the scanning page, built by npm run e2e:bundles").toBe(true);
  const copy = copyFixture(ESTATE_FIXTURE, "copy-e2e-");
  try {
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await page.setInputFiles("#scanner-folder-input", copy);
    await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 15_000 });
    await page.locator("#scanner-start-scan").click();
    await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
    await page.locator("#map-container .node-card").first().waitFor();
    await localMapStill(page);
    // What the copy put on the clipboard, read from the event as the page answered it.
    await page.evaluate(() => {
      window.addEventListener("copy", event => {
        (window as unknown as { __copied: { text: string; prevented: boolean } }).__copied = { text: event.clipboardData?.getData("text/plain") ?? "", prevented: event.defaultPrevented };
      });
    });
    const id = await page.evaluate(() => {
      const card = [...document.querySelectorAll<HTMLElement>("#map-container .node-card[data-id]")].find(each => {
        const box = each.getBoundingClientRect();
        return box.top > 60 && box.left > 0 && box.right < innerWidth && box.bottom < innerHeight - 60;
      });
      card?.setAttribute("data-copy-probe", "");
      return card?.dataset.id ?? null;
    });
    expect(id, "a card in the window").not.toBeNull();
    const box = (await page.locator("[data-copy-probe]").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 12);
    await page.keyboard.press("Control+C");
    const copied = await page.evaluate(() => (window as unknown as { __copied?: { text: string; prevented: boolean } }).__copied ?? null);
    expect(copied).toEqual({ text: id, prevented: true });
    await expect(page.locator(".copied-sign")).toContainText(id!);
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
});

/** `types.ts` pinned in 3D, in this layout (default wrappers draw directory bubbles alongside file spheres). */
const spatialPicture = (layout: "structure" | "flow"): string => `/?s=${linkCode({
  start: "room",
  room: layout,
  subject: "packages/explorer/src/shared/types.ts",
  held: ["packages/explorer/src/shared/types.ts"]
} as LinkAsk)}`;

async function openSpatial(page: Page, layout: "structure" | "flow"): Promise<void> {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await observeGraph(page);
  await page.goto(spatialPicture(layout));
  await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /.*/, { timeout: 120_000 });
  await page.mouse.move(2, 2);
  await page.mouse.move(4, 4);
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
}

/** A point on the canvas where the page's own picker gives the first drawn sphere that `wanted` accepts, and its id. */
async function sphereAt(page: Page, wanted: (id: string) => boolean): Promise<{ id: string; x: number; y: number }> {
  for (const node of await renderedNodes(page)) {
    if (!wanted(node.id) || node.opacity <= 0) continue;
    const r = Math.max(1, node.screenRadius);
    const tries = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].map(([dx, dy]) => ({ x: node.x + dx * r, y: node.y + dy * r }));
    const rays = await rayAt(page, tries);
    const at = rays.findIndex(ray => ray.canvas && ray.pick === node.id);
    if (at >= 0) return { id: node.id, ...tries[at] };
  }
  throw new Error("no such sphere stands under the pointer anywhere");
}

/**
 * A sphere or a bubble on the 3D canvas has no element of its own (2026-12-02): while the pointer rests on one, the canvas
 * carries the marks its name would, so Ctrl+C copies a file's path and a bubble's directory as its name does.
 */
for (const layout of ["structure", "flow"] as const) {
  test(`in 3D ${layout}, Ctrl+C with the pointer on a sphere copies its file's path, and on a bubble its directory`, async ({ page }) => {
    test.setTimeout(240_000);
    await openSpatial(page, layout);
    const file = await sphereAt(page, id => !id.startsWith("directory:") && !id.startsWith("shell:") && !id.startsWith("related:"));
    expect(await copyAt(page, file), `the sphere of ${file.id}`).toBe(file.id);
    await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
    const bubble = await sphereAt(page, id => id.startsWith(layout === "structure" ? "directory:" : "shell:"));
    const directory = bubble.id.slice(bubble.id.indexOf(":") + 1);
    expect(await copyAt(page, bubble), `the bubble ${bubble.id}`).toBe(directory || ".");
  });
}

test("in 3D, Ctrl+C with the pointer on a popped directory's name copies its directory", async ({ page }) => {
  test.setTimeout(240_000);
  await openSpatial(page, "flow");
  const shell = await sphereAt(page, id => id.startsWith("shell:"));
  await page.mouse.move(shell.x, shell.y);
  await page.mouse.down();
  await page.mouse.up();
  const chip = page.locator("button.force-graph-label[data-directory]");
  await expect(chip.first()).toBeAttached({ timeout: 60_000 });
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /.*/, { timeout: 120_000 });
  await page.evaluate(text => navigator.clipboard.writeText(text), SENTINEL);
  const pointed = await pointAt(page, "button.force-graph-label[data-directory]");
  expect(pointed.directory, "a chip stands in the window").not.toBeNull();
  expect(await copyAt(page, pointed)).toBe(pointed.directory || ".");
});
