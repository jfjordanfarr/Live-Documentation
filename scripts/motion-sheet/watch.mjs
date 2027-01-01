#!/usr/bin/env node
/**
 * @file watch.mjs
 * @description Lets somebody who can only read still pictures see how a page moves: it does with the mouse and the keys
 * what it is told (hand.mjs), and lays out one picture for every few percent of the window that changed, with the curve
 * of change under them (look.mjs). The owner's idea of December 30, 2026. Until January 1, 2027 it took three commands
 * and a running window, and was hardly used for it.
 *
 * npm run motion:watch -- <address or page> <out.jpg> '<acts>' ['<acts>' ...] [--change 5] [--columns 4] [--most 24] [--size 1600x900] [--keep <folder>]
 * Each list of acts makes a sheet of its own (out.jpg, out-2.jpg, ...), and the window goes on from one to the next:
 * [{"do":"click","to":[513,403]}], and move, drag, wheel, key, wait, still, open and picture, as hand.mjs has them. It
 * waits until the picture is still after each list, and says the time of every jump and how long the page was busy.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), given = process.argv.slice(2), options = new Map(), plain = [];
for (let i = 0; i < given.length; i++) if (given[i].startsWith("--")) options.set(given[i], given[++i]); else plain.push(given[i]);
const [address, out, ...lists] = plain;
if (!address || !out || !lists.length) { console.error("Usage: npm run motion:watch -- <address or page> <out.jpg> '<acts>' ['<acts>' ...] [--change 5] [--columns 4] [--most 24] [--size 1600x900] [--keep <folder>]"); process.exit(1); }
const acts = lists.map(list => JSON.parse(list)), to = /^[a-z]+:\/\//u.test(address) ? address : pathToFileURL(path.resolve(address)).href;
const folder = options.get("--keep") ?? fs.mkdtempSync(path.join(os.tmpdir(), "motion-watch-"));
const port = await new Promise(resolve => { const probe = net.createServer().listen(0, "127.0.0.1", () => { const { port: free } = probe.address(); probe.close(() => resolve(free)); }); });
const hand = spawn(process.execPath, [path.join(here, "hand.mjs"), folder, to, "--port", String(port), "--size", options.get("--size") ?? "1600x900"], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => { hand.stdout.on("data", text => { if (String(text).includes("ready")) resolve(); }); hand.on("exit", code => reject(new Error(`The window closed before it was ready (${code}).`))); });
const ask = async list => { const answer = await fetch(`http://127.0.0.1:${port}/`, { method: "POST", body: JSON.stringify(list) }), text = await answer.text(); if (!answer.ok) throw new Error(text.trim()); return text; };
try {
  for (const [i, list] of acts.entries()) {
    const sheet = i ? out.replace(/(\.[^.]+)?$/u, `-${i + 1}$1`) : out, { began, took, watch } = JSON.parse(await ask([...list, { do: "still" }]));
    const args = ["--from", String(began), "--to", String(began + took), "--change", options.get("--change") ?? "5", "--columns", options.get("--columns") ?? "4", "--most", options.get("--most") ?? "24"];
    const look = spawn(process.execPath, [path.join(here, "look.mjs"), folder, sheet, ...args], { stdio: ["ignore", "pipe", "inherit"] }); let said = ""; look.stdout.on("data", text => { said += text; }); const code = await new Promise(resolve => look.on("close", resolve)); if (code) throw new Error(`No sheet was made (${code}).`);
    const { pictures, kept, jumps } = JSON.parse(said), { worst, over34, frames, busy } = watch ?? {};
    console.log(`${sheet}: ${(took / 1000).toFixed(1)} s, ${pictures} pictures, ${kept} kept${jumps.length ? `; jumps of more than 12% at ${jumps.map(({ at, step }) => `${(at / 1000).toFixed(2)} s (${step}%)`).join(", ")}` : "; no jump"}; ${over34} of ${frames} frames late, the longest ${worst} ms${busy?.length ? `; busy ${busy.map(([at, long]) => `${long} ms at ${(at / 1000).toFixed(2)} s`).join(", ")}` : ""}`);
  }
} finally { await ask([{ do: "end" }]).catch(() => undefined); if (!options.has("--keep")) fs.rmSync(folder, { recursive: true, force: true }); }
