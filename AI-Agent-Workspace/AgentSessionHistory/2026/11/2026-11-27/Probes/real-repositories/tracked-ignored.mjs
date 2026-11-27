// The smallest input for a file the repository commits that the leave-out preview, seeded from the folder's own
// ignore file, leaves out, where git keeps it: a committed docs/Build.ps1 under a .gitignore that names docs/.
// Run from the checkout's root: node AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/tracked-ignored.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const root = mkdtempSync(path.join(os.tmpdir(), "tracked-ignored-"));
mkdirSync(path.join(root, "docs"));
writeFileSync(path.join(root, ".gitignore"), "docs/\n");
writeFileSync(path.join(root, "docs", "Build.ps1"), "function Invoke-Build { 1 }\n");
const git = (...args) => spawnSync("git", ["-C", root, "-c", "user.name=probe", "-c", "user.email=probe@example.invalid", ...args], { encoding: "utf8" });
git("init", "-q");
git("add", ".gitignore");
git("add", "-f", "docs/Build.ps1");
git("commit", "-q", "-m", "a committed file an ignore file names");
console.log("git tracks:", git("ls-files").stdout.trim().split("\n").join(", "));
console.log("git calls docs/Build.ps1 ignored:", git("check-ignore", "-q", "docs/Build.ps1").status === 0);
const preview = spawnSync("npm", ["run", "-s", "live-docs:leave-out", "--", "--workspace", root, "--use-gitignore", "--json"], { encoding: "utf8", shell: process.platform === "win32" });
console.log("the leave-out preview's totals:", JSON.stringify(JSON.parse(preview.stdout).totals));
rmSync(root, { recursive: true, force: true });
