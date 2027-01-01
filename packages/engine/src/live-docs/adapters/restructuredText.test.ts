/**
 * What the reStructuredText reader gives beside titles and links, which `documents.oracle.test.ts` holds to docutils and
 * Sphinx: the words of a document, the files it names that are not there, the code of Python it describes, and that no
 * text keeps it long.
 */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { SourceAnalysisResult } from "../coreTypes";
import { buildWorkspaceIndexes } from "../discovery";
import { factsMightNameLeftOut, LEFT_OUT_LABEL, withholdLeftOutPaths } from "../leftOutPaths";
import { analyzeSourceFile } from "../sourceAnalysis";
import type { WorkspaceFileIndex } from "./index";
import { matchesPattern, restructuredTextAdapter } from "./restructuredText";

let root: string;
let count = 0;

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "rst-adapter-"));
});
afterAll(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

/** Reads one document of a workspace of these files. */
async function read(files: Record<string, string>, document = "docs/index.rst"): Promise<SourceAnalysisResult> {
  const workspaceRoot = path.join(root, `w${count += 1}`);
  for (const [file, text] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
  }
  const fileIndex: WorkspaceFileIndex = new Set(Object.keys(files));
  return analyzeSourceFile(path.join(workspaceRoot, document), workspaceRoot, fileIndex);
}

const lines = (...text: string[]): string => `${text.join("\n")}\n`;

describe("the words of a reStructuredText document", () => {
  it("takes the first paragraph that says something for the description, in Markdown, past comments, pictures and what the build fills in", async () => {
    const { description, symbols } = await read({
      "docs/index.rst": lines(
        ".. A comment.", "", ".. |kettle| replace:: **Kettle**", ".. _home: https://example.com", "",
        "Kettle", "======", "", ":orphan:", "",
        "Release v\\ |version|. (:ref:`Installation <install>`)", "",
        ".. image:: https://example.com/badge.svg", "   :target: https://example.com", "",
        "|kettle| is ``a \\kettle``, said :class:`~kettle.Kettle` and", ":func:`.boil`, see `its home <https://example.com>`_ or home_ [1]_ and not snake_ or \\*this\\*.", "",
        "More.", "",
        "Use", "---", "", "Pour `water`_; press.", "", "* a list", "",
        "Nothing here", "------------", "", "* a list", ""
      )
    });
    expect(description).toBe("**Kettle** is `a \\kettle`, said Kettle and boil(), see its home or home and not snake_ or \\*this\\*.");
    expect(symbols.map(({ name, kind, qualifiedName, owner, location, documentation }) => [name, kind, qualifiedName, owner, location?.line, documentation?.summary])).toEqual([
      ["Kettle", "heading", "kettle", undefined, 6, description],
      ["Use", "heading", "use", "kettle", 21, "Pour water; press."],
      ["Nothing here", "heading", "nothing-here", "kettle", 28, undefined]
    ]);
  });

  it("falls back to the title, and says nothing of a document that says nothing", async () => {
    expect((await read({ "docs/index.rst": lines("==========", " Contents", "==========", "", ".. toctree::", "", "   a") })).description).toBe("Contents");
    expect((await read({ "docs/index.rst": "\uFEFF" })).description).toBeUndefined();
    expect((await read({ "docs/index.rst": lines("* only", "* a list") })).description).toBeUndefined();
  });

  it("gives the first of two titles of one name its address, as docutils makes it, and keeps both under what holds them", async () => {
    const { symbols } = await read({ "docs/index.rst": "1.0: What's new?\r\n================\r\n\r\nFixes\r\n-----\r\n\r\nFixes\r\n-----\r\n\r\n\u00dcber uns\r\n=========\r\n" });
    expect(symbols.map(({ name, qualifiedName, owner }) => [name, qualifiedName, owner])).toEqual([
      ["1.0: What's new?", "what-s-new", undefined], ["Fixes", "fixes", "what-s-new"], ["Fixes", undefined, "what-s-new"], ["\u00dcber uns", "uber-uns", undefined]
    ]);
  });
});

describe("the links of a reStructuredText document", () => {
  it("leads a name of Python's that automodule and its kin describe to the file that declares it, as an import of it would", async () => {
    const { dependencies, notices } = await read({
      "docs/index.rst": lines(
        ".. module:: kettle", "", ".. autoclass:: Kettle", "   :members:", "", ".. autofunction:: kettle.tools.boil(water)",
        ".. automethod:: Kettle.pour", ".. automodule:: kettle.errors", ".. autofunction:: shout", ".. autodata:: kettle.tools.NOT_THERE", ".. automodule:: requests.api", ".. autoclass:: Nobody::Else", ""
      ),
      "src/kettle/__init__.py": "from .core import Kettle\n",
      "src/kettle/core.py": "class Kettle:\n    def pour(self):\n        pass\n",
      "src/kettle/tools.py": "def boil(water):\n    pass\n",
      "src/kettle/errors.py": "class Cold(Exception):\n    pass\n\ndef shout():\n    pass\n"
    });
    expect(dependencies.map(({ resolvedPath, symbols }) => [resolvedPath, symbols])).toEqual([
      ["src/kettle/core.py", ["Kettle"]], ["src/kettle/errors.py", ["shout"]], ["src/kettle/tools.py", ["boil"]]
    ]);
    // A module that is not here is somebody else's, and no file is missing.
    expect(notices).toBeUndefined();
  });

  it("names a file that is not there by where it is looked for first, and nothing that a site, a project of its own or a build may hold", async () => {
    const { notices, dependencies } = await read({
      "docs/index.rst": lines(
        ".. toctree::", "", "   gone", "   guide/index", "", ".. include:: gone.txt", "", ".. image:: {{ logo }}.png", "",
        "See `a <gone.pdf>`_, `b <api.html>`_, `c </from/the/top.pdf>`_, `d <#here>`_, `e <#>`__, :doc:`python:library/os` and :doc:`/up`."
      ),
      "docs/guide/index.md": "# Guide\n"
    });
    expect(dependencies.map(({ resolvedPath }) => resolvedPath)).toEqual(["docs/guide/index.md"]);
    expect(notices?.map(({ subject }) => subject)).toEqual(["gone.pdf", "gone.rst", "gone.txt"]);
  });

  it("says where a file would stand that is named from the top of the project", async () => {
    const { notices } = await read({ "docs/conf.py": "", "docs/guide/use.rst": lines(".. image:: /pictures/gone.png", "", "See :doc:`/gone`, :doc:`gone` and :doc:`/guide/use`.") }, "docs/guide/use.rst");
    expect(notices?.map(({ subject }) => subject)).toEqual(["../gone.rst", "../pictures/gone.png", "gone.rst"]);
  });

  it("never names a document or a module that the scan leaves out, wherever it was looked for", async () => {
    const analysis = await read({ "docs/index.rst": lines(".. toctree::", "", "   gone", "   secret", "", ".. automodule:: kettle.hidden") });
    const isLeftOut = (file: string): boolean => file === "docs/secret.md" || file === "src/kettle/hidden.py";
    const told = withholdLeftOutPaths(analysis, "docs/index.rst", isLeftOut);
    expect(told.notices?.map(({ subject }) => subject)).toEqual(["gone.rst"]);
    expect(told.dependencies).toEqual([{ specifier: LEFT_OUT_LABEL, symbols: [], kind: "import", leftOut: true }]);
    // Nor is the name kept in the local cache of what each file's text says.
    expect(factsMightNameLeftOut({ restructuredtext: { value: { links: [{ as: "python", name: "kettle.hidden" }] } } }, "docs/index.rst", isLeftOut)).toBe(true);
    expect(factsMightNameLeftOut({ restructuredtext: { value: { links: [{ as: "python", name: "kettle.shown" }] } } }, "docs/index.rst", isLeftOut)).toBe(false);
  });

  it("leads to the section of another document by its address, where a hyperlink names one", async () => {
    const files = {
      "docs/index.rst": lines("See `how <use.rst#what-s-new>`_."),
      "docs/use.rst": lines("Use", "===", "", "What's New?", "-----------")
    };
    const workspaceRoot = path.join(root, `w${count += 1}`);
    for (const [file, text] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
    }
    const fileIndex: WorkspaceFileIndex = new Set(Object.keys(files));
    const { symbols: symbolIndex } = await buildWorkspaceIndexes({ targetFiles: Object.keys(files).map((file) => path.join(workspaceRoot, file)), workspaceRoot, fileIndex });
    const result = await restructuredTextAdapter.analyze({ absolutePath: path.join(workspaceRoot, "docs/index.rst"), workspaceRoot, fileIndex, symbolIndex });
    expect(result?.dependencies).toEqual([{ specifier: "docs/use.rst", resolvedPath: "docs/use.rst", symbols: ["What's New?"], kind: "import", symbolTargets: { "What's New?": "What's New?" } }]);
  });

  it("matches a pattern as Sphinx does: one star within a folder, two across folders, a set of characters", () => {
    const matched = (pattern: string, ...files: string[]): string[] => files.filter((file) => matchesPattern(pattern, file));
    expect(matched("guide/*", "guide/a", "guide/a/b", "guide/", "other/a")).toEqual(["guide/a", "guide/"]);
    expect(matched("**/index", "a/index", "a/b/index", "index")).toEqual(["a/index", "a/b/index"]);
    expect(matched("v[0-9].?", "v1.x", "v1.", "vx.y", "v1./")).toEqual(["v1.x"]);
    expect(matched("[!_]*", "_private", "public")).toEqual(["public"]);
    expect(matched("a*b*c", "abc", "axxbyyc", "acb")).toEqual(["abc", "axxbyyc"]);
  });
});

describe("a text made to exhaust the reader of reStructuredText", () => {
  it("is read in time that grows with its length", async () => {
    const repeated = (text: string): string => text.repeat(Math.ceil(60_000 / text.length));
    const texts = {
      "marks without an end": ["`a ", "*a ", "**a ", "|a ", "``a ", ":a:`b ", "[a ", "_`a ", "`<a ", "a-", "\\"].map(repeated).join("\n\n"),
      "blocks in blocks": Array.from({ length: 800 }, (_, index) => `${"   ".repeat(index)}.. note::\n`).join("\n"),
      "a list in a list": repeated("- "),
      "a table of many columns": `${"= ".repeat(20_000).trim()}\n${"a\n".repeat(20_000)}`,
      "a text put in again and again": `.. |a| replace:: ${"b".repeat(50_000)}\n\n${repeated("|a| ")}`,
      "a pattern of stars": `.. toctree::\n   :glob:\n\n   ${"*a".repeat(400)}\n`
    };
    const started = performance.now();
    for (const text of Object.values(texts)) await read({ "docs/index.rst": text, [`docs/${"a".repeat(200)}.rst`]: "" });
    expect(performance.now() - started).toBeLessThan(4_000);
  });
});
