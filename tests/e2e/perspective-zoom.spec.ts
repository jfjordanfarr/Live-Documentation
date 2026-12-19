import { expect, test } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope } from "../../packages/explorer/src/client/views/forceGraphScope";
import { WORLD_THEME_STORAGE_KEY } from "../../packages/explorer/src/client/views/worldMap/controller";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { linkOf, newestHeld, pathLink } from "./link-state";
import { focusEndOfTopBar } from "./shell-nav";
import { loadGraph, localMapSettled, panIntoView } from "./still-picture";

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const cardSelector = `#map-container .node-card[data-id="${ROOT}helpers.ts"]`;

test.use({ viewport: { width: 1600, height: 1000 } });

test("hover isolates within retained files, and a row of a whole file narrows the pin to it and back", async ({ page }) => {
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  const card = page.locator(cardSelector);
  await card.getByRole("button", { name: "Pin helpers.ts", exact: true }).click();
  const ids = () => page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id).sort());
  const wholeFile = await ids();
  const label = card.locator('.symbol-row[data-symbol="format"] .symbol-label-wrapper');
  const row = card.locator('.symbol-row[data-symbol="format"]');
  const symbolPin = row.locator(".local-symbol-pin");
  await page.mouse.move(900, 60);
  await label.hover();
  await expect(page.locator("#map-container")).toHaveClass(/symbol-hover-active/);
  const unrelated = card.locator(".symbol-row:not(.symbol-highlighted):not(.branch-symbol-hidden) .symbol-label-wrapper").first();
  await expect.poll(() => unrelated.evaluate(element => Number(getComputedStyle(element).opacity))).toBeLessThan(.8);
  await expect(row).toHaveClass(/symbol-pinned/);
  await expect(symbolPin).toHaveAttribute("aria-pressed", "false");
  await page.mouse.move(900, 60);
  await expect(page.locator("#map-container")).not.toHaveClass(/symbol-hover-active/);
  await expect(row).toHaveClass(/symbol-pinned/);
  // A row of a file pinned whole narrows the pin to it; released again, the last symbol leaves the file whole (2026-10-15)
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
  await expect(page.locator('.local-directory-band[data-directory="tests/integration/programs/typescript/rosetta/src"]')).toBeVisible();
});

test("perspective copies preserve every computed SVG declaration sparsely without custom properties, animations, or live hooks", async ({ page }) => {
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  // At rest, so that the reading and the copy see the map at one band: the card ladder declares some of a card's custom
  // properties only from the middle band out (--title-room-h, --title-scale), and the arrival passes through the middle
  // band on its way in, so a reading taken while its camera still moved found them set where the copy, made at rest,
  // had none (the gates of 2026-11-07).
  await localMapSettled(page);
  const expected = await page.locator(`${cardSelector} .local-file-pin svg path`).evaluate(element => {
    const source = element as SVGElement;
    source.id = "transition-source-marker";
    source.setAttribute("data-transition-source", "marker");
    source.setAttribute("onclick", "void 0");
    // A value that holds the punctuation of a declaration block, on a property a copy carries; and a custom property,
    // which a copy does not carry (below).
    source.style.fontFamily = '"left;right:still"';
    source.style.setProperty("--snapshot-punctuation", '"left;right:still"');
    source.style.strokeDasharray = "1px, 2px";
    const computed = getComputedStyle(source);
    const names = Array.from(computed);
    // A copy carries no custom property since 2026-11-23, never replays live animations, and since 2026-11-24 emits
    // only sparse declarations that differ from a neutral baseline or inherited parent style while keeping every
    // computed non-custom property identical inside the transition layer.
    return Object.fromEntries(names
      .filter(name => !name.startsWith("--") && name !== "interactivity" && name !== "animation" && !name.startsWith("animation-"))
      .map(name => [name, computed.getPropertyValue(name)]));
  });
  expect(expected["font-family"]).toBe('"left;right:still"');
  expect(expected["stroke-dasharray"]).toBe("1px, 2px");
  expect(Object.keys(expected).length, "the computed declarations a copy is compared by").toBeGreaterThan(300);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const bridge = page.locator(".perspective-transition[data-graph-files]");
  await expect(bridge).toBeVisible();
  const ghost = bridge.locator(`.perspective-card:has(+ .perspective-file-name[data-node-id="${ROOT}helpers.ts"])`);
  const copyReport = await ghost.locator('button[aria-label="Pin helpers.ts"] svg path').evaluate((element, names) => {
    const target = element as SVGElement;
    const computed = getComputedStyle(target);
    return {
      computed: Object.fromEntries(names.map(name => [name, computed.getPropertyValue(name)])),
      animationName: computed.getPropertyValue("animation-name"),
      inlineCount: target.style.length,
      customProps: Array.from(target.style).filter(name => name.startsWith("--"))
    };
  }, Object.keys(expected));
  expect(copyReport.computed).toEqual(expected);
  expect(copyReport.animationName).toBe("none");
  expect(copyReport.inlineCount, "sparse copy emits far fewer inline declarations than all computed properties").toBeLessThan(80);
  expect(copyReport.customProps, "the custom properties a copy carries").toEqual([]);
  await expect(bridge).toHaveAttribute("aria-hidden", "true");
  await expect(bridge).toHaveAttribute("inert", "");
  await expect(bridge.locator("[id], [data-transition-source], [onclick]")).toHaveCount(0);
  await expect(page.locator("#transition-source-marker")).toHaveCount(1);
  await expect(bridge).toHaveCount(0);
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

test("a thirteen-file path keeps its ordered steps and constrained symbols through the overview", async ({ page }) => {
  // Thirteen keyboard stops and a perspective round trip run while the full graph unfolds. With software rendering
  // and trace snapshots this reached the last stop at 30s; keep the complete journey, including every outline check.
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const root = "tests/integration/programs/csharp/estate/";
  const from = `${root}Database/Oracle/CENTRAL.ACCOUNT.sql`, to = `${root}Portal/Pages/Default.aspx`;
  await page.goto(pathLink("/", from, to));
  await expect(page.locator("#pathfind-status")).toContainText("Path found: 13 files");
  await expect(page.locator("#pathfind-status")).toContainText("3 references between these files run the other way and are not drawn in 2D");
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
  expect(await page.locator("#map-container .local-disclosure[data-symbol-disclosure]").count()).toBeGreaterThan(0);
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
  // At hop 1 of 13, Previous hop is disabled so Tab lands on Next hop before walking the hop chips.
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
  expect(linkOf(page).to).toEqual(to);
  expect(newestHeld(linkOf(page))).toBe(from);
});

test("native symbol wires gather by file pair and directory shells reverse their containment order", async ({ page }) => {
  await page.goto("/?view=local&node=scripts/slopcop/symbolReferences.ts");
  const card = (name: string) => page.locator(`#map-container .node-card[data-id="scripts/slopcop/${name}"]`);
  await card("symbolReferences.ts").getByRole("button", { name: "Pin symbolReferences.ts", exact: true }).click();
  await localMapSettled(page);
  await panIntoView(page, card("check-symbols.ts").getByRole("button", { name: "Pin check-symbols.ts", exact: true }));
  await card("check-symbols.ts").getByRole("button", { name: "Pin check-symbols.ts", exact: true }).click();
  await localMapSettled(page);
  await page.mouse.move(1500, 950);
  await expect(page.locator('#map-container .local-directory-band[data-directory=""]')).toBeVisible();
  const nativeWires = await page.locator("#map-connections .connection-path").count();
  expect(nativeWires).toBeGreaterThan(10);
  for (const button of ["3D", "2D"]) {
    // The sampler stands before the click and records every frame from the layer's first to its last: installed after
    // four round trips to a page busy drawing the transition, it could miss the fold window entirely (2026-11-05).
    const recording = page.evaluate(async () => {
      const samples: Array<{ fold: number; root: number; children: number[]; childDirs: string[] }> = [];
      let wires = 0, pairs = 0;
      await new Promise<void>(resolve => {
        let seen = false;
        const sample = (): void => {
          const layer = document.querySelector<HTMLElement>(".perspective-transition[data-graph-files]");
          if (!layer) { if (seen) resolve(); else requestAnimationFrame(sample); return; }
          seen = true;
          wires = Number(layer.dataset.symbolWires);
          pairs = Number(layer.dataset.filePairs);
          const root = layer.querySelector<HTMLElement>('[data-transition-directory=""]')!;
          const children = [...layer.querySelectorAll<HTMLElement>('[data-depth="1"]')];
          samples.push({
            fold: Number(layer.dataset.wireFold),
            root: Number(root.style.opacity),
            children: children.map(child => Number(child.style.opacity)),
            childDirs: children.map(child => child.dataset.transitionDirectory ?? "")
          });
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
    expect(frames.every(frame => frame.children.length >= 2
      && frame.childDirs.includes("scripts/slopcop")
      && frame.childDirs.includes("packages/engine/src/tooling")
      && frame.children.every(child => child >= frame.root))).toBe(true);
    if (button === "2D") {
      expect(frames.some(frame => frame.root === 0 && frame.children.some(child => child > 0))).toBe(true);
    }
  }
  await expect(card("symbolReferences.ts").locator('.symbol-row[data-symbol="SymbolIssueSeverity"]')).toHaveClass(/symbol-pinned/);
  expect(await page.locator("#map-connections .connection-path").count()).toBe(nativeWires);
  // Expanding folded unconnected symbols on the pinned card reveals `SymbolIssueKind` still pinned, without disturbing native wires.
  const unfold = card("symbolReferences.ts").locator('button[data-symbol-disclosure][data-disclosure-target="all"]');
  await panIntoView(page, unfold);
  await unfold.click();
  await localMapSettled(page);
  await expect(card("symbolReferences.ts").locator('.symbol-row[data-symbol="SymbolIssueKind"]')).toHaveClass(/symbol-pinned/);
  expect(await page.locator("#map-connections .connection-path").count()).toBe(nativeWires);
});

test("nested directory animation represents each ancestor once, without loose-file pseudo-membranes", async ({ page }) => {
  const directory = "packages/explorer/src/client/views/localView";
  await page.goto(`/?view=local&node=${directory}/controller.ts`);
  await page.locator(".local-focus").getByRole("button", { name: "Pin controller.ts", exact: true }).click();
  const names = await page.locator("#map-container .local-directory-band").evaluateAll(bands => bands.map(band => (band as HTMLElement).dataset.directory));
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(expect.arrayContaining(["", "packages/explorer/src", "packages/explorer/src/client", "packages/explorer/src/client/views", directory]));
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const bridge = page.locator(".perspective-transition[data-graph-files]");
  await expect(bridge).toBeVisible();
  const shells = await bridge.locator("[data-transition-directory]").evaluateAll(bands => bands.map(band => ({ name: (band as HTMLElement).dataset.transitionDirectory, depth: Number((band as HTMLElement).dataset.depth) })));
  expect(shells.map(shell => shell.name)).toEqual(names);
  expect(shells.find(shell => shell.name === "")?.depth).toBe(0);
  expect(shells.find(shell => shell.name === directory)?.depth).toBe(4);
  await expect(bridge).toHaveCount(0);
});

test("zoomed-out 2D -> 3D transition mounts the frozen card copy with its title and settles an off-center subject cleanly into 3D center", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const service = "PaymentService/PaymentService.cs";
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(service)}`);
  await expect(page.locator(`#map-container .node-card[data-id="${service}"]`)).toBeVisible();
  await localMapSettled(page);
  for (let press = 0; press < 3; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  }
  await localMapSettled(page);
  await page.waitForTimeout(300);

  const copyProbe = page.evaluate(async (id: string) => {
    return await new Promise<{ found: boolean; hasTitle: boolean; sample: string }>(resolve => {
      const deadline = performance.now() + 8000;
      const poll = (): void => {
        const label = document.querySelector<HTMLElement>(`.perspective-transition[data-graph-files] .perspective-file-name[data-node-id="${CSS.escape(id)}"]`);
        const card = label?.previousElementSibling?.matches(".perspective-card") ? label.previousElementSibling : null;
        if (label || performance.now() > deadline) {
          const text = card?.textContent ?? "";
          resolve({ found: Boolean(card), hasTitle: text.includes("PaymentService.cs"), sample: text.slice(0, 160) });
          return;
        }
        requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });
  }, service);

  await page.getByRole("button", { name: "3D", exact: true }).click();
  const copied = await copyProbe;
  expect(copied.found, "frozen copy of PaymentService.cs mounted in transition layer").toBe(true);
  expect(copied.hasTitle, `frozen copy carries PaymentService.cs title (got: ${JSON.stringify(copied.sample)})`).toBe(true);
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });

  // After the 2D -> 3D morph completes, the camera releases the 2D corner anchor and settles the subject cleanly into the center band.
  const canvas = (await page.locator("#graph-svg").boundingBox())!;
  await expect.poll(async () => {
    const subject = (await renderedNodes(page)).find(node => node.id === service);
    if (!subject) return false;
    const nx = (subject.x - canvas.x) / canvas.width;
    const ny = (subject.y - canvas.y) / canvas.height;
    return nx >= 0.25 && nx <= 0.75 && ny >= 0.22 && ny <= 0.78;
  }, { timeout: 10_000, message: "PaymentService.cs settles near the center of the 3D viewport rather than stranded in the top-right corner" }).toBe(true);
});

for (const sky of ["light", "dark"]) test(`the wired map tilts as one plane on departure and return under the ${sky} sky`, async ({ page }) => {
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
    const cards = await layer.locator(".perspective-card").evaluateAll(wrappers => wrappers.map(wrapper => {
      const edge = (top: string): DOMRect => {
        const line = document.createElement("span");
        Object.assign(line.style, { position: "absolute", left: "0", width: "100%", height: "0", top });
        wrapper.append(line);
        const rect = line.getBoundingClientRect();
        line.remove();
        return rect;
      };
      const top = edge("0"), bottom = edge("100%");
      const beam = document.createElement("span");
      beam.style.color = "var(--doorway-beam)";
      wrapper.append(beam);
      const expected = getComputedStyle(beam).color.match(/\d+/g)!.join(", ");
      beam.remove();
      return {
        id: (wrapper.nextElementSibling as HTMLElement).dataset.nodeId,
        name: Number(getComputedStyle(wrapper.nextElementSibling!).opacity),
        lit: getComputedStyle(wrapper).boxShadow.includes(expected),
        alpha: Number(getComputedStyle(wrapper).opacity), near: bottom.width, far: top.width,
        shift: bottom.left + bottom.width / 2 - top.left - top.width / 2
      };
    }));
    for (const id of [from, client, to]) {
      const card = cards.find(item => item.id === id)!;
      expect(card.alpha).toBeGreaterThan(.65);
      expect(card.name).toBeGreaterThan(.95);
      expect(card.lit, "both controllers offer HTTP routes, the client consumes one").toBe(id !== client);
      expect(card.far).toBeGreaterThan(80);
      expect(card.near, id).toBeGreaterThan(1.05 * card.far);
    }
    // Independent rotations about each card would miss this. The two controllers lean apart.
    expect(cards.find(item => item.id === from)!.shift).toBeLessThan(-5);
    expect(cards.find(item => item.id === to)!.shift).toBeGreaterThan(5);
    await page.clock.runFor(1600);
    await page.clock.resume();
    await expect(layer).toHaveCount(0);
    if (direction === "3D") await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false");
  }
});

for (const quiet of [false, true]) test(`Flow Tunnels split into folders and reunite ${quiet ? "in a quiet mirror" : "along the visible routes"}`, async ({ page }) => {
  await page.setViewportSize({ width: quiet ? 760 : 1366, height: quiet ? 800 : 640 });
  await page.clock.install();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const layer = page.locator(".perspective-transition[data-graph-files]");
  await page.goto("/samples/estate/?view=local&mode=2d&node=Portal/Services/GatewayClient.cs");
  await localMapSettled(page);
  await button("Fit current scope").click();
  await localMapSettled(page);
  if (quiet) {
    await button("Mirror the map").click();
    await localMapSettled(page);
    await button("Show connections").click();
    await expect(page.locator("#map-connections")).toHaveClass(/quiet-isolate/);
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
      return getComputedStyle(ground).backgroundColor === getComputedStyle(document.getElementById("main")!).backgroundColor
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
    const wash = layer.locator(".perspective-crossings");
    // Models is still folded in the room. The two matched controllers and GatewayClient
    // keep moving, while the unmatched model cards remain ordinary copies.
    await expect(layer.locator(".perspective-file-name")).toHaveCount(5);
    if (direction === "3D") {
      await stop(.97);
      if (!quiet) await expect(wash).toHaveCSS("opacity", "0");
    }
    await stop(.74);
    // In this window the native directory copies are hidden and the spheres have nearly
    // vanished. Read the actual rim pixels from the canvas, even with all routes hidden.
    const rim = await layer.locator(".perspective-files").evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 145) count++;
      return count;
    });
    expect(rim).toBeGreaterThan(150);
    if (quiet) {
      await expect(layer).toHaveAttribute("data-symbol-wires", "0");
      await expect(wash).toHaveCount(0);
    } else {
      const trail = await wash.evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 40) count++;
        return { count, alpha: Number(getComputedStyle(canvas).opacity) };
      });
      expect(trail.count).toBeGreaterThan(150);
      expect(trail.alpha).toBeGreaterThan(.1);
    }
    if (direction === "2D") {
      await stop(.97);
      if (!quiet) await expect(wash).toHaveCSS("opacity", "0");
    }
    await page.clock.runFor(1400);
    await page.clock.resume();
    await expect(layer).toHaveCount(0);
    await expect(page.locator(".perspective-ground")).toHaveCount(0);
    if (direction === "2D") await localMapSettled(page);
  }
});
