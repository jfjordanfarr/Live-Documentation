// Loaded with --import: samples memory every 50 ms and, at exit, prints the sample at which resident memory peaked,
// broken down as V8 and the kernel see it, for a measurement of where a peak lies.
import fs from "node:fs";
let peak = { rss: 0 };
const kb = (status, key) => Number((new RegExp(`${key}:\\s+(\\d+)`, "u").exec(status) ?? [])[1] ?? 0);
const timer = setInterval(() => {
  const usage = process.memoryUsage();
  if (usage.rss <= peak.rss) return;
  const status = fs.readFileSync("/proc/self/status", "utf8");
  peak = { rss: usage.rss, heapTotal: usage.heapTotal, heapUsed: usage.heapUsed, external: usage.external, arrayBuffers: usage.arrayBuffers, anon: kb(status, "RssAnon"), file: kb(status, "RssFile"), at: Math.round(process.uptime()) };
}, 50);
timer.unref();
const mb = (bytes) => Math.round(bytes / 1048576);
process.on("exit", () => {
  // With --expose-gc: what is still reachable when the run ends, a figure no collector's timing moves.
  const before = process.memoryUsage().heapUsed;
  if (typeof globalThis.gc === "function") globalThis.gc();
  console.error(`exit_heapUsed_MB ${mb(before)} exit_live_after_gc_MB ${mb(process.memoryUsage().heapUsed)}`);
  console.error(`maxrss_kb ${process.resourceUsage().maxRSS} peak_external_MB ${mb(peak.external ?? 0)} at_peak rss=${mb(peak.rss)} heapTotal=${mb(peak.heapTotal ?? 0)} heapUsed=${mb(peak.heapUsed ?? 0)} external=${mb(peak.external ?? 0)} arrayBuffers=${mb(peak.arrayBuffers ?? 0)} rssAnon=${Math.round((peak.anon ?? 0) / 1024)} rssFile=${Math.round((peak.file ?? 0) / 1024)} second=${peak.at}`);
});
