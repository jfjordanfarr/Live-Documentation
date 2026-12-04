// Loaded with --import and --expose-gc: every LIVE_EVERY seconds forces a full collection and prints the live heap,
// so that the growth of what the run holds is seen phase by phase beside the run's own lines; at exit the same, and
// the peak resident memory. Writes a heap snapshot when the file named by SNAP_AT_FILE appears.
import fs from "node:fs";
import v8 from "node:v8";
const every = Number(process.env.LIVE_EVERY ?? 10) * 1000;
const mb = (bytes) => Math.round(bytes / 1048576);
const t0 = Date.now();
let maxLive = 0;
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1);
const timer = setInterval(() => {
  globalThis.gc();
  const u = process.memoryUsage();
  maxLive = Math.max(maxLive, u.heapUsed);
  process.stderr.write(`[live] t=${stamp()} live_MB=${mb(u.heapUsed)} rss_MB=${mb(u.rss)} external_MB=${mb(u.external)} arrayBuffers_MB=${mb(u.arrayBuffers)}\n`);
  const trigger = process.env.SNAP_AT_FILE;
  if (trigger && fs.existsSync(trigger)) {
    fs.unlinkSync(trigger);
    const file = v8.writeHeapSnapshot(process.env.SNAP_OUT ?? undefined);
    process.stderr.write(`[live] snapshot ${file}\n`);
  }
}, every);
timer.unref();
const origWrite = process.stdout.write.bind(process.stdout);
const snapOn = process.env.SNAP_ON ? process.env.SNAP_ON.split("|") : [];
process.stdout.write = (chunk, ...rest) => {
  const result = origWrite(`[t=${stamp()}] ${chunk}`, ...rest);
  for (const needle of snapOn) {
    if (String(chunk).includes(needle)) {
      const file = v8.writeHeapSnapshot(`${process.env.SNAP_OUT}-${needle.replace(/\W+/gu, "_")}.heapsnapshot`);
      process.stderr.write(`[live] snapshot ${file}\n`);
    }
  }
  return result;
};
process.on("exit", () => {
  globalThis.gc();
  if (process.env.SNAP_EXIT) process.stderr.write(`[live] snapshot ${v8.writeHeapSnapshot(process.env.SNAP_EXIT)}\n`);
  const u = process.memoryUsage();
  process.stderr.write(`[live] exit t=${stamp()} live_MB=${mb(u.heapUsed)} max_sampled_live_MB=${mb(Math.max(maxLive, u.heapUsed))} maxrss_MB=${mb(process.resourceUsage().maxRSS * 1024)} cpu_s=${((process.cpuUsage().user + process.cpuUsage().system) / 1e6).toFixed(1)}\n`);
});
