import { expect, test, type Page } from "@playwright/test";
import type { Mesh, PerspectiveCamera, Scene, ShaderMaterial } from "three";

import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";
import { parkPointer, tuningControl } from "./shell-nav";

/**
 * Slices 1 & 2A (2026-12-14): Mode-symmetric single-draw-call 3D electron-density `"Spatial membranes"`
 * (3D Flow bond-weighted covalent tunnels + 1-ref reaching blebs on tight local sub-AABBs with `C`-default
 * hidden resting intra-group wires and interactive hover/pin wire reveal vs. uniform 3D Structure direct open
 * directories, `GroupWrappers === "off"` visibility & wire fallback, zero-rebuild orbit/rest stability) and
 * the light of a room by the openings it has (`<= 4` draw calls).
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
  // Wait for the 120 ms membrane settle flush and post-settle chamber-bounds easing to finish (0 drawn frames for 250 ms).
  let lastFrames = -1;
  let quietSince = 0;
  await expect.poll(async () => {
    const { frames, busy } = await page.evaluate(() => {
      const win = window as unknown as MembraneSceneWindow;
      const map = document.getElementById("graph-svg");
      return {
        frames: win.renderedFrames ?? 0,
        busy: map?.getAttribute("aria-busy") !== "false" || Boolean(map?.dataset.building)
      };
    });
    const now = Date.now();
    if (busy || frames !== lastFrames) {
      lastFrames = frames;
      quietSince = now;
      return false;
    }
    return now - quietSince >= 250;
  }, { timeout: 15_000, intervals: [80] }).toBe(true);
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

/** How light the room is, as the walls are told: 0 in the dark, 1 at most. */
async function roomLight(page: Page): Promise<{ mean: number }> {
  return page.evaluate(() => {
    let mean = 0;
    (window as unknown as MembraneSceneWindow).renderedGraph!.scene.traverse(object => {
      if (object.name !== "Spatial links") return;
      mean = ((object as Mesh).material as ShaderMaterial).uniforms.uRoomMean.value as number;
    });
    return { mean };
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

  // Orbit camera smoothly (Option A: right-drag orbits) and verify geometry is NOT rebuilt (buildMs, vertexCount, triangleCount unchanged).
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.45, { steps: 8 });
  await page.mouse.up({ button: "right" });
  // The pointer leaves the picture: left where the drag ended, it may stand on a sphere, whose hover shows its wires.
  await parkPointer(page);
  await page.waitForTimeout(400);

  const afterOrbit = await readStates(page);
  expect(afterOrbit.frames).toBeGreaterThan(afterRest.frames);
  expect(afterOrbit.membranes.vertexCount).toBe(initial.membranes.vertexCount);
  expect(afterOrbit.membranes.triangleCount).toBe(initial.membranes.triangleCount);
  expect(afterOrbit.membranes.buildMs).toBe(initial.membranes.buildMs);
  // Slice 2A: at rest in 3D Flow with membranes active (`C` default), intra-group resting reference wires stay hidden.
  const restLinks = await renderedLinks(page);
  expect(restLinks.length).toBeGreaterThan(0);
  expect(restLinks.every(link => link.opacity === 0), "intra-group resting wires stay hidden at rest in 3D Flow").toBe(true);

  // Hovering a visible sphere inside the membrane immediately reveals its direct wires crisply (>= 0.45)
  // while whispering the interacted group's peer internal wires (~0.105).
  const nodes = await renderedNodes(page);
  const target = nodes.find(n =>
    n.x > 160 && n.x < 1120 && n.y > 120 && n.y < 680
    && restLinks.some(l => l.source === n.id || l.target === n.id)
  )!;
  expect(target).toBeTruthy();
  await page.mouse.move(target.x, target.y);
  await expect.poll(async () => {
    const hoveredLinks = await renderedLinks(page);
    return hoveredLinks.filter(l => (l.source === target.id || l.target === target.id) && l.opacity >= 0.45).length;
  }, { timeout: 10_000 }).toBeGreaterThan(0);
  const hoverSnapshot = await renderedLinks(page);
  const whisperedPeers = hoverSnapshot.filter(l => l.source !== target.id && l.target !== target.id && l.opacity > 0.05 && l.opacity < 0.2);
  expect(whisperedPeers.length, "other intra-group wires whisper gently on hover").toBeGreaterThan(0);

  // Moving off the sphere restores `C` quiet resting wires cleanly, and Show connections reports the exact hidden count.
  await page.mouse.move(10, 10);
  await expect.poll(async () => (await renderedLinks(page)).every(l => l.opacity === 0), { timeout: 10_000 }).toBe(true);
  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", new RegExp(`^${restLinks.length} connections? hidden among shown files\\. Show connections`, "u"));

  // Toggling Show connections On (`D` mode) whispers all resting intra-group wires in place with zero physics rerun and clears the dot.
  await showConnsBtn.click();
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  await expect.poll(async () => (await renderedLinks(page)).every(l => l.opacity > 0.05 && l.opacity < 0.2), { timeout: 10_000 }).toBe(true);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false");
  await showConnsBtn.click();
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect.poll(async () => (await renderedLinks(page)).every(l => l.opacity === 0), { timeout: 10_000 }).toBe(true);

  // Turning Group Wrappers Off hides membranes AND restores resting reference wires so spheres are never bare.
  await (await tuningControl(page, "#tuning-force-group-wrappers")).selectOption("off");
  await expect.poll(async () => (await readStates(page)).membranes.visible, { timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await renderedLinks(page)).every(l => l.opacity > 0.05), { timeout: 10_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test("3D Structure wraps direct open directories, Flow wraps independent components, and Group Wrappers Off hides membranes", async ({ page }) => {
  // Three pictures drawn to their rest, 27 to 30 seconds of it beside three other workers: a wait, and no judgement of speed.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=structure&dir=Gateway");
  await waitSpatialSettled(page);

  const structureState = await readStates(page);
  expect(structureState.membranes.visible).toBe(true);
  expect(structureState.membranes.mode).toBe("structure");
  // Root (`structure:`) omits its hub-and-direct-files capsule skin, leaving only `structure:Gateway`.
  expect(structureState.membranes.groupCount).toBe(1);
  expect(structureState.membranes.drawCalls).toBe(1);

  // Turning Group Wrappers Off hides `"Spatial membranes"` cleanly; turning Skin back on restores it.
  const wrappersSelect = await tuningControl(page, "#tuning-force-group-wrappers");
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

test("a room with openings of its own is lit, and one without is not", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/link-targets/?view=local&mode=3d&layout=flow");
  await waitSpatialSettled(page);

  const zeroState = await readStates(page);
  expect(zeroState.chamber.visible).toBe(true);
  expect(zeroState.chamber.openingCount).toBe(0);
  const dark = await roomLight(page);
  expect(dark.mean).toBeLessThan(0.03);
  expect(zeroState.chamber.drawCalls).toBeLessThanOrEqual(4);

  const gatewaySnap = linkCode({
    start: "room",
    room: "flow",
    held: ["Gateway/"],
    popped: ["Gateway/"]
  });
  await page.goto(`/samples/estate/?s=${gatewaySnap}`);
  await waitSpatialSettled(page);

  const litState = await readStates(page);
  expect(litState.chamber.visible).toBe(true);
  expect(litState.chamber.openingCount).toBeGreaterThanOrEqual(2);
  await expect.poll(async () => (await roomLight(page)).mean, { timeout: 10_000 }).toBeGreaterThan(0.15);
  // Contracts offers nothing to other systems: its walls have no window, though the Gateway's files stand in the picture.
  await page.goto("/samples/estate/?view=local&mode=3d&layout=structure&dir=Contracts");
  await waitSpatialSettled(page);
  await expect.poll(async () => (await readStates(page)).chamber.apertureCount, { timeout: 10_000 }).toBe(0);
  await expect.poll(async () => (await roomLight(page)).mean, { timeout: 10_000 }).toBeLessThan(0.05);
  expect(litState.chamber.drawCalls).toBeLessThanOrEqual(4);
  expect(litState.membranes.visible).toBe(true);
  expect(litState.membranes.drawCalls).toBe(1);
  expect(errors).toEqual([]);
});

test("3D multi-pin hopping promotes an already-pinned non-active sphere to active hop and unpins only the active sphere", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  const fileA = "Gateway/Controllers/PaymentsController.cs";
  const fileB = "Gateway/Wcf/HubProxy.cs";
  const snap = linkCode({
    start: "room",
    room: "flow",
    subject: fileB,
    held: [fileA, fileB, "Gateway/"],
    popped: ["Gateway/"]
  });

  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${snap}`);
  await waitSpatialSettled(page);

  const graphSvg = page.locator("#graph-svg");
  await expect(graphSvg).toHaveAttribute("data-active-hop", fileB);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");

  // Click earlier pinned sphere `fileA` via its keyboard-accessible 3D label button: promotes `fileA` to active hop
  // without unpinning either file, brightening `fileA`'s direct wires while dimming `fileB`'s non-direct wires to trail alpha.
  const labelA = page.locator(`.force-graph-label[data-node-id="${fileA}"]`);
  await expect(labelA).toBeVisible({ timeout: 10_000 });
  await labelA.click();
  await expect(graphSvg).toHaveAttribute("data-active-hop", fileA);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");

  const promotedLinks = await renderedLinks(page);
  const directA = promotedLinks.filter(l => l.source === fileA || l.target === fileA);
  const nonDirectB = promotedLinks.filter(l => (l.source === fileB || l.target === fileB) && l.source !== fileA && l.target !== fileA);
  expect(directA.some(l => l.opacity >= 0.2), "active hop A has bright direct wires").toBe(true);
  if (nonDirectB.length > 0) {
    expect(nonDirectB.every(l => l.opacity > 0.1 && l.opacity <= 0.2), "earlier hop B non-direct wires dim to trail alpha").toBe(true);
  }

  // Clicking the already-active pinned sphere `fileA` again lets it go and falls back cleanly to `fileB`.
  await labelA.click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  await expect(graphSvg).toHaveAttribute("data-active-hop", fileB);
  expect(errors).toEqual([]);
});
