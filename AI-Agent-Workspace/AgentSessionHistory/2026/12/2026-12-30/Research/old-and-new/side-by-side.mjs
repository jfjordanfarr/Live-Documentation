/**
 * @file side-by-side.mjs
 * @description Makes a film (VP8 .webm) or one picture out of others that stand side by side: node side-by-side.mjs <plan.json> <out.webm | out.jpg>
 * plan: { width, height, rate?, frames: [{ for: how many pictures of the film it lasts, cells: [{ file, x, y, w, h, crop?: [x, y, w, h] }], words: [{ text, x, y, size, colour?, align?, weight?, wide? }] }] }
 * With `wide` a text is broken into lines of that width.
 */
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http"; import { spawn } from "node:child_process"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), [planFile, out] = process.argv.slice(2), { width, height, rate = 30, frames } = JSON.parse(fs.readFileSync(planFile, "utf8"));
const server = http.createServer((request, response) => { if (request.url === "/") { response.setHeader("Content-Type", "text/html"); response.end("<!doctype html>"); } else response.end(fs.readFileSync(decodeURIComponent(request.url))); }).listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
const browser = await chromium.launch(), page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(({ width, height }) => {
  const canvas = new OffscreenCanvas(width, height), c = canvas.getContext("2d"), kept = new Map();
  const picture = async file => { if (!kept.has(file)) { kept.set(file, await createImageBitmap(await (await fetch(encodeURI(file))).blob())); if (kept.size > 24) { const [old] = kept.keys(); kept.get(old).close(); kept.delete(old); } } return kept.get(file); };
  window.draw = async list => { const done = []; for (const { cells, words = [], ground = "#0b0b0d" } of list) {
    c.fillStyle = ground; c.fillRect(0, 0, width, height); for (const { file, x, y, w, h, crop } of cells) { const image = await picture(file), [cx, cy, cw, ch] = crop ?? [0, 0, image.width, image.height]; c.drawImage(image, cx, cy, cw, ch, x, y, w, h); }
    for (const { text, x, y, size, colour = "#e8e9ec", align = "left", weight = 500, wide, behind } of words) { c.font = `${weight} ${size}px "DejaVu Sans", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = "top"; const lines = [""]; for (const word of wide ? text.split(" ") : [text]) { const more = lines.at(-1) ? lines.at(-1) + " " + word : word; if (wide && c.measureText(more).width > wide && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = more; } if (behind) { const w = Math.max(...lines.map(line => c.measureText(line).width)); c.fillStyle = behind; c.beginPath(); c.roundRect(align === "center" ? x - w / 2 - 10 : x - 10, y - 7, w + 20, lines.length * size * 1.35 + 10, 7); c.fill(); } c.fillStyle = colour; lines.forEach((line, i) => c.fillText(line, x, y + i * size * 1.35)); }
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 })).arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); done.push(btoa(s));
  } return done; };
}, { width, height });
if (/\.jpe?g$/u.test(out)) { fs.writeFileSync(out, Buffer.from((await page.evaluate(list => window.draw(list), [frames[0]]))[0], "base64")); await browser.close(); server.close(); process.exit(0); }
// The encoder that comes with Playwright.
const kept = path.join(os.homedir(), ".cache/ms-playwright"), encoder = path.join(kept, fs.readdirSync(kept).find(name => name.startsWith("ffmpeg")), "ffmpeg-linux");
const ffmpeg = spawn(encoder, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(rate), "-i", "pipe:0", "-c:v", "libvpx", "-b:v", "3600k", "-crf", "12", "-qmin", "4", "-qmax", "44", "-g", "150", "-deadline", "good", "-cpu-used", "4", "-threads", "8", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
const write = data => new Promise(resolve => ffmpeg.stdin.write(data) ? resolve() : ffmpeg.stdin.once("drain", resolve));
for (let i = 0; i < frames.length; i += 30) { const part = frames.slice(i, i + 30), drawn = await page.evaluate(list => window.draw(list), part); for (let k = 0; k < part.length; k++) { const picture = Buffer.from(drawn[k], "base64"); for (let n = 0; n < (part[k].for ?? 1); n++) await write(picture); } }
ffmpeg.stdin.end(); await new Promise(resolve => ffmpeg.once("close", resolve)); await browser.close(); server.close(); console.log(out, (frames.reduce((sum, f) => sum + (f.for ?? 1), 0) / rate).toFixed(1), "s", (fs.statSync(out).size / 1048576).toFixed(1), "MiB");
