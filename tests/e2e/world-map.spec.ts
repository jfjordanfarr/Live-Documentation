import { test, expect, type Page } from "@playwright/test";

import { outlines, textOverShapes, type TextBox } from "./design-audit";
import { boardAddress, linkOf, rowAddress } from "./link-state";
import { usePackageBoard } from "./package-board";
import { framesDuring, recordFrames, sweepThrough } from "./pointer-frames";
import { currentCrumb, expectPlace, focusEndOfTopBar, goToWorldMap, rootNameOf } from "./shell-nav";

/**
 * The World Map over this repository, the payments sample and a dense layout exercise.
 *
 * The bundle under test is built with `npm run live-documentation:visualize`, which
 * carries `board.md`. These specs drive the view through
 * the handle it leaves at `window.__worldMap`, so they test what is drawn and
 * what a person can do, not pixels.
 */

async function openWorldMap(page: Page, path = "/"): Promise<void> {
  await page.goto(`${path}?view=world`);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
  await page.evaluate(() => {
    window.__worldMap!.instant(true);
    window.localStorage.clear();
    window.__worldMap!.reset();
  });
}

/** The board's edges as the page draws them run along the screen's, each within a hundredth of a degree. */
async function expectSquared(page: Page): Promise<void> {
  const edges = await page.locator("#view-world polygon.w-bench").evaluate((polygon) => {
    const points = (polygon.getAttribute("points") ?? "").trim().split(/\s+/u).map((pair) => pair.split(",").map(Number));
    // Each edge folded to its angle from the nearer of the screen's axes.
    return points.map(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      const degrees = (Math.atan2(ny - y, nx - x) * 180) / Math.PI;
      return ((((degrees + 45) % 90) + 90) % 90) - 45;
    });
  });
  expect(edges).toHaveLength(4);
  for (const angle of edges) {
    expect(Math.abs(angle), `the board's edges run at ${edges.map((a) => a.toFixed(1)).join(", ")} degrees to the screen`).toBeLessThan(0.01);
  }
}

test.describe("World Map", () => {
  test("opens on the board and draws its things, regions and wires", async ({ page }) => {
    await openWorldMap(page);
    const pieces = await page.evaluate(() => window.__worldMap!.pieces());
    expect(pieces).toContain("live-documentation");
    expect(pieces).toContain("browser");
    expect(await page.locator("#view-world .w-piece").count()).toBe(pieces.length);
    expect(await page.locator("#view-world .w-region").count()).toBeGreaterThan(0);
    expect(await page.locator("#view-world .w-road-group").count()).toBeGreaterThan(0);
    const read = page.getByRole("button", { name: "Read Browser scanner" });
    await expect(read).toHaveAttribute("data-doc-path", "board.md");
    await read.focus();
    await expect(page.locator("#view-world [role=tooltip]")).toContainText("7 systems, 2 regions");
    await expect(page.locator("#view-world .world-crumbs")).not.toContainText("wanting");
  });

  test("the name, its wire caption and the region label select what they name", async ({ page }) => {
    await openWorldMap(page);
    const name = page.locator('.w-label[data-piece="browser"] .w-name');
    const caption = page.locator('.w-tag.caption[data-tag-road^="browser>github-pages:"]');
    await expect(caption).toBeHidden();
    await name.click();
    const pinned = () => page.evaluate(() => window.__worldMap!.state().pinned);
    expect(await pinned()).toEqual({ kind: "piece", id: "browser" });
    await expect(caption).toHaveText("initial HTML download");
    await expect(caption).toHaveAttribute("data-copy-name", /live-documentation-scanner\.html$/u);
    const id = await caption.getAttribute("data-tag-road");
    await caption.click();
    expect(await pinned()).toEqual({ kind: "road", id });
    await page.keyboard.press("Escape");
    await page.locator('.w-zone[data-region="LOCAL"]').click();
    expect(await pinned()).toEqual({ kind: "region", id: "LOCAL" });
  });

  test("a still wire and its key keep both roles distinguishable without hue", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openWorldMap(page);
    await expect(page.locator('.w-door-group[data-piece="browser"] circle.w-door.uses')).toHaveCount(2);
    await expect(page.locator('.w-door-group[data-piece="github-pages"] rect.w-door.offers')).toHaveCount(2);
    await page.evaluate(() => window.__worldMap!.connections(true));
    await expect(page.locator(".w-road.declared").first()).toHaveCSS("stroke-opacity", "1");
    await page.locator(".world-help-btn").click();
    const keys = page.locator(".world-help i");
    await expect(keys.first()).toHaveCSS("border-radius", "0px");
    await expect(keys.last()).toHaveCSS("border-radius", "50%");
  });

  test("draws systems outside the scan as continuous hollow frames and the scanned root as a solid", async ({ page }) => {
    await openWorldMap(page);
    const faces = page.locator('#view-world .w-piece[data-piece="browser"] .w-face.imagined');
    await expect(faces).toHaveCount(1);
    await expect(faces.first()).toHaveAttribute("fill-opacity", "0.04");
    await expect(faces.first()).not.toHaveAttribute("stroke-dasharray", /.+/u);
    await expect(page.locator('#view-world .w-piece[data-piece="browser"] .w-hollow-rim')).toHaveCount(1);
    expect(await page.locator('#view-world .w-piece[data-piece="browser"] .w-hollow-seam').count()).toBeGreaterThan(0);
    await expect(page.locator('#view-world .w-piece[data-piece="live-documentation"] .w-face.imagined')).toHaveCount(0);
    await expect(page.locator('#view-world .w-piece[data-piece="live-documentation"] .w-silhouette')).toHaveCount(1);
    await expect(page.locator('#view-world .w-label[data-piece="browser"] text.w-sub')).toHaveText("local-scanner");
    await expect(page.locator('#view-world .w-label[data-piece="live-documentation"] text.w-sub')).toHaveText(/^repository · [\d,]+ files$/u);
    await page.evaluate(() => window.__worldMap!.pin("piece", "browser"));
    await expect(page.locator("#view-world .world-evidence")).toContainText("No folder in this scan");
  });

  test("shows bundled dependencies on the ground without inventing service calls or files", async ({ page }) => {
    await openWorldMap(page);
    const road = page.locator('[data-road^="browser>web-tree-sitter:"]');
    await page.evaluate(() => window.__worldMap!.connections(true));
    await expect(road.locator(".w-stand.declared")).toBeVisible();
    await expect(road.locator(".w-flow")).toHaveCount(0);
    await expect(page.locator('.w-door-group[data-piece="web-tree-sitter"]')).toHaveCount(0);
    await page.evaluate(() => window.__worldMap!.pin("piece", "browser"));
    const panel = page.locator("#view-world .world-evidence");
    await panel.getByRole("button", { name: /^Show browser depends on web-tree-sitter /u }).press("Enter");
    await expect(panel).toContainText("browser depends on web-tree-sitter");
    await expect(panel).toContainText("declared on the board");
    await expect(panel).toContainText("bundled");
    await expect(panel.locator("a[data-open-road], .follow")).toHaveCount(0);
  });

  test("parallel declarations can be picked on one line and reopened after reordering the board", async ({ page }) => {
    const pair = ["- `client` to `portal` over `HTTPS`", "- `client` to `portal` over `SFTP`"];
    const tunnel = 'métro: 50% & "<test>"';
    await page.route("**/explorer-data.json", async route => {
      const response = await route.fetch();
      const data = await response.json() as { board: { text: string } };
      data.board.text = data.board.text.replace("### Connections", [
        "#### `client`", "- Kind: web", "", "### Connections", ...pair,
        "- `CLOUD` to `ON-PREM` over `" + tunnel + "`"
      ].join("\n")).replace("## Layout", "## Layout\n- `client` at -3, 1");
      await route.fulfill({ response, json: data });
    });
    await page.setViewportSize({ width: 1366, height: 768 });
    await openWorldMap(page, "/samples/estate/");
    await page.evaluate(() => window.__worldMap!.connections(true));
    const panel = page.locator("#view-world .world-evidence");
    const wires = page.locator('[data-road^="client>portal:"] .w-road');
    await expect(wires).toHaveCount(2);
    const point = await wires.first().evaluate((path: SVGPathElement) => {
      const p = path.getPointAtLength(0.45 * path.getTotalLength()).matrixTransform(path.getScreenCTM()!);
      return { x: p.x, y: p.y };
    });
    await page.mouse.click(point.x, point.y);
    const alternative = panel.locator(".also .wire-link");
    const other = await alternative.getAttribute("data-pin-id");
    await alternative.click();
    await expect.poll(() => linkOf(page).board?.pinned).toEqual(boardAddress("road", other!));
    // Give the next load a third declaration using HTTPS, this time for a particular operation.
    pair.push("- `client` to `portal.GET api/payments/{paymentId}` over `HTTPS`");
    for (const over of ["HTTPS", "SFTP"]) {
      await page.evaluate(() => window.__worldMap!.pin("piece", "client"));
      await panel.getByText("over " + over, { exact: true }).click();
      await expect(panel).toContainText("declared on the board");
      const chosen = await page.evaluate(() => window.__worldMap!.state().pinned);
      await expect.poll(() => linkOf(page).board?.pinned).toEqual(boardAddress(chosen!.kind, chosen!.id));
      pair.reverse();
      await page.reload();
      await expect(panel).toContainText("over " + over);
      await expect(panel).not.toContainText("GET api/payments");
      expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual(chosen);
    }
    await page.evaluate(() => window.__worldMap!.pin("piece", "client"));
    await panel.getByText("GET api/payments/{paymentId} · over HTTPS").click();
    await expect(panel).toContainText("GET api/payments/{paymentId}");
    await expect(panel).toContainText("over HTTPS");
    await page.evaluate(() => window.__worldMap!.pin("road", window.__worldMap!.roads().find(id => id.startsWith("gateway>hub:"))!));
    const crossings = panel.locator("[data-pin-kind=crossing]");
    await expect(crossings).toHaveText(["CLOUD → ON-PREM · over IPsec tunnel", "CLOUD → ON-PREM · over " + tunnel]);
    await crossings.last().press("Enter");
    await expect.poll(() => linkOf(page).board?.pinned?.startsWith("region:CLOUD -> region:ON-PREM -> declared over ")).toBe(true);
    await page.reload();
    await expect(panel).toContainText("over " + tunnel);
    await expect(panel).not.toContainText("IPsec tunnel");
  });

  test("the repository opens at the scan root", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "live-documentation"));
    await page.locator('.world-evidence a[data-open="live-documentation"]').click();
    await expect(page.locator("#view-map.active")).toBeVisible();
    await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
    await expect(page.locator('#view-map .node-card[data-id="README.md"]')).toHaveCount(1);
  });

  test("the sample routes can be explored without the repository offering a payment service", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "live-documentation"));
    const panel = page.locator("#view-world .world-evidence");
    const samples = panel.locator("details.incidental");
    await expect(samples.locator("summary")).toHaveText(/In tests and samples · \d+ openings/u);
    await expect(panel).not.toContainText("POST api/payments");
    await expect(page.locator('.w-door-group[data-piece="live-documentation"] .w-door.ghost')).toHaveCount(0);
    await samples.locator("summary").click();
    const file = "tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs";
    const post = samples.locator(`.door-symbol[data-open-served-file="${file}"][data-open-served-symbol-name="Post"]`);
    await post.click();
    await expect(page.locator("#view-map.active")).toBeVisible();
    await expect.poll(() => linkOf(page).pins).toEqual([rowAddress(file, "Post")]);
  });

  test("draws a door the board declares even when nothing on the board uses it, dashed with a stub, and says so when pinned", async ({ page }) => {
    await usePackageBoard(page);
    await openWorldMap(page);
    const key = "offers:pages:https://jfjordanfarr.github.io/Live-Documentation/";
    expect(await page.evaluate(() => window.__worldMap!.doors())).toContain(key);
    // The site's address has no caller on the board; the registry's address has one, the publish workflow, so only the site's door is dashed.
    await expect(page.locator("#view-world .w-door.declared")).toHaveCount(1);
    await expect(page.locator("#view-world .w-stub.offers")).toHaveCount(1);
    await page.evaluate((id) => window.__worldMap!.pin("door", id), key);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    await expect(evidence).toContainText("unused endpoint");
    await expect(evidence).toContainText("no callers on this board");
    await expect(evidence).toContainText("address, declared");
  });

  test("choosing a ring names that door even on a crowded piece", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await usePackageBoard(page);
    await openWorldMap(page);
    const missing = await page.evaluate(() => {
      const board = window.__worldMap!;
      return board.doors().filter((key) => {
        // Grouped unmatched-reference capsules render their counted pill directly, and raw URIs live in the evidence panel.
        if (key.startsWith("ghost-group:")) return false;
        const label = key.startsWith("ghost:") ? key.split(":").slice(3).join(":") : key.split(":").slice(2).join(":");
        const isUri = /^[a-z][a-z0-9+.-]*:\/\//iu.test(label);
        board.pin("door", key);
        const shown = [...document.querySelectorAll<SVGElement>(".w-doorlabel")]
          .filter((node) => node.getBoundingClientRect().width && getComputedStyle(node).visibility === "visible");
        if (isUri) {
          const panel = document.querySelector("#view-world .world-evidence")?.textContent ?? "";
          return shown.length !== 0 || !panel.includes(label);
        }
        return shown.length !== 1 || shown[0].dataset.doorLabel !== key;
      });
    });
    expect(missing).toEqual([]);
  });

  test("entering a thing with no folder pins it without guessing whether it exists", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.enter("browser"));
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: "browser" });
    await expect(page.locator("#view-map.active")).toHaveCount(0);
    await expect(page.locator("#view-world .world-evidence")).toContainText("No folder in this scan");
  });

  test("counts what the join found wanting in the crumbs and lists it in the help, as the board command prints it", async ({ page }) => {
    // The bundle's board is sound; this test hands the page a copy with a connection to a door nothing serves.
    await page.route("**/explorer-data.json", async (route) => {
      const response = await route.fetch();
      const data = await response.json() as { board: { text: string } };
      data.board.text = data.board.text.replace("### Connections\n", "### Connections\n- `browser` to `github-pages.https://nowhere.example/` over `a mistake`\n");
      await route.fulfill({ response, json: data });
    });
    await openWorldMap(page);
    const crumbs = page.locator("#view-world .world-crumbs");
    await expect(crumbs).toContainText("1 board issue");
    await crumbs.locator(".w-wanting").click();
    const list = page.locator("#view-world .world-help .w-wanting-list");
    await expect(list).toBeVisible();
    await expect(list).toContainText("browser to github-pages.https://nowhere.example/: github-pages serves no such door");
  });

  test("shows a thing's facts on hover and pins them on click", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.hover("piece", "live-documentation"));
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toBeVisible();
    await expect(evidence).toContainText("live-documentation");
    await expect(evidence).toContainText("files");
    await page.evaluate(() => window.__worldMap!.pin("piece", "browser"));
    await expect(evidence).toHaveClass(/pinned/);
    await expect(evidence).toContainText("browser");
    await page.evaluate(() => window.__worldMap!.unpin());
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
  });

  test("shows how a wire is known", async ({ page }) => {
    await openWorldMap(page, "/samples/estate/");
    const road = await page.evaluate(() => window.__worldMap!.roads().find((id) => id.startsWith("gateway>contracts")));
    expect(road).toBeDefined();
    await page.evaluate((id) => window.__worldMap!.hover("road", id), road!);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toContainText("gateway uses contracts");
    await expect(evidence).toContainText("from source");
    await expect(evidence).toContainText("references");
    await expect(evidence).not.toContainText(/\bcall/u);
  });

  test("a direct dependency and the chain beneath it can each be selected without moving any piece", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await usePackageBoard(page);
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.connections(true));
    const before = await page.evaluate(() => window.__worldMap!.state().positions);
    // The three picks from the walkthrough. Every one used to select an unrelated Tests dependency.
    for (const id of ["explorer>engine::source", "explorer>generator::source", "generator>engine::source", "explorer>engine::source:incidental"]) {
      await page.evaluate(() => {
        window.__worldMap!.fit();
        window.__worldMap!.pin("piece", "explorer");
      });
      const wire = page.locator(`[data-road="${id}"] .w-stand`);
      const point = await wire.evaluate((node: SVGPathElement) => {
        const len = node.getTotalLength();
        const ctm = node.getScreenCTM()!;
        // Aim at the wire itself rather than a sibling wire's interactive `.w-tag` caption sitting on the crossing.
        for (const t of [0.4, 0.65, 0.25, 0.75]) {
          const p = node.getPointAtLength(t * len).matrixTransform(ctm);
          if (!document.elementFromPoint(p.x, p.y)?.closest(".w-tag")) {
            return { x: p.x, y: p.y };
          }
        }
        const p = node.getPointAtLength(0.4 * len).matrixTransform(ctm);
        return { x: p.x, y: p.y };
      });
      await page.mouse.click(point.x, point.y);
      expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "road", id });
      await expect.poll(() => linkOf(page).board?.pinned).toEqual(boardAddress("road", id));
    }
    expect(await page.evaluate(() => window.__worldMap!.state().positions)).toEqual(before);
  });

  test("looking down, the dock leaves the pinned neighbourhood visible and unpinning restores the top row", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await usePackageBoard(page);
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.tilt());
    await page.evaluate(() => window.__worldMap!.pin("piece", "explorer"));
    const lost = await page.evaluate(() => {
      const panel = document.querySelector(".world-evidence")!.getBoundingClientRect();
      const edge = document.querySelector(".world-svg")!.getBoundingClientRect().top;
      const hood = new Set(["explorer", "engine", "generator", "scripts", "live-documentation"]);
      const names = [...document.querySelectorAll(".w-label")]
        .filter((group) => hood.has((group as SVGElement).dataset.piece ?? ""))
        .map((group) => group.querySelector(".w-name")!);
      const above = names.filter((name) => name.getBoundingClientRect().top < edge);
      const wires = ["explorer>engine", "explorer>generator"];
      const hidden = wires.filter((id) => {
        const path = document.querySelector<SVGPathElement>(`[data-road="${id}::source"] .w-stand`)!;
        const box = path.getBoundingClientRect();
        return box.bottom > panel.top && box.left < panel.right;
      });
      return [...above.map((name) => name.textContent), ...hidden];
    });
    expect(lost).toEqual([]);
    await page.evaluate(() => window.__worldMap!.unpin());
    const topClipped = await page.evaluate(() => {
      const edge = document.querySelector(".world-svg")!.getBoundingClientRect().top;
      return [...document.querySelectorAll(".w-label .w-name")]
        .filter((name) => name.getBoundingClientRect().top < edge)
        .map((name) => name.textContent);
    });
    expect(topClipped).toEqual([]);
  });

  test("the keyboard reaches a hidden dependency, distinguishes declarations and returns to the piece", async ({ page }) => {
    await usePackageBoard(page);
    await openWorldMap(page);
    const panel = page.locator("#view-world .world-evidence");
    const stop = page.locator('[data-focus="explorer"]');
    const showConns = page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true });
    await expect(showConns).toHaveAttribute("aria-pressed", "false");
    const wire = page.locator('[data-road="explorer>engine::source"]');
    await expect(wire).toHaveCSS("pointer-events", "none");
    await stop.focus();
    await page.keyboard.press("Enter");
    const direct = panel.getByRole("button", { name: /^Show explorer → engine /u });
    await expect(panel).toContainText("Declared");
    await expect(panel).not.toContainText(/called by/u);
    await direct.focus();
    await expect(page.locator("#view-world .world-tooltip")).toContainText("explorer → engine");
    await page.keyboard.press("Enter");
    await expect(panel).toContainText("explorer uses engine");
    await expect(panel.locator(".also")).toHaveCount(0);
    await expect(panel.locator("[data-open-reference]").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(stop).toBeFocused();
    await page.keyboard.press("Enter");
    await panel.locator("details.incidental summary").press("Enter");
    await panel.getByRole("button", { name: /^Show tests or samples · explorer → engine /u }).press("Enter");
    await expect(panel).toContainText("Tests or samples · explorer → engine");
    await expect(panel.locator("[data-open-reference]").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(stop).toBeFocused();
    await page.keyboard.press("Enter");
    await panel.getByRole("button", { name: /^Show live-documentation → explorer /u }).press("Enter");
    await expect(panel).toContainText("declared on the board");
    await expect(panel).toContainText("import");
    await expect(panel.locator("[data-open-reference], a[data-file]")).toHaveCount(0);
    const declared = page.locator('[data-road^="live-documentation>explorer:"]');
    await expect(declared.locator(".w-road.declared")).toBeVisible();
    await expect(declared.locator(".w-flow")).toHaveCount(0);
  });

  test("pins a thing on a click, and the pinned panel links its files to the Local Map", async ({ page }) => {
    await openWorldMap(page);
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("live-documentation"));
    await page.mouse.click(sx, sy);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    await expect(evidence).toContainText("live-documentation");
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: "live-documentation" });
    // The files are folded behind their count, last in the panel (2026-11-12); unfolded, each is a link.
    await evidence.locator("details.files summary").click();
    const link = evidence.locator('details.files a[data-file^="packages/engine/"]').first();
    await expect(link).toHaveAttribute("href", /view=local&node=/);
    const file = await link.getAttribute("data-file");
    expect(file).toMatch(/^packages\/engine\//u);
    await link.click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expect.poll(() => linkOf(page).subject).toBe(file);
  });

  // A newcomer clicked explorer and got 213 file names first, "called by" and "open explorer" ten panel-heights down,
  // the close button scrolled away, and the panel over the piece it explained (2026-11-12, the first visit's finding 7).
  test("a pinned piece's panel says what it is and who it talks to, then the way inside, with its files folded behind their count", async ({ page }) => {
    await usePackageBoard(page);
    await openWorldMap(page);
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("explorer"));
    await page.mouse.click(sx, sy);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    const text = (await evidence.innerText()).replace(/\s+/gu, " ");
    const order = ["packages/explorer", "Used by", "Uses", "Declared", "Files", "Open explorer"].map((words) => text.indexOf(words));
    expect(order.every((at) => at >= 0), `the panel reads: ${text.slice(0, 300)}`).toBe(true);
    expect(order, "what it is, who it talks to, collapsed inventory, then the stationary footer action").toEqual([...order].sort((a, b) => a - b));
    await expect(evidence.locator("details.files")).not.toHaveAttribute("open", "");
    await expect(evidence.locator("details.files a[data-file]").first()).toBeHidden();
    // The way inside is in sight without scrolling.
    const open = (await evidence.locator("a[data-open='explorer']").boundingBox())!;
    const panel = (await evidence.boundingBox())!;
    expect(open.y + open.height).toBeLessThanOrEqual(panel.y + panel.height);
  });

  test("the pinned panel's close control stays in sight however far its files are scrolled", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.pin("piece", "live-documentation"));
    const evidence = page.locator("#view-world .world-evidence");
    await evidence.locator("details.files summary").click({ timeout: 5_000 });
    const scrolled = await evidence.evaluate((panel) => {
      const scroller = panel.querySelector<HTMLElement>(".ev-body") ?? panel;
      scroller.scrollTop = scroller.scrollHeight;
      return scroller.scrollTop;
    });
    expect(scrolled, "the root's files are longer than the panel").toBeGreaterThan(100);
    const close = evidence.getByRole("button", { name: "Close", exact: true });
    await expect(close).toBeInViewport({ ratio: 1 });
    const closeBox = (await close.boundingBox())!;
    const panelBox = (await evidence.boundingBox())!;
    expect(closeBox.y).toBeGreaterThanOrEqual(panelBox.y);
    expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(panelBox.y + 48);
    await close.click();
    const afterClose = await page.evaluate(() => window.__worldMap!.state());
    expect(afterClose.pinned).toBeNull();
    expect(afterClose.pins).toEqual([{ kind: "piece", id: "live-documentation" }]);
    await expect(evidence).toBeHidden();
  });

  test("the pinned panel stands beside its piece, never on it, and inside the view, folded and unfolded", async ({ page }) => {
    await openWorldMap(page);
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("live-documentation"));
    await page.mouse.click(sx, sy);
    const evidence = page.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/);
    const judge = async (state: string): Promise<void> => {
      // What a person sees is the next painted frame: the panel unfolds on the click and is placed again before that
      // frame is painted. Read at once, it was read between the two, its foot below the view, one run in five (2026-11-19).
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const box = (await evidence.boundingBox())!;
      const view = (await page.locator("#view-world").boundingBox())!;
      const panel: TextBox = { text: "the pinned panel", tag: "div", x: box.x, y: box.y, w: box.width, h: box.height };
      const own = (await outlines(page, "#view-world .w-piece .w-face", "data-piece")).filter((outline) => outline.owner === "live-documentation");
      expect(own.length).toBeGreaterThan(0);
      expect(textOverShapes([panel], own), `${state}: the panel covers the root`).toEqual([]);
      expect(box.x, `${state}: inside the view`).toBeGreaterThanOrEqual(view.x);
      expect(box.y).toBeGreaterThanOrEqual(view.y);
      expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width);
      expect(box.y + box.height).toBeLessThanOrEqual(view.y + view.height);
    };
    await judge("folded");
    await evidence.locator("details.files summary").click({ timeout: 5_000 });
    await judge("unfolded");
  });

  // The owner (2026-10-30): "everything is an icon and text only appears when it is user-authored"; a newcomer met nine
  // text buttons on the first screen (2026-11-12).
  test("the board's tools are icons, each named, with its key in its tooltip, the toggles saying whether they are on", async ({ page }) => {
    await openWorldMap(page);
    const tools = await page.locator("#view-world .world-tools button").evaluateAll((buttons) => buttons.map((button) => ({
      text: (button.textContent ?? "").trim(), name: button.getAttribute("aria-label"), title: button.getAttribute("title"),
      pressed: button.getAttribute("aria-pressed"), drawn: !!button.querySelector("svg")
    })));
    expect(tools).toHaveLength(8);
    for (const tool of tools) {
      expect(tool.text, `${tool.name} shows no words of ours`).toBe("");
      expect(tool.drawn).toBe(true);
      expect(tool.name).toBeTruthy();
    }
    expect(tools.filter((tool) => /\([A-Z]\)$/u.test(tool.title ?? "")).map((tool) => tool.title)).toEqual(
      ["Fit (F)", "Turn left (Q)", "Turn right (E)", "Look straight down (T)", "Built on (U)"]);
    // Show connections (updated 2026-12-18): one dedicated icon toggle shared across World Map, 3D, and 2D (Off by default on World Map).
    expect(tools.filter((tool) => tool.name === "Show connections").map((tool) => [tool.name, tool.pressed, /hidden on this board/u.test(tool.title ?? "") || /^Show connections: /u.test(tool.title ?? "")]))
      .toEqual([["Show connections", "false", true]]);
    const down = page.getByRole("button", { name: "Look straight down" });
    await expect(down).toHaveAttribute("aria-pressed", "false");
    await down.click();
    await expect(down).toHaveAttribute("aria-pressed", "true");
    // Dark board lives inside Appearance (#frame-key-appearance); D/G/R shortcuts stay direct, and More holds Snap, Reset layout, and Save board.
    await page.keyboard.press("d");
    await page.locator("#view-world .world-tools").getByRole("button", { name: "Appearance", exact: true }).click();
    await expect(page.getByRole("switch", { name: "Dark board", exact: true })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "More board options", exact: true }).click();
    await expect(page.locator("#world-more-menu [role^='menuitem']")).toHaveCount(3);
    await expect(page.locator("#world-more-menu").getByText("Dark board")).toHaveCount(0);
    await page.keyboard.press("Escape");
  });

  // The owner (2026-11-19): not "an application which is shooting random text at me every which way as I scroll my
  // mouse across the screen". A hover peeks, but only once the pointer has rested; a click pins at once.
  test("a pointer crossing the board peeks at nothing; a rest peeks after the dwell, and moving off ends the peek at once", async ({ page }) => {
    await openWorldMap(page);
    await recordFrames(page);
    const point = async (name: string): Promise<{ x: number; y: number }> => {
      const [x, y] = await page.evaluate((piece) => window.__worldMap!.screenPointOf(piece), name);
      return { x, y };
    };
    const [repository, browser, input] = [await point("live-documentation"), await point("browser"), await point("selected-folder")];
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    const empty = { x: box.x + 8, y: box.y + box.height - 8 };
    await page.mouse.move(empty.x, empty.y);
    // A sweep through three pieces at an ordinary pace, about a thousand pixels a second, never stopping.
    const sweep = await framesDuring(page, () => sweepThrough(page, [empty, repository, browser, input, empty]));
    expect(sweep.length, "frames drawn during the sweep").toBeGreaterThan(5);
    expect(sweep.filter((frame) => frame.peek), "frames with a peek during the sweep").toEqual([]);
    expect(sweep.filter((frame) => frame.dimmed > 0), "frames with the rest faded during the sweep").toEqual([]);
    expect(sweep.filter((frame) => frame.doorWords > 0), "frames with door names during the sweep").toEqual([]);
    // A rest on a piece: nothing before the dwell, the peek, the fade and its door names after it.
    const rest = await framesDuring(page, async () => {
      await page.mouse.move(repository.x, repository.y);
      await expect(page.locator("#view-world .world-evidence")).toBeVisible();
    });
    const firstPeek = rest.find((frame) => frame.peek)!;
    // In order, not by the clock: frames were drawn with the pointer on the piece and no peek before the peek came.
    expect(rest.indexOf(firstPeek), "the peek waits for the rest").toBeGreaterThan(1);
    expect(rest.filter((frame) => frame.t < firstPeek.t && frame.dimmed > 0)).toEqual([]);
    await expect(page.locator("#view-world .world-evidence")).toContainText("live-documentation");
    expect(await page.locator("#view-world .dim-soft").count(), "the rest faded once rested on").toBeGreaterThan(0);
    // Moving off ends it at once: within the frame that follows the move.
    const off = await framesDuring(page, async () => {
      await page.mouse.move(empty.x, empty.y);
    });
    expect(off.at(-1)!.peek).toBe(false);
    expect(off.at(-1)!.dimmed).toBe(0);
    expect(await page.evaluate(() => window.__worldMap!.state().hover)).toBeNull();
  });

  test("the keyboard on a piece peeks at once, and a click pins at once", async ({ page }) => {
    await openWorldMap(page);
    const first = (await page.evaluate(() => window.__worldMap!.pieces()))[0];
    // The board's first piece is the keyboard's first stop after the top bar.
    await focusEndOfTopBar(page);
    await page.keyboard.press("Tab");
    await expect(page.locator(`#view-world [data-focus="${first}"]`)).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("#view-world .world-evidence")!).display), "peeked on the frame of the focus").toBe("block");
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("browser"));
    await page.mouse.click(sx, sy);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: "browser" });
  });

  // Every blind tester met a box named "payments" that opened PaymentService/ and said so nowhere until opened (2026-11-19).
  test("a piece says which folder it opens, in the scan's words, in its name and in its peek", async ({ page }) => {
    await openWorldMap(page);
    // The folder is named as the scan names it, never by a word of ours.
    const rootName = await rootNameOf(page);
    await expect(page.locator('#view-world [data-focus="live-documentation"]')).toHaveAttribute("aria-label", new RegExp(`^live-documentation, repository, opens ${rootName.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}, [\\d,]+ files$`, "u"));
    await expect(page.locator('#view-world [data-focus="browser"]')).toHaveAttribute("aria-label", "browser, local-scanner, no folder in this scan");
    await page.evaluate(() => window.__worldMap!.hover("piece", "live-documentation"));
    await expect(page.locator("#view-world .world-evidence")).toContainText(rootName);
  });

  // By keyboard a newcomer could rotate the first screen but not read or enter any piece on it (2026-11-12).
  test("each piece is a keyboard stop in the board's order; Enter pins it and takes the keyboard into its panel, Escape brings it back", async ({ page }) => {
    await openWorldMap(page);
    const order = await page.evaluate(() => window.__worldMap!.pieces());
    await focusEndOfTopBar(page);
    const stops: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press("Tab");
      stops.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? ""));
    }
    expect(stops.map((stop) => stop.split(",")[0])).toEqual(order.slice(0, 3));
    expect(stops[0]).toMatch(/^[^,]+, [^,]+, opens [^,]+, \d+ files?$/u);
    const stop = page.locator(`#view-world [data-focus="${order[2]}"]`);
    await expect(stop).toBeFocused();
    expect(await stop.locator("polygon").evaluate((ring) => getComputedStyle(ring).stroke), "a visible ring").not.toBe("none");
    // A turn redraws the board; the keyboard stays on the piece.
    await page.keyboard.press("e");
    await expect(stop).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: order[2] });
    expect(await page.evaluate(() => !!document.activeElement?.closest("#view-world .world-evidence"))).toBe(true);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("A");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
    await expect(stop).toBeFocused();
  });

  // WCAG 2.2, 2.1.4 Character Key Shortcuts. The letters fired from anywhere on the page while the World Map was the
  // view, and with Ctrl held: Ctrl+R reloaded the page and reset the layout, Ctrl+D bookmarked it and switched the
  // board's theme (the design system's check, 2026-11-18).
  test("the board's letters act only while the keyboard is on the board, never with Ctrl, Meta or Alt, and a press on the board gives it the keyboard", async ({ page }) => {
    await openWorldMap(page);
    const world = page.locator("#view-world .world");
    const help = page.locator("#view-world .world-help");
    const theme = (): Promise<string | null> => world.getAttribute("data-theme");
    expect(await theme()).toBe("light");
    // From the top bar, nothing.
    await currentCrumb(page).focus();
    for (const key of ["d", "?", "t"]) {
      await page.keyboard.press(key);
    }
    expect(await theme(), "D from the top bar").toBe("light");
    await expect(help, "? from the top bar").not.toHaveClass(/\bon\b/u);
    expect((await page.evaluate(() => window.__worldMap!.state())).phi, "T from the top bar").toBeLessThan(1);
    // A press on an empty part of the board gives the board the keyboard, and the letters work.
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    await page.mouse.click(box.x + 8, box.y + box.height - 8);
    expect(await page.evaluate(() => document.activeElement?.classList.contains("world"))).toBe(true);
    await page.keyboard.press("d");
    expect(await theme(), "D on the board").toBe("dark");
    // With a modifier held a letter is the browser's or the system's.
    for (const chord of ["Control+d", "Alt+d", "Meta+d", "Control+f"]) {
      await page.keyboard.press(chord);
    }
    expect(await theme(), "D with a modifier").toBe("dark");
    // A press on a tool keeps the focus the press gave it; the letters still work there.
    await page.getByRole("button", { name: "Fit", exact: true }).click();
    await expect(page.getByRole("button", { name: "Fit", exact: true })).toBeFocused();
    await page.keyboard.press("d");
    expect(await theme(), "D on a tool").toBe("light");
  });

  // R threw every position the person gave a piece away, saved at once, with no way back (2026-11-18). An act is undone
  // by repeating it, as a second click releases a pin.
  test("a reset keeps what it discarded until a piece is next moved, and the same control and key put it back", async ({ page }) => {
    await openWorldMap(page);
    const more = page.getByRole("button", { name: "More board options", exact: true });
    const reset = page.getByRole("menuitemcheckbox", { name: "Reset layout", exact: true });
    const openMore = async (): Promise<void> => {
      if (await more.getAttribute("aria-expanded") !== "true") await more.click();
      await expect(reset).toBeVisible();
    };
    const at = (name: string): Promise<[number, number]> => page.evaluate((piece) => window.__worldMap!.state().positions[piece], name);
    const rest = await at("live-documentation");
    await openMore();
    await expect(reset, "nothing moved, nothing to put back").toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.__worldMap!.move("live-documentation", 12.5, 9));
    await openMore();
    await reset.click();
    expect(await at("live-documentation"), "reset").toEqual(rest);
    await openMore();
    await expect(reset).toHaveAttribute("aria-checked", "true");
    await expect(reset).toHaveAttribute("title", "Put things back where you had them (R)");
    await reset.click();
    expect(await at("live-documentation"), "put back").toEqual([12.5, 9]);
    await openMore();
    await expect(reset).toHaveAttribute("aria-checked", "false");
    await expect(reset).toHaveAttribute("title", "Reset layout (R)");
    await page.keyboard.press("Escape");
    // The key does the same, from the board.
    await page.keyboard.press("r");
    expect(await at("live-documentation")).toEqual(rest);
    await page.keyboard.press("r");
    expect(await at("live-documentation")).toEqual([12.5, 9]);
    // Put back is what the page keeps.
    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    expect(await at("live-documentation")).toEqual([12.5, 9]);
    // Once a piece is moved after a reset, what the reset discarded is gone, and the control resets again.
    await page.evaluate(() => window.__worldMap!.instant(true));
    await openMore();
    await reset.click();
    await openMore();
    await expect(reset).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("browser"));
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 60, sy + 30, { steps: 6 });
    await page.mouse.up();
    await openMore();
    await expect(reset).toHaveAttribute("aria-checked", "false");
    await reset.click();
    expect(await at("live-documentation"), "the second reset resets; the first one's positions are gone").toEqual(rest);
  });

  // WCAG 2.2, 2.3.3 Animation from Interactions: the product honours reduced motion everywhere but the World Map's camera.
  test("under reduced motion the camera arrives at once: a turn, looking down and the walkthrough", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?view=world");
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    // The tests' handle that makes every change instant is left off: the person's setting alone must do it.
    const afterOneFrame = (act: string): Promise<{ theta: number; phi: number }> => page.evaluate(async (name) => {
      document.querySelector<HTMLButtonElement>(`#view-world .world-tools [data-act="${name}"]`)!.click();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const { theta, phi } = window.__worldMap!.state();
      return { theta, phi };
    }, act);
    expect((await afterOneFrame("rotr")).theta, "a quarter turn").toBeCloseTo(Math.PI / 2, 6);
    expect((await afterOneFrame("tilt")).phi, "straight down").toBeCloseTo(Math.PI / 2, 6);
    await afterOneFrame("tilt");
    const tour = await page.evaluate(async () => {
      const before = window.__worldMap!.state().theta;
      void window.__worldMap!.tour(4);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return { before, after: window.__worldMap!.state().theta };
    });
    expect(tour.after, "the walkthrough's turn of 35 degrees").toBeCloseTo(tour.before - (35 * Math.PI) / 180, 6);
  });

  // WCAG 2.2, 4.1.2 Name, Role, Value: the help button did not say whether the help was open.
  test("the help button says whether the help is open and which panel it opens", async ({ page }) => {
    await openWorldMap(page);
    const button = page.getByRole("button", { name: "Help", exact: true });
    const panel = page.locator("#view-world .world-help");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    const controls = await button.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    expect(await panel.getAttribute("id")).toBe(controls);
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();
  });

  // WCAG 2.2, 4.1.3 Status Messages: next and back keep the keyboard where it is, so the new step went unsaid.
  test("the walkthrough says each step in the World Map's own status region", async ({ page }) => {
    await openWorldMap(page);
    const status = page.locator("#view-world .world [role='status']");
    await expect(status).toHaveCount(1);
    await page.evaluate(() => window.__worldMap!.tour(0));
    await expect(status).toHaveText(/^Step 1 of 5\. Each piece on the board/u);
    await page.locator('#view-world .world-tour [data-tour="next"]').click();
    await expect(status).toHaveText(/^Step 2 of 5\. A wire shows a connection/u);
    await page.locator('#view-world .world-tour [data-tour="done"]').click();
    await expect(status).toHaveText("");
  });

  // WAI-ARIA Authoring Practices, Toolbar: one Tab stop, the arrows inside. Nine stops were nine presses of Tab for
  // nothing (the design system's check, 2026-11-18).
  test("the toolbar is one Tab stop, and the arrows, Home and End move between its tools", async ({ page }) => {
    await openWorldMap(page);
    const names = await page.locator("#view-world .world-tools button").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
    expect(names).toHaveLength(8);
    const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? null);
    const stops = await page.locator("#view-world .world-tools button[tabindex='0']").count();
    expect(stops, "one tool is the toolbar's stop").toBe(1);
    await page.locator("#view-world .world-tools button").first().focus();
    await page.keyboard.press("Tab");
    expect(await focused(), "Tab leaves the toolbar").toBe("Help");
    await page.keyboard.press("Shift+Tab");
    expect(await focused()).toBe(names[0]);
    await page.keyboard.press("ArrowRight");
    expect(await focused()).toBe(names[1]);
    await page.keyboard.press("End");
    expect(await focused()).toBe(names[7]);
    await page.keyboard.press("ArrowRight");
    expect(await focused(), "wraps").toBe(names[0]);
    await page.keyboard.press("ArrowLeft");
    expect(await focused()).toBe(names[7]);
    await page.keyboard.press("Home");
    expect(await focused()).toBe(names[0]);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    // The tool last on is the stop: Tab out and back returns to it.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    expect(await focused()).toBe(names[2]);
  });

  // The walkthrough's last step shows orbit, and "done" used to leave the board turned (2026-11-12).
  test("the walkthrough ends where it began", async ({ page }) => {
    await openWorldMap(page);
    const before = await page.evaluate(() => window.__worldMap!.state());
    await page.evaluate(() => window.__worldMap!.tour(4));
    const during = await page.evaluate(() => window.__worldMap!.state());
    expect(during.theta, "the last step turns the board").not.toBeCloseTo(before.theta, 3);
    await page.locator('#view-world .world-tour [data-tour="done"]').click();
    await expect.poll(() => page.evaluate(() => window.__worldMap!.state().theta)).toBeCloseTo(before.theta, 6);
    const after = await page.evaluate(() => window.__worldMap!.state());
    expect(after.phi).toBeCloseTo(before.phi, 6);
    expect(after.k).toBeCloseTo(before.k, 6);
    expect(after.under).toBe(before.under);
    expect(after.pinned).toBeNull();
  });

  // For the first half second the main area stood empty, the only sign an 11 px "Loading..." in the sidebar (2026-11-12).
  test("while the bundle loads, the main area shows a wordless sign, gone once the map is drawn", async ({ page }) => {
    await page.route("**/explorer-data.json", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.continue();
    });
    await page.goto("/?view=world");
    const sign = page.locator("#views > #explorer-loading");
    await expect(sign).toBeVisible();
    await expect(sign).toHaveAttribute("role", "status");
    await expect(sign).toHaveAccessibleName("Loading");
    expect((await sign.textContent())?.trim()).toBe("");
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    await expect(sign).toHaveCount(0);
  });

  test("a name in the pinned panel pins the thing it names, an empty click dismisses only the panel, and Escape lets go", async ({ page }) => {
    await openWorldMap(page, "/samples/estate/");
    await page.evaluate(() => window.__worldMap!.pin("piece", "gateway"));
    const evidence = page.locator("#view-world .world-evidence");
    await evidence.locator("a[data-pin-id='contracts']").first().click();
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toEqual({ kind: "piece", id: "contracts" });
    await expect(evidence).toContainText("Used by");
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    await page.mouse.click(box.x + 8, box.y + box.height - 8);
    const dismissed = await page.evaluate(() => window.__worldMap!.state());
    expect(dismissed.pinned).toBeNull();
    expect(dismissed.pins).toEqual([{ kind: "piece", id: "gateway" }, { kind: "piece", id: "contracts" }]);
    await expect(evidence).toBeHidden();
    await page.keyboard.press("Escape");
    const cleared = await page.evaluate(() => window.__worldMap!.state());
    expect(cleared.pinned).toBeNull();
    expect(cleared.pins).toEqual([]);
  });

  test("orbits the way the force graph does: drag right and the camera turns left, drag down and it rises", async ({ page }) => {
    await openWorldMap(page);
    const before = await page.evaluate(() => window.__worldMap!.state());
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(cx + 60, cy + 60, { steps: 4 });
    await page.mouse.up({ button: "right" });
    const after = await page.evaluate(() => window.__worldMap!.state());
    expect(after.theta).toBeLessThan(before.theta);
    expect(after.phi).toBeGreaterThan(before.phi);
  });

  // The owner (2026-11-13): "Using the button which takes you to the top-level view takes you to a skewed/oddly-rotated
  // top-down view if you have already performed any amount of rotation beyond what the scene starts with".
  test("looking straight down after a free turn squares the board to the screen, and looking up goes back to the turn", async ({ page }) => {
    await openWorldMap(page);
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(cx + 110, cy + 40, { steps: 5 });
    await page.mouse.up({ button: "right" });
    const turned = await page.evaluate(() => window.__worldMap!.state());
    const quarter = Math.PI / 2;
    expect(Math.abs(turned.theta / quarter - Math.round(turned.theta / quarter)), "a free turn, not a quarter").toBeGreaterThan(0.1);
    const down = page.getByRole("button", { name: "Look straight down" });
    await down.click();
    await expect(down).toHaveAttribute("aria-pressed", "true");
    await expectSquared(page);
    await down.click();
    await expect(down).toHaveAttribute("aria-pressed", "false");
    const back = await page.evaluate(() => window.__worldMap!.state());
    expect(back.theta, "back to the turn it looked down from").toBeCloseTo(turned.theta, 6);
    expect(back.phi).toBeCloseTo(turned.phi, 6);
  });

  test("from a quarter turn, looking straight down and up again goes where it always went", async ({ page }) => {
    await openWorldMap(page);
    await page.evaluate(() => window.__worldMap!.rotate(1));
    await page.evaluate(() => window.__worldMap!.tilt());
    const down = await page.evaluate(() => window.__worldMap!.state());
    expect(down.theta).toBeCloseTo(Math.PI / 4, 9);
    expect(down.phi).toBeCloseTo(Math.PI / 2, 9);
    // A quarter turn above keeps the board squared, and the way up then goes on an eighth turn to the resting elevation.
    await page.evaluate(() => window.__worldMap!.rotate(-1));
    expect((await page.evaluate(() => window.__worldMap!.state())).theta).toBeCloseTo(-Math.PI / 4, 9);
    await page.evaluate(() => window.__worldMap!.tilt());
    const up = await page.evaluate(() => window.__worldMap!.state());
    expect(up.theta).toBeCloseTo(0, 9);
    expect(up.phi).toBeCloseTo(Math.PI / 6, 9);
  });

  test("dragged to straight above at another angle, the tool shows unpressed and squares the board where it stands", async ({ page }) => {
    await openWorldMap(page);
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy - 130);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(cx + 110, cy + 130, { steps: 6 });
    await page.mouse.up({ button: "right" });
    const dragged = await page.evaluate(() => window.__worldMap!.state());
    expect(dragged.phi, "straight above").toBeCloseTo(Math.PI / 2, 9);
    const down = page.getByRole("button", { name: "Look straight down" });
    await expect(down, "above, but askew").toHaveAttribute("aria-pressed", "false");
    await down.click();
    await expect(down).toHaveAttribute("aria-pressed", "true");
    const squared = await page.evaluate(() => window.__worldMap!.state());
    expect(squared.phi).toBeCloseTo(Math.PI / 2, 9);
    expect(Math.abs(squared.theta - dragged.theta), "the least turn").toBeLessThanOrEqual(Math.PI / 4 + 1e-9);
    await expectSquared(page);
    // Pressed again it looks up, on an eighth turn to the resting elevation, rather than back to the askew view above.
    await down.click();
    await expect(down).toHaveAttribute("aria-pressed", "false");
    const up = await page.evaluate(() => window.__worldMap!.state());
    expect(up.phi).toBeCloseTo(Math.PI / 6, 9);
    expect(up.theta).toBeCloseTo(squared.theta + Math.PI / 4, 9);
  });

  // The owner (2026-11-13): "Right click-and-drag-based rotation is EXTREMELY slow". Each pointer move drew the whole
  // board and settled every label by measuring it at each place it might go, the page laid out again for each
  // measurement: about forty-five layouts a move on this board.
  test("a turn by drag draws the board once a frame however many pointer moves arrive in it, and has caught up by then", async ({ page }) => {
    await openWorldMap(page);
    const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: "right" });
    const before = await page.evaluate(() => window.__worldMap!.state().theta);
    const drawn = await page.evaluate(async ([x, y]) => {
      const svg = document.querySelector("#view-world svg.world-svg")!;
      const removals = (records: MutationRecord[]): number => records.filter((record) => record.removedNodes.length > 0).length;
      let draws = 0;
      const observer = new MutationObserver((records) => { draws += removals(records); });
      observer.observe(svg.querySelector(".w-layer-blocks")!, { childList: true });
      const frame = (): Promise<number> => new Promise((resolve) => requestAnimationFrame(resolve));
      await frame();
      // Six moves between two frames, as a browser may deliver them while the page is busy.
      for (let i = 1; i <= 6; i += 1) {
        svg.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "mouse", clientX: x + 15 * i, clientY: y, buttons: 2 }));
      }
      await frame();
      await frame();
      draws += removals(observer.takeRecords());
      observer.disconnect();
      return { draws, bench: svg.querySelector("polygon.w-bench")!.getAttribute("points") };
    }, [cx, cy]);
    expect(drawn.draws, "whole drawings for six moves in one frame").toBe(1);
    const turned = await page.evaluate(() => window.__worldMap!.state().theta);
    expect(turned).toBeCloseTo(before - 90 * 0.006, 9);
    await page.mouse.up({ button: "right" });
    // Nothing was left to draw when the pointer let go: the frame had drawn the last move.
    expect(await page.locator("#view-world polygon.w-bench").getAttribute("points")).toBe(drawn.bench);
  });

  for (const board of [{ name: "this repository's board", address: "/?view=world" }, { name: "the estate", address: "/samples/estate/index.html?view=world" }]) {
    test(`on ${board.name}, turning, panning and zooming lay the page out at most twice a move, not once a label`, async ({ page }) => {
      await page.goto(board.address);
      await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
      await page.evaluate(() => {
        window.__worldMap!.instant(true);
        window.localStorage.clear();
        window.__worldMap!.reset();
      });
      const box = (await page.locator("#view-world svg.world-svg").boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Performance.enable");
      const layouts = async (): Promise<number> => (await cdp.send("Performance.getMetrics")).metrics.find((metric) => metric.name === "LayoutCount")!.value;
      const frames = (): Promise<unknown> => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      // A transition that ends, the view's entrance or a piece's fading when the hover changes, ends in a change of style
      // that lays the page out once on its own clock (traced 2026-11-13). Each count begins when every animation that
      // ends has ended, leaving the wires' endless flowing dashes, which lay nothing out.
      const settled = (): Promise<unknown> => page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running" || animation.effect?.getTiming().iterations === Infinity));
      // Only the moves are counted: the pointer is pressed or in place first, and lets go after.
      const counted = async (start: () => Promise<void>, move: (i: number) => Promise<void>, end: () => Promise<void>): Promise<number> => {
        await start();
        await settled();
        await frames();
        const before = await layouts();
        for (let i = 1; i <= moves; i += 1) {
          await move(i);
        }
        await frames();
        const count = (await layouts()) - before;
        await end();
        return count;
      };
      const moves = 20;
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const corner = { x: box.x + 12, y: box.y + box.height - 12 };
      const turning = await counted(
        async () => { await page.mouse.move(middle.x, middle.y); await page.mouse.down({ button: "right" }); },
        (i) => page.mouse.move(middle.x + 10 * i, middle.y + 1.5 * i),
        () => page.mouse.up({ button: "right" }));
      const panning = await counted(
        async () => { await page.mouse.move(corner.x, corner.y); await page.mouse.down(); },
        (i) => page.mouse.move(corner.x + 10 * i, corner.y - 1.5 * i),
        () => page.mouse.up());
      const zooming = await counted(
        () => page.mouse.move(box.x + 30, box.y + 30),
        (i) => page.mouse.wheel(0, i <= moves / 2 ? 40 : -40),
        async () => undefined);
      // A move is laid out at most twice: once when every label is read where it rests, in one batch, and once when the
      // frame is drawn. Before 2026-11-13 a turn's move was laid out about forty-five times on this repository's board.
      for (const [gesture, count] of [["turning", turning], ["panning", panning], ["zooming", zooming]] as const) {
        expect(count / moves, `${gesture}: ${count} layouts for ${moves} moves`).toBeLessThanOrEqual(2);
      }
    });
  }

  test("keeps a moved thing where it was put and writes it into the board text", async ({ page }) => {
    await openWorldMap(page);
    const before = await page.evaluate(() => window.__worldMap!.state().positions["live-documentation"]);
    await page.evaluate(() => window.__worldMap!.move("live-documentation", 12.5, 9));
    const after = await page.evaluate(() => window.__worldMap!.state().positions["live-documentation"]);
    expect(after).toEqual([12.5, 9]);
    expect(after).not.toEqual(before);
    const text = await page.evaluate(() => window.__worldMap!.boardText());
    expect(text).toContain("- `live-documentation` at 12.5, 9");
    expect(text).toContain("## Layout");
    await page.reload();
    await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
    expect(await page.evaluate(() => window.__worldMap!.state().positions["live-documentation"])).toEqual([12.5, 9]);
  });

  test("turns and looks down without anything on the board changing size", async ({ page }) => {
    await openWorldMap(page);
    const k0 = await page.evaluate(() => window.__worldMap!.state().k);
    await page.evaluate(() => window.__worldMap!.rotate(1));
    const turned = await page.evaluate(() => window.__worldMap!.state());
    expect(turned.theta).toBeCloseTo(Math.PI / 2, 5);
    expect(turned.k).toBeCloseTo(k0, 5);
    await page.evaluate(() => window.__worldMap!.tilt());
    const down = await page.evaluate(() => window.__worldMap!.state());
    expect(down.phi).toBeCloseTo(Math.PI / 2, 5);
    const fontSize = await page.locator("#view-world text.w-zone").first().evaluate((node) => getComputedStyle(node).fontSize);
    expect(fontSize).toBe("12px");
  });

  test("opens a thing from its pinned panel into the Local Map, focused on its folder, and navigation leads back to the board", async ({ page }) => {
    await openWorldMap(page, "/samples/estate/");
    await page.evaluate(() => window.__worldMap!.pin("piece", "gateway"));
    await page.locator("#view-world .world-evidence a[data-open='gateway']").click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expectPlace(page, "map");
    await expect(page.locator('#view-map .local-directory-label[data-directory="Gateway"]')).toHaveCount(1);
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 folder");
    await goToWorldMap(page);
    await expect(page.locator("#view-world.active")).toHaveCount(1);
    expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
  });

  test("fast repeated inward wheel ticks zoom the board without leaving World Map", async ({ page }) => {
    await openWorldMap(page, "/samples/estate/");
    const lid = await page.evaluate(() => window.__worldMap!.lidCorners("gateway"));
    const sx = lid.reduce((sum, p) => sum + p[0], 0) / 4;
    const sy = lid.reduce((sum, p) => sum + p[1], 0) / 4;
    const kBefore = await page.evaluate(() => window.__worldMap!.state().k);
    await page.mouse.move(sx, sy);
    for (let i = 0; i < 30; i += 1) {
      await page.mouse.wheel(0, -120);
    }
    await expect(page.locator("#view-world.active")).toHaveCount(1);
    await expect(page.locator("#view-map.active")).toHaveCount(0);
    const kAfter = await page.evaluate(() => window.__worldMap!.state().k);
    expect(kAfter).toBeGreaterThan(kBefore * 2);
  });

  test("a double-click opens a thing too", async ({ page }) => {
    await openWorldMap(page, "/samples/estate/");
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway"));
    await page.mouse.dblclick(sx, sy);
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expect(page.locator('#view-map .local-directory-label[data-directory="Gateway"]')).toContainText("Gateway");
  });

  test("drags a thing with the pointer", async ({ page }) => {
    await openWorldMap(page);
    const [sx, sy] = await page.evaluate(() => window.__worldMap!.screenPointOf("browser"));
    const before = await page.evaluate(() => window.__worldMap!.state().positions.browser);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 60, sy + 30, { steps: 6 });
    await page.mouse.up();
    const after = await page.evaluate(() => window.__worldMap!.state().positions.browser);
    expect(after).not.toEqual(before);
  });

  test("lists every serving file on an ambiguous duplicate-route door without duplicating the wall port or guessing alphabetically", async ({ page }) => {
    const primaryPath = "Gateway/Controllers/PaymentsController.cs";
    const alternatePath = "Gateway/Controllers/AlternatePaymentsController.cs";
    await page.route("**/explorer-data.json", async (route) => {
      const response = await route.fetch();
      const data = await response.json() as {
        graph: {
          files: Record<string, {
            codePath: string;
            symbols: Array<{ name: string; slug: string; kind: string; openings?: Array<{ kind: string; name: string }> }>;
            edges: Array<{ kind: string; label: string; to?: string; toSymbol?: string; basis?: string }>;
            outbound: string[];
            inbound: string[];
          }>;
        };
      };
      const primary = data.graph.files[primaryPath];
      const alternate = structuredClone(primary);
      alternate.codePath = alternatePath;
      alternate.symbols = primary.symbols
        .filter((sym) => sym.openings?.some((o) => o.name === "POST api/payments"))
        .map((sym) => ({ ...sym, name: "AlternatePost", slug: "symbol-alternatepost" }));
      alternate.inbound = ["Portal/Services/GatewayClient.cs"];
      data.graph.files[alternatePath] = alternate;

      const caller = data.graph.files["Portal/Services/GatewayClient.cs"];
      caller.edges.push({
        kind: "import",
        label: "AlternatePaymentsController.POST api/payments",
        to: alternatePath,
        toSymbol: "symbol-alternatepost",
        basis: "contract"
      });
      if (!caller.outbound.includes(alternatePath)) {
        caller.outbound.push(alternatePath);
      }
      await route.fulfill({ response, json: data });
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await openWorldMap(page, "/samples/estate/");

    const doorKeys = await page.evaluate(() =>
      Array.from(document.querySelectorAll<Element>("#view-world [data-door]"))
        .map((el) => el.getAttribute("data-door") ?? "")
        .filter((key) => key.startsWith("offers:gateway:") && key.includes("POST api/payments"))
    );
    expect(doorKeys, "one wall port on gateway for POST api/payments").toHaveLength(1);

    await page.evaluate((key) => window.__worldMap!.pin("door", key), doorKeys[0]);
    const panel = page.locator("#view-world .world-evidence");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("POST api/payments");
    await expect(panel).toContainText("AlternatePost");
    await expect(panel).toContainText("Post");
    await expect(panel).toContainText(alternatePath);
    await expect(panel).toContainText(primaryPath);
    await expect(panel).not.toContainText("1 of these");
    await expect(panel.locator("a[data-open-door]")).toHaveCount(0);

    const symbolLinks = panel.locator("a[data-open-served-file]");
    await expect(symbolLinks).toHaveCount(2);
    await panel.locator(`a[data-open-served-file="${alternatePath}"]`).click();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expect(page.locator("#view-map")).toContainText("AlternatePaymentsController.cs");
  });
});
