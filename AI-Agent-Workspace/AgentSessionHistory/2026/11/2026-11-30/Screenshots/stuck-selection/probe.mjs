#!/usr/bin/env node
// The probe behind this folder's tables: how a selection of text begins on the 2D Local Map, how a standing one ends,
// and what a copy of a name gives, measured with Playwright's real mouse, wheel and keyboard (CDP input, not
// `dispatchEvent`) on this repository's built Explorer, and on a plain page beside it for the "plain web page" column.
//
//   npm run live-docs:visualize        (or `npm run e2e:bundles`), outside the browser lane
//   node scripts/browser-lane.mjs --label selection -- node <this file> <part> [look] > <out>.json
//
// <part> is one of: begin, end, copy, slow, owner, picture, farther, plain, or several joined with `+`, each on a fresh
// page. `farther` drags inside each kind of a card's text and then out of the card, at the look asked for.
// <look> is reading, connections or overview (default reading). `owner` tries the owner's gesture (zooming out and
// panning at once on a slow page) and saves pictures beside this file, named by the second argument instead of a look;
// `picture` saves the cross-card drag and the click on the ground after it, named by a third argument (`before`,
// `after`). SELECTION_PROBE_SITE names another build's folder to serve instead of dist/explorer. Every row starts from no selection with the button up, unless it says
// otherwise, and reads `getSelection()`: collapsed or not, its text's length, how many cards and directory labels its
// range touches, whether it reaches the sidebar, and whether `body.dragging` (which paints no highlight) stands.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../../../../..");
const require = createRequire(path.join(repo, "package.json"));
const { chromium } = require("@playwright/test");

const [part = "begin", look = "reading"] = process.argv.slice(2);
const SUBJECT = "packages/explorer/src/shared/staticBuilder.ts";
const STORAGE_KEY = "live-docs-explorer:ui:v2";

const freePort = () => new Promise(resolve => {
  const server = net.createServer();
  server.listen(0, () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

const port = await freePort();
// The site served: the repository's built Explorer, or another build's copy named by SELECTION_PROBE_SITE.
const site = process.env.SELECTION_PROBE_SITE ?? path.join(repo, "dist/explorer");
const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), site, "-p", String(port), "-c-1", "--silent"], { stdio: "ignore" });
for (let i = 0; i < 50; i++) {
  const up = await new Promise(resolve => { const socket = net.connect(port, "127.0.0.1", () => { socket.end(); resolve(true); }); socket.on("error", () => resolve(false)); });
  if (up) break;
  await new Promise(resolve => setTimeout(resolve, 100));
}

const browser = await chromium.launch();
const rows = [];
const say = (row, reading, note = "") => { rows.push({ look, row, ...reading, note }); process.stderr.write(`${row}: ${JSON.stringify(reading)} ${note}\n`); };

/** What the page's selection is now. */
const readSelection = page => page.evaluate(() => {
  const selection = getSelection();
  const range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
  const text = selection ? selection.toString() : "";
  const touches = selector => range ? [...document.querySelectorAll(selector)].filter(element => range.intersectsNode(element)).length : 0;
  return {
    collapsed: !selection || selection.isCollapsed,
    length: text.length,
    cards: touches(".node-card"),
    labels: touches(".local-directory-label, .local-directory-closed"),
    sidebar: touches("#sidebar") > 0,
    hiddenByDrag: document.body.classList.contains("dragging"),
    look: document.querySelector("#map-container")?.dataset.look ?? "",
    sample: text.replace(/\s+/g, " ").slice(0, 60)
  };
});

async function settle(page, ms = 600) {
  await page.waitForFunction(() => {
    const map = document.querySelector("#map-container");
    const root = map?.querySelector(".local-placed");
    return !!root && map.dataset.camera !== "moving" && !map.classList.contains("local-look-fading")
      && root.dataset.moving !== "true" && root.dataset.searchStatus !== "running";
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(ms);
}

async function open(page, { search = false } = {}) {
  await page.addInitScript(({ key, search }) => {
    // The arrival held at reading size, where names and descriptions are text; the other looks are wheeled out to.
    if (!search) localStorage.setItem(key, JSON.stringify({ version: 2, tuning: { localMap: { searchStarts: 0, arrival: "reading" } } }));
  }, { key: STORAGE_KEY, search });
  await page.goto(`http://localhost:${port}/?view=local&node=${encodeURIComponent(SUBJECT)}`);
  await page.locator(".node-card").first().waitFor({ timeout: 60_000 });
}

/** Wheels out at the frame's middle until the map wears the look asked for. */
async function toLook(page, wanted) {
  for (let i = 0; i < 40; i++) {
    const current = await page.evaluate(() => document.querySelector("#map-container")?.dataset.look);
    if (current === wanted) return;
    const frame = await page.locator("#main").boundingBox();
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(250);
  }
  throw new Error(`never reached the ${wanted} look`);
}

/** Cards wholly in the frame, with the box of a plain run of text in each (text not inside a button) and of its name. */
const cardsInFrame = page => page.evaluate(() => {
  const frame = document.querySelector("#main").getBoundingClientRect();
  const top = frame.top + 70, bottom = frame.bottom - 90;
  const box = rect => ({ x: rect.left, y: rect.top, w: rect.width, h: rect.height });
  const visibleText = (root, plain) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent.trim().length < 6) continue;
      const parent = node.parentElement;
      if (plain && parent.closest("button, a, [role=button]")) continue;
      if (getComputedStyle(parent).visibility === "hidden") continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const rect = [...range.getClientRects()][0];
      if (!rect || rect.width < 20 || rect.height < 4) continue;
      if (document.elementFromPoint(rect.left + 3, rect.top + rect.height / 2)?.closest(".node-card") !== root) continue;
      return box(rect);
    }
    return null;
  };
  // A text box counts when it begins in the frame, cut at the frame's right edge: a line of prose may run past it.
  const inFrame = b => b && b.x > frame.left + 10 && b.x < frame.right - 40 && b.y > top && b.y + b.h < bottom
    ? { ...b, w: Math.min(b.w, frame.right - 10 - b.x) } : null;
  return [...document.querySelectorAll("#map-container .node-card")].map(card => {
    const rect = card.getBoundingClientRect();
    // A card counts when it stands at least partly in the frame; each box below counts only when wholly in it.
    if (rect.right < frame.left + 10 || rect.left > frame.right - 10 || rect.bottom < top || rect.top > bottom || rect.width < 30) return null;
    const nameText = card.querySelector(".local-file-name-text");
    const nameRange = document.createRange(); if (nameText) nameRange.selectNodeContents(nameText);
    const nameRect = nameText ? nameRange.getBoundingClientRect() : null;
    const pill = card.querySelector(".local-reveal-connections");
    const pin = card.querySelector(".local-file-more");
    const row = card.querySelector(".symbol-row:not(.internals-row) .symbol-label-text");
    const rowRange = document.createRange(); if (row) rowRange.selectNodeContents(row);
    const visible = element => element && element.getBoundingClientRect().width > 4 && getComputedStyle(element).visibility !== "hidden";
    // The box of the card's part in the frame, for drags carried over it.
    const shown = box(new DOMRect(Math.max(rect.left, frame.left + 10), Math.max(rect.top, top), 0, 0));
    shown.w = Math.min(rect.right, frame.right - 10) - shown.x; shown.h = Math.min(rect.bottom, bottom) - shown.y;
    // A name wrapped at its seams spans lines: its first line's box is the one dragged across.
    const firstLine = range => [...range.getClientRects()].find(r => r.width > 4) ?? null;
    const endOf = range => { const r = [...range.getClientRects()].filter(r => r.width > 4).at(-1); return r ? { x: r.right + 2, y: r.top + r.height / 2 } : null; };
    return {
      id: card.dataset.id, card: shown,
      plain: inFrame(visibleText(card, true)),
      name: nameText && getComputedStyle(nameText).visibility !== "hidden" && nameRect.width > 4 ? inFrame(box(firstLine(nameRange) ?? nameRect)) : null,
      nameEnd: nameText ? endOf(nameRange) : null,
      rowEnd: row ? endOf(rowRange) : null,
      nameLines: nameText ? new Set([...nameRange.getClientRects()].map(r => Math.round(r.top))).size : 0,
      nameWritten: nameText?.textContent ?? null,
      row: row && visible(row) ? inFrame(box(firstLine(rowRange) ?? rowRange.getBoundingClientRect())) : null,
      rowLines: row ? new Set([...rowRange.getClientRects()].map(r => Math.round(r.top))).size : 0,
      rowWritten: row?.closest(".symbol-row")?.dataset.symbol ?? null,
      pill: visible(pill) ? inFrame(box(pill.getBoundingClientRect())) : null,
      button: visible(pin) ? inFrame(box(pin.getBoundingClientRect())) : null
    };
  }).filter(Boolean);
});

/** The cards in the frame, asked again for a few seconds until two show text: a look's cross-fade hides it a while. */
async function cardsWithText(page) {
  let cards = [];
  for (let attempt = 0; attempt < 10; attempt++) {
    cards = await cardsInFrame(page);
    if (cards.filter(c => c.plain || c.name).length >= 2) break;
    await page.waitForTimeout(500);
  }
  process.stderr.write(`cards in frame: ${cards.length}, with text: ${cards.filter(c => c.plain || c.name).length}\n`);
  return cards;
}

/** A spot of bare ground in the frame: no card, no button, no label. */
const groundSpot = (page, avoid = []) => page.evaluate(avoid => {
  const frame = document.querySelector("#main").getBoundingClientRect();
  for (let y = frame.bottom - 120; y > frame.top + 90; y -= 23) {
    for (let x = frame.left + 40; x < frame.right - 40; x += 23) {
      if (avoid.some(p => Math.hypot(p.x - x, p.y - y) < 60)) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || !document.querySelector("#view-map")?.contains(top)) continue;
      if (top.closest(".node-card, button, [role=button], input, a, .local-directory-label, .local-directory-closed, .local-directory-band, .search-bar, .perspective-controls, .map-exit-portals, .wire-answer, .map-cut-signs, path")) continue;
      return { x, y, what: top.id || top.className?.baseVal || top.className };
    }
  }
  return null;
}, avoid);

const bandSpot = page => page.evaluate(() => {
  const frame = document.querySelector("#main").getBoundingClientRect();
  for (let y = frame.bottom - 120; y > frame.top + 90; y -= 17) {
    for (let x = frame.left + 40; x < frame.right - 40; x += 17) {
      const top = document.elementFromPoint(x, y);
      if (top?.closest(".local-directory-band") && !top.closest(".node-card, button, .local-directory-label")) return { x, y };
    }
  }
  return null;
});

const labelSpot = page => page.evaluate(() => {
  const frame = document.querySelector("#main").getBoundingClientRect();
  for (const label of document.querySelectorAll(".local-directory-leaf")) {
    const rect = label.getBoundingClientRect();
    const x = rect.left + Math.min(12, rect.width / 2), y = rect.top + rect.height / 2;
    if (rect.width < 8 || x < frame.left + 10 || x > frame.right - 10 || y < frame.top + 70 || y > frame.bottom - 90) continue;
    if (document.elementFromPoint(x, y)?.closest(".local-directory-label") ) return { x, y };
  }
  return null;
});

const mid = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** What stands at a point: the element there and its two parents, by tag and class. */
const whatIsAt = (page, point) => page.evaluate(({ x, y }) => {
  const chain = [];
  for (let element = document.elementFromPoint(x, y); element && chain.length < 3; element = element.parentElement) {
    chain.push(element.tagName.toLowerCase() + (typeof element.className === "string" && element.className ? "." + element.className.trim().split(/\s+/).join(".") : ""));
  }
  return chain.join(" < ");
}, point);

async function clear(page) {
  await page.mouse.up().catch(() => {});
  await page.keyboard.up("Shift").catch(() => {});
  await page.evaluate(() => getSelection()?.removeAllRanges());
  await page.waitForTimeout(80);
}

async function dragPath(page, from, points, { steps = 8, wheelAt = -1, wheel = 0 } = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 0; i < points.length; i++) {
    await page.mouse.move(points[i].x, points[i].y, { steps });
    if (i === wheelAt) for (let k = 0; k < 3; k++) { await page.mouse.wheel(0, wheel); await page.waitForTimeout(60); }
  }
}

async function beginRows(page) {
  const cards = await cardsWithText(page);
  const withText = cards.filter(c => c.plain || c.name);
  if (withText.length < 2) throw new Error(`only ${withText.length} cards with text in frame at ${look}`);
  const [a, b] = withText;
  const textOf = c => c.plain ?? c.name;
  const ground = await groundSpot(page);
  process.stderr.write(`cards ${cards.length}, a ${a.id}, b ${b.id}, ground ${JSON.stringify(ground)}\n`);

  // Within one card's text: its plain text (prose), then its name.
  for (const [label, t] of [["prose", a.plain], ["name", a.name]]) {
    if (!t) { say(`drag within one card's ${label}`, { note: `no ${label} drawn as text` }); continue; }
    await clear(page);
    const from = { x: t.x + 2, y: t.y + t.h / 2 };
    const at = await whatIsAt(page, from);
    await dragPath(page, from, [{ x: t.x + t.w - 2, y: t.y + t.h / 2 }]);
    await page.mouse.up();
    say(`drag within one card's ${label}`, await readSelection(page), `pressed on ${at}`);
  }

  // From one card over others and onto the ground.
  await clear(page);
  { const t = textOf(a); const others = cards.filter(c => c !== a).slice(0, 4).map(c => mid(c.card));
    const from = { x: t.x + 2, y: t.y + t.h / 2 };
    const at = await whatIsAt(page, from);
    await dragPath(page, from, [...others, ...(ground ? [ground] : [])]);
    say("press on a card, drag over others (button held)", await readSelection(page), `pressed on ${at}`);
    await page.mouse.up(); }
  say("  ... and released", await readSelection(page));

  if (a.name) {
    await clear(page);
    await page.mouse.dblclick(a.name.x + a.name.w / 2, a.name.y + a.name.h / 2);
    say("double-click on a name", await readSelection(page));
    await page.keyboard.press("Escape");
    await clear(page);
    await page.mouse.click(a.name.x + a.name.w / 2, a.name.y + a.name.h / 2, { clickCount: 3 });
    say("triple-click on a name", await readSelection(page));
    await page.keyboard.press("Escape");
  }

  await clear(page);
  await page.keyboard.down("Shift");
  { const t = textOf(b); await page.mouse.move(t.x + t.w / 2, t.y + t.h / 2); await page.mouse.down(); await page.mouse.up(); }
  await page.keyboard.up("Shift");
  say("Shift-press on a card, no selection standing", await readSelection(page));

  await clear(page);
  { const t = textOf(a); await dragPath(page, { x: t.x + 2, y: t.y + t.h / 2 }, [{ x: t.x + t.w / 2, y: t.y + t.h / 2 }]); await page.mouse.up(); }
  const standing = await readSelection(page);
  await page.keyboard.down("Shift");
  { const t = textOf(b); await page.mouse.move(t.x + t.w / 2, t.y + t.h / 2); await page.mouse.down(); await page.mouse.up(); }
  await page.keyboard.up("Shift");
  say("Shift-press on another card, a selection standing in the first", await readSelection(page), `standing before: ${standing.length} chars in ${standing.cards} card(s)`);

  await clear(page);
  { const t = textOf(a); await dragPath(page, { x: t.x + 2, y: t.y + t.h / 2 }, [{ x: t.x + t.w / 3, y: t.y + t.h / 2 }]); await page.mouse.up();
    const short = await readSelection(page);
    await page.keyboard.down("Shift"); await page.mouse.move(t.x + t.w - 2, t.y + t.h / 2); await page.mouse.down(); await page.mouse.up(); await page.keyboard.up("Shift");
    say("Shift-press later in the same card, a selection standing there", await readSelection(page), `standing before: ${short.length} chars in ${short.cards} card(s)`); }

  await clear(page);
  { const t = textOf(a); await page.mouse.click(t.x + t.w / 2, t.y + t.h / 2); }
  const caret = await readSelection(page);
  await page.keyboard.down("Shift");
  { const t = textOf(b); await page.mouse.move(t.x + t.w / 2, t.y + t.h / 2); await page.mouse.down(); await page.mouse.up(); }
  await page.keyboard.up("Shift");
  say("Shift-press on another card after a click in the first (a caret standing)", await readSelection(page), `caret before: collapsed ${caret.collapsed}, in ${caret.cards} card(s)`);

  await clear(page);
  await page.locator(`.node-card[data-id="${a.id}"] .local-file-name`).focus();
  await page.keyboard.press("Control+A");
  say("Ctrl+A, focus on a card's name", await readSelection(page));

  await clear(page);
  { const footer = await page.evaluate(() => { const element = [...document.querySelectorAll("#sidebar *")].reverse().find(e => e.children.length === 0 && e.textContent.trim().length > 15 && e.getBoundingClientRect().width > 40 && !e.closest("button, label, a")); const r = element.getBoundingClientRect(); return { x: r.left + 3, y: r.top + r.height / 2 }; });
    await dragPath(page, footer, [mid(a.card), mid(b.card)]);
    await page.mouse.up(); }
  say("drag begun in the sidebar's text, over the map", await readSelection(page));

  await clear(page);
  { const field = await page.locator("#search-subject").boundingBox();
    await page.locator("#search-subject").fill("staticBuilder.ts");
    await dragPath(page, { x: field.x + 8, y: field.y + field.height / 2 }, [mid(a.card), mid(b.card)]);
    await page.mouse.up();
    await page.keyboard.press("Escape"); }
  say("drag begun in the search field, over the map", await readSelection(page), "a field's own selection is not in getSelection()");

  await clear(page);
  const g = await groundSpot(page);
  if (g) {
    await dragPath(page, g, [{ x: g.x - 120, y: g.y - 60 }, { x: g.x - 200, y: g.y + 40 }]);
    say("press on ground and drag (a pan), held", await readSelection(page));
    await page.mouse.up();
    say("  ... released", await readSelection(page));
    await settle(page, 300);
  }

  await clear(page);
  const g2 = await groundSpot(page);
  if (g2) {
    await dragPath(page, g2, [{ x: g2.x - 100, y: g2.y - 50 }, { x: g2.x - 160, y: g2.y + 30 }], { wheelAt: 0, wheel: 100 });
    say("pan with the wheel turned while held", await readSelection(page));
    await page.mouse.up();
    say("  ... released", await readSelection(page));
    await settle(page, 300);
  }

  await clear(page);
  { const [c] = (await cardsInFrame(page)).filter(c => c.plain || c.name); const t = textOf(c);
    const g3 = await groundSpot(page);
    await dragPath(page, { x: t.x + 2, y: t.y + t.h / 2 }, [{ x: t.x + t.w / 2, y: t.y + t.h / 2 }, ...(g3 ? [g3] : [])], { wheelAt: 0, wheel: 100 });
    say("press on a card's text, wheel out while held, drag on", await readSelection(page));
    await page.mouse.up(); }
  say("  ... released", await readSelection(page));
}

/** A standing selection like the owner's: every card's text, made by the cross-card drag where it gives that, else by script. */
async function standOwnersSelection(page) {
  await page.evaluate(() => { const selection = getSelection(); selection.removeAllRanges(); const range = document.createRange(); range.selectNodeContents(document.querySelector("#map-container")); selection.addRange(range); });
  return readSelection(page);
}

async function endRows(page) {
  const cards = (await cardsWithText(page)).filter(c => c.plain || c.name);
  const a = cards[0];
  const ground = await groundSpot(page);
  const cases = [
    ["click on ground", async () => { await page.mouse.click(ground.x, ground.y); }],
    ["press on ground and drag", async () => { await dragPath(page, ground, [{ x: ground.x - 80, y: ground.y - 30 }]); await page.mouse.up(); await settle(page, 200); }],
    ["click on a card's text", async () => { const t = a.plain ?? a.name; await page.mouse.click(t.x + t.w / 2, t.y + t.h / 2); }],
    ["press on a card's More button (released off it)", async () => { const c = (await cardsInFrame(page)).find(c => c.button); await page.mouse.move(mid(c.button).x, mid(c.button).y); await page.mouse.down(); return "pressed"; }],
    ["press on a card's connections pill (released off it)", async () => { const c = (await cardsInFrame(page)).find(c => c.pill); if (!c) return "no pill in frame"; await page.mouse.move(mid(c.pill).x, mid(c.pill).y); await page.mouse.down(); return "pressed"; }],
    ["press on a directory's label", async () => { const s = await labelSpot(page); if (!s) return "no label in frame"; await page.mouse.move(s.x, s.y); await page.mouse.down(); return "pressed"; }],
    ["press on a directory's frame", async () => { const s = await bandSpot(page); if (!s) return "no frame in frame"; await page.mouse.move(s.x, s.y); await page.mouse.down(); return "pressed"; }],
    ["click on the sidebar's text", async () => { const r = await page.locator(".sidebar-title").boundingBox(); await page.mouse.click(r.x + 4, r.y + r.height / 2); }],
    ["Escape", async () => { await page.mouse.move(ground.x, ground.y); await page.keyboard.press("Escape"); }],
    ["wheel on the map", async () => { await page.mouse.move(ground.x, ground.y); await page.mouse.wheel(0, 100); await page.waitForTimeout(500); }]
  ];
  for (const [name, act] of cases) {
    await clear(page);
    const before = await standOwnersSelection(page);
    const state = await act();
    const after = await readSelection(page);
    if (state === "pressed") {
      // Leave the press without a click: move off before letting go, so the control does nothing.
      const away = await groundSpot(page);
      await page.mouse.move(away.x, away.y, { steps: 2 });
      await page.mouse.up();
      await page.keyboard.press("Escape");
    }
    say(name, after, `${typeof state === "string" && state !== "pressed" ? state + "; " : ""}standing before: ${before.length} chars in ${before.cards} cards`);
    await settle(page, 200).catch(() => {});
  }
}

async function copyRows(page, context) {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: `http://localhost:${port}` });
  const cards = await cardsInFrame(page);
  const withName = cards.find(c => c.name);
  const copy = async () => { await page.keyboard.press("Control+C"); return page.evaluate(() => navigator.clipboard.readText()); };
  if (withName) {
    await clear(page);
    const n = withName.name;
    await dragPath(page, { x: n.x - 1, y: n.y + n.h / 2 }, [withName.nameEnd], { steps: 10 });
    await page.mouse.up();
    const reading = await readSelection(page);
    const clipboard = await copy();
    say("file name dragged across", { ...reading, clipboard: JSON.stringify(clipboard), written: withName.nameWritten, lines: withName.nameLines, same: clipboard === withName.nameWritten });
    await clear(page);
    await page.mouse.dblclick(n.x + n.w / 2, n.y + n.h / 2);
    const clip2 = await copy();
    say("file name double-clicked", { ...(await readSelection(page)), clipboard: JSON.stringify(clip2), written: withName.nameWritten });
    await page.keyboard.press("Escape");
  } else say("file name", { note: "no name drawn as text at this look" });
  const withRow = cards.find(c => c.row);
  if (withRow) {
    await clear(page);
    const r = withRow.row;
    // From its first letter, as a hand begins: a row's name begins beside its dot, which is not text.
    await dragPath(page, { x: r.x + 1, y: r.y + r.h / 2 }, [withRow.rowEnd], { steps: 10 });
    await page.mouse.up();
    const reading = await readSelection(page);
    const clipboard = await copy();
    say("symbol row's name dragged across", { ...reading, clipboard: JSON.stringify(clipboard), written: withRow.rowWritten, lines: withRow.rowLines, same: clipboard === withRow.rowWritten });
  } else say("symbol row's name", { note: "no row name drawn as text at this look" });
  // What the cards' text holds that a reader does not see: hidden text a selection of a whole card would carry.
  const hidden = await page.evaluate(() => {
    const card = [...document.querySelectorAll("#map-container .node-card")].find(c => c.getBoundingClientRect().width > 30);
    const selection = getSelection(); selection.removeAllRanges(); const range = document.createRange(); range.selectNodeContents(card); selection.addRange(range);
    const text = selection.toString(); selection.removeAllRanges();
    return { id: card.dataset.id, text: JSON.stringify(text.slice(0, 400)), seen: JSON.stringify(card.innerText.slice(0, 400)) };
  });
  say("a whole card's selected text against what is drawn", hidden);
}

async function slowRows(page, cdp) {
  for (const rate of [6, 20]) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await clear(page);
    const g = await groundSpot(page);
    if (g) {
      await dragPath(page, g, [{ x: g.x - 100, y: g.y - 50 }, { x: g.x - 160, y: g.y + 30 }, { x: g.x - 60, y: g.y + 60 }], { wheelAt: 0, wheel: 120, steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(800);
      say(`pan with the wheel held, CPU ÷${rate}`, await readSelection(page));
    }
    await clear(page);
    const c = (await cardsInFrame(page)).find(c => c.plain || c.name);
    if (c) {
      const t = c.plain ?? c.name; const g4 = await groundSpot(page);
      await dragPath(page, { x: t.x + 2, y: t.y + t.h / 2 }, [{ x: t.x + t.w / 2, y: t.y + t.h / 2 }, ...(g4 ? [g4] : [])], { wheelAt: 0, wheel: 120, steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(800);
      say(`press on a card, wheel out held, drag on, CPU ÷${rate}`, await readSelection(page));
    }
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await settle(page, 300).catch(() => {});
  }
}

/**
 * The owner's gesture: just after a landing with the continuing search on, at CPU ÷6, pan and zoom out together, six
 * rounds pressed at fixed points of the frame, whatever the slow page has moved under them: ground or card. The first
 * round that leaves a selection is pictured (`<label>-after-gesture.png`), and the closing click on the ground
 * (`<label>-after-ground-press.png`).
 */
async function ownerRows(page, cdp, folder, label) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const frame = await page.locator("#main").boundingBox();
  let pictured = false;
  for (let round = 0; round < 6; round++) {
    const start = { x: frame.x + frame.width * (0.35 + 0.1 * (round % 3)), y: frame.y + frame.height * (0.45 + 0.08 * (round % 2)) };
    const target = await page.evaluate(({ x, y }) => { const t = document.elementFromPoint(x, y); return t?.closest(".node-card") ? "card" : t?.closest("button") ? "button" : "ground"; }, start);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    // Back and forth about where the press began, the wheel turned out a notch at each swing: the picture zooms out
    // under the hand while it pans, and stays in the frame.
    for (let k = 0; k < 6; k++) {
      await page.mouse.move(start.x + (k % 2 ? 60 : -60), start.y + (k % 3 - 1) * 30, { steps: 3 });
      await page.mouse.wheel(0, 60);
    }
    await page.mouse.up();
    const reading = await readSelection(page);
    say(`round ${round + 1}: pressed on ${target}, panned and zoomed out together, CPU ÷6, search on`, reading);
    if (!pictured && reading.length > 0) {
      pictured = true;
      await page.screenshot({ path: path.join(folder, `${label}-after-gesture.png`) });
    }
  }
  const ground = await groundSpot(page);
  if (ground) {
    await page.mouse.click(ground.x, ground.y);
    say("then a click on ground", await readSelection(page));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(folder, `${label}-after-ground-press.png`) });
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
}

/**
 * The farther looks: for each kind of text a card draws (a symbol's name, a description's line, a pill's words), a drag
 * inside it from its first letter to its last; then the same drag carried on out of the card, onto the ground and on
 * over another card; each read held and once let go, with where the selection's two ends stand.
 */
async function fartherRows(page) {
  const kinds = [["a symbol's name", ".symbol-row:not(.internals-row):not(.local-name-cut) .symbol-label-text"], ["a description's line", ".local-reading-prose"],
    ["a pill's words", ".local-disclosure"], ["Internals", ".internals-text .symbol-label-text"]];
  // How many of each the look draws as visible text, and how many it hides (`visibility: hidden`, drawn otherwise or not).
  const counts = await page.evaluate(kinds => Object.fromEntries(kinds.map(([kind, selector]) => {
    const all = [...document.querySelectorAll(`#map-container .node-card ${selector}`)];
    return [kind, { visible: all.filter(e => getComputedStyle(e).visibility === "visible").length, hidden: all.filter(e => getComputedStyle(e).visibility !== "visible").length }];
  })), kinds);
  say("what the look draws as text, by kind", counts);
  const ends = () => page.evaluate(() => {
    const s = getSelection(); if (!s.rangeCount) return "none";
    const at = (n, o) => { const e = n.nodeType === 1 ? n : n.parentElement; return `${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 2).join(".")}@${o}${e.closest(".selection-home, .node-card") ? "" : " (outside the card)"}`; };
    return `${at(s.anchorNode, s.anchorOffset)} → ${at(s.focusNode, s.focusOffset)}`;
  });
  for (const [kind, selector] of kinds) {
    const target = await page.evaluate(selector => {
      const frame = document.querySelector("#main").getBoundingClientRect();
      for (const element of document.querySelectorAll(`#map-container .node-card ${selector}`)) {
        const style = getComputedStyle(element);
        if (style.visibility !== "visible") continue;
        const range = document.createRange(); range.selectNodeContents(element);
        const rects = [...range.getClientRects()].filter(r => r.width > 6 && r.height > 3);
        const r = rects[0];
        if (!r || r.left < frame.left + 20 || r.right > frame.right - 20 || r.top < frame.top + 80 || r.bottom > frame.bottom - 100) continue;
        const x = r.left + 1, y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest(".node-card") !== element.closest(".node-card")) continue;
        const card = element.closest(".node-card").getBoundingClientRect();
        // A name's seams make a rectangle a segment: the first line ends at the right of the last on its line.
        const endX = Math.max(...rects.filter(each => Math.abs(each.top - r.top) < 2).map(each => each.right)) - 1;
        return { x, y, endX, card: { left: card.left, right: card.right, top: card.top, bottom: card.bottom },
          text: element.textContent.trim().slice(0, 40), hit: `${hit.tagName.toLowerCase()}.${[...hit.classList].slice(0, 2).join(".")}`,
          visibility: style.visibility, userSelect: style.userSelect, pointerEvents: style.pointerEvents, id: element.closest(".node-card").dataset.id };
      }
      return null;
    }, selector);
    if (!target) { say(`${kind}: none in the frame`, {}); continue; }
    const note = `"${target.text}"; pressed on ${target.hit}; visibility ${target.visibility}, pointer-events ${target.pointerEvents}`;
    await clear(page);
    await dragPath(page, target, [{ x: target.endX, y: target.y }], { steps: 8 });
    await page.mouse.up();
    say(`${kind}: dragged inside, first letter to last`, { ...(await readSelection(page)), ends: await ends() }, note);
    // The same drag carried out of the card: onto the ground below the card, then over another card.
    await clear(page);
    const ground = await groundSpot(page, [{ x: target.x, y: target.y }]);
    const other = (await cardsInFrame(page)).find(c => c.id !== target.id);
    await dragPath(page, target, [{ x: target.endX, y: target.y }], { steps: 8 });
    const inside = await readSelection(page);
    if (ground) await page.mouse.move(ground.x, ground.y, { steps: 8 });
    const onGround = { ...(await readSelection(page)), ends: await ends() };
    if (other) await page.mouse.move(mid(other.card).x, mid(other.card).y, { steps: 8 });
    const overOther = { ...(await readSelection(page)), ends: await ends() };
    await page.mouse.up();
    const released = { ...(await readSelection(page)), ends: await ends() };
    say(`${kind}: carried out, inside`, inside);
    say(`${kind}: carried out, on the ground (held)`, onGround);
    say(`${kind}: carried out, over another card (held)`, overOther);
    say(`${kind}: carried out, let go`, released);
  }
  // Where the look hides a description (`visibility: hidden`), a press there is on the card's box, not on text.
  const hidden = await page.evaluate(() => {
    const frame = document.querySelector("#main").getBoundingClientRect();
    for (const element of document.querySelectorAll("#map-container .node-card .local-reading-prose")) {
      if (getComputedStyle(element).visibility === "visible") continue;
      const range = document.createRange(); range.selectNodeContents(element);
      const r = [...range.getClientRects()].find(r => r.width > 40);
      if (!r || r.left < frame.left + 20 || r.right > frame.right - 20 || r.top < frame.top + 80 || r.bottom > frame.bottom - 100) continue;
      const x = r.left + 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
      if (hit?.closest(".node-card") !== element.closest(".node-card")) continue;
      return { x, y, endX: Math.min(r.right, frame.right - 30), hit: `${hit.tagName.toLowerCase()}.${[...hit.classList].slice(0, 2).join(".")}` };
    }
    return null;
  });
  if (hidden) {
    await clear(page);
    const ground = await groundSpot(page, [hidden]);
    await dragPath(page, hidden, [{ x: hidden.endX, y: hidden.y }], { steps: 8 });
    const inside = await readSelection(page);
    if (ground) await page.mouse.move(ground.x, ground.y, { steps: 8 });
    await page.mouse.up();
    say("a hidden description: dragged along it, held", inside, `pressed on ${hidden.hit}`);
    say("a hidden description: carried onto the ground, let go", { ...(await readSelection(page)), ends: await ends() });
  } else say("a hidden description: none in the frame", {});
}

/**
 * The pictures: the begin table's cross-card drag, from a card's text over four others and onto the ground, released;
 * then a click on the ground. `<label>-drag-across.png` and `<label>-ground-click.png`, made the same way on either build.
 */
async function pictureRows(page, folder, label) {
  const cards = await cardsWithText(page);
  const a = cards.find(c => c.plain || c.name);
  const t = a.plain ?? a.name;
  const ground = await groundSpot(page);
  const others = cards.filter(c => c !== a).slice(0, 4).map(c => mid(c.card));
  await clear(page);
  await dragPath(page, { x: t.x + 2, y: t.y + t.h / 2 }, [...others, ground]);
  await page.mouse.up();
  await page.waitForTimeout(300);
  say("pictured: a drag from a card's text over four others onto the ground", await readSelection(page));
  await page.screenshot({ path: path.join(folder, `${label}-drag-across.png`) });
  const spot = await groundSpot(page);
  await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(300);
  say("pictured: then a click on the ground", await readSelection(page));
  await page.screenshot({ path: path.join(folder, `${label}-ground-click.png`) });
}

/** The plain page: text blocks absolutely placed out of document order, a button, a sidebar, a field: the browser's own behaviour. */
async function plainRows(page) {
  await page.setContent(`<!doctype html><style>body{margin:0;font:14px sans-serif}#side{position:fixed;left:0;top:0;width:200px;height:100%;background:#eee}
    #ground{position:absolute;left:220px;top:0;right:0;bottom:0}.card{position:absolute;width:200px;border:1px solid #888;padding:6px}
    </style><div id="side"><p id="sidetext">Sidebar words for a drag to begin in</p><input id="field" value="a field's own words"></div>
    <div id="ground"><div class="card" id="c3" style="left:400px;top:300px"><b>third.ts</b><p>Third card's description text</p><button id="btn3">More</button></div>
    <div class="card" id="c1" style="left:40px;top:40px"><b>first.ts</b><p>First card's description text</p><button id="btn1">More</button></div>
    <div class="card" id="c2" style="left:420px;top:60px"><b>second.ts</b><p>Second card's description text</p><button id="btn2">More</button></div>
    <div class="card" id="c4" style="left:40px;top:420px"><button id="nb" style="font:inherit;border:0;background:none;padding:0">named.ts</button><br><button id="nbt" style="font:inherit;border:0;background:none;padding:0;user-select:text">texted.ts</button></div></div>`);
  const box = async selector => { const b = await page.locator(selector).boundingBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const read = () => page.evaluate(() => { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null; return { collapsed: s.isCollapsed, length: s.toString().length, cards: r ? [...document.querySelectorAll(".card")].filter(c => r.intersectsNode(c)).length : 0, sidebar: r ? r.intersectsNode(document.querySelector("#side")) : false, sample: s.toString().replace(/\s+/g, " ").slice(0, 60) }; });
  const p1 = await box("#c1 p"), c2 = await box("#c2"), c3 = await box("#c3");
  await clear(page); await dragPath(page, { x: p1.x + 2, y: p1.y + p1.h / 2 }, [{ x: p1.x + p1.w - 2, y: p1.y + p1.h / 2 }]); await page.mouse.up();
  say("plain: drag within one block's text", await read());
  await clear(page); await dragPath(page, { x: p1.x + 2, y: p1.y + p1.h / 2 }, [mid(c2), mid(c3), { x: 1000, y: 600 }]); await page.mouse.up();
  say("plain: drag from one block over others onto blank", await read());
  const b1 = await box("#c1 b");
  await clear(page); await page.mouse.dblclick(b1.x + 4, b1.y + b1.h / 2); say("plain: double-click a name", await read());
  await clear(page); await page.mouse.click(b1.x + 4, b1.y + b1.h / 2, { clickCount: 3 }); say("plain: triple-click a name", await read());
  await clear(page); await page.keyboard.down("Shift"); await page.mouse.click(c2.x + 20, c2.y + 30); await page.keyboard.up("Shift"); say("plain: Shift-click, nothing standing", await read());
  await clear(page); await dragPath(page, { x: p1.x + 2, y: p1.y + p1.h / 2 }, [{ x: p1.x + p1.w / 2, y: p1.y + p1.h / 2 }]); await page.mouse.up();
  await page.keyboard.down("Shift"); await page.mouse.click(c3.x + 20, c3.y + 30); await page.keyboard.up("Shift"); say("plain: Shift-click another block, a selection standing", await read());
  await clear(page); await page.locator("#btn1").focus(); await page.keyboard.press("Control+A"); say("plain: Ctrl+A, focus on a button", await read());
  const side = await box("#sidetext");
  await clear(page); await dragPath(page, { x: side.x + 3, y: side.y + side.h / 2 }, [mid(c2), mid(c3)]); await page.mouse.up(); say("plain: drag from the sidebar over the blocks", await read());
  for (const [label, selector] of [["a button's text", "#nb"], ["a button's text under user-select: text", "#nbt"]]) {
    const b = await box(selector);
    await clear(page); await dragPath(page, { x: b.x + 1, y: b.y + b.h / 2 }, [{ x: b.x + b.w - 1, y: b.y + b.h / 2 }]); await page.mouse.up();
    say(`plain: drag across ${label}`, await read());
    await clear(page); await page.mouse.dblclick(b.x + b.w / 3, b.y + b.h / 2);
    say(`plain: double-click ${label}`, await read());
  }
  const standing = async () => page.evaluate(() => { const s = getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(document.querySelector("#ground")); s.addRange(r); });
  for (const [name, act] of [
    ["plain end: click on blank", () => page.mouse.click(1000, 600)],
    ["plain end: press on blank and drag", async () => { await dragPath(page, { x: 1000, y: 600 }, [{ x: 900, y: 560 }]); await page.mouse.up(); }],
    ["plain end: click on a block's text", () => page.mouse.click(p1.x + 10, p1.y + p1.h / 2)],
    ["plain end: press on a button", async () => { const b = await box("#btn2"); await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down(); }],
    ["plain end: click on the sidebar's text", () => page.mouse.click(side.x + 4, side.y + side.h / 2)],
    ["plain end: Escape", () => page.keyboard.press("Escape")],
    ["plain end: wheel", () => page.mouse.wheel(0, 100)]
  ]) { await clear(page); await standing(); await act(); say(name, await read()); await page.mouse.up(); }
}

async function runPart(part, look) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (part === "plain") await plainRows(page);
    else if (part === "owner") {
      await open(page, { search: true });
      await page.waitForTimeout(1500);
      // The look's place names the pictures' prefix here, `before` or `after`: they are saved beside this file.
      await ownerRows(page, cdp, here, look);
    } else {
      await open(page);
      await settle(page, 800);
      if (look !== "reading") { await toLook(page, look); await settle(page, 800); }
      if (part === "begin") await beginRows(page);
      else if (part === "end") await endRows(page);
      else if (part === "copy") await copyRows(page, context);
      else if (part === "slow") await slowRows(page, cdp);
      else if (part === "farther") await fartherRows(page);
      else if (part === "picture") await pictureRows(page, here, process.argv[4] ?? "probe");
    }
  } catch (error) {
    say(`${part} stopped`, { error: String(error).slice(0, 300) });
  } finally {
    await context.close();
  }
}

try {
  // `begin+end+copy` runs those parts one after another, each on a fresh page.
  for (const one of part.split("+")) await runPart(one, look);
  process.stdout.write(JSON.stringify(rows, null, 1) + "\n");
} finally {
  await browser.close();
  server.kill();
}
