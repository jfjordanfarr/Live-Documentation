import { expect, test, type Locator, type Page } from "@playwright/test";

import type { LiveDocGraph } from "../../packages/engine/src/live-docs/graph";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { folderAddress, linkOf, newestHeld, rowAddress } from "./link-state";
import { choose } from "./search-bar";
import { goToWorldMap, knowledgeCenter, openKnowledgeCenter } from "./shell-nav";
import { arriveAtReadingSize, loadGraph, localMapSettled } from "./still-picture";

/**
 * One search at the top of the Explorer, in every view, in place of the Ctrl+P dialog and the FROM/TO toolbar
 * (the owner's ask, 2026-10-14): it finds directories, files and symbols, grouped directory, file, symbol; choosing
 * a row pins what it names and makes it the newest pin; once anything is pinned a destination field appears, and
 * choosing there asks the path at once. The path's own behaviour is in local-map-path.spec.ts.
 */
const INDEX = "packages/explorer/src/client/index.ts";
const LAYOUT = "packages/explorer/src/client/views/forceGraphLayout.ts";
const VIEWS = "packages/explorer/src/client/views";
const ESTATE = "/samples/estate/";
const BAR_TEXT = [".search-group", ".search-row-name", ".search-row-context", ".search-row-badge", ".search-fold-count", "#pathfind-status", ".pathfind-path-hop-name", ".pathfind-path-hop-context", ".pathfind-path-hop-symbol", ".pathfind-path-relation"];

test.use({ viewport: { width: 1600, height: 1000 } });

/** Names read since November 5; the evidence reader is reached through More → Inspect on the card or the row. */
async function inspectFromMore(page: Page, scope: Locator, name: string): Promise<void> {
  await scope.locator(".local-symbol-more, .local-file-more").first().click();
  await page.getByRole("menuitem", { name: `Inspect ${name}`, exact: true }).click();
}

for (const width of [952, 1280]) {
  test(`symbol search frames the requested row and its actions after retained layout movement at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    // The row's Pin, pressed in trial below, is drawn in the reading look only, and the default arrival ends in the
    // connections look: this case reads the search's own framing of the row and its actions at reading size. That the
    // pull-back's frame still holds the row is the arrival's case in camera-intent.spec.ts ("a symbol chosen in the
    // search…"); before 2026-11-22 the pull-back left the row outside the view here at 952 px.
    await arriveAtReadingSize(page);
    const config = "packages/engine/src/config/liveDocumentationConfig.ts";
    const pathfind = "packages/engine/src/live-docs/pathfind.ts";
    await page.goto(`/?view=local&mode=2d&node=${config}`);
    await page.locator(".local-placed").waitFor();
    await localMapSettled(page);
    await choose(page, "subject", "liveDocumentationConfig", {file:config});
    await choose(page, "subject", "Neighbours", {file:pathfind,symbol:"Neighbours"});
    await localMapSettled(page);
    const row=page.locator(`.node-card[data-id="${pathfind}"] .symbol-row[data-symbol="Neighbours"]`);
    // A scaled box's ratio can round to 0.999999.
    await expect(row.locator(".symbol-label-wrapper")).toBeInViewport({ratio:0.999});
    await expect(row.locator(".local-symbol-pin")).toBeInViewport({ratio:0.999});
    // A trial click also checks occlusion by the bottom controls; mere DOM visibility would miss the original failure.
    await row.locator(".local-symbol-pin").click({trial:true});
    expect(linkOf(page).pins).toContainEqual(config);
    expect(linkOf(page).pins).toContainEqual(rowAddress(pathfind, "Neighbours"));
    await row.locator(".symbol-label").hover();
    const highlighted=page.locator(`.node-card[data-id="${pathfind}"] .symbol-row.thing-lit`);
    expect(await highlighted.evaluateAll(rows=>rows.map(row=>row.getAttribute("data-symbol"))).then(names=>names.sort()))
      .toEqual(["Neighbours","components","neighboursOf","reachFrom","walk (function)","walkBetween"].sort());
  });
}

test("same-name declarations remain distinct through search, inspection and reload", async ({ page }) => {
  // Row/card More menus are reading-scale controls hidden in schematic mode (k < 0.62).
  await arriveAtReadingSize(page);
  const file="packages/engine/src/live-docs/pathfind.ts";
  await page.goto(`/?view=local&mode=2d&node=${file}`);
  await page.locator(".local-placed").waitFor();
  await localMapSettled(page);
  await choose(page,"subject","walk",{file,symbol:"walk (function)"});
  await localMapSettled(page);
  const card=page.locator(`.node-card[data-id="${file}"]`);
  await inspectFromMore(page,card.locator('.symbol-row[data-symbol="walk (function)"]'),"walk (function)");
  const panel=page.locator("#detail-panel");
  await expect(panel).toContainText("Walks breadth-first from a set of files");
  expect(linkOf(page).pins).toEqual([rowAddress(file, "walk")]);
  expect(linkOf(page).read).toEqual(rowAddress(file, "walk"));
  await page.reload();
  await expect(panel).toContainText("Walks breadth-first from a set of files");
  await page.getByRole("button",{name:"Close details",exact:true}).click();
  await choose(page,"subject","walk",{file,symbol:"Walk (interface)"});
  await localMapSettled(page);
  if (await page.locator("#map-viewport").getAttribute("data-card-lod") === "schematic") {
    await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
    await localMapSettled(page);
  }
  await inspectFromMore(page,card.locator('.symbol-row[data-symbol="Walk (interface)"]'),"Walk (interface)");
  await expect(panel).toContainText("What one breadth-first walk from a set of files found.");
  expect(linkOf(page).pins).toEqual([rowAddress(file, "walk"), rowAddress(file, "Walk")]);
});

test("a reader link's explicit anchor wins over a different declaration with that heading", async ({ page }) => {
  // Card More menus are reading-scale controls hidden in schematic mode (k < 0.62).
  await arriveAtReadingSize(page);
  const file="packages/engine/src/live-docs/pathfind.ts";
  await page.route("**/explorer-data.json", async route => {
    const response=await route.fetch();
    const data=await response.json() as {graph:LiveDocGraph};
    const document=data.graph.files[file];
    const base={kind:"type",flags:[],references:[]};
    document.symbols.unshift(
      {...base,name:"reader-fragment",slug:"heading-declaration",sections:[{title:"Summary",body:["The similarly spelled heading."]}]},
      {...base,name:"Actual anchor target",slug:"reader-fragment",sections:[{title:"Summary",body:["The explicitly anchored declaration."]}]}
    );
    document.reExports=[...(document.reExports??[]),{name:"reader-fragment",slug:"alias-declaration",flags:[],from:{label:"other declaration",to:file,toSymbol:"heading-declaration"}}];
    document.authored+="\n\n[Read the anchored declaration](#reader-fragment)\n";
    await route.fulfill({response,json:data});
  });
  await page.goto(`/?view=local&mode=2d&node=${file}`);
  await page.locator(".local-placed").waitFor();
  await localMapSettled(page);
  await inspectFromMore(page,page.locator(`.node-card[data-id="${file}"]`),"pathfind.ts");
  await page.locator("#detail-panel").getByRole("link",{name:"Read the anchored declaration",exact:true}).click();
  expect(linkOf(page).read).toEqual(rowAddress(file, "Actual anchor target"));
  await expect(page.locator("#detail-panel")).toContainText("The explicitly anchored declaration.");
});

test("one search finds directories, files and symbols, grouped; a chosen one is pinned and becomes the newest pin", async ({ page }) => {
  // The continuing search stays on, as a person's page has it, and each of the four pictures waits for it to settle on
  // this repository's map (measured 2026-12-01, `Probes/standing-fade/` of 2026-11-30): the case takes 33 to 35 s alone
  // at the search's defaults of 2026-11-30, 44 to 46 s at the search as it was before them, and its four settles took
  // 37 to 38 s on `ac89f3866`'s own build; the harness's default 30 s was no bound anyone chose.
  test.setTimeout(90_000);
  await page.goto(`/?view=local&node=${encodeURIComponent(INDEX)}`);
  await localMapSettled(page);
  await expect(page.locator("#omnisearch, #omnisearch-trigger, #pathfind-from, #pathfind-to, #pathfind-go, #pathfind-clear")).toHaveCount(0);
  await expect(page.locator("#search-subject")).toBeVisible();
  await expect(page.locator("#search-destination-field"), "no path can be asked before anything is pinned").toBeHidden();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");

  // Ctrl+K (or `/` outside inputs) goes to the field, leaving Ctrl+P free for Print; a word finds a directory by its name, and files under group headings
  await page.keyboard.press("Control+k");
  await expect(page.locator("#search-subject")).toBeFocused();
  await page.keyboard.type("views");
  const results = page.locator("#search-subject-results");
  await expect(results.locator(`.search-row--directory:has(.search-row-name:text-is("${VIEWS}"))`)).toBeVisible();
  expect(await results.locator(".search-group, .search-row--directory").count(), "results are grouped by directory").toBeGreaterThan(1);
  await page.keyboard.press("Escape");
  await expect(results).toBeHidden();
  await expect(page.locator("#search-subject")).toHaveValue("");

  // A symbol chosen under its file is pinned alone, and the destination field appears
  await choose(page, "subject", "spatialNodeValue", { file: LAYOUT, symbol: "spatialNodeValue" });
  await localMapSettled(page);
  await expect(page.locator("#search-subject")).toHaveValue("spatialNodeValue");
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  expect(linkOf(page).pins).toEqual([rowAddress(LAYOUT, "spatialNodeValue")]);
  await expect(page.locator("#search-destination-field")).toBeVisible();
  await expect(page.locator(`#map-container .node-card[data-id="${LAYOUT}"]`)).toBeVisible();

  // A directory chosen is opened, newest
  await choose(page, "subject", "views", { directory: VIEWS });
  await localMapSettled(page);
  expect(linkOf(page).openFolders.includes(folderAddress(VIEWS))).toBe(true);
  expect(newestHeld(linkOf(page))).toBe(folderAddress(VIEWS));
  await expect(page.locator("#search-subject")).toHaveValue("views");
  await expect(page.locator(".pin-tray-toggle"), "beside a pin, an opened directory is not counted").toHaveText("1 pin");

  // A file chosen is pinned whole, newest
  await choose(page, "subject", "index.ts", { file: INDEX });
  await localMapSettled(page);
  expect(linkOf(page).pins).toContainEqual(INDEX);
  expect(newestHeld(linkOf(page))).toBe(INDEX);
  await expect(page.locator("#search-subject")).toHaveValue("index.ts");
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
});

test("a file named by the words comes first, ahead of files that only expose a symbol of that name", async ({ page }) => {
  // The October 23 review typed "generator" and found generator.ts in the ninth row, behind a symbol of tsconfig.base.json and
  // GeneratorIdentity: the name was scored with its extension and the groups were then sorted by directory
  await page.goto("/");
  await page.click("#search-subject");
  await page.keyboard.type("generator");
  const first = page.locator("#search-subject-results .search-row--file").first();
  await expect(first.locator(".search-row-context")).toHaveText("packages/generator/src/generator.ts");
  await expect(first.locator(".search-row-name")).toHaveText("generator.ts");
});

test("a result's path is readable: at least 4.5:1 against its row, selected or not, at its own size", async ({ page }) => {
  // The paths were 10 px #666 on the results' #1f1f22, about 2.9:1, under WCAG AA's 4.5:1 for small text
  await page.goto("/");
  await page.click("#search-subject");
  await page.keyboard.type("generator");
  const results = page.locator("#search-subject-results");
  await expect(results.locator(".search-row--file.selected .search-row-context")).toHaveCount(1);
  const paths = await results.locator(".search-row-context").evaluateAll(elements => elements.map(element => {
    const layers: string[] = [];
    for (let layer: Element | null = element; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
    const style = getComputedStyle(element);
    return { text: element.textContent ?? "", selected: !!element.closest(".selected"), colour: style.color, fontSize: parseFloat(style.fontSize), layers };
  }));
  expect(paths.length).toBeGreaterThan(3);
  expect(paths.some(path => path.selected) && paths.some(path => !path.selected), "both a selected and an unselected row are measured").toBe(true);
  for (const path of paths) {
    expect(path.fontSize, path.text).toBeGreaterThanOrEqual(10);
    expect(contrastRatio(parseColour(path.colour), backdrop(path.layers)), `${path.text}${path.selected ? ", selected" : ""}`).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  }
});

test("words typed before the Explorer's data has loaded are searched once the bar is wired", async ({ page }) => {
  // The field stands in the page before the data arrives and the bar is wired, so these words' input events fire into
  // nothing: on a slow machine the readable-path case above typed its words then and saw no results (the gate of
  // 2026-11-07). The data is held back until the words are typed, then released.
  let release: () => void = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/explorer-data.json", async route => { await held; await route.continue(); });
  await page.goto("/", { waitUntil: "commit" });
  await page.click("#search-subject");
  await page.keyboard.type("generator");
  await expect(page.locator("#search-subject-results")).toBeHidden();
  release();
  const first = page.locator("#search-subject-results .search-row--file").first();
  await expect(first.locator(".search-row-name")).toHaveText("generator.ts");
  await expect(page.locator("#search-subject")).toBeFocused();
  await expect(page.locator("#search-subject")).toHaveValue("generator");
});

test("each field is a combobox over a listbox: open or closed, and the keyboard's row named while focus stays in the field", async ({ page }) => {
  await page.goto("/");
  const field = page.getByRole("combobox", { name: /^Search files, symbols and directories/u });
  await expect(field).toHaveAttribute("aria-autocomplete", "list");
  await expect(field).toHaveAttribute("aria-controls", "search-subject-results");
  await expect(field).toHaveAttribute("aria-expanded", "false");
  await expect(field).not.toHaveAttribute("aria-activedescendant", /./u);

  await field.click();
  await page.keyboard.type("generator");
  const results = page.locator("#search-subject-results");
  await expect(results).toBeVisible();
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await expect(results).toHaveAttribute("role", "listbox");
  const rows = await results.locator(".search-row").evaluateAll(elements => elements.map(element => ({ id: element.id, role: element.getAttribute("role") })));
  expect(rows.length).toBeGreaterThan(3);
  expect(rows.every(row => row.role === "option" && row.id !== ""), "every row is an option with an id").toBe(true);
  expect(new Set(rows.map(row => row.id)).size, "the ids are distinct").toBe(rows.length);
  expect(await results.locator(".search-group").evaluateAll(groups => groups.map(group => group.getAttribute("role"))))
    .toEqual(expect.arrayContaining(["presentation"]));
  expect(await results.locator(".search-group:not([role=presentation])").count(), "group headings are presentational").toBe(0);

  // The active descendant follows the keyboard's row; focus never leaves the field
  const active = () => field.getAttribute("aria-activedescendant");
  await expect(field).toHaveAttribute("aria-activedescendant", rows[0].id);
  await expect(page.locator(`#${rows[0].id}`)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  expect(await active()).toBe(rows[1].id);
  await expect(page.locator(`#${rows[1].id}`)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(`#${rows[0].id}`)).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  expect(await active(), "ArrowUp from the first row wraps to the last").toBe(rows.at(-1)!.id);
  await expect(field).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(results).toBeHidden();
  await expect(field).toHaveAttribute("aria-expanded", "false");
  await expect(field).not.toHaveAttribute("aria-activedescendant", /./u);

  // The destination field, once anything is pinned, is the same
  await choose(page, "subject", "generator", { file: "packages/generator/src/generator.ts" });
  const destination = page.getByRole("combobox", { name: /^Destination of a path\b/u });
  await expect(destination).toHaveAttribute("aria-controls", "search-destination-results");
  await expect(destination).toHaveAttribute("aria-expanded", "false");
  await destination.click();
  await page.keyboard.type("engine");
  await expect(page.locator("#search-destination-results")).toBeVisible();
  await expect(destination).toHaveAttribute("aria-expanded", "true");
  await expect(destination).toHaveAttribute("aria-activedescendant", /^search-destination-results-\d+$/u);
});

test("a file's matched symbols are capped at five with the rest counted, and the fold lists them all", async ({ page }) => {
  await page.goto(`/?view=local&node=${encodeURIComponent(INDEX)}`);
  await localMapSettled(page);
  const graph = await loadGraph(page, "/");
  const matching = (node: typeof graph.nodes[number]): string[] => (node.publicSymbols ?? [])
    .filter(symbol => symbol.toLowerCase().includes("e") || symbol.toLowerCase().includes(node.name.toLowerCase()));
  const rich = graph.nodes.map(node => ({ node, matched: matching(node) }))
    .filter(entry => entry.matched.length >= 7 && graph.nodes.filter(other => other.name === entry.node.name).length === 1)
    .sort((a, b) => b.matched.length - a.matched.length)[0];
  expect(rich, "a uniquely named file with at least seven symbols containing an e").toBeDefined();
  await page.click("#search-subject");
  await page.keyboard.type(`${rich.node.name} e`);
  const results = page.locator("#search-subject-results");
  const fileRow = results.locator(`.search-row--file:has(.search-row-context:text-is("${rich.node.codeRelativePath}"))`);
  await expect(fileRow).toBeVisible();
  /** The symbol rows right under the file, and the fold that follows them, if any. */
  const under = () => fileRow.evaluate(row => {
    let symbols = 0;
    let next = row.nextElementSibling;
    for (; next?.classList.contains("search-row--symbol"); next = next.nextElementSibling) symbols++;
    const fold = next?.classList.contains("search-row--more")
      ? { text: next.textContent?.trim() ?? "", name: next.getAttribute("aria-label"), index: Number((next as HTMLElement).dataset.index) }
      : null;
    return { symbols, fold };
  });
  const capped = await under();
  expect(capped.symbols).toBe(5);
  // The fold is the count with an arrow, as every fold of the list is since 2026-11-21; its words are its name
  expect(capped.fold?.text).toBe(String(rich.matched.length - 5));
  expect(capped.fold?.name).toBe(`${rich.matched.length - 5} more symbols of ${rich.node.name}: show them`);
  await results.locator(`.search-row[data-index="${capped.fold!.index}"]`).click();
  await expect(results).toBeVisible();
  const unfolded = await under();
  expect(unfolded.symbols).toBe(rich.matched.length);
  expect(unfolded.fold).toBeNull();
});

test("a folder is reached by its path, and the files its list leaves out are counted where they would stand and shown when asked", async ({ page }) => {
  // Six blind testers asked what this folder holds (2026-11-21) each typed its name or path into the search first, and
  // met twelve of its files under a heading, with no row for the folder and no sign of the rest
  const HISTORY = "packages/engine/src/live-docs/history";
  await page.goto(`/?view=local&mode=2d&node=${encodeURIComponent("packages/engine/src/live-docs/pathfind.ts")}`);
  await page.locator(".local-placed").waitFor();
  await localMapSettled(page);
  const graph = await loadGraph(page, "/");
  const inFolder = graph.nodes.filter(node => node.id.startsWith(`${HISTORY}/`) && !node.id.slice(HISTORY.length + 1).includes("/")).length;
  expect(inFolder, "the folder holds more files than the list shows at first").toBeGreaterThan(12);

  const results = page.locator("#search-subject-results");
  const folder = results.locator(`.search-row--directory:has(.search-row-name:text-is("${HISTORY}"))`);
  const folderFiles = () => results.locator(".search-row--file .search-row-context").evaluateAll((contexts, directory) =>
    contexts.filter(context => context.textContent === `${directory}/${context.textContent!.split("/").pop()}`).length, HISTORY);
  for (const typed of ["live-docs/history", HISTORY]) {
    await page.click("#search-subject");
    await page.keyboard.type(typed);
    await expect(folder, `a row for the folder when "${typed}" is typed`).toBeVisible();
    await expect(results.locator(".search-row").first(), "the folder named most exactly stands first").toHaveClass(/search-row--directory/u);
    await expect(folder).toHaveAttribute("role", "option");
    await page.keyboard.press("Escape");
  }

  // Under the folder's files, the count of those not shown: a number with an arrow, its words its accessible name
  await page.click("#search-subject");
  await page.keyboard.type("live-docs/history");
  const fold = results.locator(".search-row--more-files");
  await expect(fold).toHaveCount(1);
  const shown = await folderFiles();
  expect(shown).toBeLessThan(inFolder);
  await expect(fold).toHaveText(String(inFolder - shown));
  await expect(fold).toHaveAttribute("role", "option");
  await expect(fold).toHaveAccessibleName(`${inFolder - shown} more files in ${HISTORY}: show them`);
  expect(await fold.evaluate(element => element.previousElementSibling?.classList.contains("search-row--file")), "the count stands where the files would").toBe(true);

  // Reached by the keyboard, Enter shows them all, and the keyboard's row moves to the first file it brought
  const foldIndex = Number(await fold.getAttribute("data-index"));
  for (let step = 0; step < foldIndex; step++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#search-subject")).toHaveAttribute("aria-activedescendant", `search-subject-results-${foldIndex}`);
  await page.keyboard.press("Enter");
  await expect(results).toBeVisible();
  await expect(fold).toHaveCount(0);
  expect(await folderFiles()).toBe(inFolder);
  const active = page.locator(`#${await page.locator("#search-subject").getAttribute("aria-activedescendant")}`);
  await expect(active).toHaveClass(/search-row--file/u);
  await expect(active).toHaveAttribute("aria-selected", "true");

  // Pressing the folder's row opens it in the Local Map, its name in view (camera-intent.spec.ts holds how it is framed)
  await folder.click();
  await localMapSettled(page);
  expect(linkOf(page).openFolders.includes(folderAddress(HISTORY))).toBe(true);
  // Beside the file that is held it stands as a card, whole.
  await expect(page.locator(`#map-container .thing-folder[data-directory="${HISTORY}"] .thing-name[aria-expanded="true"]`)).toBeInViewport();
});

test("the bar stands in every view, a file chosen on the World Map opens the Local Map pinned, and its words are never cut", async ({ page }) => {
  await page.goto(ESTATE);
  await expect(page.locator("#view-world.active")).toBeVisible();
  await expect(page.locator("#search-subject")).toBeVisible();
  await openKnowledgeCenter(page);
  await expect(knowledgeCenter(page)).toBeVisible();
  await expect(page.locator("#search-subject")).toBeVisible();
  await goToWorldMap(page);
  await expect(page.locator("#view-world.active")).toBeVisible();

  await choose(page, "subject", "GatewayClient", { file: "Portal/Services/GatewayClient.cs" });
  await expect(page.locator("#view-map.active")).toBeVisible();
  await localMapSettled(page);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  await expect(page.locator("#search-destination-field")).toBeVisible();

  // With results open, no word collides with another or runs past its box
  await page.click("#search-destination");
  await page.keyboard.type("Payment");
  await expect(page.locator("#search-destination-results .search-row").first()).toBeVisible();
  let boxes = await textBoxes(page, BAR_TEXT);
  let overlaps = overlapsAmong(boxes);
  let cut = await truncations(page, BAR_TEXT);
  expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);
  await page.keyboard.press("Escape");

  // With a path answered, the status and the strip read whole too, the relation said between the strip's names
  // included. The path is asked from the file that depends and is answered at once (until 2026-11-22 it was refused,
  // and this case took the reverse question's link to reach an answered path).
  await choose(page, "destination", "IPaymentHub", { file: "Contracts/IPaymentHub.cs" });
  await page.waitForSelector("#pathfind-status:not([hidden])");
  await page.waitForSelector("#view-map.has-path");
  await page.waitForTimeout(600);
  boxes = await textBoxes(page, BAR_TEXT);
  overlaps = overlapsAmong(boxes);
  cut = await truncations(page, BAR_TEXT);
  expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);
});
