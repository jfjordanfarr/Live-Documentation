// The local branches other than main, the day's branch and any named to skip, compared with the day's branch:
// for every file a branch changed since it left, whether the day's branch holds the same content, held exactly that
// content at some commit since (landed, and changed since), or never held it in that form.
// Usage, from the repository's root: node <this file> <day-branch> [branch-to-skip ...]
import { execFileSync } from "node:child_process";
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const [day, ...skipped] = process.argv.slice(2);
if (!day) throw new Error("name the day's branch");
const skip = new Set(["main", day, ...skipped]);
const trees = new Set(git("worktree", "list", "--porcelain").split("\n").filter(l => l.startsWith("branch ")).map(l => l.slice("branch refs/heads/".length)));
console.log(`Compared with ${day} at ${git("rev-parse", "--short", day)}.\n`);
console.log("| Branch | Last commit | Commits the day's branch lacks | Of them, no equal patch | Files: same | Landed, changed since | Never in that form | Worktree |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |");
const never = [];
for (const line of git("for-each-ref", "--sort=refname", "--format=%(refname:short)|%(committerdate:short)", "refs/heads").split("\n")) {
  const [branch, date] = line.split("|");
  if (skip.has(branch)) continue;
  const ahead = Number(git("rev-list", "--count", `${day}..${branch}`));
  if (ahead === 0) { console.log(`| \`${branch}\` | ${date} | 0 | | | | | ${trees.has(branch) ? "yes" : ""} |`); continue; }
  const unique = git("cherry", day, branch).split("\n").filter(l => l.startsWith("+")).length;
  const base = git("merge-base", day, branch);
  let same = 0, landed = 0; const missing = [];
  for (const row of git("diff", "--name-status", "--no-renames", base, branch).split("\n").filter(Boolean)) {
    const [status, file] = row.split("\t");
    if (status === "D") continue;
    const blob = git("rev-parse", `${branch}:${file}`);
    let here = null; try { here = git("rev-parse", "--verify", "--quiet", `${day}:${file}`); } catch {}
    if (here === blob) same += 1;
    else if (git("log", "--format=%h", "-1", `--find-object=${blob}`, `${base}..${day}`)) landed += 1;
    else missing.push(file);
  }
  console.log(`| \`${branch}\` | ${date} | ${ahead} | ${unique} | ${same} | ${landed} | ${missing.length} | ${trees.has(branch) ? "yes" : ""} |`);
  if (missing.length) never.push({ branch, missing, subjects: git("log", "--format=%s", `${day}..${branch}`).split("\n") });
}
console.log("\nBranches holding files the day's branch never held in that form, with their commits' subjects:\n");
for (const { branch, missing, subjects } of never) {
  console.log(`${branch}`);
  for (const s of subjects) console.log(`  commit: ${s}`);
  for (const f of missing) console.log(`  never: ${f}`);
  console.log("");
}
