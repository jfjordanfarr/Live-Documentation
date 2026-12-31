import { describe, expect, it } from "vitest";

import { joinLocks, lockedFor } from "./lockFiles";
import { readBunLock, readCargoLock, readLock, readNpmLock, readPnpmLock, readUvLock } from "./lockReaders";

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
  it("reads the form of before 2020, where a package that not everybody shares lies inside whoever has it for itself", () => {
    const old = readNpmLock(JSON.stringify({ name: "one", lockfileVersion: 1, requires: true, dependencies: { web: { version: "1.0.0", requires: { small: "^2", other: "1" }, dependencies: { small: { version: "2.0.0" } } }, small: { version: "1.0.0" }, other: { version: "1.1.0", requires: { small: "1" } } } }))!;
    expect(old.declared.get("")!.get("web")).toBe("node_modules/web"); expect(old.packages.get("node_modules/web")).toEqual({ name: "web", version: "1.0.0", brings: ["node_modules/other", "node_modules/web/node_modules/small"] }); expect(old.packages.get("node_modules/other")!.brings).toEqual(["node_modules/small"]);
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

describe("bun's lock file", () => {
  const lock = readBunLock(`{
  "lockfileVersion": 1,
  "workspaces": {
    "": { "name": "all", "devDependencies": { "check": "^2", }, },
    "apps/one": { "name": "@x/one", "dependencies": { "@x/kit": "workspace:*", "web": "^2", "odd": "1", }, },
  },
  "packages": {
    "@x/kit": ["@x/kit@workspace:packages/kit"],
    "@x/one": ["@x/one@workspace:apps/one"],

    "check": ["check@2.0.0", "", { "dependencies": { "@y/deep": "1", "small": "1" }, "bin": { "check": "run,]" } }, "sha512-a=="],
    "check/@y/deep": ["@y/deep@1.0.0", "", {}, "sha512-b=="],
    "odd": ["@z/real@1.5.0", "", { "peerDependencies": { "web": "2" } }, "sha512-c=="],
    "small": ["small@1.0.0", "", {}, "sha512-d=="],
    "web": ["web@1.0.0", "", {}, "sha512-e=="],
    "@x/one/web": ["web@2.0.0", "", { "optionalDependencies": { "small": "1", "gone": "1" }, }, "sha512-f=="],
  }
}`)!;
  it("finds for each folder the version it gets, and for each package what comes along", () => {
    expect([...lock.declared.get("")!]).toEqual([["check", "check"]]); expect([...lock.declared.get("apps/one")!]).toEqual([["web", "@x/one/web"], ["odd", "odd"]]); // The third is a folder of the same repository.
    expect(lock.packages.get("check")).toEqual({ name: "check", version: "2.0.0", brings: ["check/@y/deep", "small"] }); expect(lock.packages.get("@x/one/web")).toEqual({ name: "web", version: "2.0.0", brings: ["small"] }); expect(lock.packages.get("odd")!.name).toBe("@z/real"); expect(lock.packages.has("@x/kit")).toBe(false);
  });
  it("reads nothing into what is none", () => { for (const text of ["", "null", "{}", "{ \"packages\": {} }"]) expect(readBunLock(text), text).toBeNull(); });
});

describe("Cargo's lock file", () => {
  const written = `version = 4

[[package]]
name = "small"
version = "1.0.0"
source = "registry+https://example.invalid"

[[package]]
name = "small"
version = "2.0.0"
source = "registry+https://example.invalid"

[[package]]
name = "web"
version = "3.1.0"
source = "registry+https://example.invalid"
dependencies = [
 "small 2.0.0",
]

[[package]]
name = "ours"
version = "0.1.0"
dependencies = [
 "inner",
 "small 1.0.0",
 "web",
]

[[package]]
name = "inner"
version = "0.1.0"
dependencies = [
 "small 2.0.0",
]
`;
  it("finds what the crates of a repository ask for, and says nothing where two of them ask for another version of one", () => {
    const lock = readCargoLock(written)!; expect([...lock.packages.keys()]).toEqual(["small@1.0.0", "small@2.0.0", "web@3.1.0"]); expect(lock.packages.get("web@3.1.0")!.brings).toEqual(["small@2.0.0"]); expect([...lock.anywhere!.get("")!]).toEqual([["web", "web@3.1.0"]]);
  });
  it("reads the older form, with a root and where each comes from behind its name", () => {
    const lock = readCargoLock(`[root]\nname = "ours"\nversion = "0.1.0"\ndependencies = [\n "web 1.0.0 (registry+https://example.invalid)",\n "inner 0.1.0",\n]\n\n[[package]]\nname = "web"\nversion = "1.0.0"\nsource = "registry+https://example.invalid"\n`)!; expect([...lock.anywhere!.get("")!]).toEqual([["web", "web@1.0.0"]]);
  });
  it("reads nothing into what is none", () => { for (const text of ["", "a = 1", "[[package]\n"]) expect(readCargoLock(text), text).toBeNull(); });
});

describe("uv's lock file", () => {
  it("finds what each folder asks for, whichever way its name is written", () => {
    const lock = readUvLock(`version = 1

[[package]]
name = "ours"
source = { editable = "." }
dependencies = [
    { name = "py-web" },
    { name = "tool" },
]

[package.dev-dependencies]
test = [
    { name = "check", marker = "sys_platform == 'win32'" },
]

[[package]]
name = "tool"
source = { virtual = "tools/tool" }
dependencies = [{ name = "small", version = "2.0" }]

[[package]]
name = "py-web"
version = "1.2"
source = { registry = "https://example.invalid" }
dependencies = [{ name = "small", version = "1.0" }]

[[package]]
name = "check"
version = "7.0"
source = { registry = "https://example.invalid" }

[[package]]
name = "small"
version = "1.0"
source = { registry = "https://example.invalid" }

[[package]]
name = "small"
version = "2.0"
source = { registry = "https://example.invalid" }
`)!;
    expect([...lock.declared.get("")!]).toEqual([["py-web", "py-web@1.2"], ["check", "check@7.0"]]); expect([...lock.declared.get("tools/tool")!]).toEqual([["small", "small@2.0"]]); expect(lock.packages.get("py-web@1.2")!.brings).toEqual(["small@1.0"]);
    expect(lockedFor(lock, "", "Py_Web")).toBe("py-web@1.2"); expect(lockedFor(lock, "tools/tool", "small")).toBe("small@2.0"); expect(lockedFor(lock, "", "small")).toBeNull();
  });
});

describe("several lock files of one repository", () => {
  const npm = (version: string): string => JSON.stringify({ packages: { "": { dependencies: { web: "*" } }, "part": { dependencies: { web: "*" } }, "node_modules/web": { version } } }), cargo = "[[package]]\nname = \"crate\"\nversion = \"5.0.0\"\nsource = \"r\"\n\n[[package]]\nname = \"ours\"\nversion = \"1.0.0\"\ndependencies = [\"crate\"]\n";
  const lock = joinLocks([{ folder: "", lock: readLock("package-lock.json", npm("1.0.0"))! }, { folder: "site", lock: readLock("site/package-lock.json", npm("2.0.0"))! }, { folder: "native", lock: readLock("native/Cargo.lock", cargo)! }])!, version = (folder: string, name: string): string | undefined => lock.packages.get(lockedFor(lock, folder, name) ?? "")?.version;
  it("answers each folder from the file that locks it", () => { expect(version("", "web")).toBe("1.0.0"); expect(version("part", "web")).toBe("1.0.0"); expect(version("site", "web")).toBe("2.0.0"); expect(version("site/part", "web")).toBe("2.0.0"); expect(version("native/deep/crate", "crate")).toBe("5.0.0"); });
  it("does not answer for a folder that no file knows, whatever lies above it", () => { expect(version("elsewhere", "web")).toBeUndefined(); expect(version("site", "crate")).toBeUndefined(); });
  it("is the one there is, or none", () => { expect(joinLocks([])).toBeNull(); const one = readLock("package-lock.json", npm("1"))!; expect(joinLocks([{ folder: "", lock: one }])).toBe(one); });
});
