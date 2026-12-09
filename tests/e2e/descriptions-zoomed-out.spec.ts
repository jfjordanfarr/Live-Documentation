import { expect, test, type Browser, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { overlapsAmong, textBoxes } from "./design-audit";
import { AT_READING_SIZE, LOCAL_MAP, localMapSettled } from "./still-picture";

/**
 * The Descriptions Zoomed Out trial (2026-11-13): with "First line, where the name leaves room", the connections look
 * keeps the first line of a description shown at reading size under a name that takes one line there, held at the
 * look's size and cut with an ellipsis; a name on two lines keeps its room, no box changes, the overview look is as it
 * was, and nothing collides. Under this machine's font lines and Segoe UI's.
 *
 * And the two forms the owner asked to see (2026-11-15: "the only reason it doesn't look quite as good in these
 * screenshots is because the symbol name itself is willing to wrap onto a new line"): with "First line always", every
 * described row keeps its line and its name holds to one, cut at its end or in its middle at a seam where it does not
 * fit (since 2026-11-16 its end kept behind a leading ellipsis where its first and last pieces do not fit together), the
 * whole name still the row's text, label and tooltip; a row whose description is folded keeps its lines; the
 * file's own line stands under its name where its Purpose is on and the header holds it; and no box and no row's place
 * moves between Hidden and any value.
 */

const SEGOE_LINES = ["400", "700"].map(weight => `@font-face { font-family: "Segoe UI"; font-weight: ${weight}; src: local("DejaVu Sans${weight === "700" ? " Bold" : ""}"); ascent-override: 107.9%; descent-override: 25.1%; line-gap-override: 0%; }`).join(" ");
const SUBJECT = "packages/engine/src/tooling/leaveOutModel.ts";

async function still(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await localMapSettled(page);
  await page.waitForTimeout(500);
}

/**
 * The subject with some of its reading choices made, its Purpose folded or some symbols' descriptions folded.
 */
const withReading = (reading: { nodeId: string; symbol?: string; open: boolean }[]): string =>
  `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: SUBJECT, reading })}`;

async function visit(browser: Browser, lines: "fallback" | "segoe", presses: number, address = `/?view=local&node=${SUBJECT}`) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  if (lines === "segoe") await context.addInitScript(css => {
    const add = (): void => { const style = document.createElement("style"); style.textContent = css; document.documentElement.appendChild(style); };
    if (document.documentElement) add(); else document.addEventListener("readystatechange", add, { once: true });
  }, SEGOE_LINES);
  const page = await context.newPage();
  await page.goto(address);
  await page.locator(`.node-card[data-id="${SUBJECT}"]`).waitFor({ timeout: 60_000 });
  await still(page);
  // Reveal unconnected symbols so every symbol of the card is studied.
  const expand = page.locator(`.node-card[data-id="${SUBJECT}"] > button.local-disclosure[data-symbol-disclosure]`);
  if (await expand.count()) {
    await expand.evaluate(el => (el as HTMLElement).click());
    await still(page);
  }
  for (let press = 0; press < presses; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await still(page);
  }
  await page.mouse.move(5, 895);
  return { context, page };
}

/** The subject card's box and, for each of its rows, its name's drawn top, its kept line's text if drawn, and its lines. */
async function reading(page: Page) {
  return page.evaluate(subject => {
    const card = document.querySelector<HTMLElement>(`.node-card[data-id="${subject}"]`)!;
    const box = card.getBoundingClientRect();
    const rows = [...card.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row)")].filter(row => row.offsetParent !== null || row.getClientRects().length).map(row => {
      const name = row.querySelector<HTMLElement>(".symbol-label-text")!.getBoundingClientRect();
      const kept = row.querySelector<HTMLElement>(".local-row-kept");
      const drawn = kept && getComputedStyle(kept).display !== "none" ? kept : null;
      const keptRect = drawn?.getBoundingClientRect();
      return {
        symbol: row.dataset.symbol ?? "",
        nameTop: Number(name.top.toFixed(1)),
        nameHeight: name.height,
        lines: Number(getComputedStyle(row).getPropertyValue("--row-lines-connections")) || 1,
        described: !row.classList.contains("local-row-short") && !!kept?.textContent,
        kept: drawn ? { text: drawn.textContent ?? "", top: keptRect!.top, bottom: keptRect!.bottom, height: keptRect!.height, cut: drawn.scrollWidth > drawn.clientWidth + 1, nameBottom: name.bottom } : null
      };
    });
    return { box: [box.x, box.y, box.width, box.height].map(value => Number(value.toFixed(1))), rows };
  }, SUBJECT);
}

for (const lines of ["fallback", "segoe"] as const) {
  test(`three presses out a described name on one line keeps its description's first line, and nothing collides (${lines})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const on = await visit(browser, lines, 3);
    await expect(on.page.locator("#tuning-descriptions-zoomed-out")).toHaveCount(0);
    await expect(on.page.locator("#map-container")).toHaveAttribute("data-lod", "far");
    const after = await reading(on.page);
    const kept = after.rows.filter(row => row.kept);
    expect(kept.length).toBeGreaterThan(0);
    for (const row of after.rows) {
      // Only a described row whose name takes one line keeps a line, and every such row does where the card holds it.
      if (row.kept) {
        expect(row.described, row.symbol).toBe(true);
        expect(row.lines, row.symbol).toBe(1);
        // Under its name, at the name's held size: a line as tall as the name's.
        expect(row.kept.top).toBeGreaterThanOrEqual(row.kept.nameBottom - 1);
        expect(row.kept.height).toBeGreaterThan(row.nameHeight * 0.9);
        expect(row.kept.text.length).toBeGreaterThan(10);
      } else if (row.lines > 1) expect(row.kept).toBeNull();
    }
    // Long descriptions are cut with an ellipsis rather than wrapped.
    expect(kept.some(row => row.kept!.cut)).toBe(true);
    // Nothing collides: the kept lines are read with the map's text.
    const boxes = await textBoxes(on.page, [...LOCAL_MAP.text, "#view-map .local-row-kept"]);
    expect(overlapsAmong(boxes)).toEqual([]);
    await on.context.close();
  });
}

test("the overview look draws no kept description lines", async ({ browser }) => {
  test.setTimeout(180_000);
  const on = await visit(browser, "fallback", 7);
  await expect(on.page.locator("#map-container")).toHaveAttribute("data-lod", "overview");
  const after = await reading(on.page);
  expect(after.rows.every(row => row.kept === null)).toBe(true);
  await on.context.close();
});

const fileLineOf = (page: Page) => page.evaluate(subject => {
  const card = document.querySelector<HTMLElement>(`.node-card[data-id="${subject}"]`)!;
  const element = card.querySelector<HTMLElement>(":scope > .local-file-kept");
  const drawn = element && getComputedStyle(element).display !== "none" ? element : null;
  const rect = drawn?.getBoundingClientRect();
  const heldName = card.querySelector<HTMLElement>(".local-file-name-held")!.getBoundingClientRect();
  const firstRow = card.querySelector<HTMLElement>(".symbol-row:not(.internals-row) .symbol-label-text")?.getBoundingClientRect();
  const keptRows = [...card.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row) .local-row-kept")]
    .filter(el => getComputedStyle(el).display !== "none").length;
  return {
    line: drawn ? { text: drawn.textContent ?? "", top: rect!.top, bottom: rect!.bottom, right: rect!.right, ellipsis: getComputedStyle(drawn).textOverflow } : null,
    nameBottom: heldName.bottom,
    firstRowTop: firstRow?.top ?? Infinity,
    cardRight: card.getBoundingClientRect().right,
    keptRows
  };
}, SUBJECT);

test("the file's own line stands under its name where its Purpose is on and the header holds it, and nowhere else", async ({ browser }) => {
  test.setTimeout(180_000);
  const on = await visit(browser, "segoe", 3);
  const file = await fileLineOf(on.page);
  expect(file.line).not.toBeNull();
  expect(file.line!.text.length).toBeGreaterThan(10);
  expect(file.line!.top, "under the file's name").toBeGreaterThanOrEqual(file.nameBottom - 1);
  expect(file.line!.bottom, "above the first row's name").toBeLessThanOrEqual(file.firstRowTop + 1);
  expect(file.line!.right, "inside the card").toBeLessThanOrEqual(file.cardRight);
  expect(file.line!.ellipsis).toBe("ellipsis");
  await on.context.close();
  // The file's book folded: its Purpose and its symbols' descriptions are folded with it, so this card keeps no line, the
  // file's or a row's; the cards beside it, their books on, keep theirs.
  const folded = await visit(browser, "segoe", 3, withReading([{ nodeId: SUBJECT, open: false }]));
  const without = await fileLineOf(folded.page);
  expect(without.line, "no line for a folded Purpose").toBeNull();
  expect(without.keptRows, "no row of a folded card keeps a line").toBe(0);
  const beside = `#map-container .node-card:not([data-id="${SUBJECT}"])`;
  expect(await folded.page.locator(`${beside}.local-file-kept-on`).count(), "the cards beside it keep their files' lines").toBeGreaterThan(0);
  expect(await folded.page.locator(`${beside} .symbol-row.local-row-kept-on`).count(), "and their rows' lines").toBeGreaterThan(0);
  await folded.context.close();
});
