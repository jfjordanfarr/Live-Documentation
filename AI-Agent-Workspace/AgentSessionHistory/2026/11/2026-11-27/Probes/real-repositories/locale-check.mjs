// Which locale variables reach git's Accept-Language, with LC_ALL=C and without it, against a host of this machine's
// own (no network): the measurement behind the fetcher giving git LC_ALL=C and never passing LANGUAGE.
// Run from anywhere: node locale-check.mjs. en_US.UTF-8 stands for a machine's own locale; it must be installed, or
// git falls back to C and the cases without LC_ALL=C send nothing too.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const scratch = mkdtempSync(path.join(os.tmpdir(), "locale-check-"));
mkdirSync(path.join(scratch, "home"));
writeFileSync(path.join(scratch, "empty.gitconfig"), "");
let received = [];
const server = http.createServer((request, response) => {
  received.push(request.headers["accept-language"]);
  response.writeHead(404);
  response.end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}/probe.git`;
const base = { PATH: process.env.PATH, HOME: path.join(scratch, "home"), GIT_CONFIG_GLOBAL: path.join(scratch, "empty.gitconfig"), GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", NO_PROXY: "127.0.0.1" };
const cases = [
  ["LC_ALL=C alone", { LC_ALL: "C" }],
  ["LC_ALL=C, LANG=en_US.UTF-8", { LC_ALL: "C", LANG: "en_US.UTF-8" }],
  ["LC_ALL=C, LC_MESSAGES=en_US.UTF-8", { LC_ALL: "C", LC_MESSAGES: "en_US.UTF-8" }],
  ["LC_ALL=C, LC_CTYPE=en_US.UTF-8", { LC_ALL: "C", LC_CTYPE: "en_US.UTF-8" }],
  ["LC_ALL=C, LANGUAGE=de_DE:de", { LC_ALL: "C", LANGUAGE: "de_DE:de" }],
  ["no locale variable at all", {}],
  ["LC_MESSAGES=en_US.UTF-8, no LC_ALL", { LC_MESSAGES: "en_US.UTF-8" }],
  ["LANG=en_US.UTF-8, no LC_ALL", { LANG: "en_US.UTF-8" }]
];
for (const [label, extra] of cases) {
  received = [];
  await new Promise((resolve) => spawn("git", ["ls-remote", url], { env: { ...base, ...extra }, stdio: "ignore" }).on("close", resolve));
  console.log(`${label} => ${received.map((value) => value ?? "(no Accept-Language)").join(" | ")}`);
}
server.close();
rmSync(scratch, { recursive: true, force: true });
