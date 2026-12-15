/** Follow the light from a controller with two outside routes. Inspect the rendered pixels and the board pin. */
import { chromium } from "playwright";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const url = (file: string) => pathToFileURL(resolve(file)).href;
const { browserLaunchOptions } = await import(url("tests/e2e/browser-launch.ts"));
const { currentSnapshot } = await import(url("tests/e2e/search-bar.ts"));
const browser = await chromium.launch(browserLaunchOptions());
const dir = process.env.MOON ? "dist/Daylight/night/" : "dist/Daylight/";
const viewport = { width: 1366, height: 800 };
const page = await browser.newPage({ viewport, recordVideo: { dir, size: viewport } });
const video = page.video()!;
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("request", (r) => {
  if (/^https?:/.test(r.url())) errors.push(r.url());
});
page.setDefaultTimeout(12000);
await page.addInitScript("window.__name=fn=>fn");
if (process.env.MOON) await page.addInitScript(() => localStorage.setItem("live-docs.world.theme", "dark"));
const wait = (ms = 750) => page.waitForTimeout(ms);
const pictures: any[] = [];
async function show(name: string) {
  await page.screenshot({ path: dir + name + ".jpg", quality: 92 });
}
const facts = () =>
  page.evaluate(() => {
    const d = window.day,
      s = d.state(),
      r = s.rows.find((r) => r.id === s.selected),
      c = document.querySelector("#graph-svg canvas").getBoundingClientRect();
    const w = s.windows.find((w) => w.fileIds.includes(r.id));
    const a = d.graph.graph2ScreenCoords(...w.anchor);
    return {
      subject: r.id,
      material: d.uniforms.uFinish.value,
      reach: d.length.value,
      focus: s.attention,
      line: s.line,
      opening: s.opening,
      node: [r.x + c.x, r.y + c.y],
      wall: [a.x + c.x, a.y + c.y],
    };
  });
async function shot(name: string, expected: boolean) {
  await wait();
  const state = await facts();
  const image = (await page.screenshot()).toString("base64");
  // Sample the middle half of the segment on this dark, warm-lit view. Blue over red distinguishes the Offers line.
  const hits = await page.evaluate(
    async ({ image, node, wall }) => {
      const picture = await createImageBitmap(
        new Blob([Uint8Array.from(atob(image), (c) => c.charCodeAt(0))], { type: "image/png" }),
      );
      const ctx = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      ctx.drawImage(picture, 0, 0);
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const t = 0.25 + i / 120;
        const x = wall[0] * (1 - t) + node[0] * t,
          y = wall[1] * (1 - t) + node[1] * t;
        const bytes = ctx.getImageData(Math.round(x) - 2, Math.round(y) - 2, 5, 5).data;
        if (bytes.some((b, j) => j % 4 === 2 && b - bytes[j - 2] > 45)) n++;
      }
      return n;
    },
    { image, node: state.node, wall: state.wall },
  );
  console.log(name, state.focus, state.line, hits);
  pictures.push({ name, ...state, hits });
  await show(name);
  assert.equal(state.material, 3);
  assert.equal(state.reach, 1);
  assert.equal(state.line, expected);
  assert.equal(state.opening, undefined);
  assert(expected ? hits > 48 : hits === 0);
  return state;
}
const visit = async (method: string) => {
  await page.getByRole("menuitem", { name: new RegExp("^" + method + " api/") }).click();
  await page.locator("#view-world.active .world-evidence").waitFor();
  await wait(1150);
  const pin = currentSnapshot(page).worldMap?.pinned;
  console.log(method, pin);
  pictures.push({ method, pin });
  await show(method + "-outside");
  assert.equal(pin.kind, "door");
  assert.equal(
    pin.id,
    "offers:gateway:" + (method === "POST" ? "POST api/payments" : "GET api/payments/{paymentId}"),
  );
};
try {
  await page.goto(url("dist/Daylight/Look.html"));
  await page.waitForFunction(() => window.day?.ready);
  const start = await shot("Quiet", false);
  const [x, y] = start.node,
    [a, b] = start.wall;
  await page.mouse.move(x, y, { steps: 12 });
  await shot("Hover", true);
  await page.mouse.move(x + 65, y + 150, { steps: 10 });
  await shot("Away", false);
  await page.mouse.move(x, y, { steps: 10 });
  await wait(460);
  await page.mouse.click(x, y);
  await page.mouse.move(x - 120, y + 85, { steps: 8 });
  await shot("Held", true);
  await page.mouse.move(a, b, { steps: 16 });
  await wait();
  await page.mouse.click(a, b);
  const choices = page.getByRole("menu", { name: "World Map", exact: true });
  await choices.waitFor();
  await wait();
  await show("Choose");
  assert.equal(await choices.getByRole("menuitem").count(), 2);
  await visit("POST");
  await page.goBack({ waitUntil: "commit" });
  await page.locator("#view-graph.active").waitFor();
  await wait(1450);
  const focus = page
    .locator('button[data-node-id="Gateway/Controllers/PaymentsController.cs"]:visible')
    .first();
  await focus.hover();
  await wait(420);
  await page.locator('.force-graph-actions button[aria-label^="More actions"]:visible').click();
  await wait();
  await show("More");
  await page.getByRole("menuitem", { name: /^World Map/ }).click();
  await choices.waitFor();
  await wait(500);
  await visit("GET");
  await page.goto(url("dist/Daylight/Look.html"));
  await page.waitForFunction(() => window.day?.ready);
  await page.mouse.move(1, 1);
  await wait();
  await page.keyboard.press("Tab");
  await focus.focus();
  await shot("Keyboard", true);
  await page.keyboard.press("Enter");
  await wait(400);
  await page.locator("#graph-svg").focus();
  await shot("KeyPin", true);
  await focus.focus();
  await page.keyboard.press("Enter");
  await wait(400);
  await page.locator("#graph-svg").focus();
  await shot("Released", false);
  assert.deepEqual(errors, []);
} catch (e) {
  await show("look-error");
  console.error(errors);
  throw e;
} finally {
  await page.close();
  await video.saveAs(dir + "Look-raw.webm");
  await video.delete();
  await browser.close();
  writeFileSync(dir + "look.json", JSON.stringify({ viewport, pictures, errors }, null, 2) + "\n");
}
