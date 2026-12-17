import { expect, test, type Page } from "@playwright/test";
import type { PerspectiveCamera, Scene } from "three";

import { APERTURE_GRAZE_MIN_DOT } from "../../packages/explorer/src/client/views/forceGraphChamber";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { boardAddress, linkCode, linkOf, rowAddress } from "./link-state";
import { openTuning } from "./shell-nav";
import { localMapStill } from "./still-picture";

/**
 * Turn 9 (2026-12-07) Terrarium chamber, under-floor upward look, Door Pull slider,
 * and interactive wall-door exit back outside to the World Map.
 */
test.use({ viewport: { width: 1280, height: 800 } });

interface ChamberApertureSnapshot {
  anchor: readonly [number, number, number];
  normal: readonly [number, number, number];
  width: number;
  height: number;
  fileIds: readonly string[];
}

interface ChamberStateSnapshot {
  style: string;
  shape: string;
  visible: boolean;
  interactive: boolean;
  hoveredAperture: number;
  apertureCount: number;
}

type ChamberSceneWindow = Window & {
  renderedGraph?: {
    scene: Scene & {
      userData: {
        spatialPick?: (x: number, y: number) => string | null;
        spatialWirePick?: (x: number, y: number) => boolean;
        spatialChamber?: {
          getState: () => ChamberStateSnapshot;
          getApertures: () => readonly ChamberApertureSnapshot[];
        };
      };
    };
    camera: PerspectiveCamera;
  };
};

async function waitSpatialAtRest(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean((window as unknown as ChamberSceneWindow).renderedGraph), undefined, { timeout: 45_000 });
  await expect.poll(async () => page.evaluate(() => {
    const map = document.getElementById("graph-svg");
    return map?.getAttribute("aria-busy") === "false" && !map.dataset.building;
  }), { timeout: 60_000, intervals: [150] }).toBe(true);
  await page.mouse.move(4, 4);
  await page.mouse.move(8, 8);
}

async function cameraPolar(page: Page): Promise<{ polarDeg: number; upY: number; camY: number }> {
  return page.evaluate(() => {
    const { camera, scene } = (window as unknown as ChamberSceneWindow).renderedGraph!;
    // Derive orbit polar angle from the camera's forward look ray (`dot(-forward, +Y) = cos(polar)`).
    const look = { x: -camera.matrixWorld.elements[8], y: -camera.matrixWorld.elements[9], z: -camera.matrixWorld.elements[10] };
    const len = Math.hypot(look.x, look.y, look.z) || 1;
    // Camera vector from target to eye is `-look`; its angle from `+Y` is `acos((-look.y)/len)`.
    const cosPolar = Math.max(-1, Math.min(1, -look.y / len));
    void scene;
    return {
      polarDeg: (Math.acos(cosPolar) * 180) / Math.PI,
      upY: camera.up.y,
      camY: camera.position.y
    };
  });
}

async function horizontalSpan(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { scene } = (window as unknown as ChamberSceneWindow).renderedGraph!;
    const points: Array<{ x: number; z: number }> = [];
    const seen = new Set<string>();
    scene.traverse((obj) => {
      const batch = (obj as { userData?: { spatialBatch?: { kind: string; entries: Array<{ enabled: boolean; data: { id?: string; x?: number; z?: number } }> } } }).userData?.spatialBatch;
      if (!batch || batch.kind !== "nodes") return;
      for (const entry of batch.entries) {
        if (!entry.data.id || seen.has(entry.data.id)) continue;
        if (typeof entry.data.x === "number" && typeof entry.data.z === "number") {
          seen.add(entry.data.id);
          points.push({ x: entry.data.x, z: entry.data.z });
        }
      }
    });
    let maxDist = 0;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const d = Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z);
        if (d > maxDist) maxDist = d;
      }
    }
    return maxDist;
  });
}

async function findClickableAperturePoint(page: Page, file?: string): Promise<{ x: number; y: number; index: number } | null> {
  return page.evaluate(({ wanted, minDot }) => {
    const win = window as unknown as ChamberSceneWindow;
    const rg = win.renderedGraph;
    const chamber = rg?.scene.userData.spatialChamber;
    const pickNode = rg?.scene.userData.spatialPick;
    const pickWire = rg?.scene.userData.spatialWirePick;
    const canvas = document.querySelector("#graph-svg canvas");
    if (!rg || !chamber || !pickNode || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { camera } = rg;
    camera.updateMatrixWorld();
    const camPos = camera.position;
    const apertures = chamber.getApertures();

    const project = (wx: number, wy: number, wz: number): { x: number; y: number; ndcZ: number } => {
      const e = camera.matrixWorldInverse.elements;
      const vx = e[0] * wx + e[4] * wy + e[8] * wz + e[12];
      const vy = e[1] * wx + e[5] * wy + e[9] * wz + e[13];
      const vz = e[2] * wx + e[6] * wy + e[10] * wz + e[14];
      const p = camera.projectionMatrix.elements;
      const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12];
      const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13];
      const cz = p[2] * vx + p[6] * vy + p[10] * vz + p[14];
      const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
      const invW = cw !== 0 ? 1 / cw : 1;
      const ndcX = cx * invW;
      const ndcY = cy * invW;
      return {
        x: rect.left + (ndcX + 1) * 0.5 * rect.width,
        y: rect.top + (1 - ndcY) * 0.5 * rect.height,
        ndcZ: cz * invW
      };
    };

    const nodeCenters: Array<{ x: number; y: number }> = [];
    rg.scene.traverse(obj => {
      const batch = (obj as { userData?: { spatialBatch?: { kind: string; entries: Array<{ enabled: boolean; data: { x?: number; y?: number; z?: number } }> } } }).userData?.spatialBatch;
      if (batch?.kind !== "nodes") return;
      for (const entry of batch.entries) {
        if (!entry.enabled || typeof entry.data.x !== "number" || typeof entry.data.y !== "number") continue;
        const p = project(entry.data.x, entry.data.y, entry.data.z ?? 0);
        if (p.ndcZ >= -1 && p.ndcZ <= 1) nodeCenters.push({ x: p.x, y: p.y });
      }
    });

    const offsets: ReadonlyArray<readonly [number, number]> = [
      [0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22], [0.25, 0.2], [-0.25, -0.2], [-0.25, 0.2], [0.25, -0.2]
    ];
    for (let i = 0; i < apertures.length; i++) {
      const ap = apertures[i];
      if (wanted && !ap.fileIds.includes(wanted)) continue;
      const dx = camPos.x - ap.anchor[0];
      const dy = camPos.y - ap.anchor[1];
      const dz = camPos.z - ap.anchor[2];
      const camDist = Math.hypot(dx, dy, dz);
      const camDot = ap.normal[0] * dx + ap.normal[1] * dy + ap.normal[2] * dz;
      // Match `pickAperture`'s existing grazing-angle floor so edge-on wall slivers keep orbiting instead of stalling.
      if (!(camDot > 0) || (camDist > 1e-4 && camDot / camDist < minDot)) continue;
      // Local tangent axes on the vertical wall plane: right = (+Y) x normal.
      const rx = ap.normal[2];
      const rz = -ap.normal[0];
      const rLen = Math.hypot(rx, rz) || 1;
      const ux = rx / rLen;
      const uz = rz / rLen;
      for (const [ou, ov] of offsets) {
        const wx = ap.anchor[0] + ux * (ou * ap.width);
        const wy = ap.anchor[1] + ov * ap.height;
        const wz = ap.anchor[2] + uz * (ou * ap.width);
        const screen = project(wx, wy, wz);
        if (screen.ndcZ < -1 || screen.ndcZ > 1) continue;
        if (screen.x <= rect.left + 12 || screen.x >= rect.right - 12 || screen.y <= rect.top + 12 || screen.y >= rect.bottom - 12) continue;
        if (document.elementFromPoint(screen.x, screen.y) !== canvas) continue;
        if (pickNode(screen.x, screen.y) !== null) continue;
        if (pickWire?.(screen.x, screen.y)) continue;
        if (nodeCenters.some(c => Math.hypot(screen.x - c.x, screen.y - c.y) < 16)) continue;
        return { x: screen.x, y: screen.y, index: i };
      }
    }
    return null;
  }, { wanted: file, minDot: APERTURE_GRAZE_MIN_DOT });
}

// Both routes share one file and one 3D window. A second PaymentsController.cs belongs to the portal.
for (const [symbol, route] of [["Post", "POST api/payments"], ["Get", "GET api/payments/{paymentId}"]] as const) {
  for (const entry of ["reference", "door"]) {
    test(`leaving 3D through the gateway window returns to ${symbol} after entering by ${entry}`, async ({ page }) => {
      const file = "Gateway/Controllers/PaymentsController.cs";
      const door = `offers:gateway:${route}`;
      const road = `portal>gateway:${route}:contract`;
      const pinned = entry === "reference" ? boardAddress("road", road) : boardAddress("door", door);
      await observeGraph(page);
      await page.goto("/samples/estate/?s=" + linkCode({ start: "world", board: { pinned } }));
      const panel = page.locator("#view-world .world-evidence");
      if (entry === "reference") {
        await panel.locator("[data-open-reference]").click();
        await page.getByRole("button", { name: "Next hop in path" }).click();
        await expect(page.locator(".pathfind-path-hop.is-active-hop")).toContainText(symbol);
      } else {
        await panel.locator(`[data-open-door="${door}"]`).click();
      }
      await localMapStill(page);
      const inside = linkOf(page);
      const selected = entry === "reference" ? inside.at?.address : inside.pins[0];
      expect(selected).toBe(rowAddress(file, symbol));

      await page.getByRole("button", { name: "3D", exact: true }).click();
      await waitSpatialAtRest(page);
      await expect(page.locator(".perspective-transition, .perspective-held")).toHaveCount(0);
      // Let any post-transition `settleIntoFrame()` camera flight come to rest before projecting the wall opening.
      await page.evaluate(async () => {
        const { matrixWorld } = (window as unknown as ChamberSceneWindow).renderedGraph!.camera;
        const previous = matrixWorld.clone();
        for (let still = 0; still < 3;) {
          await new Promise<number>(resolve => requestAnimationFrame(resolve));
          still = previous.equals(matrixWorld) ? still + 1 : 0;
          previous.copy(matrixWorld);
        }
      });
      // Turn until the opening on the other wall is in view. Hit the glass, clear of the sphere, wire and its name.
      let point = await findClickableAperturePoint(page, file);
      if (!point) await page.locator("#graph-svg").focus();
      for (let turn = 0; !point && turn < 12; turn++) {
        for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowDown");
        point = await findClickableAperturePoint(page, file);
      }
      expect(point).not.toBeNull();
      await page.mouse.move(point!.x, point!.y);
      await expect.soft(page.locator(".spatial-door-tooltip__primary")).toHaveText(`Outside → gateway · ${route} (+1)`);
      await page.mouse.click(point!.x, point!.y);
      await expect(page.locator("#view-world.active")).toBeVisible();
      await expect(panel).toHaveAttribute("data-pin", "door:" + door);
      await page.goBack();
      await expect(page.locator("#view-graph.active")).toBeVisible();
      const back = linkOf(page);
      expect(back.at).toEqual(inside.at);
      expect(back.via).toEqual(inside.via);
      expect(back.pins).toEqual(inside.pins);
    });
  }
}

test("a board declaring the root as a database keeps its drum in the overview and Whole", async ({ page }) => {
  await page.route("**/explorer-data.json", async route => {
    const response = await route.fetch();
    const data = await response.json() as { board: { text: string } };
    data.board.text = `# Storage

## Metadata
- Layer: 3

## Authored
### Purpose
One database split across several folders.

## Declared

### Things

#### \`storage\`
- Kind: database
- From: \`.\`

### Connections
_No connections declared_
`;
    await route.fulfill({ response, json: data });
  });
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d");
  const shape = () => page.evaluate(() => (window as unknown as ChamberSceneWindow).renderedGraph!.scene.userData.spatialChamber!.getState().shape);
  await waitSpatialAtRest(page);
  expect(await shape()).toBe("drum");
  const whole = page.getByRole("button", { name: "Whole", exact: true });
  await whole.click();
  await expect(whole).toHaveAttribute("aria-pressed", "true");
  await waitSpatialAtRest(page);
  expect(await shape()).toBe("drum");
});

test("under-floor orbit lets the reader look upward past the horizon up to 125 degrees while staying strictly upright", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow");
  await waitSpatialAtRest(page);

  const before = await cameraPolar(page);
  expect(before.polarDeg).toBeLessThan(88);
  expect(before.upY).toBe(1);

  const canvasBox = (await page.locator("#graph-svg canvas").boundingBox())!;
  const startX = canvasBox.x + canvasBox.width * 0.5;
  const startY = canvasBox.y + canvasBox.height * 0.78;
  // Right-drag upward repeatedly in empty canvas space to dip the camera beneath floorY looking up (Option A: right-drag orbits).
  for (let pass = 0; pass < 3; pass++) {
    await page.mouse.move(startX, startY);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(startX, canvasBox.y + canvasBox.height * 0.14, { steps: 14 });
    await page.mouse.up({ button: "right" });
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(400);

  const after = await cameraPolar(page);
  expect(after.polarDeg, "orbit dips below the 90-degree horizon to look upward from underneath").toBeGreaterThan(96);
  expect(after.polarDeg, "polar angle clamps cleanly at 125 degrees without flipping").toBeLessThanOrEqual(126.5);
  expect(after.upY, "camera up vector remains strictly upright +Y").toBe(1);
  expect(errors).toEqual([]);
});

test("settled Terrarium chamber options and live Door Pull slider visibly spread 3D Flow layout", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow");
  await waitSpatialAtRest(page);

  await openTuning(page);

  const chamberSelect = page.locator("#tuning-force-chamber-style");
  await expect(chamberSelect).toHaveValue("terrarium");
  expect(await chamberSelect.locator("option").evaluateAll(opts => opts.map(o => (o as HTMLOptionElement).value))).toEqual(["terrarium", "off"]);

  const doorPull = page.locator("#tuning-force-door-pull");
  await expect(doorPull).toHaveValue("4");

  await doorPull.evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "0";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await waitSpatialAtRest(page);
  const spanZero = await horizontalSpan(page);

  await doorPull.evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "5";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await waitSpatialAtRest(page);
  const spanFive = await horizontalSpan(page);

  expect((await renderedNodes(page)).length).toBeGreaterThan(2);
  expect(spanFive, `Door Pull 5 (${spanFive.toFixed(1)}) should visibly spread the graph beyond Door Pull 0 (${spanZero.toFixed(1)})`).toBeGreaterThan(spanZero * 1.18);
  expect(errors).toEqual([]);
});

test("Terrarium wall doors hover with an Outside tooltip and click straight back to the World Map, while non-boarded scans stay non-interactive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow");
  await waitSpatialAtRest(page);

  const state = await page.evaluate(() => (window as unknown as ChamberSceneWindow).renderedGraph!.scene.userData.spatialChamber!.getState());
  expect(state.style).toBe("terrarium");
  expect(state.interactive).toBe(true);
  expect(state.apertureCount).toBeGreaterThan(0);

  const hoverDoor = async (point: { x: number; y: number; index: number }) => {
    await page.mouse.move(point.x, point.y);
    await expect(page.locator("#graph-svg")).toHaveAttribute("data-pressable-node", "true");
    await expect(page.locator("#graph-svg canvas")).toHaveCSS("cursor", "pointer");
    const tooltip = page.locator(".spatial-door-tooltip");
    await expect(tooltip).toBeVisible();
    const primaryLine = tooltip.locator(".spatial-door-tooltip__primary");
    await expect(primaryLine).toBeVisible();
    await expect(primaryLine).toHaveText(/^Outside → .+/);
    expect(await primaryLine.textContent(), "primary line omits raw protocol URI scheme").not.toMatch(/^[a-z]+:\/\//iu);
    const hoveredIdx = await page.evaluate(() => (window as unknown as ChamberSceneWindow).renderedGraph!.scene.userData.spatialChamber!.getState().hoveredAperture);
    expect(hoveredIdx).toBe(point.index);
  };

  const hit = await findClickableAperturePoint(page);
  expect(hit, "at least one inward-facing Terrarium wall door is visible and unobstructed").not.toBeNull();
  await page.mouse.move(hit!.x - 24, hit!.y - 18);
  await hoverDoor(hit!);

  // Right-dragging across a wall door orbits the camera without exiting to the World Map (Option A: right-drag orbits).
  const beforeOrbit = await page.evaluate(() => (window as unknown as ChamberSceneWindow).renderedGraph!.camera.matrixWorld.elements);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(hit!.x + 48, hit!.y, { steps: 6 });
  await page.mouse.up({ button: "right" });
  await expect(page.locator("#view-graph.active canvas")).toBeVisible();

  // The layout stays settled while the camera coasts. A side door can move past the pointer in that time.
  const afterOrbit = await page.evaluate(async () => {
    const { matrixWorld } = (window as unknown as ChamberSceneWindow).renderedGraph!.camera;
    const previous = matrixWorld.clone();
    for (let still = 0; still < 2;) {
      await new Promise<number>(resolve => requestAnimationFrame(resolve));
      still = previous.equals(matrixWorld) ? still + 1 : 0;
      previous.copy(matrixWorld);
    }
    return matrixWorld.elements;
  });
  expect(afterOrbit, "the drag orbits the camera").not.toEqual(beforeOrbit);

  // Re-locate an unobstructed visible wall door after the slight orbit and click cleanly to step outside.
  const hitAfterDrag = await findClickableAperturePoint(page);
  expect(hitAfterDrag, "an unobstructed wall door remains reachable after orbiting").not.toBeNull();
  await page.mouse.move(hitAfterDrag!.x - 10, hitAfterDrag!.y - 10);
  await hoverDoor(hitAfterDrag!);
  await page.mouse.click(hitAfterDrag!.x, hitAfterDrag!.y);

  await expect(page.locator("#view-world.active")).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 15_000 });
  await expect(page.locator("#view-world .world-evidence")).toHaveClass(/pinned/);

  // A scan without a World Map board must NOT promise clickable wall doors.
  await page.goto("/samples/tidepool/?view=local&mode=3d&layout=flow");
  await waitSpatialAtRest(page);
  const noBoardState = await page.evaluate(() => (window as unknown as ChamberSceneWindow).renderedGraph!.scene.userData.spatialChamber!.getState());
  expect(noBoardState.interactive).toBe(false);
  await expect(page.locator(".spatial-door-tooltip")).toBeHidden();
  expect(errors).toEqual([]);
});

test("wheel zoom after left-drag panning away from a focused sphere stays strictly on the view ray without flinging the orbit pivot", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow&node=Gateway/Controllers/PaymentsController.cs");
  await waitSpatialAtRest(page);

  const canvasBox = (await page.locator("#graph-svg canvas").boundingBox())!;
  const cx = canvasBox.x + canvasBox.width * 0.52;
  const cy = canvasBox.y + canvasBox.height * 0.5;

  // Pan off-center with a real left-button drag so the orbit target moves well away from the focused sphere (Option A: left-drag pans).
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 180, cy - 90, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(450);

  const readCameraRay = () => page.evaluate(() => {
    const { camera } = (window as unknown as ChamberSceneWindow).renderedGraph!;
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    return {
      pos: [camera.position.x, camera.position.y, camera.position.z] as [number, number, number],
      look: [-e[8], -e[9], -e[10]] as [number, number, number]
    };
  });

  const beforeWheel = await readCameraRay();
  // Zoom out repeatedly, then back in: motion must stay parallel to the camera's own look ray (target anchored).
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, 180);
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(400);
  const afterOut = await readCameraRay();

  const dPos = [
    afterOut.pos[0] - beforeWheel.pos[0],
    afterOut.pos[1] - beforeWheel.pos[1],
    afterOut.pos[2] - beforeWheel.pos[2]
  ];
  const dist = Math.hypot(dPos[0], dPos[1], dPos[2]);
  expect(dist, "wheel out moves the camera noticeably backward").toBeGreaterThan(25);
  const lookLen = Math.hypot(beforeWheel.look[0], beforeWheel.look[1], beforeWheel.look[2]) || 1;
  const align = (dPos[0] * beforeWheel.look[0] + dPos[1] * beforeWheel.look[1] + dPos[2] * beforeWheel.look[2]) / (dist * lookLen);
  // Moving straight backward along the view ray yields dot(dPos/|dPos|, look) ≈ -1 (zero lateral pivot fling!).
  expect(align, "camera recedes strictly along its current view ray without lateral pivot drift").toBeLessThan(-0.99);
  const lookDrift = Math.hypot(
    afterOut.look[0] - beforeWheel.look[0],
    afterOut.look[1] - beforeWheel.look[1],
    afterOut.look[2] - beforeWheel.look[2]
  );
  expect(lookDrift, "viewing direction stays rock-steady during wheel zoom").toBeLessThan(0.02);
  expect(errors).toEqual([]);
});
