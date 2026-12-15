import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { observeGraph } from "./force-graph-observation";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * A file no reader read is said to be unsupported wherever the 2D map and the search show it ("The map does not lie
 * ... what was unread, left out or hidden is said"), in the owner's word of 2026-12-03 (Turn 14), which keeps it apart
 * from a file left out. Its doc says it, as its archetype, `unsupported` (since 2026-12-04; the engine's rule of
 * extensions, `noReaderHandles`, answered each surface until then), and every surface takes it from there. Its card
 * says "Not supported yet" where a card of a file read that offers nothing says "No public symbols"; its search row
 * says "Unsupported" where a file read says its kind; each says on hover and to assistive technology which kind no
 * reader reads yet. A file that was read says neither. In 3D its sphere wears the palette's neutral and the key names it.
 *
 * Beyond its words the card stands back whole (the owner's choice of 2026-12-03 among three forms on trial that day):
 * its backing's edges and rims with it, its name and "Not supported yet" still read at 4.5 to 1.
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

/** Read by no reader: no extension, and no reader reads it by name; cited by AGENTS.md so its card is doc-backed. */
const UNSUPPORTED = ".nvmrc";
/** Read by the TypeScript parser. */
const READ = "eslint.config.js";
/** Partly-read C# file whose reader hit a parse error on line 12 while keeping its valid symbols and SQL link. */
const PARTLY_READ = "tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs";
/** What the unsupported file says of itself on hover. */
const REASON = `Live Documentation cannot read files named ${UNSUPPORTED} yet.`;
/** What the partly-read file says of itself on hover, in search, and in the detail panel. */
const PARTLY_READ_REASON = "Parse error on line 12: symbols and connections from unread lines may be missing.";

/** This repository's top level at reading size, with Show Unsupported Files as given (ticked unless said). */
async function landOnTheTopLevel(page: Page, showUnsupported = true): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  const filters = { ...DEFAULT_SNAPSHOT.filters, showUnsupported };
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([""]), filters })}`);
  await page.locator(`#map-container .node-card[data-id="${READ}"]`).waitFor();
  await localMapStill(page);
}

/**
 * How strongly an element is drawn: the product of its own and its ancestors' opacity and filter opacity, as the
 * browser composes them; 1 is full strength. A pseudo-element's own opacity counts when one is named.
 */
const strength = (page: Page, selector: string, pseudo?: "::before" | "::after") => page.evaluate(({ selector, pseudo }) => {
  const element = document.querySelector(selector);
  if (!element) return null;
  const own = (style: CSSStyleDeclaration): number => {
    const filtered = /opacity\(([\d.]+)(%?)\)/u.exec(style.filter);
    return Number(style.opacity) * (filtered ? Number(filtered[1]) / (filtered[2] ? 100 : 1) : 1);
  };
  let product = pseudo ? own(getComputedStyle(element, pseudo)) : 1;
  for (let at: Element | null = element; at; at = at.parentElement) product *= own(getComputedStyle(at));
  return product;
}, { selector, pseudo });

test("an unsupported card stands back whole, its documentation's edge with it, and its name and Not supported yet stay readable", async ({ page }) => {
  await landOnTheTopLevel(page);
  const card = `#map-container .node-card[data-id="${UNSUPPORTED}"]`, read = `#map-container .node-card[data-id="${READ}"]`;
  // Strength includes the enclosing view's entrance fade, outside the settled map.
  await expect(page.locator("#view-map")).toHaveCSS("opacity", "1");
  // The unsupported card is documented, as the read one beside it is: its edge recedes with it, and the read card's does not.
  await expect(page.locator(card)).toHaveClass(/doc-backed/u);
  expect(await strength(page, card, "::after")).toBeLessThanOrEqual(0.5);
  expect(await strength(page, read, "::after")).toBe(1);
  // Everything else on it: its description, its path, its controls.
  for (const part of [".node-path", ".local-reading-purpose", ".local-card-actions"]) {
    const drawn = await strength(page, `${card} ${part}`);
    if (drawn !== null) expect(drawn, part).toBeLessThanOrEqual(0.5);
    expect(await strength(page, `${read} ${part}`) ?? 1, `the read card's ${part}`).toBe(1);
  }
  // The name recedes less, so that it is still read at 4.5 to 1 against the card; Not supported yet is drawn whole.
  const name = await strength(page, `${card} .local-file-name-text`);
  expect(name).toBeLessThan(1);
  const said = await page.locator(`${card} .local-unsupported`).evaluate(element => {
    const card = element.closest<HTMLElement>(".node-card")!;
    // A colour mixed by the stylesheet computes as `color(srgb r g b / a)`, written here as the rgba the contrast reads.
    const rgb = (css: string): string => {
      const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/u.exec(css);
      return mixed ? `rgba(${Number(mixed[1]) * 255}, ${Number(mixed[2]) * 255}, ${Number(mixed[3]) * 255}, ${mixed[4] ?? 1})` : css;
    };
    const layers: string[] = [];
    for (let at: Element | null = card; at; at = at.parentElement) layers.unshift(rgb(getComputedStyle(at).backgroundColor));
    return { colour: rgb(getComputedStyle(element).color), name: rgb(getComputedStyle(card.querySelector(".local-file-name-text")!).color), layers };
  });
  expect(await strength(page, `${card} .local-unsupported`)).toBe(1);
  const behind = backdrop(said.layers);
  const nameColour = parseColour(said.name);
  expect(contrastRatio([nameColour[0], nameColour[1], nameColour[2], nameColour[3] * name!], behind), "the name").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  expect(contrastRatio(parseColour(said.colour), behind), "Not supported yet").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
});

test("an unsupported file's card says Not supported yet where a read file's says what it offers, and names the kind no reader reads", async ({ page }) => {
  await landOnTheTopLevel(page);
  const unsupported = page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`);
  await expect(unsupported).not.toContainText("No public symbols");
  const said = unsupported.locator(".local-unsupported");
  await expect(said).toHaveText("Not supported yet");
  await expect(said).toBeVisible();
  // Its explanation on hover and its name for assistive technology: which kind no reader reads yet.
  expect(await said.getAttribute("title")).toBe(REASON);
  expect(await said.getAttribute("aria-label")).toBe(`Not supported yet. ${REASON}`);
  // A file that was read says nothing of the kind.
  const read = page.locator(`#map-container .node-card[data-id="${READ}"]`);
  await expect(read).toBeVisible();
  await expect(read.locator(".local-unsupported")).toHaveCount(0);
  await expect(read).not.toContainText("Not supported yet");
});

test("an unsupported file's search row says Unsupported where a read file's says its kind", async ({ page }) => {
  await landOnTheTopLevel(page);
  await page.click("#search-subject");
  await page.keyboard.type(UNSUPPORTED);
  const unsupportedRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${UNSUPPORTED.replace(".", "\\.")}$`, "u") }) });
  await expect(unsupportedRow).toHaveCount(1);
  const badge = unsupportedRow.locator(".search-row-badge");
  await expect(badge).toHaveText("Unsupported");
  expect(await badge.getAttribute("title")).toBe(REASON);
  // The row's explanation for a screen reader, which reads the row the keyboard stands on.
  expect(await unsupportedRow.getAttribute("aria-description")).toBe(REASON);
  await page.fill("#search-subject", "");
  await page.keyboard.type(READ);
  const readRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${READ.replace(".", "\\.")}$`, "u") }) });
  await expect(readRow).toHaveCount(1);
  await expect(readRow.locator(".search-row-badge")).toHaveText("implementation");
  expect(await readRow.getAttribute("aria-description")).toBeNull();
});

test("a file its kind's reader found none of its own is unsupported by its doc, though a reader reads its extension", async ({ page }) => {
  // The designers sample's plain XML schema: the reader of typed DataSets read it and found none (2026-12-04).
  const schema = "tests/integration/programs/csharp/designers/Billing/Invoice.xsd";
  await landOnTheTopLevel(page);
  await page.click("#search-subject");
  await page.keyboard.type("Invoice.xsd");
  const row = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: schema }) });
  await expect(row).toHaveCount(1);
  await expect(row.locator(".search-row-badge")).toHaveText("Unsupported");
  expect(await row.getAttribute("aria-description")).toBe("Live Documentation cannot read this kind of .xsd file yet.");
});

test("the 3D key and spheres draw unsupported files as a hollow neutral outline, twin of 2D's hollow cell (2026-12-05)", async ({ page }) => {
  await observeGraph(page);
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "3d",
    spatialLayout: "flow",
    openDirectories: new Set([".github/workflows", "tests/integration/programs/csharp/designers/Billing"]),
    pinSet: { entries: [{ nodeId: UNSUPPORTED, symbol: "*" }, { nodeId: PARTLY_READ, symbol: "*" }, { nodeId: READ, symbol: "*" }] },
    retentionOrder: [".github/workflows/", "tests/integration/programs/csharp/designers/Billing/", UNSUPPORTED, PARTLY_READ, READ]
  })}`);
  const mark = page.locator("#spatial-legend .legend-mark", { has: page.locator(".legend-word", { hasText: /^Unsupported$/u }) });
  await expect(mark).toHaveCount(1, { timeout: 60_000 });
  const [sample, implementation] = await Promise.all([
    mark.locator(".spatial-legend-sample").evaluate(element => {
      const style = getComputedStyle(element), before = getComputedStyle(element, "::before");
      return {
        color: style.getPropertyValue("--legend-color").trim(),
        hollowClass: element.classList.contains("spatial-legend-sample--unsupported"),
        background: before.backgroundColor,
        borderWidth: before.borderTopWidth
      };
    }),
    page.locator("#spatial-legend .legend-mark", { has: page.locator(".legend-word", { hasText: /^Implementation$/u }) }).locator(".spatial-legend-sample").evaluate(element => {
      const style = getComputedStyle(element), before = getComputedStyle(element, "::before");
      return {
        color: style.getPropertyValue("--legend-color").trim(),
        hollowClass: element.classList.contains("spatial-legend-sample--unsupported"),
        background: before.backgroundColor
      };
    })
  ]);
  expect(sample.color).not.toBe("");
  expect(sample.color, "no kind's colour: not the implementation colour it wore until 2026-12-04").not.toBe(implementation.color);
  expect(sample.hollowClass, "3D legend uses the hollow unsupported sample").toBe(true);
  expect(implementation.hollowClass).toBe(false);
  expect(sample.background, "hollow legend dot keeps transparent fill").toBe("rgba(0, 0, 0, 0)");
  expect(Number.parseFloat(sample.borderWidth), "hollow legend dot draws a visible outline").toBeGreaterThanOrEqual(1);

  // Verify the actual GPU instanced attribute marks unsupported and partly-read spheres hollow (1) and read code spheres solid (0).
  await expect.poll(() => page.evaluate(({ unsupportedId, partlyReadId, readId }) => {
    const graph = (window as unknown as { renderedGraph?: { scene: { getObjectByName: (name: string) => unknown } } }).renderedGraph;
    const nodes = graph?.scene.getObjectByName("Spatial nodes") as {
      geometry: { getAttribute: (name: string) => { getX: (slot: number) => number } };
      userData: { spatialBatch?: { entries: Array<{ slot: number; enabled: boolean; data: { id: string } }> } };
    } | undefined;
    const hollow = nodes?.geometry.getAttribute("spatialHollow");
    const entries = nodes?.userData.spatialBatch?.entries ?? [];
    const readHollow = (id: string): number | null => {
      const entry = entries.find(item => item.enabled && item.slot >= 0 && item.data.id === id);
      return entry && hollow ? hollow.getX(entry.slot) : null;
    };
    return { unsupported: readHollow(unsupportedId), partlyRead: readHollow(partlyReadId), read: readHollow(readId) };
  }, { unsupportedId: UNSUPPORTED, partlyReadId: PARTLY_READ, readId: READ }), { timeout: 30_000 }).toEqual({ unsupported: 1, partlyRead: 1, read: 0 });
});

/** The top level's unsupported cards drawn now: their files, by path. */
const topLevelUnsupportedCards = (page: Page) => page.locator("#map-container .node-card.local-file-unsupported").evaluateAll(cards =>
  cards.map(card => card.getAttribute("data-id") ?? "").filter(id => !id.includes("/")).sort());

/** Show Unsupported Files as the address carries it now. */
const unsupportedInAddress = (page: Page) => {
  const carried = new URL(page.url()).searchParams.get("s");
  return carried ? decompressSnapshot(carried).filters.showUnsupported : undefined;
};

test("Show Unsupported Files unticked cleanly excludes unsupported files in 2D with no ghost cells, matching Show Assets identically", async ({ page }) => {
  await landOnTheTopLevel(page);
  const switched = page.locator("#filter-toggle-unsupported");
  await expect(switched).toBeChecked();
  await expect(page.locator("label", { has: switched })).toHaveText("Show Unsupported Files");
  await expect(page.locator(".local-unsupported-place")).toHaveCount(0);
  const ticked = await topLevelUnsupportedCards(page);
  expect(ticked).toContain(UNSUPPORTED);

  await switched.uncheck();
  await expect(page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`)).toHaveCount(0);
  await expect(page.locator("#map-container .node-card.local-file-unsupported")).toHaveCount(0);
  await expect(page.locator("#map-container .local-unsupported-place")).toHaveCount(0);
  await expect(page.locator('#map-container .local-cell[data-kind="unsupported"]')).toHaveCount(0);
  await expect.poll(() => unsupportedInAddress(page), "the address carries the switch unticked").toBe(false);
  // Legend drops Unsupported when no unsupported card or cell is on screen.
  const keyed = page.locator("#local-legend-kinds .legend-mark", { has: page.locator(".spatial-legend-sample--unsupported") });
  await expect(keyed).toHaveCount(0);

  // Ticked again: every unsupported file returns cleanly and the address updates.
  await switched.check();
  await expect(page.locator("#map-container .local-unsupported-place")).toHaveCount(0);
  await expect.poll(() => topLevelUnsupportedCards(page)).toEqual(ticked);
  await expect.poll(() => unsupportedInAddress(page)).toBe(true);
});

test("a link that carries Show Unsupported Files unticked lands with unsupported files excluded, while keeping a pinned unsupported file", async ({ page }) => {
  await landOnTheTopLevel(page, false);
  await expect(page.locator("#filter-toggle-unsupported")).not.toBeChecked();
  await expect(page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`)).toHaveCount(0);
  await expect(page.locator("#map-container .local-unsupported-place")).toHaveCount(0);

  // Explicitly pinned unsupported file remains visible even when the checkbox is unticked.
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: UNSUPPORTED,
    pinSet: { entries: [{ nodeId: UNSUPPORTED, symbol: "*" }] },
    filters: { showCode: true, showTests: true, showAssets: false, showUnsupported: false }
  })}`);
  await page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`).waitFor({ timeout: 25_000 });
  await expect(page.locator("#filter-toggle-unsupported")).not.toBeChecked();
  await expect(page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`)).toHaveClass(/local-file-unsupported/u);
});

test("a partly-read file surfaces honestly as Unsupported with parse error on 2D card, detail panel, and search in Dark and Paper palettes", async ({ page }) => {
  const measureElementContrast = (selector: string) => page.locator(selector).evaluate(element => {
    const rgb = (css: string): string => {
      const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/u.exec(css);
      return mixed ? `rgba(${Number(mixed[1]) * 255}, ${Number(mixed[2]) * 255}, ${Number(mixed[3]) * 255}, ${mixed[4] ?? 1})` : css;
    };
    const layers: string[] = [];
    for (let at: Element | null = element; at; at = at.parentElement) layers.unshift(rgb(getComputedStyle(at).backgroundColor));
    return { colour: rgb(getComputedStyle(element).color), layers };
  });

  for (const palette of ["graphiteVivid", "paper"] as const) {
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY,
      value: JSON.stringify({
        version: PERSISTED_UI_VERSION,
        tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 }, appearance: { palette } }
      })
    });
    await page.goto(`/?s=${compressSnapshot({
      ...DEFAULT_SNAPSHOT,
      view: "map",
      perspective: "2d",
      selectedNodeId: PARTLY_READ,
      pinSet: { entries: [{ nodeId: PARTLY_READ, symbol: "*" }] },
      inspection: { kind: "file", nodeId: PARTLY_READ }
    })}`);
    const cardSelector = `#map-container .node-card[data-id="${PARTLY_READ}"]`;
    const card = page.locator(cardSelector);
    await card.waitFor({ timeout: 25_000 });
    await localMapStill(page);
    await expect(page.locator("html")).toHaveAttribute("data-ground", palette === "paper" ? "light" : "dark");

    // Card wears unsupported family, shows crisp parse-error note (never "Not supported yet"), and keeps valid symbols.
    await expect(card).toHaveClass(/local-file-unsupported/u);
    await expect(card).not.toContainText("Not supported yet");
    const note = card.locator(".local-unsupported.local-parse-error");
    await expect(note).toBeVisible();
    await expect(note).toHaveText("Parse error · line 12");
    expect(await note.getAttribute("role")).toBe("note");
    expect(await note.getAttribute("title")).toBe(PARTLY_READ_REASON);
    expect(await note.getAttribute("aria-label")).toBe(PARTLY_READ_REASON);
    expect(await strength(page, `${cardSelector} .local-parse-error`), `${palette} parse-error strength`).toBe(1);

    const cardContrast = await measureElementContrast(`${cardSelector} .local-parse-error`);
    expect(contrastRatio(parseColour(cardContrast.colour), backdrop(cardContrast.layers)), `${palette} 2D card parse-error contrast`)
      .toBeGreaterThanOrEqual(AA_SMALL_TEXT);

    // Validly parsed public symbols and connected SQL procedure remain intact (the file-level SQL link anchors on
    // Internals, so both unconnected public symbols fold cleanly behind `+2 unconnected` and reveal on click).
    await expect(card).toHaveAttribute("data-public-symbols", "2");
    await expect(card.locator('.symbol-row[data-symbol="LineSeparatorDirective"]')).toHaveCount(0);
    await expect(card.locator('.symbol-row[data-symbol="Run"]')).toHaveCount(0);
    const revealUnconnected = card.locator('button[data-symbol-disclosure][data-disclosure-target="all"]');
    await expect(revealUnconnected).toHaveText("+2\u00a0unconnected");
    await revealUnconnected.click();
    await localMapStill(page);
    await expect(card.locator('.symbol-row[data-symbol="LineSeparatorDirective"]')).toBeVisible();
    await expect(card.locator('.symbol-row[data-symbol="Run"]')).toBeVisible();
    await expect(page.locator('#map-container .node-card[data-id="tests/integration/programs/csharp/procedures-review-2/Database/dbo.LineSeparatorRun.sql"]')).toHaveCount(1);

    // Detail panel surfaces archetype unsupported and crisp parse-error callout with >= 4.5:1 AA contrast.
    await expect(page.locator("#detail-panel")).toHaveAttribute("aria-hidden", "false");
    await expect(page.locator("#detail-body .archetype-label")).toHaveText("unsupported");
    await expect(page.locator("#detail-body .unread-lines-row .path-label")).toHaveText("Unread lines:");
    await expect(page.locator("#detail-body .unread-lines-value")).toHaveText("12");
    await expect(page.locator("#detail-body .unread-lines-detail")).toHaveText(PARTLY_READ_REASON);
    for (const part of ["#detail-body .unread-lines-row .path-label", "#detail-body .unread-lines-detail"]) {
      const measured = await measureElementContrast(part);
      expect(contrastRatio(parseColour(measured.colour), backdrop(measured.layers)), `${palette} ${part} contrast`)
        .toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    }
  }

  // Search shows Unsupported badge with the truthful parse-error explanation rather than "cannot read this kind of .cs file yet".
  await page.click("#search-subject");
  await page.fill("#search-subject", "LineSeparatorDirective.cs");
  const row = page.locator("#search-subject-results .search-row--file").filter({
    has: page.locator(".search-row-context", { hasText: PARTLY_READ })
  });
  await expect(row).toHaveCount(1);
  const badge = row.locator(".search-row-badge");
  await expect(badge).toHaveText("Unsupported");
  expect(await badge.getAttribute("title")).toBe(PARTLY_READ_REASON);
  expect(await row.getAttribute("aria-description")).toBe(PARTLY_READ_REASON);
});

test("symbol-less unsupported cards render compactly without empty Internals boxes and disambiguate cross-directory test badges", async ({ page }) => {
  await landOnTheTopLevel(page);
  const unsupported = page.locator(`#map-container .node-card[data-id="${UNSUPPORTED}"]`);
  await expect(unsupported).toHaveClass(/local-file-unsupported--compact/u);
  await expect(unsupported.locator(".symbol-row")).toHaveCount(0);
  const geom = await unsupported.evaluate(card => {
    const el = card as HTMLElement;
    const rect = el.getBoundingClientRect();
    const more = el.querySelector<HTMLElement>(".local-file-more")?.getBoundingClientRect();
    return { height: el.offsetHeight, screenHeight: rect.height, moreHeight: more?.height ?? 0 };
  });
  expect(geom.height, "compact unsupported card collapses empty reserved height").toBeLessThan(95);
  expect(geom.height, "compact unsupported card remains comfortably clickable").toBeGreaterThanOrEqual(48);
  expect(geom.moreHeight, "card actions preserve accessible hit target height").toBeGreaterThanOrEqual(20);

  // Root tsconfig.base.json must NOT wear a false Test-backed ring merely because tests/tsconfig.json extends it.
  const tsconfigCard = page.locator('#map-container .node-card[data-id="tsconfig.base.json"]');
  if (await tsconfigCard.count() > 0) {
    await expect(tsconfigCard, "non-code config tests/tsconfig.json does not grant Test-backed coverage").not.toHaveClass(/test-backed/u);
    await expect(tsconfigCard.locator(".node-tests__item")).toHaveCount(0);
  }
});
