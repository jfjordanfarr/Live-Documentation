import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { workspaceListing } from "../../tooling/workspaceListing";
import { cssAdapter } from "./css";
import { htmlAdapter } from "./html";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { markdownAdapter } from "./markdown";
import { projectAdapter } from "./project";
import { solutionAdapter } from "./solution";
import { PATH_REASONS } from "./webPaths";

describe("the files that an address leads to", () => {
  let root: string;
  beforeEach(async () => { root = await mkdtemp(path.join(os.tmpdir(), "web-paths-")); });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });

  /** Read one file with the others beside it, as a run does: with the list of the workspace's files. */
  async function read(adapter: LanguageAdapter, file: string, text: string, others: string[] = []) {
    for (const [name, content] of [[file, text], ...others.map((each) => [each, "x"])]) {
      await mkdir(path.dirname(path.join(root, name)), { recursive: true });
      await writeFile(path.join(root, name), content, "utf8");
    }
    // The run answers from its list what lies at a path, and never asks a disk that may take one case for another, as Windows does.
    const fileIndex: WorkspaceFileIndex = Object.assign(new Set([file, ...others]), workspaceListing(root, [file, ...others]));
    const result = await adapter.analyze({ absolutePath: path.join(root, file), workspaceRoot: root, fileIndex });
    return {
      links: result!.dependencies.flatMap((entry) => entry.resolvedPath ?? []),
      missing: (result!.notices ?? []).filter((notice) => notice.reason === PATH_REASONS.none).map((notice) => notice.subject),
      other: (result!.notices ?? []).filter((notice) => notice.reason !== PATH_REASONS.none).map((notice) => [notice.reason, notice.subject])
    };
  }

  it("says which files a page names that are not there, and nothing of a place that a server answers for", async () => {
    const page = `<link href="css/gone.css"><script src="app.js"></script><img src="img/banner.png?v=2"><a href="/contact"></a><a href="help/"></a>
      <a href="about"></a><img src="{{ user.picture }}.png"><img src="[__BASEURL__]images/a.gif"><a href="https://example.com/x.js"></a><a href="#top"></a><a href="v1.0"></a>`;
    expect(await read(htmlAdapter, "site/index.html", page, ["site/app.js"])).toEqual({ links: ["site/app.js"], missing: ["css/gone.css", "img/banner.png"], other: [] });
  });

  it("says which pictures and fonts a style sheet names that are not there", async () => {
    const sheet = "@import \"base.css\"; .a { background: url(paper.png); } @font-face { src: url('../fonts/a.woff2'); }";
    expect(await read(cssAdapter, "css/site.css", sheet, ["css/paper.png"])).toEqual({ links: ["css/paper.png"], missing: ["../fonts/a.woff2", "base.css"], other: [] });
  });

  it("does not call a file missing from the top of a site, whose folder no file here says", async () => {
    expect(await read(htmlAdapter, "site/index.html", "<script src=\"/vendor/jquery.js\"></script><a href=\"/contact\"></a>")).toEqual({ links: [], missing: [], other: [[PATH_REASONS.siteRoot, "/vendor/jquery.js"]] });
  });

  it("says nothing of a path that leaves the scanned folder", async () => {
    expect(await read(htmlAdapter, "index.html", "<img src=\"../shared/logo.png\">")).toEqual({ links: [], missing: [], other: [] });
  });

  it("finds a file under another case or an escaped name, as a site on Windows serves it", async () => {
    const page = "<img src=\"Images/Logo.PNG\"><img src=\"images/my%20picture.png\">";
    expect(await read(htmlAdapter, "index.html", page, ["images/logo.png", "images/my picture.png"])).toEqual({ links: ["images/logo.png", "images/my picture.png"], missing: [], other: [] });
    expect((await read(cssAdapter, "site.css", ".a { background: url(IMAGES/Logo.png); }", ["images/logo.png"])).links).toEqual(["images/logo.png"]);
    expect((await read(markdownAdapter, "README.md", "[a](Docs/Guide.md)", ["docs/guide.md"])).links).toEqual(["docs/guide.md"]);
  });

  it("draws no link where two files differ by case alone and neither is spelt so", async () => {
    expect(await read(htmlAdapter, "index.html", "<img src=\"LOGO.png\">", ["logo.png", "Logo.png"])).toEqual({ links: [], missing: [], other: [[PATH_REASONS.caseTwins, "LOGO.png"]] });
  });

  it("says which files a document links to that are not there, and nothing of folders and places outside", async () => {
    const guide = "See [the page](../index.html), [the old guide](old.md), ![a picture](img/none.png), [issues](../../issues), [folder](../img), [site](https://example.com/a.md) and [here](#top).";
    expect(await read(markdownAdapter, "docs/guide.md", guide, ["index.html", "img/logo.png"])).toEqual({ links: ["index.html"], missing: ["img/none.png", "old.md"], other: [] });
  });

  it("says which projects a project or a solution names that are not there", async () => {
    const project = "<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><ProjectReference Include=\"..\\Lib\\Lib.csproj\" /><ProjectReference Include=\"..\\Gone\\Gone.csproj\" /><ProjectReference Include=\"$(Shared)\\S.csproj\" /><ProjectReference Include=\"..\\..\\Away\\Away.csproj\" /></ItemGroup></Project>";
    expect(await read(projectAdapter, "App/App.csproj", project, ["Lib/Lib.csproj"])).toEqual({ links: ["Lib/Lib.csproj"], missing: ["..\\Gone\\Gone.csproj"], other: [] });
    const solution = "Project(\"{9A19103F-16F7-4668-BE54-9A1E7A4F7556}\") = \"App\", \"App\\App.csproj\", \"{1}\"\nEndProject\nProject(\"{9A19103F-16F7-4668-BE54-9A1E7A4F7556}\") = \"Old\", \"Old\\Old.csproj\", \"{2}\"\nEndProject\n";
    expect(await read(solutionAdapter, "All.sln", solution, ["App/App.csproj"])).toEqual({ links: ["App/App.csproj"], missing: ["Old\\Old.csproj"], other: [] });
  });
});
