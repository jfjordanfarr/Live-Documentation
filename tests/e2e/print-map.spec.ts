/** The current map reaches the browser's printer without moving the picture underneath it. */
import { expect, test, type Page } from "@playwright/test";

import { linkCode } from "./link-state";
import { goToWorldMap } from "./shell-nav";
import { localMapStill } from "./still-picture";

const client = "Portal/Services/GatewayClient.cs";
const printer = (page: Page) => page.getByRole("button", { name: "Export to PDF" });

async function openMap(page: Page, selectedNodeId = client, pinned = false): Promise<void> {
  const snapshot = linkCode({
    subject: selectedNodeId,
    descriptions: selectedNodeId !== client,
    held: [...(pinned ? [selectedNodeId] : [])]
  });
  await page.goto("/samples/estate/?s=" + snapshot);
  await expect(printer(page)).toBeVisible();
  await fit(page);
}

async function fit(page: Page): Promise<void> {
  await localMapStill(page);
  await page.getByRole("button", { name: "Fit current scope" }).click();
  await localMapStill(page);
}

const place = (page: Page) => page.evaluate(() => ({
  url: location.href, entries: history.length, focus: document.activeElement?.id,
  palette: document.documentElement.dataset.ground,
  cards: [...document.querySelectorAll("#map-container .node-card")].map(card => card.getBoundingClientRect().toJSON())
}));

// Read the output the print menu receives before the browser lays out the physical page.
const sheets = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new Event("beforeprint"));
  const result = Array.from(document.querySelectorAll("#map-print > div > svg"), svg => ({
    labels: Array.from(svg.querySelectorAll("text"), text => text.textContent),
    paths: Array.from(svg.querySelectorAll("path"), path => path.getAttribute("d"))
  }));
  window.dispatchEvent(new Event("afterprint"));
  return result;
});

test("the print menu keeps the two controllers, real routes, Mirror and hidden connections distinct", async ({ page }) => {
  await openMap(page);
  const original = await sheets(page);
  const labels = original.flatMap(sheet => sheet.labels), paths = original.flatMap(sheet => sheet.paths);
  expect(labels.filter(label => label === "PaymentsController.cs")).toHaveLength(2);
  expect(labels).toEqual(expect.arrayContaining(["GatewayClient.cs", "GatewayClient (class)", "POST api/payments", "GET api/payments/{paymentId}", "NOTES"]));
  expect(labels.indexOf("Offers")).toBeLessThan(labels.indexOf("Uses"));
  // A bundle adds one stroke underneath several files' wires. It has no endpoints of its own.
  const wires = () => page.locator("#map-connections .connection-path:not(.bundle-run)")
    .evaluateAll(wires => wires.map(w => w.getAttribute("d")));
  // A line joins two names; what is left undrawn is counted by the files it would join.
  const joined = async () => new Set(await page.locator("#map-connections .connection-path:not(.bundle-run)")
    .evaluateAll(wires => wires.map(w => `${(w as SVGElement).dataset.sourceId} ${(w as SVGElement).dataset.targetId}`))).size;
  const own = await wires(), pairs = await joined();
  expect(own, "one line for each two names that are joined").toHaveLength(8);
  expect(paths).toEqual(expect.arrayContaining(own));
  // What the screen leaves undrawn among the files it shows, the paper says too.
  const unshown = Number(await page.locator("#map-connections").getAttribute("data-unshown-connections"));
  expect(unshown).toBeGreaterThan(0);
  expect(labels).toContainEqual(expect.stringMatching(new RegExp(`\\b${unshown} hidden connections?\\b`, "u")));

  await page.getByRole("button", { name: "Mirror the map", exact: true }).click();
  await fit(page);
  const mirror = { labels: (await sheets(page)).flatMap(sheet => sheet.labels) };
  expect(mirror.labels.indexOf("Uses")).toBeLessThan(mirror.labels.indexOf("Offers"));
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await fit(page);
  const whole = await sheets(page), every = await wires();
  expect(every.length).toBeGreaterThan(own.length);
  expect(await joined(), "every connection among the files shown").toBe(pairs + unshown);
  expect(whole.flatMap(sheet => sheet.paths)).toEqual(expect.arrayContaining(every));
  expect(whole.flatMap(sheet => sheet.labels).join(" ")).not.toContain("hidden connection");
  // An opened folder draws none of its connections, and its sheet says how many it leaves out.
  await page.goto("/samples/estate/?s=" + linkCode({ start: "cards", held: ["PaymentService/", "Hub/"], connections: false }));
  await fit(page);
  const [quiet] = await sheets(page);
  expect(await wires()).toEqual([]);
  expect(quiet.labels).toContain("Connections hidden");
  expect(quiet.labels).toContainEqual(expect.stringContaining("4 hidden connections"));
  await expect(page.locator("#map-print")).toHaveCount(0);
});

test("the button opens Print and the search shortcut remains available after closing it", async ({ page }) => {
  await openMap(page);
  // The headless browser has no desktop dialog. Stand in for the print request only.
  await page.evaluate(() => {
    window.print = () => {
      window.dispatchEvent(new Event("beforeprint"));
      const title = document.querySelector("#map-print text:nth-of-type(2)")?.textContent;
      document.body.dataset.printed = title ?? "";
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  await printer(page).focus();
  const before = await place(page);
  await printer(page).press("Enter");
  const notice = page.locator("#print-map-notice");
  await expect(notice).toBeVisible();
  await expect(notice.getByLabel("Size")).toBeVisible();
  await expect(notice.getByLabel("Color")).toBeVisible();
  await expect(notice.locator("button.primary")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-printed", "GatewayClient.cs");
  await expect(page.locator("#map-print")).toHaveCount(0);
  expect(await place(page)).toEqual(before);
  for (const shortcut of ["Control+k", "Meta+k", "/"]) {
    await printer(page).focus();
    await page.keyboard.press(shortcut);
    await expect(page.locator("#search-subject")).toBeFocused();
  }
  // Ctrl+P stays free for native browser Print rather than jumping into search.
  await printer(page).focus();
  await page.evaluate(() => {
    window.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") event.preventDefault();
    }, { once: true });
  });
  await page.keyboard.press("Control+p");
  await expect(page.locator("#search-subject")).not.toBeFocused();
  await goToWorldMap(page);
  await expect(printer(page)).toBeVisible();
  const worldSheets = await sheets(page);
  expect(worldSheets.length).toBe(1);
});

test("the printed board says how many connections were hidden when it was printed", async ({ page }) => {
  await page.goto("/samples/estate/");
  await goToWorldMap(page);
  const toggle = page.locator("#view-world .world-tools").getByRole("button", { name: "Show connections", exact: true });
  await expect(toggle).toHaveAttribute("aria-description", /^\d+ connections hidden on this board/u);
  const count = (await toggle.getAttribute("aria-description"))!.split(" on this board")[0];
  expect((await sheets(page))[0].labels).toContain("Live Documentation · " + count);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const [connected] = await sheets(page);
  expect(connected.labels).toContain("Live Documentation");
  expect(connected.labels.join(" ")).not.toContain("connections hidden");
});

test("World Map print keeps literal labels and links gradients to the printed drawing", async ({ page }) => {
  await page.goto("/samples/estate/");
  await goToWorldMap(page);
  await page.waitForFunction(() => window.__worldMap?.ready);
  const copies = await page.evaluate(() => {
    const live = document.querySelector<SVGSVGElement>("#view-world .world-svg")!;
    const parse = (xml: string) => new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
    // A board label can look exactly like SVG markup. The last ID also rules out the usual prefix.
    live.append(document.importNode(parse(`<g xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
        class="print-example" data-pin-id="grad1" data-id="url(#grad1)">
      <defs><linearGradient id="grad1"/><linearGradient id="grad10"/><path id="world-print-grad1"/></defs>
      <text>id="Sales" href="#grad1" url(#grad1)</text>
      <path stroke="url(&quot;#grad1&quot;)" fill="url(&apos;#grad10&apos;)"/>
      <use href="#world-print-grad1" xlink:href="#world-print-grad1"/>
    </g>`), true));
    const read = (svg: Element) => {
      const group = svg.querySelector(".print-example")!;
      const paint = group.querySelector("path[stroke]")!;
      const link = group.querySelector("use")!;
      return {
        label: group.querySelector("text")!.textContent,
        pin: group.getAttribute("data-pin-id"), data: group.getAttribute("data-id"),
        ids: Array.from(group.querySelectorAll("[id]"), el => el.id),
        stroke: paint.getAttribute("stroke"), fill: paint.getAttribute("fill"),
        href: link.getAttribute("href"), xlink: link.getAttributeNS("http://www.w3.org/1999/xlink", "href")
      };
    };
    const standalone = read(parse(window.__worldMap!.exportSvgForPrint()!.svg));
    window.dispatchEvent(new Event("beforeprint"));
    const printed = read(document.querySelector("#map-print .world-print-svg")!);
    window.dispatchEvent(new Event("afterprint"));
    return { live: read(live), standalone, printed };
  });
  const values = (prefix: string) => ({
    label: 'id="Sales" href="#grad1" url(#grad1)', pin: "grad1", data: "url(#grad1)",
    ids: [prefix + "grad1", prefix + "grad10", prefix + "world-print-grad1"],
    stroke: `url("#${prefix}grad1")`, fill: `url('#${prefix}grad10')`,
    href: `#${prefix}world-print-grad1`, xlink: `#${prefix}world-print-grad1`
  });
  expect(copies.live).toEqual(values(""));
  expect(copies.standalone).toEqual(values("world-print-1-"));
  expect(copies.printed).toEqual(copies.standalone);
});

test("a larger map of opened folders reports the sheet count and prints without folding navigation", async ({ page }) => {
  // Open multiple Estate folders with descriptions so the map genuinely spans more than one tiled sheet.
  await page.goto("/samples/estate/?s=" + linkCode({
    start: "cards",
    descriptions: true,
    held: ["Gateway/", "Gateway/Controllers/", "Gateway/Wcf/", "PaymentService/", "PaymentService/Data/", "Hub/", "Contracts/"]
  }));
  await expect(printer(page)).toBeVisible();
  await fit(page);
  const printed = await sheets(page);
  expect(printed.length).toBeGreaterThan(1);
  // Multi-sheet confirmation uses an inline non-blocking popover instead of window.confirm.
  let sawNativeDialog = false;
  page.on("dialog", dialog => {
    sawNativeDialog = true;
    void dialog.dismiss();
  });
  await printer(page).click();
  const notice = page.locator("#print-map-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute("role", "dialog");
  await expect(notice).toContainText(`${printed.length} sheets`);
  await expect(notice.getByRole("button", { name: `Export ${printed.length} sheets`, exact: true })).toBeVisible();
  await notice.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(notice).toHaveCount(0);
  expect(sawNativeDialog).toBe(false);
  const before = await place(page);
  // Exercise Chromium's real change of media and page size. A second, blank page after each sheet
  // or an accidentally portrait page would escape the SVG checks above.
  const pdf = await page.pdf({ format: "Letter", preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/MediaBox\s*\[0 0 792 612\]/gu)).toHaveLength(printed.length);
  await localMapStill(page);
  expect(await place(page)).toEqual(before);
  await expect(page.locator("#map-print")).toHaveCount(0);
});

test("Share and Print stay beside the destination on a narrow pinned map", async ({ page }) => {
  await openMap(page, client, true);
  for (const width of [1080, 900, 800, 512, 390, 320]) {
    await page.setViewportSize({ width, height: 780 });
    const box = (selector: string) => page.locator(selector).boundingBox();
    const destination = (await box("#search-destination"))!;
    const subject = (await box("#search-subject"))!;
    if (width >= 820) expect(destination.y).toBeCloseTo(subject.y, 0);
    else expect(destination.y).toBeGreaterThanOrEqual(subject.y + subject.height);
    const share = (await box("#share-view-btn"))!;
    const print = (await printer(page).boundingBox())!;
    expect(Math.abs(print.y - destination.y)).toBeLessThan(6);
    expect(share.x).toBeGreaterThanOrEqual(destination.x + destination.width);
    expect(print.x).toBeGreaterThanOrEqual(share.x + share.width);
    expect(print.x + print.width).toBeLessThan(width);
  }
});

test("closed folders keep their dashed connections across sheets", async ({ page }) => {
  const snapshot = linkCode({
    start: "cards",
    held: ["."],
    connections: true
  });
  await page.goto("/samples/estate/?s=" + snapshot);
  await expect(page.locator(".local-directory-closed").first()).toBeVisible();
  await fit(page);
  const conduits = await page.locator("#map-connections .directory-conduit").evaluateAll(paths =>
    paths.map(path => path.getAttribute("d")));
  expect(conduits.length).toBeGreaterThan(0);
  const printed = await sheets(page);
  const labels = printed.flatMap(s => s.labels);
  expect(labels).toEqual(expect.arrayContaining(["Gateway", "Portal", "Database"]));
  expect(labels.some(label => label?.includes("6 folders"))).toBe(true);
  expect(printed.flatMap(s => s.paths)).toEqual(expect.arrayContaining(conduits));
});

test("the arrival notice leaves the entire paper selector operable", async ({ page }) => {
  const code = linkCode({ subject: client, scan: "00000000" });
  await page.goto("/samples/estate/?s=" + code);
  await expect(page.locator("#arrival-bar")).toContainText("Different scan");
  await localMapStill(page);
  await printer(page).click();
  const size = page.locator("#print-map-notice").getByLabel("Size");
  await expect(size).toBeVisible();
  expect(await size.evaluate(select => {
    const { left, right, top, bottom } = select.getBoundingClientRect();
    return [top + 2, (top + bottom) / 2, bottom - 2].every(y =>
      select.contains(document.elementFromPoint((left + right) / 2, y)));
  })).toBe(true);
});

/** The references of the sheets to each other, "from, way, to and wire", as the sheet a wire leaves says them and as the one it enters does. */
function pageReferences(pages: Awaited<ReturnType<typeof sheets>>): { outgoing: string[]; incoming: string[]; largestGroup: number } {
  const outgoing: string[] = [], incoming: string[] = [];
  let largestGroup = 0;
  for (const [index, sheet] of pages.entries()) {
    for (const [i, text] of sheet.labels.entries()) {
      const forward = text?.match(/^(R\d+(?:\.\d+)?) ([→↓]) (\d+)$/u);
      const backward = text?.match(/^(\d+) ([←↑]) (R\d+(?:\.\d+)?)$/u);
      if (forward) outgoing.push(`${index + 1} ${forward[2]} ${forward[3]} ${forward[1]}`);
      if (backward) incoming.push(`${backward[1]} ${backward[2] === "←" ? "→" : "↓"} ${index + 1} ${backward[3]}`);
      const shared = text?.match(/^([↑↓]) Sheet (\d+)$/u);
      if (!shared) continue;
      let count = 0;
      for (const route of sheet.labels.slice(i + 1)) {
        if (!route || !/^R\d+(?:\.\d+)?$/u.test(route)) break;
        if (shared[1] === "↓") outgoing.push(`${index + 1} ↓ ${shared[2]} ${route}`);
        else incoming.push(`${shared[2]} ↓ ${index + 1} ${route}`);
        count++;
      }
      expect(count).toBeGreaterThan(1);
      largestGroup = Math.max(count, largestGroup);
    }
  }
  return { outgoing: outgoing.sort(), incoming: incoming.sort(), largestGroup };
}

test("two much-used pins keep their wires, names, folders and matching page references on office paper", async ({ page }) => {
  test.setTimeout(60_000);
  const folder = "packages/explorer/src/client/";
  await page.setViewportSize({ width: 1366, height: 768 });
  const printed = async (...held: string[]) => {
    await page.goto("/?s=" + linkCode({ start: "cards", held, display: { tests: false }, connections: false }));
    await expect(printer(page)).toBeVisible();
    await fit(page);
    const pages = await sheets(page);
    expect(pages.length).toBeGreaterThan(1);
    const references = pageReferences(pages);
    expect(references.outgoing.length).toBeGreaterThan(0);
    expect(references.outgoing).toEqual(references.incoming);
    return { paths: pages.flatMap(p => p.paths), labels: pages.map(p => p.labels), ...references };
  };
  const pins = await printed(folder, folder + "palette.ts", folder + "dom.ts");
  // A file's uses of itself have no route at the scale of the whole map, and a return's is drawn only while pointed at.
  const routes = await page.locator("#map-connections .connection-path:not(.bundle-run, .self-loop, .back-route)")
    .evaluateAll(paths => paths.map(p => p.getAttribute("d")));
  expect(routes.length).toBeGreaterThan(12);
  expect(pins.paths).toEqual(expect.arrayContaining(routes));
  // At schematic scale the on-screen names of the rows are hidden. On paper the ports had blank rows beside them.
  expect(pins.labels.flat()).toEqual(expect.arrayContaining(["palette.ts", "dom.ts", "activePalette", "applyPalette"]));

  // Every closed folder is printed with its name and its count, on two sheets where an edge parts them. On screen a
  // nonbreaking space keeps the number beside its noun.
  await page.goto("/?s=" + linkCode({ start: "cards", held: [folder], display: { tests: false }, connections: false }));
  await fit(page);
  const labels = (await sheets(page)).flatMap(sheet => sheet.labels);
  const folders = await page.locator("#map-container .local-directory-closed").evaluateAll(boxes => boxes.map(box => ({
    name: (box as HTMLElement).dataset.directory!.split("/").pop(),
    count: box.querySelector(".local-directory-closed__count")!.textContent!.trim().replace(/\u00a0/gu, " ").replace(", ", " · ")
  })));
  expect(folders.length).toBeGreaterThan(5);
  // In a narrow box the count of files and that of directories stand on two lines.
  expect(folders.flatMap(({ name, count }) => labels.includes(count) ? [name] : [name, ...count.split(" · ")]).filter(label => !labels.includes(label!))).toEqual([]);
});
