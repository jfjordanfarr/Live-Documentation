import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { framePadding } from "../../packages/explorer/src/client/views/localView/layout-measure";
import { unconnectedSymbols } from "../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { normalizeSymbolIdentifier } from "../../packages/explorer/src/client/views/symbolAnchors";
import { currentCrumb, expectSubject, rootNameOf, setDisplay, tuningControl } from "./shell-nav";
import { askEveryCard, AT_READING_SIZE, displayNames, gesture, loadGraph, LOCAL_MAP, localMapSettled, localRetainUrl, panIntoView, readPicture, scoreFlow, scoreForeign, scoreOcclusion, showEveryConnection } from "./still-picture";

/** These journeys inspect symbol pins, labels, and controls at reading size rather than testing pull-back arrival.
 * Merging preserves tuning choices written before a reload (such as symbolOrder and askEveryCard). */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, version, arrival }) => {
    let saved: { version?: number; tuning?: { localMap?: Record<string, unknown> } } = { version };
    try { saved = JSON.parse(localStorage.getItem(key) ?? "") ?? saved; } catch { /* nothing saved yet */ }
    saved.version = version;
    saved.tuning = { ...saved.tuning, localMap: { searchStarts: 0, ...saved.tuning?.localMap, ...arrival } };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key: PERSISTED_UI_KEY, version: PERSISTED_UI_VERSION, arrival: AT_READING_SIZE });
});

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const card = (page: Page, file: string) => page.locator(`#map-container .node-card[data-id="${ROOT}${file}"]`);
const row = (page: Page, file: string, symbol: string) => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"]`);
const pin = (page: Page, file: string, symbol: string) => row(page, file, symbol).locator(".local-symbol-pin");

async function start(page: Page): Promise<void> {
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  await expect(card(page, "helpers.ts")).toBeVisible();
  await page.waitForTimeout(500);
}

async function branches(page: Page): Promise<void> {
  await panIntoView(page, pin(page, "helpers.ts", "format"));
  await pin(page, "helpers.ts", "format").click();
  const reveal = card(page, "processor.ts").locator('button[data-symbol-disclosure][data-disclosure-target="connected"], button[data-symbol-disclosure][data-disclosure-target="all"]').first();
  await panIntoView(page, reveal);
  await reveal.click();
  await panIntoView(page, pin(page, "processor.ts", "run"));
  await pin(page, "processor.ts", "run").click();
  // Each pin moves the picture to its next arrangement; the measurements below are of the picture at rest.
  await localMapSettled(page);
}

test("a geometrically backward ordinary wire cues 3D and clearing the fault removes the cue", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/samples/estate/?view=local&node=Portal/Services/GatewayClient.cs");
  await localMapSettled(page);
  const button = page.getByRole("button", { name: "3D", exact: true });
  await expect(button).not.toHaveClass(/has-backward-wires/);
  const wires = page.locator("#map-connections path.connection-path[data-source-id]:not(.back-route)");
  const consumer = await wires.first().getAttribute("data-source-id");
  expect(consumer).toBeTruthy();
  // Controlled rendering fault: the owner's rare natural case has not been captured yet. Move an actual consumer
  // behind its providers, then use the public packing action to redraw its real anchors and routes.
  const displacement = await page.addStyleTag({ content: `.node-card[data-id="${consumer}"] { transform: translateX(-3000px) !important; }` });
  const repack = async (itemGap: number): Promise<void> => page.evaluate(value => {
    const input = document.querySelector<HTMLInputElement>("#tuning-item-gap")!;
    input.value = String(value); input.dispatchEvent(new Event("input", { bubbles: true }));
  }, itemGap);
  await repack(16);
  await localMapSettled(page);
  expect(await wires.evaluateAll(elements => elements.some(element => {
    const path = element as SVGPathElement;
    return path.getPointAtLength(path.getTotalLength()).x < path.getPointAtLength(0).x;
  }))).toBe(true);
  await expect(button).toHaveClass(/has-backward-wires/);
  await expect(button).toHaveAttribute("title", /backward in 2D/);
  // What the cue counts is drawn in the cue's colour (2026-11-19): the doubling wires, and they only.
  const strokes = () => wires.evaluateAll(elements => elements.map(element => {
    const path = element as SVGPathElement;
    return { doubles: path.getPointAtLength(path.getTotalLength()).x < path.getPointAtLength(0).x, stroke: getComputedStyle(path).stroke };
  }));
  const cue = `rgb(${channels(PALETTES[DEFAULT_PALETTE].signal.cue).join(", ")})`;
  const displaced = await strokes();
  const doubling = displaced.filter(wire => wire.doubles);
  expect(doubling.length).toBeGreaterThan(0);
  expect(doubling.map(wire => wire.stroke), "a wire that ends left of its start wears the cue's colour").toEqual(doubling.map(() => cue));
  await displacement.evaluate(element => element.parentNode?.removeChild(element));
  await repack(24);
  await localMapSettled(page);
  await expect(button).not.toHaveClass(/has-backward-wires/);
  expect((await strokes()).filter(wire => wire.stroke === cue), "no wire keeps the cue's colour once none doubles back").toEqual([]);
});

/** Every lane's height and the slot lines it publishes, as the router reads them. */
async function readLanes(page: Page): Promise<Array<{ height: number; slots: number[] }>> {
  return page.locator("#map-container .local-pass-through[data-lane]").evaluateAll(elements => elements.map(element => ({
    height: (element as HTMLElement).offsetHeight,
    slots: ((element as HTMLElement).dataset.slots ?? "").split(",").map(Number)
  })));
}

/**
 * A lane is a box around its slots: its first wire 9 px below its top (the padding and the slot's middle pixel), each next
 * wire at least the 7 px pitch further, its bottom edge 10 px below the last.
 */
function expectLaneBoxes(lanes: ReadonlyArray<{ height: number; slots: number[] }>): void {
  for (const lane of lanes) {
    expect(lane.slots[0]).toBe(9);
    for (let i = 1; i < lane.slots.length; i++) expect(lane.slots[i] - lane.slots[i - 1]).toBeGreaterThanOrEqual(7);
    expect(lane.height).toBe(lane.slots[lane.slots.length - 1] + 10);
  }
}

test("independent symbol branches draw their own connections, survive reload, and releasing a file's only symbol leaves it whole until the tray releases it", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1100 });
  await start(page);
  await branches(page);
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "true");
  // Neither pin asked for this relationship, though both its files are shown: Show connections draws it, and only it.
  const between = page.locator(`#map-connections .connection-path[data-source-id="${ROOT}models.ts"][data-target-id="${ROOT}types.ts"]`);
  await expect(between).toHaveCount(0);
  const everything = page.getByRole("button", { name: "Show connections", exact: true });
  await everything.click();
  await localMapSettled(page);
  await expect(between.first()).toBeAttached();
  await everything.click();
  await localMapSettled(page);
  await expect(between).toHaveCount(0);
  // Packing may place another retained card beyond the current frame. Reach
  // its pin with the same pan gesture a person uses, preserving the held card.
  await gesture(page, LOCAL_MAP, `#map-container .node-card[data-id="${ROOT}types.ts"] .symbol-row[data-symbol="ProcessorConfig"] .local-symbol-pin`);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("3 pins");
  await page.reload();
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await localMapSettled(page);
  // Releasing the only pinned symbol of processor.ts leaves the file pinned whole (the owner's rule of 2026-10-15)
  await gesture(page, LOCAL_MAP, `#map-container .node-card[data-id="${ROOT}processor.ts"] .symbol-row[data-symbol="run"] .local-symbol-pin`);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("3 pins");
  await expect(card(page, "processor.ts").locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "processor.ts", "run")).toHaveClass(/symbol-pinned/);
  await expect(row(page, "processor.ts", "summarize")).toHaveClass(/symbol-pinned/);
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "false");
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: `Release ${ROOT}processor.ts`, exact: true }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Clear all pins" }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expect(page.locator("#map-container .local-symbol-pin[aria-pressed='true'], #map-container .local-file-pin[aria-pressed='true']")).toHaveCount(0);
  await expect(page.locator("#map-container .local-placed")).toBeVisible();
  expect(await page.locator("#map-container .local-directory-closed").count()).toBeGreaterThan(0);
  // No wire between symbols is left. The unpinned scan root stands in Flow, the default since 2026-11-13, so a line
  // joins each pair of its own files where one uses the other, and nothing else is drawn.
  await expect(page.locator("#map-connections .connection-path:not(.gathered)")).toHaveCount(0);
  const ends = await page.locator("#map-connections .connection-path.gathered").evaluateAll(paths => paths.flatMap(path => [(path as SVGElement).dataset.sourceId ?? "", (path as SVGElement).dataset.targetId ?? ""]));
  expect(ends.filter(id => id.includes("/")), "a line's end at a file not directly at the scan root").toEqual([]);
});

test("both perspective changes keep the subject at its screen anchor during motion and preserve branch history", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await start(page);
  await branches(page);
  // The subject is still helpers.ts: a pin never moves it (2026-10-15)
  const title = card(page, "helpers.ts").locator(".node-title");
  await panIntoView(page, title);
  const before = (await title.boundingBox())!;
  const anchor = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
  const recording = page.evaluate(async () => {
    const samples: Array<{ x: number; y: number }> = [];
    const start = performance.now();
    let firstFrame: number | null = null;
    await new Promise<void>(resolve => {
      const sample = (): void => {
        const container = document.querySelector<HTMLElement>("#view-graph.active #graph-svg");
        const label = container?.querySelector<HTMLElement>(".force-graph-focus:not([hidden])");
        if (container && label) {
          firstFrame ??= performance.now();
          const rect = container.getBoundingClientRect();
          samples.push({ x: rect.left + parseFloat(label.style.left), y: rect.top + parseFloat(label.style.top) });
        }
        // While the renderer copies the cards it holds the source still, before the animation layer exists.
        const finished = firstFrame !== null && performance.now() - firstFrame > 500 && !document.querySelector(".perspective-held, .perspective-transition");
        if (!finished && performance.now() - start < 10000) requestAnimationFrame(sample); else resolve();
      };
      requestAnimationFrame(sample);
    });
    return samples;
  });
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const samples = await recording;
  expect(samples.length).toBeGreaterThan(4);
  expect(Math.max(...samples.map(p => Math.hypot(p.x - anchor.x, p.y - anchor.y)))).toBeLessThan(3);
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", `${ROOT}helpers.ts`);
  // The camera can still be settling while Playwright is reaching the button. Read the sphere at the click,
  // before the handler switches views, and compare the returned title throughout the hold and the animation.
  const toMap = page.getByRole("button", { name: "2D", exact: true });
  const returning = await toMap.evaluateHandle((button, id) => {
    const record = { frames: 0, maxDrift: 0 };
    button.addEventListener("click", () => {
      const container = document.querySelector<HTMLElement>("#view-graph.active #graph-svg")!;
      const label = container.querySelector<HTMLElement>(".force-graph-focus:not([hidden])")!;
      const rect = container.getBoundingClientRect();
      const x = rect.left + parseFloat(label.style.left), y = rect.top + parseFloat(label.style.top);
      const sample = (): void => {
        const layer = document.querySelector(".perspective-transition");
        if (!layer && !document.querySelector(".perspective-held")) return;
        const title = document.querySelector(`#map-container .node-card[data-id="${id}"] .node-title`)?.getBoundingClientRect();
        const drift = title ? Math.hypot(title.x + title.width / 2 - x, title.y + title.height / 2 - y) : Infinity;
        record.maxDrift = Math.max(record.maxDrift, drift);
        if (layer) record.frames++;
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }, { capture: true, once: true });
    return record;
  }, `${ROOT}helpers.ts`);
  await toMap.click();
  await expect(page.locator(".perspective-held, .perspective-transition")).toHaveCount(0, { timeout: 10_000 });
  const { frames, maxDrift } = await returning.jsonValue();
  expect(frames).toBeGreaterThan(0);
  expect(maxDrift).toBeLessThan(3);
  // Once the motion ends, the picture slides the least that brings it into the frame: inside the padding where
  // it fits, the frame full where it does not (the owner's choice, 2026-10-30; before, the hold alone could leave a
  // card cut at the edge with the rest of the frame empty).
  await page.waitForTimeout(700);
  const frame = (await page.locator("#view-map .map-edges").boundingBox())!;
  const picture = (await page.locator("#map-container .local-layout").boundingBox())!;
  const { horizontal, vertical } = framePadding(frame);
  const settledAlong = (near: number, size: number, frameNear: number, frameSize: number, padding: number): void => {
    if (size <= frameSize - 2 * padding) {
      expect(near).toBeGreaterThanOrEqual(frameNear + padding - 1);
      expect(near + size).toBeLessThanOrEqual(frameNear + frameSize - padding + 1);
    } else {
      expect(near).toBeLessThanOrEqual(frameNear + padding + 1);
      expect(near + size).toBeGreaterThanOrEqual(frameNear + frameSize - padding - 1);
    }
  };
  settledAlong(picture.x, picture.width, frame.x, frame.width, horizontal);
  settledAlong(picture.y, picture.height, frame.y, frame.height, vertical);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await page.goBack();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await page.goForward();
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
});

test("file retention, individual pruning and close work by keyboard with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  // With tests hidden, the pinned file's connection to its test is one its card says is hidden by filters.
  await setDisplay(page, "tests", false);
  await localMapSettled(page);
  const file = card(page, "helpers.ts");
  await file.locator(".local-file-pin").focus();
  await page.keyboard.press("Enter");
  const symbol = pin(page, "helpers.ts", "format");
  const other = pin(page, "helpers.ts", "validate");
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await expect(symbol).toHaveAttribute("aria-pressed", "false");
  await expect(file.getByText(/connections? hidden by filters/)).toBeVisible();
  // Unconnected `validate` is lazily omitted behind `+1 unconnected` until disclosed; expanding reveals it pinned with the file.
  await expect(row(page, "helpers.ts", "validate")).toHaveCount(0);
  const revealUnconnected = file.locator('button[data-symbol-disclosure][data-disclosure-target="all"]');
  await expect(revealUnconnected).toHaveText("+1\u00a0unconnected");
  await revealUnconnected.click();
  await expect(row(page, "helpers.ts", "validate")).toHaveClass(/symbol-pinned/);
  await expect(other).toHaveAttribute("aria-pressed", "false");
  // Space on a row of the whole file narrows the pin to it; Space again releases the last symbol, which leaves the file whole
  await symbol.focus();
  await page.keyboard.press("Space");
  await expect(symbol).toHaveAttribute("aria-pressed", "true");
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await expect(symbol).toBeFocused();
  await page.keyboard.press("Space");
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await expect(row(page, "helpers.ts", "validate")).toHaveClass(/symbol-pinned/);
  await expect(symbol).toHaveAttribute("aria-pressed", "false");
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", `${ROOT}helpers.ts`);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await file.getByRole("button", { name: "Close helpers.ts", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(card(page, "helpers.ts")).toHaveCount(0);
  expect(await page.locator("#map-container .local-directory-closed").count()).toBeGreaterThan(0);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expectSubject(page, "");
  await expect(currentCrumb(page)).toHaveAccessibleName(await rootNameOf(page));
  await expect(page.locator("#map-container .local-file-name, #map-container .local-directory-closed__name").first()).toBeFocused();
});

test("closing a retained file keeps only symbols needed elsewhere and removes its unneeded branch", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const file = (name: string) => page.locator(`#map-container .node-card[data-id="scripts/slopcop/${name}"]`);
  await page.goto("/?view=local&node=scripts/slopcop/symbolReferences.ts");
  await file("symbolReferences.ts").locator(".local-file-pin").click();
  await localMapSettled(page);
  await panIntoView(page, file("check-symbols.ts").locator(".local-file-pin"));
  await file("check-symbols.ts").locator(".local-file-pin").click();
  await expect(file("symbolReferences.ts").locator('.symbol-row[data-symbol="SymbolIssueSeverity"] .symbol-label-wrapper')).toBeVisible();
  await localMapSettled(page);
  // The picture outgrew the frame when the SlopCop scripts gained a dependency on the engine's tooling (2026-10-16),
  // and the map holds its camera after a pin rather than re-fitting; a person pans until the card is in view, so does
  // the test, dragging an empty spot as a person would.
  const closeButton = file("symbolReferences.ts").getByRole("button", { name: "Close symbolReferences.ts", exact: true });
  // The picture outgrew the frame when the SlopCop scripts gained a dependency on the engine's tooling (2026-10-16).
  await panIntoView(page, closeButton);
  const before = (await file("symbolReferences.ts").boundingBox())!;
  // The held element is the card's title: the subject's own card wears a highlight border the closed card loses
  const titleBefore = (await file("symbolReferences.ts").locator(".node-title").boundingBox())!;
  const routes = await page.locator('#map-connections .connection-path[data-target-id="scripts/slopcop/config.ts"]').evaluateAll(paths => paths.map(path => path.getAttribute("d")!));
  expect(routes.length).toBeGreaterThan(0);
  expect(routes.every(route => route.includes(" C ") && !route.includes(" Q "))).toBe(true);
  // The perspective choice carries no unsolicited density message.
  await expect(page.locator(".perspective-strain")).toHaveCount(0);
  await closeButton.click();
  // The closed card is the one last acted on, so the move holds it still; at rest it stands where it stood.
  await localMapSettled(page);
  const after = (await file("symbolReferences.ts").boundingBox())!;
  const titleAfter = (await file("symbolReferences.ts").locator(".node-title").boundingBox())!;
  expect(after.height).toBeLessThan(before.height);
  expect(Math.hypot(titleAfter.x - titleBefore.x, titleAfter.y - titleBefore.y)).toBeLessThan(1);
  expect(await file("symbolReferences.ts").locator(".symbol-row:not(.branch-symbol-hidden)").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol))).toEqual([
    "SymbolRuleSetting", "SymbolReferenceIssue", "findSymbolReferenceAnomalies"
  ]);
  await expect(file("markdownShared.ts")).toHaveCount(0);
  await expect(file("check-symbols.ts").locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(file("check-symbols.ts").locator('.symbol-row[data-symbol="__internals__"]')).toHaveClass(/symbol-pinned/);
  await file("symbolReferences.ts").locator(".local-file-pin").click();
  await expect(file("markdownShared.ts")).toBeVisible();
  await expect(file("symbolReferences.ts").locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(file("symbolReferences.ts").locator('.symbol-row[data-symbol="SymbolIssueSeverity"]')).toHaveClass(/symbol-pinned/);
});

test("a retained exploration threads skipped references through lanes: nothing over the top, nothing across a card, every wire forward", { tag: "@alone" }, async ({ page }) => {
  // A retained picture, every wire and lane read whole: 516 wires and 247,000 samples by 2026-11-22, where it was a
  // little over a hundred wires on 2026-10-19 and the case took 24 to 26 seconds on one worker. By that November day the
  // reading alone took 57 seconds on a shared machine and the case ran out its minute: seven tenths of the reading was
  // the browser walking each wire from its start to every sample's point. The reading asks the same points of a short
  // path for each segment since (`readPicture`), the same to the last digit, and costs 12 to 16 seconds; the case, alone
  // on one worker, takes 25 to 45 seconds as the machine's load runs from light to about 18, the rest being the page
  // drawing 113 cards (that day's probe, Probes/instrument-and-look-cost). The minute is its limit, not its measure.
  // With all 5 Display filters defaulted on (2026-12-06), this unfolded 5-file scope carries test and document cards
  // alongside code, so allow 120 s for reading every 8 px sample across all wires.
  test.setTimeout(120_000);
  // The picture at reading size is this case's subject: its wires are sampled every eight of the screen's pixels, and
  // its top rule sets the wires' points beside the cards' boxes read a moment later. The arrival that ships eases back
  // to the neighbours' frame after a rest (2026-11-22), and the fixed wait below read the wires mid-motion and the
  // cards after it: that day's gate saw the "highest wire" 944 px over the top, where within the one reading the
  // highest wire stood 115 px under the highest card. Held at reading size, merged into the tuning this spec keeps
  // (the growing composition, written before every load), and waited for by the page's own word.
  await page.addInitScript(({ key, arrival }) => {
    const saved = JSON.parse(localStorage.getItem(key)!) as { tuning: { localMap: Record<string, unknown> } };
    saved.tuning.localMap = { ...saved.tuning.localMap, ...arrival };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key: PERSISTED_UI_KEY, arrival: AT_READING_SIZE });
  // The five files with every connected file a card, the picture of a hundred and more wires this case reads: folded by
  // Pin That Many Use, the default since 2026-12-04, it draws 35.
  await askEveryCard(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const files = [
    "packages/engine/src/live-docs/graph.ts",
    "packages/engine/src/live-docs/document.ts",
    "packages/engine/src/live-docs/graphFiles.ts",
    "packages/explorer/src/shared/staticExplorerData.ts",
    "packages/explorer/src/shared/staticBuilder.ts"
  ];
  await page.goto(localRetainUrl("/", files));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  await localMapSettled(page);
  await page.waitForTimeout(900);
  const graph = await loadGraph(page, "/");
  const picture = await readPicture(page, LOCAL_MAP, displayNames(graph, graph.nodes.map(node => node.id)));
  expect(picture.wires.length).toBeGreaterThan(100);
  expect(scoreOcclusion(picture).occludedWires, "no wire crosses a card it does not end at").toBe(0);
  const foreign = scoreForeign(picture);
  expect(foreign.laneSamples, "the lanes are where the wires run").toBeGreaterThan(0);
  expect(foreign.foreignLaneSamples, "no lane lies in a directory that holds neither end of its wires").toBe(0);
  const routesOnly = { ...picture, wires: picture.wires.filter(wire => !wire.stub) };
  expect(scoreFlow(routesOnly).backward, "no drawn route reads backward; a cycle's feedback is stubs").toBe(0);
  // This scope's references skip columns, so lanes exist, and every wire stays inside the picture's own extent: no headroom above it.
  const lanes = await readLanes(page);
  expect(lanes.length).toBeGreaterThan(0);
  expectLaneBoxes(lanes);
  const top = await page.evaluate(() => Math.min(...[...document.querySelectorAll<HTMLElement>("#map-container .node-card, #map-container .local-pass-through")].map(el => el.getBoundingClientRect().top)));
  // Folded, not spread: a retained picture's wires sample more points than one call's arguments may hold.
  const highest = picture.wires.reduce((least, wire) => wire.points.reduce((m, point, i) => i % 2 === 1 && point < m ? point : m, least), Infinity);
  expect(highest).toBeGreaterThanOrEqual(top - 1);
  // The old detour drew every skipped reference as an orthogonal route; a threaded wire is curves and lane runs only.
  const detours = await page.locator('#map-connections path.connection-path:not(.back-route)').evaluateAll(paths => paths.filter(path => /\sQ\s.*\sQ\s/u.test(path.getAttribute("d") ?? "")).length);
  expect(detours).toBe(0);
  // Dense scopes also leave the perspective choice to the person.
  await expect(page.locator(".perspective-strain")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "3D", exact: true })).toHaveAttribute("title", "Local Map in 3D");
});

test("a hovered row dims every wire it does not touch, the bundles' shared runs among them, and the runs return at rest", async ({ page }) => {
  await showEveryConnection(page);
  await start(page);
  await branches(page);
  const runs = await page.locator(".connection-svg .connection-path.bundle-run").count();
  expect(runs, "the scene has bundles whose shared runs are drawn").toBeGreaterThan(0);
  await panIntoView(page, pin(page, "helpers.ts", "format"));
  await pin(page, "helpers.ts", "format").hover();
  await page.waitForTimeout(400);
  const wires = await page.locator(".connection-svg .connection-path").evaluateAll(elements => elements.map(element => ({
    highlighted: element.classList.contains("connection-highlighted"),
    run: element.classList.contains("bundle-run"),
    opacity: Number(getComputedStyle(element).opacity)
  })));
  expect(wires.filter(wire => wire.highlighted).length, "the hovered row's wires stay as they were").toBeGreaterThan(0);
  for (const wire of wires) {
    // A kept wire is drawn as a wire at rest, 0.7: the hover fades the others and boosts none (2026-11-15; it had been 1).
    if (wire.highlighted) expect(wire.opacity, "a wire the row keeps is drawn as at rest").toBeCloseTo(0.7, 2);
    else expect(wire.opacity, wire.run ? "a bundle's shared run dims with the wires it carries" : "a wire the row does not touch dims").toBeLessThanOrEqual(0.1);
  }
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  const rested = await page.locator(".connection-svg .connection-path.bundle-run").first().evaluate(element => Number(getComputedStyle(element).opacity));
  expect(rested, "at rest a run is drawn at its own opacity beneath its wires").toBeCloseTo(0.45, 2);
});

test("a lane's slots spread to the wires through them where the wires ask", async ({ page }) => {
  // Use a stable sample dependency chain. The Explorer's own import graph
  // changes as features are added and no longer asks its old lanes to spread.
  await page.setViewportSize({ width: 1600, height: 1000 });
  const files = [
    "Portal/Services/GatewayClient.cs",
    "Gateway/Controllers/PaymentsController.cs",
    "Gateway/Wcf/HubProxy.cs",
    "Contracts/IPaymentHub.cs"
  ];
  await page.goto(localRetainUrl("/samples/estate/", files));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  await localMapSettled(page);
  const lanes = await readLanes(page);
  expect(lanes.length).toBeGreaterThan(0);
  expectLaneBoxes(lanes);
  expect(lanes.some(lane => lane.height > 12 + 7 * lane.slots.length), "the placement spreads a lane's slots where its wires ask").toBe(true);
});

test("directories are membranes: one connected shape per directory, siblings never crossing, every card inside its own", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const files = [
    "packages/engine/src/live-docs/graph.ts",
    "packages/engine/src/live-docs/document.ts",
    "packages/engine/src/live-docs/graphFiles.ts",
    "packages/explorer/src/shared/staticExplorerData.ts",
    "packages/explorer/src/shared/staticBuilder.ts"
  ];
  await page.goto(localRetainUrl("/", files));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  // A refined layout publishes its target segments while cards are still moving into them.
  await localMapSettled(page);
  /** Each directory's segments as the renderer published them, in the picture's own pixels, with the cards it holds directly. */
  const bands = await page.evaluate(() => {
    const layout = document.querySelector<HTMLElement>("#map-container .local-placed")!;
    const origin = layout.getBoundingClientRect();
    const scale = origin.width / layout.offsetWidth || 1;
    const parse = (text: string) => text.split(";").filter(Boolean).map(part => {
      const [column, left, top, right, bottom] = part.split(":").map(Number);
      return { column, left, top, right, bottom };
    });
    return [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-band[data-segments]")].map(band => ({
      directory: band.dataset.directory ?? "",
      parent: band.parentElement?.closest<HTMLElement>(".local-directory-band")?.dataset.directory ?? null,
      segments: parse(band.dataset.segments ?? ""),
      drawn: band.querySelector(":scope > .local-membrane > .local-membrane-shape[d]") !== null,
      cards: [...band.querySelectorAll<HTMLElement>(":scope > .local-column > .node-card")].map(card => {
        const r = card.getBoundingClientRect();
        return { id: card.dataset.id, left: (r.left - origin.left) / scale, top: (r.top - origin.top) / scale, right: (r.right - origin.left) / scale, bottom: (r.bottom - origin.top) / scale };
      })
    }));
  });
  expect(bands.length).toBeGreaterThan(2);
  for (const band of bands) {
    // Every directory but the root draws one outline; its segments run column by column, each overlapping the next by the neck.
    expect(band.drawn, band.directory).toBe(band.directory !== "");
    expect(band.segments.length).toBeGreaterThan(0);
    for (let i = 1; i < band.segments.length; i++) {
      const a = band.segments[i - 1], b = band.segments[i];
      expect(b.column).toBe(a.column + 1);
      expect(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top), `${band.directory} between columns ${a.column} and ${b.column}`).toBeGreaterThanOrEqual(60);
    }
    // Every card the directory holds directly lies inside its segment of that column, with the padding; the root pads nothing.
    const inset = band.directory === "" ? 0 : 12;
    for (const card of band.cards) {
      const segment = band.segments.find(s => card.left >= s.left - 1 && card.right <= s.right + 1);
      expect(segment, `${card.id} across a segment of ${band.directory || "the root"}`).toBeTruthy();
      expect(card.top, `${card.id} below the top of its segment`).toBeGreaterThanOrEqual(segment!.top + inset - 1);
      expect(card.bottom, `${card.id} above the bottom of its segment`).toBeLessThanOrEqual(segment!.bottom - inset + 1);
    }
  }
  // Siblings never cross: two directories in one parent keep apart in every column they share, one wholly above the other.
  for (const a of bands) for (const b of bands) {
    if (a.directory >= b.directory || a.parent !== b.parent) continue;
    for (const sa of a.segments) {
      const sb = b.segments.find(s => s.column === sa.column);
      if (!sb) continue;
      expect(sa.bottom + 28 <= sb.top || sb.bottom + 28 <= sa.top, `${a.directory} and ${b.directory} in column ${sa.column}`).toBe(true);
    }
  }
  // And the membranes extrude: on this scope some directory's segments stand at different heights in different columns.
  expect(bands.some(band => band.segments.some(s => s.top !== band.segments[0].top || s.bottom !== band.segments[0].bottom)), "a membrane follows its members from column to column").toBe(true);
});

test("a recorded type inspects the referenced file without pinning or changing the subject across perspectives", async ({ page }) => {
  const graph = "packages/engine/src/live-docs/graph.ts";
  await page.goto(`/?view=local&node=${graph}`);
  await localMapSettled(page);
  const graphFileRow = page.locator('.local-focus .symbol-row[data-symbol="GraphFile"]');
  await panIntoView(page, graphFileRow.locator(".symbol-label-wrapper"));
  await graphFileRow.locator(".local-symbol-more").click();
  await page.getByRole("menuitem", { name: "Inspect GraphFile", exact: true }).click();
  const type = page.locator('#detail-panel a.node-link[data-node-id="packages/engine/src/live-docs/document.ts"]').first();
  await type.click();
  await expectSubject(page, graph);
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/);
  await expect(page.locator("#detail-title")).toHaveText("document.ts");
  await expect(page.locator('.symbol-row[data-symbol="GraphFile"] .local-symbol-pin')).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", graph);
  await expect(page.locator("#detail-title")).toHaveText("document.ts");
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
});

test("a card's rows stand where their wires lead by default, and Tuning offers the alphabetical order and the file's own", async ({ page }) => {
  // Four renders of a five-file scope and a reload: the suite's half minute is not enough.
  test.setTimeout(240_000);
  // document.ts's rows among the five files with every connected file a card: folded, few of its wires lead anywhere
  // drawn, and the rows' order has little to follow.
  await askEveryCard(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const subject = "packages/engine/src/live-docs/document.ts";
  const files = [
    "packages/engine/src/live-docs/graph.ts",
    subject,
    "packages/engine/src/live-docs/graphFiles.ts",
    "packages/explorer/src/shared/staticExplorerData.ts",
    "packages/explorer/src/shared/staticBuilder.ts"
  ];
  const settle = async (): Promise<void> => {
    await page.waitForSelector("#map-container .branch-mode");
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await localMapSettled(page, 60_000);
  };
  /** The card's mounted symbol rows, top to bottom, Internals left out. */
  const rowsOf = async (): Promise<string[]> =>
    page.locator(`#map-container .node-card[data-id="${subject}"] .symbol-row:not(.internals-row)`).evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol!));
  /** How far the card's rows are from the order their wires' far ends ask for: pairs of rows whose far ends stand the other way round. */
  const disorder = async (): Promise<number> => page.evaluate(id => {
    const far = new Map<string, number[]>();
    document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path:not(.back-route):not(.bundle-run)").forEach(path => {
      const numbers = (path.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/gu)?.map(Number) ?? [];
      if (numbers.length < 4) return;
      const start = numbers[1], end = numbers[numbers.length - 1];
      const row = path.dataset.targetId === id ? [path.dataset.targetSymbol!, end] as const : path.dataset.sourceId === id ? [path.dataset.sourceSymbol!, start] as const : null;
      if (row) (far.get(row[0]) ?? far.set(row[0], []).get(row[0])!).push(row[1]);
    });
    const rows = [...document.querySelectorAll<HTMLElement>(`#map-container .node-card[data-id="${id}"] .symbol-row:not(.internals-row)`)].map(row => row.dataset.symbol!);
    const means = rows.map(name => { const ends = far.get(name); return ends ? ends.reduce((a, b) => a + b, 0) / ends.length : null; });
    let pairs = 0;
    for (let i = 0; i < means.length; i++) for (let j = i + 1; j < means.length; j++) if (means[i] !== null && means[j] !== null && means[i]! > means[j]! + 1) pairs++;
    return pairs;
  }, subject);
  const choose = async (order: string): Promise<void> => {
    await (await tuningControl(page, "#tuning-symbol-order")).selectOption(order);
    await settle();
  };
  /** Every card accounts for every public symbol (mounted rows + folded disclosure count === publicSymbols.length), keeping graph.ts's distinct LinkTarget and linkTarget declarations. */
  const everyRowKept = async (): Promise<void> => {
    const cards = await page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => {
      const el = card as HTMLElement;
      const rows = [...el.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row)")].map(row => row.dataset.symbol!);
      const pills = [...el.querySelectorAll<HTMLElement>('button[data-symbol-disclosure][data-disclosure-target]')].map(btn => ({
        target: btn.dataset.disclosureTarget ?? "",
        text: btn.textContent ?? ""
      }));
      const allPill = pills.find(p => p.target === "all");
      const hiddenCount = allPill
        ? Number(/\+(\d+)/u.exec(allPill.text)?.[1] ?? 0)
        : pills.reduce((sum, p) => sum + Number(/\+(\d+)/u.exec(p.text)?.[1] ?? 0), 0);
      return {
        id: el.dataset.id!,
        publicSymbolsAttr: Number(el.dataset.publicSymbols ?? -1),
        rows,
        hiddenCount
      };
    }));
    for (const card of cards) {
      const node = graph.nodes.find(node => node.id === card.id);
      if (!node) continue;
      expect(card.publicSymbolsAttr, `${card.id} data-public-symbols`).toBe(node.publicSymbols.length);
      expect(card.rows.length + card.hiddenCount, `${card.id} mounted + folded symbols`).toBe(node.publicSymbols.length);
      const allowed = new Set(node.publicSymbols);
      expect(card.rows.every(sym => allowed.has(sym)), `${card.id} mounted rows belong to publicSymbols`).toBe(true);
    }
    const graphCard = cards.find(c => c.id === "packages/engine/src/live-docs/graph.ts");
    expect(graphCard?.rows).toEqual(expect.arrayContaining(["LinkTarget (interface)", "linkTarget (function)"]));
  };
  await page.goto(localRetainUrl("/", files));
  await settle();
  const graph = await loadGraph(page, "/");
  const aloneOnSubject = unconnectedSymbols(graph).get(subject);
  const listed = graph.nodes.find(node => node.id === subject)!.publicSymbols
    .filter(sym => !aloneOnSubject?.has(normalizeSymbolIdentifier(sym) ?? ""));
  expect(listed.length).toBeGreaterThan(10);
  const byLayout = await rowsOf();
  const layoutDisorder = await disorder();
  expect([...byLayout].sort()).toEqual([...listed].sort());
  await everyRowKept();

  await choose("appearance");
  expect(await rowsOf()).toEqual(listed);
  const appearanceDisorder = await disorder();
  expect(layoutDisorder, "the layout order follows the wires more closely than the file's order").toBeLessThan(appearanceDisorder);

  await choose("alphabetical");
  const alphabetical = await rowsOf();
  expect(alphabetical).toEqual([...listed].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) || a.localeCompare(b)));
  await everyRowKept();
  const graphRows = await page.locator('#map-container .node-card[data-id="packages/engine/src/live-docs/graph.ts"] .symbol-row:not(.internals-row)').evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol!));
  expect(graphRows).toEqual([...graphRows].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) || a.localeCompare(b)));
  // The choice is kept across a reload, and every card carrying Internals ends with Internals whatever the order.
  await page.reload();
  await settle();
  expect(await rowsOf()).toEqual(alphabetical);
  const lastRows = await page.locator("#map-container .node-card:has(.internals-row)").evaluateAll(cards => cards.map(card => [...card.querySelectorAll<HTMLElement>(".symbol-row")].at(-1)?.dataset.symbol));
  expect(lastRows.length).toBeGreaterThanOrEqual(files.length);
  expect(lastRows.every(symbol => symbol === "__internals__")).toBe(true);
  // Chosen again, the layout order stands the rows where their wires lead once more. It need not reproduce the first
  // picture: a re-render starts the order search from the picture on the page, under the churn cost, where a cold render
  // starts from the ranking's order, and the two can settle on different orders of the same quality (seen 2026-10-08,
  // when a neighbour's card changed shape). A cold render under the kept choice does reproduce it.
  await choose("layout");
  expect([...(await rowsOf())].sort()).toEqual([...listed].sort());
  expect(await disorder(), "the layout order follows the wires more closely than the file's order, chosen again").toBeLessThan(appearanceDisorder);
  await page.reload();
  await settle();
  expect(await rowsOf()).toEqual(byLayout);
});
