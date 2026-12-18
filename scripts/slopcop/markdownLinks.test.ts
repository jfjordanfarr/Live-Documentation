import { compressToEncodedURIComponent } from "lz-string";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, afterEach } from "vitest";

import { packLink } from "../../packages/explorer/src/client/persistence/link-format";
import { findBrokenMarkdownLinks } from "./markdownLinks";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("markdown link audit", () => {
  it("detects broken inline links", () => {
    const workspace = createWorkspace();
    const docsDir = path.join(workspace, "docs");
    mkdirSync(docsDir, { recursive: true });

    writeFileSync(path.join(docsDir, "existing.md"), "# ok\n");

    const docPath = path.join(docsDir, "index.md");
    writeFileSync(
      docPath,
      [
        "[Working](existing.md)",
        "[Broken](missing.md)",
        "![Image](images/missing.png)"
      ].join("\n")
    );

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues).toHaveLength(2);
    expect(issues.map(issue => issue.target)).toEqual([
      "missing.md",
      "images/missing.png"
    ]);
  });

  it("ignores external and anchor links", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "README.md");
    writeFileSync(
      docPath,
      [
        "[External](https://example.com)",
        "[Anchor](#section)",
        "<https://github.com>",
        "mailto:links are fine"
      ].join("\n")
    );

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues).toHaveLength(0);
  });

  it("resolves reference links and detects missing definitions", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "guide.md");
    writeFileSync(path.join(workspace, "target.md"), "content");

    writeFileSync(
      docPath,
      [
        "[Valid][target]",
        "[Missing][absent]",
        "[NoDef][nodef]",
        "",
        "[target]: target.md",
        "[absent]: missing.md"
      ].join("\n")
    );

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues).toHaveLength(2);
    expect(issues.map(issue => issue.target)).toEqual(["missing.md", "nodef"]);
  });

  it("handles workspace-root absolute paths", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "docs", "overview.md");
    mkdirSync(path.dirname(docPath), { recursive: true });
    mkdirSync(path.join(workspace, "docs"), { recursive: true });
    writeFileSync(path.join(workspace, "README.md"), "root");
    writeFileSync(docPath, "[Root](/README.md)\n[Missing](/docs/absent.md)");

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues).toHaveLength(1);
    expect(issues[0].target).toBe("/docs/absent.md");
  });

  it("ignores angle-bracket generics that are not autolinks", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "README.md");
    writeFileSync(docPath, "Promise<void> and Result<Error> should not count as links");

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues).toHaveLength(0);
  });

  it("ignores links inside fenced code blocks and inline code spans", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "grammar.md");
    writeFileSync(
      docPath,
      [
        "A sketch of the grammar:",
        "",
        "````",
        "- From: [`../portal`](../portal/)",
        "```",
        "[Still inside](../gateway/)",
        "````",
        "",
        "~~~",
        "[Also inside](snapshots/hub/)",
        "~~~",
        "",
        "Inline `[kind:][namespace/]name` and ``[a](b.md)`` are examples too.",
        "[Flag me](missing.md)"
      ].join("\n")
    );

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues.map(issue => [issue.target, issue.line])).toEqual([["missing.md", 14]]);
  });

  it("reads a target as CommonMark does: parentheses that pair, escapes, a title, and an encoded `#` or `?` in a name", () => {
    const workspace = createWorkspace();
    // NTFS forbids `?` in filenames; keep every other CommonMark form (`#`, parentheses, escapes, titles) on Windows.
    const hasQuestion = process.platform !== "win32";
    const files = ["plan (draft).md", "a#b.md", ...(hasQuestion ? ["c?d.md"] : []), "e(1).md", "Lib - Copy (2).ps1"];
    for (const name of files) {
      writeFileSync(path.join(workspace, name), "x");
    }
    mkdirSync(path.join(workspace, "(auth)"));
    writeFileSync(path.join(workspace, "(auth)", "page.md"), "x");
    const docPath = path.join(workspace, "notes.md");
    writeFileSync(
      docPath,
      [
        "[bare](plan%20(draft).md), [encoded](plan%20%28draft%29.md#scope), [angle](<plan (draft).md> \"the plan\")",
        `[hash](a%23b.md#top), ${hasQuestion ? "[question](c%3Fd.md), " : ""}[escaped](e\\(1\\).md), [titled](e(1).md (a title))`,
        "[group](%28auth%29/page.md), [nested](./(auth)/page.md 'and a title'), [script](Lib%20-%20Copy%20(2).ps1)",
        "[gone](plan%20(final).md)"
      ].join("\n")
    );

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });

    expect(issues.map(issue => [issue.target, issue.line, issue.column])).toEqual([["plan%20(final).md", 4, 1]]);
  });

  it("says where a broken link stands whatever the file's line endings, and decodes an encoded ampersand", () => {
    const workspace = createWorkspace();
    writeFileSync(path.join(workspace, "R&D.md"), "x");
    for (const [name, ending] of [["lf.md", "\n"], ["crlf.md", "\r\n"], ["cr.md", "\r"]]) {
      const docPath = path.join(workspace, name);
      writeFileSync(docPath, ["One [fine](R%26D.md)", "", "two [gone](missing.md)"].join(ending));
      const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace });
      expect(issues.map(issue => [issue.target, issue.line, issue.column, issue.raw]), name).toEqual([["missing.md", 3, 5, "[gone](missing.md)"]]);
    }
  });

  it("applies ignore target patterns", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "docs.md");
    writeFileSync(docPath, "[Ignore me](ghost.md)\n[Flag me](missing.md)");

    const ignorePattern = [/ghost\.md$/];
    const issues = findBrokenMarkdownLinks(docPath, {
      workspaceRoot: workspace,
      ignoreTargetPatterns: ignorePattern
    });

    expect(issues).toHaveLength(1);
    expect(issues[0].target).toBe("missing.md");
  });

  it("validates hosted and relative Explorer ?s=/#s= payloads against Format 4 when checkExplorerLinks is enabled", () => {
    const workspace = createWorkspace();
    const docPath = path.join(workspace, "README.md");
    const valid = packLink({ ask: {}, start: { picture: "center" } });
    const format3 = compressToEncodedURIComponent(JSON.stringify({ v: 3, w: "sources" }));
    const malformed = compressToEncodedURIComponent(JSON.stringify({ v: 4, ask: {}, start: { picture: "nope" } }));
    const hosted = "https://jfjordanfarr.github.io/Live-Documentation/";

    writeFileSync(
      docPath,
      [
        `[Valid hosted](${hosted}?s=${valid})`,
        `[Valid hosted hash](${hosted}#s=${valid})`,
        `[Valid relative](/?s=${valid})`,
        `[Valid other host](https://example.com/?s=search-term)`,
        `Inline \`[example](${hosted}?s=${format3})\` is ignored.`,
        `[Stale v3](${hosted}?s=${format3})`,
        `[Malformed](${hosted}?s=${malformed})`,
        `[Empty](${hosted}?s=)`
      ].join("\n")
    );

    expect(findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace })).toEqual([]);

    const issues = findBrokenMarkdownLinks(docPath, { workspaceRoot: workspace, checkExplorerLinks: true });
    expect(issues.map(issue => [issue.line, issue.reason])).toEqual([
      [6, "This link is in format 3. This version reads format 4."],
      [7, expect.stringContaining("This link does not read:")],
      [8, "This is not a Live Documentation link."]
    ]);
  });
});

function createWorkspace(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "slopcop-"));
  tempDirs.push(dir);
  return dir;
}
