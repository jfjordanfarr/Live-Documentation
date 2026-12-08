import { expect, test, type Page } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY } from "../../packages/explorer/src/client/persistence/local-storage";
import { cameToRest, observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { localMapStill } from "./still-picture";

/**
 * Display filters in 2D and 3D (2026-12-05):
 * - Show Unsupported Files works in 3D as well as 2D, removing unsupported spheres, shell cells and the
 *   3D key's hollow mark when unticked while keeping explicitly pinned/selected/path/discovered files visible.
 * - Show Code toggles working code files across both 2D and 3D, persists via URL and localStorage,
 *   keeps closed-folder counts honest, enables pure docs-only exploration in 3D when all file kinds are unticked
 *   alongside Show Related Docs / Show Citing Docs, and renders an honest empty state when every filter is unticked.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const UNSUPPORTED_ROOT = ".gitattributes";
const UNSUPPORTED_OTHER = "LICENSE";

async function settled3D(page: Page, label: string): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", /true|false/, { timeout: 60_000 });
  await cameToRest(page, { label, substeps: 6000, seconds: 60 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

function urlFilters(page: Page) {
  const s = new URL(page.url()).searchParams.get("s");
  return s ? decompressSnapshot(s).filters : null;
}

test("Show Unsupported Files is visible in 3D, hides unsupported spheres and legend mark when unchecked, and keeps pinned unsupported files", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "3d",
    spatialLayout: "structure",
    filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true }
  })}`);
  await settled3D(page, "3D Structure initial with Unsupported checked");

  const unsupportedToggle = page.locator("#filter-toggle-unsupported");
  await expect(unsupportedToggle).toBeVisible();
  await expect(unsupportedToggle).toBeChecked();
  await expect(page.locator("label", { has: unsupportedToggle })).toHaveText("Show Unsupported Files");
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^Unsupported$/u })).toHaveCount(1);
  const nodesBefore = (await renderedNodes(page)).map(node => node.id);
  expect(nodesBefore).toContain(UNSUPPORTED_ROOT);

  await unsupportedToggle.uncheck();
  await settled3D(page, "3D Structure with Unsupported unchecked");
  await expect.poll(() => urlFilters(page)?.showUnsupported).toBe(false);
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^Unsupported$/u })).toHaveCount(0);
  const nodesAfter = (await renderedNodes(page)).map(node => node.id);
  expect(nodesAfter).not.toContain(UNSUPPORTED_ROOT);
  expect(nodesAfter).not.toContain(UNSUPPORTED_OTHER);

  // Re-check restores unsupported spheres and legend mark cleanly.
  await unsupportedToggle.check();
  await settled3D(page, "3D Structure with Unsupported re-checked");
  await expect.poll(() => urlFilters(page)?.showUnsupported).toBe(true);
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^Unsupported$/u })).toHaveCount(1);
  expect((await renderedNodes(page)).map(node => node.id)).toContain(UNSUPPORTED_ROOT);

  // A pinned unsupported file stays visible even when Show Unsupported Files is unchecked, while unpinned ones stay hidden.
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "3d",
    spatialLayout: "structure",
    pinSet: { entries: [{ nodeId: UNSUPPORTED_ROOT, symbol: "*" }] },
    filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: false }
  })}`);
  await settled3D(page, "3D Structure pinned unsupported with filter unchecked");
  await expect(unsupportedToggle).not.toBeChecked();
  const pinnedIds = (await renderedNodes(page)).map(node => node.id);
  expect(pinnedIds).toContain(UNSUPPORTED_ROOT);
  expect(pinnedIds).not.toContain(UNSUPPORTED_OTHER);
  expect(errors, "no console or page errors").toEqual([]);
});

test("Show Code filters working code out of 2D cards, closed folder cells and legend, persists across reload, and handles all-off cleanly", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  const dir = "packages/explorer/src/client";
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    openDirectories: new Set([dir])
  })}`);
  await page.locator("#map-container .branch-mode").waitFor({ timeout: 30_000 });
  await localMapStill(page);

  const codeToggle = page.locator("#filter-toggle-code");
  await expect(codeToggle).toBeVisible();
  await expect(codeToggle).toBeChecked();
  await expect(page.locator("label", { has: codeToggle })).toHaveText("Show Code");
  // Exact Display checkbox order in both 2D and 3D: Code, Tests, Assets, Docs, Unsupported Files (all checked by default).
  const displayLabels = await page.locator(".sidebar-section", { has: codeToggle }).locator(".sidebar-checkbox").allInnerTexts();
  expect(displayLabels).toEqual(["Show Code", "Show Tests", "Show Assets", "Show Docs", "Show Unsupported Files"]);
  for (const id of ["code", "tests", "assets", "docs", "unsupported"]) {
    await expect(page.locator(`#filter-toggle-${id}`), `#filter-toggle-${id} defaults checked`).toBeChecked();
  }

  // Uncheck Show Code, Show Assets, Show Docs, and Show Unsupported Files -> only tests remain.
  await codeToggle.uncheck();
  await page.locator("#filter-toggle-assets").uncheck();
  await page.locator("#filter-toggle-docs").uncheck();
  await page.locator("#filter-toggle-unsupported").uncheck();
  await localMapStill(page);

  await expect.poll(() => urlFilters(page)).toMatchObject({ showCode: false, showTests: true, showAssets: false, showDocs: false, showUnsupported: false });
  const cardIds = await page.locator("#map-container .node-card").evaluateAll(els => els.map(el => el.getAttribute("data-id") ?? ""));
  expect(cardIds.length, "test cards remain visible").toBeGreaterThan(0);
  expect(cardIds.every(id => id.endsWith(".test.ts")), `only test cards shown: ${cardIds.join(", ")}`).toBe(true);

  const nonTestCells = await page.locator('#map-container .local-directory-closed .local-cell:not([data-kind="test"])').count();
  expect(nonTestCells, "closed directory cells exclude hidden code, asset, and unsupported files uniformly").toBe(0);
  await expect(page.locator("#map-container .local-unsupported-place")).toHaveCount(0);
  await expect(page.locator("#local-legend-kinds .legend-word")).toHaveText(["Test"]);

  // Reloading the shared URL preserves showCode === false.
  await page.reload();
  await page.locator("#map-container .branch-mode").waitFor({ timeout: 30_000 });
  await localMapStill(page);
  await expect(codeToggle).not.toBeChecked();
  const reloadedCards = await page.locator("#map-container .node-card").evaluateAll(els => els.map(el => el.getAttribute("data-id") ?? ""));
  expect(reloadedCards.every(id => id.endsWith(".test.ts"))).toBe(true);

  // Unchecking Show Tests as well (every file filter off) renders an honest empty state with zero cards and no crash.
  await page.locator("#filter-toggle-tests").uncheck();
  await expect(page.locator("#map-container .empty-hint")).toHaveText("No files match the current filters.");
  await expect(page.locator("#map-container .node-card")).toHaveCount(0);
  await expect(page.locator("#map-container .local-directory-closed")).toHaveCount(0);

  // Re-checking Show Code restores code cards cleanly and removes the empty hint.
  await codeToggle.check();
  await page.locator("#map-container .branch-mode").waitFor({ timeout: 30_000 });
  await localMapStill(page);
  await expect(page.locator("#map-container .empty-hint")).toHaveCount(0);
  const restoredCards = await page.locator("#map-container .node-card").evaluateAll(els => els.map(el => el.getAttribute("data-id") ?? ""));
  expect(restoredCards.some(id => !id.endsWith(".test.ts")), "working code cards return").toBe(true);
  expect(errors, "no console or page errors").toEqual([]);
});

test("3D docs-only mode renders project documentation without source files when all file filters are unchecked, and persists in URL and localStorage", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  const bundle = await (await page.request.get("/explorer-data.json")).json() as { graph: { files: Record<string, { archetype?: string }> } };
  const isDocId = (id: string): boolean => id.startsWith("related:") || isDocumentArchetypeLike(bundle.graph.files[id]?.archetype);
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "3d",
    spatialLayout: "structure"
  })}`);
  await settled3D(page, "3D Structure default");

  // Uncheck all five Display filters -> clean empty state, zero spheres, empty legend.
  await page.locator("#filter-toggle-code").uncheck();
  await page.locator("#filter-toggle-tests").uncheck();
  await page.locator("#filter-toggle-assets").uncheck();
  await page.locator("#filter-toggle-docs").uncheck();
  await page.locator("#filter-toggle-unsupported").uncheck();
  await expect(page.locator(".force-graph-empty")).toBeVisible();
  await expect(page.locator(".force-graph-empty")).toContainText("No files match the current filters.");
  await expect.poll(async () => (await renderedNodes(page)).length, { timeout: 15_000 }).toBe(0);
  await expect(page.locator("#spatial-legend .legend-row")).toHaveCount(0);
  await expect(page.locator("#stats-line")).toContainText("0 of 0 files shown");
  await expect(page.locator("#stats-line")).not.toContainText("groups");

  // Verify localStorage saved showCode: false as the user's own preference.
  await expect.poll(() => page.evaluate(key => {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as { filters?: { showCode?: boolean } }).filters?.showCode : undefined;
  }, PERSISTED_UI_KEY)).toBe(false);

  // Enable unified Show Docs -> pure documentation tree appears in 3D Structure!
  await page.locator("#filter-toggle-docs").check();
  await settled3D(page, "3D Structure docs-only");
  await expect(page.locator(".force-graph-empty")).toBeHidden();

  const structureNodes = await renderedNodes(page);
  const structureDocs = structureNodes.filter(node => isDocId(node.id));
  const structureFiles = structureNodes.filter(node => !isDocId(node.id) && !node.id.startsWith("directory:") && !node.id.startsWith("shell:"));
  expect(structureDocs.length, "root documentation nodes drawn").toBeGreaterThan(0);
  expect(structureFiles, "no source file spheres drawn when all file filters are off").toEqual([]);
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^Document$/u })).toHaveCount(1);
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^(?:Implementation|Test|Asset|Unsupported)$/u })).toHaveCount(0);
  await expect(page.locator("#stats-line")).not.toContainText("0 of 0 files shown");
  await expect(page.locator("#stats-line")).toHaveText(/· [1-9][\d,]* of [1-9][\d,]* documents? shown$/u);

  // Switch to 3D Flow while in docs-only mode: every rendered sphere is a document (or an emergent doc community shell), zero dangling edges to hidden files.
  const isDocOrCommunity = (id: string): boolean => isDocId(id) || id.startsWith("community:") || id.startsWith("subcommunity:");
  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await settled3D(page, "3D Flow docs-only");
  const [flowNodes, flowLinks] = await Promise.all([renderedNodes(page), renderedLinks(page)]);
  expect(flowNodes.length, "documentation nodes drawn in 3D Flow").toBeGreaterThan(0);
  expect(flowNodes.every(node => isDocOrCommunity(node.id)), "only documentation nodes and emergent doc shells drawn in 3D Flow").toBe(true);
  expect(flowLinks.every(link => isDocOrCommunity(link.source) && isDocOrCommunity(link.target)), "no dangling edges to hidden source files").toBe(true);
  await expect(page.locator("#spatial-legend .legend-word", { hasText: /^Document$/u })).toHaveCount(1);
  await expect(page.locator("#stats-line")).toHaveText(/· [1-9][\d,]* of [1-9][\d,]* documents? shown$/u);

  // URL round-trip: reloading the docs-only URL restores the exact docs-only 3D view.
  expect(urlFilters(page)).toEqual({
    showCode: false,
    showTests: false,
    showAssets: false,
    showDocs: true,
    showUnsupported: false
  });
  await page.reload();
  await settled3D(page, "3D Flow docs-only after reload");
  await expect(page.locator("#filter-toggle-code")).not.toBeChecked();
  await expect(page.locator("#filter-toggle-docs")).toBeChecked();
  const reloadedFlow = await renderedNodes(page);
  expect(reloadedFlow.length).toBeGreaterThan(0);
  expect(reloadedFlow.every(node => isDocOrCommunity(node.id))).toBe(true);
  expect(errors, "no console or page errors").toEqual([]);
});

test("Show Docs works in 2D: renders clickable Document cards, updates the legend, opens Markdown in the reader, and preserves Documented backing marks", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  const subject = "packages/explorer/src/client/palette.ts";
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: subject,
    pinSet: { entries: [{ nodeId: subject, symbol: "*" }] }
  })}`);
  await page.locator(`#map-container .node-card[data-id="${subject}"]`).waitFor({ timeout: 30_000 });
  await localMapStill(page);

  const docsToggle = page.locator("#filter-toggle-docs");
  await expect(docsToggle).toBeVisible();
  await expect(docsToggle).toBeChecked();
  // Documented backing mark stays visible on palette.ts when Show Docs is enabled.
  const paletteCard = page.locator(`#map-container .node-card[data-id="${subject}"]`);
  await expect(paletteCard).toHaveClass(/doc-backed/);

  // Real Document cards or closed Document cells appear by default for palette.ts's citing/related docs.
  const docCards = page.locator("#map-container .node-card.local-file-document");
  const docCells = page.locator('#map-container .local-cell[data-kind="document"]');
  await expect.poll(async () => (await docCards.count()) + (await docCells.count())).toBeGreaterThan(0);
  await expect(page.locator("#local-legend-kinds .legend-word", { hasText: /^Document$/u })).toHaveCount(1);

  // Open a direct 2D Document card (pinning README.md's directory or clicking a visible doc card).
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    openDirectories: new Set([""])
  })}`);
  await page.locator("#map-container .branch-mode").waitFor({ timeout: 30_000 });
  await localMapStill(page);
  const firstDocCard = page.locator("#map-container .node-card.local-file-document").first();
  await expect(firstDocCard).toBeVisible();
  await expect(page.locator("#local-legend-kinds .legend-word", { hasText: /^Document$/u })).toHaveCount(1);

  // Clicking the Document card's name opens its Markdown in the Detail Panel reader.
  const docId = (await firstDocCard.getAttribute("data-id"))!;
  const docFileName = docId.replace(/^related:/u, "").split("/").pop()!;
  await firstDocCard.locator(".local-file-name").click();
  const detailPanel = page.locator("#detail-panel");
  await expect(detailPanel).toHaveClass(/visible/);
  await expect(detailPanel).toContainText(docFileName);

  // Unchecking Show Docs removes Document cards and Document kind from legend while preserving Documented marks.
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: subject,
    pinSet: { entries: [{ nodeId: subject, symbol: "*" }] }
  })}`);
  await page.locator(`#map-container .node-card[data-id="${subject}"]`).waitFor({ timeout: 30_000 });
  await localMapStill(page);
  await docsToggle.uncheck();
  await localMapStill(page);
  await expect(page.locator("#map-container .node-card.local-file-document")).toHaveCount(0);
  await expect(page.locator('#map-container .local-cell[data-kind="document"]')).toHaveCount(0);
  await expect(page.locator("#local-legend-kinds .legend-word", { hasText: /^Document$/u })).toHaveCount(0);
  await expect(page.locator(`#map-container .node-card[data-id="${subject}"]`)).toHaveClass(/doc-backed/);
  expect(errors, "no console or page errors").toEqual([]);
});
