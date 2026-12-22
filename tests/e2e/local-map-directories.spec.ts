import { expect, test, type Page } from "@playwright/test";

import { NOMINAL_CARD } from "../../packages/explorer/src/client/views/localView/directory-flow";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { folderAddress, linkCode, linkIn } from "./link-state";
import { expectSubject, openTuning, parkPointer } from "./shell-nav";
import { arriveAtReadingSize, askEveryCard, loadGraph, LOCAL_MAP, localMapSettled, localMapStill, localRetainUrl } from "./still-picture";

/**
 * Directories open and close inside the Local Map (the owner's grammar,
 * 2026-10-08). A directory has three states on one scale: closed, a box
 * without symbols standing in for everything under it; encasing, the
 * membrane around the files party to the wires, the rest counted on its
 * label; open, every file inside as a compact card and every subdirectory as
 * a closed box. A closed box opens by a press anywhere on it, and a drawn
 * directory's label is the handle that opens it or closes it as far as pins
 * allow (2026-11-15); the evidence reader is behind More, and no wire
 * reaches a closed box.
 */

const ENGINE = "packages/engine/src";
const CLIENT = "packages/explorer/src/client";
/** The page's link for a directory opened with nothing pinned: its calm grid, or every connection shown. */
const opened = (directory: string, connections = false): string => `/?s=${linkCode({
  start: "cards",
  held: [folderAddress(directory)],
  connections
})}`;

const LIVE_DOCS = `${ENGINE}/live-docs`;

test.use({ viewport: { width: 1800, height: 1100 } });

const box = (page: Page, directory: string) => page.locator(`#map-container .local-directory-closed[data-directory="${directory}"]`);
const label = (page: Page, directory: string) => page.locator(`#map-container .local-directory-label[data-directory="${directory}"]`);
const cards = (page: Page) => page.locator("#map-container .node-card");
const wires = (page: Page) => page.locator("#map-connections .connection-path:not(.bundle-run)");

/**
 * The picture drawn and still: no move, camera or look change running, and every card's box unchanged with no fade
 * under way ({@link localMapStill}). Until 2026-11-30 a fixed 600 ms followed the flags in its place, after every
 * press of every case in this file.
 */
async function settled(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await localMapStill(page);
}

/** Every text box of the Local Map, checked for collisions and cut-offs as the design audit does. */
async function expectNoTextFault(page: Page): Promise<void> {
  const boxes = await textBoxes(page, LOCAL_MAP.text);
  expect(boxes.length).toBeGreaterThan(4);
  const overlaps = overlapsAmong(boxes);
  const cut = await truncations(page, LOCAL_MAP.text);
  expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);
}

/** Read the scanned files independently of which cards and wires were drawn. */
async function bundleFiles(page: Page) {
  const data = await (await page.request.get("/explorer-data.json")).json() as {
    graph: { files: Record<string, { codePath: string; archetype?: string; outbound: string[] }> }
  };
  return Object.values(data.graph.files);
}

function underDirectory(files: Awaited<ReturnType<typeof bundleFiles>>, directory: string): string[] {
  return files
    .filter(file => (file.archetype ?? "").toLowerCase() !== "asset" && file.codePath.startsWith(`${directory}/`))
    .map(file => file.codePath.slice(directory.length + 1));
}

test("a directory entered with nothing pinned is a grid of compact cards and closed boxes, with no wire, and its address round-trips", async ({ page }) => {
  await page.goto(`/?view=local&dir=${ENGINE}`);
  await settled(page);
  // packages/engine/src holds only directories: four closed boxes, each named and counted, inside one membrane that says it is open.
  await expect(page.locator("#map-container .local-directory-closed")).toHaveCount(4);
  await expect(box(page, LIVE_DOCS).locator(".local-directory-closed__name")).toHaveText("live-docs");
  // A box counts the files under it at any depth and its immediate subdirectories, over the files the picture shows: tests
  // in, assets out by default. The expectation is read from the bundle's data, so that the repository may grow a folder.
  const files = await bundleFiles(page);
  const under = underDirectory(files, LIVE_DOCS);
  const subdirectories = new Set(under.filter(path => path.includes("/")).map(path => path.slice(0, path.indexOf("/"))));
  await expect(box(page, LIVE_DOCS).locator(".local-directory-closed__count")).toHaveText(`${under.length} files, ${subdirectories.size} directories`);
  await expect(cards(page)).toHaveCount(0);
  await expect(wires(page)).toHaveCount(0);
  await expect(label(page, ENGINE).locator(".local-directory-close")).toBeVisible();
  await expectSubject(page, ENGINE);
  await expect(page.locator("#map-container .node-card.local-focus")).toHaveCount(0);
  // The whole picture is in the frame: nothing to focus on, so the fit keeps it visible.
  const frame = (await page.locator("#view-map").boundingBox())!;
  for (const b of await page.locator("#map-container .local-directory-closed").all()) {
    const r = (await b.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(frame.x);
    expect(r.x + r.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(r.y + r.height).toBeLessThanOrEqual(frame.y + frame.height);
  }
  await expectNoTextFault(page);
  // Opening a box writes the opened set into the address, and the address reopens the same picture.
  const config = `${ENGINE}/config`;
  const expected = underDirectory(files, config).filter(file => !file.includes("/")).map(file => `${config}/${file}`).sort();
  expect(expected.length).toBeGreaterThan(1);
  const checkOpened = async (): Promise<void> => {
    await settled(page);
    await expect(label(page, config).locator(".local-directory-close")).toBeVisible();
    expect(await cards(page).evaluateAll(elements => elements.map(el => el.getAttribute("data-id")).sort())).toEqual(expected);
    await expect(wires(page)).toHaveCount(0);
  };
  await box(page, config).locator(".local-directory-open").click();
  await parkPointer(page);
  await checkOpened();
  expect(page.url()).toContain("?s=");
  await page.reload();
  await checkOpened();
  await expect(page.locator("#map-container .local-directory-closed")).toHaveCount(3);
});

/**
 * The handle at the farthest look (the owner, 2026-11-15: directories "aren't exceptionally _useful_ (interaction-wise)
 * at high zoom-outs because there are no buttons to interact with at that distance"). Seven presses out, where the
 * overview look begins: every closed box draws its name whole after a chevron; a click on a box's body, away from its
 * name, opens the directory; the opened directory's name is drawn no smaller than the file names inside it, inside its
 * membrane and above its first card; a click on that name closes it; and the keyboard does both from the handle.
 */
test("at the overview a closed directory opens by a click anywhere on its box and closes by its handle, by pointer and by keyboard", async ({ page }) => {
  test.setTimeout(90_000);
  const HISTORY = `${CLIENT}/history`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/?view=local&dir=${CLIENT}`);
  await settled(page);
  // At reading size a closed box's More stands on its name's line, after the name and inside the box: no row is given
  // to a lone control (the owner's rule of 2026-11-07). Where it stands on that line is the look's: at the box's right
  // in the plain box, beside the name on a folder's tab (closed-directory-looks.spec.ts).
  const arrival = await box(page, HISTORY).evaluate(element => {
    const name = element.querySelector(".local-directory-closed__name")!.getBoundingClientRect(), more = element.querySelector(".local-directory-actions")!.getBoundingClientRect();
    return { apart: Math.abs((more.top + more.bottom) / 2 - (name.top + name.bottom) / 2), after: more.left - name.right, toEdge: element.getBoundingClientRect().right - more.right };
  });
  expect(arrival.apart, "More's centre against the name line's").toBeLessThan(3);
  expect(arrival.after, "More after the name").toBeGreaterThanOrEqual(0);
  expect(arrival.toEdge, "More inside the box").toBeGreaterThanOrEqual(0);
  for (let press = 0; press < 4; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapSettled(page);
  }
  // Every closed box keeps its name whole after a chevron, with no text "Open" button.
  const boxes = await page.locator("#map-container .local-directory-closed").evaluateAll(elements => elements.map(element => {
    const text = element.querySelector<HTMLElement>(".local-directory-closed__text")?.textContent?.trim() ?? "";
    const chevron = element.querySelector(".local-directory-chevron")?.getBoundingClientRect();
    return { directory: (element as HTMLElement).dataset.directory!, text,
      chevron: chevron ? chevron.height : 0, words: [...element.querySelectorAll("button")].map(button => button.textContent?.trim() ?? "") };
  }));
  expect(boxes.length).toBeGreaterThan(4);
  for (const seen of boxes) {
    expect.soft(seen.text, `${seen.directory}: its name drawn whole`).toBe(seen.directory.split("/").pop());
    expect.soft(seen.chevron, `${seen.directory}: its chevron visible`).toBeGreaterThan(4);
    expect.soft(seen.words, `${seen.directory}: no text button`).not.toContain("Open");
  }
  const handle = box(page, HISTORY).getByRole("button", { name: `Open ${HISTORY}`, exact: true });
  await expect(handle).toHaveAttribute("aria-expanded", "false");
  // The box's body, in its lower right, away from the name and from More.
  const closed = (await box(page, HISTORY).boundingBox())!;
  await page.mouse.click(closed.x + closed.width * 0.6, closed.y + closed.height * 0.8);
  await settled(page);
  await expect(box(page, HISTORY)).toHaveCount(0);
  const close = label(page, HISTORY).getByRole("button", { name: `Close ${HISTORY}`, exact: true });
  await expect(close).toHaveAttribute("aria-expanded", "true");
  const target = await close.evaluate(element => {
    const box = element.getBoundingClientRect(), above = document.elementFromPoint(box.left + box.width / 2, box.top - 2);
    return { chevron: !!element.querySelector(".local-directory-chevron"), name: element.querySelector(".local-directory-leaf")?.textContent, above: !!above && element.contains(above) };
  });
  expect(target).toEqual({ chevron: true, name: "history", above: true });
  // Hierarchy and room: each visible directory's own name stays legible (>= 8.4 px) and strictly above the first card of its strip.
  const drawn = await page.evaluate(() => {
    const px = (element: HTMLElement): number => parseFloat(getComputedStyle(element).fontSize) * element.getBoundingClientRect().height / Math.max(1, element.offsetHeight);
    return [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(element => {
      const leaf = element.querySelector<HTMLElement>(".local-directory-leaf"), row = element.querySelector<HTMLElement>(".local-directory-row");
      const band = element.parentElement!, strip = element.getBoundingClientRect();
      const cardTops = [...band.querySelectorAll(":scope > .local-column")].map(card => card.getBoundingClientRect())
        .filter(card => card.left < strip.right && card.right > strip.left).map(card => card.top);
      return { directory: element.dataset.directory!, name: leaf ? px(leaf) : 0, whole: !!leaf && leaf.scrollWidth <= leaf.clientWidth + 1,
        foot: row ? row.getBoundingClientRect().bottom : Infinity, firstCard: Math.min(...cardTops) };
    });
  });
  expect(drawn.map(each => each.directory).sort()).toEqual([CLIENT, HISTORY]);
  for (const each of drawn) {
    expect.soft(each.name, `${each.directory}: legible screen font size`).toBeGreaterThanOrEqual(8.4);
    expect.soft(each.whole, `${each.directory}: its own name whole`).toBe(true);
    expect.soft(each.foot, `${each.directory}: its handle above the first card of the columns its strip spans`).toBeLessThanOrEqual(each.firstCard + 0.5);
  }
  // The handle closes: a click on the directory's own name.
  await label(page, HISTORY).locator(".local-directory-leaf").click();
  await settled(page);
  await expect(label(page, HISTORY)).toHaveCount(0);
  await expect(box(page, HISTORY)).toHaveCount(1);
  // The keyboard: Enter on the closed box's handle opens, Space on the opened label's handle closes, and the focus stays on the handle.
  await box(page, HISTORY).getByRole("button", { name: `Open ${HISTORY}`, exact: true }).focus();
  await page.keyboard.press("Enter");
  await settled(page);
  await expect(close).toBeFocused();
  await page.keyboard.press("Space");
  await settled(page);
  await expect(label(page, HISTORY)).toHaveCount(0);
  await expect(box(page, HISTORY).getByRole("button", { name: `Open ${HISTORY}`, exact: true })).toBeFocused();
});

for (const connections of [false, true]) test(`a closed box opens in place, the membrane growing from the box while the picture moves, and its handle closes it back to a box (${connections ? "every connection shown" : "the folder grid"})`, async ({ page }) => {
  await page.goto(opened(ENGINE, connections));
  await settled(page);
  const before = (await box(page, LIVE_DOCS).boundingBox())!;
  const moveStarted = page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true", undefined, { timeout: 5_000 });
  // The new membrane as the move's first frame draws it, read in the page: a reading taken from the test after the move
  // began landed some frames in, and in Flow, whose opened picture is larger and reframed, frames in had moved it 53 to
  // 73 px (2026-11-13), while its first frame stood exactly where the box stood.
  const firstFrame = page.evaluate(directory => new Promise<{ x: number; y: number; width: number; height: number }>(resolve => {
    const look = (): void => {
      const band = document.querySelector(`#map-container .local-directory-band[data-directory="${directory}"]`);
      const moving = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true";
      if (band && moving) { const { x, y, width, height } = band.getBoundingClientRect(); resolve({ x, y, width, height }); } else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }), LIVE_DOCS);
  await box(page, LIVE_DOCS).locator(".local-directory-open").click();
  // The pointer leaves the map: left where the handle was, it stands on whichever card the opened picture brings
  // under it, and that card's hover draws wires the grid does not draw at rest.
  await parkPointer(page);
  await moveStarted;
  // Early in the move the new membrane stands where the box stood, no wider than the box was, and grows from there.
  const early = await firstFrame;
  expect(Math.abs(early.x - before.x)).toBeLessThan(40);
  expect(Math.abs(early.y - before.y)).toBeLessThan(40);
  await settled(page);
  const after = (await page.locator(`#map-container .local-directory-band[data-directory="${LIVE_DOCS}"]`).boundingBox())!;
  expect(after.width).toBeGreaterThan(early.width);
  expect(after.height).toBeGreaterThan(early.height);
  // Open: its files compact, its subdirectories closed boxes, the parent's other boxes still boxes; no wire between
  // symbols, and with every connection shown one line for each pair of its files where one uses the other, none in the grid.
  await expect(box(page, LIVE_DOCS)).toHaveCount(0);
  await expect(box(page, `${LIVE_DOCS}/adapters`)).toBeVisible();
  await expect(box(page, `${LIVE_DOCS}/heuristics`)).toBeVisible();
  await expect(box(page, `${ENGINE}/config`)).toBeVisible();
  const compact = await cards(page).count();
  expect(compact).toBeGreaterThan(20);
  await expect(page.locator("#map-container .node-card .symbol-row:not(.branch-symbol-hidden)")).toHaveCount(0);
  await expect(page.locator("#map-connections .connection-path:not(.bundle-run):not(.gathered)")).toHaveCount(0);
  if (!connections) await expect(wires(page)).toHaveCount(0);
  else expect(await wires(page).count()).toBeGreaterThan(0);
  // A compact card counts its collapsed public symbols on its disclosure pill(s) (4-case state machine since 2026-11-25:
  // `All +T` beside `Connected +C` when both buckets exist, or `+T connected` / `+T unconnected` when only one exists);
  // a file with no public symbols, such as a test file, has no symbol disclosure pill since Internals is not a public symbol.
  const graphCard = page.locator(`#map-container .node-card[data-id="${LIVE_DOCS}/graph.ts"]`);
  // Compact cards lazily omit hidden `.symbol-row` DOM subtrees (2026-12-11) while exposing their public symbol count.
  const publicRows = Number(await graphCard.getAttribute("data-public-symbols"));
  expect(publicRows).toBeGreaterThan(0);
  await expect(graphCard.locator(".symbol-row")).toHaveCount(0);
  // The page joins a count and its unit by a no-break space (2026-10-30); `\s` reads it and a plain space alike.
  await expect(graphCard.locator(":scope > .local-symbol-disclosures button[data-symbol-disclosure], :scope > button[data-symbol-disclosure]").last())
    .toHaveText(new RegExp(`^(?:All\\s\\+${publicRows}|\\+${publicRows}\\s(?:connected|unconnected))$`));
  const testCard = page.locator(`#map-container .node-card[data-id="${LIVE_DOCS}/graph.test.ts"]`);
  await expect(testCard).toHaveCount(1);
  expect(Number(await testCard.getAttribute("data-public-symbols"))).toBe(0);
  await expect(testCard.locator(".symbol-row:not(.internals-row)")).toHaveCount(0);
  await expect(testCard.locator("[data-symbol-disclosure]")).toHaveCount(0);
  // The unfolding began at the clicked box (asserted above). The final camera may recover the expanded picture's
  // frame; its directory identity and Close remain inside that frame instead of being held offscreen indefinitely.
  // The label's own box is the strip across the membrane (2026-11-15); what must be in the frame is what it draws, its name.
  const unfolded = (await label(page, LIVE_DOCS).locator(".local-directory-caption").boundingBox())!;
  const frame = (await page.locator("#view-map").boundingBox())!;
  expect(unfolded.x).toBeGreaterThanOrEqual(frame.x);
  expect(unfolded.y).toBeGreaterThanOrEqual(frame.y);
  expect(unfolded.x + unfolded.width).toBeLessThanOrEqual(frame.x + frame.width);
  expect(unfolded.y + unfolded.height).toBeLessThanOrEqual(frame.y + frame.height);
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toBeInViewport();
  await label(page, LIVE_DOCS).locator(".local-directory-close").click();
  await settled(page);
  await expect(box(page, LIVE_DOCS)).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.locator("#map-container .local-directory-closed")).toHaveCount(4);
});

for (const connections of [false, true]) test(`an encasing membrane shows cells for what it hides, Open discloses it around pinned files, and no wire reaches a closed box (${connections ? "every connection shown" : "the pins' own"})`, async ({ page }) => {
  test.setTimeout(90_000);
  const graph = `${LIVE_DOCS}/graph.ts`;
  const builder = "packages/explorer/src/shared/staticBuilder.ts";
  await arriveAtReadingSize(page);
  // Every connected file a card, where Open adds live-docs' other files around the cards the pins already drew and every
  // wire stays: folded by Pin That Many Use (the default since 2026-12-04), Open also draws the connected files folded
  // into live-docs' cells, with their wires, as a folder opened whole now does (branches.test.ts holds that).
  await askEveryCard(page);
  await page.goto(`/?s=${linkCode({ start: "cards", subject: builder, held: [graph, builder], connections })}`);
  await settled(page);
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  const symbolWires = () => page.locator("#map-connections .connection-path:not(.bundle-run):not(.gathered)").evaluateAll(elements =>
    [...new Set(elements.map(el => {
      const d = (el as SVGElement).dataset;
      return `${d.sourceId ?? ""}\0${d.targetId ?? ""}\0${d.sourceSymbol ?? ""}\0${d.targetSymbol ?? ""}\0${d.kind ?? ""}`;
    }))].sort()
  );
  const drawn = await wires(page).count();
  const beforeSymbolWires = await symbolWires();
  expect(drawn).toBeGreaterThan(0);
  // The live-docs membrane encases graph.ts and whatever its pins reach; the rest of its files and its two subdirectories
  // stand as hidden-file cells under the handle's name, and no X shows.
  const hiddenCells = label(page, LIVE_DOCS).locator(".local-directory-field .local-directory-cells-trigger");
  await expect(hiddenCells).toBeVisible();
  expect(Number(await hiddenCells.getAttribute("data-hidden-count"))).toBeGreaterThan(2);
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toHaveCount(0);
  const partyCards = await cards(page).count();
  // The map does not scroll and the encased picture may be wider than the frame, with its label outside it, so
  // the click is dispatched to Open rather than aimed at the frame, as the member's Pin and the X are below.
  await label(page, LIVE_DOCS).locator(".local-directory-open").evaluate(button => (button as HTMLButtonElement).click());
  await settled(page);
  // Open: every file of live-docs is drawn, the ones not party compact, and its subdirectories are boxes. A folder opened
  // after the pins stands beside their answer (2026-12-22): the pins' symbol wires stay identical (even if a returning
  // wire straightens to forward, changing its SVG path count from 3 to 1), and only with every connection shown does one
  // gathered line join each pair of opened-directory cards where one uses the other.
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toBeVisible();
  await expect(hiddenCells).toHaveCount(0);
  expect(await cards(page).count()).toBeGreaterThan(partyCards);
  await expect(page.locator("#map-container .node-card.branch-member .symbol-row:not(.branch-symbol-hidden)")).toHaveCount(0);
  await expect.poll(() => symbolWires()).toEqual(beforeSymbolWires);
  const gathered = page.locator("#map-connections .connection-path.gathered");
  if (connections) expect(await gathered.count()).toBeGreaterThan(0);
  else await expect(gathered).toHaveCount(0);
  // adapters/markdown.ts directly imports graph.ts, so adapters stands as an encasing membrane while heuristics stays closed.
  await expect(label(page, `${LIVE_DOCS}/adapters`)).toBeVisible();
  await expect(box(page, `${LIVE_DOCS}/heuristics`)).toBeVisible();
  // No wire's end lies inside a closed box.
  const boxes = await page.locator("#map-container .local-directory-closed").evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON() as { left: number; top: number; right: number; bottom: number }));
  const ends = await page.locator("#map-connections .connection-path:not(.bundle-run)").evaluateAll(paths => paths.flatMap(path => {
    const svg = path.closest("svg")!;
    const origin = svg.getBoundingClientRect();
    const numbers = (path.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/gu)?.map(Number) ?? [];
    if (numbers.length < 4) return [];
    const scale = origin.width / Math.max(1, svg.clientWidth || origin.width);
    return [{ x: origin.left + numbers[0] * scale, y: origin.top + numbers[1] * scale }, { x: origin.left + numbers[numbers.length - 2] * scale, y: origin.top + numbers[numbers.length - 1] * scale }];
  }));
  expect(ends.length).toBeGreaterThan(0);
  // One assertion over every end and box: an `expect` for each pair was some 1,600 of them on Flow's picture, a second
  // and more of the case's half minute.
  const inside = ends.flatMap(end => boxes.filter(b => end.x >= b.left && end.x <= b.right && end.y >= b.top && end.y <= b.bottom).map(b => ({ end, box: b })));
  expect(inside, "a wire ends inside a closed box").toEqual([]);
  await expectNoTextFault(page);
  if (!connections) {
    // The wires are the pins' direct connections and no others: every pair the bundle's data gives them, both pins' shared pair among them.
    const pins = new Set([graph, builder]);
    const expected = [...new Set((await bundleFiles(page)).flatMap(({ codePath, outbound }) =>
      outbound.filter(target => pins.has(codePath) || pins.has(target)).map(target => `${codePath} uses ${target}`)
    ))].sort();
    expect(expected).toContain(`${builder} uses ${graph}`);
    // A pinned file's uses of itself are drawn too, on its own card, and are no pair of files.
    const pairs = await page.locator("#map-connections .connection-path:not(.bundle-run, .self-loop)").evaluateAll(paths =>
      [...new Set(paths.map(path => `${path.getAttribute("data-source-id")} uses ${path.getAttribute("data-target-id")}`))].sort());
    expect(pairs).toEqual(expected);
    // The X puts the folder away again, and the pins' answer stands as it stood.
    await label(page, LIVE_DOCS).locator(".local-directory-close").evaluate(close => (close as HTMLElement).click());
    await settled(page);
    expect(await cards(page).count()).toBe(partyCards);
    await expect(hiddenCells).toBeVisible();
    return;
  }
  // A compact member's Pin retains it and reveals its wires; the directory stays open. The map does
  // not scroll and the opened picture is wide, so the click is dispatched to Pin rather than aimed at the frame.
  const member = page.locator("#map-container .node-card.branch-member").first();
  const memberId = await member.getAttribute("data-id");
  await member.locator(".local-file-pin").evaluate(button => (button as HTMLButtonElement).click());
  await settled(page);
  await expect(page.locator(`#map-container .node-card[data-id="${memberId}"]`)).not.toHaveClass(/branch-member/);
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toBeVisible();
  // The X steps live-docs down to encasing: the member just retained stays, the unwired ones go, the boxes go.
  await label(page, LIVE_DOCS).locator(".local-directory-close").evaluate(close => (close as HTMLElement).click());
  await settled(page);
  await expect(page.locator(`#map-container .node-card[data-id="${memberId}"]`)).toBeVisible();
  await expect(page.locator("#map-container .node-card.branch-member")).toHaveCount(0);
  await expect(page.locator("#map-container .local-directory-closed")).toHaveCount(0);
  await expect(hiddenCells).toBeVisible();
});

test("keyboard release preserves an independently opened child and the enclosure required by a pinned file", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const graph = `${LIVE_DOCS}/graph.ts`;
  await page.goto(localRetainUrl("/", [graph]));
  await settled(page);
  await label(page, LIVE_DOCS).locator(".local-directory-open").focus();
  await page.keyboard.press("Enter");
  await settled(page);
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toBeVisible();
  await box(page, `${LIVE_DOCS}/adapters`).locator(".local-directory-open").focus();
  await page.keyboard.press("Space");
  await settled(page);
  await expect(label(page, `${LIVE_DOCS}/adapters`).locator(".local-directory-close")).toBeVisible();
  // Release only this opening. The independently opened child and graph.ts still require their enclosures.
  await label(page, LIVE_DOCS).locator(".local-directory-close").focus();
  await page.keyboard.press("Enter");
  await settled(page);
  await expect(label(page, `${LIVE_DOCS}/adapters`)).toHaveCount(1);
  await expect(label(page, `${LIVE_DOCS}/adapters`).locator(".local-directory-close")).toBeVisible();
  await expect(box(page, `${LIVE_DOCS}/adapters`)).toHaveCount(0);
  await expect(label(page, LIVE_DOCS)).toBeVisible();
  await expect(label(page, LIVE_DOCS).locator(".local-directory-close")).toHaveCount(0);
  await expect(page.locator(`#map-container .node-card[data-id="${graph}"]`)).toBeVisible();
});

// ─── Every connection of an opened directory (Show connections; the grid without it) ───
// A newcomer opened three directories, saw cards and no line, and concluded that the map draws no connections (the
// first-visit review of 2026-11-12, finding 3). With every connection shown an opened directory's files stand in the
// order the code flows, one line joins each pair of cards where one uses the other, a card counts only what is not
// drawn, and a card's hover lights its lines and fades the rest.

/** What a directory's picture holds, read from the page: each card's and box's column and box, its count of connections not drawn, and each pair line. */
const flowPicture = (page: Page) => page.evaluate(() => {
  const items = [...document.querySelectorAll<HTMLElement>("#map-container .local-column")].map(wrapper => {
    const item = wrapper.firstElementChild as HTMLElement, rect = wrapper.getBoundingClientRect();
    const reveal = item.querySelector<HTMLElement>(".local-reveal-connections")?.getAttribute("aria-label") ?? "";
    return {
      id: item.dataset.id ?? item.dataset.directory ?? "", box: item.classList.contains("local-directory-closed"), column: Number(wrapper.dataset.column),
      left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, notDrawn: Number(/^\+(\d+)\s/u.exec(reveal)?.[1] ?? 0),
      rows: item.querySelectorAll(".symbol-row:not(.branch-symbol-hidden)").length
    };
  });
  const lines = [...document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path.gathered")].map(path => ({
    provider: path.dataset.targetId ?? "", consumer: path.dataset.sourceId ?? "", links: Number(path.dataset.references), returns: path.classList.contains("back-route"),
    name: path.getAttribute("aria-label") ?? ""
  }));
  const conduits = [...document.querySelectorAll<SVGPathElement>("#map-connections path.directory-conduit")].map(path => ({
    from: (path.dataset.fromEntity ?? "").replace(/^(?:dir|file):/u, ""),
    to: (path.dataset.toEntity ?? "").replace(/^(?:dir|file):/u, ""),
    returns: path.classList.contains("directory-conduit--return")
  }));
  return {
    items,
    lines,
    conduits,
    elements: document.querySelectorAll("#map-container *, #map-connections *:not(.wire-flow-pulse)").length,
    pulses: document.querySelectorAll("#map-connections .wire-flow-pulse").length
  };
});

test("with every connection shown, a directory's files stand in the order of use, one line joins each pair, and a card counts only what is not drawn", async ({ page }) => {
  test.setTimeout(120_000);
  // The grid without it: the same directory's cards with no line.
  await page.goto(opened(CLIENT));
  await settled(page);
  const grid = await flowPicture(page);
  expect(grid.lines).toHaveLength(0);
  await page.goto(opened(CLIENT, true));
  await settled(page);
  const flow = await flowPicture(page);
  // The same cards and boxes, and no card opens a row for a line: a card stays the closed card it was.
  expect(flow.items.map(item => item.id).sort()).toEqual(grid.items.map(item => item.id).sort());
  expect(flow.items.filter(item => item.rows > 0)).toEqual([]);
  expect(flow.lines.length).toBeGreaterThan(5);
  const at = new Map(flow.items.map(item => [item.id, item]));
  const pairs = new Set<string>();
  for (const line of flow.lines) {
    // One line for a pair, each way, between two cards on screen; none ends on a closed box.
    expect(pairs.has(`${line.provider}\0${line.consumer}`), line.name).toBe(false);
    pairs.add(`${line.provider}\0${line.consumer}`);
    const provider = at.get(line.provider)!, consumer = at.get(line.consumer)!;
    expect(provider.box || consumer.box, line.name).toBe(false);
    expect(line.links, line.name).toBeGreaterThan(0);
    // A file stands left of the files that use it; a pair that returns in a cycle is the one exception, drawn as stubs.
    if (!line.returns) expect(provider.right, line.name).toBeLessThan(consumer.left);
  }
  // A card's count and its lines add up to the references the bundle's data gives it: nothing is dropped and nothing
  // counted twice. Assets are off by default, and so not counted.
  const graph = await loadGraph(page, "/"), assets = new Set(graph.nodes.filter(node => node.archetype?.toLowerCase() === "asset").map(node => node.id));
  const before = new Map<string, number>(flow.items.map(item => [item.id, 0]));
  for (const link of graph.links) {
    const ends = [link.source, link.target].map(end => typeof end === "string" ? end : (end as { id: string }).id);
    if (ends[0] === ends[1] || ends.some(end => assets.has(end))) continue;
    for (const end of ends) if (before.has(end)) before.set(end, before.get(end)! + (link.referenceCount ?? 1));
  }
  // A document the scan leaves out counts too when a file cites it or it cites a file.
  const { relatedDocLinks = [] } = await (await page.request.get("/explorer-data.json")).json() as { relatedDocLinks?: Array<{ sourceId: string; targetPath: string }> };
  for (const { sourceId, targetPath } of relatedDocLinks) {
    for (const end of [sourceId, targetPath]) if (before.has(end)) before.set(end, before.get(end)! + 1);
  }
  for (const item of flow.items.filter(each => !each.box)) {
    const drawn = flow.lines.filter(line => line.provider === item.id || line.consumer === item.id).reduce((sum, line) => sum + line.links, 0);
    expect(item.notDrawn + drawn, item.id).toBe(before.get(item.id));
  }
  expect(flow.items.some(item => !item.box && item.notDrawn < before.get(item.id)!)).toBe(true);
  expect(Math.max(...before.values())).toBeGreaterThan(0);
  // Closed boxes participate in Flow ranking via hip-pin conduits (forward conduits flow strictly left-to-right),
  // unranked closed boxes head their columns above files, and loose files (joined by neither pair lines nor conduits)
  // stand after the last file joined by a pair line.
  const joined = new Set(flow.lines.flatMap(line => [line.provider, line.consumer]));
  const conduitJoined = new Set(flow.conduits.flatMap(c => [c.from, c.to]));
  const boxes = flow.items.filter(item => item.box), files = flow.items.filter(item => !item.box);
  expect(boxes.length).toBeGreaterThan(2);
  expect(flow.conduits.length, "closed folders join Flow via hip-pin conduits").toBeGreaterThan(0);
  for (const conduit of flow.conduits) {
    if (conduit.returns) continue;
    const provider = at.get(conduit.from), consumer = at.get(conduit.to);
    if (provider && consumer) expect(provider.right, `${conduit.from} -> ${conduit.to}`).toBeLessThan(consumer.left);
  }
  const unrankedBoxes = boxes.filter(item => !conduitJoined.has(item.id));
  for (const item of unrankedBoxes) {
    for (const file of files.filter(each => each.column === item.column)) expect(item.bottom, `${item.id} above ${file.id}`).toBeLessThanOrEqual(file.top);
  }
  const lastJoined = Math.max(...files.filter(item => joined.has(item.id)).map(item => item.column));
  const loose = files.filter(item => !joined.has(item.id) && !conduitJoined.has(item.id));
  expect(loose.length).toBeGreaterThan(0);
  for (const item of loose) expect(item.column, item.id).toBeGreaterThan(lastJoined);
  // Arrival is still the picture's top left at reading size, and it holds directories and the start of the flow together.
  expect(await page.locator("#map-container").evaluate(map => map.parentElement!.style.transform)).toMatch(/scale\(1\)/u);
  const frame = (await page.locator("#view-map").boundingBox())!;
  const inFrame = (item: { left: number; right: number; top: number; bottom: number }): boolean =>
    item.left >= frame.x && item.right <= frame.x + frame.width && item.top >= frame.y && item.bottom <= frame.y + frame.height;
  expect(boxes.filter(inFrame).length).toBeGreaterThan(0);
  expect(files.filter(item => joined.has(item.id)).filter(inFrame).length).toBeGreaterThan(1);
  await expectNoTextFault(page);
});

test("with every connection shown, a card's hover or focus lights its lines and fades the rest, and nothing moves or is added", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(opened(CLIENT, true));
  await settled(page);
  const before = await flowPicture(page);
  // Of the cards whole in the frame, the one the most lines touch, and which lines and cards are its own.
  const frame = (await page.locator("#view-map").boundingBox())!;
  const count = (id: string): number => before.lines.filter(line => line.provider === id || line.consumer === id).length;
  const subject = before.items
    .filter(item => !item.box && item.left >= frame.x && item.right <= frame.x + frame.width && item.top >= frame.y && item.bottom <= frame.y + frame.height)
    .sort((a, b) => count(b.id) - count(a.id))[0].id;
  const own = before.lines.filter(line => line.provider === subject || line.consumer === subject);
  expect(own.length).toBeGreaterThan(1);
  expect(own.length).toBeLessThan(before.lines.length);
  const neighbours = new Set([subject, ...own.flatMap(line => [line.provider, line.consumer])]);
  const card = page.locator(`#map-container .node-card[data-id="${subject}"]`);
  const state = () => page.evaluate(() => {
    const opacity = (element: Element): number => Number(getComputedStyle(element).opacity);
    return {
      lines: [...document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path.gathered:not(.back-route)")]
        .map(path => ({ provider: path.dataset.targetId ?? "", consumer: path.dataset.sourceId ?? "", opacity: opacity(path) })),
      cards: [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(each => ({ id: each.dataset.id ?? "", opacity: opacity(each) })),
      boxes: [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed")].map(each => ({ directory: each.dataset.directory ?? "", opacity: opacity(each) })),
      reached: [...document.querySelectorAll<SVGPathElement>("#map-connections .directory-conduit.conduit-lit")].flatMap(path => [path.dataset.fromEntity ?? "", path.dataset.toEntity ?? ""]),
      routes: [...document.querySelectorAll<SVGPathElement>("#map-connections path.back-route")].filter(path => getComputedStyle(path).display !== "none").length
    };
  });
  const rest = await state();
  const touches = (line: { provider: string; consumer: string }): boolean => line.provider === subject || line.consumer === subject;
  const expectLit = async (): Promise<void> => {
    // The fade is a 150 ms transition: wait for it to end, then read.
    await expect.poll(async () => Math.min(...(await state()).lines.filter(line => !touches(line)).map(line => line.opacity))).toBeLessThan(0.2);
    await page.waitForTimeout(250);
    const lit = await state();
    for (const [index, line] of lit.lines.entries()) {
      if (touches(line)) expect(line.opacity, `${line.provider} to ${line.consumer}`).toBe(rest.lines[index].opacity);
      else expect(line.opacity, `${line.provider} to ${line.consumer}`).toBeLessThan(0.2);
    }
    // The cards and closed folders at the far ends of its lines keep their look, unboosted; every other one is faded.
    for (const each of lit.cards) {
      if (neighbours.has(each.id)) expect(each.opacity, each.id).toBe(1);
      else expect(each.opacity, each.id).toBeLessThan(0.8);
    }
    expect(lit.reached.every(end => end === `file:${subject}` || end.startsWith("dir:")), "the lit lines to folders are the card's own").toBe(true);
    for (const { directory, opacity } of lit.boxes) {
      if (lit.reached.includes(`dir:${directory}`)) expect(opacity, directory).toBe(1);
      else expect(opacity, directory).toBeLessThan(0.8);
    }
    expect(lit.boxes.some(each => each.opacity < 1), "a folder the card does not reach").toBe(true);
    // Nothing is added to layout (a return's route included) and nothing moves; only focused flow pulses animate along kept wires.
    expect(lit.routes).toBe(0);
    const during = await flowPicture(page);
    expect(during.elements).toBe(before.elements);
    expect(during.pulses, "one on each of its lines, to a card or to a folder").toBe(own.length + lit.reached.length / 2);
    expect(during.items).toEqual(before.items);
  };
  const expectRest = async (): Promise<void> => {
    await expect(page.locator("#map-container")).not.toHaveClass(/flow-hover/u);
    await expect.poll(async () => Math.min(...(await state()).cards.map(each => each.opacity))).toBe(1);
    await page.waitForTimeout(250);
    expect(await state()).toEqual(rest);
  };
  await card.locator(".node-path").hover();
  await expectLit();
  // Leaving the card restores every line and card.
  await page.mouse.move(0, 0);
  await expectRest();
  // The keyboard's focus on one of the card's controls does what the pointer does.
  await card.locator(".local-file-name").focus();
  await expectLit();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expectRest();
});

// How the boxes, the files no line joins and a tall rank stand is the picture's price's to choose, its width set against
// its height (the owner's leave, 2026-11-13): the page prices several shapes and draws the cheapest. The directory is the
// estate sample's `Contracts`, a fixed program whose shape turns with the lever: at the default Width Cost it stands in
// its narrow shape, three columns, and with the width free its tallest rank wraps into two rows, four columns. Until
// 2026-11-20 the case opened this repository's `scripts/live-docs`, whose shape moved with every file the repository
// gained; once it gained five, Width Cost at nought lowered every shape's price and still chose the same one, and the
// case went red with the product unchanged (`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md`).
test("with every connection shown, the price chooses how a directory stands, Width Cost turns the choice, and the link shows it again", async ({ page }) => {
  test.setTimeout(120_000);
  const CONTRACTS = "Contracts";
  const shapeOf = (target: Page) => target.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .branch-mode")!;
    return {
      shape: JSON.parse(root.dataset.flowShape ?? "null") as unknown,
      priced: JSON.parse(root.dataset.flowShapes ?? "[]") as Array<{ rows: number | null; boxRows: unknown; looseColumns: unknown; price: number }>,
      columns: new Set([...document.querySelectorAll<HTMLElement>("#map-container .local-column")].map(wrapper => wrapper.dataset.column)).size,
      width: document.querySelector<HTMLElement>("#map-container .local-layout")!.offsetWidth
    };
  });
  const layoutOf = (address: string): Record<string, unknown> | undefined =>
    linkIn(address).settings?.localMap as Record<string, unknown> | undefined;
  await page.goto(`/samples/estate${opened(CONTRACTS, true)}`);
  await settled(page);
  const chosen = await shapeOf(page);
  // Several shapes were priced, and the one drawn is the cheapest of them.
  expect(chosen.priced.length).toBeGreaterThan(1);
  const cheapest = chosen.priced.reduce((best, each) => (each.price < best.price ? each : best));
  expect(chosen.shape).toEqual({ rows: cheapest.rows, boxRows: cheapest.boxRows, looseColumns: cheapest.looseColumns });
  // With the width free the same directory stands wider, in more columns.
  await openTuning(page);
  const lever = page.getByRole("slider", { name: /^Width Cost/ });
  await lever.focus();
  await page.keyboard.press("Home");
  await expect(lever).toHaveValue("0");
  await settled(page);
  const free = await shapeOf(page);
  expect(free.shape).not.toEqual(chosen.shape);
  expect(free.columns).toBeGreaterThan(chosen.columns);
  expect(free.width).toBeGreaterThan(chosen.width);
  // The lever travels in the link, and a visitor with no saved choice is shown the same picture.
  expect(layoutOf(page.url())).toHaveProperty("widthCost", 0);
  const fresh = await page.context().browser()!.newContext({ viewport: { width: 1800, height: 1100 } });
  const visitor = await fresh.newPage();
  await visitor.goto(page.url());
  await settled(visitor);
  const seen = await shapeOf(visitor);
  expect({ shape: seen.shape, columns: seen.columns, width: seen.width }).toEqual({ shape: free.shape, columns: free.columns, width: free.width });
  await fresh.close();
});

// A directory's shape is chosen on the directory alone, its files unpinned on a nominal card model, once for its
// filters and tuning (2026-11-13): a pin prices no shape, and the picture a person pins their way to is the picture its
// link opens on another screen.

/** Each card's and box's column, by id. */
const columnsOf = (target: Page) => target.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-column")]
  .map(wrapper => [(wrapper.firstElementChild as HTMLElement).dataset.id ?? (wrapper.firstElementChild as HTMLElement).dataset.directory ?? "", Number(wrapper.dataset.column)])));

/** Presses a file's own pin, as a person does, and waits for the picture drawn after it. */
async function pinByHand(page: Page, file: string): Promise<void> {
  const address = page.url();
  await page.locator(`#map-container .node-card[data-id="${file}"] button[aria-label^="Pin "]`).first().evaluate(button => (button as HTMLButtonElement).click());
  await expect.poll(() => page.url(), { message: "the pin is in the page's link" }).not.toBe(address);
  await settled(page);
}

// Under Flow Option C (2026-11-24), pinning a file inside an opened directory holds the directory's unpinned own
// columns steady wherever the forward DAG allows, inserting columns only when an incoming file has no room between
// neighbouring own columns and detaching only the minimum conflicting own cards on a real conflict. The directory's
// shape is still priced once on the unpinned directory alone, so pinning prices no shape and by-hand matches by-link.
test("with every connection shown, a pin within reach keeps every own card in its exact column and keeps the directory's shape", async ({ page }) => {
  test.setTimeout(120_000);
  const LOCAL_VIEW = "packages/explorer/src/client/views/localView";
  await page.goto(opened(LOCAL_VIEW, true));
  await settled(page);
  const root = page.locator("#map-container .branch-mode");
  await expect(root).toHaveAttribute("data-flow-shape-ms", /\d/u);
  const shape = await root.getAttribute("data-flow-shape");
  expect(shape).toBeTruthy();
  const before = await columnsOf(page);
  expect(Object.keys(before).length).toBeGreaterThan(40);
  // `branch-motion.ts` has all of its providers and consumers inside `localView/`, so pinning it requires zero external column insertions.
  await pinByHand(page, `${LOCAL_VIEW}/branch-motion.ts`);
  const after = await columnsOf(page);
  expect(Object.keys(before).filter(id => !(id in after)), "cards that left the picture").toEqual([]);
  // Every own card already on screen stays in its exact column (specifically including unconnected-symbols.ts & .test.ts).
  const moved = Object.entries(before).filter(([id, col]) => after[id] !== col).map(([id, col]) => `${id}: ${col} -> ${after[id]}`);
  expect(moved, "own cards that changed column on a within-reach pin").toEqual([]);
  // The shape chosen for the directory was reused: the pin priced none, and the directory stands in the same shape.
  await expect(root).not.toHaveAttribute("data-flow-shape-ms", /./u);
  await expect(root).toHaveAttribute("data-flow-shape", shape!);
});

test("with every connection shown, a real-conflict pin moves only the minimal conflicting own cards and keeps all non-cycle wires forward", async ({ page }) => {
  test.setTimeout(180_000);
  const VIEWS = `${CLIENT}/views`;
  await page.goto(opened(VIEWS, true));
  await settled(page);
  const ownOf = (cols: Record<string, number>): Record<string, number> =>
    Object.fromEntries(Object.entries(cols).filter(([id]) => id.startsWith(`${VIEWS}/`) && !id.slice(VIEWS.length + 1).includes("/") && id.includes(".")));
  const before = ownOf(await columnsOf(page));
  expect(Object.keys(before).length).toBeGreaterThan(40);

  // Pinning forceGraphData.ts brings in client/types.ts, creating a real conflict (must sit right of col 5 and left of col 1).
  await pinByHand(page, `${VIEWS}/forceGraphData.ts`);
  const afterAll = await columnsOf(page);
  const after = ownOf(afterAll);
  expect(afterAll[`${CLIENT}/types.ts`], "incoming client/types.ts entered the map").toBeDefined();

  // Every non-cycle wire and pair line runs strictly left-to-right.
  const wires = await page.evaluate(() => {
    const cards = new Map([...document.querySelectorAll<HTMLElement>("#map-container .local-column")].map(wrapper => {
      const card = wrapper.firstElementChild as HTMLElement;
      const rect = wrapper.getBoundingClientRect();
      return [card.dataset.id ?? "", { col: Number(wrapper.dataset.column), left: rect.left, right: rect.right }];
    }));
    return [...document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path:not(.bundle-run):not(.back-route)")]
      .map(path => ({
        provider: path.dataset.targetId ?? "",
        consumer: path.dataset.sourceId ?? "",
        p: cards.get(path.dataset.targetId ?? ""),
        c: cards.get(path.dataset.sourceId ?? "")
      }))
      .filter(edge => edge.provider && edge.consumer && edge.provider !== edge.consumer);
  });
  expect(wires.length).toBeGreaterThan(10);
  for (const wire of wires) {
    expect(wire.p!.col, `${wire.provider} (${wire.p!.col}) -> ${wire.consumer} (${wire.c!.col})`).toBeLessThan(wire.c!.col);
    expect(wire.p!.right, `${wire.provider} right < ${wire.consumer} left`).toBeLessThan(wire.c!.left);
  }

  // Only the minimal conflicting own cards (2 of ~57) break their base column grouping; the vast majority stays put.
  const modalOf = new Map<number, number>();
  for (const baseCol of new Set(Object.values(before))) {
    const counts = new Map<number, number>();
    for (const [id, c] of Object.entries(before)) if (c === baseCol) counts.set(after[id], (counts.get(after[id]) ?? 0) + 1);
    modalOf.set(baseCol, [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]);
  }
  const detached = Object.entries(before).filter(([id, c]) => after[id] !== modalOf.get(c));
  expect(detached.length, `detached own cards: ${detached.map(([id]) => id).join(", ")}`).toBeLessThanOrEqual(4);
  expect(Object.keys(before).length - detached.length, "non-conflicting majority stays grouped").toBeGreaterThan(40);

  // Opening the shared link in a fresh browser yields identical columns.
  const fresh = await page.context().browser()!.newContext({ viewport: { width: 1800, height: 1100 } });
  const visitor = await fresh.newPage();
  await visitor.goto(page.url());
  await settled(visitor);
  expect(await columnsOf(visitor)).toEqual(afterAll);
  await fresh.close();
});

test("with every connection shown, the picture pinned by hand and the picture its link opens stand the directory's cards in the same columns", async ({ page }) => {
  test.setTimeout(180_000);
  // The explorer's client: a pin of types.ts brings some forty cards from other directories.
  await page.goto(opened(CLIENT, true));
  await settled(page);
  await pinByHand(page, `${CLIENT}/types.ts`);
  const own = (columns: Record<string, number>): Record<string, number> =>
    Object.fromEntries(Object.entries(columns).filter(([id]) => id.startsWith(`${CLIENT}/`) && !id.slice(CLIENT.length + 1).includes("/")));
  const byHand = own(await columnsOf(page));
  expect(Object.keys(byHand).length).toBeGreaterThan(10);
  const fresh = await page.context().browser()!.newContext({ viewport: { width: 1800, height: 1100 } });
  const visitor = await fresh.newPage();
  await visitor.goto(page.url());
  await settled(visitor);
  const byLink = own(await columnsOf(visitor));
  await fresh.close();
  expect(byLink).toEqual(byHand);
});

test("the nominal file card the shape is chosen on stays near the page's own unpinned card", async ({ page }) => {
  test.setTimeout(120_000);
  // The unpinned cards measured on 2026-11-13 stood 154 to 208 tall (about 15% either side of the nominal 180) and their
  // medians 200 to 311 wide (about 30% either side of the nominal 240): a nominal card further than 20% from the page's
  // median height or 40% from its median width has been left behind by a change to the card.
  await page.goto(opened(CLIENT, true));
  await settled(page);
  const median = await page.evaluate(() => {
    const layout = document.querySelector<HTMLElement>("#map-container .local-layout")!;
    const k = layout.getBoundingClientRect().width / layout.offsetWidth;
    const sizes = [...document.querySelectorAll<HTMLElement>("#map-container .local-column")]
      .filter(wrapper => wrapper.firstElementChild?.classList.contains("branch-member"))
      .map(wrapper => {
        const width = wrapper.style.width;
        wrapper.style.width = "max-content";
        const box = wrapper.getBoundingClientRect();
        wrapper.style.width = width;
        return { width: box.width / k, height: box.height / k };
      });
    const middle = (values: number[]): number => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    return { count: sizes.length, width: middle(sizes.map(size => size.width)), height: middle(sizes.map(size => size.height)) };
  });
  expect(median.count).toBeGreaterThan(10);
  expect(Math.abs(NOMINAL_CARD.height - median.height) / median.height, `nominal height ${NOMINAL_CARD.height} against the page's ${median.height}`).toBeLessThanOrEqual(0.2);
  expect(Math.abs(NOMINAL_CARD.width - median.width) / median.width, `nominal width ${NOMINAL_CARD.width} against the page's ${median.width}`).toBeLessThanOrEqual(0.4);
});

/** Every card and closed box by its address: its column and whether it is a file. */
async function layoutItems(page: Page): Promise<Map<string, { col: number; file: boolean }>> {
  const entries = await page.evaluate(() => {
    return [...document.querySelectorAll<HTMLElement>("#map-container .local-column")].map(wrapper => {
      const child = wrapper.firstElementChild as HTMLElement | null;
      return [child?.dataset.id ?? child?.dataset.directory ?? "", { col: Number(wrapper.dataset.column ?? -1), file: !!child?.classList.contains("node-card") }] as const;
    }).filter(([id]) => Boolean(id));
  });
  return new Map(entries);
}

/** Every file a drawn line, wire, or closed-folder conduit of the 2D map touches: ranked files as against loose ones. */
async function joinedFiles(page: Page): Promise<Set<string>> {
  return new Set(await page.evaluate(() => [
    ...[...document.querySelectorAll<SVGElement>("#map-connections .connection-path")]
      .flatMap(path => [path.dataset.sourceId ?? "", path.dataset.targetId ?? ""]),
    ...[...document.querySelectorAll<SVGElement>("#map-connections .directory-conduit")]
      .flatMap(path => [path.dataset.fromEntity ?? "", path.dataset.toEntity ?? ""])
      .filter(entity => entity.startsWith("file:"))
      .map(entity => entity.slice("file:".length))
  ].filter(Boolean)));
}

test("with every connection shown, opening client keeps its ancestors' loose blocks in place with zero design-audit faults", async ({ page }) => {
  test.setTimeout(90_000);

  const ancestors = ["", "packages", "packages/explorer", "packages/explorer/src"];
  const client = "packages/explorer/src/client";
  const inClient = (id: string): boolean => id === client || id.startsWith(`${client}/`);
  const directoryOf = (id: string): string => id.slice(0, Math.max(0, id.lastIndexOf("/")));

  const open = (directories: string[]) => page.goto(`/?s=${linkCode({
    start: "cards",
    held: directories.map(folderAddress),
    connections: true
  })}`);
  await open(ancestors);
  await settled(page);
  const before = await layoutItems(page), joinedBefore = await joinedFiles(page);
  await open([...ancestors, client]);
  await settled(page);
  const after = await layoutItems(page), joinedAfter = await joinedFiles(page);

  const loose = [...before].filter(([id, item]) => item.file && after.has(id) && ancestors.includes(directoryOf(id))
    && !joinedBefore.has(id) && !joinedAfter.has(id)).map(([id]) => id);
  const blocks = Object.fromEntries(ancestors.flatMap(directory => {
    const files = loose.filter(id => directoryOf(id) === directory);
    if (!files.length) return [];
    const first = (items: typeof before): number => Math.min(...files.map(id => items.get(id)!.col));
    const firstBefore = first(before);
    // Files of `directory` that stood before its loose block before opening `client` are its own internal ranked
    // anchors; if opening `client` makes `searchFlowShape` wrap earlier ranks (`rows: 4`), the loose block shifts only
    // by the rank-wrapping shift of those own anchors (`maxAnchorAfter + 1`), never past `client`.
    const anchors = [...before]
      .filter(([id, item]) => item.file && after.has(id) && directoryOf(id) === directory && item.col < firstBefore)
      .map(([id]) => id);
    const maxAnchorAfter = anchors.length ? Math.max(...anchors.map(id => after.get(id)!.col)) : firstBefore - 1;
    return [[directory, { files, firstBefore, firstAfter: first(after), maxAnchorAfter }] as const];
  }));
  await expectNoTextFault(page);

  const clientCols = [...after].filter(([id]) => inClient(id)).map(([, item]) => item.col);
  expect(clientCols.length, "client's items rendered").toBeGreaterThan(0);
  const clientLast = Math.max(...clientCols);
  expect(Object.keys(blocks), "client's ancestors hold loose files, the root's among them").toContain("");
  for (const [directory, block] of Object.entries(blocks)) {
    expect(block.firstAfter, `local keeps ${directory || "the root"}'s loose files anchored right after its own ranked block rather than flinging them past client`).toBeLessThanOrEqual(block.maxAnchorAfter + 1);
    expect(block.firstAfter, `${directory || "the root"}'s loose block stays before client's last column`).toBeLessThanOrEqual(clientLast);
  }
});
