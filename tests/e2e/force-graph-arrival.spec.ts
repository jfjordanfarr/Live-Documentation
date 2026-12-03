import { expect, test, type Page } from "@playwright/test";

import { observeGraph } from "./force-graph-observation";

/**
 * After a press a person makes, the 3D picture arrives: every sphere comes to within a few pixels of where it will rest
 * (2026-12-03). The owner, of the toolbar's Whole, which opens every bubble at once: "it takes a while for things to
 * properly move into their places". Since then, while the picture arrives after such an act, the motion takes a larger
 * part of each frame (`arrivingBudget` in forceGraphLayout.ts) and the page says so (`data-motion-arriving`), back to its
 * ten milliseconds once arrived.
 *
 * Held on the estate sample, a picture that does not grow with this repository, from its 3D start to Whole, and read
 * from the drawn scene alone: each drawn frame's spheres, seen at the end through the final camera, so that a camera's
 * own move is not counted as a sphere's. The arrival is the first frame from which every sphere stays within
 * `ARRIVED_PX` of where it rests; it is bounded in substeps of the motion, which belong to the picture and not to the
 * machine, and the frames drawn while it arrives are bounded too, which is what a person waits through. Each bound is
 * at least twice the most measured, idle and beside load, with the measurements beside it. The page's own word that the
 * picture is arriving must agree with the reading: on from the press, off within `FLAG_SLACK` substeps of the arrival.
 */

test.use({ viewport: { width: 1280, height: 800 } });

/** Within this many pixels of its rest a sphere has arrived. */
const ARRIVED_PX = 3;
/**
 * Substeps from the press to the arrival. Measured on 2026-12-03 (the estate, Whole from its 3D start,
 * 54 spheres): 151, alone three times and beside a second copy of the case four times; twice that, and a little room.
 */
const ARRIVAL_SUBSTEPS = 310;
/** Drawn frames from the press to the arrival. Measured the same day: 151, the same seven times, a substep a frame
 * on so small a picture; twice that, and a little room. */
const ARRIVAL_FRAMES = 310;
/** How far, in substeps, the page's word may end from the arrival read on the screen. Measured: 13, seven times alike; twice that, and a little room. */
const FLAG_SLACK = 30;

/** From now until `framesSince` is asked: every drawn frame's spheres in the world, the substeps and the page's words. */
async function record(page: Page): Promise<void> {
  await page.evaluate(() => {
    type W = { renderedGraph: { scene: { traverse(v: (o: unknown) => void): void } }; renderedFrames?: number;
      drawnInstance(mesh: unknown, entry: unknown): { center: { x: number; y: number; z: number } };
      arrivalFrames?: Frame[]; recordingArrival?: boolean };
    type Frame = { substeps: number; arriving: boolean; busy: boolean; at: Record<string, [number, number, number]> };
    const w = window as unknown as W;
    const read = (): Frame => {
      const at: Record<string, [number, number, number]> = {};
      w.renderedGraph.scene.traverse(object => {
        const mesh = object as { count: number; userData: { spatialBatch?: { kind: string; entries: Array<{ slot: number; enabled: boolean; data: { id: string } }> } } };
        if (mesh.userData.spatialBatch?.kind !== "nodes") return;
        for (const entry of mesh.userData.spatialBatch.entries) {
          if (!entry.enabled || entry.slot < 0 || entry.slot >= mesh.count) continue;
          const c = w.drawnInstance(mesh, entry).center;
          at[entry.data.id] = [c.x, c.y, c.z];
        }
      });
      const g = document.getElementById("graph-svg")!;
      return { substeps: Number(g.dataset.motionSubsteps ?? 0), arriving: g.dataset.motionArriving === "true", busy: g.getAttribute("aria-busy") === "true", at };
    };
    w.arrivalFrames = [read()];
    w.recordingArrival = true;
    let last = w.renderedFrames ?? 0;
    const tick = (): void => {
      if (!w.recordingArrival) return;
      if ((w.renderedFrames ?? 0) !== last) { last = w.renderedFrames ?? 0; w.arrivalFrames!.push(read()); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** The arrival read from the recorded frames through the final camera, and where the page's word ended. */
async function arrival(page: Page): Promise<{ substeps: number; frames: number; flagOff: number | null; spheres: number }> {
  return page.evaluate(({ px }) => {
    type W = { renderedGraph: { camera: { projectionMatrix: { elements: number[] }; matrixWorldInverse: { elements: number[] } } }; arrivalFrames: Frame[]; recordingArrival: boolean };
    type Frame = { substeps: number; arriving: boolean; busy: boolean; at: Record<string, [number, number, number]> };
    const w = window as unknown as W;
    w.recordingArrival = false;
    const frames = w.arrivalFrames, cam = w.renderedGraph.camera;
    const rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
    const mul = (m: number[], v: number[]): number[] => [0, 1, 2, 3].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]);
    const project = (p: [number, number, number]): [number, number] => {
      const v = mul(cam.projectionMatrix.elements, mul(cam.matrixWorldInverse.elements, [p[0], p[1], p[2], 1]));
      return [(v[0] / v[3] + 1) * rect.width / 2, (1 - v[1] / v[3]) * rect.height / 2];
    };
    const last = frames[frames.length - 1], ids = Object.keys(last.at);
    const rest = new Map(ids.map(id => [id, project(last.at[id])]));
    const far = (f: Frame): number => Math.max(...ids.map(id => {
      const p = f.at[id];
      if (!p) return Infinity;
      const s = project(p), e = rest.get(id)!;
      return Math.hypot(s[0] - e[0], s[1] - e[1]);
    }));
    let arrived = frames.length - 1;
    for (let i = frames.length - 1; i >= 0 && far(frames[i]) <= px; i--) arrived = i;
    const s0 = frames[0].substeps;
    const off = frames.findIndex((f, i) => i > 0 && !f.arriving && frames.slice(1, i).some(g => g.arriving));
    return { substeps: frames[arrived].substeps - s0, frames: arrived, flagOff: off > 0 ? frames[off].substeps - s0 : null, spheres: ids.length };
  }, { px: ARRIVED_PX });
}

test("after Whole the picture arrives within its bounds in substeps and drawn frames, and the page says it is arriving until it has", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.waitForTimeout(500);
  await record(page);
  await page.getByRole("button", { name: "Whole", exact: true }).click();
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-motion-arriving", "true");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
  await page.waitForTimeout(300);
  const read = await arrival(page);
  console.log(`arrival after Whole on the estate: ${read.substeps} substeps, ${read.frames} drawn frames, ${read.spheres} spheres; the page's word ended at ${read.flagOff} substeps`);
  expect(read.spheres, "the whole estate is shown").toBeGreaterThan(20);
  expect(read.substeps, "substeps from the press to the arrival").toBeLessThanOrEqual(ARRIVAL_SUBSTEPS);
  expect(read.frames, "drawn frames from the press to the arrival").toBeLessThanOrEqual(ARRIVAL_FRAMES);
  expect(read.flagOff, "the page said it was arriving and then that it had arrived").not.toBeNull();
  expect(Math.abs(read.flagOff! - read.substeps), "the page's word ends with the arrival read on the screen").toBeLessThanOrEqual(FLAG_SLACK);
});
