#!/usr/bin/env node
/**
 * @file compose.mjs
 * @description Makes a film (VP8 .webm) out of what hand.mjs recorded: every picture at the moment the browser presented
 * it, the pointer drawn where the hand had it, and a strip under the page that says what the hand does. It runs in real
 * time. Only the hand's own pauses are shortened: a wait for the page is never cut.
 *
 * node compose.mjs <plan.json> <out.webm> [--rate 60] [--dry]
 * plan: { title, clips: [{ folder, from?, to?, speed?, words?, rings?: [{ from, to, x, y, w, h }] }] }; times in ms of the
 * recording's own clock. With `words` the strip says them instead of what the hand does.
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [planFile, out, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const i = rest.indexOf(name); return i < 0 ? fallback : rest[i + 1]; };
const rate = Number(option("--rate", 60)), PAUSE = 1500, W = 1600, H = 900, STRIP = 60;
const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));

/** One clip as moments of the film, each naming the moment of the recording it shows. */
function moments(clip) {
  const all = fs.readFileSync(path.join(clip.folder, "log.jsonl"), "utf8").trim().split("\n").map(line => JSON.parse(line));
  const pictures = all.filter(e => e.kind === "picture"), hand = all.filter(e => ["pointer", "press", "release", "wheel", "key"].includes(e.kind));
  const from = clip.from ?? pictures[0].at, to = clip.to ?? pictures[pictures.length - 1].at + 1800, speed = clip.speed ?? 1;
  const marks = [...pictures, ...hand].filter(e => e.at > from && e.at < to).sort((a, b) => a.at - b.at);
  // Stretches of the recording to show; a pause that the hand ends is shortened, one that the page ends is not.
  const stretches = []; let begin = from, before = from;
  for (const mark of marks) {
    if (mark.kind !== "picture" && mark.at - before > PAUSE) { stretches.push([begin, before + PAUSE / 2]); begin = mark.at - PAUSE / 2; }
    before = mark.at;
  }
  stretches.push([begin, to]);
  const frames = []; let p = 0, h = 0, notches = 0, lastWheel = -Infinity, act = "", actAt = -Infinity, pointer = { x: W / 2, y: H / 2 }, pressAt = -Infinity, wheelAt = -Infinity, step = 0, down = false;
  for (const [a, b] of stretches) for (let t = a; t < b; t += 1000 * speed / rate) {
    while (p + 1 < pictures.length && pictures[p + 1].at <= t) p++;
    while (h < hand.length && hand[h].at <= t) {
      const e = hand[h++]; if (e.x !== undefined) pointer = { x: e.x, y: e.y };
      if (e.kind === "press") { pressAt = e.at; down = true; act = e.button === "right" ? "right button held" : "press"; actAt = e.at; }
      if (e.kind === "release") { down = false; if (e.at - pressAt > 400) { act = act.startsWith("right") ? "drag, right button" : "drag"; actAt = e.at; } }
      if (e.kind === "wheel") { notches = e.at - lastWheel < 1300 && Math.sign(notches) === e.step ? notches + e.step : e.step; lastWheel = wheelAt = e.at; step = e.step; act = `wheel ${notches < 0 ? "back" : "forward"} ${Math.abs(notches)}`; actAt = e.at; }
      if (e.kind === "key") { act = `key ${e.key}`; actAt = e.at; }
    }
    const rings = (clip.rings ?? []).filter(r => t >= r.from && t <= r.to);
    frames.push({ picture: clip.folder + "/" + pictures[p].file, x: Math.round(pointer.x), y: Math.round(pointer.y), press: t - pressAt < 420 ? Math.round((t - pressAt) / 30) : -1, down, wheel: t - wheelAt < 240 ? step : 0, act: t - actAt < 1700 ? act : "", words: clip.words ?? "", speed, rings, title: clip.title ?? plan.title });
  }
  return frames;
}
/** The encoder that Playwright brings along. */
function encoder() {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(os.homedir(), ".cache/ms-playwright"), found = fs.readdirSync(root).filter(name => name.startsWith("ffmpeg-")).sort().pop();
  return path.join(root, found, "ffmpeg-linux");
}
const film = plan.clips.flatMap(moments);
console.log(out, "seconds", (film.length / rate).toFixed(1));
if (rest.includes("--dry")) process.exit(0);

const server = http.createServer((request, response) => {
  if (request.url === "/") { response.setHeader("Content-Type", "text/html"); response.end("<!doctype html>"); return; }
  const [, folder, file] = request.url.split("/"); response.end(fs.readFileSync(path.join(folder, "pictures", path.basename(file))));
}).listen(0, "127.0.0.1");
await new Promise(resolve => server.once("listening", resolve));
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(({ W, H, STRIP }) => {
  const canvas = new OffscreenCanvas(W, H + STRIP), c = canvas.getContext("2d"); let shown = "", bitmap = null;
  const text = (words, x, size, colour, align = "left", weight = 500) => { c.font = `${weight} ${size}px "DejaVu Sans", system-ui, sans-serif`; c.textAlign = align; c.fillStyle = colour; c.textBaseline = "middle"; c.fillText(words, x, H + STRIP / 2 + 1); };
  window.draw = async frames => {
    const done = [];
    for (const f of frames) {
      if (f.picture !== shown) { bitmap?.close(); bitmap = await createImageBitmap(await (await fetch("/" + f.picture)).blob()); shown = f.picture; }
      c.drawImage(bitmap, 0, 0);
      for (const r of f.rings) { c.strokeStyle = "#ffd400"; c.lineWidth = 5; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 16); c.stroke(); }
      if (f.press >= 0) { c.strokeStyle = `rgba(255,120,40,${1 - f.press / 15})`; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 8 + f.press * 1.8, 0, 7); c.stroke(); }
      if (f.wheel) { c.strokeStyle = "#ff7828"; c.lineWidth = 5; c.lineCap = "round"; for (const n of [0, 1]) { const y = f.y - f.wheel * (22 + 11 * n); c.beginPath(); c.moveTo(f.x - 9, y); c.lineTo(f.x, y - f.wheel * 9); c.lineTo(f.x + 9, y); c.stroke(); } }
      c.save(); c.translate(f.x, f.y); c.scale(1.25, 1.25); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 17); c.lineTo(4.2, 13.4); c.lineTo(7.4, 20.4); c.lineTo(10.4, 19); c.lineTo(7.3, 12.2); c.lineTo(12.6, 12.2); c.closePath(); c.fillStyle = f.down ? "#ffb48a" : "#fff"; c.strokeStyle = "#111"; c.lineWidth = 1.6; c.lineJoin = "round"; c.fill(); c.stroke(); c.restore();
      c.fillStyle = "#0b0b0d"; c.fillRect(0, H, W, STRIP);
      if (f.words) { text(f.words, 24, 24, "#ffd400", "left", 600); text(f.speed === 1 ? "real speed" : `${Math.round(1 / f.speed)} times slower`, W - 24, 20, "#b9bcc4", "right"); }
      else { text(f.title, 24, 22, "#e8e9ec", "left", 600); text(f.act, W / 2, 24, "#ff9a5c", "center", 600); text("real speed", W - 24, 20, "#8d9099", "right"); }
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 })).arrayBuffer());
      let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); done.push(btoa(s));
    }
    return done;
  };
}, { W, H, STRIP });
const ffmpeg = spawn(encoder(), ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(rate), "-i", "pipe:0", "-c:v", "libvpx", "-b:v", "3200k", "-crf", "12", "-qmin", "4", "-qmax", "44", "-g", "150", "-deadline", "good", "-cpu-used", "4", "-threads", "6", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
ffmpeg.on("close", code => { if (code) { console.error("the encoder stopped with", code); process.exit(1); } });
ffmpeg.stdin.on("error", () => undefined);
const write = data => new Promise(resolve => ffmpeg.stdin.write(data) ? resolve() : ffmpeg.stdin.once("drain", resolve));
let key = "", last = null, batch = [], plans = [];
const flush = async () => {
  const drawn = batch.length ? await page.evaluate(frames => window.draw(frames), batch) : []; batch = [];
  for (const index of plans) { if (index >= 0) last = Buffer.from(drawn[index], "base64"); await write(last); } plans = [];
};
for (const frame of film) { const k = JSON.stringify(frame); if (k === key) plans.push(-1); else { plans.push(batch.length); batch.push(frame); key = k; } if (batch.length >= 40 || plans.length > 600) await flush(); }
await flush(); ffmpeg.stdin.end();
await new Promise(resolve => ffmpeg.once("close", resolve));
await browser.close(); server.close(); console.log("written", (fs.statSync(out).size / 1048576).toFixed(1), "MiB");
