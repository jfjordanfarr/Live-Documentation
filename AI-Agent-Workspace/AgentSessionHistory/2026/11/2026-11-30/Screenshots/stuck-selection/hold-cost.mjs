#!/usr/bin/env node
// What the selection's hold costs, from a Chrome trace, and whether it holds. On this repository's built Explorer, the
// link that retains graph.ts and staticBuilder.ts, held at reading size (or wheeled out to the connections look), the
// continuing search off so that nothing else restyles the page meanwhile, 1440 × 900:
//   - five drags inside one card's description (press on its first letter, 50 px along it in five moves, release; a drag
//     and not a click, so that nothing the card does on a click is measured): the style recalculations
//     (`UpdateLayoutTree`) in the task that dispatched the pointerdown, in the tasks of the moves, and in the task that
//     dispatched the pointerup, with how many elements each restyled;
//   - three drags from the same place out of the card onto the ground, measured the same way;
//   - then whether the selection held: a drag from the description over three other cards onto the ground, the cards its
//     range touches while held and once let go.
//
//   node scripts/browser-lane.mjs --label selection -- node <this file> <form> [look]  > out.json
//
// <form>, each made from the build served (SELECTION_PROBE_SITE, or dist/explorer) by a script run before the page's:
//   before   the body's class never set (DOMTokenList.toggle ignores `selection-held`): fd2ec0217's press on a card,
//            which toggled nothing;
//   built    the build as it is (the first form's build, then the second form's, then fd2ec0217's, each served in turn);
//   star     the build's hold rules replaced by `html body.selection-held *` (the mend's first form; on its own build);
//   inherit  the build's hold rules replaced by the body's `none` and the home's `text`, inherited, with the few elements
//            that declare a `user-select` of their own named;
//   capture  no class, no rule: when a drag begun on a card first leaves it, the card takes the pointer
//            (`setPointerCapture`), so that the browser's own hit-testing stays inside it.
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../../../../..");
const require = createRequire(path.join(repo, "package.json"));
const { chromium } = require("@playwright/test");
const { compressToEncodedURIComponent } = require("lz-string");

const [form = "built", look = "reading"] = process.argv.slice(2);
const site = process.env.SELECTION_PROBE_SITE ?? path.join(repo, "dist/explorer");
const port = await new Promise(resolve => { const s = net.createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), site, "-p", String(port), "-c-1", "--silent"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

const RULES = {
  star: [
    "html body.selection-held, html body.selection-held * { user-select: none; }",
    "html body.selection-held .selection-home, html body.selection-held .selection-home * { user-select: text; }"
  ],
  inherit: [
    "html body.selection-held { user-select: none; }",
    "html body.selection-held :is(.wire-answer, .history-step-meta code, .sources-declare-line, .sources-command) { user-select: none; }",
    "html body.selection-held .selection-home { user-select: text; }"
  ]
};
const init = ({ form, rules }) => {
  if (form === "before" || form === "capture") {
    const toggle = DOMTokenList.prototype.toggle;
    DOMTokenList.prototype.toggle = function (token, force) { return token === "selection-held" ? false : toggle.call(this, token, force); };
  }
  if (rules) {
    window.addEventListener("load", () => {
      const sheets = [];
      const walk = sheet => { sheets.push(sheet); for (const rule of sheet.cssRules) if (rule instanceof CSSImportRule && rule.styleSheet) walk(rule.styleSheet); };
      for (const sheet of document.styleSheets) walk(sheet);
      for (const sheet of sheets) for (let i = sheet.cssRules.length - 1; i >= 0; i--) if (sheet.cssRules[i].cssText.includes("selection-held")) sheet.deleteRule(i);
      const target = sheets.at(-1);
      for (const rule of rules) target.insertRule(rule, target.cssRules.length);
    });
  }
  if (form === "capture") {
    let home = null;
    window.addEventListener("pointerdown", event => {
      home = event.pointerType === "mouse" && event.button === 0 ? event.target.closest?.("#map-container .node-card") ?? null : null;
    }, true);
    window.addEventListener("pointermove", event => {
      if (!home || !(event.buttons & 1) || home.hasPointerCapture(event.pointerId)) return;
      const at = document.elementFromPoint(event.clientX, event.clientY);
      if (at && !home.contains(at)) home.setPointerCapture(event.pointerId);
    }, true);
    window.addEventListener("pointerup", () => { home = null; }, true);
  }
};

const ROOT = "packages/engine/src/live-docs/graph.ts", BUILDER = "packages/explorer/src/shared/staticBuilder.ts";
const address = `/?s=${compressToEncodedURIComponent(JSON.stringify({ v: 1, w: "map", n: ROOT, p: [ROOT, BUILDER].map(n => ({ n, s: "*" })) }))}`;
const browser = await chromium.launch();
const out = { form, look, drags: [], leaves: [] };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("live-docs-explorer:ui:v2", JSON.stringify({ version: 2, tuning: { localMap: { searchStarts: 0, arrival: "reading" } } })));
  await page.addInitScript(init, { form, rules: RULES[form] ?? null });
  await page.goto(`http://localhost:${port}${address}`);
  await page.locator(".node-card").first().waitFor({ timeout: 60_000 });
  const still = () => page.waitForFunction(() => {
    const map = document.querySelector("#map-container"), root = map?.querySelector(".local-placed");
    return !!root && map.dataset.camera !== "moving" && !map.classList.contains("local-look-fading") && root.dataset.moving !== "true";
  }, undefined, { timeout: 60_000 });
  await still();
  await page.waitForTimeout(1500);
  if (look !== "reading") {
    for (let i = 0; i < 30 && await page.evaluate(() => document.querySelector("#map-container").dataset.look) !== look; i++) {
      await page.mouse.move(850, 450); await page.mouse.wheel(0, 120); await page.waitForTimeout(300);
    }
    await still();
    await page.waitForTimeout(2000);
  }
  out.lookSeen = await page.evaluate(() => document.querySelector("#map-container").dataset.look);
  out.elements = await page.evaluate(() => document.querySelectorAll("*").length);
  // A card's description (its path where no description is drawn as text), its first letter in the frame and its own.
  const target = await page.evaluate(() => {
    const frame = document.querySelector("#main").getBoundingClientRect();
    for (const selector of [".local-reading-prose", ".node-path"]) {
      for (const text of document.querySelectorAll(`#map-container .node-card ${selector}`)) {
        const range = document.createRange(); range.selectNodeContents(text);
        const r = [...range.getClientRects()].find(r => r.width > 70);
        if (!r || r.left < frame.left + 20 || r.left + 60 > frame.right - 20 || r.top < frame.top + 80 || r.bottom > frame.bottom - 100) continue;
        const x = r.left + 2, y = r.top + r.height / 2;
        const card = text.closest(".node-card");
        if (document.elementFromPoint(x, y)?.closest(".node-card") !== card) continue;
        return { x, y, id: card.dataset.id, selector };
      }
    }
    return null;
  });
  if (!target) throw new Error("no description in the frame");
  out.card = target.id; out.text = target.selector;
  const others = await page.evaluate(id => [...document.querySelectorAll("#map-container .node-card")].filter(c => c.dataset.id !== id).map(c => {
    const b = c.getBoundingClientRect(); return { x: Math.min(Math.max(b.left + b.width / 2, 300), 1400), y: Math.min(Math.max(b.top + 20, 90), 780) };
  }).slice(0, 3), target.id);
  const ground = await page.evaluate(() => {
    for (let y = 780; y > 100; y -= 23) for (let x = 300; x < 1400; x += 23) {
      const t = document.elementFromPoint(x, y);
      if (t && document.querySelector("#view-map").contains(t) && !t.closest(".node-card, button, a, .local-directory-label, .local-directory-band, path, .map-exit-portals, .map-cut-signs")) return { x, y };
    }
    return null;
  });
  const clear = () => page.evaluate(() => getSelection().removeAllRanges());
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "toplevel"] });
  for (let i = 0; i < 5; i++) {
    await page.mouse.move(target.x, target.y); await page.waitForTimeout(150);
    await page.mouse.down();
    for (let k = 1; k <= 5; k++) { await page.mouse.move(target.x + 10 * k, target.y); await page.waitForTimeout(30); }
    await page.mouse.up(); await page.waitForTimeout(500); await clear(); await page.waitForTimeout(150);
  }
  if (ground) for (let i = 0; i < 3; i++) {
    await page.mouse.move(target.x, target.y); await page.waitForTimeout(150);
    await page.mouse.down();
    await page.mouse.move(target.x + 30, target.y, { steps: 3 });
    await page.mouse.move(ground.x, ground.y, { steps: 6 });
    await page.mouse.up(); await page.waitForTimeout(500); await clear(); await page.waitForTimeout(150);
  }
  const trace = JSON.parse((await browser.stopTracing()).toString("utf8"));
  // Whether it held: a drag from the description over the other cards onto the ground.
  const touched = () => page.evaluate(() => { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null;
    return { length: s.toString().length, cards: r ? [...document.querySelectorAll(".node-card")].filter(c => r.intersectsNode(c)).length : 0 }; });
  await page.mouse.move(target.x, target.y); await page.mouse.down();
  await page.mouse.move(target.x + 30, target.y, { steps: 3 });
  for (const o of others) await page.mouse.move(o.x, o.y, { steps: 8 });
  if (ground) await page.mouse.move(ground.x, ground.y, { steps: 8 });
  out.heldOver = await touched();
  await page.mouse.up();
  out.releasedOver = await touched();

  const events = trace.traceEvents ?? trace;
  const main = events.find(e => e.ph === "M" && e.name === "thread_name" && e.args?.name === "CrRendererMain" &&
    events.some(d => d.pid === e.pid && d.name === "EventDispatch"));
  const onMain = events.filter(e => e.pid === main.pid && e.tid === main.tid);
  const tasks = onMain.filter(e => e.ph === "X" && (e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask")).sort((a, b) => a.ts - b.ts);
  const styles = onMain.filter(e => e.ph === "X" && e.name === "UpdateLayoutTree");
  const dispatch = type => onMain.filter(e => e.name === "EventDispatch" && e.args?.data?.type === type).sort((a, b) => a.ts - b.ts);
  const taskOf = d => tasks.filter(t => t.ts <= d.ts && t.ts + t.dur >= d.ts + (d.dur ?? 0)).sort((a, b) => a.dur - b.dur)[0];
  const styleIn = task => { const inside = task ? styles.filter(s => s.ts >= task.ts && s.ts + s.dur <= task.ts + task.dur) : [];
    return { ms: Math.round(inside.reduce((sum, s) => sum + s.dur, 0) / 10) / 100, elements: inside.reduce((sum, s) => sum + (s.args?.elementCount ?? 0), 0) }; };
  const downs = dispatch("pointerdown"), ups = dispatch("pointerup"), moves = dispatch("pointermove");
  downs.forEach((down, i) => {
    const up = ups.find(u => u.ts > down.ts);
    const moveTasks = [...new Set(moves.filter(m => m.ts > down.ts && (!up || m.ts < up.ts)).map(taskOf).filter(Boolean))];
    const moveStyle = moveTasks.map(styleIn);
    const row = {
      press: styleIn(taskOf(down)),
      moves: { ms: Math.round(moveStyle.reduce((s, m) => s + m.ms, 0) * 100) / 100, largest: Math.max(0, ...moveStyle.map(m => m.ms)), elements: moveStyle.reduce((s, m) => s + m.elements, 0) },
      release: up ? styleIn(taskOf(up)) : null
    };
    (i < 5 ? out.drags : out.leaves).push(row);
  });
} catch (error) {
  out.error = String(error).slice(0, 400);
} finally {
  await browser.close();
  server.kill();
}
const line = (kind, r) => `${form} ${out.lookSeen ?? look} ${kind}: press ${r.press.ms} ms (${r.press.elements} el), moves ${r.moves.ms} ms (largest ${r.moves.largest}, ${r.moves.elements} el), release ${r.release?.ms} ms (${r.release?.elements} el)`;
for (const r of out.drags) process.stderr.write(line("inside", r) + "\n");
for (const r of out.leaves) process.stderr.write(line("leaving", r) + "\n");
process.stderr.write(`${form} ${look}: ${out.elements} elements; ${out.text}; a drag over the others touched ${JSON.stringify(out.heldOver)} held, ${JSON.stringify(out.releasedOver)} let go${out.error ? `; ${out.error}` : ""}\n`);
process.stdout.write(JSON.stringify(out) + "\n");
