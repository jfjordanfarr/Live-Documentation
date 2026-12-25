/**
 * Counts, from the drawn paths of two builds of the Explorer, how often a line crosses another in pictures of one to three
 * held files, and how often at an angle under 25 degrees, where the eye slips from one line to the other. The files are
 * taken evenly from each scan; a further one is a neighbour of the last.
 *
 *   node scripts/browser-lane.mjs --label follow --max-seconds 110 -- npx tsx --tsconfig tsconfig.base.json <this file> <pages of one build> <pages of the other> <name of a page>=<its scan.fpk> ...
 */
import { chromium } from "@playwright/test";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { linkCode } from "../../../../../../../tests/e2e/link-state";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";

const dirs = process.argv.slice(2, 4), EVERY = 7, scenes: Array<{ page: string; held: string[] }> = [];
for (const [page, scan] of process.argv.slice(4).map(each => each.split("="))) {
  const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
  const users = new Map(files.map(node => [node.id, new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : (id as { id?: string; target?: string }).id ?? ""))]));
  for (const many of [1, 2, 3]) for (let i = 0; i < EVERY; i++) {
    const held = [files[Math.floor((i + 0.5) * files.length / EVERY)].id];
    while (held.length < many) { const next = [...users.get(held.at(-1)!) ?? []].find(id => users.has(id) && !held.includes(id)); if (!next) break; held.push(next); }
    if (held.length === many) scenes.push({ page, held });
  }
}
const measure = () => {
  const lines = [...document.querySelectorAll<SVGPathElement>(".thing-line")], k = Math.abs(lines[0]?.getScreenCTM()?.a ?? 1);
  type Seg = { l: number; x0: number; y0: number; x1: number; y1: number };
  const ends: number[][] = [], segs: Seg[] = [], cell = 12, grid = new Map<string, Seg[]>(); let length = 0;
  lines.forEach((path, l) => { const all = path.getTotalLength(), n = Math.max(4, Math.ceil(all * k / 5)); length += all * k; let p = path.getPointAtLength(0); ends[l] = [p.x * k, p.y * k];
    for (let i = 1; i <= n; i++) { const q = path.getPointAtLength(all * i / n), seg = { l, x0: p.x * k, y0: p.y * k, x1: q.x * k, y1: q.y * k }; segs.push(seg); const key = `${Math.floor((seg.x0 + seg.x1) / 2 / cell)},${Math.floor((seg.y0 + seg.y1) / 2 / cell)}`; (grid.get(key) ?? grid.set(key, []).get(key)!).push(seg); p = q; }
    ends[l].push(p.x * k, p.y * k); });
  const near = (a: number[], x: number, y: number) => Math.hypot(a[0] - x, a[1] - y) < 16 || Math.hypot(a[2] - x, a[3] - y) < 16;
  let crossings = 0, shallow = 0; const seen = new Set<string>();
  for (const s of segs) { const cx = Math.floor((s.x0 + s.x1) / 2 / cell), cy = Math.floor((s.y0 + s.y1) / 2 / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const t of grid.get(`${cx + dx},${cy + dy}`) ?? []) { if (t.l <= s.l) continue;
      const ax = s.x1 - s.x0, ay = s.y1 - s.y0, bx = t.x1 - t.x0, by = t.y1 - t.y0, d = ax * by - ay * bx; if (Math.abs(d) < 1e-9) continue;
      const u = ((t.x0 - s.x0) * by - (t.y0 - s.y0) * bx) / d, v = ((t.x0 - s.x0) * ay - (t.y0 - s.y0) * ax) / d; if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const x = s.x0 + u * ax, y = s.y0 + u * ay; if (near(ends[s.l], x, y) || near(ends[t.l], x, y)) continue;
      // Two lines of one pin lie on one another where they leave it: that is no crossing.
      const [a, b] = [ends[s.l], ends[t.l]], one = [[0, 1], [2, 3]].some(([i, j]) => Math.hypot(a[i] - b[i], a[j] - b[j]) < 2 && Math.abs(y - a[j]) < 6); if (one) continue;
      const key = `${s.l},${t.l},${Math.round(x / 12)},${Math.round(y / 12)}`; if (seen.has(key)) continue; seen.add(key);
      crossings++; const angle = Math.asin(Math.min(1, Math.abs(d) / Math.hypot(ax, ay) / Math.hypot(bx, by))) * 180 / Math.PI; if (angle < 25) shallow++; } }
  return { lines: lines.length, length: Math.round(length), crossings, shallow };
};
const browser = await chromium.launch(browserLaunchOptions()), sums: Record<string, number[]> = {};
for (const dir of dirs) await Promise.all([0, 1, 2, 3, 4].map(async lane => { const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); await page.addInitScript("globalThis.__name = f => f");
  for (const [n, scene] of scenes.entries()) { if (n % 5 !== lane) continue;
    await page.goto("about:blank"); await page.goto(`file://${dir}/${scene.page}.html#s=${linkCode({ start: "cards", held: scene.held } as never)}`); await page.locator("#map-container .thing-card").first().waitFor({ timeout: 20000 }); await page.waitForTimeout(350);
    const found = await page.evaluate(measure); (sums[`${scene.held.length} held\t${dir.split("/").pop()}`] ??= [0, 0, 0, 0, 0]).forEach((_, i, all) => { all[i] += [1, found.lines, found.length, found.crossings, found.shallow][i]; }); } }));
for (const [name, [n, ...rest]] of Object.entries(sums).sort()) console.log(name.padEnd(26), `${n} pictures, a picture:`, ["lines", "length", "crossings", "shallow"].map((word, i) => `${word} ${(rest[i] / n).toFixed(1)}`).join("  "));
await browser.close();
