import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { GeneratorIdentity } from "@live-documentation/engine/live-docs/history/format";
import { lensOf } from "@live-documentation/engine/live-docs/history/lens";

const repository = path.resolve(__dirname, "..", "..", "..");
const source = path.join(repository, "packages", "generator", "src", "history", "generatorIdentity.ts");
const runIdentity = [
  "const { generatorIdentity } = require(process.argv[1]);",
  "generatorIdentity().then(value => process.stdout.write(JSON.stringify(value)), error => { console.error(error); process.exitCode = 1; });"
].join("\n");

let scratch: string;
let bundled: string;

beforeAll(async () => {
  scratch = fs.mkdtempSync(path.join(os.tmpdir(), "history-tool-identity-"));
  bundled = path.join(scratch, "generatorIdentity.cjs");
  await build({ entryPoints: [source], outfile: bundled, bundle: true, platform: "node", format: "cjs", target: "node22", tsconfig: path.join(repository, "tsconfig.base.json"), logLevel: "silent" });
});

afterAll(() => {
  if (scratch) fs.rmSync(scratch, { recursive: true, force: true });
});

function git(root: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

function commit(root: string, message: string): void {
  git(root, "add", ".");
  git(root, "-c", "user.name=Identity Fixture", "-c", "user.email=identity@example.test", "commit", "-qm", message);
}

/**
 * A lock shaped as this tool's own: the top, the two workspaces and the engine's link, the packages a summary loads
 * (the compiler, `glob`, and `tsx`, the launcher), and one it does not (`eslint`). Since 2026-11-20 the lens keys the
 * lock only through the entries a summary loads, found from the workspaces' entries, so a lock that does not name them
 * is no lock of this tool's and stops the run.
 */
function toolLock(versions: { typescript?: string; eslint?: string } = {}): string {
  const entry = (name: string, version: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    version,
    resolved: `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`,
    integrity: `sha512-${name}-${version}`,
    ...extra
  });
  const lock = {
    name: "live-documentation",
    lockfileVersion: 3,
    requires: true,
    packages: {
      "": { name: "live-documentation", workspaces: ["packages/engine", "packages/generator"], devDependencies: { eslint: "^10.0.0", tsx: "^4.0.0" } },
      "packages/engine": { name: "@live-documentation/engine", version: "0.0.0", dependencies: { glob: "^14.0.0", typescript: "^5.0.0" } },
      "packages/generator": { name: "@live-documentation/generator", version: "0.0.0", dependencies: { "@live-documentation/engine": "file:../engine" } },
      "node_modules/@live-documentation/engine": { resolved: "packages/engine", link: true },
      "node_modules/@live-documentation/generator": { resolved: "packages/generator", link: true },
      "node_modules/glob": entry("glob", "14.0.6"),
      "node_modules/typescript": entry("typescript", versions.typescript ?? "5.9.3"),
      "node_modules/tsx": entry("tsx", "4.23.15", { dev: true }),
      "node_modules/eslint": entry("eslint", versions.eslint ?? "10.15.0", { dev: true })
    }
  };
  return `${JSON.stringify(lock, null, 2)}\n`;
}

function fixture(withLock: boolean): { root: string; modulePath: string } {
  const root = fs.mkdtempSync(path.join(scratch, "tool-"));
  const engine = path.join(root, "packages", "engine");
  const generator = path.join(root, "packages", "generator");
  fs.mkdirSync(engine, { recursive: true });
  fs.mkdirSync(path.join(generator, "src"), { recursive: true });
  fs.writeFileSync(path.join(root, ".gitignore"), "packages/generator/dist/\n");
  fs.writeFileSync(path.join(engine, "marker.ts"), "export const engine = 1;\n");
  fs.writeFileSync(path.join(generator, "src", "marker.ts"), "export const generator = 1;\n");
  fs.writeFileSync(path.join(generator, "package.json"), JSON.stringify({ name: "@live-documentation/generator", version: "0.0.0" }));
  if (withLock) fs.writeFileSync(path.join(root, "package-lock.json"), toolLock());
  git(root, "init", "-q");
  git(root, "config", "core.autocrlf", "false");
  commit(root, "initial tool inputs");

  const modulePath = path.join(generator, "dist", "history", "generatorIdentity.js");
  fs.mkdirSync(path.dirname(modulePath), { recursive: true });
  fs.copyFileSync(bundled, modulePath);
  return { root, modulePath };
}

function identity(modulePath: string, cwd: string): GeneratorIdentity {
  return JSON.parse(execFileSync(process.execPath, ["-e", runIdentity, modulePath], { cwd, encoding: "utf8" })) as GeneratorIdentity;
}

const runSequenceCode = "require(process.argv[1]).sequenceCodeIdentity().then(value => process.stdout.write(value), error => { console.error(error); process.exitCode = 1; });";

/** The identity of the code that reads summaries into a sequence, of the fixture's checkout, with the variables given. */
function sequenceCode(modulePath: string, cwd: string, env: NodeJS.ProcessEnv = process.env): string {
  return execFileSync(process.execPath, ["-e", runSequenceCode, modulePath], { cwd, encoding: "utf8", env });
}

function key(value: GeneratorIdentity): string {
  return lensOf(value, DEFAULT_LIVE_DOCUMENTATION_CONFIG).key;
}

describe("the tool lock in the history lens", () => {
  it("invalidates for tracked dirty and committed changes of a keyed lock entry, but not of another entry or other checkout edits", () => {
    const { root, modulePath } = fixture(true);
    const initial = identity(modulePath, root);
    // An entry no summary loads, edited and not committed: the lock's bytes change, its keyed entries do not.
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ eslint: "10.16.0" }));
    const unkeyed = identity(modulePath, root);
    expect(unkeyed.modified).toBeNull();
    expect(key(unkeyed)).toBe(key(initial));

    // The compiler, edited and not committed.
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4", eslint: "10.16.0" }));
    const dirty = identity(modulePath, root);
    expect(dirty.code).toBe(initial.code);
    expect(dirty.modified).not.toBeNull();
    expect(key(dirty)).not.toBe(key(initial));

    commit(root, "change only the tool dependencies");
    const committed = identity(modulePath, root);
    expect(committed.modified).toBeNull();
    expect(committed.code).not.toBe(initial.code);
    expect(key(committed)).not.toBe(key(initial));

    // A committed change of an entry no summary loads leaves the code as it was.
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4", eslint: "10.17.0" }));
    commit(root, "bump only the linter");
    const linterCommit = identity(modulePath, root);
    expect(linterCommit.modified).toBeNull();
    expect(linterCommit.code).toBe(committed.code);
    expect(key(linterCommit)).toBe(key(committed));

    fs.writeFileSync(path.join(root, "README.md"), "a change outside tool inputs\n");
    expect(key(identity(modulePath, root))).toBe(key(committed));
    commit(root, "document the fixture");
    const unrelatedCommit = identity(modulePath, root);
    expect(unrelatedCommit.commit).not.toBe(committed.commit);
    expect(key(unrelatedCommit)).toBe(key(committed));
  });

  it("distinguishes an absent lock from an untracked lock, including changes to the same untracked path", () => {
    const { root, modulePath } = fixture(false);
    const absent = identity(modulePath, root);
    expect(absent.modified).toBeNull();
    expect(identity(modulePath, root).code).toBe(absent.code);

    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock());
    const first = identity(modulePath, root);
    expect(first.code).toBe(absent.code);
    expect(first.modified).not.toBeNull();
    expect(key(first)).not.toBe(key(absent));
    // The same untracked path, a keyed entry changed.
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4" }));
    const second = identity(modulePath, root);
    expect(second.modified).not.toBe(first.modified);
    expect(key(second)).not.toBe(key(first));
    // And an entry no summary loads changed: the bytes move, the keyed entries do not.
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4", eslint: "10.16.0" }));
    const third = identity(modulePath, root);
    expect(third.modified).toBe(second.modified);
    expect(key(third)).toBe(key(second));

    commit(root, "add the tool lock");
    const committed = identity(modulePath, root);
    expect(committed.modified).toBeNull();
    expect(committed.code).not.toBe(absent.code);
  });

  it("fingerprints an ignored tool lock and each later edit to its keyed entries, and no edit to the others", () => {
    const { root, modulePath } = fixture(false);
    fs.appendFileSync(path.join(root, ".gitignore"), "package-lock.json\n");
    commit(root, "ignore a local tool lock");
    const absent = identity(modulePath, root);
    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock());
    expect(git(root, "status", "--porcelain")).toBe("");
    const first = identity(modulePath, root);
    expect(first.code).toBe(absent.code);
    expect(first.modified).not.toBeNull();
    expect(key(first)).not.toBe(key(absent));

    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4" }));
    expect(git(root, "status", "--porcelain")).toBe("");
    const second = identity(modulePath, root);
    expect(second.modified).not.toBe(first.modified);
    expect(key(second)).not.toBe(key(first));

    fs.writeFileSync(path.join(root, "package-lock.json"), toolLock({ typescript: "5.9.4", eslint: "10.16.0" }));
    expect(git(root, "status", "--porcelain")).toBe("");
    const third = identity(modulePath, root);
    expect(third.modified).toBe(second.modified);
    expect(key(third)).toBe(key(second));
  });

  it("stops at a lock that does not name the workspaces a summary is made from, saying so", () => {
    const { root, modulePath } = fixture(true);
    fs.writeFileSync(path.join(root, "package-lock.json"), '{"lockfileVersion":3,"packages":{"tool":"first"}}\n');
    expect(() => execFileSync(process.execPath, ["-e", runIdentity, modulePath], { cwd: root, encoding: "utf8", stdio: "pipe" })).toThrow(/package-lock\.json holds no entry for packages\/engine/u);
  });

  it("keys on the code that makes a summary, and not on the tests or the modules that only read summaries", () => {
    const { root, modulePath } = fixture(true);
    const history = path.join(root, "packages", "engine", "src", "live-docs", "history");
    fs.mkdirSync(history, { recursive: true });
    fs.writeFileSync(path.join(history, "summary.ts"), "export const summary = 1;\n");
    fs.writeFileSync(path.join(history, "codec.ts"), "export const codec = 1;\n");
    fs.writeFileSync(path.join(root, "packages", "engine", "marker.test.ts"), "test(1);\n");
    commit(root, "the history's modules");
    const initial = identity(modulePath, root);

    // The codec and a test change, dirty and then committed: the summaries they would read are the same.
    fs.writeFileSync(path.join(history, "codec.ts"), "export const codec = 2;\n");
    fs.writeFileSync(path.join(root, "packages", "engine", "marker.test.ts"), "test(2);\n");
    fs.writeFileSync(path.join(history, "queries.ts"), "export const queries = 1;\n");
    expect(identity(modulePath, root).modified).toBeNull();
    commit(root, "change only what reads the summaries");
    expect(identity(modulePath, root).code).toBe(initial.code);
    expect(key(identity(modulePath, root))).toBe(key(initial));

    // The summary's own module changes what a summary says: dirty, then committed, then removed.
    fs.writeFileSync(path.join(history, "summary.ts"), "export const summary = 2;\n");
    const dirty = identity(modulePath, root);
    expect(dirty.modified).not.toBeNull();
    expect(key(dirty)).not.toBe(key(initial));
    commit(root, "change the summary");
    const committed = identity(modulePath, root);
    expect(committed.modified).toBeNull();
    expect(committed.code).not.toBe(initial.code);
    fs.rmSync(path.join(history, "summary.ts"));
    expect(identity(modulePath, root).modified).not.toBeNull();
    commit(root, "remove the summary");

    // The command's side of a summary, the tree's reading, and data beside the history's modules key it too.
    for (const file of ["git.ts", "table.json", "../../../../../tsconfig.base.json"]) {
      const before = identity(modulePath, root);
      fs.writeFileSync(path.join(history, file), `${file}\n`);
      expect(identity(modulePath, root).modified, file).not.toBeNull();
      commit(root, `add ${file}`);
      expect(identity(modulePath, root).code, file).not.toBe(before.code);
    }
  });

  it("names the code that reads summaries into a sequence, every module of the history folders but a test, an uncommitted edit included", () => {
    // The history command goes on from the sequence it wrote last only under the same identity: an edit of the codec
    // that the lens does not see must move it, before it is committed as after, or yesterday's reading goes on as today's.
    const { root, modulePath } = fixture(true);
    const history = path.join(root, "packages", "engine", "src", "live-docs", "history");
    fs.mkdirSync(history, { recursive: true });
    fs.writeFileSync(path.join(history, "codec.ts"), "export const codec = 1;\n");
    fs.writeFileSync(path.join(history, "codec.test.ts"), "test(1);\n");
    commit(root, "the codec");
    const initial = sequenceCode(modulePath, root);
    const lens = key(identity(modulePath, root));
    fs.writeFileSync(path.join(history, "codec.ts"), "export const codec = 2;\n");
    const dirty = sequenceCode(modulePath, root);
    expect(dirty).not.toBe(initial);
    expect(key(identity(modulePath, root))).toBe(lens);
    fs.writeFileSync(path.join(history, "codec.ts"), "export const codec = 3;\n");
    expect(sequenceCode(modulePath, root)).not.toBe(dirty);
    commit(root, "change the codec");
    const committed = sequenceCode(modulePath, root);
    expect(committed).not.toBe(initial);
    // A test, a file outside the two packages and a commit of neither leave it as it was.
    fs.writeFileSync(path.join(history, "codec.test.ts"), "test(2);\n");
    fs.writeFileSync(path.join(root, "README.md"), "a change outside the tool's code\n");
    expect(sequenceCode(modulePath, root)).toBe(committed);
    commit(root, "a test and the readme");
    expect(sequenceCode(modulePath, root)).toBe(committed);
  });

  it("names the git the steps' words come from, so that another git's words are not gone on from as this one's", () => {
    // A git that says it is another version and is otherwise the same, first on the path, as a container rebuilt with
    // another git would be: the lens, which keys the summaries, does not move, and the reading's identity does.
    const { root, modulePath } = fixture(true);
    if (process.platform === "win32") {
      // On Windows execFile("git", ...) without a shell searches PATH only for git.exe (ignoring .cmd and shell shims),
      // so preload a hook in the child Node process that intercepts `git ... --version` while forwarding every other call.
      const hook = path.join(scratch, "other-git-version.cjs");
      fs.writeFileSync(hook, [
        "const cp = require(\"node:child_process\");",
        "const util = require(\"node:util\");",
        "const orig = cp.execFile;",
        "const origCustom = orig[util.promisify.custom];",
        "const isVersion = (file, args) => file === \"git\" && Array.isArray(args) && args.includes(\"--version\");",
        "function wrapped(file, args, options, callback) {",
        "  if (isVersion(file, args)) {",
        "    const cb = typeof options === \"function\" ? options : callback;",
        "    if (cb) { process.nextTick(() => cb(null, \"git version 0.0.0.other\\n\", \"\")); return; }",
        "  }",
        "  return orig.apply(this, arguments);",
        "}",
        "wrapped[util.promisify.custom] = function (file, args, options) {",
        "  if (isVersion(file, args)) return Promise.resolve({ stdout: \"git version 0.0.0.other\\n\", stderr: \"\" });",
        "  return origCustom.apply(this, arguments);",
        "};",
        "cp.execFile = wrapped;"
      ].join("\n"), "utf8");
      const seqElsewhere = execFileSync(process.execPath, ["-r", hook, "-e", runSequenceCode, modulePath], { cwd: root, encoding: "utf8" });
      const seqElsewhereAgain = execFileSync(process.execPath, ["-r", hook, "-e", runSequenceCode, modulePath], { cwd: root, encoding: "utf8" });
      expect(seqElsewhere).not.toBe(sequenceCode(modulePath, root));
      expect(seqElsewhereAgain).toBe(seqElsewhere);
      const lensElsewhere = JSON.parse(execFileSync(process.execPath, ["-r", hook, "-e", runIdentity, modulePath], { cwd: root, encoding: "utf8" })) as GeneratorIdentity;
      expect(key(lensElsewhere)).toBe(key(identity(modulePath, root)));
      return;
    }
    const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    const other = fs.mkdtempSync(path.join(scratch, "other-git-"));
    fs.writeFileSync(path.join(other, "git"), `#!/bin/sh\nif [ "$1" = "-C" ] && [ "$3" = "--version" ]; then echo "git version 0.0.0.other"; exit 0; fi\nexec "${real}" "$@"\n`, { mode: 0o755 });
    const elsewhere = { ...process.env, PATH: `${other}${path.delimiter}${process.env.PATH ?? ""}` };
    expect(execFileSync("git", ["-C", root, "--version"], { encoding: "utf8", env: elsewhere }).trim()).toBe("git version 0.0.0.other");
    expect(sequenceCode(modulePath, root, elsewhere)).not.toBe(sequenceCode(modulePath, root));
    expect(sequenceCode(modulePath, root, elsewhere)).toBe(sequenceCode(modulePath, root, elsewhere));
    const lensElsewhere = JSON.parse(execFileSync(process.execPath, ["-e", runIdentity, modulePath], { cwd: root, encoding: "utf8", env: elsewhere })) as GeneratorIdentity;
    expect(key(lensElsewhere)).toBe(key(identity(modulePath, root)));
  });

  it("does not mistake an installed generator's host lock for this tool's lock", () => {
    const root = fs.mkdtempSync(path.join(scratch, "host-"));
    const installed = path.join(root, "node_modules", "@live-documentation", "generator");
    const modulePath = path.join(installed, "dist", "history", "generatorIdentity.js");
    fs.mkdirSync(path.dirname(modulePath), { recursive: true });
    fs.writeFileSync(path.join(root, ".gitignore"), "node_modules/\n");
    fs.writeFileSync(path.join(root, "package-lock.json"), "host dependency tree\n");
    fs.writeFileSync(path.join(installed, "package.json"), JSON.stringify({ name: "@live-documentation/generator", version: "0.0.0" }));
    fs.copyFileSync(bundled, modulePath);
    git(root, "init", "-q");
    git(root, "config", "core.autocrlf", "false");
    commit(root, "host dependencies");

    const initial = identity(modulePath, root);
    expect(initial).toEqual({ version: "0.0.0", code: null, commit: null, modified: null, unicode: process.versions.unicode });
    fs.writeFileSync(path.join(root, "package-lock.json"), "another host dependency tree\n");
    expect(identity(modulePath, root)).toEqual(initial);
    commit(root, "change host dependencies");
    expect(identity(modulePath, root)).toEqual(initial);
  });
});
