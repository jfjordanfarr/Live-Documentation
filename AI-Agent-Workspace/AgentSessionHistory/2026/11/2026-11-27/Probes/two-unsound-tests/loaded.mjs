// Runs a command `times` times, one after another. Before each run it starts `burners` child processes that spin on
// a processor; after the run, or at three minutes, whichever is first, it kills them and waits until every one is
// gone, so that the machine is never left loaded between runs. Prints each run's matching lines and the load average.
// Usage: node loaded.mjs <burners> <times> <pattern to report> -- <command> [args...]
// The root's bound of 2026-11-27: at most 12 burners on this 20-processor machine, at most three minutes at a time.
import { fork, spawnSync } from "node:child_process";
import { loadavg } from "node:os";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "--burn") {
  for (;;) Math.sqrt(Math.random());
}

const [burnersText, timesText, pattern, separator, command, ...args] = process.argv.slice(2);
if (separator !== "--") throw new Error("usage: loaded.mjs <burners> <times> <pattern> -- <command> [args...]");
const count = Number(burnersText);
if (count > 12) throw new Error("at most 12 burners");
const self = fileURLToPath(import.meta.url);
const wanted = new RegExp(pattern, "u");
const RUN_LIMIT_MS = 3 * 60 * 1000;
const WARM_MS = count ? 5000 : 0;

for (let i = 1; i <= Number(timesText); i += 1) {
  const burners = Array.from({ length: count }, () => fork(self, ["--burn"], { stdio: "ignore" }));
  const gone = burners.map((b) => new Promise((resolve) => b.once("exit", resolve)));
  const kill = () => burners.forEach((b) => b.kill("SIGKILL"));
  process.once("exit", kill);
  try {
    // Let the load rise before the run; the run's own limit keeps the whole within three minutes.
    if (WARM_MS) await new Promise((resolve) => setTimeout(resolve, WARM_MS));
    const load = loadavg()[0];
    const run = spawnSync(command, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: RUN_LIMIT_MS - WARM_MS, killSignal: "SIGKILL" });
    const lines = `${run.stdout}\n${run.stderr}`.split("\n").filter((line) => wanted.test(line));
    console.log(`run ${i} burners ${count} load ${load.toFixed(1)} status ${run.status}${run.error ? ` (${run.error.code})` : ""} | ${lines.map((l) => l.trim()).join(" | ")}`);
  } finally {
    kill();
    await Promise.all(gone);
    process.removeListener("exit", kill);
  }
}
