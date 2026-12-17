import { chromium, expect, test, type Page } from "@playwright/test";

import { observeGraph, renderedNodes } from "./force-graph-observation";
import { parkPointer } from "./shell-nav";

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
  // The pointer stands on the top bar, away from the picture, and the picture is given a moment to finish any last draw.
  await parkPointer(page);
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
 * it was last drawn). The settle read is the one after a file's sphere of the estate's 3D start is carried a little and
 * let go: the camera stands still through it, so that nothing but the motion asks for a draw, and its last approach to
 * rest, at hundredths of a pixel a tick, holds changes back. In the frame that says rest every sphere is drawn where the
 * motion left it: its centre in the last picture the renderer was asked to draw, put through the camera, stands within
 * a hundredth of a pixel of the motion's own, so that nothing held back is left undrawn. It is read as `aria-busy` turns
 * false, in the frame that turned it, since any later draw (the camera's, a hover's) would draw the places too and hide
 * a rest drawn short. Without the draw at rest it read 0.19 px (2026-12-04); the settle of the start itself could not
 * tell, its camera still easing from the arrival's framing and drawing every frame.
 */
test("a settle draws a change of place only when a person can see it, and draws the picture at rest where it stands", async ({ page }) => {
  await observeGraph(page);
  await page.addInitScript(() => {
    type Entry = { slot: number; enabled: boolean; data: { id: string; x: number; y: number; z: number } };
    type Mesh = { userData: { spatialBatch?: { kind: string; entries: Entry[] } } };
    type Point = { clone(): Point; set(x: number, y: number, z: number): Point; project(camera: unknown): { x: number; y: number } };
    type Scene = { traverse(visit: (object: unknown) => void): void };
    type Renderer = { isWebGLRenderer?: boolean; render(scene: Scene, camera: unknown): void };
    const inspected = window as unknown as {
      renderedGraph?: { scene: Scene; camera: unknown };
      drawnInstance(mesh: Mesh, entry: Entry): { center: Point };
      __THREE_DEVTOOLS__: EventTarget;
      apartAtRest?: { id: string; px: number; spheres: number };
    };
    // Where each sphere stood in the last picture the renderer was asked to draw, its centre as uploaded then: the
    // uploaded places may be brought up to date on a frame that draws nothing, so the screen is what was last drawn.
    let lastDrawn: Array<{ entry: Entry; at: Point }> = [];
    inspected.__THREE_DEVTOOLS__.addEventListener("observe", event => {
      const renderer = (event as CustomEvent<Renderer>).detail;
      if (renderer.isWebGLRenderer !== true) return;
      const render = renderer.render.bind(renderer);
      renderer.render = (scene, camera) => {
        lastDrawn = [];
        scene.traverse(object => {
          const mesh = object as Mesh, batch = mesh.userData.spatialBatch;
          if (batch?.kind === "nodes") for (const entry of batch.entries) lastDrawn.push({ entry, at: inspected.drawnInstance(mesh, entry).center.clone() });
        });
        render(scene, camera);
      };
    });
    /** The sphere drawn farthest on the screen, in the last picture drawn, from where the motion holds it now. */
    const farthest = (): { id: string; px: number; spheres: number } => {
      const { camera } = inspected.renderedGraph!, rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
      let worst = { id: "", px: -1, spheres: 0 };
      for (const { entry, at } of lastDrawn) {
        const a = at.clone().project(camera), b = at.clone().set(entry.data.x, entry.data.y, entry.data.z).project(camera);
        const px = Math.hypot((a.x - b.x) * rect.width / 2, (a.y - b.y) * rect.height / 2);
        worst = { id: px > worst.px ? entry.data.id : worst.id, px: Math.max(px, worst.px), spheres: worst.spheres + 1 };
      }
      return worst;
    };
    document.addEventListener("DOMContentLoaded", () => {
      const map = document.getElementById("graph-svg");
      if (!map) return;
      let wasBusy = false;
      // Called after the task that set the attribute, so after that frame's draw and before any later frame's.
      new MutationObserver(() => {
        const busy = map.getAttribute("aria-busy") === "true";
        if (!busy && wasBusy && !inspected.apartAtRest && inspected.renderedGraph) inspected.apartAtRest = farthest();
        wasBusy = busy;
      }).observe(map, { attributes: true, attributeFilter: ["aria-busy"] });
    });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/samples/estate/?view=local&mode=3d");
  const map = page.locator("#graph-svg");
  await expect(map).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  // A file's sphere over the bare canvas, carried a little way and let go; the pointer then leaves the picture.
  await parkPointer(page);
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  const inside = (await renderedNodes(page)).filter(node => !node.id.startsWith("directory:") && !node.id.startsWith("shell:")
    && node.screenRadius >= 8
    && node.x > box.x + 60 && node.x < box.x + box.width - 60 && node.y > box.y + 60 && node.y < box.y + box.height - 60)
    .sort((a, b) => b.screenRadius - a.screenRadius);
  let grabbed: { id: string; x: number; y: number } | undefined;
  for (const sphere of inside) {
    if (await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x: sphere.x, y: sphere.y }) === "CANVAS") { grabbed = sphere; break; }
  }
  expect(grabbed, "a file's sphere stands over the bare canvas").toBeDefined();
  const undrawnBefore = Number(await map.getAttribute("data-motion-undrawn"));
  await page.evaluate(() => { delete (window as unknown as { apartAtRest?: unknown }).apartAtRest; });
  await page.mouse.move(grabbed!.x, grabbed!.y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step++) await page.mouse.move(grabbed!.x + step * 4, grabbed!.y - step * 2);
  await page.mouse.up();
  await parkPointer(page);
  await expect(map).toHaveAttribute("aria-busy", "true");
  await expect(map).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const undrawn = Number(await map.getAttribute("data-motion-undrawn")) - undrawnBefore;
  expect(undrawn, `the changes of place held back as too small to see, by the page's count, as ${grabbed!.id} settled`).toBeGreaterThan(0);
  const apart = await page.evaluate(() => (window as unknown as { apartAtRest?: { id: string; px: number; spheres: number } }).apartAtRest);
  expect(apart?.spheres ?? 0, "spheres drawn as the picture came to rest").toBeGreaterThan(0);
  expect(apart!.px, `in the frame that said rest, the sphere drawn farthest from where the motion left it, ${apart!.id}, in pixels`).toBeLessThan(0.01);
});
