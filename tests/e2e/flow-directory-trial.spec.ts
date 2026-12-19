/** Follow a folder across arrangements and verify which connections can be seen on each map. */
import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { folderAddress, linkCode, linkOf } from "./link-state";
import { AT_READING_SIZE, LOCAL_MAP, loadGraph, localMapSettled } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

const referenceWire = (link: { kind: string }): boolean =>
  link.kind !== "containment" && link.kind !== "related-doc" && link.kind !== "cited-by";

async function settled2D(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await localMapSettled(page);
  await page.waitForTimeout(250);
}

async function settled3D(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 40_000 });
  await page.waitForTimeout(250);
}

async function renderedFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

async function seed2D(page: Page, overrides: Record<string, unknown>): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, moveMs: 0, ...overrides } }
    })
  });
}

async function layoutItems(page: Page): Promise<Map<string, { col: number; left: number; top: number; width: number; height: number; file: boolean }>> {
  const entries = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    if (!root) return [];
    const rootRect = root.getBoundingClientRect();
    const scale = parseFloat(getComputedStyle(document.getElementById("map-container")!).transform.split("(")[1] ?? "1") || 1;
    return [...root.querySelectorAll<HTMLElement>(".local-column")].map(wrapper => {
      const child = wrapper.firstElementChild as HTMLElement | null;
      const id = child?.dataset.id ?? child?.dataset.directory ?? "";
      const rect = wrapper.getBoundingClientRect();
      return [id, {
        col: Number(wrapper.dataset.column ?? -1),
        left: (rect.left - rootRect.left) / scale,
        top: (rect.top - rootRect.top) / scale,
        width: rect.width / scale,
        height: rect.height / scale,
        file: !!child?.classList.contains("node-card")
      }] as const;
    }).filter(([id]) => Boolean(id));
  });
  return new Map(entries);
}

/** Every file a drawn line, wire, or closed-folder conduit of the 2D map touches: ranked files as against loose ones. */
async function joinedFiles(page: Page): Promise<Set<string>> {
  return new Set(await page.evaluate(() => [
    ...[...document.querySelectorAll<SVGElement>("#map-connections .connection-path")]
      .flatMap(path => [path.dataset.sourceId ?? "", path.dataset.targetId ?? ""]),
    ...[...document.querySelectorAll<SVGElement>("#map-connections .directory-conduit")]
      .flatMap(path => [path.dataset.fromEntity ?? "", path.dataset.toEntity ?? ""])
      .filter(entity => entity.startsWith("file:"))
      .map(entity => entity.slice("file:".length))
  ].filter(Boolean)));
}

test("2D Structure/Flow toolbar toggle syncs with Tuning, defaults calm in Structure, shows neutral indicator with exact count, and switches cleanly to Flow", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page, {});

  // 1. Directory with zero files/connections: defaults to Structure with Flow unlit; switching to Flow encodes it in URL.
  await page.goto("/?view=local&dir=packages/engine/src");
  await settled2D(page);
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });
  const gridBtn = page.getByRole("button", { name: "Structure", exact: true });
  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(flowBtn).toBeVisible();
  await expect(gridBtn).toBeVisible();
  await expect(showConnsBtn).toBeVisible();
  await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
  await expect(flowBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#tuning-directory-layout")).toHaveCount(0);
  await expect(page.locator("#map-connections")).toHaveAttribute("data-unshown-connections", "0");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  await expect(flowBtn).not.toHaveClass(/has-unshown-connections/);

  await flowBtn.click();
  await settled2D(page);
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(gridBtn).toHaveAttribute("aria-pressed", "false");
  expect(linkOf(page).cards).toBe("flow");

  await gridBtn.click();
  await settled2D(page);
  await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
  await expect(flowBtn).toHaveAttribute("aria-pressed", "false");
  expect(linkOf(page).cards).toBe("structure");

  // 2. Estate root in default 2D Structure: opening Portal stays calm (0 wires, non-overlapping hierarchical packing,
  //    all surviving root boxes preserved) and marks Show connections with exact count (1) instead of pulling into Flow.
  await page.goto(`/samples/estate/?s=${linkCode({
    start: "cards",
    held: ["."]
  })}`);
  await settled2D(page);
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);
  await expect(page.locator("#map-connections")).toHaveAttribute("data-unshown-connections", "0");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);

  const beforePortal = await layoutItems(page);
  await page.locator('#map-container .local-directory-closed[data-directory="Portal"] .local-directory-open').click();
  await settled2D(page);
  const afterPortal = await layoutItems(page);

  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);
  expect(afterPortal.has("Portal"), "closed Portal box replaced by its contents").toBe(false);
  expect([...afterPortal.keys()].some(id => id.startsWith("Portal/")), "Portal's opened children rendered").toBe(true);
  for (const [id] of beforePortal) {
    if (id === "Portal") continue;
    expect(afterPortal.get(id), `surviving root item ${id}`).toBeDefined();
  }
  const afterEntries = [...afterPortal.entries()];
  const cardOverlaps: string[] = [];
  for (let i = 0; i < afterEntries.length; i += 1) {
    const [idA, a] = afterEntries[i];
    for (let j = i + 1; j < afterEntries.length; j += 1) {
      const [idB, b] = afterEntries[j];
      if (Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left) > 1
        && Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > 1) {
        cardOverlaps.push(`${idA} overlaps ${idB}`);
      }
    }
  }
  expect(cardOverlaps, "non-overlapping Structure packing after opening Portal").toEqual([]);
  const columnCount = new Set(afterEntries.map(([, item]) => item.col)).size;
  expect(columnCount, "multi-column Structure packing").toBeGreaterThanOrEqual(2);
  expect(columnCount, "Structure packing does not flatten into one row").toBeLessThan(afterPortal.size);
  await expect(page.locator("#map-connections")).toHaveAttribute("data-unshown-connections", "1");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", "1 connection hidden among shown files. Show connections to draw them.");
  await expect(flowBtn).not.toHaveClass(/has-unshown-connections/);

  // 3. Connected folder (`scripts`) in 2D Structure shows the neutral indicator on Show connections with exact pair count and switches cleanly to Flow on press.
  await page.goto(`/?s=${linkCode({
    start: "cards",
    held: ["scripts/"]
  })}`);
  await settled2D(page);
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);
  const countAttr = await page.locator("#map-connections").getAttribute("data-unshown-connections");
  const count = Number(countAttr);
  expect(count).toBeGreaterThan(3);
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", `${count} connections hidden among shown files. Show connections to draw them.`);

  // Toggling Show connections On in 2D Structure draws resting gutter wires without moving cards, and clears the dot.
  await showConnsBtn.click();
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  expect(await page.locator("#map-connections .connection-path.structure-hover-wire").count()).toBe(count);
  await showConnsBtn.click();
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);

  await flowBtn.click();
  await settled2D(page);
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  expect(await page.locator("#map-connections path.connection-path.gathered").count()).toBe(count);
});

test("2D Structure card hover highlights connected partner cards, draws clean on-demand gutter wires, and fades unrelated cards", async ({ page }) => {
  test.setTimeout(60_000);
  await seed2D(page, {});
  await page.goto(`/?s=${linkCode({
    start: "cards",
    held: ["packages/explorer/src/client/"],
    settings: { localMap: { directoryLayout: "structure" } }
  })}`);
  await settled2D(page);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await page.waitForTimeout(350);
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);
  expect(Number(await page.locator("#map-connections").getAttribute("data-unshown-connections"))).toBeGreaterThan(20);

  // Pick a card with both connected partners on screen and unrelated cards on screen (`palette.ts` is used by multiple client modules).
  const targetId = "packages/explorer/src/client/palette.ts";
  const card = page.locator(`#map-container .node-card[data-id="${targetId}"]`);
  await expect(card).toBeVisible();
  // The transparent title belongs to the file at Fit. Point at its actual pixels.
  const header = await card.locator(".node-title").boundingBox();
  expect(header).not.toBeNull();
  await page.mouse.move(header!.x + header!.width / 2, header!.y + header!.height / 2);
  await expect(page.locator("#map-container")).toHaveClass(/flow-hover/);
  await page.waitForTimeout(220);

  const hoverState = await page.evaluate((subjectId) => {
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(el => ({
      id: el.dataset.id ?? "",
      lit: el.classList.contains("flow-lit"),
      testBacked: el.classList.contains("test-backed"),
      docBacked: el.classList.contains("doc-backed"),
      opacity: Number(getComputedStyle(el).opacity),
      testHaloOpacity: el.classList.contains("test-backed") ? Number(getComputedStyle(el, "::before").opacity) : null,
      docHaloOpacity: el.classList.contains("doc-backed") ? Number(getComputedStyle(el, "::after").opacity) : null
    }));
    const boxes = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed")].map(el => ({
      directory: el.dataset.directory, opacity: Number(getComputedStyle(el).opacity)
    }));
    const paths = document.querySelectorAll("#map-connections .connection-path").length;
    return {
      subject: cards.find(c => c.id === subjectId),
      litPartners: cards.filter(c => c.id !== subjectId && c.lit),
      dimmedCards: cards.filter(c => !c.lit),
      boxes,
      paths
    };
  }, targetId);

  expect(hoverState.paths, "hovering a card in 2D Structure draws its clean on-demand gutter wires").toBeGreaterThan(0);
  expect(hoverState.subject?.lit).toBe(true);
  expect(hoverState.subject?.opacity).toBe(1);
  expect(hoverState.litPartners.length, "connected partner cards remain lit").toBeGreaterThan(0);
  for (const partner of hoverState.litPartners) expect(partner.opacity, partner.id).toBe(1);
  expect(hoverState.dimmedCards.length, "unrelated cards fade").toBeGreaterThan(0);
  for (const dimmed of hoverState.dimmedCards) {
    expect(dimmed.opacity, dimmed.id).toBeLessThan(0.8);
    if (dimmed.testBacked) expect(dimmed.testHaloOpacity, `${dimmed.id} sheds the tests' green ring while dimmed`).toBe(0);
    if (dimmed.docBacked) expect(dimmed.docHaloOpacity, `${dimmed.id} sheds the documentation's purple edge while dimmed`).toBe(0);
  }
  expect(hoverState.dimmedCards.some(card => card.testBacked), "at least one dimmed card is test-backed to exercise the ring's fade").toBe(true);
  expect(hoverState.dimmedCards.some(card => card.docBacked), "at least one dimmed card is documented to exercise the edge's fade").toBe(true);
  const destinations = ["panels", "persistence", "views"].map(dir => `packages/explorer/src/client/${dir}`);
  expect(hoverState.boxes.map(box => box.directory)).toEqual(expect.arrayContaining(destinations));
  for (const box of hoverState.boxes) {
    if (destinations.includes(box.directory!)) expect(box.opacity, box.directory).toBe(1);
    else expect(box.opacity, box.directory).toBeLessThan(0.8);
  }

  await page.mouse.move(0, 0);
  await expect(page.locator("#map-container")).not.toHaveClass(/flow-hover/);
});

test("2D Flow keeps ancestor loose blocks in place on opening client with zero design-audit faults", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page, {});

  const ancestors = ["", "packages", "packages/explorer", "packages/explorer/src"];
  const client = "packages/explorer/src/client";
  const inClient = (id: string): boolean => id === client || id.startsWith(`${client}/`);
  const directoryOf = (id: string): string => id.slice(0, Math.max(0, id.lastIndexOf("/")));

  const open = (directories: string[]) => page.goto(`/?s=${linkCode({
    start: "cards",
    held: directories.map(folderAddress),
    cards: "flow",
    settings: { localMap: { directoryLayout: "flow" } }
  })}`);
  await open(ancestors);
  await settled2D(page);
  await expect(page.locator("#tuning-flow-ancestors")).toHaveCount(0);
  const before = await layoutItems(page), joinedBefore = await joinedFiles(page);
  await open([...ancestors, client]);
  await settled2D(page);
  const after = await layoutItems(page), joinedAfter = await joinedFiles(page);

  const loose = [...before].filter(([id, item]) => item.file && after.has(id) && ancestors.includes(directoryOf(id))
    && !joinedBefore.has(id) && !joinedAfter.has(id)).map(([id]) => id);
  const blocks = Object.fromEntries(ancestors.flatMap(directory => {
    const files = loose.filter(id => directoryOf(id) === directory);
    if (!files.length) return [];
    const first = (items: typeof before): number => Math.min(...files.map(id => items.get(id)!.col));
    const firstBefore = first(before);
    // Files of `directory` that stood before its loose block before opening `client` are its own internal ranked
    // anchors; if opening `client` makes `searchFlowShape` wrap earlier ranks (`rows: 4`), the loose block shifts only
    // by the rank-wrapping shift of those own anchors (`maxAnchorAfter + 1`), never past `client`.
    const anchors = [...before]
      .filter(([id, item]) => item.file && after.has(id) && directoryOf(id) === directory && item.col < firstBefore)
      .map(([id]) => id);
    const maxAnchorAfter = anchors.length ? Math.max(...anchors.map(id => after.get(id)!.col)) : firstBefore - 1;
    return [[directory, { files, firstBefore, firstAfter: first(after), maxAnchorAfter }] as const];
  }));
  const boxes = await textBoxes(page, LOCAL_MAP.text);
  expect(boxes.length).toBeGreaterThan(20);
  const overlaps = overlapsAmong(boxes);
  const cut = await truncations(page, LOCAL_MAP.text);
  expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);

  const clientCols = [...after].filter(([id]) => inClient(id)).map(([, item]) => item.col);
  expect(clientCols.length, "client's items rendered").toBeGreaterThan(0);
  const clientLast = Math.max(...clientCols);
  expect(Object.keys(blocks), "client's ancestors hold loose files, the root's among them").toContain("");
  for (const [directory, block] of Object.entries(blocks)) {
    expect(block.firstAfter, `local keeps ${directory || "the root"}'s loose files anchored right after its own ranked block rather than flinging them past client`).toBeLessThanOrEqual(block.maxAnchorAfter + 1);
    expect(block.firstAfter, `${directory || "the root"}'s loose block stays before client's last column`).toBeLessThanOrEqual(clientLast);
  }
});

test("3D Structure bug fixes: hub hover submits zero ghost reference wires and legend omits References at rest", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&dir=&layout=structure");
  await settled3D(page);
  await page.mouse.move(5, 5);

  const restLinks = await renderedLinks(page);
  const restRefs = restLinks.filter(referenceWire);
  expect(restRefs.length).toBeGreaterThan(30);
  expect(restRefs.filter(link => link.visible)).toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", `${restRefs.length} connections hidden among shown files. Show connections to draw them.`);
  await expect(page.getByRole("button", { name: "Flow", exact: true })).not.toHaveClass(/has-unshown-connections/);

  // Hover directory hub `directory:Database` and wait past pointer rest (350 ms).
  const nodes = await renderedNodes(page);
  const hub = nodes.find(node => node.directory === "Database");
  expect(hub, "Database hub visible in Estate Whole").toBeDefined();
  await page.mouse.move(hub!.x, hub!.y);
  await expect(page.locator(".force-graph-actions")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".force-graph-actions")).toHaveAttribute("data-node-id", hub!.id);
  await renderedFrames(page);

  const hoverLinks = (await renderedLinks(page)).filter(referenceWire);
  expect(hoverLinks.filter(link => link.visible), "Case 2 hub hover submits zero GPU reference wires").toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");
});

test("3D Show Connections unifies Structure (quiet rest, hover/pin reveal, On resting web, always-on paths) and retires Tuning Structure Lines", async ({ page }) => {
  test.setTimeout(120_000);
  await observeGraph(page);

  // 1. Open unpinned Estate Whole in 3D Structure: Tuning → Structure Lines is retired; Show connections starts Off with honest hidden count.
  await page.goto("/samples/estate/?view=local&mode=3d&dir=&layout=structure");
  await settled3D(page);
  await page.mouse.move(5, 5);

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(page.locator("#tuning-force-structure-lines")).toHaveCount(0);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");

  const restRefs = (await renderedLinks(page)).filter(referenceWire);
  expect(restRefs.length).toBeGreaterThan(30);
  expect(restRefs.filter(link => link.visible)).toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", `${restRefs.length} connections hidden among shown files. Show connections to draw them.`);

  // 2. Hovering a single file sphere with Show Connections Off draws its incident reference wires cleanly.
  const targetFile = "Contracts/IPaymentHub.cs";
  const sphere = (await renderedNodes(page)).find(node => node.id === targetFile)!;
  expect(sphere).toBeDefined();
  await page.mouse.move(sphere.x, sphere.y);
  await expect(page.locator(".force-graph-actions")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".force-graph-actions")).toHaveAttribute("data-node-id", targetFile);
  await renderedFrames(page);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length).toBeGreaterThan(0);
  await expect(page.locator("#spatial-legend")).toContainText("References");

  // Moving off returns to quiet rest.
  await page.mouse.move(5, 5);
  await expect(page.locator(".force-graph-actions")).toBeHidden({ timeout: 5_000 });
  await renderedFrames(page);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible)).toHaveLength(0);

  // 3. Toggling Show Connections On reveals all resting reference wires immediately with zero hidden-count dot.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length).toBe(restRefs.length);
  await expect(page.locator("#spatial-legend")).toContainText("References");

  // Toggling back Off restores quiet rest immediately.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible)).toHaveLength(0);

  // 4. Explicit From → To path in 3D Structure ALWAYS draws sequential path chords even with Show Connections Off.
  await page.goto(`/samples/estate/?s=${linkCode({
    start: "room",
    room: "structure",
    subject: "Portal/Pages/Default.aspx",
    held: ["Portal/Pages/Default.aspx"],
    to: "Database/SqlServer/dbo.Payment.sql"
  })}`);
  await settled3D(page);
  await page.mouse.move(5, 5);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length, "explicit path always draws sequential path edges even with Show Connections Off").toBeGreaterThan(5);
  await expect(page.locator("#spatial-legend")).toContainText("Path");
});

test("3D Flow reports the hidden wires in an opened folder and restores their count after showing them", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);

  const directory = "packages/engine/src/live-docs/history";
  await page.goto(`/?view=local&mode=3d&layout=flow&dir=${directory}`);
  await settled3D(page);

  // A translucent neighbour can stand between the eye and the centre of history.
  // Press its own name and check the files against the scan before counting wires.
  const members = (await loadGraph(page, "/")).nodes.map(node => node.id).filter(id => id.startsWith(`${directory}/`)).sort();
  expect(members.length).toBeGreaterThan(1);
  expect((await renderedNodes(page)).some(node => node.id === `shell:${directory}`)).toBe(true);
  await page.locator(`button[data-node-id="shell:${directory}"]`).click();
  await settled3D(page);
  expect((await renderedNodes(page)).map(node => node.id).filter(id => id.startsWith(`${directory}/`)).sort()).toEqual(members);
  await page.mouse.move(5, 5);
  await renderedFrames(page);

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/, { timeout: 10_000 });
  const offTitle = await showConnsBtn.getAttribute("title");
  expect(offTitle).toMatch(/^[1-9]\d* connections hidden among shown files\./);

  // Showing the resting wires clears the dot immediately.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);

  // Hiding them restores the exact count.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", offTitle!);
});

test("2D Flow Quiet Isolate keeps #map-connections active in a leaf folder with zero closed subdirectories and reveals card-body wires", async ({ page }) => {
  await page.goto("/?view=local&mode=2d&dir=packages/engine/src/live-docs/history");
  await settled2D(page);
  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await settled2D(page);
  await page.waitForSelector("#map-connections .connection-path", { state: "attached", timeout: 20_000 });

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await showConnsBtn.click();
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);

  // Even with zero closed subdirectories (conduitsDrawn === 0), #map-connections stays data-active="true" (opacity: 1)
  // while resting non-revealed wires stay hidden at opacity: 0.
  const quietState = await page.evaluate(() => {
    const overlay = document.getElementById("map-connections")!;
    const firstWire = overlay.querySelector<SVGElement>(".connection-path:not(.bundle-run)")!;
    return {
      active: overlay.dataset.active,
      overlayOpacity: Number(getComputedStyle(overlay).opacity),
      quietClass: overlay.classList.contains("quiet-isolate"),
      restingWireOpacity: Number(getComputedStyle(firstWire).opacity)
    };
  });
  expect(quietState.active).toBe("true");
  expect(quietState.overlayOpacity).toBe(1);
  expect(quietState.quietClass).toBe(true);
  expect(quietState.restingWireOpacity).toBe(0);

  // Clicking a connected card body (`summary.ts`) toggles activeHopId and lights its exact wires visibly (opacity > 0.5).
  const summaryCard = page.locator('#map-container .node-card[data-id="packages/engine/src/live-docs/history/summary.ts"]');
  await expect(summaryCard).toBeVisible();
  const box = (await summaryCard.boundingBox())!;
  await page.mouse.click(box.x + box.width - 6, box.y + box.height - 6);
  await expect(summaryCard).toHaveClass(/hop-focused/);
  const revealed = await page.evaluate(() => {
    const paths = [...document.querySelectorAll<SVGElement>("#map-connections .connection-path.quiet-revealed:not(.bundle-run)")];
    return {
      count: paths.length,
      visibleCount: paths.filter(p => Number(getComputedStyle(p).opacity) > 0.5).length
    };
  });
  expect(revealed.count).toBeGreaterThan(0);
  expect(revealed.visibleCount).toBe(revealed.count);

  // Keyboard parity: Enter and Space on a focused `.node-card` toggle hop focus without opening the Reader,
  // while Enter on `.local-file-name` opens the Reader.
  await summaryCard.focus();
  await page.keyboard.press("Enter");
  await expect(summaryCard).not.toHaveClass(/hop-focused/);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);

  await summaryCard.focus();
  await page.keyboard.press("Space");
  await expect(summaryCard).toHaveClass(/hop-focused/);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);

  await summaryCard.locator(".local-file-name").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/);
});
