import { expect, test } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope } from "../../packages/explorer/src/client/views/forceGraphScope";
import { WORLD_THEME_STORAGE_KEY } from "../../packages/explorer/src/client/views/worldMap/controller";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { linkOf, newestHeld, pathLink } from "./link-state";
import { farthestPlan } from "./plan-zoom";
import { focusEndOfTopBar, takeBoardAway } from "./shell-nav";
import { loadGraph, localMapSettled } from "./still-picture";

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const cardSelector = `#map-container .node-card[data-id="${ROOT}helpers.ts"]`;

test.use({ viewport: { width: 1600, height: 1000 } });

test("a row of a whole file narrows the pin to it and back", async ({ page }) => {
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  const card = page.locator(cardSelector);
  await card.getByRole("button", { name: "Pin helpers.ts", exact: true }).click();
  const ids = () => page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id).sort());
  const wholeFile = await ids();
  const row = card.locator('.symbol-row[data-symbol="format"]');
  const symbolPin = row.locator(".local-symbol-pin");
  await expect(row).toHaveClass(/symbol-pinned/);
  await expect(symbolPin).toHaveAttribute("aria-pressed", "false");
  // A row of a file pinned whole narrows the pin to it; released again, the last symbol leaves the file whole (2026-10-15)
  // The pin comes beside its name once the name's line is pointed at.
  await row.hover();
  await symbolPin.click();
  await expect(symbolPin).toHaveAttribute("aria-pressed", "true");
  const other = card.locator('.symbol-row[data-symbol="sum"]');
  await expect(other).not.toHaveClass(/symbol-pinned/);
  await symbolPin.click();
  await expect(symbolPin).toHaveAttribute("aria-pressed", "false");
  await expect(row).toHaveClass(/symbol-pinned/);
  await expect(other).toHaveClass(/symbol-pinned/);
  await expect(card.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  expect(await ids()).toEqual(wholeFile);
  await page.reload();
  await expect(row).toHaveClass(/symbol-pinned/);
  await expect(other).toHaveClass(/symbol-pinned/);
  await expect(card.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`#map-container .thing-outline[data-directory="${ROOT.replace(/\/$/u, "")}"]`)).toHaveCount(1);
});

for (const loading of [true, false]) test(`2D returns without another picture when 3D is ${loading ? "still opening" : "drawing slowly"}`, async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.clock.install();
  await page.goto(`/?view=local&mode=2d&node=${ROOT}helpers.ts`);
  const card = page.locator(cardSelector);
  await card.getByRole("button", { name: "Pin helpers.ts", exact: true }).click();
  await localMapSettled(page);
  const original = linkOf(page);
  if (loading) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
    await button("3D").evaluate(el => (el as HTMLElement).click());
    await expect(page.locator("#view-map")).toHaveClass(/perspective-held/);
  } else {
    await button("3D").click();
    await expect(button("Fit current scope")).toBeEnabled();
    await expect(page.locator("#view-graph")).toHaveClass(/active/);
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
    // DrawDelay measures actual frame gaps in the renderer. Exercise its signal on a fast GPU too.
    await page.locator("#graph-svg").evaluate(el => el.setAttribute("data-slow-drawing", ""));
  }
  await expect(button("2D")).toBeEnabled();
  const target = (await button("2D").boundingBox())!;
  await page.evaluate(() => performance.clearMeasures("live-docs:switch-capture-destination"));
  await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
  await expect(button("Fit current scope")).toBeEnabled();
  await expect(page.locator("#view-map")).toHaveClass(/active/);
  await expect(page.locator(".perspective-held, .perspective-hold-cover, .perspective-transition")).toHaveCount(0);
  await page.clock.resume();
  await localMapSettled(page);
  await button("Fit current scope").click();
  await localMapSettled(page);
  expect(await page.evaluate(() => performance.getEntriesByName("live-docs:switch-capture-destination").length)).toBe(0);
  await expect(card.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  expect(linkOf(page)).toMatchObject({ subject: original.subject, pins: original.pins });
});

test("scroll zooms within each perspective; only the 2D and 3D buttons change it", async ({ page }) => {
  // Where there is a board, scrolling out of either leads to it (passage.spec.ts), and from the one into the other never.
  await takeBoardAway(page);
  // With Group Wrappers Off (one hop in Flow), the 3D picture the bridge carries holds the subject's first hop as
  // spheres, the neighbourhood the 2D picture showed (zero hops with wrappers on holds it in bubbles); merged into what the suite saves.
  await page.addInitScript(({ key, version }) => {
    let saved: { version?: number; tuning?: { forceGraph?: Record<string, unknown> } } = { version };
    try { saved = JSON.parse(localStorage.getItem(key) ?? "") ?? saved; } catch { /* nothing saved yet */ }
    saved.version = version;
    saved.tuning = { ...saved.tuning, forceGraph: { ...saved.tuning?.forceGraph, groupWrappers: "off" } };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key: PERSISTED_UI_KEY, version: PERSISTED_UI_VERSION });
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  await expect(page.locator(cardSelector)).toBeVisible();
  await localMapSettled(page);
  await page.waitForTimeout(500);
  await page.mouse.move(950, 500);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(450);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(450);
  await expect(page.locator("#view-map")).toHaveClass(/active/);
  const scale = await page.locator("#map-viewport").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
  expect(scale).toBeLessThan(0.4);
  expect(scale).toBeGreaterThan(0);
  await expect(page.locator(".zoom-boundary, .perspective-transition")).toHaveCount(0);
  await page.getByRole("button", { name: "Return to reading size" }).click();
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const bridge = page.locator(".perspective-transition[data-graph-files]");
  await expect(bridge).toBeVisible();
  // The bridge carries the 3D picture as it stands when the transition reads it: at least its first piece, the subject
  // with its first hop, the neighbourhood the 2D picture showed, and at most the subject's whole picture, since the rest
  // enters a share a frame (discovery, 2026-10-31; before, the whole picture's first three hundred spheres).
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset", [], "flow");
  const scope = spatialScope(data.nodes, data.links, new Set([`${ROOT}helpers.ts`]), 1, link => linkPulls(link, "flow"));
  const neighbourhood = [...scope.hops.values()].filter(hop => hop <= 1).length;
  expect(neighbourhood).toBeGreaterThan(1);
  const carried = Number(await bridge.getAttribute("data-graph-files"));
  expect(carried).toBeGreaterThanOrEqual(neighbourhood);
  expect(carried).toBeLessThanOrEqual(scope.hops.size);
  await expect(bridge.locator(`[data-node-id="${ROOT}helpers.ts"]`)).toBeAttached();
  await expect(bridge).toHaveCount(0);
  await page.mouse.move(950, 500);
  await page.mouse.wheel(0, -4000);
  await page.waitForTimeout(450);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(450);
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator(".zoom-boundary, .perspective-transition")).toHaveCount(0);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map")).toHaveClass(/active/);
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect(page.locator(cardSelector)).toBeVisible();
});

test("a thirteen-file path keeps its ordered steps and what each card says through the overview", async ({ page }) => {
  // Thirteen keyboard stops and a perspective round trip run while the full graph unfolds. With software rendering
  // and trace snapshots this reached the last stop at 30s; keep the complete journey, including every outline check.
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const root = "tests/integration/programs/csharp/estate/";
  const from = `${root}Database/Oracle/CENTRAL.ACCOUNT.sql`, to = `${root}Portal/Pages/Default.aspx`;
  await page.goto(pathLink("/", from, to));
  await expect(page.locator("#pathfind-status")).toContainText("Path found: 13 files");
  // Two of the five are the page's hidden fields, which portal.js reads through its own serverValue().
  await expect(page.locator("#pathfind-status")).toContainText("5 references between these files run the other way and are not drawn in 2D");
  const ids = () => page.locator("#map-container .path-node .node-card").evaluateAll(cards => cards
    .sort((a, b) => Number((a.closest(".local-column") as HTMLElement).dataset.column) - Number((b.closest(".local-column") as HTMLElement).dataset.column))
    .map(card => {
      const id = (card as HTMLElement).dataset.id;
      if (!id) throw new Error("Path card is missing its file identity");
      return id;
    }));
  const before = await ids();
  expect(before).toHaveLength(13);
  expect(before[0]).toBe(from); expect(before[12]).toBe(to);
  // The names each card says, and how many more it counts.
  const said = () => page.locator("#map-container .path-node .node-card").evaluateAll(cards => cards.map(card => [
    (card as HTMLElement).dataset.id, ...[...card.querySelectorAll<HTMLElement>(".symbol-row")].map(row => row.dataset.symbol), card.querySelector(".thing-more")?.textContent ?? ""
  ]));
  const saidBefore = await said();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.getByRole("button", { name: "3D", exact: true })).toBeEnabled();
  await expect(page.locator("#pathfind-status")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#pathfind-status")).toContainText("not drawn in 2D");
  await expect(page.locator("#pathfind-path .pathfind-path-hop-name")).toHaveText(before.map(id => id.split("/").at(-1)!));
  const question = linkOf(page);
  const list = page.locator("#pathfind-path");
  expect(await list.evaluate(element => element.scrollWidth > element.clientWidth), "the long route needs horizontal navigation").toBe(true);
  await expect(list).toHaveAttribute("data-scroll-end", "true");
  await expect(list).not.toHaveAttribute("data-scroll-start", "true");
  await page.locator("#search-destination").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Clear the path", exact: true })).toBeFocused();
  // The path's report follows the top bar in the keyboard's order, whatever else the bar holds before its end.
  await focusEndOfTopBar(page);
  // First the telling of the path. At hop 1 of 13 Previous hop is disabled, so Next hop comes before the hop chips.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Tell this path step by step", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Next hop in path", exact: true })).toBeFocused();
  for (let index = 0; index < before.length; index++) {
    await page.keyboard.press("Tab");
    const hop = page.getByRole("button", { name: `Inspect path file ${index + 1} of 13: ${before[index]}`, exact: true });
    await expect(hop).toBeFocused();
    await expect(hop).toBeInViewport({ ratio: 1 });
    const room = await hop.evaluate(element => {
      const button = element.getBoundingClientRect();
      const strip = element.closest(".pathfind-path")!.getBoundingClientRect();
      const style = getComputedStyle(element);
      const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      return { left: button.left - strip.left - outline, right: strip.right - button.right - outline };
    });
    expect(room.left, "the focused hop's outline clears the left clipping edge").toBeGreaterThanOrEqual(0);
    expect(room.right, "the focused hop's outline clears the right clipping edge").toBeGreaterThanOrEqual(0);
  }
  expect(await list.evaluate(element => element.scrollLeft), "Tab reveals the far endpoint through native scrolling").toBeGreaterThan(0);
  await expect(list).toHaveAttribute("data-scroll-start", "true");
  await page.keyboard.press("Enter");
  await expect(page.locator("#detail-panel.visible")).toContainText(to);
  expect(linkOf(page)).toMatchObject({
    subject: question.subject,
    pins: question.pins,
    to: question.to,
    fileRead: to
  });
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map")).toHaveClass(/active/);
  expect(await ids()).toEqual(before);
  expect(await said()).toEqual(saidBefore);
  expect(linkOf(page).to).toEqual(to);
  expect(newestHeld(linkOf(page))).toBe(from);
});

test("a path's lines gather by file pair, and its folders' outlines go and come back in the order they hold each other", async ({ page }) => {
  await page.goto(pathLink("/samples/estate/", "Database/Oracle/CENTRAL.ACCOUNT.sql", "Portal/Pages/Default.aspx"));
  await localMapSettled(page);
  await page.mouse.move(1500, 950);
  await expect(page.locator('#map-container .local-directory-band[data-directory=""]')).toBeVisible();
  const nativeWires = await page.locator("#map-connections .connection-path").count();
  expect(nativeWires).toBeGreaterThan(10);
  for (const button of ["3D", "2D"]) {
    // The sampler stands before the click and records every frame from the layer's first to its last: installed after
    // four round trips to a page busy drawing the transition, it could miss the fold window entirely (2026-11-05).
    const recording = page.evaluate(async () => {
      const samples: Array<{ fold: number; lines: number; outer: number; inner: number }> = [], own = document.getElementById("map-connections")!;
      const shown = (directory: string): number => Number(getComputedStyle(document.querySelector(`#map-container .local-directory-band[data-directory="${directory}"] > .local-membrane`)!).opacity);
      let wires = 0, pairs = 0;
      await new Promise<void>(resolve => {
        let seen = false;
        const sample = (): void => {
          const layer = document.querySelector<HTMLElement>(".perspective-transition[data-graph-files]");
          if (!layer) { if (seen) resolve(); else requestAnimationFrame(sample); return; }
          seen = true;
          wires = Number(layer.dataset.symbolWires);
          pairs = Number(layer.dataset.filePairs);
          samples.push({ fold: Number(layer.dataset.wireFold), lines: Number(getComputedStyle(own).opacity), outer: shown("Portal"), inner: shown("Portal/Controllers") });
          requestAnimationFrame(sample);
        }; requestAnimationFrame(sample);
      });
      return { samples, wires, pairs };
    });
    await page.getByRole("button", { name: button, exact: true }).click();
    const { samples: frames, wires, pairs } = await recording;
    expect(wires).toBe(nativeWires);
    expect(pairs).toBeGreaterThan(1);
    expect(pairs).toBeLessThan(nativeWires);
    expect(frames.length).toBeGreaterThan(5);
    expect(frames.some(frame => frame.fold > 0 && frame.fold < 1)).toBe(true);
    expect(frames.filter(frame => frame.lines !== (frame.fold > 0 ? 0 : 1)), "the lines are the map's own or drawn above it, and never neither").toEqual([]);
    expect(frames.filter(frame => frame.inner < frame.outer), "a folder's outline never goes before that of the folder it is in").toEqual([]);
    if (button === "2D") expect(frames.some(frame => frame.outer === 0 && frame.inner > 0)).toBe(true);
  }
  expect(await page.locator("#map-connections .connection-path").count()).toBe(nativeWires);
});

test("the held file of a plan seen from farther back, away from the middle there, comes to rest in the middle of its room", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const service = "PaymentService/PaymentService.cs";
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(service)}`);
  await expect(page.locator(`#map-container .node-card[data-id="${service}"]`)).toBeVisible();
  await localMapSettled(page);
  await farthestPlan(page);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });

  // Once the plan has become the room, the camera lets go of where the file stood on the plan.
  const canvas = (await page.locator("#graph-svg").boundingBox())!;
  await expect.poll(async () => {
    const subject = (await renderedNodes(page)).find(node => node.id === service);
    if (!subject) return false;
    const nx = (subject.x - canvas.x) / canvas.width;
    const ny = (subject.y - canvas.y) / canvas.height;
    return nx >= 0.25 && nx <= 0.75 && ny >= 0.22 && ny <= 0.78;
  }, { timeout: 10_000, message: "PaymentService.cs settles near the center of the 3D viewport rather than stranded in the top-right corner" }).toBe(true);
});

for (const [sky, board] of [["light", false], ["dark", false], ["light", true]] as const) test(`the wired map tilts as one plane on departure and return under the ${sky} sky${board ? ", on the floor of its building" : ""}`, async ({ page }) => {
  if (!board) await takeBoardAway(page);
  await page.setViewportSize({ width: 1366, height: 640 });
  await observeGraph(page);
  await page.addInitScript(({ key, sky }) => localStorage.setItem(key, sky), { key: WORLD_THEME_STORAGE_KEY, sky });
  const from = "Portal/Controllers/PaymentsController.cs", client = "Portal/Services/GatewayClient.cs";
  const to = "Gateway/Controllers/PaymentsController.cs";
  await page.clock.install();
  await page.goto(pathLink("/samples/estate/", from, to, { at: { step: 1, address: client } }));
  await localMapSettled(page);
  const layer = page.locator(".perspective-transition[data-graph-files]");
  for (const direction of ["3D", "2D"]) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
    const sphere = direction === "2D" ? (await renderedNodes(page)).find(node => node.id === client)! : null;
    await page.getByRole("button", { name: direction, exact: true }).evaluate(button => (button as HTMLElement).click());
    await expect.poll(async () => {
      await page.clock.runFor(16);
      return layer.count();
    }, { intervals: [0] }).toBe(1);
    if (sphere) {
      // The 2D toolbar shortens the drawing area. That must crop the bottom, never squash the room
      // and send the sphere away from its native position on the first frame.
      const peak = await layer.locator(".perspective-files").evaluate((canvas: HTMLCanvasElement, point) => {
        const frame = canvas.getBoundingClientRect();
        const x = Math.round((point.x - frame.left) * canvas.width / frame.width);
        const y = Math.round((point.y - frame.top) * canvas.height / frame.height);
        return Math.max(...canvas.getContext("2d")!.getImageData(x, y, 1, 1).data.slice(0, 3));
      }, sphere);
      expect(peak, "GatewayClient.cs stands where the 3D camera put it").toBeGreaterThan(120);
    }
    // Stop in the card fold in both directions. Measure the real projected edges in the browser.
    const elapsed = Number(await layer.getAttribute("data-progress"));
    await page.clock.runFor(Math.round(((direction === "3D" ? .3 : .7) - elapsed) * 1400));
    const cards = await page.locator("#map-container .node-card[data-id]").evaluateAll(elements => elements.map(card => {
      const edge = (top: string): DOMRect => {
        const line = document.createElement("span");
        Object.assign(line.style, { position: "absolute", left: "0", width: "100%", height: "0", top });
        card.append(line);
        const rect = line.getBoundingClientRect();
        line.remove();
        return rect;
      };
      const id = (card as HTMLElement).dataset.id!, top = edge("0"), bottom = edge("100%"), column = getComputedStyle(card.closest(".local-column")!);
      const beam = document.createElement("span");
      beam.style.color = "var(--doorway-beam)";
      card.append(beam);
      const expected = getComputedStyle(beam).color.match(/\d+/g)!.join(", ");
      beam.remove();
      return {
        id, name: Number(getComputedStyle(document.querySelector(`.perspective-file-name[data-node-id="${CSS.escape(id)}"]`)!).opacity), lit: column.boxShadow.includes(expected),
        alpha: Number(column.opacity), near: bottom.width, far: top.width, rise: top.height, tall: (card as HTMLElement).offsetHeight,
        shift: bottom.left + bottom.width / 2 - top.left - top.width / 2
      };
    }));
    for (const id of [from, client, to]) {
      const card = cards.find(item => item.id === id)!;
      expect(card.alpha).toBeGreaterThan(.65);
      expect(card.name).toBeGreaterThan(.95);
      expect(card.lit, "both controllers offer HTTP routes, the client consumes one").toBe(id !== client);
      // The floor of the room lies a little farther off than the plan did.
      expect(card.far).toBeGreaterThan(board ? 60 : 80);
      if (!board) expect(card.near, id).toBeGreaterThan(1.05 * card.far);
    }
    const [first, last] = [from, to].map(id => cards.find(item => item.id === id)!);
    if (board) {
      // The board has no perspective, so on one floor every card leans by the same.
      expect(Math.abs(first.shift), "the plan leans").toBeGreaterThan(5);
      expect(first.near / first.far).toBeCloseTo(1, 2);
      for (const card of [cards.find(item => item.id === client)!, last]) {
        expect(card.shift / card.tall, card.id).toBeCloseTo(first.shift / first.tall, 2);
        expect(card.rise / card.far, card.id).toBeCloseTo(first.rise / first.far, 2);
      }
    } else {
      // Independent rotations about each card would miss this. The two controllers lean apart.
      expect(first.shift).toBeLessThan(-5);
      expect(last.shift).toBeGreaterThan(5);
    }
    await page.clock.runFor(1600);
    await page.clock.resume();
    await expect(layer).toHaveCount(0);
    // A wait and no judgement of speed: drawn without a graphics card, the room rests some five seconds after it stands.
    if (direction === "3D") await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  }
});

for (const mirrored of [false, true]) test(`the outlines of a plan become the skins of its folders, and come back${mirrored ? " of a mirrored map in a narrow window" : ""}`, async ({ page }) => {
  await page.setViewportSize({ width: mirrored ? 760 : 1366, height: mirrored ? 800 : 640 });
  await page.clock.install();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const layer = page.locator(".perspective-transition[data-graph-files]");
  await page.goto("/samples/estate/?view=local&mode=2d&node=Portal/Services/GatewayClient.cs");
  await localMapSettled(page);
  await button("Fit current scope").click();
  await localMapSettled(page);
  if (mirrored) {
    await button("Mirror the map").click();
    await localMapSettled(page);
  }
  await button("3D").click();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(layer).toHaveCount(0);
  if (await button("Flow").getAttribute("aria-pressed") !== "true") await button("Flow").click();
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false");
  await expect(button("Show connections")).toHaveAttribute("aria-pressed", "false");
  await page.mouse.move(5, 10);

  for (const direction of ["2D", "3D"]) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
    // The room can start drawing before any animation frame. Inspect this interval
    // synchronously so a fast machine cannot skip the stationary source picture.
    const covered = await button(direction).evaluate(button => {
      (button as HTMLElement).click();
      const ground = document.querySelector(".perspective-ground");
      const held = document.querySelector(".perspective-held");
      if (!ground || !held) return false;
      const room = document.getElementById("views")!.getBoundingClientRect();
      const box = ground.getBoundingClientRect();
      const groundOf = (element: Element): string => getComputedStyle(element).getPropertyValue("--map-ground");
      return !!groundOf(ground) && groundOf(ground) === groundOf(document.getElementById("view-map")!)
        && box.left === room.left && box.top === room.top && box.right === room.right && box.bottom === room.bottom
        && ground.nextElementSibling === held && getComputedStyle(ground).zIndex === getComputedStyle(held).zIndex;
    });
    expect(covered, "the arriving room cannot show through the held map").toBe(true);
    await expect.poll(async () => { await page.clock.runFor(16); return layer.count(); }, { intervals: [0] }).toBe(1);
    const stop = async (t: number): Promise<void> => {
      const elapsed = Number(await layer.getAttribute("data-progress"));
      const target = direction === "2D" ? t : 1 - t;
      expect(elapsed).toBeLessThan(target);
      await page.clock.runFor(Math.round((target - elapsed) * 1400));
    };
    // The building's own wall becomes the room's walls and no skin.
    const outlines = () => page.locator("#map-container .local-directory-band:not(.is-wall) > .local-membrane").evaluateAll(all => [...new Set(all.map(each => Number(getComputedStyle(each).opacity)))]);
    if (direction === "3D") expect(Math.min(...await outlines()), "the plan has its outlines as it begins to turn").toBeGreaterThan(.9);
    // The files of Models have cards on the plan and stand in their folder's skin, still closed, in the room.
    await expect(layer.locator(".perspective-file-name")).toHaveCount(5);
    await stop(.74);
    // In this window the spheres have nearly vanished. Read the actual rim pixels from the canvas.
    const rim = await layer.locator(".perspective-files").evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 145) count++;
      return count;
    });
    expect(rim).toBeGreaterThan(150);
    expect(await outlines(), "each folder is one shape: where its skin is drawn, the plan's outline is not").toEqual([0]);
    await page.clock.runFor(1400);
    await page.clock.resume();
    await expect(layer).toHaveCount(0);
    await expect(page.locator(".perspective-ground")).toHaveCount(0);
    if (direction === "2D") await localMapSettled(page);
  }
});
