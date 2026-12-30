#!/usr/bin/env node
/**
 * @file as-it-was.mjs
 * @description Shows how the Explorer looked on any past day: builds that day's own code on that day's own repository, in a
 * folder outside this one, and photographs it. For asking what a new view lost against the ones before it, by eye.
 *
 * node AI-Agent-Workspace/scripts/as-it-was.mjs build <folder> <day…>           about a minute a day, four days at once
 * node AI-Agent-Workspace/scripts/as-it-was.mjs photograph <folder> <day…> [--view "view=local&mode=3d&layout=flow"] [--name flow] [--wait 9000]
 *
 * A day is written 2026-12-07 and means the last commit of that day on this branch. Everything a day needs is installed as
 * its own lock file says, once for each lock file. October before the 12th has no address for its 3D view: `--press "Force Graph"`
 * presses what bears those words.
 */
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), [what, given, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const at = rest.indexOf(name); return at < 0 ? fallback : rest.splice(at, 2)[1]; };
const view = option("--view", "view=local&mode=3d&layout=flow"), name = option("--name", "picture"), press = option("--press", ""), wait = Number(option("--wait", 9000)), days = rest;
if (!["build", "photograph"].includes(what) || !given || !days.length || days.some(day => !/^\d{4}-\d\d-\d\d$/u.test(day))) { console.error("as-it-was.mjs build|photograph <folder> <day…>; the head of the file says more"); process.exit(2); }
const folder = path.resolve(given); if (!path.relative(root, folder).startsWith("..")) { console.error("Choose a folder outside the repository: a scan of it would find every day in there."); process.exit(2); }

const run = (command, args, cwd, minutes = 5) => new Promise((resolve, reject) => execFile(command, args, { cwd, timeout: minutes * 60_000, maxBuffer: 1 << 28 }, (error, out, err) => error ? reject(new Error(`${command} ${args.join(" ")}: ${String(err || error).slice(-600)}`)) : resolve(out)));
/** So many at a time, in order. */
async function each(list, atOnce, act) { const left = [...list]; await Promise.all(Array.from({ length: atOnce }, async () => { while (left.length) { const one = left.shift(); try { await act(one); } catch (error) { console.log(one, "failed:", error.message); process.exitCode = 1; } } })); }
/** The packages a day was built with, by its own lock file. */
const installed = new Map();
function modulesFor(place) {
  const lock = fs.readFileSync(path.join(place, "package-lock.json")), into = path.join(folder, "modules", createHash("sha1").update(lock).digest("hex").slice(0, 12));
  if (!installed.has(into)) installed.set(into, (async () => {
    if (fs.existsSync(path.join(into, "done"))) return into;
    fs.rmSync(into, { recursive: true, force: true }); fs.mkdirSync(into, { recursive: true });
    for (const file of ["package.json", "package-lock.json", ...fs.readdirSync(path.join(place, "packages")).map(one => `packages/${one}/package.json`)]) if (fs.existsSync(path.join(place, file))) fs.cpSync(path.join(place, file), path.join(into, file));
    await run("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"], into, 10); fs.writeFileSync(path.join(into, "done"), ""); return into;
  })());
  return installed.get(into);
}
async function build(day) {
  const place = path.join(folder, day); if (fs.existsSync(path.join(place, "dist/explorer/index.html"))) { console.log(day, "is there already"); return; }
  const commit = (await run("git", ["log", "-1", "--format=%h", `--until=${day} 23:59:59`, "HEAD"], root)).trim(); fs.rmSync(place, { recursive: true, force: true }); fs.mkdirSync(place, { recursive: true });
  // Without the agents' records, which are ten times the rest and were never scanned.
  await new Promise((resolve, reject) => { const from = spawn("git", ["archive", commit, "--", ".", ":!AI-Agent-Workspace"], { cwd: root }), to = spawn("tar", ["x", "-C", place]); from.stdout.pipe(to.stdin); to.on("close", code => code ? reject(new Error(`no files of ${commit}`)) : resolve()); });
  const modules = path.join(await modulesFor(place), "node_modules"), own = path.join(place, "node_modules"); fs.mkdirSync(own);
  for (const one of fs.readdirSync(modules)) if (!one.startsWith("@live-doc")) fs.symlinkSync(path.join(modules, one), path.join(own, one));
  for (const one of fs.readdirSync(path.join(place, "packages"))) { const file = path.join(place, "packages", one, "package.json"); if (!fs.existsSync(file)) continue; const link = path.join(own, JSON.parse(fs.readFileSync(file, "utf8")).name); fs.mkdirSync(path.dirname(link), { recursive: true }); if (!fs.existsSync(link)) fs.symlinkSync(path.join(place, "packages", one), link); }
  // The scan asks git which files are ignored.
  await run("git", ["init", "-q", "."], place); await run("git", ["add", "-A"], place);
  const scripts = JSON.parse(fs.readFileSync(path.join(place, "package.json"), "utf8")).scripts, called = scripts["live-documentation:generate"] ? "live-documentation" : "live-docs";
  for (const step of ["build", `${called}:generate`, `${called}:visualize`]) await run("npm", ["run", "-s", step], place);
  fs.rmSync(path.join(place, ".git"), { recursive: true, force: true }); fs.rmSync(path.join(place, "dist/cli"), { recursive: true, force: true }); console.log(day, commit, "built");
}
async function photograph() {
  const { chromium } = createRequire(path.join(root, "package.json"))("playwright"), kinds = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml" };
  const server = http.createServer((request, response) => { const asked = decodeURIComponent(request.url.split("?")[0]), file = path.join(folder, asked.endsWith("/") ? `${asked}index.html` : asked); if (!file.startsWith(folder) || !fs.existsSync(file)) { response.statusCode = 404; response.end(); return; } response.setHeader("Content-Type", kinds[path.extname(file)] ?? "application/octet-stream"); fs.createReadStream(file).pipe(response); }).listen(0, "127.0.0.1"); await new Promise(resolve => server.once("listening", resolve));
  const browser = await chromium.launch({ args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist"], env: { ...process.env, GALLIUM_DRIVER: "d3d12", LD_LIBRARY_PATH: "/usr/lib/wsl/lib" } }); fs.mkdirSync(path.join(folder, "pictures"), { recursive: true });
  await each(days, 4, async day => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await context.newPage(); page.on("pageerror", error => console.log(day, String(error).slice(0, 160)));
    await page.goto(`http://127.0.0.1:${server.address().port}/${day}/dist/explorer/?${view}`); await page.waitForTimeout(wait); if (press) { await page.getByText(press, { exact: true }).first().click(); await page.waitForTimeout(wait); }
    const out = path.join(folder, "pictures", `${day}-${name}.jpg`); await page.screenshot({ path: out, type: "jpeg", quality: 88 }); await context.close(); console.log(out);
  });
  await browser.close(); server.close();
}
if (what === "build") await each(days, 4, build); else await photograph();
