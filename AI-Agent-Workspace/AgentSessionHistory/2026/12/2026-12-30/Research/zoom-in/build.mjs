/**
 * @file build.mjs
 * @description Puts the trial page together: node build.mjs <prepared.json> <trips.json> <out.html>
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url)), [prepared, trips, out] = process.argv.slice(2);
const bundle = async (file, define) => (await build({ entryPoints: [path.join(here, file)], bundle: true, minify: true, format: "iife", target: "es2022", write: false, logLevel: "error", define })).outputFiles[0].text;
// What works out the skins, and what tunes, runs beside the page, and is part of it as text.
const code = await bundle("zoom-in.ts", { SKINS: JSON.stringify(await bundle("skins.ts", {})), TUNER: JSON.stringify(await bundle("../sound/tuner.ts", {})) });
const data = { ...JSON.parse(fs.readFileSync(prepared, "utf8")), ...JSON.parse(fs.readFileSync(trips, "utf8")) };
const safe = text => text.replace(/<\/(script)/giu, "<\\/$1");
fs.writeFileSync(out, fs.readFileSync(path.join(here, "page.html"), "utf8").replace("__DATA__", () => JSON.stringify(data).replace(/</gu, "\\u003c")).replace("__CODE__", () => safe(code)));
console.log(out, (fs.statSync(out).size / 1024).toFixed(0), "KB");
