// What this machine's git configuration holds that a request could carry (its keys only, never their values); which
// headers a request made the fetcher's way carries, traced by git itself; and whether a .netrc in the home folder
// reaches a request, with the environment the fetcher used before the root's review of 2026-11-27 (this machine's
// HOME and USERPROFILE kept) and with the one it uses since (a home of its own in the cache that holds nothing).
// The .netrc is planted in a decoy home, with an invented login and password.
// Run from the checkout's root, through tsx since it imports the fetcher:
//   npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/anonymous-check.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { gitEnvironment } from "../../../../../../../scripts/real-repositories/fetch.ts";

const keys = (scope) => spawnSync("git", ["config", scope, "--name-only", "--list"], { encoding: "utf8" }).stdout.split("\n").filter(Boolean).join(", ") || "(none)";
console.log("this machine's global configuration keys:", keys("--global"));
console.log("this machine's system configuration keys:", keys("--system"));

const scratch = mkdtempSync(path.join(os.tmpdir(), "anonymous-check-"));
const cache = path.join(scratch, "cache");
mkdirSync(path.join(cache, "git-home"), { recursive: true });
writeFileSync(path.join(cache, "empty.gitconfig"), "");
const decoy = path.join(scratch, "decoy-home");
mkdirSync(decoy);
const netrc = "machine github.com login invented-decoy-login password invented-decoy-password\n";
writeFileSync(path.join(decoy, ".netrc"), netrc);
writeFileSync(path.join(decoy, "_netrc"), netrc);

const trace = { GIT_TRACE_CURL: "1", GIT_TRACE_CURL_NO_DATA: "1" };
// Since the review: the fetcher's own environment, whatever home this process names.
const after = { ...gitEnvironment({ ...process.env, HOME: decoy, USERPROFILE: decoy }, cache), ...trace };
// Before it: the same, but with the machine's HOME and USERPROFILE kept, here the decoy's, and no XDG_CONFIG_HOME.
const before = { ...after, HOME: decoy, USERPROFILE: decoy };
delete before.XDG_CONFIG_HOME;

/** The header names a request sent, by git's own trace (which writes a credential's value as <redacted>). */
function sentHeaders(env, url) {
  const run = spawnSync("git", ["ls-remote", url, "HEAD"], { env, encoding: "utf8" });
  const sent = run.stderr.split("\n").filter((line) => /=> Send header: [A-Za-z-]+:/u.test(line));
  return { sent, status: run.status };
}

const publicRepository = "https://github.com/utPLSQL/utPLSQL";
// A repository the host does not hold, which it answers by asking for credentials: what would be sent, is.
const challenged = "https://github.com/utPLSQL/utPLSQL-no-such-repository";

const plain = sentHeaders(after, publicRepository);
console.log("headers a request carried:", [...new Set(plain.sent.map((line) => /Send header: ([A-Za-z-]+):/u.exec(line)[1]))].join(", "));
console.log("its user agent:", plain.sent.find((line) => /User-Agent/iu.test(line))?.replace(/.*User-Agent:\s*/iu, ""));
console.log("an Authorization or Cookie header among them:", plain.sent.some((line) => /Authorization|Cookie/iu.test(line)));

for (const [label, env] of [["before the review's mend", before], ["after it", after]]) {
  for (const [what, url] of [["the public repository", publicRepository], ["a repository the host challenges for", challenged]]) {
    const { sent } = sentHeaders(env, url);
    console.log(`with a decoy .netrc, ${label}, ${what}: Authorization sent: ${sent.some((line) => /Send header: Authorization:/iu.test(line))}`);
  }
}
rmSync(scratch, { recursive: true, force: true });
