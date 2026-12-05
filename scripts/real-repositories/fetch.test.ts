import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

import { fetchCorpus, gitEnvironment, gitVersion, headOf, pathsChanged, withFetchLock } from "./fetch";

/** The variables of this process that name a home, a proxy or a locale, as they stand, to put back after a case changes them. */
const MACHINE_VARIABLES = ["HOME", "USERPROFILE", "XDG_CONFIG_HOME", "NO_PROXY", "no_proxy", "LANG", "LANGUAGE", "LC_ALL", "LC_MESSAGES"] as const;

describe("the fetcher's git", () => {
  const made: string[] = [];
  afterAll(() => {
    for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
  });

  it("is given a home of its own in the cache, the C locale, and none of the machine's homes, locale, configuration or askpass", () => {
    const machine = {
      PATH: "/usr/bin",
      HOME: "/home/someone",
      USERPROFILE: "C:\\Users\\someone",
      XDG_CONFIG_HOME: "/home/someone/.config",
      NETRC: "/home/someone/.netrc",
      GIT_ASKPASS: "/home/someone/askpass",
      GIT_CONFIG_PARAMETERS: "'http.extraHeader=X-Someone: 1'",
      HTTPS_PROXY: "http://proxy.example:3128",
      LANG: "de_DE.UTF-8",
      LANGUAGE: "de_DE:de",
      LC_ALL: "de_DE.UTF-8",
      LC_MESSAGES: "de_DE.UTF-8",
      LC_CTYPE: "de_DE.UTF-8"
    };
    const env = gitEnvironment(machine, path.join("/cache"));
    const home = path.join("/cache", "git-home");
    expect(env).toMatchObject({ HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: path.join("/cache", "empty.gitconfig"), GIT_ASKPASS: "", PATH: "/usr/bin", HTTPS_PROXY: "http://proxy.example:3128", LC_ALL: "C" });
    expect(Object.values(env).filter((value) => value?.includes("someone") || value?.includes("de_DE"))).toEqual([]);
    // Git reads LANGUAGE before any locale setting, LC_ALL=C included, so it must not be there at all.
    expect(Object.keys(env).filter((key) => key === "LANG" || key === "LANGUAGE" || (key.startsWith("LC_") && key !== "LC_ALL"))).toEqual([]);
    expect(Object.keys(env)).not.toContain("NETRC");
    expect(Object.keys(env)).not.toContain("GIT_CONFIG_PARAMETERS");
  });

  it("sends a host that asks for credentials none of a decoy home's .netrc, none of its .gitconfig, and not the machine's language", async () => {
    // A host on this machine that asks for credentials on every request, and remembers what each request carried.
    const seen: http.IncomingHttpHeaders[] = [];
    const server = http.createServer((request, response) => {
      seen.push(request.headers);
      response.writeHead(401, { "WWW-Authenticate": "Basic realm=\"probe\"" });
      response.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    // A home such as a person's machine may hold: a .netrc with a login for that host, and a .gitconfig (and the
    // XDG one) adding a header to every request. The login and password are invented.
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-home-"));
    made.push(root);
    const decoy = path.join(root, "decoy-home");
    fs.mkdirSync(path.join(decoy, ".config", "git"), { recursive: true });
    fs.writeFileSync(path.join(decoy, ".netrc"), "machine 127.0.0.1 login decoy-login password decoy-password\n");
    fs.writeFileSync(path.join(decoy, "_netrc"), "machine 127.0.0.1 login decoy-login password decoy-password\n");
    const header = "[http]\n\textraHeader = X-Decoy: from-the-home\n";
    fs.writeFileSync(path.join(decoy, ".gitconfig"), header);
    fs.writeFileSync(path.join(decoy, ".config", "git", "config"), header);
    const cache = path.join(root, "cache");

    const saved = Object.fromEntries(MACHINE_VARIABLES.map((name) => [name, process.env[name]]));
    Object.assign(process.env, { HOME: decoy, USERPROFILE: decoy, XDG_CONFIG_HOME: path.join(decoy, ".config"), NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" });
    // A machine set to a language of its own. German is named where git reads the name as written (LANGUAGE); where
    // git asks the system for the locale (LC_ALL, then LC_MESSAGES, then LANG), a locale this machine has installed
    // is named, since an uninstalled one falls back to C and would send nothing whatever the fetcher passed.
    Object.assign(process.env, { LANGUAGE: "de_DE:de", LC_ALL: "en_US.UTF-8", LC_MESSAGES: "de_DE.UTF-8", LANG: "de_DE.UTF-8" });
    let outcome: Awaited<ReturnType<typeof fetchCorpus>>;
    try {
      outcome = await fetchCorpus({ name: "probe", url: `http://127.0.0.1:${port}/probe.git`, commit: "0123456789abcdef0123456789abcdef01234567" }, cache);
    } finally {
      for (const name of MACHINE_VARIABLES) {
        if (saved[name] === undefined) delete process.env[name];
        else process.env[name] = saved[name];
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    expect(outcome.ok).toBe(false);
    // Git reached the host, and the host asked for credentials, so a credential the home held would have been sent.
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((headers) => headers.authorization !== undefined).map((headers) => headers.authorization)).toEqual([]);
    expect(seen.filter((headers) => headers["x-decoy"] !== undefined)).toEqual([]);
    // Under the C locale git names no language at all.
    expect(seen.filter((headers) => headers["accept-language"] !== undefined).map((headers) => headers["accept-language"])).toEqual([]);
    // The home git was given is the cache's own, and it still holds nothing.
    expect(fs.readdirSync(path.join(cache, "git-home"))).toEqual([]);
  }, 30_000);
});

describe("two fetches into one cache", () => {
  const made: string[] = [];
  afterAll(() => {
    for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
  });

  /** A repository of one commit on this machine, to fetch from by its path, and the commit. */
  function localRepository(root: string): { url: string; commit: string } {
    const repository = path.join(root, "origin");
    fs.mkdirSync(repository, { recursive: true });
    fs.writeFileSync(path.join(repository, "Program.cs"), "class Program { }\n");
    const env = { ...process.env, GIT_CONFIG_GLOBAL: path.join(root, "empty.gitconfig"), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };
    fs.writeFileSync(env.GIT_CONFIG_GLOBAL, "");
    const run = (args: string[]): string => {
      const result = spawnSync("git", ["-C", repository, ...args], { env, encoding: "utf8" });
      if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr}`);
      return result.stdout.trim();
    };
    run(["init", "--quiet"]);
    run(["add", "Program.cs"]);
    run(["commit", "--quiet", "-m", "one"]);
    return { url: repository, commit: run(["rev-parse", "HEAD"]) };
  }

  // 2026-12-04: two standing runs fetched one corpus into the shared cache minutes apart, and each removed the other's
  // half-made checkout under its git (ENOTEMPTY, then "unable to get current working directory").
  it("take turns: both end with the checkout whole, the second finding the first's", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-twice-"));
    made.push(root);
    const { url, commit } = localRepository(root);
    const cache = path.join(root, "cache");
    const [first, second] = await Promise.all([fetchCorpus({ name: "corpus", url, commit }, cache), fetchCorpus({ name: "corpus", url, commit }, cache)]);
    expect([first.ok, second.ok]).toEqual([true, true]);
    expect([first, second].filter((outcome) => outcome.ok && outcome.fromCache)).toHaveLength(1);
    expect(fs.readFileSync(path.join(cache, "corpus", "Program.cs"), "utf8")).toBe("class Program { }\n");
    expect(fs.existsSync(path.join(cache, "fetch.lock"))).toBe(false);
  }, 60_000);

  it("waits for a lock its holder still runs, and takes over one whose process is gone", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-lock-"));
    made.push(root);
    const cache = path.join(root, "cache");
    fs.mkdirSync(cache, { recursive: true });
    const lock = path.join(cache, "fetch.lock");
    // A process that has ended: its id is that of no running process.
    const ended = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" });
    fs.writeFileSync(lock, `${ended.stdout}\n`);
    expect(await withFetchLock(cache, async () => "ran")).toBe("ran");
    // A process that runs holds it (this one): a second caller waits until it is let go.
    fs.writeFileSync(lock, `${process.pid}\n`);
    let ran = false;
    const waiting = withFetchLock(cache, async () => { ran = true; });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(ran).toBe(false);
    fs.rmSync(lock);
    await waiting;
    expect(ran).toBe(true);
  }, 30_000);

  it("serializes git helper queries with concurrent fetches and never deletes a lock taken over by another holder", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-helpers-"));
    made.push(root);
    const { url, commit } = localRepository(root);
    const cache = path.join(root, "cache");
    const [fetched, version, head, changed] = await Promise.all([
      fetchCorpus({ name: "corpus", url, commit }, cache),
      gitVersion(cache),
      headOf(url, cache),
      pathsChanged(url, cache)
    ]);
    expect(fetched.ok).toBe(true);
    expect(version).toMatch(/^git version /u);
    expect(head).toBe(commit);
    expect(changed).toEqual([]);

    // If a lock's contents were replaced while held (e.g. reclaimed after a long stall), releasing it leaves the new holder's lock intact.
    const lock = path.join(cache, "fetch.lock");
    await withFetchLock(cache, async () => {
      fs.writeFileSync(lock, `${process.pid} another-holder\n`);
    });
    expect(fs.readFileSync(lock, "utf8")).toBe(`${process.pid} another-holder\n`);
    fs.rmSync(lock);
  }, 60_000);

  // Independent adversarial review (2026-12-05): two concurrent callers racing to reclaim a dead-PID lock must never enter simultaneously.
  it("maintains strict mutual exclusion when concurrent callers race to reclaim a stale lock", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-reclaim-"));
    made.push(root);
    const cache = path.join(root, "cache");
    fs.mkdirSync(cache, { recursive: true });
    const lock = path.join(cache, "fetch.lock");
    const ended = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" });
    const deadPid = ended.stdout.trim();
    let maxActive = 0;
    for (let trial = 0; trial < 20; trial += 1) {
      fs.writeFileSync(lock, `${deadPid} dead-${trial}\n`);
      let active = 0;
      await Promise.all([0, 1, 2].map(() => withFetchLock(cache, async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => setTimeout(resolve, 15));
        active -= 1;
      })));
    }
    expect(maxActive).toBe(1);
  }, 60_000);
});
