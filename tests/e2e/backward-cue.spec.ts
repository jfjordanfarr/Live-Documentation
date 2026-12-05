import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_NAV_KEY, PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { backwardStrength } from "../../packages/explorer/src/client/views/localView/returning-connections";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { askEveryCard, AT_READING_SIZE, EVERY_CARD, localMapStill } from "./still-picture";

/**
 * The 3D button's cue (2026-11-15): it lights while the 2D picture draws connections against its left-to-right order,
 * the returning references of a cycle above all, counted once each, as the cards' feet count them at either end; the
 * forward wire whose route doubles back counts too, and has its own case in `local-map-branches.spec.ts`. The owner had
 * pinned branch-renderer.ts, seen many connections leave the right of a card and travel leftward, and the button stayed
 * dark: the cue of November 2 counted only the doubling forward wire. Read in the default looks, nothing remembered but
 * the suite's stilled search.
 */
const renderer = "packages/explorer/src/client/views/localView/branch-renderer.ts";
const local = (node: string, site = "/"): string => `${site}?view=local&node=${node}`;
const button = (page: Page) => page.getByRole("button", { name: "3D", exact: true });

test.use({ viewport: { width: 1440, height: 900 } });

// The pictures here are about returning references among the cards a pin draws: branch-renderer.ts's with every
// connected file a card, as the owner met it. Pin That Many Use, the default since 2026-12-04, folds that picture to
// its own folder and closed folders, where no reference returns; so every case asks for every card by name.
test.beforeEach(async ({ page }) => { await askEveryCard(page); });

/** The picture at rest, its move and any look's fade ended. */
async function still(page: Page): Promise<void> {
  await localMapStill(page);
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== "running"
    || !(animation.effect instanceof KeyframeEffect && animation.effect.target instanceof Element && animation.effect.target.closest("#map-container"))));
}

/** Seeds the remembered tuning before the page loads: the suite's stilled search, and whatever the case adds. */
async function tuning(page: Page, localMap: Record<string, unknown>): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, ...localMap } } })
  });
}

/** Counts the cue's pulses as they start, and any that would repeat. */
async function countPulses(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pulses = { started: 0, repeated: 0 };
    (window as unknown as { cuePulses: typeof pulses }).cuePulses = pulses;
    document.addEventListener("animationstart", event => { if (event.animationName === "backward-rise") pulses.started += 1; }, true);
    document.addEventListener("animationiteration", event => { if (event.animationName === "backward-rise") pulses.repeated += 1; }, true);
  });
}
const pulses = (page: Page) => page.evaluate(() => (window as unknown as { cuePulses: { started: number; repeated: number } }).cuePulses);

/** What the picture draws against its order: the returning routes' references, the overlay's count and the cards' feet. */
const drawnAgainst = (page: Page) => page.evaluate(() => {
  const routes = [...document.querySelectorAll<SVGElement>("#map-connections path.back-route")];
  const feet = [...document.querySelectorAll<HTMLElement>(".node-card .local-back-references")]
    .map(note => Number(/^\d+/u.exec(note.textContent ?? "")?.[0] ?? Number.NaN));
  return {
    look: document.querySelector<HTMLElement>("#map-container")?.dataset.look,
    routes: routes.reduce((sum, route) => sum + Number(route.dataset.references ?? 1), 0),
    overlay: Number(document.querySelector<HTMLElement>("#map-connections")?.dataset.backwardConnections),
    feet: feet.reduce((sum, count) => sum + count, 0)
  };
});

/** A Zoom button pressed as a click that leaves the pointer where it stands over the map. */
async function zoomOut(page: Page, presses: number): Promise<void> {
  for (let i = 0; i < presses; i += 1) {
    await page.evaluate(() => document.querySelector<HTMLElement>('#controls [aria-label="Zoom Out"]')!.click());
    await still(page);
  }
}

test("branch-renderer.ts alone lights the 3D cue with the number of returning references it draws, counted once each", async ({ page }) => {
  await countPulses(page);
  await page.goto(local(renderer));
  await still(page);
  const drawn = await drawnAgainst(page);
  expect(drawn.routes, "the picture returns connections in a cycle").toBeGreaterThan(0);
  expect(drawn.overlay, "the picture's number is the returning references drawn").toBe(drawn.routes);
  expect(drawn.feet, "each card's foot counts the returns at it, so every return is told at both its ends").toBe(2 * drawn.routes);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  // The strength is the one the count's rule gives (its boundary has a unit case). On November 15, 2026 this picture drew
  // eight, among the most strained of 161 measured; the case does not hold the repository to staying that cyclic.
  await expect(button(page)).toHaveAttribute("data-backward", backwardStrength(drawn.routes));
  // The name stays what the toolbar's text buttons are named by, their label; the count is the description.
  await expect(button(page)).toHaveAccessibleName("3D");
  await expect(button(page)).toHaveAccessibleDescription(`${drawn.routes} ${drawn.routes === 1 ? "connection runs" : "connections run"} backward in 2D. Explore this scope in 3D.`);
  await expect(button(page)).toHaveText("3D");
  // Amber, not the pressed blue, and the label keeps its contrast on the toolbar.
  const look = await button(page).evaluate(element => {
    const layers: string[] = [];
    for (let layer: Element | null = element; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
    const style = getComputedStyle(element);
    return { colour: style.color, border: style.borderTopColor, glow: style.boxShadow, layers, pressed: getComputedStyle(element.parentElement!.querySelector('[aria-pressed="true"]')!).borderTopColor };
  });
  const cueChannels = channels(PALETTES[DEFAULT_PALETTE].signal.cue).join(", ");
  expect(look.border).toBe(`rgb(${cueChannels})`);
  expect(look.border).not.toBe(look.pressed);
  expect(look.glow, "a soft glow stands around it").toMatch(new RegExp(`rgba\\(${cueChannels}`, "u"));
  expect(contrastRatio(parseColour(look.colour), backdrop(look.layers)), "the amber label stays legible").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  await expect.poll(() => pulses(page), { message: "one slow pulse as the cue lit, never a loop" }).toEqual({ started: 1, repeated: 0 });
});

test("the estate's ring of three files lights the cue, and a picture with no returning connection puts it out", async ({ page }) => {
  await page.goto(local("PaymentService/PaymentService.cs", "/samples/estate/"));
  await still(page);
  // PaymentService uses Hub uses Gateway uses PaymentService's contract: the ring is broken at one returning reference.
  expect(await drawnAgainst(page)).toMatchObject({ routes: 1, overlay: 1, feet: 2 });
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("data-backward", "some");
  await expect(button(page)).toHaveAttribute("title", "1 connection runs backward in 2D. Explore this scope in 3D.");
  // GatewayClient.cs stands in no cycle: every wire of its picture runs left to right, and the cue goes out.
  await page.goto(local("Portal/Services/GatewayClient.cs", "/samples/estate/"));
  await still(page);
  expect(await drawnAgainst(page)).toMatchObject({ routes: 0, overlay: 0, feet: 0 });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).not.toHaveAttribute("data-backward", /./u);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
});

test("the number is the same at the reading, connections and overview looks", async ({ page }) => {
  test.setTimeout(90_000);
  // Files only is Zoomed Out Fully's default since 2026-11-15, a design change by the owner's eye and a comparison with the cards' rows drawn as bars; this case reads
  // the overview of cards that keep their size, whose gathered returning pairs it counts, so it chooses that; the default
  // has the next case.
  await tuning(page, { overviewFiles: "keep" });
  await countPulses(page);
  await page.goto(local(renderer));
  await still(page);
  const reading = await drawnAgainst(page);
  expect(reading.look).toBe("reading");
  expect(reading.overlay).toBeGreaterThan(0);
  const title = await button(page).getAttribute("title");
  await zoomOut(page, 3);
  expect(await drawnAgainst(page)).toMatchObject({ look: "connections", overlay: reading.overlay });
  await expect(button(page)).toHaveAttribute("title", title!);
  await zoomOut(page, 4);
  const overview = await drawnAgainst(page);
  expect(overview).toMatchObject({ look: "overview", overlay: reading.overlay });
  // Gathered, the returning pairs carry the same references between them.
  expect(overview.routes).toBe(reading.routes);
  await expect(button(page)).toHaveAttribute("title", title!);
  expect(await pulses(page), "a change of look that keeps the number does not pulse again").toEqual({ started: 1, repeated: 0 });
});

test("with files only at the farthest zoom, the default, the cue keeps its number", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(local(renderer));
  await still(page);
  const reading = await drawnAgainst(page);
  expect(reading.overlay).toBeGreaterThan(0);
  await zoomOut(page, 7);
  await expect(page.locator("#map-container")).toHaveAttribute("data-overview-files", /.*/u);
  expect(await drawnAgainst(page)).toMatchObject({ look: "overview", overlay: reading.overlay });
  await expect(button(page)).toHaveClass(/has-backward-wires/);
});

test("the cue does not pulse under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countPulses(page);
  await page.goto(local(renderer));
  await still(page);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await page.waitForTimeout(400);
  expect(await pulses(page)).toEqual({ started: 0, repeated: 0 });
});

test("in 3D the cue is off, and back in 2D it lights again", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(local("PaymentService/PaymentService.cs", "/samples/estate/"));
  await still(page);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).not.toHaveAttribute("data-backward", /./u);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  await expect(button(page)).toHaveClass(/has-backward-wires/, { timeout: 15_000 });
});

/**
 * The cue's press enters Flow (2026-12-04). The cue counts connections that only Flow draws in 3D, and a press that entered
 * Structure drew none of them: 0 of the 9 it counted on branch-renderer.ts, pictured that day
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Screenshots/structure-and-flow). So a press of the lit button
 * from a picture whose 3D choice is Structure, the default, enters Flow, chosen and remembered as a press of Flow is, the
 * subject kept; a press of the dark button keeps Structure.
 */
test("the lit 3D button pressed with Structure chosen opens Flow, chosen and remembered; the dark one keeps Structure", async ({ page }) => {
  test.setTimeout(90_000);
  const flow = page.getByRole("button", { name: "Flow", exact: true });
  const structure = page.getByRole("button", { name: "Structure", exact: true });
  const address = () => decompressSnapshot(new URL(page.url()).searchParams.get("s")!);
  const savedLayout = (): Promise<unknown> => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}").spatialLayout, PERSISTED_NAV_KEY);
  // A 2D link as the link command writes one: the 3D choice it carries is Structure, a fresh page's.
  const linked = (file: string): string => `/samples/estate/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d",
    spatialLayout: "structure", selectedNodeId: file, pinSet: { entries: [{ nodeId: file, symbol: "*" }] }, retentionOrder: [file] })}`;

  await page.goto(linked("PaymentService/PaymentService.cs"));
  await still(page);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(flow, "the cue's press enters Flow").toHaveAttribute("aria-pressed", "true");
  await expect(structure).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-spatial-layout", "flow");
  await expect.poll(() => address().spatialLayout, { message: "the address carries Flow" }).toBe("flow");
  expect(address().selectedNodeId, "the subject stays the subject").toBe("PaymentService/PaymentService.cs");
  await expect.poll(savedLayout, { message: "remembered as a press of Flow is" }).toBe("flow");

  // A picture with no returning connection: the button is dark, and its press keeps the Structure the link carries.
  await page.goto(linked("Portal/Services/GatewayClient.cs"));
  await still(page);
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(structure, "the dark button keeps Structure").toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-spatial-layout", "structure");
});

test("switching 2D Structure to Flow on a cycle-free folder produces zero transient amber flash on wires or the 3D button (2026-12-05)", async ({ page }) => {
  await tuning(page, { directoryLayout: "structure" });
  const snapshot = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    openDirectories: new Set(["packages/explorer/src/client/panels"])
  });
  await page.goto(`/?s=${snapshot}`);
  await still(page);
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);

  // Sample every animation frame through the Structure -> Flow move to prove no mid-flight doubling flash occurs.
  await page.evaluate(`(() => {
    const log = { maxDoubling: 0, maxBackwardAttr: 0, cueLitFrames: 0, pulses: 0 };
    window.__flashProbe = log;
    window.__flashRunning = true;
    const overlay = document.getElementById("map-connections");
    const btn = [...document.querySelectorAll(".perspective-controls button")].find(b => b.textContent && b.textContent.trim() === "3D");
    document.addEventListener("animationstart", event => { if (event.animationName === "backward-rise") log.pulses += 1; }, true);
    function sample() {
      const doubling = document.querySelectorAll("#map-connections .connection-path.doubling").length;
      if (doubling > log.maxDoubling) log.maxDoubling = doubling;
      const backward = Number(overlay?.dataset.backwardConnections ?? 0);
      if (backward > log.maxBackwardAttr) log.maxBackwardAttr = backward;
      if (btn?.classList.contains("has-backward-wires")) log.cueLitFrames += 1;
      if (window.__flashRunning) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })()`);

  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await still(page);
  const probe = await page.evaluate(() => {
    (window as unknown as { __flashRunning?: boolean }).__flashRunning = false;
    return (window as unknown as { __flashProbe: { maxDoubling: number; maxBackwardAttr: number; cueLitFrames: number; pulses: number } }).__flashProbe;
  });
  expect(probe, "no transient amber wires, backward count spikes, or 3D cue flashes during Structure -> Flow").toEqual({
    maxDoubling: 0,
    maxBackwardAttr: 0,
    cueLitFrames: 0,
    pulses: 0
  });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
});

test("the amber 3D cue stays dark in 2D Structure on a cyclic folder, lights cleanly in 2D Flow without mid-move doubling spikes, and clears immediately back in Structure (2026-12-05)", async ({ page }) => {
  await tuning(page, { directoryLayout: "structure" });
  const snapshot = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    openDirectories: new Set(["packages/explorer/src/client/views/localView"])
  });
  await page.goto(`/?s=${snapshot}`);
  await still(page);
  await expect(button(page), "2D Structure is a folder grid, not left-to-right flow").not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");

  await page.evaluate(`(() => {
    const log = { maxDoubling: 0 };
    window.__cyclicProbe = log;
    window.__cyclicRunning = true;
    function sample() {
      const doubling = document.querySelectorAll("#map-connections .connection-path.doubling").length;
      if (doubling > log.maxDoubling) log.maxDoubling = doubling;
      if (window.__cyclicRunning) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })()`);

  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await still(page);
  const maxDoubling = await page.evaluate(() => {
    (window as unknown as { __cyclicRunning?: boolean }).__cyclicRunning = false;
    return (window as unknown as { __cyclicProbe: { maxDoubling: number } }).__cyclicProbe.maxDoubling;
  });
  expect(maxDoubling, "no transient mid-move doubling wires on forward connections").toBe(0);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", /backward in 2D/u);

  // Returning to 2D Structure turns the cue off immediately without waiting for the move animation to finish.
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
});

test("with default hub folding, a cyclic folded pin lights the 3D cue honestly while a leaf hub stays dark (2026-12-05)", async ({ page }) => {
  await tuning(page, { hubPins: "folders" });
  await page.goto(local(renderer));
  await still(page);
  const foldedState = await page.evaluate(() => ({
    backward: Number(document.querySelector<HTMLElement>("#map-connections")?.dataset.backwardConnections ?? 0),
    folded: Number(document.querySelector<HTMLElement>("#map-connections")?.dataset.foldedCycleConnections ?? 0)
  }));
  expect(foldedState.backward, "hub folding hides the returning wires inside closed folders/cells").toBe(0);
  expect(foldedState.folded, "branch-renderer.ts participates in a cycle with folded neighbors").toBeGreaterThan(0);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", `${foldedState.folded} ${foldedState.folded === 1 ? "connection" : "connections"} in folded folders return in a cycle. Explore this scope in 3D.`);

  // A pure leaf/type hub (types.ts) whose consumers cycle only among themselves never triggers a false alarm.
  await page.goto(local("packages/explorer/src/client/types.ts"));
  await still(page);
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
});
