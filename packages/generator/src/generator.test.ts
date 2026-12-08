import { execFileSync } from "node:child_process";
import nodeFs from "node:fs";
import * as fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  LIVE_DOCUMENTATION_FILE_EXTENSION,
  normalizeLiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/core";
import { parseLiveDoc, UNSUPPORTED_NOTE } from "@live-documentation/engine/live-docs/document";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { summarizeGraph } from "@live-documentation/engine/live-docs/history/summary";
import { machineFailure } from "@live-documentation/engine/live-docs/processMark";
import { NODE_GRAMMAR_HOST } from "@live-documentation/engine/tooling/nodeGrammars";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import { NODE_OUTPUT_SINK } from "@live-documentation/engine/tooling/nodeOutputSink";
import type { FileHost, FolderEntries, OutputSink } from "@live-documentation/engine/tooling/workspaceFiles";

import { generateLiveDocs } from "./generator";
import { runLiveDocs } from "./generatorCore";

describe("a source whose doc's path the disk cannot hold", () => {
  // A name of 250 characters is a file the disk holds; its doc's name, eight characters longer, is not. Until
  // 2026-11-20 the doc's removal after the failure read it, and that read's failure stopped the whole run.
  it("is named as a file that could not be mapped, and the run goes on", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "generate-long-name-"));
    try {
      const long = `src/${"n".repeat(247)}.ts`;
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.writeFile(path.join(root, long), "export const x = 1;\n");
      await fs.writeFile(path.join(root, "src", "a.ts"), "export const a = 1;\n");
      const quiet = (): undefined => undefined;
      const result = await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" }), logger: { info: quiet, warn: quiet, error: quiet } });
      expect(result.failed.map((failure) => failure.sourcePath)).toEqual([long]);
      // On POSIX a >255-character filename component fails with ENAMETOOLONG; on Windows NTFS libuv maps
      // CreateFileW's ERROR_INVALID_NAME to ENOENT (or EINVAL) when writing the Live Doc.
      expect(result.failed[0].reason).toMatch(process.platform === "win32" ? /^(?:ENAMETOOLONG|ENOENT|EINVAL)/u : /^ENAMETOOLONG/u);
      expect(result.files.map((file) => file.sourcePath)).toContain("src/a.ts");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("generateLiveDocs pruning", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-live-docs-"));
    await fs.mkdir(path.join(workspaceRoot, "packages", "foo", "src"), { recursive: true });
    await fs.writeFile(
      path.join(workspaceRoot, "packages", "foo", "src", "index.ts"),
      [
        "export function example(): number {",
        "  return 1;",
        "}",
        ""
      ].join("\n"),
      "utf8"
    );
  });

  afterEach(async () => {
    if (workspaceRoot) {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("prunes stale docs without authored content while preserving authored stubs", async () => {
    const config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      glob: ["packages/foo/src/**/*.ts"]
    });

    const initialResult = await generateLiveDocs({
      workspaceRoot,
      config,
      dryRun: false
    });

    expect(initialResult.deleted).toBe(0);
    expect(initialResult.deletedFiles).toHaveLength(0);

    const docRoot = path.join(
      workspaceRoot,
      DEFAULT_LIVE_DOCUMENTATION_CONFIG.root,
      DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer
    );
    const orphanDocPath = path.join(
      docRoot,
      "packages",
      "foo",
      "src",
      `orphan.ts${LIVE_DOCUMENTATION_FILE_EXTENSION}`
    );
    const preserveDocPath = path.join(
      docRoot,
      "packages",
      "foo",
      "src",
      `preserve.ts${LIVE_DOCUMENTATION_FILE_EXTENSION}`
    );

    await fs.mkdir(path.dirname(orphanDocPath), { recursive: true });

    const orphanDoc = [
      "# `packages/foo/src/orphan.ts`",
      "",
      "## Metadata",
      "- Layer: 4",
      "- Archetype: implementation",
      "- Code Path: `packages/foo/src/orphan.ts`",
      "",
      "## Authored",
      "### Purpose",
      "_Pending authored purpose_",
      "",
      "### Notes",
      "_Pending notes_",
      "",
      "## Generated",
      "<!-- LIVE-DOC:BEGIN Public Symbols -->",
      "### Public Symbols",
      "_No public symbols detected_",
      "<!-- LIVE-DOC:END Public Symbols -->",
      "",
      "<!-- LIVE-DOC:BEGIN Dependencies -->",
      "### Dependencies",
      "_No dependencies documented yet_",
      "<!-- LIVE-DOC:END Dependencies -->",
      ""
    ].join("\n");

    const authoredDoc = [
      "# `packages/foo/src/preserve.ts`",
      "",
      "## Metadata",
      "- Layer: 4",
      "- Archetype: implementation",
      "- Code Path: `packages/foo/src/preserve.ts`",
      "",
      "## Authored",
      "### Purpose",
      "Meaningful purpose text",
      "",
      "### Notes",
      "Meaningful notes",
      "",
      "## Generated",
      "<!-- LIVE-DOC:BEGIN Public Symbols -->",
      "### Public Symbols",
      "_No public symbols detected_",
      "<!-- LIVE-DOC:END Public Symbols -->",
      "",
      "<!-- LIVE-DOC:BEGIN Dependencies -->",
      "### Dependencies",
      "_No dependencies documented yet_",
      "<!-- LIVE-DOC:END Dependencies -->",
      ""
    ].join("\n");

    await fs.writeFile(orphanDocPath, orphanDoc, "utf8");
    await fs.writeFile(preserveDocPath, authoredDoc, "utf8");

    const infoMessages: string[] = [];
    const warnMessages: string[] = [];

    const result = await generateLiveDocs({
      workspaceRoot,
      config,
      dryRun: false,
      logger: {
        info: (message) => infoMessages.push(message),
        warn: (message) => warnMessages.push(message),
        error: (message) => {
          throw new Error(message);
        }
      }
    });

    expect(result.deleted).toBe(1);
    const expectedRoot = path.join(
      DEFAULT_LIVE_DOCUMENTATION_CONFIG.root,
      DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer,
      "packages",
      "foo",
      "src"
    );
    expect(result.deletedFiles).toContain(
      `${expectedRoot}/orphan.ts${LIVE_DOCUMENTATION_FILE_EXTENSION}`.replace(/\\/g, "/")
    );
    expect(result.deletedFiles).not.toContain(
      `${expectedRoot}/preserve.ts${LIVE_DOCUMENTATION_FILE_EXTENSION}`.replace(/\\/g, "/")
    );

    await expect(fs.stat(orphanDocPath)).rejects.toThrowError();
    await expect(fs.stat(preserveDocPath)).resolves.toBeDefined();

    expect(infoMessages.some((message) => message.includes("authored content detected"))).toBe(true);
    expect(infoMessages.some((message) => message.includes("Deleted stale Live Doc"))).toBe(true);
  });
});

describe("generateLiveDocs and files no reader handles", () => {
  let workspaceRoot: string;
  const silent = { info: () => undefined, warn: () => undefined, error: (message: string) => { throw new Error(message); } };
  const docOf = (source: string): string =>
    path.join(workspaceRoot, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer, `${source}${LIVE_DOCUMENTATION_FILE_EXTENSION}`);
  const notesOf = async (source: string): Promise<string> => {
    const text = await fs.readFile(docOf(source), "utf8");
    return text.slice(text.indexOf("### Notes"), text.indexOf("## Generated"));
  };

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-unread-"));
    const files: Record<string, string> = {
      ".github/workflows/ci.yml": "on: push\njobs:\n  check:\n    runs-on: ubuntu-latest\n",
      "Makefile": "all:\n\tnpm test\n",
      "src/index.ts": "export const one = 1;\n",
      "logo.png": "\u0089PNG\r\n\u001a\n\u0000\u0000",
      "README.md": "# The project\n",
      "LICENSE": "MIT License\n",
      // A plain XML schema, which the reader of typed DataSets reads for one and finds none in; a typed DataSet; a
      // malformed JSON document, which its reader reads none of.
      "Service/Contracts.xsd": "<?xml version=\"1.0\"?>\n<xs:schema xmlns:xs=\"http://www.w3.org/2001/XMLSchema\">\n  <xs:element name=\"Order\" />\n</xs:schema>\n",
      "Data/Orders.xsd": "<xs:schema xmlns:xs=\"http://www.w3.org/2001/XMLSchema\" xmlns:msdata=\"urn:schemas-microsoft-com:xml-msdata\">\n  <xs:element name=\"Orders\" msdata:IsDataSet=\"true\">\n    <xs:complexType><xs:choice><xs:element name=\"Order\" /></xs:choice></xs:complexType>\n  </xs:element>\n</xs:schema>\n",
      "settings/broken.json": "{\n  \"a\": [1,,]\n}\n"
    };
    for (const [file, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, file), content, "utf8");
    }
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  it("starts the doc of a file no reader handles with a note in its authored block, and leaves the generated regions to what was found", async () => {
    await generateLiveDocs({ workspaceRoot, config: normalizeLiveDocumentationConfig(), logger: silent });

    for (const unread of [".github/workflows/ci.yml", "Makefile"]) {
      expect(await notesOf(unread), unread).toContain(UNSUPPORTED_NOTE);
      const generated = (await fs.readFile(docOf(unread), "utf8")).split("## Generated")[1];
      expect(generated, unread).not.toContain("reader");
      expect(generated, unread).toContain("_No public symbols detected_");
    }
    for (const read of ["src/index.ts", "logo.png", "README.md"]) {
      expect(await notesOf(read), read).toContain("_Pending notes_");
      expect(await notesOf(read), read).not.toContain(UNSUPPORTED_NOTE);
    }
    expect(parseLiveDoc(await fs.readFile(docOf("README.md"), "utf8")).archetype).toBe("document");
    await expect(fs.stat(docOf("LICENSE"))).rejects.toThrowError();
  });

  it("says in the archetype which files no reader read: a kind none handles, and a file its kind's reader found none of its own", async () => {
    await generateLiveDocs({ workspaceRoot, config: normalizeLiveDocumentationConfig(), logger: silent });
    const archetypeOf = async (file: string): Promise<string | undefined> => parseLiveDoc(await fs.readFile(docOf(file), "utf8")).archetype;
    expect(await archetypeOf(".github/workflows/ci.yml")).toBe("unsupported");
    expect(await archetypeOf("Makefile")).toBe("unsupported");
    expect(await archetypeOf("Service/Contracts.xsd")).toBe("unsupported");
    expect(await notesOf("Service/Contracts.xsd")).toContain(UNSUPPORTED_NOTE);
    expect(await archetypeOf("Data/Orders.xsd")).toBe("implementation");
    expect(await archetypeOf("src/index.ts")).toBe("implementation");
    expect(await archetypeOf("logo.png")).toBe("asset");
  });

  it("classifies a file its reader read none of as unsupported with unreadWhole, without the no-reader authored note", async () => {
    await generateLiveDocs({ workspaceRoot, config: normalizeLiveDocumentationConfig(), logger: silent });
    const doc = await fs.readFile(docOf("settings/broken.json"), "utf8");
    expect(doc).toContain("- Archetype: unsupported\n");
    expect(doc).toContain("- Unread Lines: 1-3 (the whole file)\n");
    expect(await notesOf("settings/broken.json")).toContain("_Pending notes_");
    expect(await notesOf("settings/broken.json")).not.toContain(UNSUPPORTED_NOTE);
    expect(parseLiveDoc(doc)).toMatchObject({ archetype: "unsupported", unreadLines: [{ from: 1, to: 3 }], unreadWhole: true });
  });

  it("writes the note once, so that what an author makes of it stays", async () => {
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot, config, logger: silent });
    const doc = docOf("Makefile");
    const authored = (await fs.readFile(doc, "utf8")).replace(UNSUPPORTED_NOTE, "- Builds and tests the project; a reader for make would draw its wires.");
    await fs.writeFile(doc, authored, "utf8");

    await generateLiveDocs({ workspaceRoot, config, logger: silent });

    const notes = await notesOf("Makefile");
    expect(notes).toContain("a reader for make would draw its wires");
    expect(notes).not.toContain(UNSUPPORTED_NOTE);
  });

  it("prunes a doc that holds nothing but the note once its file is gone, as it prunes the pending placeholders", async () => {
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot, config, logger: silent });
    await fs.rm(path.join(workspaceRoot, "Makefile"));

    const result = await generateLiveDocs({ workspaceRoot, config, logger: silent });

    expect(result.deletedFiles).toEqual([`${DEFAULT_LIVE_DOCUMENTATION_CONFIG.root}/${DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer}/Makefile${LIVE_DOCUMENTATION_FILE_EXTENSION}`]);
    await expect(fs.stat(docOf("Makefile"))).rejects.toThrowError();
  });
});

describe("generateLiveDocs and nested scans", () => {
  let workspaceRoot: string;
  const warnings: string[] = [];
  const logger = { info: () => undefined, warn: (message: string) => { warnings.push(message); }, error: () => undefined };

  beforeEach(async () => {
    warnings.length = 0;
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-nested-"));
    await fs.mkdir(path.join(workspaceRoot, "packages", "foo", "src"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "packages", "foo", "src", "index.ts"), "export const one = 1;\n", "utf8");
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  it("warns when a scan lies inside the folder being scanned, by its docs root or its configuration file", async () => {
    await fs.mkdir(path.join(workspaceRoot, "packages", "foo", DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer), { recursive: true });
    await fs.mkdir(path.join(workspaceRoot, "packages", "bar"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "packages", "bar", ".live-docs.config.json"), "{}\n", "utf8");
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["packages/foo/src/**/*.ts"] });

    await generateLiveDocs({ workspaceRoot, config, logger });

    expect(warnings).toEqual([
      "A scan lies inside this folder at packages/bar. This folder's docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan of this folder.",
      "A scan lies inside this folder at packages/foo. This folder's docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan of this folder."
    ]);
    // The warning says the docs are written, and they are.
    expect(await fs.readdir(path.join(workspaceRoot, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer, "packages", "foo", "src"))).toEqual(["index.ts.md"]);
  });

  it("warns when the folder being scanned lies inside a scan", async () => {
    await fs.mkdir(path.join(workspaceRoot, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer), { recursive: true });
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });

    await generateLiveDocs({ workspaceRoot: path.join(workspaceRoot, "packages", "foo"), config, logger });

    expect(warnings).toEqual([`This folder lies inside the scan at ${workspaceRoot}. Its docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan at ${workspaceRoot}.`]);
    // The warning says the docs are written, and they are.
    expect(await fs.readdir(path.join(workspaceRoot, "packages", "foo", DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer, "src"))).toEqual(["index.ts.md"]);
  });

  it("hands its warning to the documents' walk as to the files', for a nested repository whose git refuses", async () => {
    execFileSync("git", ["init", "-q"], { cwd: workspaceRoot });
    await fs.mkdir(path.join(workspaceRoot, "nest"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "nest", "README.md"), "# Nest\n", "utf8");
    execFileSync("git", ["init", "-q"], { cwd: path.join(workspaceRoot, "nest") });
    // A configuration git cannot read: git takes the folder for another repository and cannot answer there.
    await fs.appendFile(path.join(workspaceRoot, "nest", ".git", "config"), "[broken\n", "utf8");
    await generateLiveDocs({ workspaceRoot, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["packages/foo/src/**/*.ts"] }), logger });
    expect(warnings).toEqual([expect.stringContaining("of 1 file(s), such as nest/README.md,")]);
  });

  it("says nothing when no scan nests", async () => {
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["packages/foo/src/**/*.ts"] });
    await generateLiveDocs({ workspaceRoot, config, logger });
    expect(warnings).toEqual([]);
  });

  it("takes no folder git ignores for a scan, either way round, as an agent's worktree inside the checkout", async () => {
    // What git ignores is never part of the map (2026-10-19): a worktree under an ignored folder carries a copy of the
    // configuration, and every run here warned of it until 2026-11-12.
    execFileSync("git", ["init", "-q"], { cwd: workspaceRoot });
    await fs.writeFile(path.join(workspaceRoot, ".gitignore"), "worktrees/\n", "utf8");
    await fs.writeFile(path.join(workspaceRoot, ".live-docs.config.json"), "{}\n", "utf8");
    const worktree = path.join(workspaceRoot, "worktrees", "agent");
    await fs.mkdir(path.join(worktree, "src"), { recursive: true });
    await fs.writeFile(path.join(worktree, ".live-docs.config.json"), "{}\n", "utf8");
    await fs.writeFile(path.join(worktree, "src", "index.ts"), "export const two = 2;\n", "utf8");
    // A scan git does not ignore still nests, and is still said.
    await fs.mkdir(path.join(workspaceRoot, "packages", "bar"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "packages", "bar", ".live-docs.config.json"), "{}\n", "utf8");

    await generateLiveDocs({ workspaceRoot, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["packages/foo/src/**/*.ts"] }), logger });
    expect(warnings).toEqual([
      "A scan lies inside this folder at packages/bar. This folder's docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan of this folder."
    ]);

    warnings.length = 0;
    await generateLiveDocs({ workspaceRoot: worktree, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] }), logger });
    expect(warnings).toEqual([]);
  });
});

describe("generateLiveDocs changed files", () => {
  it("uses the whole workspace for links and entries while writing only the changed source", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-changed-"));
    const runGit = (...args: string[]) => execFileSync("git", args, { cwd: workspaceRoot });
    const config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      glob: ["src/**/*.ts", "package.json"]
    });
    const app = path.join(workspaceRoot, "src", "app.ts");
    const model = path.join(workspaceRoot, "src", "model.ts");
    const other = path.join(workspaceRoot, "src", "other.ts");
    const doc = path.join(workspaceRoot, config.root, config.baseLayer, `src/app.ts${config.extension}`);

    try {
      await fs.mkdir(path.dirname(app), { recursive: true });
      await fs.writeFile(app, "import type { Item } from './model';\nexport function start(value: Item): Item { return value; }\n");
      await fs.writeFile(model, "export interface Item { id: string }\n");
      await fs.writeFile(other, "export const unrelated = 1;\n");
      await fs.writeFile(path.join(workspaceRoot, "package.json"), JSON.stringify({ name: "sample", main: "src/app.ts" }));
      runGit("init", "-q");
      runGit("add", "src", "package.json");
      runGit("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
      await generateLiveDocs({ workspaceRoot, config, now: () => new Date("2026-01-01T00:00:00.000Z") });

      await fs.writeFile(app, "import type { Item } from './model';\nexport function start(value: Item): Item { return value; }\nimport './other';\n");
      const changed = await generateLiveDocs({ workspaceRoot, config, changedOnly: true, now: () => new Date("2026-01-02T00:00:00.000Z") });
      const changedDoc = await fs.readFile(doc, "utf8");

      expect(changed.processed).toBe(1);
      expect(changed.files.map((file) => file.sourcePath)).toEqual(["src/app.ts"]);
      expect(changedDoc).toContain("model.ts");
      expect(changedDoc).toContain("Returns: [`Item`](./model.ts.md#symbol-item)");
      expect(changedDoc).toContain("Entry:");

      await generateLiveDocs({ workspaceRoot, config, now: () => new Date("2026-01-02T00:00:00.000Z") });
      expect(await fs.readFile(doc, "utf8")).toBe(changedDoc);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it("anchors Git status to a workspace nested inside a repository and ignores changes outside it", async () => {
    const repositoryRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-nested-git-"));
    const workspaceRoot = path.join(repositoryRoot, "project");
    const runGit = (...args: string[]) => execFileSync("git", args, { cwd: repositoryRoot });
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const app = path.join(workspaceRoot, "src", "app.ts");
    const doc = path.join(workspaceRoot, config.root, config.baseLayer, `src/app.ts${config.extension}`);
    const now = () => new Date("2026-01-01T00:00:00.000Z");

    try {
      await fs.mkdir(path.dirname(app), { recursive: true });
      await fs.writeFile(app, "import type { Item } from './model';\nexport function use(value: Item): Item { return value; }\n");
      await fs.writeFile(path.join(workspaceRoot, "src", "model.ts"), "export interface Item { id: string }\n");
      await fs.writeFile(path.join(repositoryRoot, "outside.ts"), "export const outside = 1;\n");
      runGit("init", "-q");
      runGit("-c", "core.autocrlf=false", "add", "project/src", "outside.ts");
      runGit("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
      await generateLiveDocs({ workspaceRoot, config, now });

      await fs.writeFile(path.join(repositoryRoot, "outside.ts"), "export const outside = 2;\n");
      expect((await generateLiveDocs({ workspaceRoot, config, changedOnly: true, now })).processed).toBe(0);

      await fs.writeFile(app, "import type { Item } from './model';\nexport function use(value: Item): Item { return value; }\nimport './model';\n");
      const changed = await generateLiveDocs({ workspaceRoot, config, changedOnly: true, now });
      const changedDoc = await fs.readFile(doc, "utf8");
      expect(changed.files.map((file) => file.sourcePath)).toEqual(["src/app.ts"]);
      expect(changedDoc).toContain("Returns: [`Item`](./model.ts.md#symbol-item)");
      await generateLiveDocs({ workspaceRoot, config, now });
      expect(await fs.readFile(doc, "utf8")).toBe(changedDoc);
    } finally {
      await fs.rm(repositoryRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it("prunes changed deletions and rename origins while preserving authored stale docs", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-changed-removal-"));
    const runGit = (...args: string[]) => execFileSync("git", args, { cwd: workspaceRoot });
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const docPath = (source: string) => path.join(workspaceRoot, config.root, config.baseLayer, `${source}${config.extension}`);
    const now = () => new Date("2026-01-01T00:00:00.000Z");

    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      await fs.writeFile(path.join(workspaceRoot, "src", "old name.ts"), "export const one = 1;\n");
      await fs.writeFile(path.join(workspaceRoot, "src", "deleted.ts"), "export const two = 2;\n");
      await fs.writeFile(path.join(workspaceRoot, "src", "authored.ts"), "export const retained = 4;\n");
      await fs.writeFile(path.join(workspaceRoot, "src", "untouched.ts"), "export const three = 3;\n");
      runGit("init", "-q");
      runGit("add", "src");
      runGit("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
      await generateLiveDocs({ workspaceRoot, config, now });

      const untouchedBefore = await fs.readFile(docPath("src/untouched.ts"), "utf8");
      await fs.writeFile(docPath("src/authored.ts"), (await fs.readFile(docPath("src/authored.ts"), "utf8")).replace("_Pending authored purpose_", "A manually retained explanation."));
      expect((await generateLiveDocs({ workspaceRoot, config, changedOnly: true, now })).processed).toBe(0);
      runGit("mv", "src/old name.ts", "src/new name.ts");
      await fs.rm(path.join(workspaceRoot, "src", "deleted.ts"));
      await fs.rm(path.join(workspaceRoot, "src", "authored.ts"));
      const changed = await generateLiveDocs({ workspaceRoot, config, changedOnly: true, now });
      const changedIndex = await fs.readFile(path.join(workspaceRoot, config.root, "index.json"), "utf8");

      expect(changed.files.map((file) => file.sourcePath)).toEqual(["src/new name.ts"]);
      expect(changed.deletedFiles).toContain(`${config.root}/${config.baseLayer}/src/old name.ts${config.extension}`);
      expect(changed.deletedFiles).toContain(`${config.root}/${config.baseLayer}/src/deleted.ts${config.extension}`);
      expect(changed.deletedFiles).not.toContain(`${config.root}/${config.baseLayer}/src/authored.ts${config.extension}`);
      await expect(fs.stat(docPath("src/old name.ts"))).rejects.toThrow();
      await expect(fs.stat(docPath("src/deleted.ts"))).rejects.toThrow();
      await expect(fs.stat(docPath("src/authored.ts"))).resolves.toBeDefined();
      expect(await fs.readFile(docPath("src/untouched.ts"), "utf8")).toBe(untouchedBefore);

      await generateLiveDocs({ workspaceRoot, config, now });
      expect(await fs.readFile(path.join(workspaceRoot, config.root, "index.json"), "utf8")).toBe(changedIndex);

    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  }, 30_000);

  it("prunes the last source when a changed workspace has no remaining source files", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-changed-empty-"));
    const runGit = (...args: string[]) => execFileSync("git", args, { cwd: workspaceRoot });
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const source = path.join(workspaceRoot, "src", "only.ts");
    const doc = path.join(workspaceRoot, config.root, config.baseLayer, `src/only.ts${config.extension}`);

    try {
      await fs.mkdir(path.dirname(source));
      await fs.writeFile(source, "export const only = 1;\n");
      runGit("init", "-q");
      runGit("add", "src");
      runGit("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
      await generateLiveDocs({ workspaceRoot, config });
      await expect(fs.stat(doc)).resolves.toBeDefined();

      await fs.rm(source);
      const changed = await generateLiveDocs({ workspaceRoot, config, changedOnly: true });
      expect(changed.processed).toBe(0);
      expect(changed.deletedFiles).toEqual([`${config.root}/${config.baseLayer}/src/only.ts${config.extension}`]);
      await expect(fs.stat(doc)).rejects.toThrow();
      const index = JSON.parse(await fs.readFile(path.join(workspaceRoot, config.root, "index.json"), "utf8")) as { files: Record<string, unknown> };
      expect(index.files).toEqual({});
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  }, 30_000);

});

describe("generateLiveDocs included files", () => {
  it("resolves an included file against sources outside the explicit subset", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-included-context-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const app = path.join(workspaceRoot, "src", "app.ts");
    const doc = path.join(workspaceRoot, config.root, config.baseLayer, `src/app.ts${config.extension}`);
    const now = () => new Date("2026-01-01T00:00:00.000Z");

    try {
      await fs.mkdir(path.dirname(app));
      // The type is imported: a bare `Item` in a module names nothing of another module's, and since 2026-12-04 the
      // reader links it nowhere, as the compiler binds it nowhere (this case had stood on the namesake it used to take).
      const source = "import type { Item } from './model';\nexport function use(value: Item): Item { return value; }\n";
      await fs.writeFile(app, source);
      await fs.writeFile(path.join(workspaceRoot, "src", "model.ts"), "export interface Item { id: string }\n");
      await generateLiveDocs({ workspaceRoot, config, now });

      await fs.writeFile(app, `${source}export const extra = true;\n`);
      const included = await generateLiveDocs({ workspaceRoot, config, include: ["src/app.ts"], now });
      const includedDoc = await fs.readFile(doc, "utf8");
      expect(included.processed).toBe(1);
      expect(includedDoc).toContain("model.ts");
      await generateLiveDocs({ workspaceRoot, config, now });
      expect(await fs.readFile(doc, "utf8")).toBe(includedDoc);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("renders an explicitly included source outside the configured globs with workspace links", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-included-outside-glob-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const provider = path.join(workspaceRoot, "src", "model.ts");
    const tool = path.join(workspaceRoot, "tools", "tool.ts");
    const toolDoc = path.join(workspaceRoot, config.root, config.baseLayer, `tools/tool.ts${config.extension}`);
    const providerDoc = path.join(workspaceRoot, config.root, config.baseLayer, `src/model.ts${config.extension}`);

    try {
      await fs.mkdir(path.dirname(provider));
      await fs.mkdir(path.dirname(tool));
      await fs.writeFile(provider, "export interface Item { id: string }\n");
      await fs.writeFile(tool, "import type { Item } from '../src/model';\nexport function use(value: Item): Item { return value; }\n");

      const included = await generateLiveDocs({ workspaceRoot, config, include: ["tools/tool.ts"] });
      expect(included.files.map((file) => file.sourcePath)).toEqual(["tools/tool.ts"]);
      expect(await fs.readFile(toolDoc, "utf8")).toContain("Returns: [`Item`](../src/model.ts.md#symbol-item)");
      await expect(fs.stat(providerDoc)).rejects.toThrow();
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});

describe("full generation resolves current provider and manifest facts", () => {
  it("keeps full docs and graph current when a provider appears and a manifest retargets", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "script-facts-full-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts", "package.json"] });
    const app = path.join(workspaceRoot, "src", "app.ts");
    const model = path.join(workspaceRoot, "src", "model.ts");
    const manifest = path.join(workspaceRoot, "package.json");
    const doc = (source: string) => path.join(workspaceRoot, config.root, config.baseLayer, `${source}${config.extension}`);
    const graphPath = path.join(workspaceRoot, config.root, "index.json");
    const now = () => new Date("2026-01-01T00:00:00.000Z");
    try {
      await fs.mkdir(path.dirname(app));
      await fs.writeFile(app, "import type { Item } from './model';\nexport function start(value: Item): Item { return value; }\n");
      await fs.writeFile(manifest, JSON.stringify({ name: "sample", main: "src/app.ts" }));
      await generateLiveDocs({ workspaceRoot, config, now });
      const before = await fs.readFile(doc("src/app.ts"), "utf8");
      expect(before).toContain("Entry:");
      expect(before).not.toContain("./model.ts.md#symbol-item");
      await fs.writeFile(doc("src/app.ts"), before.replace("_Pending authored purpose_", "The app's authored purpose."));

      await fs.writeFile(model, "export interface Item { id: string }\n");
      await fs.writeFile(manifest, JSON.stringify({ name: "sample", main: "src/model.ts" }));
      await generateLiveDocs({ workspaceRoot, config, now });
      const appWithProvider = await fs.readFile(doc("src/app.ts"), "utf8");
      const modelWithEntry = await fs.readFile(doc("src/model.ts"), "utf8");
      expect(appWithProvider).toContain("The app's authored purpose.");
      expect(appWithProvider).toContain("Returns: [`Item`](./model.ts.md#symbol-item)");
      expect(appWithProvider).not.toContain("Entry:");
      expect(modelWithEntry).toContain("Entry:");
      const graph = JSON.parse(await fs.readFile(graphPath, "utf8")) as { files: Record<string, { outbound: string[] }> };
      expect(graph.files["src/app.ts"].outbound).toContain("src/model.ts");

      await fs.writeFile(model, "export interface Replacement { id: string }\n");
      await generateLiveDocs({ workspaceRoot, config, now });
      const appWithoutType = await fs.readFile(doc("src/app.ts"), "utf8");
      expect(appWithoutType).not.toContain("./model.ts.md#symbol-item");
      const stable = [appWithoutType, await fs.readFile(doc("src/model.ts"), "utf8"), await fs.readFile(graphPath, "utf8")];
      expect((await generateLiveDocs({ workspaceRoot, config, now })).written).toBe(0);
      expect([await fs.readFile(doc("src/app.ts"), "utf8"), await fs.readFile(doc("src/model.ts"), "utf8"), await fs.readFile(graphPath, "utf8")]).toEqual(stable);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("keeps real direct, named, default and star-barrel anchors without inventing missing ones", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generator-target-anchors-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    const source = (name: string) => path.join(workspaceRoot, "src", name);
    const doc = (name: string) => path.join(workspaceRoot, config.root, config.baseLayer, `src/${name}${config.extension}`);
    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      await fs.writeFile(source("model.ts"), "export interface Item { id: string }\nexport interface Widget { id: string }\nexport const Widget = 1;\nexport default class DefaultThing {}\n");
      await fs.writeFile(source("named.ts"), "export { Item as Alias } from './model';\n");
      await fs.writeFile(source("star.ts"), "export * from './model';\n");
      await fs.writeFile(source("namespace.ts"), "export * as Models from './model';\n");
      await fs.writeFile(source("outer.ts"), "export * from './namespace';\n");
      await fs.writeFile(source("cycle-a.ts"), "export const A = 1;\nexport * from './cycle-b';\n");
      await fs.writeFile(source("cycle-b.ts"), "export const B = 1;\nexport * from './cycle-a';\n");
      await fs.writeFile(source("consumer.ts"), [
        "import { Item } from './star';",
        "import { Alias } from './named';",
        "import DefaultThing, { Missing } from './model';",
        "import { B } from './cycle-a';",
        "import { Models } from './namespace';",
        "import { Models as OuterModels } from './outer';",
        "import { Widget } from './star';",
        "export function use(value: Item): DefaultThing { return new DefaultThing(); }",
        "export { Alias, B, Models, OuterModels, Widget, Missing };",
        ""
      ].join("\n"));

      await generateLiveDocs({ workspaceRoot, config });
      const consumer = await fs.readFile(doc("consumer.ts"), "utf8");
      const star = await fs.readFile(doc("star.ts"), "utf8");
      const namespace = await fs.readFile(doc("namespace.ts"), "utf8");
      const outer = await fs.readFile(doc("outer.ts"), "utf8");
      const model = await fs.readFile(doc("model.ts"), "utf8");
      const cycle = await fs.readFile(doc("cycle-a.ts"), "utf8");
      expect(star).toContain("#### `Item` {#symbol-item}");
      expect(star).toContain("#### `Widget` {#symbol-widget}");
      expect(star).toContain("./model.ts.md#symbol-widget-interface");
      expect(star).not.toContain("./model.ts.md#symbol-widget)");
      expect(model).toContain("#### `Widget (interface)` {#symbol-widget-interface}");
      expect(cycle).toContain("#### `B` {#symbol-b}");
      expect(namespace).toContain("#### `Models` {#symbol-models}");
      expect(namespace).not.toContain("#### `Item` {#symbol-item}");
      expect(namespace).toContain("[`model`](./model.ts.md)");
      expect(outer).toContain("#### `Models` {#symbol-models}");
      expect(outer).toContain("./namespace.ts.md#symbol-models");
      expect(consumer).toContain("[`star.Item`](./star.ts.md#symbol-item)");
      expect(consumer).toContain("[`named.Alias`](./named.ts.md#symbol-alias)");
      expect(consumer).toContain("[`model.DefaultThing`](./model.ts.md#symbol-defaultthing)");
      expect(consumer).toContain("[`cycle-a.B`](./cycle-a.ts.md#symbol-b)");
      expect(consumer).toContain("[`star.Widget`](./star.ts.md#symbol-widget)");
      expect(consumer).toContain("[`outer.Models`](./outer.ts.md#symbol-models)");
      expect(consumer).toContain("[`model.Missing`](./model.ts.md)");
      expect(consumer).not.toContain("./model.ts.md#symbol-missing");
      expect(consumer).toContain("[`namespace.Models`](./namespace.ts.md#symbol-models)");
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});

describe("generateLiveDocs DOM targets", () => {
  it("links only scanned markup and ignores later edits to excluded markup", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-dom-targets-"));
    const runGit = (...args: string[]) => execFileSync("git", args, { cwd: workspaceRoot, encoding: "utf8" });
    const config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      glob: ["src/**/*.ts", "*.html"],
      exclude: ["excluded.html"]
    });
    const appDoc = path.join(workspaceRoot, config.root, config.baseLayer, `src/app.ts${config.extension}`);
    const now = () => new Date("2026-01-01T00:00:00.000Z");

    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      await fs.writeFile(path.join(workspaceRoot, ".gitignore"), `${config.root}/\nignored.html\n`);
      await fs.writeFile(path.join(workspaceRoot, "src", "app.ts"), "export const target = document.getElementById('x');\n");
      await fs.writeFile(path.join(workspaceRoot, "visible.html"), '<main id="x"></main>\n');
      await fs.writeFile(path.join(workspaceRoot, "excluded.html"), '<main id="x"></main>\n');
      runGit("init", "-q");
      runGit("-c", "core.autocrlf=false", "add", ".gitignore", "src", "visible.html", "excluded.html");
      runGit("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
      await fs.writeFile(path.join(workspaceRoot, "ignored.html"), '<main id="x"></main>\n');
      expect(runGit("status", "--porcelain")).toBe("");
      const standalone = await analyzeSourceFile(path.join(workspaceRoot, "src", "app.ts"), workspaceRoot);
      expect(standalone.dependencies.map((entry) => entry.resolvedPath).sort()).toEqual(["excluded.html", "ignored.html", "visible.html"]);

      await generateLiveDocs({ workspaceRoot, config, now });
      const before = await fs.readFile(appDoc, "utf8");
      const graph = JSON.parse(await fs.readFile(path.join(workspaceRoot, config.root, "index.json"), "utf8")) as { files: Record<string, unknown> };
      expect(Object.keys(graph.files)).toEqual(["src/app.ts", "visible.html"]);
      expect(before).toContain("visible.html");
      expect(before).not.toContain("ignored.html");
      expect(before).not.toContain("excluded.html");

      await fs.writeFile(path.join(workspaceRoot, "ignored.html"), '<main id="different"></main>\n');
      expect(runGit("status", "--porcelain")).toBe("");
      await generateLiveDocs({ workspaceRoot, config, now });
      expect(await fs.readFile(appDoc, "utf8")).toBe(before);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});

describe("generateLiveDocs changed-file status errors", () => {
  it("still permits full generation outside Git but reports that --changed needs Git status", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-no-git-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      await fs.writeFile(path.join(workspaceRoot, "src", "app.ts"), "export const app = 1;\n");
      expect((await generateLiveDocs({ workspaceRoot, config })).processed).toBe(1);
      await expect(generateLiveDocs({ workspaceRoot, config, changedOnly: true })).rejects.toThrow(/Cannot use --changed.*Git status failed/u);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("surfaces a broken Git status rather than treating it as an empty change set", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-broken-git-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      await fs.writeFile(path.join(workspaceRoot, "src", "app.ts"), "export const app = 1;\n");
      await fs.writeFile(path.join(workspaceRoot, ".git"), "gitdir: /missing/live-docs-git-directory\n");
      await expect(generateLiveDocs({ workspaceRoot, config, changedOnly: true })).rejects.toThrow(/Cannot use --changed.*Git status failed/u);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});

describe("generateLiveDocs and the documents that cite a file", () => {
  let workspaceRoot: string;
  const docsRoot = (): string => path.join(workspaceRoot, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer);
  const readDoc = (source: string): Promise<string> => fs.readFile(path.join(docsRoot(), `${source}${LIVE_DOCUMENTATION_FILE_EXTENSION}`), "utf8");
  const CITED_BY = /<!-- LIVE-DOC:BEGIN Cited By -->\n### Cited By\n([\s\S]*?)<!-- LIVE-DOC:END Cited By -->/u;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-live-docs-cited-by-"));
    await fs.mkdir(path.join(workspaceRoot, "src"), { recursive: true });
    await fs.mkdir(path.join(workspaceRoot, "docs", "archive"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "src", "model.ts"), "export interface Item { id: string }\n");
    await fs.writeFile(path.join(workspaceRoot, "src", "app.ts"), "import type { Item } from './model';\nexport function start(value: Item): Item { return value; }\n");
    await fs.writeFile(path.join(workspaceRoot, "README.md"), [
      "# The app",
      "The model is [here](src/model.ts) and the app starts in [start](.live-documentation/source/src/app.ts.md#symbol-start).",
      "```md",
      "[a fenced link counts for nothing](src/model.ts)",
      "```"
    ].join("\n"));
    await fs.writeFile(path.join(workspaceRoot, "docs", "notes.md"), "See [the app](../src/app.ts#L2), [the readme](../README.md) and [a file that is not there](../src/missing.ts).");
    await fs.writeFile(path.join(workspaceRoot, "docs", "archive", "old.md"), "Once the model was [here](../../src/model.ts).");
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  it("writes a Cited By section on each file a document links to, by its path or its doc's, outside fenced code and the bundle exclusions, and on no other", async () => {
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"], bundleExclude: ["docs/archive/**"] });
    await generateLiveDocs({ workspaceRoot, config, dryRun: false });

    expect(CITED_BY.exec(await readDoc("src/model.ts"))?.[1]).toBe("- [`README.md`](../../../README.md)\n");
    expect(CITED_BY.exec(await readDoc("src/app.ts"))?.[1]).toBe("- [`README.md`](../../../README.md)\n- [`docs/notes.md`](../../../docs/notes.md)\n");
    const index = JSON.parse(await fs.readFile(path.join(workspaceRoot, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, "index.json"), "utf8")) as { files: Record<string, { citedBy?: unknown }> };
    expect(index.files["src/app.ts"].citedBy).toEqual([{ label: "README.md", link: "../../../README.md" }, { label: "docs/notes.md", link: "../../../docs/notes.md" }]);
  });

  it("writes no Cited By section when the configuration turns it off, and drops the section once the document's link goes", async () => {
    const off = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"], bundleExclude: ["docs/archive/**"], citedBy: false });
    await generateLiveDocs({ workspaceRoot, config: off, dryRun: false });
    expect(await readDoc("src/model.ts")).not.toContain("Cited By");

    const on = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"], bundleExclude: ["docs/archive/**"] });
    await generateLiveDocs({ workspaceRoot, config: on, dryRun: false });
    expect(await readDoc("src/model.ts")).toContain("<!-- LIVE-DOC:BEGIN Cited By -->");

    await fs.writeFile(path.join(workspaceRoot, "README.md"), "# The app\nNothing linked any more.\n");
    const result = await generateLiveDocs({ workspaceRoot, config: on, dryRun: false });
    expect(result.files.find((record) => record.sourcePath === "src/model.ts")?.change).toBe("updated");
    expect(await readDoc("src/model.ts")).not.toContain("Cited By");
    // The notes still cite the app, and the readme no longer does.
    expect(CITED_BY.exec(await readDoc("src/app.ts"))?.[1]).toBe("- [`docs/notes.md`](../../../docs/notes.md)\n");
  });
});

describe("generateLiveDocs and names of punctuation only", () => {
  it("anchors every exported name, so that a link reaches it and the history can summarize its file", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-punctuation-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["src/**/*.ts"] });
    try {
      await fs.mkdir(path.join(workspaceRoot, "src"));
      // `$` and `$$`, as a selector library exports them, and a name of punctuation only, which an arbitrary module export name may be.
      await fs.writeFile(
        path.join(workspaceRoot, "src", "select.ts"),
        "/** Selects one. */\nexport const $ = (query: string): string => query;\n/** Selects all. */\nexport const $$ = (query: string): string[] => [query];\nconst plus = (a: number, b: number): number => a + b;\n/** Adds. */\nexport { plus as \"+\" };\n"
      );
      await fs.writeFile(path.join(workspaceRoot, "src", "use.ts"), "import { $, $$ } from \"./select\";\n\n/** Uses both. */\nexport function use(): string {\n  return $(\"a\") + $$(\"b\").join(\"\");\n}\n");
      await generateLiveDocs({ workspaceRoot, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
      const graph = await readLiveDocGraph({ workspaceRoot, config });
      expect(graph.files["src/select.ts"].symbols.map((symbol) => [symbol.name, symbol.slug])).toEqual([
        ["$", "symbol-~24"],
        ["$$", "symbol-~24~24"],
        ["+", "symbol-~2b"]
      ]);
      expect(graph.files["src/use.ts"].edges.filter((edge) => edge.to === "src/select.ts").map((edge) => edge.toSymbol)).toEqual(["symbol-~24", "symbol-~24~24"]);
      const { summary } = summarizeGraph(graph, "lens", "commit");
      expect(summary.files.find((file) => file.path === "src/select.ts")?.symbols.map((symbol) => symbol.slug)).toEqual(["symbol-~24", "symbol-~24~24", "symbol-~2b"]);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("documents a JSON file whose keys hold backticks or are empty, in a doc that reads back, so that the history can summarize it", async () => {
    const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "generate-keys-"));
    const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, glob: ["config/**/*.json"] });
    try {
      await fs.mkdir(path.join(workspaceRoot, "config"));
      await fs.writeFile(path.join(workspaceRoot, "config", "odd.json"), JSON.stringify({ "a`b": 1, "": { c: 2 }, "``": 3, c: 4 }));
      await generateLiveDocs({ workspaceRoot, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
      const graph = await readLiveDocGraph({ workspaceRoot, config });
      expect(graph.files["config/odd.json"].symbols.map((symbol) => [symbol.name, symbol.slug])).toEqual([
        ["a`b", "symbol-ab"],
        // The empty key reads back empty: its heading is `#### ""`, apart from a key spelled with two quotes.
        ["", "symbol-~"],
        // The key beneath the empty one, apart from the key `c`, which the generator tells apart as two of one name.
        [":c (key overload 1)", "symbol-c-key-overload-1"],
        ["``", "symbol-~60~60"],
        ["c (key overload 2)", "symbol-c-key-overload-2"]
      ]);
      expect(summarizeGraph(graph, "lens", "commit").summary.files[0].symbols).toHaveLength(5);
    } finally {
      await fs.rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});

describe("a file whose reading throws in the index pass alone", () => {
  // Until 2026-11-20 the index pass swallowed every throw: a file whose first read failed there was mapped by the
  // second, its symbols missing from the index, a re-exported one's home the barrel, with no mark and no name.
  it("is named as a file that could not be mapped, with the error it threw there, which the history reads as the machine's", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "generate-index-pass-"));
    const readFile = nodeFs.promises.readFile;
    let failure: Error | undefined;
    const spy = vi.spyOn(nodeFs.promises, "readFile").mockImplementation(((...args: unknown[]) => {
      if (failure && path.resolve(String(args[0])) === path.resolve(root, "src", "a.ts")) {
        const thrown = failure;
        failure = undefined;
        return Promise.reject(thrown);
      }
      return Reflect.apply(readFile, nodeFs.promises, args);
    }) as unknown as typeof nodeFs.promises.readFile);
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.writeFile(path.join(root, "src", "a.ts"), "export const a = 1;\n");
      await fs.writeFile(path.join(root, "src", "index.ts"), "export * from \"./a\";\n");
      const quiet = (): undefined => undefined;
      const generate = async (): Promise<Awaited<ReturnType<typeof generateLiveDocs>>> =>
        generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" }), dryRun: true, logger: { info: quiet, warn: quiet, error: quiet } });
      failure = new RangeError("Maximum call stack size exceeded");
      const result = await generate();
      expect(result.failed.map(({ sourcePath, reason }) => [sourcePath, reason])).toEqual([["src/a.ts", "Maximum call stack size exceeded"]]);
      // As a failure of the per-file pass, the machine's failure is carried with its error, by which the history's
      // summary (`summarizeChange.ts`) publishes nothing and summarizes the change again in a fresh worker.
      failure = Object.assign(new Error("EMFILE: too many open files, open"), { code: "EMFILE", syscall: "open" });
      const machine = await generate();
      expect(machine.failed.map(({ sourcePath }) => sourcePath)).toEqual(["src/a.ts"]);
      expect(machineFailure(machine.failed[0].error)).toBe(true);
    } finally {
      spy.mockRestore();
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("a probe of the run's own folders that fails for a cause of the machine's", () => {
  // Until 2026-11-20 both probes read any failure as "not there": the docs root as gone, so that no stale doc was pruned,
  // and a folder above as no scan. Each now stops the run.
  const config = normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" });
  const quiet = (): undefined => undefined;
  const logger = { info: quiet, warn: quiet, error: quiet };
  const tooMany = (syscall: string, file: string): Error => Object.assign(new Error(`EMFILE: too many open files, ${syscall} '${file}'`), { code: "EMFILE", syscall, errno: -24 });
  let root: string;
  let staleDoc: string;

  /** A workspace whose last run documented `src/gone/b.ts`, since removed, so that its doc is stale and alone in its folder. */
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "generate-probe-"));
    await fs.mkdir(path.join(root, "src", "gone"), { recursive: true });
    await fs.writeFile(path.join(root, "src", "a.ts"), "export const a = 1;\n");
    await fs.writeFile(path.join(root, "src", "gone", "b.ts"), "export const b = 1;\n");
    await generateLiveDocs({ workspaceRoot: root, config, logger });
    await fs.rm(path.join(root, "src", "gone"), { recursive: true });
    staleDoc = path.join(root, ".mdmd", "layer-4", "src", "gone", "b.ts.mdmd.md");
    expect(nodeFs.existsSync(staleDoc)).toBe(true);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    syncBuiltinESMExports();
    await fs.rm(root, { recursive: true, force: true });
  });

  /** Fails the first call of `name` on `target` that `when` allows, as the machine would, and passes every other. */
  const failOnce = (name: "stat" | "readdir", target: string, when: () => boolean = () => true): void => {
    const original = nodeFs.promises[name] as (...args: unknown[]) => Promise<unknown>;
    let armed = true;
    vi.spyOn(nodeFs.promises, name).mockImplementation(((...args: unknown[]) => {
      if (armed && path.resolve(String(args[0])) === path.resolve(target) && when()) {
        armed = false;
        return Promise.reject(tooMany(name, target));
      }
      return Reflect.apply(original, nodeFs.promises, args);
    }) as never);
    // `generator.ts` imports `node:fs/promises` as a module, whose bindings follow the object only when synced.
    syncBuiltinESMExports();
  };

  it("at the docs root before pruning is not a docs root gone: the run stops, and no doc is pruned on the guess", async () => {
    failOnce("stat", path.join(root, ".mdmd", "layer-4"));
    await expect(generateLiveDocs({ workspaceRoot: root, config, logger })).rejects.toThrow("EMFILE: too many open files, stat");
    expect(nodeFs.existsSync(staleDoc)).toBe(true);
  });

  it("at a folder above the workspace is not a folder without a scan: the run stops", async () => {
    failOnce("stat", path.join(path.dirname(root), ".mdmd", "layer-4"));
    await expect(generateLiveDocs({ workspaceRoot: root, config, logger })).rejects.toThrow("EMFILE: too many open files, stat");
  });

  // The tidying after a pruned doc is the exception: no fact is read from an empty folder, and a run stopped there would
  // pass on a second try with nothing mended, so a failure of any kind leaves the folder (the root's ruling, 2026-11-20).
  it("at the folder a pruned doc leaves leaves the folder: the run completes, and the stale doc is removed", async () => {
    const left = path.dirname(staleDoc);
    failOnce("readdir", left, () => !nodeFs.existsSync(staleDoc));
    const result = await generateLiveDocs({ workspaceRoot: root, config, logger });
    expect(result.deletedFiles).toEqual([".mdmd/layer-4/src/gone/b.ts.mdmd.md"]);
    expect(nodeFs.existsSync(staleDoc)).toBe(false);
    expect(nodeFs.existsSync(left)).toBe(true);
  });
});

describe("a directory standing where a doc file goes (EISDIR)", () => {
  it("records the file in failed with EISDIR and completes the rest of the run (dryRun, write, and keepAuthoredStaleDocs=false)", async () => {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "generate-doc-eisdir-"));
    const docConfig = normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" });
    const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };
    try {
      await fs.mkdir(path.join(workspace, "src"), { recursive: true });
      await fs.writeFile(path.join(workspace, "src", "ok.ts"), "export const ok = 1;\n", "utf8");
      await fs.writeFile(path.join(workspace, "src", "blocked.ts"), "export const blocked = 2;\n", "utf8");
      await fs.mkdir(path.join(workspace, ".mdmd", "layer-4", "src", "blocked.ts.mdmd.md"), { recursive: true });

      const dry = await generateLiveDocs({ workspaceRoot: workspace, config: docConfig, dryRun: true, logger: silent });
      expect(dry.failed.map((entry) => entry.sourcePath)).toEqual(["src/blocked.ts"]);
      expect(dry.failed[0].reason).toContain("EISDIR");
      expect(machineFailure(dry.failed[0].error)).toBe(false);

      const written = await generateLiveDocs({ workspaceRoot: workspace, config: docConfig, keepAuthoredStaleDocs: false, logger: silent });
      expect(written.failed.map((entry) => entry.sourcePath)).toEqual(["src/blocked.ts"]);
      expect(written.failed[0].reason).toContain("EISDIR");
      expect(nodeFs.existsSync(path.join(workspace, ".mdmd", "layer-4", "src", "ok.ts.mdmd.md"))).toBe(true);
    } finally {
      await fs.rm(workspace, { recursive: true, force: true });
    }
  });
});

describe("generateLiveDocs with explicit leaveOut and (left out) dependencies", () => {
  it("prunes left-out folders before listing, counts left-out imports without naming them, names missing imports, and separates notices", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "generate-leave-out-"));
    const config = normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" });
    const quiet = (): undefined => undefined;
    const logger = { info: quiet, warn: quiet, error: quiet };
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.mkdir(path.join(root, "generated"), { recursive: true });
      await fs.mkdir(path.join(root, "packages", "Newtonsoft.Json"), { recursive: true });
      await fs.mkdir(path.join(root, "assets"), { recursive: true });
      await fs.writeFile(
        path.join(root, "src", "index.ts"),
        [
          'export * from "../generated/api";',
          'import { thing } from "../generated/types";',
          'import logo from "../assets/logo.png";',
          'import { absent } from "./does-not-exist";',
          "export const used = [thing, logo, absent];",
          ""
        ].join("\n"),
        "utf8"
      );
      await fs.writeFile(path.join(root, "generated", "api.ts"), "export const api = 1;\n", "utf8");
      await fs.writeFile(path.join(root, "generated", "types.ts"), "export const thing = 2;\n", "utf8");
      await fs.writeFile(path.join(root, "packages", "Newtonsoft.Json", "lib.ts"), "export const pkg = 3;\n", "utf8");
      await fs.writeFile(path.join(root, "assets", "logo.png"), "png\n", "utf8");

      const listed: string[] = [];
      const host: FileHost = {
        read: (file) => NODE_FILE_HOST.read(file),
        head: (file, limit) => NODE_FILE_HOST.head(file, limit),
        entries: async (folder) => {
          listed.push(path.relative(root, folder).split(path.sep).join("/"));
          return NODE_FILE_HOST.entries(folder);
        }
      };

      const result = await generateLiveDocs({
        workspaceRoot: root,
        config,
        host,
        leaveOut: { list: "generated/\npackages/\nassets/\n", ignoreCase: true },
        logger
      });

      expect(result.files.map((file) => file.sourcePath)).toEqual(["src/index.ts"]);
      expect(listed).not.toContain("generated");
      expect(listed).not.toContain("packages");
      expect(listed).not.toContain("assets");

      // A left-out path is never named, only counted (the owner, 2026-12-03): each becomes a line that names nothing,
      // after the named ones; a missing path no line of the list could match is named as written.
      const docText = await fs.readFile(path.join(root, ".mdmd", "layer-4", "src", "index.ts.mdmd.md"), "utf8");
      expect(docText).not.toMatch(/generated|assets|logo|thing/u);
      expect(docText).toContain([
        "- `./does-not-exist` - `absent`",
        "- `a file left out` (left out)",
        "- `a file left out` (re-export, left out)",
        "- `a file left out` (left out)",
        ""
      ].join("\n"));

      expect(result.notices).toEqual([
        { reason: "imports of a path where the scan finds no file, left unread and labelled as written", subjects: ["src/index.ts: ./does-not-exist"] },
        { reason: "connections to files the scan left out, counted and not named", subjects: ["src/index.ts: a file left out", "src/index.ts: a file left out", "src/index.ts: a file left out"] }
      ]);

      // The generated doc's lines parse cleanly into the graph through the same host.
      const graph = await readLiveDocGraph({ workspaceRoot: root, config, host });
      expect(graph.files["src/index.ts"].dependencies.map((dep) => [dep.label, dep.qualifiers])).toEqual([
        ["./does-not-exist", []],
        ["a file left out", ["left out"]],
        ["a file left out", ["re-export", "left out"]],
        ["a file left out", ["left out"]]
      ]);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("runLiveDocs without git or scansAbove ports (browser host shape)", () => {
  it("warns once about ancestor scans, judges by root .gitignore, parses tree-sitter languages via host.grammars, and rejects --changed", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "run-live-docs-page-host-"));
    const config = normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" });
    const warnings: string[] = [];
    const logger = { info: () => undefined, warn: (message: string) => { warnings.push(message); }, error: () => undefined };
    try {
      await fs.mkdir(path.join(root, "src"), { recursive: true });
      await fs.mkdir(path.join(root, "dist"), { recursive: true });
      await fs.writeFile(path.join(root, ".gitignore"), "dist/\n", "utf8");
      await fs.writeFile(path.join(root, "src", "app.ts"), "export const answer = 42;\n", "utf8");
      await fs.writeFile(path.join(root, "src", "helper.py"), "def greet(name):\n    return name\n", "utf8");
      await fs.writeFile(path.join(root, "dist", "bundle.js"), "export const built = 1;\n", "utf8");

      const pageShapedHost: FileHost = {
        read: (file) => NODE_FILE_HOST.read(file),
        head: (file, limit) => NODE_FILE_HOST.head(file, limit),
        entries: (folder) => NODE_FILE_HOST.entries(folder),
        grammars: NODE_GRAMMAR_HOST,
        output: NODE_OUTPUT_SINK
      };

      const result = await runLiveDocs({ workspaceRoot: root, config, host: pageShapedHost, logger });
      expect(result.files.map((file) => file.sourcePath)).toEqual([".gitignore", "src/app.ts", "src/helper.py"]);
      expect(warnings).toEqual(["Whether this folder lies inside another scan cannot be seen from a page."]);

      const pyDoc = await fs.readFile(path.join(root, ".mdmd", "layer-4", "src", "helper.py.mdmd.md"), "utf8");
      expect(pyDoc).toContain("#### `greet`");

      await expect(
        runLiveDocs({ workspaceRoot: root, config, host: pageShapedHost, changedOnly: true, logger })
      ).rejects.toThrow(/Cannot use --changed.*this host has no Git access/u);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("runs completely in memory over a pure FileHost and OutputSink with zero disk access, and requires host.output", async () => {
    const virtualRoot = path.resolve(path.sep, "virtual-mem-workspace");
    const encoder = new TextEncoder();
    const sourceFiles = new Map<string, Uint8Array>([
      [path.join(virtualRoot, "src", "greeter.ts"), encoder.encode("export function greet(name: string): string { return name; }\n")],
      [path.join(virtualRoot, "src", "index.ts"), encoder.encode('import { greet } from "./greeter";\nexport const hello = greet("world");\n')],
      [path.join(virtualRoot, "README.md"), encoder.encode("See [greeter](src/greeter.ts) for details.\n")]
    ]);
    const staleDocPath = path.join(virtualRoot, ".mdmd", "layer-4", "src", "deleted.ts.mdmd.md");
    const docs = new Map<string, string>([
      [
        staleDocPath,
        [
          "# `src/deleted.ts`",
          "",
          "## Purpose",
          "",
          "Purpose content pending.",
          "",
          "## Notes",
          "",
          "Notes content pending.",
          ""
        ].join("\n")
      ]
    ]);
    const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
    const normalize = (p: string): string => path.resolve(p);

    const memorySink: OutputSink = {
      readText: async (absolutePath) => docs.get(normalize(absolutePath)),
      writeText: async (absolutePath, content) => {
        docs.set(normalize(absolutePath), content);
      },
      removeFile: async (absolutePath) => {
        docs.delete(normalize(absolutePath));
      },
      hasDirectory: async (absolutePath) => {
        const prefix = `${normalize(absolutePath)}${path.sep}`;
        return [...docs.keys()].some((file) => file.startsWith(prefix));
      },
      listFiles: async (baseLayerRoot, extension) => {
        const prefix = `${normalize(baseLayerRoot)}${path.sep}`;
        return [...docs.keys()]
          .filter((file) => file.startsWith(prefix) && file.endsWith(extension))
          .sort(byCodeUnit);
      }
    };

    const memoryHost: FileHost = {
      read: async (absolutePath) => {
        const bytes = sourceFiles.get(normalize(absolutePath));
        if (!bytes) throw Object.assign(new Error(`ENOENT: ${absolutePath}`), { code: "ENOENT", syscall: "open" });
        return bytes;
      },
      head: async (absolutePath, bytes) => (await memoryHost.read(absolutePath)).subarray(0, bytes),
      entries: async (absoluteFolder): Promise<FolderEntries> => {
        const folder = normalize(absoluteFolder);
        const prefix = folder.endsWith(path.sep) ? folder : `${folder}${path.sep}`;
        const files = new Set<string>();
        const folders = new Set<string>();
        let matched = folder === virtualRoot;
        for (const file of sourceFiles.keys()) {
          if (!file.startsWith(prefix)) continue;
          matched = true;
          const rest = file.slice(prefix.length);
          const sep = rest.indexOf(path.sep);
          if (sep === -1) files.add(rest);
          else folders.add(rest.slice(0, sep));
        }
        if (!matched) throw Object.assign(new Error(`ENOENT: ${absoluteFolder}`), { code: "ENOENT", syscall: "scandir" });
        return { files: [...files].sort(byCodeUnit), folders: [...folders].sort(byCodeUnit) };
      },
      grammars: NODE_GRAMMAR_HOST,
      output: memorySink
    };

    const config = normalizeLiveDocumentationConfig({ root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" });
    const quiet = (): undefined => undefined;
    const logger = { info: quiet, warn: quiet, error: quiet };

    await expect(
      runLiveDocs({ workspaceRoot: virtualRoot, config, host: { ...memoryHost, output: undefined }, logger })
    ).rejects.toThrow(/host\.output is required/u);

    const result = await runLiveDocs({
      workspaceRoot: virtualRoot,
      config,
      host: memoryHost,
      now: () => new Date("2026-01-01T00:00:00.000Z"),
      logger
    });

    expect(result.failed).toEqual([]);
    expect(result.files.map((file) => file.sourcePath)).toEqual(["README.md", "src/greeter.ts", "src/index.ts"]);
    expect(result.deletedFiles).toEqual([".mdmd/layer-4/src/deleted.ts.mdmd.md"]);
    expect(result.index).toBe(".mdmd/index.json");
    expect(docs.has(staleDocPath)).toBe(false);

    const greeterDoc = docs.get(path.join(virtualRoot, ".mdmd", "layer-4", "src", "greeter.ts.mdmd.md"));
    expect(greeterDoc).toContain("#### `greet`");
    expect(greeterDoc).not.toContain("## Cited By");

    const readmeDoc = docs.get(path.join(virtualRoot, ".mdmd", "layer-4", "README.md.mdmd.md"));
    expect(readmeDoc).toContain("- Archetype: document");
    expect(readmeDoc).toContain("greeter.ts.mdmd.md");

    const indexJson = docs.get(path.join(virtualRoot, ".mdmd", "index.json"));
    expect(indexJson).toBeDefined();
    const parsedIndex = JSON.parse(indexJson!) as { files: Record<string, { dependencies: Array<{ link?: string }> }> };
    expect(Object.keys(parsedIndex.files).sort()).toEqual(["README.md", "src/greeter.ts", "src/index.ts"]);
    expect(parsedIndex.files["src/index.ts"].dependencies.some((dep) => dep.link?.includes("greeter.ts.mdmd.md"))).toBe(true);
    expect(parsedIndex.files["README.md"].dependencies.some((dep) => dep.link?.includes("greeter.ts.mdmd.md"))).toBe(true);
    expect(nodeFs.existsSync(virtualRoot)).toBe(false);
  });
});
