import { chromium, expect, test, type Page } from "@playwright/test";

import { observeGraph } from "./force-graph-observation";

/**
 * A still 3D picture is not drawn again (2026-12-03). With the picture at rest and no pointer over it, the renderer draws
 * nothing for five seconds, on the browser the suite launches (the graphics card where the container has one) and on a
 * browser that draws WebGL in software, as a machine with no card does. Where a frame costs 130 to 180 ms in software
 * (this repository's 3D start, measured that day: `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
 * 3d-in-software/README.md`), a picture drawn again at every frame would hold the page to a few frames a second while
 * nothing moved. Read by wrapping the renderer's own `render`, so the count is the draws the page asked for.
 */

/** Five seconds at rest, no pointer over the picture: the renderer's draws, and the page's own frames meanwhile. */
async function drawsAtRest(page: Page): Promise<{ draws: number; frames: number }> {
  await observeGraph(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/samples/estate/?view=local&mode=3d");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  // The pointer stands on the sidebar, away from the picture, and the picture is given a moment to finish any last draw.
  await page.mouse.move(40, 700);
  await page.waitForTimeout(1000);
  return page.evaluate(() => new Promise<{ draws: number; frames: number }>(resolve => {
    const renderer = (window as unknown as { renderedGraph: { renderer: { render: (...args: unknown[]) => void } } }).renderedGraph.renderer;
    const original = renderer.render.bind(renderer);
    let draws = 0, frames = 0;
    renderer.render = (...args: unknown[]) => { draws++; original(...args); };
    const started = performance.now();
    const frame = (now: number): void => {
      frames++;
      if (now - started < 5000) requestAnimationFrame(frame);
      else { renderer.render = original; resolve({ draws, frames }); }
    };
    requestAnimationFrame(frame);
  }));
}

test("a still 3D picture is not drawn again: none in five seconds at rest with no pointer over it", async ({ page }) => {
  const { draws, frames } = await drawsAtRest(page);
  expect(frames, "the page's frames went on meanwhile").toBeGreaterThan(30);
  expect(draws, "draws of the renderer in five seconds at rest").toBe(0);
});

test("nor where WebGL is drawn in software", async ({ baseURL }) => {
  test.setTimeout(90_000);
  // Playwright's own launch, which draws WebGL in software (SwiftShader), as a machine with no graphics card does.
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL });
    const { draws, frames } = await drawsAtRest(page);
    expect(frames, "the page's frames went on meanwhile").toBeGreaterThan(30);
    expect(draws, "draws of the renderer in five seconds at rest, in software").toBe(0);
  } finally {
    await browser.close();
  }
});

/**
 * A settle draws a change of place only when a person can see it, and once more at rest (2026-12-04). The page counts the
 * motion's changes of place too small to draw (`data-motion-undrawn`: none of its spheres a quarter of a pixel from where
 * it was last drawn); the estate's 3D start, whose last approach to rest moves its spheres by hundredths of a pixel a
 * tick, holds some back. At rest every sphere is drawn where the motion left it: the places uploaded to the graphics
 * card, put through the camera, stand within a hundredth of a pixel of the motion's own, so that nothing held back is
 * left undrawn.
 */
test("a settle draws a change of place only when a person can see it, and draws the picture at rest where it stands", async ({ page }) => {
  await observeGraph(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/samples/estate/?view=local&mode=3d");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const undrawn = Number(await page.locator("#graph-svg").getAttribute("data-motion-undrawn"));
  expect(undrawn, "the motion's changes of place held back as too small to see, by the page's count").toBeGreaterThan(0);
  const apart = await page.evaluate(() => {
    type Entry = { slot: number; enabled: boolean; data: { id: string; x: number; y: number; z: number } };
    type Mesh = { userData: { spatialBatch?: { kind: string; entries: Entry[] } } };
    type Point = { clone(): Point; set(x: number, y: number, z: number): Point; project(camera: unknown): { x: number; y: number } };
    const inspected = window as unknown as {
      renderedGraph: { scene: { traverse(visit: (object: unknown) => void): void }; camera: unknown };
      drawnInstance(mesh: Mesh, entry: Entry): { center: Point };
    };
    const { scene, camera } = inspected.renderedGraph, rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
    const rows: Array<{ id: string; px: number }> = [];
    scene.traverse(object => {
      const mesh = object as Mesh, batch = mesh.userData.spatialBatch;
      if (batch?.kind !== "nodes") return;
      for (const entry of batch.entries) {
        const drawn = inspected.drawnInstance(mesh, entry).center;
        const a = drawn.clone().project(camera), b = drawn.clone().set(entry.data.x, entry.data.y, entry.data.z).project(camera);
        rows.push({ id: entry.data.id, px: Math.hypot((a.x - b.x) * rect.width / 2, (a.y - b.y) * rect.height / 2) });
      }
    });
    return rows.sort((a, b) => b.px - a.px);
  });
  expect(apart.length, "spheres drawn").toBeGreaterThan(0);
  expect(apart[0].px, `the sphere drawn farthest from where the motion left it, ${apart[0].id}, in pixels`).toBeLessThan(0.01);
});
