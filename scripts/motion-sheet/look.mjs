#!/usr/bin/env node
/**
 * @file look.mjs
 * @description Turns a recording of hand.mjs into something a reader of still pictures can follow: it goes through every
 * picture the browser presented, keeps one each time enough of the window has changed since the one kept before, and
 * lays the kept ones out in order, each with its time. Under them stands how much changed from picture to picture, so
 * that a jump shows as a spike and an even move as a low hill.
 *
 * node look.mjs <folder> <out.jpg> [--from <ms>] [--to <ms>] [--change 4] [--columns 4] [--most 24] [--crop x,y,w,h] [--every ms]
 * --change: how much of the window, in percent, has to differ before another picture is kept.
 */
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [folder, out, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const i = rest.indexOf(name); return i < 0 ? fallback : rest[i + 1]; };
const entries = fs.readFileSync(path.join(folder, "log.jsonl"), "utf8").trim().split("\n").map(line => JSON.parse(line));
const from = Number(option("--from", 0)), to = Number(option("--to", Infinity));
const all = entries.filter(e => e.kind === "picture");
// The picture that stood when the span began comes first.
const before = all.filter(e => e.at < from).slice(-1);
const span = [...before, ...all.filter(e => e.at >= from && e.at <= to)];
const acts = entries.filter(e => e.at >= from && e.at <= to && ["press", "wheel", "key"].includes(e.kind));
const pointers = entries.filter(e => ["pointer", "press", "wheel"].includes(e.kind) && e.at <= to);
const settings = {
  change: Number(option("--change", 4)), columns: Number(option("--columns", 4)), most: Number(option("--most", 24)),
  crop: option("--crop", "")?.split(",").map(Number).filter(n => !Number.isNaN(n)), every: Number(option("--every", 0)), wide: Number(option("--wide", 2400))
};
const server = http.createServer((request, response) => {
  if (request.url === "/") { response.setHeader("Content-Type", "text/html"); response.end("<canvas></canvas>"); return; }
  response.end(fs.readFileSync(path.join(folder, "pictures", path.basename(request.url))));
}).listen(0, "127.0.0.1");
await new Promise(resolve => server.once("listening", resolve));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", m => console.log(m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const result = await page.evaluate(async ({ span, acts, pointers, settings, from }) => {
  const W = 200, H = 112, small = new OffscreenCanvas(W, H), s = small.getContext("2d", { willReadFrequently: true });
  const read = async file => createImageBitmap(await (await fetch("/" + file)).blob());
  const grey = bitmap => { s.drawImage(bitmap, 0, 0, W, H); const d = s.getImageData(0, 0, W, H).data, g = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2]; return g; };
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 7) n++; return 100 * n / a.length; };
  const kept = [], curve = []; let previous = null, anchor = null, lastKept = -Infinity;
  for (let i = 0; i < span.length; i++) {
    const bitmap = await read(span[i].file), g = grey(bitmap); bitmap.close();
    const step = previous ? differ(previous, g) : 0; curve.push({ at: span[i].at, step });
    const since = anchor ? differ(anchor, g) : 100;
    if (settings.every ? span[i].at - lastKept >= settings.every : since >= settings.change || i === span.length - 1) { kept.push({ ...span[i], since }); anchor = g; lastKept = span[i].at; }
    previous = g;
  }
  let chosen = kept;
  if (kept.length > settings.most) { chosen = []; for (let i = 0; i < settings.most; i++) chosen.push(kept[Math.round(i * (kept.length - 1) / (settings.most - 1))]); }
  const first = await read(span[0].file), [cx, cy, cw, ch] = settings.crop.length === 4 ? settings.crop : [0, 0, first.width, first.height];
  const cell = Math.floor(settings.wide / settings.columns), tall = Math.round(cell * ch / cw), rows = Math.ceil(chosen.length / settings.columns), graph = 170;
  const canvas = new OffscreenCanvas(settings.wide, rows * tall + graph), c = canvas.getContext("2d");
  c.fillStyle = "#000"; c.fillRect(0, 0, canvas.width, canvas.height);
  const zero = from || span[0].at;
  for (let i = 0; i < chosen.length; i++) {
    const x = (i % settings.columns) * cell, y = Math.floor(i / settings.columns) * tall, bitmap = await read(chosen[i].file);
    c.imageSmoothingQuality = "high"; c.drawImage(bitmap, cx, cy, cw, ch, x + 1, y + 1, cell - 2, tall - 2); bitmap.close();
    const p = pointers.filter(e => e.at <= chosen[i].at).pop();
    if (p) { const px = x + (p.x - cx) * cell / cw, py = y + (p.y - cy) * tall / ch; if (px > x && px < x + cell && py > y && py < y + tall) { c.strokeStyle = "#ffe600"; c.lineWidth = 3; c.beginPath(); c.arc(px, py, 9, 0, 7); c.stroke(); } }
    const notches = acts.filter(e => e.kind === "wheel" && e.at <= chosen[i].at).reduce((n, e) => n + e.step, 0);
    const label = `${i + 1} · ${((chosen[i].at - zero) / 1000).toFixed(2)} s` + (notches ? ` · wheel ${notches > 0 ? "+" : ""}${notches}` : "");
    c.font = "600 22px sans-serif"; const w = c.measureText(label).width + 16; c.fillStyle = "rgba(0,0,0,.82)"; c.fillRect(x + 1, y + tall - 33, w, 32); c.fillStyle = "#ffe600"; c.fillText(label, x + 9, y + tall - 10);
  }
  // The curve of change.
  const top = rows * tall + 8, base = canvas.height - 26, t0 = zero, t1 = Math.max(span[span.length - 1].at, zero + 1), X = t => 40 + (settings.wide - 60) * (t - t0) / (t1 - t0), peak = Math.max(8, ...curve.map(e => e.step));
  c.fillStyle = "#111"; c.fillRect(0, rows * tall, canvas.width, graph); c.fillStyle = "#5fd0ff";
  for (const e of curve) if (e.at >= t0) c.fillRect(X(e.at) - 1, base - (base - top) * e.step / peak, 2, (base - top) * e.step / peak);
  c.fillStyle = "#ff8a3d"; for (const e of acts) c.fillRect(X(e.at) - 1, base, 3, 9);
  c.fillStyle = "#aaa"; c.font = "16px sans-serif"; const tick = Math.max(0.25, Math.ceil((t1 - t0) / 1000 / 16 * 4) / 4);
  for (let t = 0; t <= (t1 - t0) / 1000; t += tick) c.fillText(t.toFixed(2), X(t0 + t * 1000), canvas.height - 3);
  c.fillText(peak.toFixed(0) + "%", 2, top + 12);
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.86 }), bytes = new Uint8Array(await blob.arrayBuffer());
  let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const gaps = curve.map((e, i) => i ? Math.round(e.at - curve[i - 1].at) : 0);
  const jumps = curve.map((e, i) => ({ at: Math.round(e.at - zero), step: Math.round(e.step * 10) / 10, gap: gaps[i] })).filter(e => e.step > 12).slice(0, 30);
  return { data: btoa(text), pictures: span.length, kept: kept.length, shown: chosen.map(e => Math.round(e.at - zero)), jumps, wide: canvas.width, tall: canvas.height };
}, { span, acts, pointers, settings, from: from || 0 });
fs.writeFileSync(out, Buffer.from(result.data, "base64")); delete result.data;
console.log(JSON.stringify(result));
await browser.close(); server.close();
