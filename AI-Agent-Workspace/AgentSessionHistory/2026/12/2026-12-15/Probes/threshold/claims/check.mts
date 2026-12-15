/** Try reading a wire from its panel, the path and the board, including two references on the same road. */
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import LZ from "lz-string";
const { compressToEncodedURIComponent: pack, decompressFromEncodedURIComponent: unpack } = LZ;
const url = (s: string) => pathToFileURL(resolve(s)).href;
const { browserLaunchOptions } = await import(url("tests/e2e/browser-launch.ts"));
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  url("packages/explorer/src/client/persistence/compressed-url-state.ts")
);
const { localMapStill } = await import(url("tests/e2e/still-picture.ts"));
const base = "dist/Threshold/together/",
  dir = base + "proof/";
const walk = process.env.WALK === "1";
const errors: string[] = [],
  steps: any[] = [];
const gateway = "Gateway/Controllers/PaymentsController.cs";
const crossing = { kind: "crossing", id: 'CLOUD>ON-PREM:["to",null,"IPsec tunnel"]' };
mkdirSync(dir, { recursive: true });
const b = await chromium.launch(browserLaunchOptions());
async function open(width = 1366, film = false) {
  const viewport = { width, height: width === 360 ? 844 : 800 };
  const page = await b.newPage({
    viewport,
    hasTouch: width === 360,
    ...(film ? { recordVideo: { size: viewport, dir } } : {}),
  });
  await page.addInitScript("window.__name=fn=>fn");
  await page.addInitScript(() => {
    if (location.protocol === "file:") localStorage.setItem("live-docs.world.theme", "dark");
  });
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 175));
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  return page;
}
const issue = (data) =>
  "Visit.html?outward=named&pane=wire&s=" + compressSnapshot({ ...DEFAULT_SNAPSHOT, ...data });
const cases = {
  Controller: issue({ selectedNodeId: gateway, localLayout: "flow" }),
  Address: issue({ selectedNodeId: "Gateway/Web.config", localLayout: "flow" }),
  Tunnel: issue({ view: "world", worldMap: { pinned: crossing } }),
};
function launcher(label: string, address: string) {
  const dest = address.replaceAll("&", "&amp;");
  writeFileSync(
    base + label + ".html",
    '<meta charset="utf-8"><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=' +
      dest +
      '"><a href="' +
      dest +
      '">Open ' +
      label +
      "</a>",
  );
}
for (const [label, address] of Object.entries(cases)) launcher(label, address);
let page = await open(1366, walk);
const film = page.video();
const panel = ".wire-answer.pinned",
  current = ".world-evidence.pinned [data-open-reference][aria-current=true]",
  world = "#view-world.active .world-evidence.pinned",
  reader = "#detail-panel.visible",
  marked = reader + " .wire-evidence";
const $ = (s: string) => page.locator(s);
const wait = (delay = 500) => page.waitForTimeout(delay);
const claim = (name) => $(panel + ' [data-claim="' + name + '"]');
const launch = async (name) => {
  await page.goto(url(base + name + ".html"));
  if (name === "Tunnel") return $(world).waitFor();
  await $(".node-card").first().waitFor({ timeout: 14000 });
  await localMapStill(page);
};
const capture = async (name) => {
  await wait(walk ? 920 : 360);
  const step = await page.evaluate(
    ({ name, panel, marked, current }) => {
      const read = (s) => document.querySelector(s)?.innerText?.trim();
      const wire = document.querySelector(panel + " .wire-answer-content");
      const actual = document.querySelector(marked);
      const box = actual?.getBoundingClientRect();
      const overflow = wire ? wire.scrollWidth - wire.clientWidth : 0;
      const title = document.querySelector(".world-evidence [data-pin-kind=door]");
      return {
        name,
        overflow,
        wire: wire?.innerText,
        heading: read("#detail-panel.visible #detail-title"),
        evidence: read(marked),
        visible:
          box &&
          box.top > 0 &&
          box.bottom <= innerHeight &&
          actual.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)),
        pinned: document.querySelector("#view-world.active .world-evidence.pinned")?.dataset.pin,
        selected: document.querySelector(current)?.getAttribute("aria-label"),
      };
    },
    { name, panel, marked, current },
  );
  steps.push(step);
  console.log(name, step.overflow, step.evidence?.replaceAll("\n", " "), step.selected, step.visible);
  await page.screenshot({ path: dir + name + ".png" });
  assert(step.overflow <= 1);
  if (step.evidence) assert.ok(step.visible);
  return step;
};
async function pin(title: string, press = "keyboard") {
  const band = $('.wire-band:not(.run-band)[aria-label*="' + title + '"]').first();
  await band.waitFor({ state: "attached" });
  if (press === "keyboard") {
    await band.focus();
    await page.keyboard.press("Enter");
  } else {
    const pt = await band.evaluate((el) => {
      const others = [...document.querySelectorAll(".wire-band")].filter((b) => b !== el);
      for (const part of [0.45, 0.6, 0.5, 0.4, 0.7, 0.3, 0.8, 0.2, 0.9]) {
        const pos = el.getPointAtLength(el.getTotalLength() * part);
        if (others.some((o) => o.isPointInStroke(pos))) continue;
        const q = pos.matrixTransform(el.getScreenCTM());
        const hit = document.elementFromPoint(q.x, q.y);
        if (hit?.closest("#view-map") && !hit.closest("button,a,.node-card,.connection-path"))
          return { x: q.x, y: q.y };
      }
    });
    assert(pt, title);
    if (press === "tap") await page.touchscreen.tap(pt.x, pt.y);
    else {
      await page.mouse.move(pt.x, pt.y, { steps: 9 });
      if (walk) await wait(720);
      await page.mouse.click(pt.x, pt.y);
    }
  }
  await $(panel).waitFor();
}
async function close() {
  await $("#detail-close").click();
  await $(reader).waitFor({ state: "hidden" });
  await wait(300);
}
const proof = async (label: string, re: RegExp) => {
  await $(marked).waitFor();
  assert.match((await capture(label)).evidence, re);
};
const arrived = async (label: string, re: RegExp) => {
  await $(current).waitFor();
  assert.match((await capture(label)).selected, re);
};
async function cold(label, re) {
  const previous = page;
  page = await open();
  await page.goto(previous.url());
  await arrived(label, re);
  await page.close();
  page = previous;
}
try {
  await launch("Wires");
  await pin("Post, 1 reference", "pointer");
  await capture("01-wire");
  const pinnedUrl = new URL(page.url());
  launcher("Pinned", "Visit.html" + pinnedUrl.search);
  if (!walk) {
    const wording = await claim("fact").boundingBox();
    await page.mouse.move(wording.x + 6, wording.y + wording.height / 2);
    await page.mouse.down();
    await page.mouse.move(wording.x + wording.width - 7, wording.y + wording.height / 2, { steps: 18 });
    await page.mouse.up();
    assert.match(await page.evaluate(() => getSelection()?.toString()), /contract/);
    assert.equal(await $(reader).count(), 0);
    await page.keyboard.press("Control+c");
    await claim("offers").click();
    await $(reader).waitFor();
    assert.match(await $("#detail-title").innerText(), /PaymentsController/);
    await close();
  }
  await claim("fact").click();
  await proof("02-contract", /POST api\/payments/);
  for (const el of [
    $(".symbol-doorway-badge").filter({ hasText: "POST api/payments" }).first(),
    $(".window-pane"),
  ]) {
    assert(
      await el.evaluate((elt) => {
        const r = elt.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.width > 0 && top && !top.closest(".wire-answer,#detail-panel");
      }),
    );
  }
  await close();
  await claim("uses").click();
  assert.match(await $("#detail-body").innerText(), /Internal implementation/i);
  await capture("03-internals");
  await close();
  await $(panel + " .world-reference").click();
  await arrived("04-outside", / · Post in Local Map/);
  if (!walk) await cold("05-restored", / · Post in Local Map/);
  await $(world + " .tier .road-fact").click();
  await proof("06-same-contract", /POST api\/payments/);
  await close();
  await $(current).click();
  await $(".path-proof").waitFor();
  await localMapStill(page);
  await capture("07-follow");
  await $(".path-proof").click();
  await proof("08-strip", /POST api\/payments/);
  await close();
  // No new link or camera setup between the pinned road and the two turns.
  if (walk) {
    for (const to of ["3D", "2D"]) {
      await page.evaluate(() => {
        window.day.samples = [];
      });
      await page
        .locator("button:visible")
        .filter({ hasText: new RegExp("^" + to + "$") })
        .first()
        .click();
      await page.waitForFunction(() => window.day.samples?.at(-1)?.t === 1);
      await wait(520);
      const frames = await page.evaluate(() => window.day.samples);
      const step = await capture("09-" + to);
      step.frames = frames.length;
      step.glass = frames.filter((f) => f.id === gateway).length;
      step.inside = frames.filter(
        (f) => f.id === gateway && f.a.x >= 0 && f.a.x < 1366 && f.a.y >= 0 && f.a.y < 800,
      ).length;
      console.log(to, step.frames, step.glass, step.inside);
      assert(step.frames > 1 && step.frames === step.glass);
    }
    const pane = $(".window-pane");
    assert.match(await pane.getAttribute("aria-label"), /POST api\/payments/);
    await pane.click();
    await $(world).waitFor();
    const result = await capture("10-out");
    assert.equal(result.pinned, "door:offers:gateway:POST api/payments");
    await $(world + " #world-evidence-title .road-fact").click();
    await proof("11-from-window", /POST api\/payments/);
    await close();
  }
  if (!walk) {
    await launch("Wires");
    await pin("Get, 1 reference");
    await page.keyboard.press("Tab");
    assert(await claim("follow").evaluate((el) => el === document.activeElement));
    await page.keyboard.press("Enter");
    await $(".path-proof").waitFor();
    await localMapStill(page);
    await $(".path-proof").focus();
    await page.keyboard.press("Enter");
    await proof("09-get", /GET api\/payments/);
    await close();
  }
  if (!walk) {
    await launch("Controller");
    assert.equal(await $(".window-pane").isVisible(), false);
    await capture("explore");
    const card = $('.node-card[data-id="' + gateway + '"]');
    const badge = (symbol: string) =>
      card.locator('.symbol-row[data-symbol="' + symbol + '"] .symbol-doorway-badge');
    await badge("Post").hover();
    await $(".window-pane").waitFor();
    await capture("explore-post");
    assert.match(await $(".window-pane").getAttribute("aria-label"), /POST api\/payments/);
    await pin("Post, 1 reference", "pointer");
    const opened = await capture("explore-caller");
    assert.match(opened.wire, /GatewayClient.cs/);
    // Check the local selection in a second browser with no board or path history.
    const origin = page;
    page = await open();
    const share = new URL(origin.url());
    const request = JSON.parse(unpack(share.searchParams.get("s")));
    assert(request.wire);
    await page.goto(share.href);
    await localMapStill(page);
    await $(panel).waitFor();
    assert.match((await capture("explore-fresh")).wire, /POST api\/payments/);
    request.wire = "unavailable";
    share.searchParams.set("s", pack(JSON.stringify(request)));
    await page.goto("about:blank");
    await page.goto(share.href);
    await $(".node-card").first().waitFor();
    await localMapStill(page);
    assert.equal(await $(panel).count(), 0);
    await capture("explore-unknown");
    await page.close();
    page = origin;
    await $(panel + " .world-reference").click();
    await arrived("explore-road", / · Post in Local Map/);
    await page.goBack();
    await localMapStill(page);
    await capture("explore-back");
    await $(panel).waitFor();
    assert.match(await claim("fact").innerText(), /POST api\/payments/);
    await page.keyboard.press("Escape");
    await $(panel).waitFor({ state: "hidden" });
    assert(!JSON.parse(unpack(new URL(page.url()).searchParams.get("s"))).wire);
    await badge("Get").hover();
    assert.match(await $(".window-pane").getAttribute("aria-label"), /GET api\/payments/);
    await $(".window-pane").click();
    await $(world).waitFor();
    assert.equal((await capture("explore-get")).pinned, "door:offers:gateway:GET api/payments/{paymentId}");
    for (const [query, needle, method, expected] of [
      ["parameter", "Post uses PaymentRequest.cs", /parameter request/, /^request$/],
      ["import", "uses PaymentQuery.cs", /PaymentQuery/, /PaymentQuery/],
    ]) {
      await launch("Controller");
      await pin(needle);
      await claim("fact").click();
      await proof(query, expected);
      await close();
      await $(panel + " .world-reference").click();
      await arrived(query + "-board", method);
      const group = $(world + " .road-rows");
      assert.equal(await group.locator(".reference").count(), 13);
      await cold(query + "-fresh", method);
      await group.locator("summary").click();
      assert(!(await group.locator(".reference").first().isVisible()));
      await group.locator("summary").click();
      await $(current).locator("..").locator("strong .road-fact").first().click();
      await proof(query + "-from-board", expected);
      await close();
      const address = new URL(page.url()),
        data = JSON.parse(unpack(address.searchParams.get("s")));
      assert(data.wm.p.r);
      data.wm.p.r = "no such reference";
      address.searchParams.set("s", pack(JSON.stringify(data)));
      await page.goto("about:blank");
      await page.goto(address.href);
      await $(world).waitFor();
      await wait(350);
      assert.equal(await $(current).count(), 0);
    }
    await launch("Tunnel");
    await $(world + " .declaration .road-fact").click();
    await proof("declaration", /CLOUD.*ON-PREM.*IPsec tunnel/);
    await page.close();
    page = await open(360);
    await launch("Address");
    await page.getByRole("button", { name: "Fit current scope", exact: true }).tap();
    await localMapStill(page);
    await pin("PaymentHub uses App.config", "tap");
    await capture("phone");
    await claim("fact").tap();
    await proof("address", /hub.onprem.example:8731/);
    await close();
    await $(panel + " .world-reference").tap();
    await arrived("address-board", /PaymentHub/);
  }
  if (walk) {
    await page.close();
    page = await open();
    await launch("Pinned");
    await $(panel).waitFor();
    assert.match((await capture("pinned-link")).wire, /POST api\/payments/);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(errors);
  await page.screenshot({ path: dir + "error.png" });
  throw e;
} finally {
  await page.close();
  if (film) {
    await film.saveAs(base + "Claims.webm");
    await film.delete();
  }
  await b.close();
  writeFileSync(
    dir + (walk ? "walk" : "checks") + ".json",
    JSON.stringify({ steps, errors }, null, 2) + "\n",
  );
}
