#!/usr/bin/env node
/**
 * Pre-commit and CI gate (`npm run safe:commit`, `npm run ci-check`) that runs
 * the Live Documentation pipeline, verification suite, all three SlopCop audits, optional
 * `--e2e` browser tests, and a final `git status` summary.
 *
 * `--check-live-documentation` switches generation to non-mutating `.fpk` freshness
 * checking without overwriting `<root>/scan.fpk`, independent of
 * `--skip-git-status`.
 */

import { spawnSync } from 'node:child_process';

import { runNpmScript, runNpmScriptAsync, runParallelSteps } from './steps.mjs';

const gitCommand = 'git';

async function runSafeCommitCheck() {
  const flags = parseFlags(process.argv.slice(2));
  const started = performance.now();

  try {
    // Local and CI runs derive a fresh `<root>/scan.fpk` and lint it before tests
    // read it. `--check-live-documentation` checks an existing scan without rewriting it.
    runNpmScript(
      flags.checkLiveDocs ? 'Live Documentation freshness (non-mutating)' : 'Live Documentation pipeline (generate + lint)',
      flags.checkLiveDocs ? ['run', 'live-documentation', '--', '--check'] : ['run', 'live-documentation']
    );
    runNpmScript('Verify (lint + build + unit + integration)', ['run', 'verify']);
    await runParallelSteps([
      () => runNpmScriptAsync('SlopCop markdown audit', ['run', 'slopcop:markdown']),
      () => runNpmScriptAsync('SlopCop asset audit', ['run', 'slopcop:assets']),
      () => runNpmScriptAsync('SlopCop symbol audit', ['run', 'slopcop:symbols'])
    ]);

    if (flags.includeE2E) {
      runNpmScript('Playwright E2E tests, over the bundles built first', ['run', 'test:e2e']);
    }
  } catch (error) {
    console.error('\nSafe to commit check failed.');
    if (error instanceof Error) {
      console.error(error.message);
    }
    process.exit(1);
  }

  const elapsed = ((performance.now() - started) / 1000).toFixed(1);
  if (flags.skipGitStatus) {
    console.log(`\nSkipping git status summary (CI mode). Completed in ${elapsed}s.`);
    console.log('Safe to commit? Tests and lint gates passed.');
    return;
  }

  const statusResult = spawnSync(gitCommand, ['status', '-sb'], { encoding: 'utf-8' });
  if (statusResult.error) {
    console.error('\nFailed to read git status.');
    console.error(statusResult.error.message);
    process.exit(1);
  }
  if (statusResult.status !== 0) {
    console.error('\nFailed to read git status.');
    process.exit(typeof statusResult.status === 'number' ? statusResult.status : 1);
  }

  const output = statusResult.stdout.trim();
  console.log('\n=== git status -sb ===');
  if (output.length === 0) {
    console.log('Working tree clean.');
    console.log(`\nSafe to commit? YES — tests passed in ${elapsed}s and the working tree is clean.`);
  } else {
    console.log(output);
    console.log(`\nSafe to commit? Tests passed in ${elapsed}s. Review the working tree above before committing.`);
  }
}

void runSafeCommitCheck();

function parseFlags(argv) {
  let skipGitStatus = coerceBoolean(process.env.npm_config_skip_git_status) ?? false;
  let includeE2E = coerceBoolean(process.env.npm_config_e2e) ?? false;
  let checkLiveDocs = false;

  for (const token of argv) {
    if (token === '--skip-git-status' || token === '--ci') {
      skipGitStatus = true;
      continue;
    }

    if (token === '--no-skip-git-status') {
      skipGitStatus = false;
      continue;
    }

    if (token === '--check-live-documentation') {
      checkLiveDocs = true;
      continue;
    }

    if (token === '--e2e') {
      includeE2E = true;
      continue;
    }

    if (token === '--no-e2e') {
      includeE2E = false;
      continue;
    }

    console.error(`Unknown argument: ${token}`);
    process.exit(1);
  }

  if (!skipGitStatus && process.env.CI === 'true') {
    skipGitStatus = true;
  }

  return { skipGitStatus, includeE2E, checkLiveDocs };
}

function coerceBoolean(value) {
  if (value === undefined) {
    return undefined;
  }
  const normalized = String(value).toLowerCase();
  if (['1', 'true', 'yes', 'on', ''].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }
  return undefined;
}
