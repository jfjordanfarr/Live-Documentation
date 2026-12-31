import { describe, expect, it } from "vitest";

import { readLock, readNpmLock, readPnpmLock } from "./lockFiles";

describe("npm's lock file", () => {
  const lock = readNpmLock(JSON.stringify({ lockfileVersion: 3, packages: {
    "": { dependencies: { web: "^1" }, devDependencies: { check: "2" } },
    "apps/one": { name: "one", dependencies: { web: "^2", "@x/kit": "*" } },
    "node_modules/@x/kit": { resolved: "packages/kit", link: true },
    "node_modules/web": { version: "1.0.0", dependencies: { small: "1" } },
    "apps/one/node_modules/web": { version: "2.0.0", dependencies: { small: "2", gone: "1" } },
    "apps/one/node_modules/web/node_modules/small": { version: "2.0.0" },
    "node_modules/small": { version: "1.0.0" }, "node_modules/check": { version: "2.0.0", optionalDependencies: { small: "1" } }
  } }))!;
  it("finds for each folder the version it gets, and for each package what comes along", () => {
    expect([...lock.declared.get("")!]).toEqual([["web", "node_modules/web"], ["check", "node_modules/check"]]);
    expect([...lock.declared.get("apps/one")!]).toEqual([["web", "apps/one/node_modules/web"]]); // The other is a folder of the same repository.
    expect(lock.packages.get("node_modules/web")).toEqual({ name: "web", version: "1.0.0", brings: ["node_modules/small"] });
    expect(lock.packages.get("apps/one/node_modules/web")!.brings).toEqual(["apps/one/node_modules/web/node_modules/small"]);
    expect(lock.packages.get("node_modules/check")!.brings).toEqual(["node_modules/small"]);
  });
  it("reads nothing into what is no lock file", () => { for (const text of ["", "[]", "null", "{}", "{ \"packages\": 3 }"]) expect(readNpmLock(text), text).toBeNull(); });
});

describe("pnpm's lock file", () => {
  const text = `lockfileVersion: '9.0'

importers:

  .:
    dependencies:
      web:
        specifier: ^1
        version: 1.0.0(peer@3.0.0)
    devDependencies:
      other:
        specifier: npm:real@2
        version: real@2.0.0

  apps/one:
    dependencies:
      '@x/kit':
        specifier: workspace:*
        version: link:../../packages/kit
      '@y/deep':
        specifier: '4'
        version: 4.0.0

packages:

  '@y/deep@4.0.0':
    resolution: {integrity: sha512-a}

  peer@3.0.0:
    resolution: {integrity: sha512-b}
    engines: {node: '>=18'}

  real@2.0.0:
    resolution: {integrity: sha512-c}

  web@1.0.0:
    resolution: {integrity: sha512-d}
    peerDependencies:
      peer: '3'

snapshots:

  '@y/deep@4.0.0': {}

  peer@3.0.0: {}

  real@2.0.0:
    optionalDependencies:
      '@y/deep': 4.0.0

  web@1.0.0(peer@3.0.0):
    dependencies:
      peer: 3.0.0
`;
  it("finds the same, through peers, names that stand for others and folders of the same repository", () => {
    const lock = readPnpmLock(text)!;
    expect([...lock.declared.get("")!]).toEqual([["web", "web@1.0.0(peer@3.0.0)"], ["other", "real@2.0.0"]]);
    expect([...lock.declared.get("apps/one")!]).toEqual([["@y/deep", "@y/deep@4.0.0"]]);
    expect([...lock.packages.keys()].sort()).toEqual(["@y/deep@4.0.0", "peer@3.0.0", "real@2.0.0", "web@1.0.0(peer@3.0.0)"]);
    expect(lock.packages.get("web@1.0.0(peer@3.0.0)")).toEqual({ name: "web", version: "1.0.0", brings: ["peer@3.0.0"] });
    expect(lock.packages.get("real@2.0.0")!.brings).toEqual(["@y/deep@4.0.0"]);
  });
  it("is told from npm's by its name", () => {
    expect(readLock("a/pnpm-lock.yaml", text)!.packages.size).toBe(4);
    expect(readLock("a/package-lock.json", text)).toBeNull();
    expect(readLock("a/yarn.lock", text)).toBeNull();
    expect(readPnpmLock("a: 1\n")).toBeNull();
  });
});
