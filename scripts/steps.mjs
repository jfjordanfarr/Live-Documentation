/**
 * Shared step runners (`runStep`, `runNpmScript`, `runStepAsync`,
 * `runNpmScriptAsync`, `runParallelSteps`, `npmInvocation`) used by
 * `verify.mjs`, `safe-to-commit.mjs`, `e2e-bundles.mjs`, and real-repository
 * scan scripts.
 *
 * Invokes `npm` directly through `process.env.npm_execpath` without a shell
 * whenever it points to a `.js` entry, falling back to `npm.cmd` with a shell
 * on Windows otherwise.
 */

import { spawn, spawnSync } from "node:child_process";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

/**
 * How to run `npm <args>` here: through the npm that started this script when
 * it is a JavaScript file, so that no shell is involved, else the platform's
 * npm, which on Windows is a `.cmd` and needs one. Also the standing run over
 * real repositories' way of starting the tool's commands.
 */
export function npmInvocation(args) {
  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath && npmExecPath.endsWith(".js")) {
    return { command: process.execPath, args: [npmExecPath, ...args], shell: false };
  }
  return { command: npmCommand, args, shell: process.platform === "win32" };
}

/** Runs one command to completion with its output on this console; throws when it fails. */
export function runStep(label, command, args, options = {}) {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const exitCode = typeof result.status === "number" ? result.status : 1;
    throw new Error(`${label} failed with exit code ${exitCode}`);
  }
}

/** Runs one npm script as a step: `runNpmScript("Lint", ["run", "lint"])`. */
export function runNpmScript(label, args) {
  const { command, args: full, shell } = npmInvocation(Array.isArray(args) ? args : [args]);
  runStep(label, command, full, { shell });
}

/**
 * Runs one command asynchronously, capturing its output so concurrent steps never
 * interleave mid-line, and prints the step header, elapsed seconds, and captured
 * output once it exits; throws when it fails.
 */
export function runStepAsync(label, command, args, options = {}) {
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], ...options });
    const chunks = [];
    child.stdout?.on("data", chunk => chunks.push({ stream: process.stdout, chunk }));
    child.stderr?.on("data", chunk => chunks.push({ stream: process.stderr, chunk }));
    const flush = (elapsedSeconds) => {
      console.log(`\n=== ${label} (${elapsedSeconds}s) ===`);
      for (const { stream, chunk } of chunks) {
        stream.write(chunk);
      }
    };
    child.on("error", error => {
      flush(((performance.now() - started) / 1000).toFixed(1));
      reject(error);
    });
    child.on("close", (status, signal) => {
      const elapsedSeconds = ((performance.now() - started) / 1000).toFixed(1);
      flush(elapsedSeconds);
      if (status !== 0) {
        const detail = typeof status === "number" ? `exit code ${status}` : `signal ${signal ?? "unknown"}`;
        reject(new Error(`${label} failed with ${detail}`));
        return;
      }
      resolve();
    });
  });
}

/** Runs one npm script asynchronously with buffered output: `runNpmScriptAsync("SlopCop", ["run", "slopcop:markdown"])`. */
export function runNpmScriptAsync(label, args, options = {}) {
  const { command, args: full, shell } = npmInvocation(Array.isArray(args) ? args : [args]);
  return runStepAsync(label, command, full, { shell, ...options });
}

/**
 * Runs async step factories concurrently (bounded by `concurrency`, default unlimited).
 * Waits for every started step to settle so no child process is orphaned, then throws
 * a combined error naming every failed step if any failed.
 */
export async function runParallelSteps(tasks, concurrency = tasks.length) {
  const limit = Math.max(1, Math.min(concurrency, tasks.length || 1));
  const failures = [];
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const task = tasks[cursor];
      cursor += 1;
      try {
        await task();
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    }
  }

  await Promise.all(Array.from({ length: limit }, () => worker()));
  if (failures.length > 0) {
    throw new Error(failures.join("\n"));
  }
}
