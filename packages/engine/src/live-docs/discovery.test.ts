import childProcess, { execFileSync, spawnSync } from "node:child_process";
import nodeFs from "node:fs";
import * as fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import * as os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig, type LiveDocumentationConfigInput } from "../config/liveDocumentationConfig";
import enginePath from "../tooling/enginePath";
import { gitIgnores } from "../tooling/gitIgnored";
import { NODE_GIT_HOST } from "../tooling/nodeGitHost";
import { NODE_FILE_HOST } from "../tooling/nodeHost";
import type { FileHost, FolderEntries } from "../tooling/workspaceFiles";
import { buildWorkspaceIndexes, discoverDocuments, discoverTargetFiles, discoverWorkspaceTargetFiles, inWorkspaceOrder, parseGitmodulesPaths } from "./discovery";
import { discoverWorkspaceTargetFilesWithHost } from "./discoveryCore";
import { machineFailure } from "./processMark";

const foldersGitIgnoresWhole = (root: string): ReadonlySet<string> => gitIgnores(root)?.folders ?? new Set();

async function symlinkDir(target: string, linkPath: string): Promise<void> {
  if (process.platform !== "win32") {
    await fs.symlink(target, linkPath);
    return;
  }
  try {
    await fs.symlink(target, linkPath, "dir");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EPERM") throw error;
    await fs.symlink(path.resolve(path.dirname(linkPath), target), linkPath, "junction");
  }
}

/** Whether this disk tells apart two names that differ in case alone, as Linux's do and Windows' and macOS's do not. */
const diskTellsCaseApart = ((): boolean => {
  const probe = nodeFs.mkdtempSync(path.join(os.tmpdir(), "case-probe-"));
  nodeFs.writeFileSync(path.join(probe, "a"), "");
  const apart = !nodeFs.existsSync(path.join(probe, "A"));
  nodeFs.rmSync(probe, { recursive: true, force: true });
  return apart;
})();

/**
 * A workspace with a file for every rule: hidden files and folders, files no
 * reader handles (a workflow, a `Makefile`), the repository's store,
 * installed packages at two depths, the default docs root and another folder
 * a configuration may name as its docs root, dependency and container lock files,
 * documents (markdown anywhere, an agent's skill among them, other prose
 * formats, licences and their kin by name, a note beside the docs root's base
 * layer and a readme inside it, a readme in the ignored build) beside source
 * files whose names only look like documents, a build the `.gitignore`
 * ignores, and trees a configuration may exclude.
 */
const FILES = [
  ".agents/skills/map/SKILL.md",
  ".config.json",
  ".devcontainer-lock.json",
  ".devcontainer/devcontainer-lock.json",
  ".devcontainer/devcontainer.json",
  ".git/hooks/pre-commit.js",
  ".github/workflows/ci.yml",
  ".gitignore",
  ".live-documentation/cache/extract.json",
  ".live-documentation/history/history.json",
  ".live-documentation/notes.md",
  ".live-documentation/scan.fpk",
  ".live-documentation/source/helper.ts",
  ".live-documentation/source/readme.md",
  "CHANGELOG",
  "COPYING.txt",
  "LICENSE",
  "Makefile",
  "Pipfile.lock",
  "README.md",
  "dist/README.md",
  "dist/bundle.js",
  "docs/guide.rst",
  "docs/ld/scan.fpk",
  "node_modules/dep/index.js",
  "package-lock.json",
  "packages/app/LICENSE-APACHE-2.0",
  "packages/app/node_modules/dep/index.js",
  "packages/app/packages.lock.json",
  "src/data.json",
  "src/index.ts",
  "src/license.ts",
  "src/notice_test.go",
  "src/readme-generator.ts",
  "tools/other.ts",
  "tools/self/x.ts",
  "vendor/lib.ts"
];

/** What the default discovers in that workspace: every file (including Markdown documents, hand-authored notes, and legacy tracked `.live-documentation/source/` files) except derived outputs (`scan.fpk`, `cache/`, `history/`), lock files, non-Markdown documents, and what .gitignore ignores. */
const DOCUMENTED = [
  ".agents/skills/map/SKILL.md",
  ".config.json",
  ".devcontainer/devcontainer.json",
  ".github/workflows/ci.yml",
  ".gitignore",
  ".live-documentation/notes.md",
  ".live-documentation/source/helper.ts",
  ".live-documentation/source/readme.md",
  "Makefile",
  "README.md",
  "docs/ld/scan.fpk",
  "src/data.json",
  "src/index.ts",
  "src/license.ts",
  "src/notice_test.go",
  "src/readme-generator.ts",
  "tools/other.ts",
  "tools/self/x.ts",
  "vendor/lib.ts"
];

describe("inWorkspaceOrder", () => {
  it("orders files by their workspace paths, the same whether the platform spells them with slashes or backslashes", () => {
    const relative = ["Data/Order.cs", "DataAccess/Order.cs", "Shop.Data/Customer.cs", "Shop.Data2/Customer.cs", "src/a.cs", "src0/a.cs"];
    const linux = relative.map((file) => ({ absolute: `/repo/${file}`, relative: file }));
    const windows = relative.map((file) => ({ absolute: `C:\\repo\\${file.split("/").join("\\")}`, relative: file }));
    // An order of the absolute paths, as discovery once sorted, puts Windows's `DataAccess\\` before `Data\\`.
    expect([...windows].sort((a, b) => (a.absolute < b.absolute ? -1 : 1)).map((file) => file.relative)).not.toEqual(relative);
    expect(inWorkspaceOrder([...linux].reverse()).map((file) => file.relative)).toEqual(relative);
    expect(inWorkspaceOrder([...windows].reverse()).map((file) => file.relative)).toEqual(relative);
  });
});

describe("discoverTargetFiles", () => {
  let workspace: string;

  beforeEach(async () => {
    workspace = await fs.mkdtemp(path.join(os.tmpdir(), "discover-target-files-"));
    for (const file of FILES) {
      await fs.mkdir(path.dirname(path.join(workspace, file)), { recursive: true });
      await fs.writeFile(path.join(workspace, file), file === ".gitignore" ? "dist/\n" : "", "utf8");
    }
  });

  afterEach(async () => {
    await fs.rm(workspace, { recursive: true, force: true });
  });

  /** The discovered files as workspace-relative paths, in the order discovery returns them. */
  async function discover(config: LiveDocumentationConfigInput = {}, include: string[] = []): Promise<string[]> {
    const files = await discoverTargetFiles({
      workspaceRoot: workspace,
      config: normalizeLiveDocumentationConfig(config),
      include: new Set(include),
      changedOnly: false
    });
    return files.map((file) => path.relative(workspace, file).split(path.sep).join("/"));
  }

  it("documents every file by default including Markdown and tracked files under root outside scan.fpk/cache/history, and never .git, node_modules, derived outputs, lock files, non-Markdown documents or what .gitignore ignores", async () => {
    expect(await discover()).toEqual(DOCUMENTED);
  });

  it("holds configured globs and an include set to the same rules, whatever they name", async () => {
    expect(await discover({ glob: ["**/*.md", "**/*.json", "LICENSE", "CHANGELOG"] })).toEqual([
      ".agents/skills/map/SKILL.md",
      ".config.json",
      ".devcontainer/devcontainer.json",
      ".live-documentation/notes.md",
      ".live-documentation/source/readme.md",
      "README.md",
      "src/data.json"
    ]);
    expect(await discover({}, ["**/*"])).toEqual(DOCUMENTED);
    expect(await discover({}, ["README.md", ".agents/skills/map/SKILL.md", "LICENSE", "packages/app/LICENSE-APACHE-2.0", "COPYING.txt", "CHANGELOG", "docs/guide.rst", "package-lock.json", "src/index.ts"]))
      .toEqual([".agents/skills/map/SKILL.md", "README.md", "src/index.ts"]);
  });

  it("reads file symlinks but never mistakes directory or dangling symlinks for source or documents", async () => {
    await fs.symlink("src/index.ts", path.join(workspace, "entry.ts"));
    await fs.symlink("README.md", path.join(workspace, "guide.md"));
    await symlinkDir(".agents/skills", path.join(workspace, "skills"));
    await symlinkDir("src", path.join(workspace, "directory.md"));
    await fs.symlink("missing.ts", path.join(workspace, "dangling.ts"));
    await fs.symlink("missing.md", path.join(workspace, "dangling.md"));

    expect(await discover()).toEqual([...DOCUMENTED, "entry.ts", "guide.md"].sort());
    expect(await discover({}, ["skills", "directory.md", "dangling.ts", "entry.ts"]))
      .toEqual(["entry.ts"]);
    expect(await documents()).toContain("guide.md");
    expect(await documents()).not.toContain("directory.md");
    expect(await documents()).not.toContain("dangling.md");
  });

  it("leaves container feature locks out even when named explicitly, while keeping configuration and similarly named source files", async () => {
    const configuration = ".devcontainer.json";
    const source = "src/devcontainer-lock.json.ts";
    await fs.writeFile(path.join(workspace, configuration), '{"features":{}}', "utf8");
    await fs.writeFile(path.join(workspace, source), "export const lock = 1;", "utf8");
    const include = [".devcontainer-lock.json", ".devcontainer/devcontainer-lock.json", ".devcontainer/devcontainer.json", configuration, source];

    expect(await discover({}, include)).toEqual([".devcontainer.json", ".devcontainer/devcontainer.json", source]);
  });

  it("derives the derived-output root from the configuration, however a relative path is spelled, and refuses an absolute root", async () => {
    for (const root of ["docs/ld", "./docs/ld/", "docs\\ld"]) {
      const files = await discover({ root });
      expect(files, root).toContain(".live-documentation/scan.fpk");
      expect(files, root).toContain(".live-documentation/cache/extract.json");
      expect(files, root).toContain(".live-documentation/history/history.json");
      expect(files, root).toContain(".live-documentation/source/helper.ts");
      expect(files, root).not.toContain("docs/ld/scan.fpk");
    }
    await expect(discover({ root: path.join(workspace, "docs", "ld") })).rejects.toThrow(/must be a relative folder inside the workspace/u);
  });

  it("documents the build once the .gitignore no longer ignores it", async () => {
    await fs.rm(path.join(workspace, ".gitignore"));
    expect(await discover()).toContain("dist/bundle.js");
  });

  // Until 2026-11-20 a read of `.gitignore` that failed for any cause read as no `.gitignore`, and the build it ignores
  // was mapped. The workspace lies in no repository, so `.gitignore` is read by discovery itself.
  it("rejects with a read of the .gitignore that fails for a cause of the machine's, rather than map what it ignores", async () => {
    const gitignore = path.join(workspace, ".gitignore");
    const readFile = nodeFs.promises.readFile;
    for (const [code, message] of [["EMFILE", "too many open files"], ["EACCES", "permission denied"]]) {
      const spy = vi.spyOn(nodeFs.promises, "readFile").mockImplementation(((...args: unknown[]) =>
        path.resolve(String(args[0])) === path.resolve(gitignore)
          ? Promise.reject(Object.assign(new Error(`${code}: ${message}, open '${gitignore}'`), { code, syscall: "open" }))
          : Reflect.apply(readFile, nodeFs.promises, args)) as typeof nodeFs.promises.readFile);
      // `discovery.ts` imports `node:fs/promises` as a module, whose bindings follow the object only when synced.
      syncBuiltinESMExports();
      try {
        await expect(discover(), code).rejects.toThrow(`${code}: ${message}`);
      } finally {
        spy.mockRestore();
        syncBuiltinESMExports();
      }
    }
    expect(await discover()).not.toContain("dist/bundle.js");
  });

  it("skips what the configuration excludes, by path or by glob, and nothing beside", async () => {
    const files = await discover({ exclude: ["vendor/**", "./tools/self/x.ts"] });
    expect(files).not.toContain("vendor/lib.ts");
    expect(files).not.toContain("tools/self/x.ts");
    expect(files).toContain("tools/other.ts");
    expect(files).toContain("src/index.ts");
  });
  /** The documents discovery finds in that workspace, as workspace-relative paths. */
  async function documents(config: LiveDocumentationConfigInput = {}): Promise<string[]> {
    return discoverDocuments({ workspaceRoot: workspace, config: normalizeLiveDocumentationConfig(config) });
  }

  it("finds the documents of the whole workspace, whatever the globs name, except derived outputs, the ignored build and what the configuration excludes", async () => {
    const all = [
      ".agents/skills/map/SKILL.md",
      ".live-documentation/notes.md",
      ".live-documentation/source/readme.md",
      "CHANGELOG",
      "COPYING.txt",
      "LICENSE",
      "README.md",
      "docs/guide.rst",
      "packages/app/LICENSE-APACHE-2.0"
    ];
    expect(await documents()).toEqual(all);
    expect(await documents({ glob: ["src/**/*.ts"] })).toEqual(all);
    expect(await documents({ exclude: ["packages/**", "docs/guide.rst"] })).toEqual(all.filter((file) => !file.startsWith("packages/") && file !== "docs/guide.rst"));
    await fs.rm(path.join(workspace, ".gitignore"));
    expect(await documents()).toContain("dist/README.md");
  });

  it("keeps a file git tracks although the .gitignore ignores its folder, as git itself does", async () => {
    // `.vscode/` is ignored, and `.vscode/settings.json` is committed on purpose with `git add -f`.
    await fs.appendFile(path.join(workspace, ".gitignore"), ".vscode/\n", "utf8");
    await fs.mkdir(path.join(workspace, ".vscode"), { recursive: true });
    await fs.writeFile(path.join(workspace, ".vscode/settings.json"), "{}", "utf8");
    await fs.writeFile(path.join(workspace, ".vscode/tasks.json"), "{}", "utf8");
    const git = (...args: string[]): void => { execFileSync("git", args, { cwd: workspace, stdio: "ignore" }); };
    git("init", "-q");
    git("-c", "user.email=test@example.com", "-c", "user.name=test", "add", "-f", ".vscode/settings.json");

    const found = await discover();

    expect(found).toContain(".vscode/settings.json");
    expect(found).not.toContain(".vscode/tasks.json");
  });
});

/**
 * A pattern in `exclude` follows what git does for the repository: where git's `core.ignorecase` is true, as git sets
 * it on a clone on Windows or macOS, the pattern matches a path in any case; otherwise exactly (the root's ruling of
 * 2026-11-19, after the Windows and command-line probe found `vendor/**` missing `Vendor/`). Each case imitates one.
 */
describe("exclude and the case of a path", () => {
  const folders: string[] = [];
  afterEach(async () => {
    for (const folder of folders.splice(0)) await fs.rm(folder, { recursive: true, force: true });
  });

  async function repository(ignoreCase: boolean | undefined): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-case-"));
    folders.push(root);
    execFileSync("git", ["init", "-q"], { cwd: root });
    if (ignoreCase !== undefined) execFileSync("git", ["config", "core.ignorecase", String(ignoreCase)], { cwd: root });
    else spawnSync("git", ["config", "--unset", "core.ignorecase"], { cwd: root });
    await fs.mkdir(path.join(root, "Vendor"));
    await fs.writeFile(path.join(root, "Vendor", "Lib.cs"), "class Lib { }\n");
    await fs.writeFile(path.join(root, "App.cs"), "class App { }\n");
    return root;
  }

  async function found(root: string): Promise<string[]> {
    const config = normalizeLiveDocumentationConfig({ exclude: ["vendor/**"] });
    return (await discoverTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false })).map((file) => path.relative(root, file).split(path.sep).join("/"));
  }

  it("matches in any case where git ignores case", async () => {
    expect(await found(await repository(true))).toEqual(["App.cs"]);
  });

  it("matches exactly where git does not, and where git says nothing", async () => {
    expect(await found(await repository(false))).toEqual(["App.cs", "Vendor/Lib.cs"]);
    expect(await found(await repository(undefined))).toEqual(["App.cs", "Vendor/Lib.cs"]);
  });
});

/**
 * Since 2026-11-20 the walk does not read the folders git ignores whole, and finds the same files and documents as
 * before. Each case is one where a wrong shortening would find another list: a folder that holds a tracked file, the
 * kinds of excludes file, nested repositories, odd names, git's case rule, and the paths git refuses, after which
 * discovery reads the root `.gitignore` alone. A folder `.git/info/exclude` names stands for what that rule keeps and
 * git's own answer drops.
 */
describe("the folders git ignores whole", () => {
  const folders: string[] = [];
  const globalConfig = process.env.GIT_CONFIG_GLOBAL;
  afterEach(async () => {
    for (const folder of folders.splice(0)) await fs.rm(folder, { recursive: true, force: true });
    if (globalConfig === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = globalConfig;
  });

  async function repository(files: Record<string, string>): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-ignored-"));
    folders.push(root);
    for (const [relative, text] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(root, relative)), { recursive: true });
      await fs.writeFile(path.join(root, relative), text);
    }
    git(root, "init", "-q");
    return root;
  }

  function git(root: string, ...args: string[]): void {
    execFileSync("git", ["-C", root, "-c", "user.email=test@example.com", "-c", "user.name=test", ...args], { stdio: "ignore" });
  }

  async function found(root: string, config: LiveDocumentationConfigInput = {}): Promise<{ files: string[]; documents: string[] }> {
    const normalized = normalizeLiveDocumentationConfig(config);
    const files = await discoverTargetFiles({ workspaceRoot: root, config: normalized, include: new Set(), changedOnly: false });
    return { files: files.map((file) => path.relative(root, file).split(path.sep).join("/")), documents: await discoverDocuments({ workspaceRoot: root, config: normalized }) };
  }

  it("never reads a folder git ignores whole, and reads one that holds a tracked file", async () => {
    const root = await repository({ ".gitignore": "build/\nmixed/\n", "a.ts": "", "README.md": "", "build/deep/b.ts": "", "mixed/kept.ts": "", "mixed/sub/c.ts": "" });
    git(root, "add", "-f", "mixed/kept.ts");
    // Every folder the shortened walks read, they read through the Node host (`fs.promises.readdir`); walks that
    // shortened nothing would read `build/` too, and are red here as well.
    const read: string[] = [];
    const note = (folder: unknown): void => {
      read.push(path.relative(root, String(folder)).split(path.sep).join("/"));
    };
    const readdir = nodeFs.promises.readdir;
    const spy = vi.spyOn(nodeFs.promises, "readdir").mockImplementation(((...args: unknown[]) => {
      note(args[0]);
      return Reflect.apply(readdir, nodeFs.promises, args);
    }) as unknown as typeof nodeFs.promises.readdir);
    let result: { files: string[]; documents: string[] };
    try {
      result = await found(root);
    } finally {
      spy.mockRestore();
    }
    expect(result).toEqual({ files: [".gitignore", "README.md", "a.ts", "mixed/kept.ts"], documents: ["README.md"] });
    // Both walks, the files' and the documents', read the workspace and `mixed`, and nothing else.
    expect([...new Set(read)].sort()).toEqual(["", "mixed"]);
  });

  it("keeps a tracked file inside an ignored folder and what no excludes file names, and drops what each kind names", async () => {
    const excludes = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "discovery-global-")), "excludes");
    folders.push(path.dirname(excludes));
    await fs.writeFile(excludes, "global/\n");
    await fs.writeFile(`${excludes}.gitconfig`, `[core]\n\texcludesFile = ${excludes.split(path.sep).join("/")}\n`);
    process.env.GIT_CONFIG_GLOBAL = `${excludes}.gitconfig`;
    const root = await repository({
      ".gitignore": "build/\nmixed/\n*.log\n", "a.ts": "",
      "build/b.ts": "", "build/deep/README.md": "",
      "mixed/kept.ts": "", "mixed/dropped.ts": "", "mixed/sub/c.ts": "", "mixed/sub/NOTES.md": "",
      "logs/x.log": "", "part/y.log": "", "part/kept.ts": "",
      "sub/.gitignore": "local/\n", "sub/local/d.ts": "", "sub/kept.ts": "",
      "excluded/e.ts": "", "global/g.ts": "", "global/README.md": "", "README.md": ""
    });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "excluded/\n");
    git(root, "add", "-f", "mixed/kept.ts");

    expect(await found(root)).toEqual({ files: [".gitignore", "README.md", "a.ts", "mixed/kept.ts", "part/kept.ts", "sub/.gitignore", "sub/kept.ts"], documents: ["README.md"] });
    expect([...foldersGitIgnoresWhole(root)].sort()).toEqual(["build", "excluded", "global", "logs", "mixed/sub", "sub/local"]);
  });

  it("does not walk a nested repository or a worktree inside an ignored folder, and reads one elsewhere as before", async () => {
    const root = await repository({ ".gitignore": "ignored/\n", "a.ts": "", "ignored/nested/n.ts": "", "open/nested/m.ts": "", "open/nested/.gitignore": "build/\n", "open/nested/build/out.ts": "" });
    git(root, "add", ".gitignore", "a.ts");
    git(root, "commit", "-qm", "first");
    git(path.join(root, "ignored", "nested"), "init", "-q");
    git(path.join(root, "open", "nested"), "init", "-q");
    git(root, "worktree", "add", "-q", "--detach", "ignored/worktree");

    // Git reads the nested repository's .gitignore for the paths it is given, as it did before; its `.git` is never documented.
    expect((await found(root)).files).toEqual([".gitignore", "a.ts", "open/nested/.gitignore", "open/nested/m.ts"]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual(["ignored"]);
  });

  it("reads names with spaces, glob characters, other alphabets and a newline as names", async () => {
    const odd = process.platform === "win32" ? "a [b]{c,d} é" : "a [b]*{c,d} é\nf";
    const root = await repository({ ".gitignore": "/odd*\n", [`odd ${odd}/x.ts`]: "", [`kept ${odd}/y.ts`]: "", "[b]/z.ts": "" });
    expect((await found(root)).files).toEqual([".gitignore", "[b]/z.ts", `kept ${odd}/y.ts`]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual([`odd ${odd}`]);
  });

  it("follows git's case rule where git matches names without regard to case, and exactly where it does not", async () => {
    for (const ignoreCase of [true, false]) {
      const root = await repository({ ".gitignore": "Build/\n", "build/a.ts": "", "b.ts": "" });
      git(root, "config", "core.ignorecase", String(ignoreCase));
      expect((await found(root)).files).toEqual(ignoreCase ? [".gitignore", "b.ts"] : [".gitignore", "b.ts", "build/a.ts"]);
    }
  });

  it("judges each path by its name, a name a tracked file's wildcard pattern would match among them", async () => {
    const entries: Record<string, string> = { ".gitignore": "build/\n*.log\n", "a1/build/x.ts": "", "a[1]/build/x.ts": "", "a1.log": "", "a[1].log": "", "kept.ts": "" };
    const tracked = ["a1/build/x.ts", "a1.log"];
    const expected = [".gitignore", "a1.log", "a1/build/x.ts", "kept.ts"];
    if (process.platform !== "win32") {
      Object.assign(entries, { "b?/out/x.ts": "", "bc/out/x.ts": "", "a\\b/out/x.ts": "", "ab/out/x.ts": "" });
      tracked.push("bc/out/x.ts", "ab/out/x.ts");
      expected.splice(3, 0, "ab/out/x.ts", "bc/out/x.ts");
    }
    const root = await repository(entries);
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "out/\n");
    git(root, "add", "-f", ...tracked);
    // Asked as patterns, `a[1]/build/x.ts` matched the tracked `a1/build/x.ts` and was kept, and so each of the others;
    // `a[1]/build` is not a folder git ignores whole, since its pattern matches a tracked file's folder, so it is walked.
    expect((await found(root)).files).toEqual(expected);
  });

  // Two such folders can only be made where the disk tells case apart; on a disk that folds case there is one.
  it.runIf(diskTellsCaseApart)("reads as empty only the folder git names, not one whose name differs from it in case alone, where the disk tells case apart", async () => {
    const root = await repository({ ".gitignore": "/Build/\n", "Build/a.ts": "", "build/b.ts": "" });
    git(root, "config", "core.ignorecase", "false");
    expect((await found(root)).files).toEqual([".gitignore", "build/b.ts"]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual(["Build"]);
  });

  it("judges a submodule's and nested repository's files by outer ignore and plain-text .gitignore hierarchy without invoking nested git", async () => {
    const root = await repository({
      ".gitignore": "build/\n",
      "build/a.ts": "",
      "excluded/e.ts": "",
      "module/b.ts": "",
      "module/.gitignore": "own.ts\n",
      "module/own.ts": "",
      "module/mine.ts": "",
      "module/x.gen": "",
      "module/build/m.ts": "",
      "module/sub/.gitignore": "secret.ts\n",
      "module/sub/secret.ts": "",
      "module/sub/ok.ts": "",
      "nest/n.ts": "",
      "nest/y.gen": "",
      "nest/mine.ts": "",
      "c.ts": ""
    });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "excluded/\n*.gen\n");
    git(path.join(root, "module"), "init", "-q");
    git(path.join(root, "module"), "add", "b.ts", "x.gen", ".gitignore");
    git(path.join(root, "module"), "commit", "-qm", "module");
    await fs.appendFile(path.join(root, "module", ".git", "info", "exclude"), "mine.ts\n");
    git(path.join(root, "nest"), "init", "-q");
    await fs.appendFile(path.join(root, "nest", ".git", "info", "exclude"), "mine.ts\n");
    git(root, "add", "module");

    // Outer git never enters `module/` or `nest/`, and git is never invoked inside them: plain-text `.gitignore`
    // files across the hierarchy judge their files (so `module/own.ts`, `module/sub/secret.ts`, and `module/build/m.ts`
    // are dropped, while `.git/info/exclude` entries are not read inside nested repositories).
    expect((await found(root)).files).toEqual([
      ".gitignore", "c.ts",
      "module/.gitignore", "module/b.ts", "module/mine.ts", "module/sub/.gitignore", "module/sub/ok.ts", "module/x.gen",
      "nest/mine.ts", "nest/n.ts", "nest/y.gen"
    ]);
  });

  it("judges a path through a link to a folder by both the link path and its real target path", async () => {
    const root = await repository({ ".gitignore": "*.gen.ts\n", "src/real/r.ts": "", "src/real/s.gen.ts": "", "src/real/t.local.ts": "", "build/kept.ts": "" });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "build/\n*.local.ts\n");
    for (const folder of ["build", "open"]) {
      await fs.mkdir(path.join(root, folder), { recursive: true });
      await symlinkDir(path.join("..", "src", "real"), path.join(root, folder, "link"));
    }
    // A tracked file keeps `build` from being a folder git ignores whole, so that the walk finds what is under its link.
    git(root, "add", "-f", "build/kept.ts");

    // `*/**/*.ts` follows both links; `build/link` lies in a folder git ignores, and so does all that is under it.
    // `open/link` is not ignored itself, so each entry is also judged at its real target under `src/real/`: both
    // `s.gen.ts` (`.gitignore`) and `t.local.ts` (`.git/info/exclude`) are dropped rather than leaked through the link.
    expect((await found(root, { glob: ["*/**/*.ts", "**/*.md"] })).files).toEqual(["build/kept.ts", "open/link/r.ts", "src/real/r.ts"]);
    expect((await found(root)).files).toEqual([".gitignore", "build/kept.ts", "src/real/r.ts"]);
    // The run is told only of the linked file whose real target was not already ignored (`open/link/r.ts`).
    const warnings: string[] = [];
    const warned = async (glob: string[]): Promise<void> => {
      await discoverTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ glob }), include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) });
    };
    await warned(["**/*"]);
    expect(warnings).toEqual([]);
    await warned(["*/**/*.ts"]);
    expect(warnings).toEqual([expect.stringContaining("of 1 file(s), such as open/link/r.ts, reached through a link or in a nested repository: for them plain-text .gitignore files are read instead")]);
  });

  it.skipIf(process.platform === "win32")("judges a folder or a file whose path begins with a colon by its name", async () => {
    const root = await repository({ ".gitignore": "build/\n/:*\n!/:kept.ts\n", "build/a.ts": "", ":(bad)/c.ts": "", ":!x.ts": "", ":kept.ts": "", "excluded/e.ts": "", "d.ts": "" });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "excluded/\n");

    // Until 2026-11-20 git refused `:(bad)/c.ts` and `:!x.ts`, and the root .gitignore alone was read.
    expect((await found(root)).files).toEqual([".gitignore", ":kept.ts", "d.ts"]);
    expect([...foldersGitIgnoresWhole(root)].sort()).toEqual([":(bad)", "build", "excluded"]);
  });

  it("walks whole by the rule for no git where the listing fails, before the walk or after it, and says so but where git says there is no repository", async () => {
    const root = await repository({ ".gitignore": "build/\n", "build/a.ts": "", "excluded/e.ts": "", "b.local.ts": "", "c.ts": "" });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "excluded/\n*.local.ts\n");
    const warnings: string[] = [];
    const warn = (message: string): void => {
      warnings.push(message);
    };
    const told = async (): Promise<{ files: string[]; documents: string[] }> => {
      const config = normalizeLiveDocumentationConfig({});
      const files = await discoverTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, warn });
      return { files: files.map((file) => path.relative(root, file).split(path.sep).join("/")), documents: await discoverDocuments({ workspaceRoot: root, config, warn }) };
    };
    expect(await told()).toEqual({ files: [".gitignore", "c.ts"], documents: [] });
    expect(warnings).toEqual([]);
    // Outside every repository, by the folder's own structure, the rule for no git is the rule: nothing to warn of.
    const plain = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-plain-"));
    folders.push(plain);
    await fs.writeFile(path.join(plain, "a.ts"), "");
    await discoverTargetFiles({ workspaceRoot: plain, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false, warn });
    expect(warnings).toEqual([]);
    // A git whose listing fails, as one whose output passes the buffer would, from the `after`-th listing on: no folder
    // is left unread, and the root .gitignore alone judges, as with no git at all.
    if (process.platform === "win32") {
      // On Windows spawnSync("git", ...) without a shell ignores shell shims on PATH, so intercept git ls-files directly.
      const originalSpawnSync = childProcess.spawnSync;
      let calls = 0;
      let failAfter = 0;
      childProcess.spawnSync = ((command: string, args?: readonly string[], options?: unknown) => {
        if (command === "git" && Array.isArray(args) && args.includes("ls-files")) {
          const current = calls;
          calls += 1;
          if (current >= failAfter) {
            return { pid: 0, output: [null, "", ""], stdout: "", stderr: "", status: 128, signal: null };
          }
        }
        return Reflect.apply(originalSpawnSync, childProcess, [command, args, options]);
      }) as typeof childProcess.spawnSync;
      syncBuiltinESMExports();
      try {
        for (const after of [0, 1]) {
          calls = 0;
          failAfter = after;
          expect(await found(root), `failing after ${after}`).toEqual({ files: [".gitignore", "b.local.ts", "c.ts", "excluded/e.ts"], documents: [] });
          warnings.length = 0;
          calls = 0;
          await told();
          expect(warnings, `failing after ${after}`).toEqual([
            expect.stringMatching(after === 0 ? /^git could not be asked what it ignores in .* \(git exited with 128\)/u : /^git could not be asked what it ignores in .* after the walk \(git exited with 128\)/u),
            expect.stringContaining("git could not be asked what it ignores")
          ]);
        }
      } finally {
        childProcess.spawnSync = originalSpawnSync;
        syncBuiltinESMExports();
      }
      return;
    }
    const bin = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-git-"));
    folders.push(bin);
    const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    const count = path.join(bin, "count");
    await fs.writeFile(path.join(bin, "git"), `#!/bin/sh\nfor a in "$@"; do if [ "$a" = ls-files ]; then n=$(cat "${count}"); echo $((n + 1)) > "${count}"; [ "$n" -ge "$GIT_FAILS_AFTER" ] && exit 128; fi; done\nexec "${real}" "$@"\n`, { mode: 0o755 });
    const searchPath = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${searchPath ?? ""}`;
    try {
      // Failing from the first listing, and from the second, the one taken after the walk to judge it: the walk the
      // first listing shortened, which left `excluded/` unread, is made again whole.
      for (const after of ["0", "1"]) {
        await fs.writeFile(count, "0");
        process.env.GIT_FAILS_AFTER = after;
        expect(await found(root), `failing after ${after}`).toEqual({ files: [".gitignore", "b.local.ts", "c.ts", "excluded/e.ts"], documents: [] });
        // Never in silence: each walk says why git's word was not had (until 2026-11-20 neither did).
        warnings.length = 0;
        await fs.writeFile(count, "0");
        await told();
        expect(warnings, `failing after ${after}`).toEqual([
          expect.stringMatching(after === "0" ? /^git could not be asked what it ignores in .* \(git exited with 128\)/u : /^git could not be asked what it ignores in .* after the walk \(git exited with 128\)/u),
          expect.stringContaining("git could not be asked what it ignores")
        ]);
      }
    } finally {
      process.env.PATH = searchPath;
      delete process.env.GIT_FAILS_AFTER;
    }
  });

  it("judges by git's listing taken after the walk a folder a build makes while the walk runs", async () => {
    const root = await repository({ ".gitignore": "dist/\n", "a.ts": "" });
    // A stand-in for a build: the walk's first read of a folder makes `dist/` and a file in it, after the listing that
    // shortens the walk and before the one that judges it.
    const readdir = nodeFs.promises.readdir;
    let built = false;
    const spy = vi.spyOn(nodeFs.promises, "readdir").mockImplementation(((...args: unknown[]) => {
      if (!built) {
        built = true;
        nodeFs.mkdirSync(path.join(root, "dist"));
        nodeFs.writeFileSync(path.join(root, "dist", "out.js"), "");
      }
      return Reflect.apply(readdir, nodeFs.promises, args);
    }) as unknown as typeof nodeFs.promises.readdir);
    try {
      // Judged by the listing taken before the walk, `dist/out.js` was kept: a build output given a doc.
      expect((await found(root)).files).toEqual([".gitignore", "a.ts"]);
    } finally {
      spy.mockRestore();
    }
  });

  it("warns from both walks of a file in a nested repository git cannot be asked about, documents included", async () => {
    const root = await repository({ "a.ts": "", "nest/b.ts": "", "nest/README.md": "" });
    git(path.join(root, "nest"), "init", "-q");
    await fs.writeFile(path.join(root, "nest", ".git", "index"), "not an index\n");
    const warnings: string[] = [];
    const config = normalizeLiveDocumentationConfig({});
    await discoverTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) });
    expect(await discoverDocuments({ workspaceRoot: root, config, warn: (message) => warnings.push(message) })).toEqual(["nest/README.md"]);
    expect(warnings).toEqual([expect.stringContaining("of 2 file(s), such as nest/README.md,"), expect.stringContaining("of 1 file(s), such as nest/README.md,")]);
  });

  it("is silent only where the workspace lies in no repository by its own structure, and otherwise warns with git's own line, in git's own language", async () => {
    const warnings: string[] = [];
    const told = async (root: string): Promise<string[]> => {
      warnings.length = 0;
      const files = await discoverTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) });
      return files.map((file) => path.relative(root, file).split(path.sep).join("/"));
    };
    const said = (cwd: string): string => spawnSync("git", ["-C", cwd, "rev-parse", "--git-dir"], { encoding: "utf8" }).stderr.split(/\r?\n/u)[0];
    const names = ["GIT_DIR", "GIT_CEILING_DIRECTORIES", "LANGUAGE", "LANG", "LC_ALL"];
    const given = Object.fromEntries(names.map((name) => [name, process.env[name]]));
    try {
      // In git's German, which this container holds, the rule is the same: no word of git's is parsed.
      Object.assign(process.env, { LANGUAGE: "de", LANG: "en_US.UTF-8" });
      delete process.env.LC_ALL;
      const plain = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-plain-"));
      folders.push(plain);
      await fs.writeFile(path.join(plain, "a.ts"), "");
      const notRepo = said(plain);
      if (process.platform !== "win32") expect(notRepo).toMatch(/^Schwerwiegend: Kein Git-Repository/u);
      else expect(notRepo.length).toBeGreaterThan(0);
      expect(await told(plain)).toEqual(["a.ts"]);
      expect(warnings).toEqual([]);
      // A stale GIT_DIR: git names no repository there, though one was meant.
      process.env.GIT_DIR = path.join(plain, "gone.git");
      const staleGitDir = said(plain);
      if (process.platform !== "win32") expect(staleGitDir).toMatch(/^Schwerwiegend: Kein Git-Repository/u);
      else expect(staleGitDir.length).toBeGreaterThan(0);
      await told(plain);
      expect(warnings).toEqual([expect.stringContaining(`(${staleGitDir}`)]);
      delete process.env.GIT_DIR;
      // GIT_CEILING_DIRECTORIES hiding the repository's top above the workspace.
      const root = await repository({ ".gitignore": "*.log\n", "sub/a.ts": "", "sub/x.log": "" });
      process.env.GIT_CEILING_DIRECTORIES = root;
      const underCeiling = said(path.join(root, "sub"));
      if (process.platform !== "win32") expect(underCeiling).toMatch(/^Schwerwiegend: Kein Git-Repository/u);
      else expect(underCeiling.length).toBeGreaterThan(0);
      expect(await told(path.join(root, "sub"))).toEqual(["a.ts", "x.log"]);
      expect(warnings).toEqual([expect.stringContaining(`(${underCeiling}`)]);
      delete process.env.GIT_CEILING_DIRECTORIES;
      // A workspace below a folder whose `.git` names no repository.
      const stray = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-stray-"));
      folders.push(stray);
      await fs.writeFile(path.join(stray, ".git"), "gitdir: nowhere\n");
      await fs.mkdir(path.join(stray, "ws"));
      await fs.writeFile(path.join(stray, "ws", "a.ts"), "");
      const badGitfile = said(path.join(stray, "ws"));
      if (process.platform !== "win32") expect(badGitfile).toMatch(/^Schwerwiegend: gitfile does not point/u);
      else expect(badGitfile.length).toBeGreaterThan(0);
      await told(path.join(stray, "ws"));
      // Refused before invoking git so a planted `.git` file cannot direct git at another repository.
      expect(warnings).toEqual([expect.stringContaining(`gitfile ${path.join(stray, ".git")} does not point to a git directory`)]);
    } finally {
      for (const [name, value] of Object.entries(given)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  it("warns, and judges by the rule for no git, a workspace that is a repository whose work tree is elsewhere", async () => {
    const root = await repository({ ".gitignore": "*.log\n", "a.ts": "", "x.log": "", "b.local.ts": "" });
    await fs.appendFile(path.join(root, ".git", "info", "exclude"), "*.local.ts\n");
    const elsewhere = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-elsewhere-"));
    folders.push(elsewhere);
    git(root, "config", "core.worktree", elsewhere);
    expect(spawnSync("git", ["-C", root, "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" }).stdout).toBe("false\n");
    const warnings: string[] = [];
    const files = await discoverTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) });
    // Until this round the listing of the folder elsewhere judged the workspace, in silence: `x.log` was kept.
    expect(files.map((file) => path.relative(root, file))).toEqual([".gitignore", "a.ts", "b.local.ts"]);
    expect(warnings).toEqual([expect.stringContaining("lies outside the work tree of the repository git finds there")]);
  });

  it("judges by plain-text .gitignore hierarchy, and warns, a nested repository whose configuration git cannot read", async () => {
    const root = await repository({ ".gitignore": "*.tmp\n", "a.ts": "", "nest/b.ts": "", "nest/x.log": "", "nest/y.tmp": "", "nest/.gitignore": "*.log\n" });
    git(path.join(root, "nest"), "init", "-q");
    await fs.appendFile(path.join(root, "nest", ".git", "config"), "[broken\n");
    const warnings: string[] = [];
    const files = await discoverTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) });
    // Git is never invoked inside `nest/`; plain-text `.gitignore` files across the hierarchy drop both `y.tmp` and `x.log`.
    expect(files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual([".gitignore", "a.ts", "nest/.gitignore", "nest/b.ts"]);
    expect(warnings).toEqual([expect.stringContaining("of 4 file(s), such as nest/.gitignore,")]);
  });

  it("finds nothing in a workspace that lies inside a folder an outer repository ignores", async () => {
    const outerEntries: Record<string, string> = { ".gitignore": "inner/\n", "inner/a.ts": "", "inner/README.md": "" };
    if (process.platform !== "win32") outerEntries["inner/:(bad).ts"] = "";
    const outer = await repository(outerEntries);
    const root = path.join(outer, "inner");
    // Git names the workspace itself (`./`), which reads as empty; every file in it is ignored.
    expect(await found(root)).toEqual({ files: [], documents: [] });
    expect([...foldersGitIgnoresWhole(root)]).toEqual([""]);
  });

  it("judges a workspace that lies in no repository by plain-text .gitignore hierarchy without invoking nested git, and warns of nothing", async () => {
    // A folder of clones scanned as one, with `.gitignore` files at the workspace and clone levels.
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-clones-"));
    folders.push(root);
    const files: Record<string, string> = { ".gitignore": "*.cfg\n", "a.ts": "", "loose.cfg": "", "proj/.gitignore": "dist/\n", "proj/a.ts": "", "proj/settings.cfg": "", "proj/dist/bundle.js": "", "proj/README.md": "", "proj/dist/README.md": "" };
    for (const [relative, text] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(root, relative)), { recursive: true });
      await fs.writeFile(path.join(root, relative), text);
    }
    git(path.join(root, "proj"), "init", "-q");
    git(path.join(root, "proj"), "add", ".gitignore", "a.ts", "settings.cfg");
    expect(spawnSync("git", ["-C", root, "rev-parse"], { encoding: "utf8" }).status).toBe(128);
    const warnings: string[] = [];
    const config = normalizeLiveDocumentationConfig({});
    const documented = (await discoverTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, warn: (message) => warnings.push(message) })).map((file) => path.relative(root, file).split(path.sep).join("/"));
    // Without calling git inside `proj/`, the plain-text `.gitignore` hierarchy drops both `*.cfg` and `proj/dist/`.
    expect(documented).toEqual([".gitignore", "a.ts", "proj/.gitignore", "proj/README.md", "proj/a.ts"]);
    expect(await discoverDocuments({ workspaceRoot: root, config, warn: (message) => warnings.push(message) })).toEqual(["proj/README.md"]);
    expect(warnings).toEqual([]);
  });

  it("finds a file tracked during the walk in a folder the first listing left unread, by walking again", async () => {
    const root = await repository({ ".gitignore": "gen/\n", "a.ts": "", "gen/out.ts": "" });
    const listing = (): string => spawnSync("git", ["-C", root, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" }).stdout;
    expect(listing()).toBe("gen/\0");
    // A stand-in for a person or a tool: the walk's first read of a folder tracks `gen/out.ts`, after the listing that
    // left `gen/` unread and before the one that judges.
    const readdir = nodeFs.promises.readdir;
    let added = false;
    const spy = vi.spyOn(nodeFs.promises, "readdir").mockImplementation(((...args: unknown[]) => {
      if (!added) {
        added = true;
        git(root, "add", "-f", "gen/out.ts");
      }
      return Reflect.apply(readdir, nodeFs.promises, args);
    }) as unknown as typeof nodeFs.promises.readdir);
    let result: string[];
    try {
      result = (await found(root)).files;
    } finally {
      spy.mockRestore();
    }
    // Git's own word after the walk: `gen/` holds a tracked file, and is no longer ignored whole.
    expect(listing()).toBe("");
    // Until this round the tracked file was missing, in silence, until the next run.
    expect(result).toEqual([".gitignore", "a.ts", "gen/out.ts"]);
  });

  it("stops the walk where a folder cannot be read for a cause of the machine's, and reads an absent one as empty", async () => {
    const root = await repository({ ".gitignore": "build/\n", "a.ts": "", "src/b.ts": "", "build/c.ts": "" });
    const readdir = nodeFs.promises.readdir;
    const failing = (code: string): (() => void) => {
      const spy = vi.spyOn(nodeFs.promises, "readdir").mockImplementation(((...args: unknown[]) => {
        const folder = String(args[0]);
        if (path.relative(root, folder) === "src") {
          return Promise.reject(Object.assign(new Error(`${code}: failed, scandir '${folder}'`), { code, syscall: "scandir", path: folder }));
        }
        return Reflect.apply(readdir, nodeFs.promises, args);
      }) as unknown as typeof nodeFs.promises.readdir);
      return () => spy.mockRestore();
    };
    const config = normalizeLiveDocumentationConfig({});
    let restore = failing("EMFILE");
    try {
      // Until this round glob read `src` as empty: `src/b.ts` was missing, and its doc would have been pruned as stale.
      const stopped = await discoverTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false }).catch((error: unknown) => error);
      const expectedSrc = enginePath.join(enginePath.resolve(root), "src");
      expect(stopped).toMatchObject({ message: `cannot read the folder ${expectedSrc} (EMFILE: failed, scandir '${expectedSrc}'), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (src/), or name src/** in the configuration's exclude.`, cause: { code: "EMFILE" } });
      expect(machineFailure(stopped)).toBe(true);
      await expect(discoverDocuments({ workspaceRoot: root, config })).rejects.toMatchObject({ cause: { code: "EMFILE" } });
    } finally {
      restore();
    }
    restore = failing("ENOENT");
    try {
      // A folder gone between its listing and its read holds nothing to document.
      expect((await found(root)).files).toEqual([".gitignore", "a.ts"]);
    } finally {
      restore();
    }
  });

  it("finds nothing to document behind a link that loops or passes through a file", async () => {
    const root = await repository({ "a.ts": "" });
    await fs.symlink("loop.ts", path.join(root, "loop.ts"));
    await fs.symlink("a.ts/x", path.join(root, "through.ts"));
    await fs.symlink("loop.md", path.join(root, "loop.md"));
    // Read by the file system, each fails as a link to nothing: it loops, or passes through a file.
    if (process.platform === "win32") {
      await expect(fs.stat(path.join(root, "loop.ts"))).rejects.toMatchObject({ code: expect.stringMatching(/^(?:ELOOP|ENOENT)$/u) });
      await expect(fs.stat(path.join(root, "through.ts"))).rejects.toMatchObject({ code: expect.stringMatching(/^(?:ENOTDIR|ENOENT)$/u) });
    } else {
      await expect(fs.stat(path.join(root, "loop.ts"))).rejects.toMatchObject({ code: "ELOOP" });
      await expect(fs.stat(path.join(root, "through.ts"))).rejects.toMatchObject({ code: "ENOTDIR" });
    }
    // Until this round each stopped the whole walk, and a whole generate with it.
    expect(await found(root)).toEqual({ files: ["a.ts"], documents: [] });
  });

  it("stops at a link whose target cannot be read for a cause of the machine's", async () => {
    const root = await repository({ "a.ts": "" });
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-locked-target-"));
    folders.push(outside);
    await fs.mkdir(path.join(outside, "locked"));
    await fs.writeFile(path.join(outside, "locked", "x.ts"), "");
    await fs.symlink(path.join(outside, "locked", "x.ts"), path.join(root, "w.ts"));
    const linkPath = path.join(root, "w.ts");
    const stat = nodeFs.promises.stat;
    const spy = process.platform === "win32"
      ? vi.spyOn(nodeFs.promises, "stat").mockImplementation(((...args: unknown[]) => {
          if (path.resolve(String(args[0])) === path.resolve(linkPath)) {
            return Promise.reject(Object.assign(new Error(`EACCES: permission denied, stat '${linkPath}'`), { code: "EACCES", syscall: "stat", path: linkPath }));
          }
          return Reflect.apply(stat, nodeFs.promises, args);
        }) as unknown as typeof nodeFs.promises.stat)
      : undefined;
    if (process.platform !== "win32") await fs.chmod(path.join(outside, "locked"), 0);
    try {
      // The system's word first: the link's target cannot be reached.
      await expect(nodeFs.promises.stat(linkPath)).rejects.toMatchObject({ code: "EACCES" });
      await expect(discoverTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false })).rejects.toMatchObject({ code: "EACCES" });
    } finally {
      spy?.mockRestore();
      if (process.platform !== "win32") await fs.chmod(path.join(outside, "locked"), 0o755);
    }
  });
});

/**
 * A folder that cannot be read stops the scan unless the scan can tell that everything in it would be left out (the
 * root's ruling of 2026-11-20, corrected after the reviewer's second look, its words after the third): one its own
 * repository's git ignores, or that `exclude` names whole, is passed over as its files would have been, a database's
 * unreadable volume beside the code above all.
 */
describe("a folder that cannot be read", () => {
  const folders: string[] = [];
  const locked: string[] = [];
  const lockedPaths = new Set<string>();
  let readdirSpy: ReturnType<typeof vi.spyOn> | undefined;
  beforeEach(() => {
    if (process.platform === "win32") {
      const readdir = nodeFs.promises.readdir;
      readdirSpy = vi.spyOn(nodeFs.promises, "readdir").mockImplementation(((...args: unknown[]) => {
        const folder = String(args[0]);
        if (lockedPaths.has(path.resolve(folder))) {
          return Promise.reject(Object.assign(new Error(`EACCES: permission denied, scandir '${folder}'`), { code: "EACCES", syscall: "scandir", path: folder }));
        }
        return Reflect.apply(readdir, nodeFs.promises, args);
      }) as unknown as typeof nodeFs.promises.readdir);
    }
  });
  afterEach(async () => {
    readdirSpy?.mockRestore();
    readdirSpy = undefined;
    lockedPaths.clear();
    if (process.platform !== "win32") {
      for (const folder of locked.splice(0)) await fs.chmod(folder, 0o755);
    } else {
      locked.length = 0;
    }
    for (const folder of folders.splice(0)) await fs.rm(folder, { recursive: true, force: true });
  });

  /** A workspace holding `files` with their texts. */
  async function workspace(files: Record<string, string>): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-unreadable-"));
    folders.push(root);
    for (const [file, text] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await fs.writeFile(path.join(root, file), text);
    }
    return root;
  }
  /** Makes each folder unreadable (mode 000 on POSIX; intercepted EACCES on Windows), and asserts the system's word on it. */
  async function lock(root: string, ...names: string[]): Promise<void> {
    for (const name of names) {
      const target = path.join(root, name);
      if (process.platform === "win32") {
        lockedPaths.add(path.resolve(target));
      } else {
        await fs.chmod(target, 0);
      }
      locked.push(target);
      // The system's word first: the folder cannot be read.
      await expect(nodeFs.promises.readdir(target)).rejects.toMatchObject({ code: "EACCES" });
    }
  }
  const git = (cwd: string, ...args: string[]): string => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  async function scanned(root: string, config: LiveDocumentationConfigInput = {}): Promise<{ files: string[]; documents: string[] }> {
    const normalized = normalizeLiveDocumentationConfig(config);
    const files = await discoverTargetFiles({ workspaceRoot: root, config: normalized, include: new Set(), changedOnly: false });
    return { files: files.map((file) => path.relative(root, file).split(path.sep).join("/")), documents: await discoverDocuments({ workspaceRoot: root, config: normalized }) };
  }

  it("passes over a folder the configuration's exclude names whole", async () => {
    const root = await workspace({ "a.ts": "", "locked/x.ts": "" });
    git(root, "init", "-q");
    await lock(root, "locked");
    // Git does not ignore it: it is untracked, and on POSIX git also reports it cannot open the folder.
    if (process.platform !== "win32") {
      expect(spawnSync("git", ["-C", root, "status", "--porcelain", "-uall"], { encoding: "utf8" }).stderr).toContain("could not open directory 'locked/'");
    }
    // Until this round the scan stopped: `exclude` is applied after the walk.
    expect(await scanned(root, { exclude: ["locked/**"] })).toEqual({ files: ["a.ts"], documents: [] });
    // A pattern that leaves some of it kept leaves it to stop the scan.
    await expect(scanned(root, { exclude: ["locked/*.md"] })).rejects.toThrow(/^cannot read the folder .*locked \(EACCES: .*\), and the scan cannot tell that everything in it would be left out: /u);
  });

  it("stops the scan at a folder named in exclude by a pattern that leaves some of it kept, and names the one that works", async () => {
    const root = await workspace({ "a.ts": "", "open/x.ts": "" });
    git(root, "init", "-q");
    await lock(root, "open");
    // In the configuration's glob language none of these matches every path below `open/`: `open` and `open/` match no
    // path below it, `open/*` none two folders down, and `**/open/**` none at all, since `**` stands for one or more
    // characters and a top-level `open` has none before it. The reviewer's runs, 2026-11-20: until this round the
    // message sent a person to `exclude` without saying which pattern works, and each of these did not.
    const expectedOpen = enginePath.join(enginePath.resolve(root), "open");
    for (const pattern of ["open", "open/", "open/*", "**/open/**"]) {
      const stopped = await scanned(root, { exclude: [pattern] }).catch((error: unknown) => error);
      expect(stopped, pattern).toMatchObject({ message: `cannot read the folder ${expectedOpen} (EACCES: permission denied, scandir '${expectedOpen}'), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (open/), or name open/** in the configuration's exclude.`, cause: { code: "EACCES" } });
    }
  });

  it("stops the scan where git's rule names a folder's contents and not the folder, and passes it over where the rule names the folder", async () => {
    const root = await workspace({ "a.ts": "", ".gitignore": "cache/*\n" });
    git(root, "init", "-q");
    await fs.mkdir(path.join(root, "cache"));
    const listing = (): string => spawnSync("git", ["-C", root, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" }).stdout;
    // The Windows lock intercepts Node alone. Git can still see x.ts and report the whole folder ignored.
    // Give the walk Git's own listing from before there was anything to see inside, as with mode 000 on POSIX.
    expect(listing()).toBe("");
    const unseen = gitIgnores(root);
    expect(unseen?.folders).toEqual(new Set());
    const host = process.platform === "win32" ? { ...NODE_FILE_HOST, git: { ...NODE_GIT_HOST, ignores: () => unseen } } : undefined;
    await fs.writeFile(path.join(root, "cache", "x.ts"), "");
    await lock(root, "cache");
    if (process.platform !== "win32") expect(listing()).toBe("");
    const stopped = await discoverTargetFiles({ workspaceRoot: root, host, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false }).catch((error: unknown) => error);
    const expectedCache = enginePath.join(enginePath.resolve(root), "cache");
    expect(stopped).toMatchObject({ message: `cannot read the folder ${expectedCache} (EACCES: permission denied, scandir '${expectedCache}'), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (cache/), or name cache/** in the configuration's exclude.` });
    // The remedy the message names: a rule for the folder itself, which git names without reading it.
    await fs.writeFile(path.join(root, ".gitignore"), "cache/\n");
    expect(listing()).toBe("cache/\0");
    expect(await scanned(root)).toEqual({ files: [".gitignore", "a.ts"], documents: [] });
  });

  it("passes over a folder a nested repository's own rules ignore, and one a clone's own rules ignore where no repository is around", async () => {
    for (const around of [true, false]) {
      const root = await workspace({ "a.ts": "", "proj/b.ts": "", "proj/.gitignore": "pgdata/\n", "proj/pgdata/base.ts": "" });
      if (around) git(root, "init", "-q");
      git(path.join(root, "proj"), "init", "-q");
      await lock(root, "proj/pgdata");
      // The clone's own git ignores its unreadable `pgdata/`, without reading it.
      expect(spawnSync("git", ["-C", path.join(root, "proj"), "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" })).toMatchObject({ stdout: "pgdata/\0", stderr: "" });
      // Until this round the scan stopped: a nested repository's ignored folders are walked.
      expect(await scanned(root), `around: ${around}`).toEqual({ files: ["a.ts", "proj/.gitignore", "proj/b.ts"], documents: [] });
    }
  });

  it("stops the scan at a folder whose files it would keep, saying the three ways past it", async () => {
    const root = await workspace({ "a.ts": "", "src/b.ts": "", "src/README.md": "" });
    git(root, "init", "-q");
    await lock(root, "src");
    const stopped = await scanned(root).catch((error: unknown) => error);
    const expectedSrc = enginePath.join(enginePath.resolve(root), "src");
    expect(stopped).toMatchObject({ message: `cannot read the folder ${expectedSrc} (EACCES: permission denied, scandir '${expectedSrc}'), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (src/), or name src/** in the configuration's exclude.` });
    // Still the machine's failure, so that a history worker publishes nothing made with it.
    expect(machineFailure(stopped)).toBe(true);
    await expect(discoverDocuments({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}) })).rejects.toThrow(/^cannot read the folder /u);
  });
});

describe("the index pass", () => {
  const folders: string[] = [];
  afterEach(async () => {
    for (const folder of folders.splice(0)) await fs.rm(folder, { recursive: true, force: true });
  });

  it("names a file whose reading throws, with what it threw, a failure of the machine's among it", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-index-"));
    folders.push(root);
    await fs.writeFile(path.join(root, "a.ts"), "export const a = 1;\n");
    await fs.writeFile(path.join(root, "b.ts"), "export const b = 1;\n");
    const indexes = async (): Promise<Awaited<ReturnType<typeof buildWorkspaceIndexes>>> =>
      buildWorkspaceIndexes({ targetFiles: [path.join(root, "a.ts"), path.join(root, "b.ts")], workspaceRoot: root });
    const readFile = nodeFs.promises.readFile;
    // Only the first read of `a.ts` fails, as a transient failure would.
    const failingOnce = (error: Error): (() => void) => {
      let failed = false;
      const spy = vi.spyOn(nodeFs.promises, "readFile").mockImplementation(((...args: unknown[]) => {
        if (!failed && path.resolve(String(args[0])) === path.resolve(root, "a.ts")) {
          failed = true;
          return Promise.reject(error);
        }
        return Reflect.apply(readFile, nodeFs.promises, args);
      }) as unknown as typeof nodeFs.promises.readFile);
      return () => spy.mockRestore();
    };
    let restore = failingOnce(new RangeError("Maximum call stack size exceeded"));
    try {
      // Until this round the throw was swallowed: `a` was missing from the index, with no mark and no name.
      const { symbols, unmapped } = await indexes();
      expect([...unmapped.keys()]).toEqual([path.join(root, "a.ts")]);
      expect(symbols.has("a")).toBe(false);
      expect(symbols.has("b")).toBe(true);
    } finally {
      restore();
    }
    restore = failingOnce(Object.assign(new Error("EMFILE: too many open files, open"), { code: "EMFILE", syscall: "open" }));
    try {
      expect([...(await indexes()).unmapped.values()]).toEqual([expect.objectContaining({ code: "EMFILE", syscall: "open" })]);
    } finally {
      restore();
    }
  });
});

describe("explicit leaveOut list over a host", () => {
  const virtualHost = (root: string, tree: Record<string, FolderEntries | Error>): { host: FileHost; listed: string[] } => {
    const resolved = path.resolve(root);
    const listed: string[] = [];
    const host: FileHost = {
      read: () => Promise.reject(new Error("unexpected host.read")),
      head: () => Promise.reject(new Error("unexpected host.head")),
      entries: async (absoluteFolder) => {
        const relative = path.relative(resolved, absoluteFolder).split(path.sep).join("/");
        const key = relative === "." ? "" : relative;
        listed.push(key);
        const value = tree[key];
        if (value instanceof Error) throw value;
        return value ?? { files: [], folders: [] };
      }
    };
    return { host, listed };
  };

  it("prunes left-out folders before listing them, answers isLeftOut accurately, and never touches the disk", async () => {
    const root = "/virtual/tfs-solution";
    const { host, listed } = virtualHost(root, {
      "": { files: ["README.md", "LICENSE", "app.ts", "package-lock.json"], folders: [".git", ".live-documentation", "docs", "node_modules", "packages", "src"] },
      ".live-documentation": { files: ["scan.fpk", "notes.md"], folders: ["cache", "history"] },
      ".live-documentation/cache": { files: ["extract.json"], folders: [] },
      ".live-documentation/history": { files: ["history.json"], folders: [] },
      "packages": { files: ["Newtonsoft.Json.dll"], folders: ["Newtonsoft.Json"] },
      "packages/Newtonsoft.Json": { files: ["lib.cs"], folders: [] },
      "src": { files: ["index.ts", "schema.gen.ts"], folders: ["bin"] },
      "src/bin": { files: ["out.dll"], folders: [] },
      "docs": { files: ["guide.md"], folders: [] }
    });
    const config = normalizeLiveDocumentationConfig({ exclude: ["src/bin/**"] });
    const leaveOut = { list: "packages/\n*.gen.ts\n", ignoreCase: true };

    const result = await discoverWorkspaceTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, host, leaveOut });
    expect(result.files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual([
      ".live-documentation/notes.md",
      "README.md",
      "app.ts",
      "docs/guide.md",
      "src/index.ts"
    ]);
    // None of the left-out, excluded, or generated output folders were ever asked of `host.entries`.
    expect(listed).toEqual(["", ".live-documentation", "docs", "src"]);
    expect(listed).not.toContain("packages");
    expect(listed).not.toContain("src/bin");
    expect(listed).not.toContain(".git");
    expect(listed).not.toContain("node_modules");
    expect(listed).not.toContain(".live-documentation/cache");
    expect(listed).not.toContain(".live-documentation/history");

    // `isLeftOut` distinguishes left-out/excluded/never-documented paths from genuinely missing ones.
    expect(result.isLeftOut("packages/Newtonsoft.Json/lib.cs")).toBe(true);
    expect(result.isLeftOut("PACKAGES/Any/file.ts")).toBe(true);
    expect(result.isLeftOut("src/schema.gen.ts")).toBe(true);
    expect(result.isLeftOut("src/bin/out.dll")).toBe(true);
    expect(result.isLeftOut("LICENSE")).toBe(true);
    expect(result.isLeftOut(".live-documentation/scan.fpk")).toBe(true);
    expect(result.isLeftOut(".live-documentation/cache/extract.json")).toBe(true);
    expect(result.isLeftOut(".live-documentation/history/history.json")).toBe(true);
    expect(result.isLeftOut("README.md")).toBe(false);
    expect(result.isLeftOut("package-lock.json")).toBe(true);
    expect(result.isLeftOut("src/missing.ts")).toBe(false);

    // Document discovery also prunes left-out and generated output folders without listing them.
    listed.length = 0;
    const docs = await discoverDocuments({ workspaceRoot: root, config, host, leaveOut });
    expect(docs).toEqual([".live-documentation/notes.md", "LICENSE", "README.md", "docs/guide.md"]);
    expect(listed).not.toContain("packages");
    expect(listed).not.toContain("src/bin");
    expect(listed).not.toContain(".live-documentation/cache");
    expect(listed).not.toContain(".live-documentation/history");
  });

  it("stops on an unreadable kept folder naming the leave-out list, and passes over an unreadable left-out folder", async () => {
    const root = "/virtual/tfs-locked";
    const lockedError = Object.assign(new Error("EACCES: permission denied, scandir"), { code: "EACCES", syscall: "scandir" });
    const tree: Record<string, FolderEntries | Error> = {
      "": { files: ["a.ts"], folders: ["locked", "packages"] },
      "locked": lockedError,
      "packages": lockedError
    };
    const config = normalizeLiveDocumentationConfig({});

    // `packages/` is pruned before `host.entries` is ever called; `locked/` is kept and stops the walk.
    const { host } = virtualHost(root, tree);
    await expect(
      discoverWorkspaceTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, host, leaveOut: { list: "packages/\n", ignoreCase: true } })
    ).rejects.toThrow(/add locked\/ to the leave-out list/u);

    // Adding `locked/` to the leave-out list passes over both without reading either.
    const { host: host2, listed: listed2 } = virtualHost(root, tree);
    const result = await discoverWorkspaceTargetFiles({ workspaceRoot: root, config, include: new Set(), changedOnly: false, host: host2, leaveOut: { list: "packages/\nlocked/\n", ignoreCase: true } });
    expect(result.files.map((file) => path.relative(root, file))).toEqual(["a.ts"]);
    expect(listed2).toEqual([""]);
  });

  it("judges via root .gitignore without spawning git when host.git is absent, skips absent .gitignore reads, and refuses --changed cleanly", async () => {
    const root = "/virtual/browser-host";
    const reads: string[] = [];
    const files: Record<string, string> = { ".gitignore": "dist/\n*.gen.ts\n" };
    const tree: Record<string, FolderEntries> = {
      "": { files: [".gitignore", "app.ts", "skip.gen.ts"], folders: ["dist", "src"] },
      "dist": { files: ["bundle.js"], folders: [] },
      "src": { files: ["main.ts"], folders: [] }
    };
    const host: FileHost = {
      read: async (absolutePath) => {
        const rel = path.relative(root, absolutePath).split(path.sep).join("/");
        reads.push(rel);
        if (Object.hasOwn(files, rel)) return new TextEncoder().encode(files[rel]);
        throw Object.assign(new Error(`ENOENT: ${rel}`), { code: "ENOENT", syscall: "open" });
      },
      head: () => Promise.reject(new Error("unexpected head")),
      entries: async (absoluteFolder) => {
        const rel = path.relative(root, absoluteFolder).split(path.sep).join("/");
        return tree[rel === "." ? "" : rel] ?? { files: [], folders: [] };
      }
    };
    const warnings: string[] = [];
    const config = normalizeLiveDocumentationConfig({});
    const result = await discoverWorkspaceTargetFilesWithHost({ workspaceRoot: root, config, include: new Set(), changedOnly: false, host, warn: (message) => warnings.push(message) });
    expect(result.files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual([".gitignore", "app.ts", "src/main.ts"]);
    expect(result.isLeftOut("dist/bundle.js")).toBe(true);
    expect(result.isLeftOut("skip.gen.ts")).toBe(true);
    expect(result.isLeftOut("src/missing.ts")).toBe(false);
    expect(reads).toEqual([".gitignore"]);
    expect(warnings).toEqual([]);

    // When root has no `.gitignore`, `host.read` is never called at all.
    reads.length = 0;
    tree[""] = { files: ["app.ts"], folders: ["src"] };
    const noIgnore = await discoverWorkspaceTargetFilesWithHost({ workspaceRoot: root, config, include: new Set(), changedOnly: false, host });
    expect(noIgnore.files.map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual(["app.ts", "src/main.ts"]);
    expect(reads).toEqual([]);

    // Requesting `--changed` without `host.git` fails clearly instead of touching `node:child_process`.
    await expect(
      discoverWorkspaceTargetFilesWithHost({ workspaceRoot: root, config, include: new Set(), changedOnly: true, host })
    ).rejects.toThrow(/Cannot use --changed.*this host has no Git access/u);
  });

  it("collects nestedRepositories from .git entries and .gitmodules under explicit leaveOut without host.git, omitting left-out or excluded folders", async () => {
    const root = "/virtual/browser-submodules";
    const files: Record<string, string> = {
      ".gitmodules": [
        "[submodule \"auth\"]",
        "\tpath = libs/auth",
        "\turl = https://example.invalid/auth.git",
        "[submodule \"empty-sub\"]",
        "\tpath = libs/empty",
        "[submodule \"hidden\"]",
        "\tpath = private/sub",
        "[submodule \"excluded\"]",
        "\tpath = vendor/excl"
      ].join("\n")
    };
    const tree: Record<string, FolderEntries> = {
      "": { files: [".gitmodules", "app.ts"], folders: [".git", "libs", "nested-plain", "private", "vendor"], linkedFolders: ["link-dir"] },
      "libs": { files: [], folders: ["auth", "empty"] },
      "libs/auth": { files: [".git", "verify.ts"], folders: [] },
      "libs/empty": { files: [], folders: [] },
      "nested-plain": { files: ["index.ts"], folders: [".git"] },
      "private": { files: [], folders: ["sub"] },
      "vendor": { files: [], folders: ["excl"] },
      "link-dir": { files: ["x.ts"], folders: [".git"] }
    };
    const host: FileHost = {
      read: async (absolutePath) => {
        const rel = path.relative(root, absolutePath).split(path.sep).join("/");
        if (Object.hasOwn(files, rel)) return new TextEncoder().encode(files[rel]);
        throw Object.assign(new Error(`ENOENT: ${rel}`), { code: "ENOENT", syscall: "open" });
      },
      head: () => Promise.reject(new Error("unexpected head")),
      entries: async (absoluteFolder) => {
        const rel = path.relative(root, absoluteFolder).split(path.sep).join("/");
        return tree[rel === "." ? "" : rel] ?? { files: [], folders: [] };
      }
    };
    const result = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({ exclude: ["vendor/**"] }),
      include: new Set(),
      changedOnly: false,
      host,
      leaveOut: { list: "private/\n", ignoreCase: false }
    });
    expect(result.nestedRepositories).toEqual([
      { path: "libs/auth", kind: "submodule", state: "initialized" },
      { path: "libs/empty", kind: "submodule", state: "empty" },
      { path: "nested-plain", kind: "nested", state: "initialized" }
    ]);

    // When no nested repositories exist, the key is omitted.
    const plainTree: Record<string, FolderEntries> = { "": { files: ["app.ts"], folders: [".git"] } };
    const plainHost: FileHost = { ...host, entries: async (abs) => plainTree[path.relative(root, abs) === "" ? "" : path.relative(root, abs)] ?? { files: [], folders: [] } };
    const plainResult = await discoverWorkspaceTargetFilesWithHost({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({}),
      include: new Set(),
      changedOnly: false,
      host: plainHost,
      leaveOut: { list: "", ignoreCase: false }
    });
    expect(Object.hasOwn(plainResult, "nestedRepositories")).toBe(false);
  });
});

describe("parseGitmodulesPaths and nestedRepositories discovery", () => {
  const folders: string[] = [];
  afterEach(async () => {
    vi.unstubAllEnvs();
    for (const folder of folders.splice(0)) await fs.rm(folder, { recursive: true, force: true });
  });

  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", ["-C", cwd, "-c", "user.email=t@example.com", "-c", "user.name=t", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

  it("parses only safe submodule path entries from .gitmodules plain text", () => {
    const text = [
      "\uFEFF# comment",
      "[submodule \"libs/auth\"]",
      "  path = ./libs/auth/ # inline comment",
      "  url = https://evil.example/repo.git",
      "[submodule \"quoted \\\"name\\\"\"]",
      "  PATH = \"packages/shared lib\" ; semicolon comment",
      "[other \"section\"]",
      "  path = ignored/other",
      "[submodule \"traversal\"]",
      "  path = ../escape",
      "[submodule \"abs\"]",
      "  path = /etc/passwd",
      "[submodule \"backslash\"]",
      "  path = a\\\\b",
      "[submodule \"dotgit\"]",
      "  path = foo/.git/bar",
      "[submodule \"drive\"]",
      "  path = C:/repo",
      "[submodule \"unterminated\"]",
      "  path = \"oops",
      "[submodule \"ok\"]",
      "  path = vendor/ok"
    ].join("\r\n");
    expect([...parseGitmodulesPaths(text)].sort()).toEqual(["libs/auth", "packages/shared lib", "vendor/ok"]);
  });

  it("records initialized, empty, and plain nested repositories, honors nested .gitignore in isLeftOut, omits ignored/excluded entries, and ignores symlinked .git", async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-nested-"));
    folders.push(base);
    const root = path.join(base, "ws");
    const outside = path.join(base, "outside");
    await fs.mkdir(root);
    await fs.mkdir(outside);
    const writeAll = async (dir: string, entries: Record<string, string>): Promise<void> => {
      for (const [rel, text] of Object.entries(entries)) {
        await fs.mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
        await fs.writeFile(path.join(dir, rel), text, "utf8");
      }
    };

    // Empty workspace repository: `nestedRepositories` key is omitted.
    await writeAll(root, { "app.ts": "export const app = 1;\n" });
    git(root, "init", "-q");
    const initial = await discoverWorkspaceTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false });
    expect(Object.hasOwn(initial, "nestedRepositories")).toBe(false);

    // Build an initialized submodule, an empty (uninitialized) submodule, a plain nested repo,
    // an outer-ignored nested repo, an excluded nested repo, and a folder with symlinked `.git`.
    await writeAll(root, {
      ".gitignore": "ignored-sub/\n",
      ".gitmodules": [
        "[submodule \"auth\"]\n\tpath = libs/auth\n\turl = ./libs/auth",
        "[submodule \"empty\"]\n\tpath = libs/empty\n\turl = ./libs/empty",
        "[submodule \"ignored\"]\n\tpath = ignored-sub\n\turl = ./ignored-sub",
        "[submodule \"excluded\"]\n\tpath = excluded-sub\n\turl = ./excluded-sub"
      ].join("\n") + "\n",
      "libs/auth/verify.ts": "export const verify = 1;\n",
      "libs/auth/.gitignore": "secret.ts\n",
      "libs/auth/secret.ts": "export const secret = 1;\n",
      "libs/empty/seed.ts": "export const seed = 1;\n",
      "vendor/plain/index.ts": "export const p = 1;\n",
      "ignored-sub/x.ts": "export const x = 1;\n",
      "excluded-sub/y.ts": "export const y = 1;\n",
      "symgit/z.ts": "export const z = 1;\n"
    });
    git(path.join(root, "libs/auth"), "init", "-q");
    git(path.join(root, "libs/auth"), "add", ".");
    git(path.join(root, "libs/auth"), "commit", "-qm", "auth");
    const authSha = git(path.join(root, "libs/auth"), "rev-parse", "HEAD").trim();

    git(path.join(root, "libs/empty"), "init", "-q");
    git(path.join(root, "libs/empty"), "add", ".");
    git(path.join(root, "libs/empty"), "commit", "-qm", "empty");
    const emptySha = git(path.join(root, "libs/empty"), "rev-parse", "HEAD").trim();

    git(path.join(root, "vendor/plain"), "init", "-q");
    git(path.join(root, "ignored-sub"), "init", "-q");
    git(path.join(root, "excluded-sub"), "init", "-q");
    git(outside, "init", "-q");
    await symlinkDir(path.join(outside, ".git"), path.join(root, "symgit", ".git"));

    git(root, "add", ".gitignore", ".gitmodules", "app.ts", "libs/auth", "libs/empty");
    // Simulate an uninitialized submodule checkout by emptying `libs/empty` after staging its gitlink.
    await fs.rm(path.join(root, "libs/empty"), { recursive: true, force: true });
    await fs.mkdir(path.join(root, "libs/empty"));

    const result = await discoverWorkspaceTargetFiles({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({ exclude: ["excluded-sub/**"] }),
      include: new Set(),
      changedOnly: false
    });
    const relFiles = result.files.map((file) => path.relative(root, file).split(path.sep).join("/"));
    expect(relFiles).toContain("libs/auth/verify.ts");
    expect(relFiles).not.toContain("libs/auth/secret.ts");
    expect(relFiles).not.toContain("ignored-sub/x.ts");
    expect(relFiles).not.toContain("excluded-sub/y.ts");
    expect(result.isLeftOut("libs/auth/secret.ts")).toBe(true);
    expect(result.isLeftOut("libs/auth/verify.ts")).toBe(false);
    expect(result.nestedRepositories).toEqual([
      { path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: authSha },
      { path: "libs/empty", kind: "submodule", state: "empty", pinnedSha: emptySha },
      { path: "vendor/plain", kind: "nested", state: "initialized" }
    ]);
  });

  it("closes the safe.directory fail-open by reading hierarchical plain-text .gitignore when outer git refuses", async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-safedir-"));
    folders.push(base);
    const root = path.join(base, "repo");
    const emptyConfig = path.join(base, "gitconfig");
    await fs.mkdir(path.join(root, "sub"), { recursive: true });
    await fs.mkdir(path.join(root, "nest"), { recursive: true });
    await fs.writeFile(emptyConfig, "");
    await fs.writeFile(path.join(root, ".gitignore"), "*.log\n");
    await fs.writeFile(path.join(root, "sub", ".gitignore"), "secret.ts\n");
    await fs.writeFile(path.join(root, "nest", ".gitignore"), "private.ts\n");
    await fs.writeFile(path.join(root, "a.ts"), "");
    await fs.writeFile(path.join(root, "x.log"), "");
    await fs.writeFile(path.join(root, "sub", "keep.ts"), "");
    await fs.writeFile(path.join(root, "sub", "secret.ts"), "");
    await fs.writeFile(path.join(root, "nest", "keep.ts"), "");
    await fs.writeFile(path.join(root, "nest", "private.ts"), "");
    git(root, "init", "-q");
    git(path.join(root, "nest"), "init", "-q");

    vi.stubEnv("GIT_TEST_ASSUME_DIFFERENT_OWNER", "1");
    vi.stubEnv("GIT_CONFIG_GLOBAL", emptyConfig);
    vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
    vi.stubEnv("GIT_CONFIG_COUNT", "0");
    const warnings: string[] = [];
    const result = await discoverWorkspaceTargetFiles({
      workspaceRoot: root,
      config: normalizeLiveDocumentationConfig({}),
      include: new Set(),
      changedOnly: false,
      warn: (message) => warnings.push(message)
    });
    const relFiles = result.files.map((file) => path.relative(root, file).split(path.sep).join("/"));
    expect(relFiles).toEqual([".gitignore", "a.ts", "nest/.gitignore", "nest/keep.ts", "sub/.gitignore", "sub/keep.ts"]);
    expect(warnings.length).toBe(1);
    expect(result.nestedRepositories).toEqual([{ path: "nest", kind: "nested", state: "initialized" }]);
  });

  it("fails closed when a nested .gitignore is unreadable as bytes or cannot be decoded as text", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "discovery-badignore-"));
    folders.push(root);
    await fs.mkdir(path.join(root, "nest"), { recursive: true });
    await fs.writeFile(path.join(root, "a.ts"), "");
    await fs.writeFile(path.join(root, "nest", "b.ts"), "");
    const nestedIgnore = path.join(root, "nest", ".gitignore");
    await fs.writeFile(nestedIgnore, "*.secret\n");
    git(root, "init", "-q");
    git(path.join(root, "nest"), "init", "-q");

    const readFile = nodeFs.promises.readFile;
    const spy = vi.spyOn(nodeFs.promises, "readFile").mockImplementation(((...args: unknown[]) =>
      path.resolve(String(args[0])) === path.resolve(nestedIgnore)
        ? Promise.reject(Object.assign(new Error(`EACCES: permission denied, open '${nestedIgnore}'`), { code: "EACCES", syscall: "open" }))
        : Reflect.apply(readFile, nodeFs.promises, args)) as typeof nodeFs.promises.readFile);
    syncBuiltinESMExports();
    try {
      await expect(discoverWorkspaceTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false }))
        .rejects.toThrow("EACCES: permission denied");
    } finally {
      spy.mockRestore();
      syncBuiltinESMExports();
    }

    await fs.writeFile(nestedIgnore, Buffer.from([0x2a, 0x00, 0x61]));
    await expect(discoverWorkspaceTargetFiles({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({}), include: new Set(), changedOnly: false }))
      .rejects.toThrow(/cannot read nest\/\.gitignore as text/u);
  });
});
