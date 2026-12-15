/** Test the start, both directions of the real perspective animation, and what the 2D glass actually opens. */
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const url = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(url("tests/e2e/browser-launch.ts"));
const { currentSnapshot } = await import(url("tests/e2e/search-bar.ts"));
const { localMapStill } = await import(url("tests/e2e/still-picture.ts"));
const source = "dist/Threshold/" + (process.env.CLAIMS ? "together/" : "");
const batch = process.env.BATCH || "proof";
const out = source + batch + "/";
mkdirSync(out, { recursive: true });
const b = await chromium.launch(browserLaunchOptions());
const named = { Get: "GET api/payments/{paymentId}", Post: "POST api/payments" };
const shots = [],
  errors = [];
const video = process.env.WALK === "1";
const states =
  process.argv.length > 2 ? process.argv.slice(2) : ["PostWire", "GetWire", "Post", "File", "Wires"];
try {
  for (const scene of states) {
    const viewport = { width: +(process.env.WIDTH || 1366), height: 800 };
    const touch = viewport.width < 800;
    const p = await b.newPage({
      viewport,
      hasTouch: touch,
      ...(video && { recordVideo: { dir: out, size: viewport } }),
    });
    const log = (key, data) => {
      shots.push({ scene, key, ...data });
      console.log(scene, key, JSON.stringify(data).slice(0, 295));
    };
    const wait = (ms = 500) => p.waitForTimeout(ms);
    const shot = async (key) => {
      await p.screenshot({ path: out + scene + "-" + key + ".jpg", quality: 94 });
    };
    p.setDefaultTimeout(14500);
    p.on("pageerror", (err) => {
      console.log(err);
      errors.push(err.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await p.addInitScript("window.__name=fn=>fn");
    if (process.env.MOON) await p.addInitScript(() => localStorage.setItem("live-docs.world.theme", "dark"));
    const room = async (name) => {
      await p.waitForFunction(
        () =>
          window.day?.graph && document.querySelector('#graph-svg[aria-busy="false"]:not([data-building])'),
      );
      await wait(1200);
      await shot(name);
      const s = await p.evaluate(() => {
        const q = window.day.state();
        return { line: q.beamLine, eye: q.eye, attention: q.attention };
      });
      log(name, s);
    };
    const pane = p.locator(".window-pane");
    const read = async (name) => {
      await localMapStill(p);
      await wait(video ? 780 : 245);
      await shot(name);
      const state = await p.evaluate(() => {
        const g = window.day.glass.shown;
        if (!g) return {};
        const { b, a, symbol, id, doors, mode } = g;
        const dest = document.elementFromPoint(a.x, a.y);
        const node = document.querySelector('.node-card[data-id="' + id + '"]');
        const box = node.getBoundingClientRect(),
          t = node.querySelector(".node-title").getBoundingClientRect();
        const row = [...node.querySelectorAll(".symbol-row")].find((r) => r.dataset.symbol === symbol);
        const r = row?.querySelector(".outbound")?.getBoundingClientRect();
        const anchor = r
          ? [r.x + r.width / 2, r.y + r.height / 2]
          : [b.x < box.x + box.width / 2 ? box.x : box.right, t.y + t.height / 2];
        const error = Math.hypot(anchor[0] - b.x, anchor[1] - b.y);
        return {
          mode,
          a,
          b,
          hit: !!dest?.closest(".window-pane"),
          name: dest?.getAttribute("aria-label"),
          error,
          id,
          symbol,
          doors: doors.map((d) => d.doorName),
        };
      });
      log(name, state);
      return state;
    };
    const tilt = async (to: string, name: string) => {
      await p.evaluate(() => {
        const d = window.day;
        d.samples = [];
        if (!d.original) d.original = d.traceGlass;
        d.start = null;
        d.traceGlass = (ctx, flat, room, f) => {
          d.start ??= {
            line: room?.glass?.beamLine,
            flat: flat?.id,
            door: flat?.doors[0],
            visible: [...(room?.glass?.panes.keys() ?? [])],
            positions: [...f.positions.keys()],
            cards: [...f.local.keys()],
            panel: document
              .querySelector(".wire-answer.pinned:not([hidden])")
              ?.getBoundingClientRect()
              ?.toJSON(),
            active: document.querySelector("#view-map")?.className,
          };
          return d.original(ctx, flat, room, f);
        };
      });
      await p
        .locator("button:visible")
        .filter({ hasText: new RegExp("^" + to + "$") })
        .first()
        .click();
      await p.waitForFunction(() => window.day.samples?.at(-1)?.t === 1);
      const frames = await p.evaluate(() => window.day.samples);
      const good = frames.filter((x) => x.id);
      const seen = good.filter(
        (x) => x.a.x > 0 && x.a.y > 0 && x.a.x < viewport.width && x.a.y < viewport.height,
      ).length;
      const start = await p.evaluate(() => window.day.start);
      const matched = good.filter((x) => x.mode !== "sheet").length;
      log(name, {
        count: frames.length,
        visible: seen,
        lines: good.length,
        matched,
        min: Math.min(...good.map((f) => f.len)),
        first: frames[0],
        last: frames.at(-1),
        start,
      });
      writeFileSync(out + scene + "-" + name + ".json", JSON.stringify(frames));
      assert.ok(frames.length > 2);
      if (!scene.startsWith("Panel")) {
        assert.equal(matched, frames.length, "Carry the real pane at every turn step");
        assert.equal(seen, frames.length, "Pane centre within the browser");
        assert.equal(start.line?.id, "Gateway/Controllers/PaymentsController.cs");
        assert.equal(
          start.line?.opening,
          scene === "File" ? undefined : "offers:gateway:" + named[scene.startsWith("Get") ? "Get" : "Post"],
        );
        const edge = to === "3D" ? frames.at(-1) : frames[0];
        for (const pt of ["a", "b"])
          assert.ok(Math.hypot(edge[pt].x - start.line[pt].x, edge[pt].y - start.line[pt].y) < 1);
      }
      return frames;
    };
    const visit = async (verb) => {
      await p.locator("#view-world.active .world-evidence").waitFor();
      await wait(820);
      const visit = currentSnapshot(p).worldMap?.pinned;
      await shot("outside");
      log("outside", { visit });
      assert.equal(visit?.id, "offers:gateway:" + named[verb]);
      assert.equal(visit?.kind, "door");
    };
    try {
      await p.goto(
        url(source + (["Hover", "Panel", "PanelTurn"].includes(scene) ? "Wires" : scene) + ".html"),
      );
      const verb = scene.startsWith("Get") ? "Get" : "Post";
      if (scene === "Hover") {
        const card = p.locator('.node-card[data-id="Gateway/Controllers/PaymentsController.cs"]');
        const row = (verb: string) =>
          card.locator('.symbol-row[data-symbol="' + verb + '"] .symbol-doorway-badge');
        const none = async (label: string) => {
          await p.mouse.move(280, 60);
          await wait(650);
          assert.equal(await pane.isVisible(), false);
          log(label, { absent: true });
        };
        await localMapStill(p);
        await none("off");
        await row("Post").hover();
        const marked = await read("hover");
        assert.equal(marked.symbol, "Post");
        assert.equal(marked.mode, "wire");
        await p.mouse.move(marked.a.x, marked.a.y, { steps: 14 });
        await wait(660);
        assert.equal((await read("held")).symbol, "Post");
        await none("left");
        await row("Get").focus();
        assert.equal((await read("focus")).symbol, "Get");
        await p.keyboard.press("Enter");
        await visit("Get");
        continue;
      }
      if (["Wires", "Panel", "PanelTurn"].includes(scene)) {
        await localMapStill(p);
        const band = p
          .locator(
            '.wire-band:not(.run-band)[data-target-id="Gateway/Controllers/PaymentsController.cs"][aria-label*=": Post,"]',
          )
          .first();
        await band.focus();
        await p.keyboard.press("Enter");
        await p.locator(".wire-answer.pinned").waitFor();
        const state = await read("answer");
        assert.ok(state.hit);
        assert.equal(state.mode, "wire");
        if (scene !== "Wires") {
          await tilt("3D", "up");
          await room("again");
          const trace = async (label) =>
            log(
              label,
              await p.evaluate(() => {
                const q = window.day.state();
                return {
                  attention: q.attention,
                  samples: window.day.samples[0],
                  line: q.beamLine,
                  rows: q.rows.filter((r) => r.id.includes("Controller")),
                  doors: q.windows.map((w) => w.fileIds),
                  own: window.day.carried?.(),
                  projection: q.windows.map((w) => ({
                    ...window.day.graph.graph2ScreenCoords(...w.anchor),
                    anchor: w.anchor,
                    normal: w.normal,
                    side: w.normal.reduce((sum, n, i) => sum + n * (q.eye[i] - w.anchor[i]), 0),
                  })),
                  apart: !!document.querySelector(".wire-answer.pinned:not([hidden])"),
                };
              }),
            );
          await trace("panel-arrival");
          assert.equal(currentSnapshot(p).pinSet?.entries.length ?? 0, 0);
          assert.ok(!currentSnapshot(p).reference);
          assert.equal(await p.evaluate(() => window.day.carried()?.symbol), "Post");
          if (scene === "PanelTurn") {
            await p.mouse.move(901, 278);
            await p.mouse.down();
            await p.mouse.move(595, 277, { steps: 28 });
            await p.mouse.up();
            await p.mouse.move(270, 77);
            await wait(1080);
            await trace("orbit");
            await shot("orbit");
            assert.equal(
              await p.evaluate(() => window.day.state().beamLine?.opening),
              "offers:gateway:" + named.Post,
            );
          }
          await tilt("2D", "return");
          const returned = await read("back");
          assert.ok(returned.hit);
          assert.equal(returned.symbol, "Post");
          await pane.click();
          await visit(verb);
        } else if (state.hit) {
          await pane.click();
          await visit(verb);
        }
        continue;
      }
      await room("room");
      await tilt("2D", "down");
      let state = await read("flat");
      if (process.env.MIRROR) {
        await p.getByRole("button", { name: "Mirror the map", exact: true }).click();
        await wait(1050);
        state = await read("mirror");
      }
      if (!process.env.QUICK) {
        await tilt("3D", "up");
        await room("again");
        await tilt("2D", "return");
        const back = await read("back");
        assert.equal(back.symbol, state.symbol);
        assert.ok(back.hit);
      }
      if (!state.hit) throw Error("2D glass unreachable");
      assert.equal(state.mode, scene.endsWith("Wire") ? "wire" : "branch");
      if (scene === "File") {
        assert.equal(state.symbol, undefined);
        assert.deepEqual(state.doors.sort(), Object.values(named).sort());
        await pane.click();
        const menu = p.getByRole("menu", { name: "World Map", exact: true });
        await menu.waitFor();
        assert.equal(await menu.getByRole("menuitem").count(), 2);
        await wait();
        await shot("choice");
        await menu.getByRole("menuitem", { name: /^GET api/ }).click();
        await visit("Get");
      } else {
        assert.equal(state.symbol, verb);
        assert.ok(state.error < 1);
        if (touch) await pane.tap();
        else if (verb === "Get") {
          await pane.focus();
          await p.keyboard.press("Enter");
        } else await pane.click();
        await visit(verb);
      }
    } catch (e) {
      console.error(scene, e.message);
      await shot("failure");
      errors.push(scene + " " + e.message);
    } finally {
      await p.close();
      if (video) {
        await p.video().saveAs(out + scene + ".webm");
        await p.video().delete();
      }
      writeFileSync(out + "summary.json", JSON.stringify({ shots, errors }, null, 2));
    }
  }
} finally {
  await b.close();
}
assert.deepEqual(errors, []);
