/**
 * Runs one command in a child process under a wall-clock ceiling and a cap on resident memory, and measures it.
 *
 * Measured: wall time, from the spawn to the exit; and the peak resident memory of the largest single process the
 * command started, from the kernel's own high-water mark of each process (`VmHWM` in `/proc/<pid>/status`), read every
 * {@link SAMPLE_MILLISECONDS}. A high-water mark misses no peak between two readings; only growth in the last interval
 * before a process exits goes unseen. The cap is held against the sum of the processes' present resident memory
 * (`VmRSS`), since all of them share the machine. Both readings exist on Linux alone: elsewhere the memory is not
 * measured, the cap is not held, and the outcome says so, rather than a figure being guessed.
 *
 * The command's processes are one group, so that a run stopped at a limit is stopped whole, whatever it started.
 *
 * @module
 */
import { spawn, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import process from "node:process";

/** How often the processes' memory is read, in milliseconds. */
export const SAMPLE_MILLISECONDS = 100;

/** The limits a run is held to. */
export interface ChildLimits {
  /** Wall-clock seconds after which the run is stopped. */
  ceilingSeconds: number;
  /** Bytes of resident memory, summed over the run's processes, past which the run is stopped. */
  residentBytes: number;
}

/** How a run ended and what it cost. */
export interface ChildOutcome {
  /** The exit code, when the process exited by itself. */
  exitCode: number | null;
  /** The signal that ended it, when one did. */
  signal: string | null;
  /** The limit the run was stopped at, when it was. */
  stoppedAt?: "time" | "memory";
  /** Error starting the process at all, such as a missing program. */
  startError?: string;
  wallSeconds: number;
  /** The largest high-water mark of resident memory among the run's processes, in bytes; absent where it cannot be read. */
  peakResidentBytes?: number;
  /** Whether memory could be read on this platform, and so whether the cap was held. */
  memoryMeasured: boolean;
  stdout: string;
  stderr: string;
}

/** Runs `command args` in `cwd` with `env`, held to `limits`, and gathers its output. Never throws for the command's sake. */
export async function runChild(command: string, args: readonly string[], options: { cwd: string; env: NodeJS.ProcessEnv; limits: ChildLimits; shell?: boolean }): Promise<ChildOutcome> {
  const memoryMeasured = process.platform === "linux" && fs.existsSync("/proc/self/status");
  const started = performance.now();
  let peakResidentBytes: number | undefined;
  let stoppedAt: ChildOutcome["stoppedAt"];

  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
      windowsHide: true,
      shell: options.shell ?? false
    });
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr += chunk; });

    const stop = (limit: "time" | "memory"): void => {
      if (stoppedAt !== undefined || child.pid === undefined) return;
      stoppedAt = limit;
      stopGroup(child.pid);
    };
    const sample = (): void => {
      if (!memoryMeasured || child.pid === undefined) return;
      const reading = readGroupMemory(child.pid);
      if (reading.peak > 0) peakResidentBytes = Math.max(peakResidentBytes ?? 0, reading.peak);
      if (reading.present > options.limits.residentBytes) stop("memory");
    };
    const sampler = setInterval(sample, SAMPLE_MILLISECONDS);
    const ceiling = setTimeout(() => stop("time"), options.limits.ceilingSeconds * 1000);

    const finish = (outcome: Pick<ChildOutcome, "exitCode" | "signal"> & { startError?: string }): void => {
      if (settled) return;
      settled = true;
      clearInterval(sampler);
      clearTimeout(ceiling);
      resolve({
        ...outcome,
        ...(stoppedAt !== undefined ? { stoppedAt } : {}),
        wallSeconds: (performance.now() - started) / 1000,
        ...(peakResidentBytes !== undefined ? { peakResidentBytes } : {}),
        memoryMeasured,
        stdout,
        stderr
      });
    };
    child.on("error", (error) => finish({ exitCode: null, signal: null, startError: error.message }));
    child.on("close", (exitCode, signal) => finish({ exitCode, signal }));
  });
}

/**
 * The memory of every process in the group led by `leader`, from `/proc`: the largest high-water mark of any one of
 * them, and the sum of their present resident sizes, in bytes. A process that ends while it is read is passed over.
 */
function readGroupMemory(leader: number): { peak: number; present: number } {
  let peak = 0;
  let present = 0;
  let entries: string[];
  try {
    entries = fs.readdirSync("/proc");
  } catch {
    return { peak, present };
  }
  for (const entry of entries) {
    if (!/^\d+$/u.test(entry)) continue;
    try {
      const stat = fs.readFileSync(`/proc/${entry}/stat`, "utf8");
      // The fields after the command's name, which is in parentheses and may hold spaces: state, parent, group.
      const group = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[2]);
      if (group !== leader) continue;
      const status = fs.readFileSync(`/proc/${entry}/status`, "utf8");
      peak = Math.max(peak, kilobytes(status, "VmHWM") * 1024);
      present += kilobytes(status, "VmRSS") * 1024;
    } catch {
      // The process ended between the listing and the read.
    }
  }
  return { peak, present };
}

function kilobytes(status: string, field: string): number {
  const match = new RegExp(`^${field}:\\s+(\\d+) kB`, "mu").exec(status);
  return match ? Number(match[1]) : 0;
}

/** Stops every process of the group: by its group on Linux and macOS; on Windows by the tree, as `taskkill` walks it (not run here). */
function stopGroup(leader: number): void {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(leader), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    return;
  }
  try {
    process.kill(-leader, "SIGKILL");
  } catch {
    // The group has already gone.
  }
}
