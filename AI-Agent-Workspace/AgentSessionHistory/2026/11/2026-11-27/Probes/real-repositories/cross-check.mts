// How far the standing run's peak memory can be trusted: the same generate run, measured by the run's own sampler
// (child.ts, the kernel's high-water mark read every 100 ms) and by each process's own getrusage peak at its exit.
// Run from the checkout's root, after a run of proof:real-repositories has left each corpus's leave-out list:
//   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/cross-check.mts <cache> <name>...
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { runChild } from "../../../../../../../scripts/real-repositories/child";

const [cache, ...names] = process.argv.slice(2);
const npm = process.env.npm_execpath;
if (!cache || names.length === 0 || !npm) throw new Error("give the cache and corpus names, and run under npm or npx so that npm_execpath is set");
const scratch = await fs.mkdtemp(path.join(os.tmpdir(), "peak-cross-check-"));
for (const name of names) {
  const report = path.join(scratch, `${name}.jsonl`);
  const outcome = await runChild(process.execPath, [npm, "run", "-s", "live-docs:generate", "--", "--workspace", path.join(cache, name), "--leave-out", path.join(cache, "runs", name, "leave-out.txt"), "--stored-form", path.join(scratch, `${name}.fpk`), "--stored-form-only"], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_OPTIONS: `--max-old-space-size=2048 --import=${path.join(import.meta.dirname, "peak-report.mjs")}`, PEAK_REPORT_FILE: report },
    limits: { ceilingSeconds: 1800, residentBytes: 8192 * 1048576 }
  });
  const peaks = (await fs.readFile(report, "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { argv: string[]; maxRssKiB: number });
  const largest = Math.max(...peaks.map((peak) => peak.maxRssKiB)) / 1024;
  console.log(`${name}: exit ${outcome.exitCode}, ${outcome.wallSeconds.toFixed(1)} s; sampled ${((outcome.peakResidentBytes ?? 0) / 1048576).toFixed(1)} MiB, getrusage of the largest process ${largest.toFixed(1)} MiB`);
}
await fs.rm(scratch, { recursive: true, force: true });
