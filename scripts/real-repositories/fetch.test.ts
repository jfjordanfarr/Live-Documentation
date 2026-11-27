import * as fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

import { fetchCorpus, gitEnvironment } from "./fetch";

/** The variables of this process that name a home or a proxy, as they stand, to put back after a case changes them. */
const HOME_VARIABLES = ["HOME", "USERPROFILE", "XDG_CONFIG_HOME", "NO_PROXY", "no_proxy"] as const;

describe("the fetcher's git", () => {
  const made: string[] = [];
  afterAll(() => {
    for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
  });

  it("is given a home of its own in the cache, and none of the machine's homes, configuration or askpass", () => {
    const machine = {
      PATH: "/usr/bin",
      HOME: "/home/someone",
      USERPROFILE: "C:\\Users\\someone",
      XDG_CONFIG_HOME: "/home/someone/.config",
      NETRC: "/home/someone/.netrc",
      GIT_ASKPASS: "/home/someone/askpass",
      GIT_CONFIG_PARAMETERS: "'http.extraHeader=X-Someone: 1'",
      HTTPS_PROXY: "http://proxy.example:3128"
    };
    const env = gitEnvironment(machine, path.join("/cache"));
    const home = path.join("/cache", "git-home");
    expect(env).toMatchObject({ HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: path.join("/cache", "empty.gitconfig"), GIT_ASKPASS: "", PATH: "/usr/bin", HTTPS_PROXY: "http://proxy.example:3128" });
    expect(Object.values(env).filter((value) => value?.includes("someone"))).toEqual([]);
    expect(Object.keys(env)).not.toContain("NETRC");
    expect(Object.keys(env)).not.toContain("GIT_CONFIG_PARAMETERS");
  });

  it("sends a host that asks for credentials none of a decoy home's .netrc, and reads none of its .gitconfig", async () => {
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

    const saved = Object.fromEntries(HOME_VARIABLES.map((name) => [name, process.env[name]]));
    Object.assign(process.env, { HOME: decoy, USERPROFILE: decoy, XDG_CONFIG_HOME: path.join(decoy, ".config"), NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" });
    let outcome: Awaited<ReturnType<typeof fetchCorpus>>;
    try {
      outcome = await fetchCorpus({ name: "probe", url: `http://127.0.0.1:${port}/probe.git`, commit: "0123456789abcdef0123456789abcdef01234567" }, cache);
    } finally {
      for (const name of HOME_VARIABLES) {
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
    // The home git was given is the cache's own, and it still holds nothing.
    expect(fs.readdirSync(path.join(cache, "git-home"))).toEqual([]);
  }, 30_000);
});
