// Measure the whole group's trip while Flow improves its first arrangement, then check the folder and its rings.
const {resolve, join} = require("node:path");
const {mkdirSync, writeFileSync} = require("node:fs");
const {chromium} = require("playwright");
const {browserLaunchOptions} = require(resolve("tests/e2e/browser-launch.ts"));
const {localMapStill} = require(resolve("tests/e2e/still-picture.ts"));
const {safeAreaViolations} = require(resolve("tests/e2e/design-audit.ts"));
const {compressSnapshot, DEFAULT_SNAPSHOT} = require(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts"));
const {PERSISTED_UI_KEY, PERSISTED_UI_VERSION} = require(resolve("packages/explorer/src/client/persistence/local-storage.ts"));
const {EMPTY_PIN_SET, addPin} = require(resolve("packages/explorer/src/client/views/pin-state.ts"));

const out = resolve(process.argv[2]);
const site = resolve(process.argv[3] ?? "dist/explorer");
const files = ["packages/stored-form/src/storedForm.ts", "packages/engine/src/live-docs/export.ts", "packages/generator/src/history/headCheck.ts"];
const pinSet = files.reduce((pins, file) => addPin(pins, file, "*"), EMPTY_PIN_SET);
const pins = "/?s=" + compressSnapshot({...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: files[2], pinSet});
const folder = "/samples/rosetta/java/?view=local&mode=2d&dir=src%2Fcom%2Frosetta%2Fmodels";

async function record(browser, name) {
  const viewport = name === "narrow" ? {width: 390, height: 844} : {width: 1440, height: 900};
  const page = await browser.newPage({viewport, deviceScaleFactor: 1});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const {origin, pathname} = new URL(route.request().url());
    if (origin !== "http://localhost") return route.abort();
    const path = pathname.slice(1) + (pathname.endsWith("/") ? "index.html" : "");
    return route.fulfill({path: join(site, path)});
  });
  await page.addInitScript("window.__name = value => value");
  if (name === "reduced") await page.emulateMedia({reducedMotion: "reduce"});
  if (name === "fallback") await page.addInitScript(() => { window.Worker = undefined; });
  if (name !== "default" && name !== "java") await page.addInitScript(([key, version]) => {
    localStorage.setItem(key, JSON.stringify({version, tuning: {localMap: {searchStarts: 0}}}));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION]);
  if (name === "manual") await page.addInitScript(() => {
    // Hold just the worker's layout updates until the camera gesture has finished.
    const listen = Worker.prototype.addEventListener;
    window.waiting = [];
    Worker.prototype.addEventListener = function(type, handler, options) {
      if (type !== "message") return listen.call(this, type, handler, options);
      return listen.call(this, type, function(event) {
        if (window.waiting && event.data?.type === "update") window.waiting.push(() => handler.call(this, event));
        else handler.call(this, event);
      }, options);
    };
  });
  await page.addInitScript(() => {
    window.trail = [];
    let last;
    function tick() {
      const map = document.querySelector("#map-container"), vp = document.querySelector("#map-viewport");
      if (map && vp) {
        const boxes = [...map.querySelectorAll(".file-pinned")].map(el => {
          const {top, bottom} = el.getBoundingClientRect();
          return [el.dataset.id.split("/").pop(), Math.round(top), Math.round(bottom)];
        });
        const frame = [map.dataset.camera ?? "still", getComputedStyle(vp).transform, ...boxes];
        const key = JSON.stringify(frame);
        if (key !== last) {
          window.trail.push([Math.round(performance.now()), ...frame]);
          last = key;
        }
      }
      requestAnimationFrame(tick);
    }
    tick();
  });
  await page.goto("http://localhost" + (name === "java" ? folder : pins));
  await page.waitForSelector(".node-card");
  let manual;
  if (name === "manual") {
    await page.waitForFunction(() => window.waiting.length && !document.querySelector("#map-container").dataset.camera);
    await page.getByRole("button", {name: "Zoom In", exact: true}).click();
    await page.mouse.move(655, 171);
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(400);
    manual = await page.evaluate(() => {
      const queued = window.waiting;
      window.waiting = null;
      const before = getComputedStyle(document.querySelector("#map-viewport")).transform;
      queued.forEach(deliver => deliver());
      return {queued: queued.length, before};
    });
  }
  for (const mode of (name === "pins" || name === "java" ? ["arrival", "fit"] : ["arrival"])) {
    if (mode === "fit") await page.getByRole("button", {name: "Fit current scope", exact: true}).click();
    await localMapStill(page);
    const measure = await page.evaluate(() => {
      const box = el => {
        const {x, y, width, height} = el.getBoundingClientRect();
        return [x, y, width, height];
      };
      const rings = [...document.querySelectorAll("#map-container .node-card.test-backed")].map(card => [
        card.dataset.id, ...box(card), getComputedStyle(card, "::before").bottom, getComputedStyle(card).borderBottomWidth
      ]);
      return {
        frame: box(document.querySelector(".map-edges")), picture: box(document.querySelector(".local-layout")),
        camera: getComputedStyle(document.querySelector("#map-viewport")).transform, rings, trail: window.trail.splice(0)
      };
    });
    const {violations} = await safeAreaViolations(page, name === "java" ? "#map-container .node-card" : "#map-container .node-card.file-pinned");
    const file = join(out, name + "-" + mode);
    console.log(name, mode, measure.picture, measure.camera, {manual, violations, errors});
    writeFileSync(file + ".json", JSON.stringify({...measure, manual, violations, errors}));
    await page.screenshot({path: file + ".jpg", quality: 90});
  }
  await page.close();
}

async function main() {
  mkdirSync(out, {recursive: true});
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    for (const name of ["pins", "java", "manual", "fallback", "reduced", "default", "narrow"]) await record(browser, name);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
