import { expect, test, type Page } from "@playwright/test";
import type { Scene } from "three";

import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { fileIn, folderAddress, linkCode, linkOf } from "./link-state";
import { loadGraph, localMapSettled } from "./still-picture";

test.use({ viewport: { width: 1440, height: 960 } });

async function settled(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
}

/**
 * A file that stands alone, of no group: the C# Rosetta program's project file, which references no project and which
 * no solution names. The estate held one, Estate.sln, until its readers read a solution (2026-11-21): it now depends on
 * the five projects it names, so none of the estate's files stands alone.
 */
const LONE_SAMPLE = "/samples/rosetta/csharp/";
const LONE = "Rosetta.csproj";
const LONE_DIRECTORY = "src/Models";

test("whole overview finds isolated files and returns to the independent directory and pins", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);
  await page.goto(`${LONE_SAMPLE}?view=local&mode=3d&dir=${LONE_DIRECTORY}&layout=flow`);
  await settled(page);
  const before = await renderedNodes(page);
  const local = before.map(node => node.id).sort();
  // Under the default next-step horizon, an unreached isolated component stands outside the local picture until Whole is opened.
  expect(before.find(node => node.id === LONE)).toBeUndefined();
  const whole = page.getByRole("button", { name: "Whole", exact: true });
  await expect(whole).toHaveAttribute("aria-pressed", "false");
  await whole.click();
  await expect(whole).toHaveAttribute("aria-pressed", "true");
  await settled(page);
  const everything = await renderedNodes(page);
  expect(everything.find(node => node.id === LONE)?.opacity, "the whole picture shows the lone file in full").toBeGreaterThan(0.6);
  expect(linkOf(page).openFolders).toEqual([folderAddress(LONE_DIRECTORY), "."]);
  // A lone file is named at rest only when its sphere draws large enough (2026-11-02); hovering it names it at once.
  const sphere = everything.find(node => node.id === LONE)!;
  await page.mouse.move(sphere.x, sphere.y);
  const orphan = page.locator(`.force-graph-label[data-node-id="${LONE}"]`);
  await expect(orphan).toBeVisible();
  await orphan.click();
  await expect(orphan).toHaveAttribute("aria-pressed", "true");
  await whole.click();
  await expect(whole).toHaveAttribute("aria-pressed", "false");
  await settled(page);
  expect(linkOf(page)).toMatchObject({ subject: null, openFolders: [folderAddress(LONE_DIRECTORY)], pins: [LONE] });
  // Back in the local picture the pinned lone file stands in full alongside the directory's local members.
  const returned = await renderedNodes(page);
  expect(returned.map(node => node.id).sort()).toEqual([...local, LONE].sort());
  expect(returned.find(node => node.id === LONE)?.opacity).toBeGreaterThan(0.6);
  // A portable pin set retains its independent directory and the newly discovered orphan after reload.
  await page.reload();
  await settled(page);
  expect(linkOf(page).openFolders).toEqual([folderAddress(LONE_DIRECTORY)]);
  // The pinned file is named at rest, and pressing its name lets it go.
  await expect(orphan).toBeVisible();
  await orphan.click();
  await settled(page);
  expect(linkOf(page).pins).toEqual([]);
  expect((await renderedNodes(page)).map(node => node.id).sort()).toEqual(local);
});

test("directory discovery survives a layout switch without opening or pinning its subtree, beside its reader", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  // Bare hubs discover; a Skin frontier cell instead opens its directory.
  await page.goto(`/samples/estate/?s=${linkCode({ start: "room", room: "structure", settings: { forceGraph: { groupWrappers: "off" } } })}`);
  await settled(page);
  // A hub not asked about is named on approach or hover (2026-11-02): hovering it names it for the click.
  const hoverHub = async (id: string): Promise<void> => {
    const hub = (await renderedNodes(page)).find(node => node.id === id)!;
    await page.mouse.move(hub.x, hub.y);
    await page.locator(`.force-graph-label[data-node-id="${id}"]`).waitFor({ state: "visible" });
  };
  // The estate's databases: none of their files reaches the group of Estate.sln and the five projects it names (read
  // since 2026-11-21), whose seed it is as its most connected file. Portal no longer serves, since Portal.csproj is of
  // that group.
  await hoverHub("directory:Database");
  await page.locator('.force-graph-label[data-node-id="directory:Database"]').click();
  await settled(page);
  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await settled(page);
  expect(linkOf(page)).toMatchObject({ found: "Database/", openFolders: [], pins: [], subject: null });
  const nodes = await renderedNodes(page);
  expect(nodes.map(node => node.id)).toContain("Database/SqlServer/dbo.usp_PostPayment.sql");
  // A group the directory does not reach is not discovered with it; its seed stands dimmed (2026-11-02).
  expect(nodes.find(node => node.id === "Estate.sln")?.opacity).toBeLessThan(0.5);
  const reader = (await page.locator("#detail-panel").boundingBox())!;
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  const controls = (await page.locator(".perspective-controls").boundingBox())!;
  for (const node of nodes) {
    expect(node.depth).toBeGreaterThan(-1); expect(node.depth).toBeLessThan(1);
    expect(node.x - node.screenRadius).toBeGreaterThan(frame.x);
    expect(node.x + node.screenRadius).toBeLessThan(reader.x);
    expect(node.y - node.screenRadius).toBeGreaterThan(frame.y);
    expect(node.y + node.screenRadius).toBeLessThan(controls.y);
  }
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await settled(page);
  await hoverHub("directory:Database");
  await page.locator('.force-graph-label[data-node-id="directory:Database"]').click();
  expect(linkOf(page).found).toBeUndefined();
  expect(linkOf(page).openFolders.length).toBe(0);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
});

test("a lone file settles, small body jitter pins it, and a moving name releases the pressed identity", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.goto(`${LONE_SAMPLE}?view=local&mode=3d&node=${LONE}`);
  await settled(page);
  // Under the default next-step horizon, a lone file stands in full with no unreached unrelated group seeds beside it.
  const nodes = await renderedNodes(page);
  const only = nodes.find(node => node.id === LONE)!;
  expect(only.opacity).toBeGreaterThan(0.6);
  const seeds = nodes.filter(node => node.id !== LONE);
  expect(seeds.length, "next-step horizon omits unreached disconnected components").toBe(0);
  await page.mouse.move(only.x, only.y);
  await page.mouse.down();
  await page.mouse.move(only.x + 3, only.y + 1, { steps: 3 });
  await page.mouse.up();
  expect(linkOf(page).pins).toEqual([LONE]);
  const name = page.locator(`.force-graph-focus[data-node-id="${LONE}"], .force-graph-label[data-node-id="${LONE}"]`);
  const box = (await name.boundingBox())!;
  const pressed = await name.elementHandle();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // Reproduce a layout moving the name between the user's press and release, through real pointer capture.
  await pressed!.evaluate(element => { (element as HTMLElement).style.translate = "80px 0"; });
  await page.mouse.up();
  // Pointer capture delivers the press on the moving label. It comes after the first press's half second, and takes back
  // that pin alone: the file the link selected stays the subject.
  await expect.poll(() => linkOf(page).pins).toEqual([]);
  expect(linkOf(page).subject).toBe(LONE);
});

for (const scope of ["directory", "pins"] as const) {
  test(`${scope} without a selected subject keeps its identities through both perspective transitions`, async ({ page }) => {
    test.setTimeout(90_000);
    await observeGraph(page);
    const snapshot = { room: "structure" as const, ...(scope === "directory" ? { held: ["Portal/"], settings: { forceGraph: { groupWrappers: "off" as const } } }
        : { held: ["Portal/Services/GatewayClient.cs", "Estate.sln"] }) };
    await page.goto(`/samples/estate/?s=${linkCode(snapshot)}`);
    await localMapSettled(page);
    const before = linkOf(page);
    const identities = await page.locator("#map-container .node-card, #map-container .local-directory-closed").evaluateAll(elements => elements.map(element => {
      const item = element as HTMLElement;
      return item.classList.contains("node-card") ? item.dataset.id! : `directory:${item.dataset.directory!}`;
    }));
    expect(identities.length).toBeGreaterThan(1);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    const bridge = page.locator(".perspective-transition[data-graph-files]");
    await expect(bridge).toBeVisible();
    const presented = await renderedNodes(page);
    expect(presented.some(node => identities.includes(node.id))).toBe(true);
    // This bare-hub journey explicitly uses Off; Skin cells and single-file representatives need their own correspondence checks.
    if (scope === "directory") {
      const closed = identities.filter(id => id.startsWith("directory:Portal/"));
      expect(closed.length).toBeGreaterThan(0);
      for (const id of closed) expect(presented.map(node => node.id)).toContain(id);
    }
    await expect(bridge).toHaveCount(0);
    await settled(page);
    const heldId = scope === "pins" ? fileIn(before.pins.at(-1)!)! : null;
    const held = heldId ? (await renderedNodes(page)).find(node => node.id === heldId)! : null;
    // Where the name stands on the very frame it comes: a moment later it is on its way.
    const first = held ? await page.evaluateHandle(id => ({ x: new Promise<number>(resolve => {
      const watch = new MutationObserver(() => {
        const name = document.querySelector<HTMLElement>(`.perspective-file-name[data-node-id="${id}"]`);
        if (!name?.style.left) return;
        watch.disconnect();
        resolve(name.parentElement!.getBoundingClientRect().left + parseFloat(name.style.left));
      });
      watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    }) }), held.id) : null;
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await expect(bridge).toBeVisible();
    if (held) {
      expect(Math.abs(await first!.evaluate(({ x }) => x) - held.x)).toBeLessThan(2);
      // The animation's name sits below the sphere; its horizontal identity must not travel to an unrelated card.
    }
    await expect(bridge).toHaveCount(0);
    await localMapSettled(page);
    expect(linkOf(page)).toMatchObject({ subject: null, pins: before.pins, openFolders: before.openFolders });
    const after = await page.locator("#map-container .node-card, #map-container .local-directory-closed").evaluateAll(elements => elements.map(element => {
      const item = element as HTMLElement;
      return item.classList.contains("node-card") ? item.dataset.id! : `directory:${item.dataset.directory!}`;
    }));
    expect(after.sort()).toEqual(identities.sort());
  });
}

for (const groupWrappers of ["skin", "off"] as const) {
  test(`Whole in Structure with ${groupWrappers} shows every file and hub, then restores independent local retention`, async ({ page }) => {
    test.setTimeout(60_000);
    await observeGraph(page);
    const snapshot = { start: "room" as const, room: "structure" as const, held: ["Estate.sln", "Portal/"], settings: { forceGraph: { groupWrappers } } };
    await page.goto(`/samples/estate/?s=${linkCode(snapshot)}`);
    await settled(page);
    const local = (await renderedNodes(page)).map(node => node.id).sort();
    const before = linkOf(page);
    const whole = page.getByRole("button", { name: "Whole", exact: true });
    await whole.click();
    await expect(whole).toHaveAttribute("aria-pressed", "true");
    await settled(page);
    const graph = await loadGraph(page, "/samples/estate/");
    const expected = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset", [], "structure");
    expect((await renderedNodes(page)).map(node => node.id).sort(), "Whole includes every filtered file and its directory hubs")
      .toEqual(expected.nodes.map(node => node.id).sort());
    const files = expected.nodes.filter(node => node.directoryPath === undefined).length;
    await expect(page.locator("#stats-line")).toContainText(`${files} of ${files} files shown`);
    const wrapped = await page.evaluate(() => {
      const { scene } = (window as unknown as { renderedGraph: { scene: Scene } }).renderedGraph;
      let seeds: string[] = [];
      scene.traverse(object => { if (object.name === "Spatial wrappers") seeds = object.userData.spatialWrappers.seeds; });
      return seeds;
    });
    expect(wrapped, "no collapsed frontier bubble remains in the whole graph").toEqual([]);
    await whole.click();
    await expect(whole).toHaveAttribute("aria-pressed", "false");
    await settled(page);
    expect(linkOf(page)).toMatchObject({ subject: before.subject, openFolders: before.openFolders, pins: before.pins });
    expect((await renderedNodes(page)).map(node => node.id).sort(), "local membership returns after withdrawing only the root opening").toEqual(local);
  });
}

test("a tree many folders deep, opened whole, stands in sight with skins as without", async ({ page }) => {
  // Each open folder kept twice the room of the one in it, so that twelve levels of them threw the files 90,000 units
  // out and the room was gone (from November 8, seen once the board lay round the room, found 2026-12-30).
  test.setTimeout(90_000);
  await observeGraph(page);
  const reach: number[] = [];
  for (const groupWrappers of ["off", "skin"] as const) {
    await page.goto(`/?s=${linkCode({ start: "room", room: "structure", held: ["."], settings: { forceGraph: { groupWrappers } } })}`);
    const files = (await loadGraph(page, "/")).nodes.length;
    await expect.poll(async () => (await renderedNodes(page)).length, { timeout: 30_000 }).toBeGreaterThan(files);
    reach.push(Math.max(...(await renderedNodes(page)).map(({ world: { x, y, z } }) => Math.hypot(x, y, z))));
  }
  expect(reach[1]).toBeLessThan(3 * reach[0]);
});
