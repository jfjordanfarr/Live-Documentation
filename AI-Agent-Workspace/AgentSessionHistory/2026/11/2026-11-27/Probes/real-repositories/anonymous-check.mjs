// What this machine's git configuration holds that a request could carry (its keys only, never their values), and
// which headers a request made the fetcher's way carries (fetch.ts: no global or system configuration, no prompt, no
// askpass), traced by git itself. Run from anywhere: node anonymous-check.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const keys = (scope) => spawnSync("git", ["config", scope, "--name-only", "--list"], { encoding: "utf8" }).stdout.split("\n").filter(Boolean).join(", ") || "(none)";
console.log("this machine's global configuration keys:", keys("--global"));
console.log("this machine's system configuration keys:", keys("--system"));

const scratch = mkdtempSync(path.join(os.tmpdir(), "anonymous-check-"));
const empty = path.join(scratch, "empty.gitconfig");
writeFileSync(empty, "");
const env = { PATH: process.env.PATH, HOME: process.env.HOME, GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", GIT_ASKPASS: "", SSH_ASKPASS: "", GIT_TRACE_CURL: "1", GIT_TRACE_CURL_NO_DATA: "1" };
const run = spawnSync("git", ["ls-remote", "https://github.com/utPLSQL/utPLSQL", "HEAD"], { env, encoding: "utf8" });
const sent = run.stderr.split("\n").filter((line) => /=> Send header: [A-Za-z-]+:/u.test(line));
console.log("headers a request carried:", [...new Set(sent.map((line) => /Send header: ([A-Za-z-]+):/u.exec(line)[1]))].join(", "));
console.log("its user agent:", sent.find((line) => /User-Agent/iu.test(line))?.replace(/.*User-Agent:\s*/iu, ""));
console.log("an Authorization or Cookie header among them:", sent.some((line) => /Authorization|Cookie/iu.test(line)));
rmSync(scratch, { recursive: true, force: true });
