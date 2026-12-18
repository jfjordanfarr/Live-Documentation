import { expect, test, type Locator, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { openTuning } from "./shell-nav";
import { AT_READING_SIZE, localMapSettled, panIntoView } from "./still-picture";

/**
 * The fixed-slot card composition of the November 5 comparison, behind the Card Text tuning switch: a card's box
 * depends on the file's structure alone, never on what is read or on zoom. The Purpose and every described symbol
 * have a two-line slot cut with an ellipsis in the ordinary type; a tap or Enter on a name opens the full text in
 * the reader dialog. Books save exact open/fold choices while leaving each slot's space allotted; the ladder hides
 * prose below reading scale without changing those choices. A name's reader action changes no reading choice.
 * The growing composition keeps its own spec in card-reading.spec.ts.
 */
const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const pathfind = "packages/engine/src/live-docs/pathfind.ts";
const readingState = "packages/explorer/src/client/reading-state.ts";
const url = (state: LinkAsk): string => `/?s=${linkCode({ start: "cards", ...state })}`;
const state = (page: Page) => linkOf(page);
const card = (page: Page, id: string) => page.locator(`.node-card[data-id="${id}"]`);

/** Every card's box in the map's own pixels, which no zoom changes. */
const layoutBoxes = (page: Page) => page.locator(".node-card").evaluateAll(elements => elements.map(element => ({
  id: (element as HTMLElement).dataset.id!, width: (element as HTMLElement).offsetWidth, height: (element as HTMLElement).offsetHeight
})).sort((a, b) => a.id.localeCompare(b.id)));
const geometry = (page: Page) => page.locator(".node-card").evaluateAll(elements => elements.map(element => {
  const rect = element.getBoundingClientRect();
  return { id: (element as HTMLElement).dataset.id!, box: [rect.x, rect.y, rect.width, rect.height] };
}));
type Picture = Awaited<ReturnType<typeof geometry>>;
function samePicture(before: Picture, after: Picture): void {
  expect(after.map(item => item.id).sort()).toEqual(before.map(item => item.id).sort());
  for (const item of before) {
    const next = after.find(other => other.id === item.id)!;
    item.box.forEach((value, index) => expect(Math.abs(value - next.box[index]), item.id).toBeLessThan(0.1));
  }
}

/** Wait for the camera and the picture together. */
async function still(page: Page, timeout = 30_000): Promise<void> {
  await localMapSettled(page, timeout);
  await page.evaluate(async () => {
    let previous = "", since = performance.now();
    const deadline = since + 5000;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      const picture = [...document.querySelectorAll(".node-card")].map(element => {
        const rect = element.getBoundingClientRect();
        return [rect.x, rect.y, rect.width, rect.height];
      });
      const value = JSON.stringify(picture);
      if (value !== previous) { previous = value; since = performance.now(); }
      if (performance.now() - since > 150) return;
    }
    throw new Error("The picture did not settle");
  });
}

/** Exercise the actual visible hit target without locator scrolling or camera assistance. */
async function pointAt(page: Page, target: Locator, click = false): Promise<void> {
  const point = await target.evaluate(element => {
    const box = element.getBoundingClientRect(), p = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const frame = document.querySelector("#view-map")!.getBoundingClientRect();
    const hit = document.elementFromPoint(p.x, p.y);
    return { ...p, reachable: p.x >= frame.left && p.x <= frame.right && p.y >= frame.top && p.y <= frame.bottom && !!hit && element.contains(hit) };
  });
  expect(point.reachable, "the requested map control is in clear, reachable space").toBe(true);
  await page.mouse.move(point.x, point.y);
  if (click) await page.mouse.click(point.x, point.y);
}

/** The number of lines a prose box shows, and whether it holds more than it shows. */
const proseLines = (prose: Locator) => prose.evaluate(element => ({
  shown: Math.round(element.clientHeight / parseFloat(getComputedStyle(element).lineHeight)),
  clipped: element.scrollHeight > element.clientHeight + 1
}));

test.use({ viewport: { width: 1440, height: 960 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
});

/** Every visible symbol row's, label's and slot's heights, in the map's own pixels: the allotment each symbol gets. */
const allotments = (card: Locator) => card.locator(".symbol-row:not(.internals-row)").evaluateAll(rows => rows
  .filter(row => (row as HTMLElement).getClientRects().length)
  .map(row => ({
    symbol: (row as HTMLElement).dataset.symbol!,
    row: (row as HTMLElement).offsetHeight,
    label: row.querySelector<HTMLElement>(".symbol-label-wrapper")!.offsetHeight,
    slot: row.querySelector<HTMLElement>(".local-reading-slot")?.offsetHeight ?? null,
    prose: row.querySelector<HTMLElement>(".local-reading-prose")?.offsetHeight ?? null
  })));

test("fixed slots keep the ordinary drawing, give every described symbol the same allotment and an undescribed one a short row, and no tap or zoom changes a box", async ({ page }) => {
  await page.goto(url({ subject: payment }));
  const subject = card(page, payment);
  await subject.waitFor();
  await still(page);
  await page.mouse.move(280, 55);
  await expect(subject).toHaveClass(/local-slot-card/u);
  await expect(subject).not.toHaveClass(/local-reading-card/u);
  await expect(subject.locator(".local-file-read")).toHaveCount(0);
  await expect(subject.locator(".local-symbol-read")).toHaveCount(0);
  // Described symbols offer description toggles inside their More menu; undescribed symbols omit it.
  await pointAt(page, subject.locator('.symbol-row[data-symbol="PaymentService"] .local-symbol-more'), true);
  await expect(page.getByRole("menu").getByRole("menuitem", { name: "Hide description", exact: true })).toHaveCount(1);
  await page.keyboard.press("Escape");
  for (const undescribedSymbol of ["Get", "Post"]) {
    await pointAt(page, subject.locator(`.symbol-row[data-symbol="${undescribedSymbol}"] .local-symbol-more`), true);
    await expect(page.getByRole("menu").getByRole("menuitem", { name: /^(Hide|Show) description$/u })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await expect(subject.locator(".local-reading-counts")).toBeHidden();
  // A described symbol has its slot, two lines by default; Get and Post have facts but no prose, so since 2026-11-13
  // (the owner: "symbols with no description shown to occupy less vertical space on their row") their rows are short,
  // with no slot, each as tall as the other.
  const purpose = subject.locator(".local-reading-purpose .local-reading-prose");
  await expect(purpose).toBeVisible();
  const row = subject.locator('.symbol-row[data-symbol="PaymentService"]');
  await expect(row.locator(".local-reading-slot")).toBeVisible();
  await expect(row.locator(".local-reading-types")).toBeHidden();
  await expect(subject.locator('.symbol-row[data-symbol="Get"] .local-reading-slot')).toBeHidden();
  const rows = await allotments(subject);
  expect(rows.map(item => item.symbol)).toEqual(["PaymentService", "Get", "Post"]);
  expect(new Set(rows.map(item => item.label)).size, "one label height").toBe(1);
  const [described, ...undescribed] = rows;
  expect(described.prose, "two lines of 17 px").toBe(34);
  expect(undescribed.map(item => item.slot), "no slot").toEqual([0, 0]);
  expect(new Set(undescribed.map(item => item.row)).size, "one short row's height").toBe(1);
  expect(undescribed[0].row, "a short row").toBeLessThan(described.row);
  expect(await proseLines(purpose)).toEqual({ shown: 2, clipped: true });
  // Since 2026-12-18 the 248 px card floor and 13 px symbol labels widen PaymentService.cs enough that its 111-char
  // service description fits cleanly in two lines (34 px), while the longer file purpose above stays clipped at 2 lines.
  expect(await proseLines(row.locator(".local-reading-prose"))).toEqual({ shown: 2, clipped: false });
  const name = row.locator(".symbol-label");
  expect(await name.getAttribute("aria-expanded")).toBeNull();
  const before = await geometry(page), layout = await layoutBoxes(page);
  // Hover draws nothing and moves nothing.
  await pointAt(page, name);
  await page.waitForTimeout(400);
  samePicture(before, await geometry(page));
  // A tap opens the full text in the reader dialog, moves nothing and saves no reading choice.
  await pointAt(page, name, true);
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/reading-dialog/u);
  await expect(reader).toHaveClass(/visible/u);
  await expect(reader).toContainText("Posting goes through a stored procedure");
  await still(page);
  samePicture(before, await geometry(page));
  expect(state(page).described ?? []).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(reader).not.toHaveClass(/visible/u);
  // Two presses out (k ≈ 0.69, staying above the 0.62 schematic LOD threshold that hides inline prose) with Pure-GPU zoom
  // keeps descriptions and card boxes invariant; a tap still opens the reader cleanly.
  for (let press = 0; press < 2; press += 1) await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  await still(page);
  await expect(subject.locator(".local-reading-purpose")).toBeVisible();
  expect(await layoutBoxes(page)).toEqual(layout);
  const overview = await geometry(page);
  await pointAt(page, name, true);
  await expect(reader).toHaveClass(/visible/u);
  await still(page);
  samePicture(overview, await geometry(page));
  expect(await layoutBoxes(page)).toEqual(layout);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await still(page);
  await expect(subject.locator(".local-reading-purpose")).toBeVisible();
  samePicture(before, await geometry(page));
});

test("a long description is cut with an ellipsis and the file's name opens the whole file in the reader", async ({ page }) => {
  await page.goto(url({ held: [rowAddress(pathfind, "Walk"), rowAddress(pathfind, "walk")] }));
  // The scan is asked for again, by a request of the test's own: the body of the page's own response can be gone from
  // the browser's inspector by the time it is read ("evicted from inspector cache", the gate of 2026-12-16).
  const { graph } = await (await page.request.get("/explorer-data.json")).json() as StaticExplorerData;
  const description = graph.files[pathfind].description?.trim() ?? "";
  expect(description, `the scan has a file description for ${pathfind}`).not.toBe("");
  const subject = card(page, pathfind);
  await subject.waitFor();
  await still(page);
  const walk = subject.locator('.symbol-row[data-symbol="walk (function)"] .local-reading-prose');
  expect(await proseLines(walk)).toEqual({ shown: 2, clipped: true });
  expect(await walk.evaluate(element => getComputedStyle(element).webkitLineClamp)).toBe("2");
  // Every described row fits its natural text height up to the 2-line (34 px) slot cap without empty wasted lines.
  const rows = await allotments(subject);
  expect(rows.length).toBeGreaterThan(3);
  for (const item of rows) {
    if (item.prose !== null) {
      expect(item.prose, `${item.symbol} prose fits within 2 lines`).toBeGreaterThan(0);
      expect(item.prose, `${item.symbol} prose capped at 34 px`).toBeLessThanOrEqual(34);
    }
  }
  expect(new Set(rows.map(item => item.label)).size).toBe(1);
  await expect(subject.locator(".local-reading-full:visible")).toHaveCount(0);
  const before = await geometry(page);
  await pointAt(page, subject.locator(".local-file-name"), true);
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/reading-dialog/u);
  const title = reader.locator("#detail-title");
  await expect(title).toHaveAttribute("data-copy-file", pathfind);
  await expect(title).not.toHaveAttribute("data-copy-symbol");
  await expect(reader.locator('[data-reader-section="description"]')).toHaveText(`Description ${description}`, { useInnerText: true });
  await still(page);
  samePicture(before, await geometry(page));
  expect(state(page).described ?? []).toEqual([]);
});

test("Enter on a described name opens the reader, and the Tuning switch moves between the compositions at once", async ({ page }) => {
  await page.goto(url({ subject: payment }));
  const subject = card(page, payment);
  await subject.waitFor();
  await still(page);
  const name = subject.locator('.symbol-row[data-symbol="PaymentService"] .symbol-label');
  await name.focus();
  await page.keyboard.press("Enter");
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/reading-dialog/u);
  await expect(reader).toContainText("Posting goes through a stored procedure");
  await page.keyboard.press("Escape");
  await expect(reader).not.toHaveClass(/visible/u);
  await expect(page.locator("#tuning-card-text")).toHaveCount(0);
  await expect(subject.locator(".local-file-read")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(subject.locator(".local-reading-purpose.local-reading-slot")).toBeVisible();
  await expect(subject).not.toHaveClass(/local-reading-card/u);
});

test("Slot Lines sets every described symbol's allotment at once, an undescribed one's short row stays, and the card's box follows", async ({ page }) => {
  await page.goto(url({ subject: payment }));
  const subject = card(page, payment);
  await subject.waitFor();
  await still(page);
  const two = (await layoutBoxes(page)).find(item => item.id === payment)!;
  // PaymentService is described; Get and Post are not, and have short rows whatever Slot Lines says (2026-11-13).
  const described = (rows: Awaited<ReturnType<typeof allotments>>) => rows.filter(item => item.symbol === "PaymentService");
  const undescribed = (rows: Awaited<ReturnType<typeof allotments>>) => rows.filter(item => item.symbol !== "PaymentService");
  const first = await allotments(subject);
  expect(described(first).every(item => item.prose === 34)).toBe(true);
  const shortRow = undescribed(first)[0].row;
  await openTuning(page);
  const section = page.locator("details.tuning-subsection").filter({ hasText: "2D Layout" });
  if (!await section.evaluate(details => (details as HTMLDetailsElement).open)) await section.locator("summary").click();
  const slider = page.locator("#tuning-slot-lines");
  await expect(slider).toHaveValue("2");
  for (const [lines, prose] of [[3, 51], [1, 17]] as const) {
    await slider.evaluate((input, value) => {
      (input as HTMLInputElement).value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, lines);
    await expect(page.locator("#tuning-slot-lines-value")).toHaveText(String(lines));
    await still(page);
    const rows = await allotments(subject);
    // PaymentService's description fits in two lines (34 px) at the widened card width, and inline prose slots cap rather
    // than pad short text with blank lines (reading.css), so it stays 34 px at 3 lines and clips to 17 px at 1 line while
    // the longer file purpose below expands to the full 51 px allotment.
    expect(described(rows).every(item => item.prose === Math.min(prose, 34)), `${lines} lines cap (natural 34 px)`).toBe(true);
    expect(undescribed(rows).map(item => item.row), "the short rows stay").toEqual([shortRow, shortRow]);
    expect(await subject.locator(".local-reading-purpose .local-reading-prose").evaluate(element => element.clientHeight)).toBe(prose);
    const box = (await layoutBoxes(page)).find(item => item.id === payment)!;
    expect(Math.sign(box.height - two.height)).toBe(Math.sign(lines - 2));
    expect(box.width).toBe(two.width);
  }
});

/**
 * Since 2026-11-13 a folded description's row is short (the owner: "symbols with no description shown to occupy less
 * vertical space on their row"): a More-menu fold or restore changes the card's box, a deliberate act; the zoom changes none.
 */
test("More-menu description actions compose all, none and one description, folding rows short and restoring them, while zoom keeps boxes and intent invariant", async ({ page }) => {
  await page.goto(url({ subject: readingState, held: [readingState] }));
  const subject = card(page, readingState), more = subject.locator(".local-file-more");
  const row = subject.locator('.symbol-row[data-symbol="descriptionIsOpen"]');
  const symbolMore = row.locator(".local-symbol-more"), description = row.locator(".local-reading-slot");
  const prose = subject.locator(".local-reading-slot:has(.local-reading-prose:not(:empty))");
  const chooseAction = async (trigger: Locator, label: "Hide description" | "Show description"): Promise<void> => {
    await pointAt(page, trigger, true);
    await page.getByRole("menu").getByRole("menuitem", { name: label, exact: true }).click();
    await still(page);
  };
  await subject.waitFor();
  await still(page);
  const all = await prose.count(), layout = await layoutBoxes(page);
  expect(all).toBeGreaterThan(2);
  await expect(prose.filter({ visible: true })).toHaveCount(all);

  const height = (boxes: Awaited<ReturnType<typeof layoutBoxes>>): number => boxes.find(item => item.id === readingState)!.height;
  const shortRows = () => subject.locator(".symbol-row.local-row-short");
  const described = await subject.locator(".symbol-row:not(.internals-row):not(.local-row-short)").count();
  await chooseAction(more, "Hide description");
  await expect(prose.filter({ visible: true })).toHaveCount(0);
  const folded = await layoutBoxes(page);
  expect(height(folded), "every row folded short").toBeLessThan(height(layout));
  await expect(subject.locator(".symbol-row:not(.internals-row):not(.local-row-short)")).toHaveCount(0);
  expect(state(page)).toMatchObject({ pins: [readingState], described: [{ of: readingState, open: false }] });

  await chooseAction(symbolMore, "Show description");
  await expect(prose.filter({ visible: true })).toHaveCount(1);
  await expect(description).toBeVisible();
  const one = await layoutBoxes(page);
  expect(height(one), "one row restored").toBeGreaterThan(height(folded));
  await expect(row).not.toHaveClass(/local-row-short/u);
  const subset = [{ of: readingState, open: false }, { of: rowAddress(readingState, "descriptionIsOpen"), open: true }];
  expect(state(page)).toMatchObject({ pins: [readingState], described: subset });

  // Pure-GPU zoom keeps both reading intent and every card box invariant across zoom out and zoom in.
  for (let press = 0; press < 3; press += 1) await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  await still(page);
  await expect(description).toBeVisible();
  expect(state(page).described).toEqual(subset);
  expect(await layoutBoxes(page)).toEqual(one);

  await page.getByRole("button", { name: "Zoom In", exact: true }).click();
  await still(page);
  await expect(description).toBeVisible();
  expect(state(page).described).toEqual(subset);
  expect(await layoutBoxes(page)).toEqual(one);
  await page.getByRole("button", { name: "Zoom In", exact: true }).click();
  await still(page);

  // A whole-card action replaces individual overrides; an individual fold then wins over that whole-card choice.
  await chooseAction(more, "Show description");
  expect(state(page).described).toEqual([{ of: readingState, open: true }]);
  await expect(prose.filter({ visible: true })).toHaveCount(all);
  await chooseAction(symbolMore, "Hide description");
  await expect(description).toBeHidden();
  await expect(prose.filter({ visible: true })).toHaveCount(all - 1);
  expect(state(page).described).toEqual([{ of: readingState, open: true }, { of: rowAddress(readingState, "descriptionIsOpen"), open: false }]);
  await expect(shortRows()).toHaveCount(await subject.locator(".symbol-row:not(.internals-row)").count() - described + 1);
  await expect(row).toHaveClass(/local-row-short/u);
});

for (const composition of [
  { name: "none", choices: [{ of: readingState, open: false }], purpose: false, symbol: false },
  { name: "one description", choices: [{ of: readingState, open: false }, { of: rowAddress(readingState, "descriptionIsOpen"), open: true }], purpose: false, symbol: true },
  { name: "an explicit symbol fold in an open card", choices: [{ of: readingState, open: true }, { of: rowAddress(readingState, "descriptionIsOpen"), open: false }], purpose: true, symbol: false }
]) test(`${composition.name} survives a fresh shared visit, reload and Back without description toggles becoming navigation entries`, async ({ page, browser }) => {
  // Keep a preceding place so that a second Back can prove reading choices did not add their own history entries.
  await page.goto(url({ subject: payment }));
  await card(page, payment).waitFor();
  await page.goto(url({ subject: readingState, held: [readingState] }));
  const subject = card(page, readingState);
  await subject.waitFor();
  await still(page);
  const more = subject.locator(".local-file-more"), row = subject.locator('.symbol-row[data-symbol="descriptionIsOpen"]');
  const chooseAction = async (trigger: Locator, label: "Hide description" | "Show description"): Promise<void> => {
    await pointAt(page, trigger, true);
    await page.getByRole("menu").getByRole("menuitem", { name: label, exact: true }).click();
    await still(page);
  };
  if (composition.name !== "an explicit symbol fold in an open card") {
    await chooseAction(more, "Hide description");
  } else {
    await chooseAction(more, "Hide description");
    await chooseAction(more, "Show description");
  }
  if (composition.name !== "none") {
    await chooseAction(row.locator(".local-symbol-more"), composition.symbol ? "Show description" : "Hide description");
  }
  expect(state(page).described).toEqual(composition.choices);
  const shared = page.url();
  const assertComposition = async (target: Page): Promise<void> => {
    const shown = card(target, readingState);
    await shown.waitFor();
    await expect(shown.locator(".local-reading-purpose"))[composition.purpose ? "toBeVisible" : "toBeHidden"]();
    await expect(shown.locator('.symbol-row[data-symbol="descriptionIsOpen"] .local-reading-slot'))[composition.symbol ? "toBeVisible" : "toBeHidden"]();
    expect(state(target).described).toEqual(composition.choices);
  };
  await page.reload();
  await subject.waitFor();
  await still(page);
  await assertComposition(page);
  const recipient = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  try {
    const other = await recipient.newPage();
    await other.goto(shared);
    await assertComposition(other);
  } finally { await recipient.close(); }

  await pointAt(page, row.locator(".symbol-label"), true);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  await assertComposition(page);
  await page.goBack();
  await expect(card(page, payment)).toBeVisible();
  expect(state(page).subject).toBe(payment);
  await page.goForward();
  await assertComposition(page);
});

test("exact symbol arrivals reveal their heading, while refreshing the same target preserves an intentional scroll", async ({ page }) => {
  // Two pictures of this repository's own path finder come to rest in this case, the arrival's and the pin's, and
  // each grows with the files that use it: at the gate of 2026-12-16, after that file gained users, the second had
  // not come to rest when the default thirty seconds ran out. The case has ninety. A picture that is still not at
  // rest then is a fault of the page, not of the wait.
  test.setTimeout(90_000);
  await page.goto(url({ subject: pathfind }));
  const subject = card(page, pathfind);
  await subject.waitFor();
  await still(page);
  const reachability = subject.locator('.symbol-row[data-symbol="reachability (function)"] .symbol-label');
  await panIntoView(page, reachability);
  await pointAt(page, reachability, true);
  const reader = page.locator("#detail-panel"), body = page.locator("#detail-body");
  const atHeading = async (symbol: string): Promise<void> => {
    const entry = body.locator("[data-reader-symbol].is-inspected");
    const heading = entry.locator("a.reader-symbol-name");
    await expect(reader).toHaveClass(/visible/u);
    await expect(entry).toHaveAttribute("aria-current", "true");
    await expect(heading).toHaveText(symbol);
    await expect(heading).toBeInViewport({ ratio: 1 });
    // A short document may reach its end before the entry can reach the visible top (directly below sticky `.reader-jumps`).
    await expect.poll(() => entry.evaluate(element => {
      const reader = document.querySelector<HTMLElement>("#detail-body")!;
      const jumps = reader.querySelector<HTMLElement>(".reader-jumps:not([hidden])");
      const visibleTop = jumps ? jumps.getBoundingClientRect().bottom : reader.getBoundingClientRect().top;
      const top = Math.max(0, element.getBoundingClientRect().top - visibleTop + reader.scrollTop);
      return Math.abs(reader.scrollTop - Math.min(top, reader.scrollHeight - reader.clientHeight));
    })).toBeLessThan(2);
    expect(await heading.evaluate(element => {
      const reader = document.querySelector<HTMLElement>("#detail-body")!;
      const jumps = reader.querySelector<HTMLElement>(".reader-jumps:not([hidden])");
      const visibleTop = jumps ? jumps.getBoundingClientRect().bottom : reader.getBoundingClientRect().top;
      return element.getBoundingClientRect().top - visibleTop;
    }), `${symbol} heading stands below sticky section jumps`).toBeGreaterThanOrEqual(-1);
  };
  await atHeading("reachability (function)");
  await body.evaluate(element => { element.scrollTop = 200; });
  const scroll = await body.evaluate(element => element.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await reader.getByRole("button", { name: "Pin symbol", exact: true }).click();
  await expect(reader.getByRole("button", { name: "Unpin symbol", exact: true })).toBeVisible();
  // The modal reading dialog intentionally pauses background 2D worker refinement until closed (`branch-renderer.ts`);
  // confirm the pin persisted and the reader kept the intentional scroll position across animation frames.
  await expect.poll(() => state(page).pins).toContain(rowAddress(pathfind, "reachability"));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await body.evaluate(element => element.scrollTop)).toBe(scroll);
  const pins = state(page).pins;

  // Navigating to another symbol inside Public Symbols highlights and reveals it cleanly without moving pins.
  await body.locator('[data-reader-symbol="Walk (interface)"] a.reader-symbol-name').click();
  await atHeading("Walk (interface)");
  expect(state(page).pins).toEqual(pins);
  await page.keyboard.press("Escape");
  await expect(reader).not.toHaveClass(/visible/u);
  await still(page);
  const walk = subject.locator('.symbol-row[data-symbol="walk (function)"] .symbol-label');
  await panIntoView(page, walk);
  await pointAt(page, walk, true);
  await atHeading("walk (function)");
  expect(state(page).pins).toEqual(pins);
  await page.goBack();
  await expect(reader).not.toHaveClass(/visible/u);
  await page.goForward();
  await atHeading("walk (function)");

  const context = "PaymentService/Data/PaymentsContext.cs";
  // PaymentsContext (constructor) is unconnected, so expand its card's folded unconnected rows before clicking it.
  await page.goto(`/samples/estate${url({ subject: context, settings: { localMap: { ...AT_READING_SIZE } } })}`);
  await card(page, context).waitFor();
  await still(page);
  const expand = card(page, context).locator(":scope > button.local-disclosure[data-symbol-disclosure]");
  if (await expand.count()) {
    await expand.evaluate(el => (el as HTMLElement).click());
    await still(page);
  }
  const constructor = card(page, context).locator('.symbol-row[data-symbol="PaymentsContext (constructor)"] .symbol-label');
  await panIntoView(page, constructor);
  await pointAt(page, constructor, true);
  await atHeading("PaymentsContext (constructor)");
  await body.locator('[data-reader-symbol="PaymentsContext (class)"] a.reader-symbol-name').click();
  await atHeading("PaymentsContext (class)");
});

test("unannotated slot cards omit the empty Purpose block and redundant directory footer while keeping two-line file names whole at connections look", async ({ page }) => {
  const estateContext = "PaymentService/Data/PaymentsContext.cs";
  const estateModel = "PaymentService/Data/Payment.cs";
  await page.goto(`/samples/estate${url({ subject: estateContext, held: [estateContext, estateModel] })}`);
  const contextCard = card(page, estateContext);
  const modelCard = card(page, estateModel);
  await contextCard.waitFor();
  await modelCard.waitFor();
  await still(page);
  // B1: No empty .local-reading-purpose box or orphaned divider border on unannotated files.
  await expect(contextCard.locator(".local-reading-purpose")).toHaveCount(0);
  await expect(modelCard.locator(".local-reading-purpose")).toHaveCount(0);
  // B2: Redundant italic .node-directory footer is hidden on every slot card.
  await expect(contextCard.locator(".node-directory")).toBeHidden();
  await expect(modelCard.locator(".node-directory")).toBeHidden();
  // Short 1-line unannotated filename reserves zero extra --head-gap.
  expect(await modelCard.evaluate(el => el.style.getPropertyValue("--head-gap"))).toBe("");
  // Zoom out: unannotated PaymentsContext.cs stays whole and unclipped inside its card header.
  for (let press = 0; press < 3; press += 1) await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  await still(page);
  await expect(contextCard.locator(".local-file-name-text")).toHaveText("PaymentsContext.cs");
});
