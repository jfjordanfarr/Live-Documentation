#!/usr/bin/env node
/**
 * Runs the code-quality half of the commit gate (`npm run verify`) in two phases:
 *
 * 1. Static checks in parallel: sharded ESLint (coarse package/folder shards so
 *    each worker loads only its own TypeScript projectService) overlapped with
 *    the workspace `tsc` build chain (`stored-form` first, then `engine` ->
 *    `generator` -> `explorer`, plus `explorer/src/client` and `tests/tsconfig.json`
 *    concurrently as soon as `stored-form` emits).
 * 2. Vitest over all three projects in ordered groups (`unit` at `groupOrder: 0`,
 *    deadline-bound `unit-serial` alone at `groupOrder: 1` with `maxWorkers: 1`,
 *    then `integration` at `groupOrder: 2` with capped workers so heavy git/fs
 *    loops never starve unit deadlines or thrash disk I/O).
 *
 * Invokes `eslint`, `tsc.js`, and `vitest` directly via `process.execPath` so
 * no platform shell sits between Node and the tools.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runParallelSteps, runStep, runStepAsync } from "./steps.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tscBin = path.join(repoRoot, "node_modules", "typescript", "lib", "tsc.js");
const eslintBin = path.join(repoRoot, "node_modules", "eslint", "bin", "eslint.js");
const vitestBin = path.join(repoRoot, "node_modules", "vitest", "vitest.mjs");

/** Top-level folders that ESLint already ignores or that never contain linted sources. */
const ESLINT_SKIP_TOP = new Set([
  "node_modules",
  "dist",
  "out",
  "reports",
  "coverage",
  "AI-Agent-Workspace",
  "live-documentation-examples",
  "eslint.config.js"
]);

const LINTABLE_FILE_PATTERN = /\.(?:js|cjs|mjs|ts|tsx)$/u;
const WALK_SKIP_DIRS = new Set(["node_modules", "dist", "out", "coverage"]);

/** Returns true when `dir` contains at least one non-declaration JS/TS file. */
function hasLintableSource(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (entry.isDirectory()) {
      if (WALK_SKIP_DIRS.has(entry.name)) continue;
      if (hasLintableSource(path.join(dir, entry.name))) return true;
    } else if (LINTABLE_FILE_PATTERN.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      return true;
    }
  }
  return false;
}

/**
 * Splits the repository into coarse ESLint shards covering 100% of lintable files
 * so multi-core machines run ESLint concurrently without duplicating TypeScript
 * `projectService` programs across packages. On low-core machines (`< 4` threads),
 * returns a single `["."]` shard to keep memory modest.
 */
export function eslintShards(cpus = os.cpus().length) {
  if (cpus < 4) {
    return [{ label: "Lint (eslint .)", targets: ["."] }];
  }
  const topEntries = fs.readdirSync(repoRoot, { withFileTypes: true })
    .filter(entry => !entry.name.startsWith(".") && !entry.name.startsWith("test-results") && !ESLINT_SKIP_TOP.has(entry.name));

  const rest = [];
  for (const entry of topEntries) {
    if (entry.name === "packages") {
      for (const pkg of fs.readdirSync(path.join(repoRoot, "packages"), { withFileTypes: true })) {
        if (!pkg.isDirectory() || pkg.name === "explorer" || pkg.name === "engine") continue;
        const rel = path.join("packages", pkg.name);
        if (hasLintableSource(path.join(repoRoot, rel))) {
          rest.push(rel);
        }
      }
      continue;
    }
    if (entry.name === "tests" || entry.name === "scripts") continue;
    if (entry.isDirectory()) {
      if (hasLintableSource(path.join(repoRoot, entry.name))) {
        rest.push(entry.name);
      }
    } else if (LINTABLE_FILE_PATTERN.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      rest.push(entry.name);
    }
  }

  return [
    { label: "Lint (packages/explorer)", targets: ["packages/explorer"] },
    { label: "Lint (packages/engine)", targets: ["packages/engine"] },
    { label: "Lint (tests + scripts)", targets: ["tests", "scripts"] },
    ...(rest.length > 0 ? [{ label: `Lint (${rest.join(" + ")})`, targets: rest }] : [])
  ];
}

/** Builds all four workspace packages plus client and test type-checks with dependency-aware overlap. */
async function buildAndTypecheckAll() {
  const storedFormDir = path.join(repoRoot, "packages", "stored-form");
  await runParallelSteps([
    () => runStepAsync("Build stored-form (esm)", process.execPath, [tscBin, "-p", path.join(storedFormDir, "tsconfig.json")], { cwd: repoRoot }),
    () => runStepAsync("Build stored-form (cjs)", process.execPath, [tscBin, "-p", path.join(storedFormDir, "tsconfig.cjs.json")], { cwd: repoRoot })
  ]);
  fs.mkdirSync(path.join(storedFormDir, "dist", "cjs"), { recursive: true });
  fs.writeFileSync(path.join(storedFormDir, "dist", "cjs", "package.json"), "{\"type\":\"commonjs\"}\n");

  // Once stored-form is built, the server-side package chain, explorer client type-check,
  // and test suite type-check only depend on stored-form + TypeScript source paths.
  await runParallelSteps([
    async () => {
      await runStepAsync("Build engine", process.execPath, [tscBin, "-p", path.join(repoRoot, "packages", "engine", "tsconfig.json")], { cwd: repoRoot });
      await runStepAsync("Build generator", process.execPath, [tscBin, "-p", path.join(repoRoot, "packages", "generator", "tsconfig.json")], { cwd: repoRoot });
      await runStepAsync("Build explorer (node/shared)", process.execPath, [tscBin, "-p", path.join(repoRoot, "packages", "explorer", "tsconfig.json")], { cwd: repoRoot });
      await runStepAsync("Build explorer assets", process.execPath, [path.join(repoRoot, "scripts", "build-explorer-assets.mjs")], { cwd: repoRoot });
      await runStepAsync("Build standalone CLI", process.execPath, [path.join(repoRoot, "scripts", "build-cli.mjs")], { cwd: repoRoot });
    },
    () => runStepAsync("Type-check explorer client", process.execPath, [tscBin, "--noEmit", "-p", path.join(repoRoot, "packages", "explorer", "src", "client", "tsconfig.json")], { cwd: repoRoot }),
    () => runStepAsync("Type-check tests", process.execPath, [tscBin, "-p", path.join(repoRoot, "tests", "tsconfig.json")], { cwd: repoRoot })
  ]);
}

async function runVerify() {
  const started = performance.now();
  try {
    const shards = eslintShards();
    await runParallelSteps([
      ...shards.map(shard => () => runStepAsync(shard.label, process.execPath, [eslintBin, "--no-warn-ignored", ...shard.targets], { cwd: repoRoot })),
      () => buildAndTypecheckAll()
    ]);

    // Unified Vitest run across ordered groups: `unit` (0) -> `unit-serial` (1, maxWorkers: 1) -> `integration` (2).
    runStep("Vitest (unit, unit-serial, integration)", process.execPath, [vitestBin, "run"], { cwd: repoRoot });
    console.log(`\nVerify passed in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
  } catch (error) {
    console.error("\nVerification failed.");
    if (error instanceof Error) {
      console.error(error.message);
    }
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void runVerify();
}
