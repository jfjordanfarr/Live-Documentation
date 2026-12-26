#!/usr/bin/env node
/**
 * Says whether GitHub's workflows passed for one commit, by workflow, job and step, read from GitHub's public API
 * without credentials: `node scripts/ci-status.mjs [<commit>]`, or `npm run ci:status -- [<commit>]`. With no commit
 * it asks GitHub which commit `main` is at now. A red workflow also says since which push to `main` it has been red
 * and which was its last green one.
 *
 * A workflow may prove more on its own clock than on a push, as `windows.yml` does every morning. So a push alone never
 * makes a commit green while that workflow's last run on schedule is red: the red stands until such a run judges this
 * commit, and where the last one was green, the report says what is still to run. From 2026-12-17 to 12-26 the daily
 * run was red each morning, and this command, asked just after each push, said green.
 *
 * Exit codes: 0 every workflow green; 1 any red; 2 none red but some not finished (queued, running or cancelled) or
 * no runs found yet; 3 GitHub could not be asked (no network, the hourly limit of unauthenticated calls, or a
 * repository that is not on GitHub).
 *
 * Written on 2026-12-04, after every push to `main` from 2026-11-29 had failed CI and the Pages build for five days
 * and nobody had read the runs.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.github.com";

/** `owner/name` of a GitHub remote, from its https or ssh URL; null for any other host. */
export function repositoryOf(remoteUrl) {
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+)\/([^/]+?)(?:\.git)?\/?$/u.exec(remoteUrl.trim());
  return match ? `${match[1]}/${match[2]}` : null;
}

/** Green, red or pending, for a run, job or step by its status and conclusion as the API gives them. */
export function stateOf({ status, conclusion }) {
  if (status !== "completed") {
    return "pending";
  }
  if (conclusion === "success" || conclusion === "skipped" || conclusion === "neutral") {
    return "green";
  }
  if (conclusion === "cancelled" || conclusion === "stale") {
    return "pending";
  }
  return "red";
}

/**
 * Since which run on `main` a workflow has been red, and its last green one before that, from runs of one event (the
 * pushes, or those on schedule) newest first. Runs not finished or cancelled are passed over, as they judged nothing.
 */
export function streakOf(workflowId, mainRuns) {
  let since = null;
  for (const run of mainRuns) {
    if (run.workflow_id !== workflowId) {
      continue;
    }
    const state = stateOf(run);
    if (state === "red") {
      since = run;
    } else if (state === "green") {
      return { since, lastGreen: run };
    }
  }
  return { since, lastGreen: null };
}

/**
 * What the runs on schedule say of a commit that none of them has judged yet: each workflow among `scheduledRuns`
 * (newest first) whose last finished one was red, with its lines, and the names of the others, still to run. A
 * commit's own runs on schedule are reported with its other runs.
 */
export function scheduleWord(sha, scheduledRuns) {
  const lines = [];
  const stillToRun = [];
  for (const workflowId of new Set(scheduledRuns.map((run) => run.workflow_id))) {
    const finished = scheduledRuns.filter((run) => run.workflow_id === workflowId && stateOf(run) !== "pending");
    if (finished.length === 0 || finished.some((run) => run.head_sha === sha)) {
      continue;
    }
    const [last] = finished;
    if (stateOf(last) !== "red") {
      stillToRun.push(last.name);
      continue;
    }
    const { since, lastGreen } = streakOf(workflowId, finished);
    lines.push(`  ${"RED".padEnd(11)} ${nameOf(last)}  ${last.html_url}`);
    lines.push(`              it has not judged this commit yet; its last run, of ${short(last.head_sha)} (${day(last.created_at)}), was red`);
    lines.push(`              red on every run on schedule since ${day(since.created_at)}; ${lastGreen ? `last green ${short(lastGreen.head_sha)} (${day(lastGreen.created_at)})` : "none green among the last 100"}`);
  }
  return { lines, stillToRun };
}

const short = (sha) => sha.slice(0, 9);
const day = (iso) => iso.slice(0, 10);

const RUNNER_NOISE = /\bdeprecated\b|\bnode\.?js \d+\b.*\bactions?\b/iu;

/**
 * True for an annotation that explains why a red job failed: every `failure` annotation, plus titled diagnostic
 * `warning` or `Core proof fault` `notice` annotations (filtering out untitled runner/Node.js deprecation noise).
 */
function isDiagnosticAnnotation(note) {
  if (note.annotation_level === "failure") {
    return true;
  }
  const title = (note.title ?? "").trim();
  const message = (note.message ?? "").trim();
  if (!title || RUNNER_NOISE.test(`${title}\n${message}`)) {
    return false;
  }
  return note.annotation_level === "warning" || /^Core proof fault\b/u.test(title);
}

/** Up to three non-empty lines of a failure or diagnostic annotation, preserving multi-line error detail. */
function formatAnnotation(note) {
  const rawLines = (note.message ?? "")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const kept = rawLines.slice(0, 3);
  const title = (note.title ?? "").trim();
  const prefix = title ? `${title}: ` : "";
  if (kept.length === 0) {
    return prefix ? [prefix.trimEnd()] : [];
  }
  return [`${prefix}${kept[0]}`, ...kept.slice(1).map((line) => `  ${line}`)];
}

/** The name of a run, with "on schedule" for one that the clock started. */
const nameOf = (run) => (run.event === "schedule" ? `${run.name}, on schedule` : run.name);

/**
 * The report of one commit's workflows: its lines and its verdict. `jobs` maps a run's id to its jobs, `annotations`
 * a job's id to its check run's annotations; both are given only for runs and jobs that are not green.
 */
export function reportOf({ repository, sha, label, runs, jobs, annotations, mainRuns, scheduledRuns = /** @type {any[]} */ ([]) }) {
  const lines = [`${repository} ${short(sha)}${label ? ` (${label})` : ""}: ${runs.length} workflow run${runs.length === 1 ? "" : "s"}`];
  if (runs.length === 0) {
    lines.push("  No runs yet: GitHub has not started any for this commit, or it was never pushed.");
    return { lines, verdict: "pending" };
  }
  const states = [];
  for (const run of [...runs].sort((a, b) => a.name.localeCompare(b.name))) {
    const state = stateOf(run);
    states.push(state);
    const word = { green: "green", red: "RED", pending: run.status === "completed" ? run.conclusion : run.status }[state];
    lines.push(`  ${word.padEnd(11)} ${nameOf(run)}  ${run.html_url}`);
    if (state === "green") {
      continue;
    }
    for (const job of jobs.get(run.id) ?? []) {
      const jobState = stateOf(job);
      if (jobState === "green") {
        continue;
      }
      lines.push(`              job ${job.name}: ${job.status === "completed" ? job.conclusion : job.status}`);
      for (const step of job.steps ?? []) {
        if (stateOf(step) === "red") {
          lines.push(`                step ${step.number} "${step.name}": ${step.conclusion}`);
        }
      }
      const seenAnnotations = new Set();
      for (const note of (annotations.get(job.id) ?? []).filter(isDiagnosticAnnotation)) {
        const formatted = formatAnnotation(note);
        if (formatted.length === 0) continue;
        const key = formatted.join("\n");
        if (seenAnnotations.has(key)) continue;
        seenAnnotations.add(key);
        for (const line of formatted) {
          lines.push(`                ${line}`);
        }
      }
    }
    if (state === "red") {
      const clock = run.event === "schedule";
      const { since, lastGreen } = streakOf(run.workflow_id, clock ? scheduledRuns : mainRuns);
      const parts = [];
      if (since) {
        parts.push(`red on every ${clock ? "run on schedule" : "finished push to main"} since ${short(since.head_sha)} (${day(since.created_at)})`);
      }
      parts.push(lastGreen ? `last green ${short(lastGreen.head_sha)} (${day(lastGreen.created_at)})` : `no green ${clock ? "run on schedule" : "push to main"} among the last 100 runs`);
      lines.push(`              ${parts.join("; ")}`);
    }
  }
  const schedule = scheduleWord(sha, scheduledRuns);
  lines.push(...schedule.lines);
  if (schedule.lines.length > 0) {
    states.push("red");
  }
  const verdict = states.includes("red") ? "red" : states.includes("pending") ? "pending" : "green";
  lines.push(`Verdict: ${verdict}${verdict !== "red" && schedule.stillToRun.length > 0 ? `; still to run on schedule: ${schedule.stillToRun.join(", ")}` : ""}`);
  return { lines, verdict };
}

async function ask(pathAndQuery) {
  const response = await fetch(`${API}${pathAndQuery}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "live-documentation-ci-status", "X-GitHub-Api-Version": "2022-11-28" }
  });
  if (!response.ok) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const reset = response.headers.get("x-ratelimit-reset");
    const limit = remaining === "0" && reset ? `; the hourly limit of unauthenticated calls is spent until ${new Date(Number(reset) * 1000).toISOString()}` : "";
    throw new Error(`GitHub answered ${response.status} to ${pathAndQuery}${limit}`);
  }
  return response.json();
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

async function main(argv) {
  if (argv.includes("--help") || argv.length > 1) {
    console.log("Usage: node scripts/ci-status.mjs [<commit>]\nSays green or red for each GitHub workflow run of the commit (by default the commit main is at on GitHub now), by job and step.");
    return argv.includes("--help") ? 0 : 3;
  }
  const repository = repositoryOf(git(["remote", "get-url", "origin"]));
  if (!repository) {
    console.error("The remote origin is not a GitHub repository.");
    return 3;
  }
  const [given] = argv;
  const sha = given ? git(["rev-parse", "--verify", `${given}^{commit}`]) : (await ask(`/repos/${repository}/commits/main`)).sha;
  const label = given ?? "main on GitHub";
  const { workflow_runs: runs } = await ask(`/repos/${repository}/actions/runs?head_sha=${sha}&per_page=100`);
  const jobs = new Map();
  const annotations = new Map();
  for (const run of runs.filter((each) => stateOf(each) !== "green")) {
    const { jobs: runJobs } = await ask(`/repos/${repository}/actions/runs/${run.id}/jobs?per_page=100`);
    jobs.set(run.id, runJobs);
    for (const job of runJobs.filter((each) => stateOf(each) === "red")) {
      annotations.set(job.id, await ask(`/repos/${repository}/check-runs/${job.id}/annotations`));
    }
  }
  const mainRuns = runs.some((run) => stateOf(run) === "red")
    ? (await ask(`/repos/${repository}/actions/runs?branch=main&event=push&per_page=100`)).workflow_runs
    : [];
  const { workflow_runs: scheduledRuns } = await ask(`/repos/${repository}/actions/runs?branch=main&event=schedule&per_page=100`);
  const { lines, verdict } = reportOf({ repository, sha, label, runs, jobs, annotations, mainRuns, scheduledRuns });
  console.log(lines.join("\n"));
  return { green: 0, red: 1, pending: 2 }[verdict];
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(3);
    }
  );
}
