import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { LOST_GRACE_MS, WEBGL_LOST } from "../../packages/explorer/src/client/views/webgl-support";
import { observeGraph, renderedNodes } from "./force-graph-observation";

/**
 * The 3D map's WebGL context taken back in the middle of a session and given back (2026-12-04): what a remote desktop
 * session that disconnects and reconnects, a driver reset or a browser that takes the context from a tab it put away all
 * do, imitated here with the `WEBGL_lose_context` extension on the page's own context.
 *
 * Measured before the mend, on the card and in software alike: while lost, the picture was blank and its names floated
 * over the blank; a press where a sphere had stood pinned that file, unseen; given back, the picture returned whole; never
 * given back, it stayed blank without a word, and a switch to 2D and back to 3D showed a white page with a broken image
 * and the names (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Screenshots/3d-in-software/`).
 *
 * Now: while lost, nothing of the picture is shown or takes a press, and the 3D control says why 3D is not offered; given
 * back within the grace, the picture returns where it stood; not given back, the person is shown the 2D map of the same
 * subject, and when the browser gives the context back, 3D again.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const FILE = "PaymentService/PaymentService.cs";
const ADDRESS = `/samples/estate/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: FILE,
  pinSet: { entries: [{ nodeId: FILE, symbol: "*" }] } })}`;

type Watched = { lose: { loseContext(): void; restoreContext(): void }; draws: number; triangles: number };

/** The picture at rest, and the page's own context's lose extension and draws watched. */
async function arrive(page: Page): Promise<void> {
  await observeGraph(page);
  await page.goto(ADDRESS);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.mouse.move(5, 790);
  await page.evaluate(() => {
    const w = window as unknown as { watched: Watched; renderedGraph: { renderer: { render(...a: unknown[]): void; info: { render: { triangles: number } } } } };
    const gl = document.querySelector<HTMLCanvasElement>("#graph-svg canvas")!.getContext("webgl2")!;
    w.watched = { lose: gl.getExtension("WEBGL_lose_context")!, draws: 0, triangles: 0 };
    const renderer = w.renderedGraph.renderer, render = renderer.render.bind(renderer);
    renderer.render = (...args: unknown[]) => { render(...args); w.watched.draws++; w.watched.triangles = renderer.info.render.triangles; };
  });
}

const watched = (page: Page): Promise<{ draws: number; triangles: number; lost: boolean }> => page.evaluate(() => {
  const w = window as unknown as { watched: Watched };
  return { draws: w.watched.draws, triangles: w.watched.triangles, lost: document.querySelector<HTMLCanvasElement>("#graph-svg canvas")!.getContext("webgl2")!.isContextLost() };
});
const lose = (page: Page) => page.evaluate(() => (window as unknown as { watched: Watched }).watched.lose.loseContext());
const restore = (page: Page) => page.evaluate(() => (window as unknown as { watched: Watched }).watched.lose.restoreContext());
const threeD = (page: Page) => page.getByRole("button", { name: "3D", exact: true });
const pins = (page: Page): string[] => decompressSnapshot(new URL(page.url()).searchParams.get("s")!).pinSet.entries.map(pin => pin.nodeId).sort();

/** A draw at full strength, by a small turn of the camera on bare ground: the triangles the picture holds. */
async function drawn(page: Page): Promise<number> {
  await page.mouse.move(1200, 150); await page.mouse.down(); await page.mouse.move(1192, 152, { steps: 3 }); await page.mouse.up();
  await page.mouse.move(5, 790);
  await expect.poll(async () => (await watched(page)).draws, { message: "the picture is drawn again" }).toBeGreaterThan(0);
  return (await watched(page)).triangles;
}

test("a context lost and given back within the grace: nothing is shown or pressed meanwhile, the 3D control says why, and the picture returns whole", async ({ page }) => {
  await arrive(page);
  const before = await drawn(page);
  expect(before, "the picture drew something").toBeGreaterThan(0);
  const other = (await renderedNodes(page)).find(node => node.id !== FILE && node.directory === undefined)!;
  expect(other, "another sphere stands in the picture").toBeDefined();

  await lose(page);
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-context-lost", "true");
  // Nothing of the picture is shown: no name floats over the blank.
  await expect(page.locator("#graph-svg .force-graph-label").filter({ visible: true })).toHaveCount(0);
  await expect(threeD(page)).toHaveAttribute("aria-disabled", "true");
  await expect(threeD(page)).toHaveAttribute("title", WEBGL_LOST);
  // A press where a sphere stood pins nothing no one could see.
  await page.mouse.click(other.x, other.y);
  await page.waitForTimeout(300);
  expect(pins(page), "the press while lost did nothing").toEqual([FILE]);

  await restore(page);
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-context-lost", /.*/);
  await expect(threeD(page)).not.toHaveAttribute("aria-disabled", /.*/);
  await expect(threeD(page)).toHaveAttribute("aria-pressed", "true");
  // Given back, the next frame draws everything again, without being asked: the same triangles as before.
  await page.evaluate(() => { (window as unknown as { watched: Watched }).watched.draws = 0; });
  await expect.poll(async () => (await watched(page)).draws, { message: "the picture is drawn again once given back" }).toBeGreaterThan(0);
  expect((await watched(page)).triangles, "the picture returns whole").toBe(before);
  await expect(page.locator("#graph-svg .force-graph-label").filter({ visible: true }).first()).toBeVisible();
});

test("a context never given back: the 2D map of the same subject after the grace, 3D not offered and saying why, and 3D again once given back", async ({ page }) => {
  test.setTimeout(60_000);
  await arrive(page);
  expect(await drawn(page)).toBeGreaterThan(0);
  const spheres = (await renderedNodes(page)).map(node => node.id).sort();
  await lose(page);
  // Within the grace the person still stands in 3D, waiting for the browser.
  await page.waitForTimeout(LOST_GRACE_MS / 4);
  await expect(threeD(page)).toHaveAttribute("aria-pressed", "true");
  // Past it, the 2D map of the same subject, and the address says so.
  await expect(page.locator("#view-map")).toHaveClass(/\bactive\b/, { timeout: LOST_GRACE_MS + 10_000 });
  await expect(page.locator(`#map-container .node-card[data-id="${FILE}"]`)).toBeVisible();
  const shown = decompressSnapshot(new URL(page.url()).searchParams.get("s")!);
  expect(shown).toMatchObject({ perspective: "2d", selectedNodeId: FILE });
  await expect(threeD(page)).toHaveAttribute("aria-disabled", "true");
  await expect(threeD(page)).toHaveAttribute("title", WEBGL_LOST);
  // The change of perspective has played out: the toolbar takes presses again.
  await expect(page.getByRole("button", { name: "2D", exact: true })).toBeEnabled({ timeout: 15_000 });
  // A press of 3D while the browser holds it back shows no blank picture: it does nothing. (Forced: Playwright will not
  // press a control marked unavailable, which a person can.)
  await threeD(page).click({ force: true });
  await page.waitForTimeout(500);
  await expect(page.locator("#view-map")).toHaveClass(/\bactive\b/);

  await restore(page);
  // Given back, the person the loss moved is shown 3D again, the picture drawn whole, the pin kept.
  await expect(page.locator("#view-graph")).toHaveClass(/\bactive\b/, { timeout: 10_000 });
  await expect(threeD(page)).toHaveAttribute("aria-pressed", "true");
  await expect(threeD(page)).not.toHaveAttribute("aria-disabled", /.*/);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { watched: Watched }).watched.draws = 0; });
  expect(await drawn(page), "the picture is drawn again").toBeGreaterThan(0);
  expect((await renderedNodes(page)).map(node => node.id).sort(), "the same spheres as before").toEqual(spheres);
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-context-lost", /.*/);
  expect(pins(page)).toEqual([FILE]);
});
