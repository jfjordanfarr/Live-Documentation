/**
 * The owner's link in the page itself, on this worktree's build (`npm run build`, `npm run live-docs:visualize`): opened
 * fresh, then the three pops pressed one at a time as a person would, then opened fresh again. It reads the status line,
 * the address and the drawn buffers (spheres and wires as submitted to Three) at each step, and takes one picture with
 * the six files the owner named marked. A probe of 2026-12-01, historical.
 *
 *   node scripts/browser-lane.mjs --label orphans -- npx tsx --tsconfig ./tsconfig.base.json <this folder>/browser.ts
 */
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { decompressSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { observeGraph, renderedLinks, renderedNodes } from "../../../../../../../tests/e2e/force-graph-observation";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SITE = path.resolve(HERE, "../../../../../../../dist/explorer");
const NAMED = ["scripts/live-docs/board.ts", "scripts/live-docs/lint.ts", "scripts/live-docs/run-all.ts", "scripts/live-docs/visualize-rosetta.ts",
  "scripts/motion-sheet/motion-sheet.ts", "scripts/oracle/fixture.ts"];
const PORT = 8931;

async function answers(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });
}

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const graph = document.getElementById("graph-svg");
    return graph?.getAttribute("aria-busy") === "false" && !graph.hasAttribute("data-building");
  }, undefined, { timeout: 90_000 });
  await page.waitForTimeout(2500);
}

async function reading(page: Page, label: string) {
  const status = (await page.locator("#stats-line").textContent())?.trim() ?? "";
  const nodes = (await renderedNodes(page)).filter(node => node.opacity > 0);
  const links = (await renderedLinks(page)).filter(link => link.visible);
  const ends = new Set(links.flatMap(link => [link.source, link.target]));
  const files = nodes.filter(node => !node.id.startsWith("shell:") && node.directory === undefined);
  const lineless = files.filter(node => !ends.has(node.id)).map(node => node.id).sort();
  const address = decompressSnapshot(new URL(page.url()).searchParams.get("s") ?? "");
  return { label, status, spheres: files.length, wires: links.length, lineless, named: NAMED.filter(id => lineless.includes(id)),
    addressCarries: { pins: address.pinSet.entries.map(entry => entry.nodeId), directories: [...address.openDirectories] }, nodes };
}

async function press(page: Page, id: string): Promise<void> {
  // A keyboard-style activation (detail 0), which the page takes whatever the pointer's position (`bindNodeActivation`).
  await page.locator(`.force-graph-label[data-node-id="${id}"]`).first().evaluate(element => (element as HTMLButtonElement).click());
  await settled(page);
}

async function main(): Promise<void> {
  const link = fs.readFileSync(path.join(HERE, "owner-link.txt"), "utf8").trim();
  const state = new URL(link).searchParams.get("s")!;
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(PORT), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(PORT)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  const browser = await chromium.launch(browserLaunchOptions());
  const out: unknown[] = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    // tsx names its functions with `__name`, which the page does not define (as `scripts/layout-lab/scopes.ts` does).
    await context.addInitScript("window.__name = window.__name || ((target) => target)");
    await observeGraph(page);
    const url = `http://127.0.0.1:${PORT}/?s=${state}`;
    await page.goto(url);
    await settled(page);
    const strip = ({ nodes, ...rest }: Awaited<ReturnType<typeof reading>>) => rest;
    out.push(strip(await reading(page, "the link opened fresh")));
    await press(page, "shell:packages/engine/src/live-docs/history");
    out.push(strip(await reading(page, "+ press on the opened directory's bubble, history")));
    await press(page, "shell:scripts/live-docs");
    out.push(strip(await reading(page, "+ press on the shell live-docs")));
    await press(page, "shell:scripts/live-docs/inspect");
    out.push(strip(await reading(page, "+ press on the shell inspect")));
    // For the picture: the camera drawn back by the wheel until the whole picture is in the frame, then the six marked.
    const canvas = await page.locator("#graph-svg canvas").boundingBox();
    await page.mouse.move(canvas!.x + canvas!.width / 2, canvas!.y + canvas!.height / 2);
    for (let notch = 0; notch < 2; notch++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(250); }
    await settled(page);
    const popped = await reading(page, "the same, the camera drawn back for the picture");
    out.push({ label: popped.label, inFrame: popped.nodes.filter(node => NAMED.includes(node.id)).map(node => ({ id: node.id, x: Math.round(node.x), y: Math.round(node.y) })) });
    // The six marked, by their drawn places.
    await page.evaluate((marks: Array<{ id: string; x: number; y: number; r: number }>) => {
      for (const [index, mark] of [...marks].sort((a, b) => a.x - b.x).entries()) {
        const ring = document.createElement("div");
        const r = Math.max(14, mark.r + 8);
        ring.style.cssText = `position:fixed;left:${mark.x - r}px;top:${mark.y - r}px;width:${2 * r}px;height:${2 * r}px;border:2px solid #ff5a36;border-radius:50%;z-index:99999;pointer-events:none`;
        const name = document.createElement("div");
        name.textContent = mark.id.split("/").pop()!;
        // Alternate names above and below their rings, so that two near rings do not share a line.
        const above = index % 2 === 0;
        name.style.cssText = `position:fixed;left:${mark.x - 40}px;top:${above ? mark.y - r - 20 : mark.y + r + 4}px;color:#ff5a36;font:600 13px sans-serif;z-index:99999;pointer-events:none;text-shadow:0 0 3px #000`;
        document.body.append(ring, name);
      }
    }, popped.nodes.filter(node => NAMED.includes(node.id)).map(node => ({ id: node.id, x: node.x, y: node.y, r: node.screenRadius })));
    await page.screenshot({ path: path.join(HERE, "six-marked.png") });
    // A hover on two of them: what its name's title says, and which wires light.
    for (const target of ["scripts/live-docs/board.ts", "scripts/oracle/fixture.ts"]) {
      const at = (await renderedNodes(page)).find(node => node.id === target);
      if (!at) { out.push({ hover: target, drawn: false }); continue; }
      await page.mouse.move(at.x, at.y);
      await page.waitForTimeout(900);
      const label = page.locator(`.force-graph-label[data-node-id="${target}"]`).first();
      const title = await label.count() ? await label.getAttribute("title") : null;
      const name = await label.count() ? (await label.textContent())?.trim() : null;
      const wires = (await renderedLinks(page)).filter(link => link.visible && (link.source === target || link.target === target)).length;
      out.push({ hover: target, name, title, wiresTouchingIt: wires });
      await page.mouse.move(5, 5);
      await page.waitForTimeout(400);
    }
    // The same link opened fresh again: the pops are not in it.
    const again = await context.newPage();
    await observeGraph(again);
    await again.goto(url);
    await settled(again);
    out.push(strip(await reading(again, "the same link opened fresh again")));
  } finally {
    await browser.close();
    server.kill();
  }
  fs.writeFileSync(path.join(HERE, "browser-output.json"), `${JSON.stringify(out, null, 1)}\n`);
  for (const row of out as Array<{ label?: string; status?: string; spheres: number; wires: number; lineless: string[]; named: string[] }>) {
    if (row.status === undefined) { console.log(JSON.stringify(row)); continue; }
    console.log(`${row.label}: "${row.status}"; file spheres ${row.spheres}, wires ${row.wires}, line-less ${row.lineless.length}, of the six named ${row.named.length}`);
  }
}

main().catch(error => { console.error(error); process.exit(1); });
