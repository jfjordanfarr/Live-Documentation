/** Verify that entering, sharing and reopening a map keep the intended subject and view. */
import { test, expect, type Page } from "@playwright/test";
import { compressToEncodedURIComponent } from "lz-string";

import { persistedNavKey } from "../../packages/explorer/src/client/persistence/local-storage";
import { usePackageBoard } from "./package-board";
import { currentSnapshot, pathAddress } from "./search-bar";
import { localMapStill } from "./still-picture";

const SUBJECT = "packages/explorer/src/client/index.ts";
const PROVIDER = "packages/explorer/src/shared/graph.ts";
const ready = async (page: Page, mode: "2d" | "3d"): Promise<void> => {
  await expect(page.locator(mode === "3d" ? "#view-graph.active canvas" : "#view-map.active .local-placed")).toBeVisible();
  await expect(page.getByRole("button", { name: mode.toUpperCase(), exact: true })).toHaveAttribute("aria-pressed", "true");
};

test("three navigable views, with a board as the fresh landing", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#view-world.active")).toBeVisible();
  expect((await page.locator(".nav-item").allTextContents()).map(text => text.trim())).toEqual(["Knowledge Center", "World Map", "Local Map"]);
  await expect(page.locator("#view-circuit, #view-membrane")).toHaveCount(0);
  await page.getByRole("button", { name: "Local Map", exact: true }).click();
  await ready(page, "2d");
  expect(new URL(page.url()).searchParams.get("s"), "the Local Map is an explicit shared place rather than a bare board landing").toBeTruthy();
  expect(currentSnapshot(page).view).toBe("map");
});

test("two boards named board.md keep separate places on one site, including aliases through ?data=", async ({ page }) => {
  const estate = "/samples/estate/";
  const alias = "/?data=./samples/estate/explorer-data.json";
  const board = async (url: string) => {
    await page.goto(url);
    await page.waitForFunction(() => window.__worldMap?.ready);
    return page.evaluate(() => window.__worldMap!.state());
  };
  const initial = await board(estate);
  expect(initial.positions.portal).toEqual([1, 1]);
  await page.evaluate(() => {
    window.__worldMap!.move("portal", 2, 4);
    window.__worldMap!.connections(false);
    window.__worldMap!.theme("dark");
  });
  const moved = { connections: false, positions: { portal: [2, 4] } };
  expect(await board(alias)).toMatchObject(moved);
  expect.soft(await board("/")).toMatchObject({ connections: true, theme: "dark" });
  await page.evaluate(() => {
    window.__worldMap!.move("live-documentation", 4, 3);
    window.__worldMap!.connections(true);
  });
  expect.soft(await board(estate)).toMatchObject(moved);
  await page.getByRole("button", { name: "Knowledge Center", exact: true }).click();
  await expect.poll(() => currentSnapshot(page).view).toBe("sources");
  const query = new URL(page.url()).search.slice(1);
  await page.goto("/");
  await expect(page.locator("#view-world.active, #view-sources.active")).toBeVisible();
  expect.soft(currentSnapshot(page).view).toBe("world");
  await page.goto(alias);
  await expect(page.locator("#view-sources.active")).toBeVisible();
  for (const separator of ["&", "#"]) {
    await board(`${alias}&view=world`);
    await page.goto(`${alias}${separator}${query}`);
    await expect(page.locator("#view-sources.active")).toBeVisible();
  }
  await page.getByRole("button", { name: "World Map", exact: true }).click();
  await expect.poll(() => currentSnapshot(page).view).toBe("world");
  const address = page.url();
  expect(new URL(address).searchParams.get("data")).toBe("./samples/estate/explorer-data.json");
  await page.goto("about:blank");
  expect(await board(address)).toMatchObject(moved);
});

test("3D survives navigation, reload, a fresh shared-link recipient and a return without a URL", async ({ page, browser }) => {
  await page.goto(pathAddress("/", PROVIDER, { kind: "file", nodeId: SUBJECT }, SUBJECT));
  await ready(page, "2d");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await ready(page, "3d");
  await expect(page.getByRole("button", { name: "3D", exact: true })).toBeEnabled();
  await expect(page.locator('.nav-item[aria-current="page"]')).toHaveAttribute("data-view", "map");
  const shared = page.url();
  expect(currentSnapshot(page)).toMatchObject({ view: "map", perspective: "3d", selectedNodeId: SUBJECT });
  await page.reload();
  await ready(page, "3d");
  await expect(page.locator("#pathfind-status")).toContainText("Path found: 2 files");
  await page.getByRole("button", { name: "Knowledge Center", exact: true }).click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).perspective, persistedNavKey("/explorer-data.json"))).toBe("3d");
  await page.reload();
  await expect(page.locator("#view-sources.active")).toBeVisible();
  await page.goto("/");
  await expect(page.locator("#view-sources.active")).toBeVisible();
  await page.getByRole("button", { name: "Local Map", exact: true }).click();
  await ready(page, "3d");

  // The sender leaves its 3D picture before the recipient loads its own: two whole-repository settles at once took
  // this case to 36.5 s of its 30 s budget on 2026-11-05, against 19 s alone. Nothing is asserted on the sender after this.
  await page.goto("about:blank");
  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await recipient.goto(shared);
    await ready(recipient, "3d");
    await expect(recipient.locator("#pathfind-status")).toContainText("Path found: 2 files");
    await recipient.getByRole("button", { name: "2D", exact: true }).click();
    await ready(recipient, "2d");
    await expect(recipient.locator("#map-container .node-card")).toHaveCount(2);
    const twoD = recipient.url();
    await recipient.getByRole("button", { name: "3D", exact: true }).click();
    await ready(recipient, "3d");
    await recipient.goto(twoD);
    await ready(recipient, "2d");
  } finally { await context.close(); }
});

test("plain links select each perspective and shared views keep valid folders and pins when files are gone", async ({ page }) => {
  for (const mode of ["2d", "3d"] as const) {
    await page.goto(`/?view=local&mode=${mode}&node=${SUBJECT}`);
    await ready(page, mode);
    await expect(page.locator(".nav-item.active")).toHaveAttribute("data-view", "map");
  }
  const s = compressToEncodedURIComponent(JSON.stringify({
    v: 3, w: "map", n: "gone.ts",
    d: ["packages/explorer/src/client/persistence", "gone"],
    p: [{ n: PROVIDER, s: "explorerGraphOf" }, { n: "gone.ts", s: "x" }],
    f: [1, 0, 1, 1, 1]
  }));
  await page.goto(`/?s=${s}`);
  await ready(page, "2d");
  expect(currentSnapshot(page).filters.showTests).toBe(false);
  await expect(page.locator('#map-container .local-directory-label[data-directory="packages/explorer/src/client/persistence"]')).toHaveCount(1);
  await expect(page.locator(`#map-container .node-card[data-id="${PROVIDER}"]`)).toHaveCount(1);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await expect(page.getByRole("button", { name: `Release explorerGraphOf in ${PROVIDER}`, exact: true })).toBeVisible();
});

test("entering a board's scan root shows its folders without asking for Whole", async ({ page }) => {
  await page.goto("/?view=world&mode=3d");
  await page.waitForFunction(() => window.__worldMap?.ready);
  await page.evaluate(() => window.__worldMap!.pin("piece", "live-documentation"));
  await page.locator(".world-evidence a[data-open=live-documentation]").click();
  await ready(page, "3d");
  await expect(page.getByRole("button", { name: "Whole", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: /^tests · \d/u })).toBeVisible();
  expect(currentSnapshot(page).openDirectories.size).toBe(0);
  await page.reload();
  await ready(page, "3d");
  await expect(page.getByRole("button", { name: /^tests · \d/u })).toBeVisible();
  await page.goBack();
  await expect(page.locator("#view-world.active")).toBeVisible();
});

test("World Map folder entry retains 3D, and its shared link restores the folder without a selected file", async ({ page, browser }) => {
  await usePackageBoard(page);
  await page.goto(`/?view=world&mode=3d`);
  await page.waitForFunction(() => window.__worldMap?.ready);
  await page.evaluate(() => window.__worldMap!.pin("piece", "engine"));
  await page.locator("#view-world .world-evidence a[data-open=engine]").click();
  await ready(page, "3d");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-directory-scope", JSON.stringify(["packages/engine"]));
  const shared = page.url();
  await page.goBack();
  await expect(page.locator("#view-world.active")).toBeVisible();
  await page.goForward();
  await ready(page, "3d");
  // The sender leaves its 3D picture before the recipient loads its own: two whole-repository settles at once took
  // this case to 36.5 s of its 30 s budget on 2026-11-05, against 19 s alone. Nothing is asserted on the sender after this.
  await page.goto("about:blank");
  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await usePackageBoard(recipient);
    await recipient.goto(shared);
    await ready(recipient, "3d");
    await expect(recipient.locator("#graph-svg")).toHaveAttribute("data-directory-scope", JSON.stringify(["packages/engine"]));
    await expect(recipient.locator("#context-name")).toHaveText("packages/engine");
    await recipient.getByRole("button", { name: "2D", exact: true }).click();
    await ready(recipient, "2d");
    await expect(recipient.locator('.local-directory-label[data-directory="packages/engine"]')).toHaveCount(1);
    await expect(recipient.locator("#map-container .node-card.selected")).toHaveCount(0);
  } finally { await context.close(); }
});

test("this repository lands on the root with nothing pinned, since its docs declare several entry points", async ({ page }) => {
  // The landing rule of 2026-10-15: one program, command, module or declared entry outside the sample roots lands on it;
  // several land on the root; the file-name guess remains only for docs that declare no entry at all.
  const data = await (await page.request.get("/explorer-data.json")).json() as { graph: { files: Record<string, { codePath: string; entries: { reason: string }[] }> } };
  const landing = Object.values(data.graph.files).filter(file => file.entries.some(entry => ["program", "command", "module", "declared"].includes(entry.reason)) && !file.codePath.startsWith("tests/integration/programs/"));
  expect(landing.length).toBeGreaterThan(1);
  await page.goto("/?view=local");
  await ready(page, "2d");
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expect(page.locator("#map-container .node-card.selected")).toHaveCount(0);
  await expect(page.locator(".local-directory-closed").first()).toBeVisible();
  await expect(page.locator("#context-name")).not.toHaveText(/rosetta/u);
});

// Run alone since 2026-11-30. The landing draws graph.ts in a picture of 59 cards, and that first picture takes 3.4 to
// 4.1 s of the five-second wait with the machine to itself (about 2.4 s of it one task in the page; the root landing of
// the next case, ten cards, takes 1.1 to 1.3 s). At two workers the wait ran out in one whole run of two that night and
// every time beside a copy of itself, as it had once on 2026-11-20; alone it passed every time. The wait is as written.
test("a bundle whose docs declare one entry point lands on it", { tag: "@alone" }, async ({ page }) => {
  await page.route("**/explorer-data.json", async route => {
    const response = await route.fetch();
    const bundle = await response.json() as { graph: { files: Record<string, { entries: { reason: string }[] }> }; board?: unknown };
    delete bundle.board;
    for (const file of Object.values(bundle.graph.files)) file.entries = [];
    bundle.graph.files["packages/engine/src/live-docs/graph.ts"].entries = [{ reason: "command", command: "graph", declarer: { label: "package.json", link: "../../../../package.json.mdmd.md" } } as { reason: string }];
    await route.fulfill({ response, json: bundle });
  });
  await page.goto("/");
  await ready(page, "2d");
  await expect(page.locator("#context-name")).toHaveText("packages/engine/src/live-docs/graph.ts");
});

test("a bundle without a board lands on the Local Map", async ({ page }) => {
  await page.route("**/explorer-data.json", async route => {
    const response = await route.fetch();
    const bundle = await response.json();
    delete bundle.board;
    await route.fulfill({ response, json: bundle });
  });
  await page.goto("/");
  await ready(page, "2d");
});

test("a reveal by the browser scrolls nothing that clips a view, so no picture slides out from under its camera", async ({ page }) => {
  // A focus by the keyboard, a find in the page or a test runner's click scrolls every scrollable ancestor to show its
  // element, and an `overflow: hidden` box is scrollable from code: a Tab onto a band at the view's edge, or a retried
  // click, once moved the Local Map and its controls under the sidebar with no way back (2026-10-21).
  const revealEverything = (page: Page, view: string): Promise<string[]> => page.evaluate(selector => {
    for (const element of document.querySelectorAll(`${selector} *, #detail-panel *`)) {
      element.scrollIntoView({ block: "start", inline: "start" });
      element.scrollIntoView({ block: "end", inline: "end" });
    }
    const scrollsItself = (element: Element): boolean => /auto|scroll/u.test(`${getComputedStyle(element).overflowX} ${getComputedStyle(element).overflowY}`);
    return [document.documentElement, ...document.querySelectorAll("body *")]
      .filter(element => (element.scrollLeft || element.scrollTop) && !scrollsItself(element))
      .map(element => `${element.id || element.className} at ${element.scrollLeft},${element.scrollTop}`);
  }, view);
  await page.goto("/");
  await expect(page.locator("#view-world.active")).toBeVisible();
  expect(await revealEverything(page, "#view-world")).toEqual([]);
  await page.goto("/?view=local&node=tests/integration/programs/typescript/rosetta/src/helpers.ts");
  await ready(page, "2d");
  const card = page.locator('#map-container .node-card[data-id="tests/integration/programs/typescript/rosetta/src/helpers.ts"]');
  await expect(card).toBeVisible();
  // The branch move's end is not the camera's: its fit eases on for about a third of a second and moved the card by
  // 8 and 43 px between the two readings below (2026-11-06), so the picture is read once it stands still.
  await localMapStill(page);
  const before = (await card.boundingBox())!;
  // When Tuning is taller than the page, its descriptions must stay in the sidebar's scroll area.
  await page.getByRole("button", { name: "Layout tuning" }).click();
  await page.getByRole("button", { name: "Zoom Out", exact: true }).evaluate(button => button.scrollIntoView({ block: "start" }));
  expect(await page.evaluate(() => window.scrollY), "revealing a toolbar control keeps the map in view").toBe(0);
  expect(await revealEverything(page, "#view-map")).toEqual([]);
  // A scroll moves the card by whole pixels; nothing else may move it now.
  const after = (await card.boundingBox())!;
  for (const key of ["x", "y", "width", "height"] as const) expect(after[key]).toBeCloseTo(before[key], 0);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await ready(page, "3d");
  expect(await revealEverything(page, "#view-graph")).toEqual([]);
});
