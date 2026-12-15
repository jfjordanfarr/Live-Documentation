/** Start at a real 2D reference on a cold page. Check where keyboard, pointer, tapping and Back lead. */
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const req = createRequire(resolve("package.json"));
const { chromium } = req("playwright");
const load = (path: string) => import(pathToFileURL(resolve(path)).href);
const { browserLaunchOptions } = await load("tests/e2e/browser-launch.ts");
const { localMapStill } = await load("tests/e2e/still-picture.ts");
const { decompressSnapshot, compressSnapshot, DEFAULT_SNAPSHOT } = await load(
  "packages/explorer/src/client/persistence/compressed-url-state.ts",
);
const b = await chromium.launch(browserLaunchOptions());
const out = resolve(process.argv[2] ?? "dist/Daylight/returns") + "/";
const file = pathToFileURL(resolve(process.argv[3] ?? "dist/Daylight/Visit.html")).href;
const record = process.env.WALK === "1";
mkdirSync(out, { recursive: true });
const errors: string[] = [],
  steps: any[] = [];
const gateway = "Gateway/Controllers/PaymentsController.cs",
  client = "Portal/Services/GatewayClient.cs";
const frame = (p: any) => decompressSnapshot(new URL(p.url()).searchParams.get("s") ?? "");
const panel = ".wire-answer.pinned:not([hidden])";
const globe = ".world-reference",
  pin = ".world-evidence.pinned",
  world = "#view-world.active";
const key = (verb: string) =>
  "portal>gateway:" + (verb === "Post" ? "POST api/payments" : "GET api/payments/{paymentId}") + ":contract";
const start = Date.now();
const wire = (verb: string) =>
  '.wire-band:not(.run-band)[data-target-id="' + gateway + '"][aria-label*=": ' + verb + ',"]';
const reach = async (page: any) =>
  page.evaluate(() => {
    const bands = [
      ...document.querySelectorAll<SVGPathElement>(
        '.wire-band:not(.run-band)[data-target-id="Gateway/Controllers/PaymentsController.cs"]',
      ),
    ];
    const view = document.querySelector("#view-map").getBoundingClientRect();
    const sampled = bands.map((band) => {
      const matrix = band.getScreenCTM()!;
      const len = band.getTotalLength(),
        n = Math.ceil(len * Math.hypot(matrix.a, matrix.b));
      return Array.from({ length: n + 1 }, (_, i) =>
        band.getPointAtLength((len * i) / n).matrixTransform(matrix),
      );
    });
    return bands.map((band, i) => {
      const points = sampled[i],
        other = sampled[1 - i];
      const positions = [];
      for (const p of points) {
        if (p.x < view.x || p.x > view.right || p.y < view.y || p.y > view.bottom) continue;
        const hit = document.elementFromPoint(p.x, p.y);
        if (
          !hit ||
          hit.closest(".node-card,.local-directory-closed,button,a,input,.connection-path,.wire-answer")
        )
          continue;
        const distance = Math.min(...other.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
        positions.push({ x: p.x, y: p.y, distance });
      }
      const best = positions.sort((a, b) => b.distance - a.distance)[0];
      return {
        verb: band.getAttribute("aria-label")?.match(/: (Get|Post),/)?.[1],
        samples: points.length,
        exposed: positions.length,
        best,
      };
    });
  });
const open = async (width: number, subject = client, named = false) => {
  const size = { width, height: width < 600 ? 844 : 760 };
  const page = await b.newPage({
    viewport: size,
    hasTouch: width < 600,
    ...(record ? { recordVideo: { dir: out, size } } : {}),
  });
  page.setDefaultTimeout(4500);
  if (process.env.MOON) await page.addInitScript(() => localStorage.setItem("live-docs.world.theme", "dark"));
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 390));
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("Network " + r.url());
  });
  const address = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    selectedNodeId: subject,
    localLayout: "flow",
  });
  // Exercise the actual launcher on the first trip, then use view codes for the counterexamples.
  const launcher = named ? "Wires.html" : "Inline.html";
  await page.goto(
    !steps.length && !process.argv[3]
      ? new URL(launcher, file).href
      : file + "?" + (named ? "outward=named&" : "") + "s=" + address,
  );
  await page.locator('.node-card[data-id="' + subject + '"]').waitFor({ timeout: 12500 });
  if (subject === client && !steps.length) {
    await localMapStill(page);
    const accessibility = await reach(page);
    await capture(page, "00-default", { accessibility });
    console.log("Default", accessibility);
    assert.equal(await page.evaluate(() => !!window.__worldMap), false);
    if (process.env.NO_FIT === "1") return page;
  }
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await page.mouse.move(1, 1);
  await localMapStill(page);
  assert.equal(await page.evaluate(() => !!window.__worldMap), false);
  return page;
};
const capture = async (page: any, title: string, info: object = {}) => {
  await page.waitForTimeout(record ? 690 : 150);
  const details = await page.evaluate(() => {
    const target = document.querySelector<HTMLElement>(
      ".wire-answer.pinned:not([hidden]),#view-world.active .world-evidence.pinned",
    );
    const box = target?.getBoundingClientRect();
    const current = target?.querySelector("[aria-current=true]");
    const button = target?.querySelector(".world-reference") ?? current;
    const scroll = target?.querySelector(".wire-answer-content") ?? target;
    const area = button?.getBoundingClientRect();
    const visible =
      area &&
      area.left >= 0 &&
      area.right <= innerWidth + 1 &&
      area.top >= 0 &&
      area.bottom <= innerHeight + 1;
    const top = area && document.elementFromPoint((area.left + area.right) / 2, (area.bottom + area.top) / 2);
    return {
      active: document.querySelector(".view-container.active")?.id,
      buttons: target?.querySelectorAll("button").length,
      pin: target?.dataset.pin,
      focus: document.activeElement?.getAttribute("aria-label"),
      marked: current?.getAttribute("aria-label"),
      box: box && [box.left, box.top, box.width, box.height].map(Math.round),
      overflow: scroll?.scrollWidth - (scroll?.clientWidth ?? 0),
      visible,
      hit: !!top && button?.contains(top),
      history: history.state?.liveDocsPosition,
    };
  });
  const seconds = +((Date.now() - start) / 1000).toFixed(2);
  console.log(seconds, title, details.box, details.pin, details.visible, details.hit);
  await page.screenshot({ path: out + title + ".png" });
  steps.push({ title, seconds, ...details, ...info });
  if (details.visible !== undefined) assert.ok(details.visible && details.hit, "action obscured " + title);
  if (details.box) assert.ok(details.overflow <= 1, "horizontal overflow " + title);
};
const press = async (page: any, selector: string, how = "focus") => {
  const band = page.locator(selector).first();
  if (how === "focus") {
    await band.focus();
    await page.keyboard.press("Enter");
  } else {
    const pt = await band.evaluate((e: SVGPathElement) => {
      const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band")];
      for (const f of [0.5, 0.4, 0.6, 0.35, 0.7, 0.25, 0.8, 0.15, 0.9]) {
        const p = e.getPointAtLength(f * e.getTotalLength());
        if (bands.some((b) => b !== e && b.isPointInStroke(p))) continue;
        const q = p.matrixTransform(e.getScreenCTM()!);
        const hit = document.elementFromPoint(q.x, q.y);
        if (hit && !hit.closest(".node-card,.local-directory-closed,button,a,input,.connection-path"))
          return { x: q.x, y: q.y };
      }
    });
    assert.ok(pt, "no exposed wire point");
    if (how === "tap") await page.touchscreen.tap(pt.x, pt.y);
    else await page.mouse.click(pt.x, pt.y);
  }
  await page.locator(panel).waitFor();
  await page.waitForTimeout(85);
};
const arrive = async (page: any, verb: string, via: string, title: string) => {
  if (via === "keyboard") await page.keyboard.press("Enter");
  else if (via === "tap") await page.locator(globe).tap();
  else await page.locator(globe).click();
  await page.locator(world).waitFor();
  await page.waitForTimeout(400);
  const info = frame(page).worldMap;
  assert.equal(info?.pinned?.id, key(verb));
  const current = page.locator(world + " " + pin + " [aria-current=true]");
  assert.equal(await current.count(), 1);
  assert.ok((await current.getAttribute("aria-label"))?.includes(" · " + verb + " in Local Map"));
  assert.ok(await current.evaluate((e) => e === document.activeElement));
  await capture(page, title, { board: info });
};
const back = async (page: any) => {
  await page.goBack();
  await page.locator("#view-map.active").waitFor();
  await page.mouse.move(1, 1);
  await localMapStill(page);
};
const fresh = async (page: any, verb: string) => {
  const copy = await b.newPage({ viewport: { width: 1280, height: 760 } });
  try {
    await copy.goto(page.url());
    await copy.locator(world + " " + pin).waitFor({ timeout: 9000 });
    await copy.waitForTimeout(400);
    assert.equal(frame(copy).worldMap?.pinned?.id, key(verb));
    await capture(copy, "reopen-" + verb);
  } finally {
    await copy.close();
  }
};
const main = async (page: any) => {
  const accessibility = await reach(page);
  await capture(page, "01-inside", { accessibility });
  const pt = accessibility.find((x) => x.verb === "Post").best;
  assert.ok(pt);
  if (!record) {
    await page.mouse.move(pt.x, pt.y);
    await page.locator(".wire-answer:not([hidden]):not(.pinned)").waitFor();
    assert.equal(await page.locator(globe).count(), 0);
    await capture(page, "01-peek");
  }
  await page.mouse.click(pt.x, pt.y);
  await page.locator(panel).waitFor();
  await capture(page, "02-post");
  assert.equal(await page.locator(panel + " .follow").count(), 1);
  assert.ok((await page.locator(globe).getAttribute("aria-label"))?.includes("POST api/payments"));
  await arrive(page, "Post", "click", "03-post-board");
  if (!record) await fresh(page, "Post");
  await back(page);
  assert.equal(frame(page).selectedNodeId, client);
  assert.equal(await page.locator(".node-card").count(), 5);
  await capture(page, "04-back");
  await press(page, wire("Get"));
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(panel + " .follow").evaluate((e) => e === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(globe).evaluate((e) => e === document.activeElement));
  await capture(page, "05-get");
  await arrive(page, "Get", "keyboard", "06-get-board");
  assert.deepEqual(
    frame(page).worldMap.pins.map((x) => x.id),
    [key("Post"), key("Get")],
  );
  await page.keyboard.press("Enter");
  await page.locator("#view-map.active").waitFor();
  await localMapStill(page);
  assert.ok(frame(page).reference?.includes("symbol-get"));
  await press(page, wire("Get"), "press");
  assert.equal(await page.locator(panel + " .follow").count(), 0);
  await capture(page, "07-followed");
  await arrive(page, "Get", "click", "08-same-road");
  assert.equal(frame(page).worldMap.pins.length, 2);
  if (!record) await fresh(page, "Get");
  await back(page);
  assert.ok(frame(page).reference?.includes("symbol-get"));
  await capture(page, "09-followed-back");
};
const negative = async (page) => {
  await press(page, '.wire-band[data-target-id="Portal/Models/PaymentRequestModel.cs"]:not(.run-band)');
  assert.equal(await page.locator(globe).count(), 0);
  assert.equal(await page.locator(panel + " .follow").count(), 1);
  await capture(page, "10-inside-portal");
  await page.keyboard.press("Escape");
  await press(page, wire("Post"));
  const label = page.locator(panel + " .reference-pair-label").last();
  const rect = await label.boundingBox();
  const y = rect.y + rect.height / 2;
  await page.mouse.move(rect.x + rect.width * 0.29, y);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.82, y, { steps: 14 });
  await page.mouse.up();
  const selected = await page.evaluate(() => getSelection()?.toString());
  await capture(page, "11-copy", { selected });
  assert.ok(selected?.length > 4, "text selection lost");
  assert.ok(await page.locator(panel).isVisible());
  await page.keyboard.press("Control+c");
  await page.locator(panel + " .follow").click();
  await localMapStill(page);
  assert.ok(frame(page).reference?.includes("symbol-post"));
  await capture(page, "12-follow-post");
};
let page;
try {
  page = await open(1280, client, process.env.NAMED === "1");
  await main(page);
  if (!record) {
    await page.close();
    page = await open(1280);
    await negative(page);
    await page.close();
    page = await open(1280, client, true);
    await press(page, wire("Post"));
    await capture(page, "13-named");
    await arrive(page, "Post", "click", "14-named-board");
    await page.close();
    for (const named of [false, true]) {
      const suffix = named ? "-named" : "";
      page = await open(360, "Gateway/Web.config", named);
      await press(
        page,
        '.wire-band:not(.run-band)[aria-label*="Web.config · PaymentHub uses App.config"]',
        "tap",
      );
      await capture(page, "15-narrow" + suffix);
      assert.equal(await page.locator(globe).count(), 1);
      await page.locator(globe).tap();
      await page.locator(world).waitFor();
      await page.waitForTimeout(550);
      await capture(page, "16-narrow-board" + suffix);
      assert.equal(await page.locator(world + " " + pin + " [aria-current=true]").count(), 1);
      await page.close();
    }
    page = await open(1280, gateway, process.env.NAMED === "1");
    const source =
      '.wire-band:not(.run-band)[data-source-id="' +
      gateway +
      '"][data-target-id="Contracts/PaymentRequest.cs"][aria-label*="Post uses"]';
    await press(page, source);
    await capture(page, "17-source");
    const row = page.locator(".reference-pair-detail").filter({ hasText: "Parameter · request" });
    assert.equal(await row.locator(globe).count(), 1);
    await row.locator(globe).click();
    await page.locator(world).waitFor();
    await page.waitForTimeout(550);
    await capture(page, "18-source-board");
    assert.equal(frame(page).worldMap.pinned.id, "gateway>contracts::source");
    const shown = page.locator(world + " " + pin + " [aria-current=true]");
    assert.ok((await shown.getAttribute("aria-label"))?.includes("parameter request"));
    await back(page);
    await press(
      page,
      '.wire-band:not(.run-band)[data-source-id="' +
        gateway +
        '"][data-target-id="Contracts/PaymentQuery.cs"]',
    );
    await page.locator(globe).click();
    await page.locator(world).waitFor();
    await page.waitForTimeout(550);
    await capture(page, "19-source-board-import");
    assert.equal(frame(page).worldMap.pinned.id, "gateway>contracts::source");
    assert.ok((await shown.getAttribute("aria-label"))?.includes("PaymentQuery"));
    assert.ok(!(await shown.getAttribute("aria-label"))?.includes(" · Get"));
  }
} catch (e) {
  if (page && !page.isClosed()) await page.screenshot({ path: out + "failure.png" });
  throw e;
} finally {
  if (page && !page.isClosed()) await page.close();
  if (record && page?.video()) {
    await page.video().saveAs(out + "walk.webm");
    await page.video().delete();
  }
  writeFileSync(out + "measurements.json", JSON.stringify({ errors, steps }, null, 2));
  await b.close();
}
assert.deepEqual(errors, []);
