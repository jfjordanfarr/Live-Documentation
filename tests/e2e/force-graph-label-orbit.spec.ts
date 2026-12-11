import { expect, test, type Locator, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { currentSnapshot } from "./search-bar";

/**
 * Pointer drags starting on a 3D `.force-graph-label` or `.force-graph-focus` button
 * hand off to `OrbitControls` once movement passes the drag threshold (5 px) while
 * suppressing the trailing `click` / `contextmenu`, so labels never create dead zones
 * when orbiting or panning the 3D scene; ordinary clicks, right-clicks, keyboard
 * activation, hover highlighting, and wheel zoom over labels stay intact.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const SUBJECT = "Portal/Services/GatewayClient.cs";
const PINNED = "Estate.sln";

async function waitSpatialAtRest(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

const cameraPose = (page: Page): Promise<{ pos: [number, number, number]; bearing: [number, number, number] }> =>
  page.evaluate(() => {
    const { camera } = (window as unknown as {
      renderedGraph: { camera: { position: { x: number; y: number; z: number }; matrixWorld: { elements: number[] }; updateMatrixWorld(): void } };
    }).renderedGraph;
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    return {
      pos: [camera.position.x, camera.position.y, camera.position.z],
      bearing: [e[8], e[9], e[10]]
    };
  });

function angleDeg(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return (Math.acos(dot) * 180) / Math.PI;
}

async function labelCenter(page: Page, locator: Locator): Promise<{ x: number; y: number }> {
  await expect(locator).toBeVisible();
  const box = (await locator.boundingBox())!;
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const isSameButton = await locator.evaluate((el, pt) => {
    const hit = document.elementFromPoint(pt.x, pt.y);
    return hit === el || (hit !== null && el.contains(hit));
  }, center);
  expect(isSameButton, "drag/click point lands directly on the visible 3D label button").toBe(true);
  return center;
}

test("dragging starting on a .force-graph-label or .force-graph-focus orbits the camera without changing pins, while clicking without dragging still toggles", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    perspective: "3d",
    spatialLayout: "flow",
    selectedNodeId: SUBJECT,
    layout: { forceGraph: { groupWrappers: "off" } },
    pinSet: { entries: [{ nodeId: PINNED, symbol: "*" }] }
  })}`);
  await waitSpatialAtRest(page);
  await page.mouse.move(10, 10);

  const label = page.locator(`.force-graph-label[data-node-id="${PINNED}"]`);
  const focus = page.locator(`.force-graph-focus[data-node-id="${SUBJECT}"]`);
  await expect(label).toHaveAttribute("aria-pressed", "true");
  await expect(focus).toHaveAttribute("aria-pressed", "false");

  // 1. Primary-button drag starting directly on top of a visible .force-graph-label orbits cleanly without unpinning.
  const pinsBefore = currentSnapshot(page).pinSet.entries;
  const poseBefore = await cameraPose(page);
  const start = await labelCenter(page, label);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 130, start.y - 45, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(450);

  const poseAfterLabelDrag = await cameraPose(page);
  expect(angleDeg(poseBefore.bearing, poseAfterLabelDrag.bearing), "dragging from .force-graph-label rotates the 3D camera").toBeGreaterThan(8);
  expect(currentSnapshot(page).pinSet.entries, "orbiting from .force-graph-label does not change the pin set").toEqual(pinsBefore);
  await expect(label).toHaveAttribute("aria-pressed", "true");

  // 2. Dragging out past the threshold and releasing back over the same label still suppresses click activation.
  const startLoop = await labelCenter(page, label);
  await page.mouse.move(startLoop.x, startLoop.y);
  await page.mouse.down();
  await page.mouse.move(startLoop.x + 40, startLoop.y + 15, { steps: 6 });
  await page.mouse.move(startLoop.x, startLoop.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  expect(currentSnapshot(page).pinSet.entries, "returning over the label after dragging still suppresses click").toEqual(pinsBefore);
  // Clear pointer hover off `label` so hover emphasis does not hide `focus` before step 3.
  await page.mouse.move(10, 10);
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-hovered-node", "true");

  // 3. Dragging starting directly on .force-graph-focus also orbits the 3D camera without pinning the subject.
  const poseBeforeFocusDrag = await cameraPose(page);
  const focusStart = await labelCenter(page, focus);
  await page.mouse.move(focusStart.x, focusStart.y);
  await page.mouse.down();
  await page.mouse.move(focusStart.x - 110, focusStart.y + 40, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(450);

  const poseAfterFocusDrag = await cameraPose(page);
  expect(angleDeg(poseBeforeFocusDrag.bearing, poseAfterFocusDrag.bearing), "dragging from .force-graph-focus rotates the 3D camera").toBeGreaterThan(8);
  expect(currentSnapshot(page).pinSet.entries, "orbiting from .force-graph-focus does not pin the subject").toEqual(pinsBefore);
  await expect(focus).toHaveAttribute("aria-pressed", "false");

  // 4. Clicking that same .force-graph-label without dragging still toggles (unpins) the node.
  const clickPt = await labelCenter(page, label);
  await page.mouse.click(clickPt.x, clickPt.y);
  await expect.poll(() => currentSnapshot(page).pinSet.entries).toEqual([]);
  await waitSpatialAtRest(page);

  // 5. Clicking .force-graph-focus without dragging still pins the subject, and Enter toggles it back off.
  const focusClickPt = await labelCenter(page, focus);
  await page.mouse.click(focusClickPt.x, focusClickPt.y);
  await expect.poll(() => currentSnapshot(page).pinSet.entries).toEqual([{ nodeId: SUBJECT, symbol: "*" }]);
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await waitSpatialAtRest(page);
  await focus.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => currentSnapshot(page).pinSet.entries).toEqual([]);
  await expect(focus).toHaveAttribute("aria-pressed", "false");

  expect(errors).toEqual([]);
});

test("in default Skin mode, dragging on a shell label or popped wrap-back chip orbits without popping or wrapping, while clicking still toggles", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    perspective: "3d",
    spatialLayout: "flow",
    openDirectories: new Set(["Portal"])
  })}`);
  await waitSpatialAtRest(page);
  await page.mouse.move(10, 10);

  const shellLabel = page.locator('.force-graph-label[data-node-id="shell:Portal"]');
  const poseBeforeShellDrag = await cameraPose(page);
  const shellStart = await labelCenter(page, shellLabel);
  await page.mouse.move(shellStart.x, shellStart.y);
  await page.mouse.down();
  await page.mouse.move(shellStart.x + 120, shellStart.y - 35, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(450);

  const poseAfterShellDrag = await cameraPose(page);
  expect(angleDeg(poseBeforeShellDrag.bearing, poseAfterShellDrag.bearing), "dragging from a directory shell label rotates the camera").toBeGreaterThan(8);
  await expect(shellLabel, "dragging from a directory shell label does not pop it").toBeVisible();

  // Clicking without dragging pops the directory shell and shows the wrap-back chip.
  const shellClick = await labelCenter(page, shellLabel);
  await page.mouse.click(shellClick.x, shellClick.y);
  const poppedChip = page.locator('.force-graph-label[data-kind="popped"][data-directory="Portal"]');
  await expect(poppedChip).toBeVisible({ timeout: 15_000 });
  await waitSpatialAtRest(page);

  // Dragging starting on the popped wrap-back chip orbits without wrapping the shell back.
  const poseBeforeChipDrag = await cameraPose(page);
  const chipStart = await labelCenter(page, poppedChip);
  await page.mouse.move(chipStart.x, chipStart.y);
  await page.mouse.down();
  await page.mouse.move(chipStart.x - 115, chipStart.y + 35, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(450);

  const poseAfterChipDrag = await cameraPose(page);
  expect(angleDeg(poseBeforeChipDrag.bearing, poseAfterChipDrag.bearing), "dragging from a popped wrap-back chip rotates the camera").toBeGreaterThan(8);
  await expect(poppedChip, "dragging from a popped wrap-back chip does not wrap the directory back").toBeVisible();

  // Clicking the popped chip without dragging wraps the shell back.
  const chipClick = await labelCenter(page, poppedChip);
  await page.mouse.click(chipClick.x, chipClick.y);
  await expect(shellLabel).toBeVisible({ timeout: 15_000 });
  await expect(poppedChip).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("right-drag starting on a .force-graph-label pans without opening a menu, while right-click opens actions; hover and wheel zoom over labels stay responsive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(String(err)));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    perspective: "3d",
    spatialLayout: "flow",
    selectedNodeId: SUBJECT,
    layout: { forceGraph: { groupWrappers: "off" } },
    pinSet: { entries: [{ nodeId: PINNED, symbol: "*" }] }
  })}`);
  await waitSpatialAtRest(page);
  await page.mouse.move(10, 10);

  const label = page.locator(`.force-graph-label[data-node-id="${PINNED}"]`);
  const menu = page.getByRole("menu", { name: "Item actions" });

  // 1. Hovering a .force-graph-label highlights the node and fades unrelated spheres.
  const hoverPt = await labelCenter(page, label);
  await page.mouse.move(hoverPt.x, hoverPt.y);
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-hovered-node", "true");
  await expect.poll(async () => Math.min(...(await renderedNodes(page)).map(n => n.opacity))).toBeLessThan(0.25);

  // 2. Wheel-zooming while hovering directly over .force-graph-label zooms the camera smoothly.
  const distBeforeWheel = (await renderedNodes(page)).find(n => n.id === SUBJECT)!.distance;
  await page.mouse.wheel(0, -240);
  await expect.poll(async () => (await renderedNodes(page)).find(n => n.id === SUBJECT)!.distance).toBeLessThan(distBeforeWheel - 10);
  await page.waitForTimeout(300);

  // 3. Right-button drag starting on .force-graph-label pans the camera without opening the context menu.
  const poseBeforePan = await cameraPose(page);
  const panStart = await labelCenter(page, label);
  await page.mouse.move(panStart.x, panStart.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(panStart.x + 140, panStart.y - 60, { steps: 10 });
  await page.mouse.up({ button: "right" });
  await page.waitForTimeout(450);

  const poseAfterPan = await cameraPose(page);
  const panShift = Math.hypot(
    poseAfterPan.pos[0] - poseBeforePan.pos[0],
    poseAfterPan.pos[1] - poseBeforePan.pos[1],
    poseAfterPan.pos[2] - poseBeforePan.pos[2]
  );
  expect(panShift, "right-dragging from .force-graph-label pans the 3D camera").toBeGreaterThan(10);
  await expect(menu, "right-dragging from .force-graph-label never opens the item actions menu").toBeHidden();

  // 4. An ordinary right-click (no drag) on .force-graph-label still opens the item actions menu.
  const menuPt = await labelCenter(page, label);
  await page.mouse.click(menuPt.x, menuPt.y, { button: "right" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  expect(errors).toEqual([]);
});
