import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { persistedNavKey } from "../../packages/explorer/src/client/persistence/local-storage";
import { backwardStrength } from "../../packages/explorer/src/client/views/localView/returning-connections";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { linkCode, linkOf } from "./link-state";
import { loadGraph, localMapStill, showEveryConnection } from "./still-picture";

/**
 * The 3D button's cue (2026-11-15): it lights while the 2D picture draws connections against its left-to-right order,
 * because the files use one another. The owner had pinned branch-renderer.ts, seen many connections leave the right of a
 * card and travel leftward, and the button stayed dark. Each connection it counts is drawn in its colour, so that the
 * button and the map cannot disagree ("We should probably use that alert color to call attention to the specific wires
 * which are violating the left/right arrangement rule", 2026-11-19). What is held draws a whole line for each way of two
 * files that use each other; Everything and a path draw the way back as laces. Since the evening of 2026-12-24 one file
 * of a circle stands twice among what is held, so that no line leads back: the cases on held lines turn Twins off, and the
 * last one says what the map does by itself.
 */
const renderer = "packages/explorer/src/client/views/localView/branch-renderer.ts";
const local = (subject: string, site = "/", twins: "on" | "off" = "off"): string => `${site}?s=${linkCode({ start: "cards", subject, settings: { localMap: { twins, returnCost: 1500 } } })}`;
const button = (page: Page) => page.getByRole("button", { name: "3D", exact: true });

test.use({ viewport: { width: 1440, height: 900 } });

/** The picture at rest, its move and any look's fade ended. */
async function still(page: Page): Promise<void> {
  await localMapStill(page);
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== "running"
    || !(animation.effect instanceof KeyframeEffect && animation.effect.target instanceof Element && animation.effect.target.closest("#map-container"))));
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

/** What the picture says of its order: the number the button counts, the lines drawn in its colour, and which two things each joins. */
const drawnAgainst = (page: Page) => page.evaluate(() => {
  const amber = [...document.querySelectorAll<SVGElement>("#map-connections path.thing-line--back")];
  const probe = document.createElement("i");
  probe.style.color = "var(--signal-cue)";
  document.body.append(probe);
  const cue = getComputedStyle(probe).color;
  probe.remove();
  return {
    total: Number(document.querySelector<HTMLElement>("#map-connections")?.dataset.backwardConnections),
    lines: amber.map(line => `${line.dataset.sourceId} uses ${line.dataset.targetId}`),
    amber: amber.every(line => getComputedStyle(line).stroke === cue)
  };
});

/** From the scan alone: the references to `file` from the files that it uses in turn, documents' citations apart. */
async function waysBack(page: Page, base: string, file: string): Promise<number> {
  const { links } = await loadGraph(page, base);
  const end = (at: string | { id: string }): string => typeof at === "string" ? at : at.id;
  const code = links.filter(link => link.kind !== "related-doc" && link.kind !== "cited-by" && end(link.source) !== end(link.target));
  const used = new Set(code.filter(link => end(link.source) === file).map(link => end(link.target)));
  return code.filter(link => end(link.target) === file && used.has(end(link.source))).length;
}

/** A Zoom button pressed as a click that leaves the pointer where it stands over the map. */
async function zoomOut(page: Page, presses: number): Promise<void> {
  for (let i = 0; i < presses; i += 1) {
    await page.evaluate(() => document.querySelector<HTMLElement>('#controls [aria-label="Zoom Out"]')!.click());
    await still(page);
  }
}

test("branch-renderer.ts held alone lights the 3D cue with the number of references that come back to it from what it uses", async ({ page }) => {
  await countPulses(page);
  await page.goto(local(renderer));
  await still(page);
  const drawn = await drawnAgainst(page), scanned = await waysBack(page, "/", renderer);
  expect(scanned, "it and a file it uses use each other").toBeGreaterThan(0);
  expect(drawn.total, "the picture's number is the scan's").toBe(scanned);
  expect(drawn.lines.length, "the lines counted are drawn in the cue's colour").toBeGreaterThan(0);
  expect(drawn.amber).toBe(true);
  for (const line of drawn.lines) expect(line, "each leads back to what is held").toMatch(new RegExp(` uses ${renderer.replace(/[.]/gu, "\\.")}$`, "u"));
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("data-backward", backwardStrength(scanned));
  // The name stays what the toolbar's text buttons are named by, their label; the count is the description.
  await expect(button(page)).toHaveAccessibleName("3D");
  await expect(button(page)).toHaveAccessibleDescription(`${scanned} ${scanned === 1 ? "connection runs" : "connections run"} backward in 2D. Explore this scope in 3D.`);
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

test("the estate's ring of three files lights the cue once all three of its lines are drawn, and a picture without one puts it out", async ({ page }) => {
  // PaymentService uses Hub uses Gateway uses PaymentService's contract. Held alone, it draws its own two lines, which
  // run left to right; the third, between its two neighbours, closes the ring.
  await page.goto(local("PaymentService/PaymentService.cs", "/samples/estate/"));
  await still(page);
  expect(await drawnAgainst(page)).toMatchObject({ total: 0, lines: [] });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await still(page);
  const drawn = await drawnAgainst(page);
  expect(drawn.lines).toHaveLength(1);
  expect(drawn).toMatchObject({ total: 1, amber: true });
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("data-backward", "some");
  await expect(button(page)).toHaveAttribute("title", "1 connection runs backward in 2D. Explore this scope in 3D.");
  // GatewayClient.cs stands in no ring: every line of its picture runs left to right, and the cue goes out.
  await page.goto(local("Portal/Services/GatewayClient.cs", "/samples/estate/"));
  await still(page);
  expect(await drawnAgainst(page)).toMatchObject({ total: 0, lines: [] });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).not.toHaveAttribute("data-backward", /./u);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
});

test("letting go of a file that is used by what it uses puts the cue out with its picture", async ({ page }) => {
  await page.goto(local(renderer));
  await still(page);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: "Clear all pins", exact: true }).click();
  await still(page);
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
});

test("the backward connection count stays unchanged across zoom levels without pulsing again", async ({ page }) => {
  test.setTimeout(90_000);
  await countPulses(page);
  await page.goto(local(renderer));
  await still(page);
  const reading = await drawnAgainst(page);
  expect(reading.total).toBeGreaterThan(0);
  const title = await button(page).getAttribute("title");
  await zoomOut(page, 3);
  expect((await drawnAgainst(page)).total).toBe(reading.total);
  await expect(button(page)).toHaveAttribute("title", title!);
  await zoomOut(page, 4);
  expect((await drawnAgainst(page)).total).toBe(reading.total);
  await expect(button(page)).toHaveAttribute("title", title!);
  expect(await pulses(page), "zooming out without changing the count does not pulse again").toEqual({ started: 1, repeated: 0 });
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
  await showEveryConnection(page);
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
  await showEveryConnection(page);
  test.setTimeout(90_000);
  const flow = page.getByRole("button", { name: "Flow", exact: true });
  const structure = page.getByRole("button", { name: "Structure", exact: true });
  const address = () => linkOf(page);
  const savedLayout = (): Promise<unknown> => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}").spatialLayout, persistedNavKey("/samples/estate/explorer-data.json"));
  // A 2D link as the link command writes one: the 3D choice it carries is Structure, a fresh page's.
  const linked = (file: string): string => `/samples/estate/?s=${linkCode({ start: "cards", room: "structure", subject: file, held: [file], orderStated: true })}`;

  await page.goto(linked("PaymentService/PaymentService.cs"));
  await still(page);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(flow, "the cue's press enters Flow").toHaveAttribute("aria-pressed", "true");
  await expect(structure).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-spatial-layout", "flow");
  await expect.poll(() => address().room, { message: "the address carries Flow" }).toBe("flow");
  expect(address().subject, "the subject stays the subject").toBe("PaymentService/PaymentService.cs");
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

test("showing every connection of a cycle-free folder produces zero transient amber flash on wires or the 3D button (2026-12-05)", async ({ page }) => {
  const snapshot = linkCode({
    start: "cards",
    held: ["packages/explorer/src/client/panels/"]
  });
  await page.goto(`/?s=${snapshot}`);
  await still(page);
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);

  // Sample every animation frame through the move from the folder grid to every connection to prove no mid-flight doubling flash occurs.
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

  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await still(page);
  const probe = await page.evaluate(() => {
    (window as unknown as { __flashRunning?: boolean }).__flashRunning = false;
    return (window as unknown as { __flashProbe: { maxDoubling: number; maxBackwardAttr: number; cueLitFrames: number; pulses: number } }).__flashProbe;
  });
  expect(probe, "no transient amber wires, backward count spikes, or 3D cue flashes as every connection is shown").toEqual({
    maxDoubling: 0,
    maxBackwardAttr: 0,
    cueLitFrames: 0,
    pulses: 0
  });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
});

test("the amber 3D cue stays dark on a cyclic folder's grid, lights cleanly with every connection shown without mid-move doubling spikes, and clears immediately back in the grid (2026-12-05)", async ({ page }) => {
  const snapshot = linkCode({
    start: "cards",
    held: ["packages/explorer/src/client/views/localView/"]
  });
  await page.goto(`/?s=${snapshot}`);
  await still(page);
  await expect(button(page), "a folder grid does not read left to right").not.toHaveClass(/has-backward-wires/);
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

  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await still(page);
  const maxDoubling = await page.evaluate(() => {
    (window as unknown as { __cyclicRunning?: boolean }).__cyclicRunning = false;
    return (window as unknown as { __cyclicProbe: { maxDoubling: number } }).__cyclicProbe.maxDoubling;
  });
  expect(maxDoubling, "no transient mid-move doubling wires on forward connections").toBe(0);
  await expect(button(page)).toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", /backward in 2D/u);

  // Returning to the folder grid turns the cue off immediately without waiting for the move animation to finish.
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  await expect(button(page)).toHaveAttribute("title", "Local Map in 3D");
});

test("by itself the map stands one file of a circle twice: no line leads back, the button stays quiet, and the two are tied while one is pointed at", async ({ page }) => {
  await page.goto(local(renderer, "/", "on"));
  await still(page);
  expect(await waysBack(page, "/", renderer), "it and a file it uses use each other").toBeGreaterThan(0);
  expect(await drawnAgainst(page)).toMatchObject({ total: 0, lines: [] });
  await expect(button(page)).not.toHaveClass(/has-backward-wires/);
  // Every line runs from left to right.
  const back = await page.locator("#map-connections .thing-line").evaluateAll(all => all.filter(line => { const { a, b } = { a: (line as SVGPathElement).getPointAtLength(0), b: (line as SVGPathElement).getPointAtLength((line as SVGPathElement).getTotalLength()) }; return a.x >= b.x; }).length);
  expect(back).toBe(0);
  const twin = page.locator("#map-container .thing-file.thing-twin").first(), file = (await twin.getAttribute("data-id"))!;
  await expect(page.locator(`#map-container :is(.node-card[data-id="${file}"], .thing-row[data-key="${file}"]) .thing-twin-sign`), "both say so").toHaveCount(2);
  await expect(page.locator("#map-connections .thing-tether")).toHaveCount(0);
  await twin.locator(".local-file-name").hover();
  await expect(page.locator("#map-connections .thing-tether")).toHaveCount(1);
});
