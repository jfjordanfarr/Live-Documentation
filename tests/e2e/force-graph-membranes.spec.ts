import { expect, test, type Page } from "@playwright/test";
import type { PerspectiveCamera, Scene } from "three";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph } from "./force-graph-observation";

/**
 * Slice 1 (2026-12-14): Mode-symmetric single-draw-call 3D electron-density `"Spatial membranes"`
 * (3D Flow connected components vs. 3D Structure direct open directories, `GroupWrappers === "off"`
 * visibility toggle, zero-rebuild orbit/rest stability) and opening-scaled Terrarium chamber ambient
 * light (`openingLight = openingCount / (openingCount + 3)`, `<= 4` draw calls).
 */
test.use({ viewport: { width: 1280, height: 800 } });

interface MembraneStateSnapshot {
  visible: boolean;
  mode: "structure" | "flow";
  groupCount: number;
  vertexCount: number;
  triangleCount: number;
  buildMs: number;
  drawCalls: number;
}

interface ChamberStateSnapshot {
  style: string;
  shape: string;
  visible: boolean;
  openingCount: number;
  openingLight: number;
  apertureCount: number;
  drawCalls: number;
}

type MembraneSceneWindow = Window & {
  renderedFrames?: number;
  renderedGraph?: {
    scene: Scene & {
      userData: {
        spatialMembranes?: { getState: () => MembraneStateSnapshot };
        spatialChamber?: { getState: () => ChamberStateSnapshot };
      };
    };
    camera: PerspectiveCamera;
  };
};

async function waitSpatialSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean((window as unknown as MembraneSceneWindow).renderedGraph), undefined, { timeout: 45_000 });
  await expect.poll(async () => page.evaluate(() => {
    const map = document.getElementById("graph-svg");
    return map?.getAttribute("aria-busy") === "false" && !map.dataset.building;
  }), { timeout: 60_000, intervals: [150] }).toBe(true);
  // Allow the 120 ms membrane settle flush plus one paint frame to complete.
  await page.waitForTimeout(350);
}

async function readStates(page: Page): Promise<{
  membranes: MembraneStateSnapshot;
  chamber: ChamberStateSnapshot;
  frames: number;
  meshMeta: { found: boolean; batchKind: string | null; renderOrder: number | null };
}> {
  return page.evaluate(() => {
    const win = window as unknown as MembraneSceneWindow;
    const scene = win.renderedGraph!.scene;
    let found = false;
    let batchKind: string | null = null;
    let renderOrder: number | null = null;
    scene.traverse(obj => {
      if (obj.name === "Spatial membranes") {
        found = true;
        batchKind = (obj.userData as { spatialBatch?: { kind?: string } })?.spatialBatch?.kind ?? null;
        renderOrder = obj.renderOrder;
      }
    });
    return {
      membranes: scene.userData.spatialMembranes!.getState(),
      chamber: scene.userData.spatialChamber!.getState(),
      frames: win.renderedFrames ?? 0,
      meshMeta: { found, batchKind, renderOrder }
    };
  });
}

test("3D Flow renders one-draw-call electron-density membranes with zero rebuilds during orbit and zero redraws at rest", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/rosetta/c/?view=local&mode=3d&layout=flow");
  await waitSpatialSettled(page);
  const whole = page.getByRole("button", { name: "Whole", exact: true });
  await whole.click();
  await waitSpatialSettled(page);

  const initial = await readStates(page);
  expect(initial.meshMeta).toEqual({ found: true, batchKind: "membrane", renderOrder: 12 });
  expect(initial.membranes.visible).toBe(true);
  expect(initial.membranes.mode).toBe("flow");
  expect(initial.membranes.groupCount).toBe(1);
  expect(initial.membranes.drawCalls).toBe(1);
  expect(initial.membranes.vertexCount).toBeGreaterThan(200);
  expect(initial.membranes.triangleCount).toBeGreaterThan(200);
  expect(initial.membranes.buildMs).toBeLessThan(250);

  // Confirm 0 redraws over a quiet rest window (membranes carry no idle animation).
  const framesAtRestStart = initial.frames;
  await page.waitForTimeout(1500);
  const afterRest = await readStates(page);
  expect(afterRest.frames - framesAtRestStart).toBe(0);

  // Orbit camera smoothly and verify geometry is NOT rebuilt (buildMs, vertexCount, triangleCount unchanged).
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.45, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);

  const afterOrbit = await readStates(page);
  expect(afterOrbit.frames).toBeGreaterThan(afterRest.frames);
  expect(afterOrbit.membranes.vertexCount).toBe(initial.membranes.vertexCount);
  expect(afterOrbit.membranes.triangleCount).toBe(initial.membranes.triangleCount);
  expect(afterOrbit.membranes.buildMs).toBe(initial.membranes.buildMs);
  expect(errors).toEqual([]);
});

test("3D Structure wraps direct open directories, Flow wraps independent components, and Group Wrappers Off hides membranes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=structure&dir=Gateway");
  await waitSpatialSettled(page);

  const structureState = await readStates(page);
  expect(structureState.membranes.visible).toBe(true);
  expect(structureState.membranes.mode).toBe("structure");
  expect(structureState.membranes.groupCount).toBe(2);
  expect(structureState.membranes.drawCalls).toBe(1);

  // Turning Group Wrappers Off hides `"Spatial membranes"` cleanly; turning Skin back on restores it.
  await page.evaluate(() => {
    for (let each = document.getElementById("tuning-force-group-wrappers")?.closest("details"); each; each = each.parentElement?.closest("details")) {
      (each as HTMLDetailsElement).open = true;
    }
  });
  const wrappersSelect = page.locator("#tuning-force-group-wrappers");
  await wrappersSelect.selectOption("off");
  await expect.poll(async () => (await readStates(page)).membranes.visible, { timeout: 10_000 }).toBe(false);
  expect((await readStates(page)).membranes.drawCalls).toBe(0);

  await wrappersSelect.selectOption("skin");
  await expect.poll(async () => (await readStates(page)).membranes.visible, { timeout: 10_000 }).toBe(true);
  expect((await readStates(page)).membranes.drawCalls).toBe(1);

  // In Estate Whole 3D Flow, 2 disconnected components render as 2 independent groups in 1 draw call.
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow");
  await waitSpatialSettled(page);
  await page.getByRole("button", { name: "Whole", exact: true }).click();
  await waitSpatialSettled(page);

  const flowWhole = await readStates(page);
  expect(flowWhole.membranes.visible).toBe(true);
  expect(flowWhole.membranes.mode).toBe("flow");
  expect(flowWhole.membranes.groupCount).toBe(2);
  expect(flowWhole.membranes.drawCalls).toBe(1);
  expect(errors).toEqual([]);
});

test("Terrarium chamber scales openingLight by n / (n + 3) with zero extra draw calls between 0-opening and multi-opening scenes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/link-targets/?view=local&mode=3d&layout=flow");
  await waitSpatialSettled(page);

  const zeroState = await readStates(page);
  expect(zeroState.chamber.visible).toBe(true);
  expect(zeroState.chamber.openingCount).toBe(0);
  expect(zeroState.chamber.openingLight).toBe(0);
  expect(zeroState.chamber.drawCalls).toBeLessThanOrEqual(4);

  const gatewaySnap = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "3d",
    spatialLayout: "flow",
    openDirectories: new Set(["Gateway"]),
    poppedDirectories: new Set(["Gateway"])
  });
  await page.goto(`/samples/estate/?s=${gatewaySnap}`);
  await waitSpatialSettled(page);

  const litState = await readStates(page);
  expect(litState.chamber.visible).toBe(true);
  expect(litState.chamber.openingCount).toBeGreaterThanOrEqual(2);
  expect(litState.chamber.openingLight).toBeCloseTo(litState.chamber.openingCount / (litState.chamber.openingCount + 3), 6);
  expect(litState.chamber.drawCalls).toBeLessThanOrEqual(4);
  expect(litState.membranes.visible).toBe(true);
  expect(litState.membranes.drawCalls).toBe(1);
  expect(errors).toEqual([]);
});
