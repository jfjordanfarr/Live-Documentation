// Preload for cross-check.mts: each Node process writes its own peak resident size, by the operating system's
// accounting (getrusage), to the file PEAK_REPORT_FILE names, when it exits.
import { appendFileSync } from "node:fs";

const out = process.env.PEAK_REPORT_FILE;
process.on("exit", () => {
  if (!out) return;
  appendFileSync(out, `${JSON.stringify({ pid: process.pid, argv: process.argv.slice(1, 3), maxRssKiB: process.resourceUsage().maxRSS })}\n`);
});
