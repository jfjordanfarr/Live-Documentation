/** A portable share carries the requested board beside the exact scan, without copying the rest of a workspace. */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

import { writeScan } from "@live-documentation/stored-form";

import { resolveSingleFileFolderName } from "../../../scripts/live-documentation/visualize-static";

const repo = path.resolve(__dirname, "../../..");
const script = path.join(repo, "scripts/live-documentation/visualize-static.ts");
const board = [
  "# A supplied board", "", "## Metadata", "- Layer: 3", "", "## Authored", "### Purpose",
  "Read [more](../private.md). <!-- </script> -->", "", "## Declared", "", "### Things", "",
  "#### `service`", "- From: `../src`", "", "### Connections", "_No connections declared_", ""
].join("\n");
let root: string;
let scan: Uint8Array;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "portable-test-"));
  const written = await writeScan({
    head: { root: ".live-documentation", scanner: "portable-test", leftOut: [] },
    files: ["demo/main.js", "src/app.js"].map(codePath => ({
      codePath, archetype: "implementation", entries: [], symbols: [], dependencies: [], authored: ""
    }))
  });
  if (!written.ok) throw new Error(written.reason);
  scan = written.value;
  await fs.writeFile(path.join(root, "data.fpk"), scan);
  await fs.mkdir(path.join(root, "maps"));
  await fs.writeFile(path.join(root, "maps/board.md"), board);
  await fs.writeFile(path.join(root, "private.md"), "never copy this prose");
  await fs.writeFile(path.join(root, ".live-documentation.config.json"), JSON.stringify({
    board: "private.md", sampleRoots: ["demo", "hidden-test-data", "/host/private", "../elsewhere"]
  }));
});

afterEach(async () => { await fs.rm(root, { recursive: true }); });

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [
    require.resolve("tsx/cli"), "--tsconfig", path.join(repo, "tsconfig.base.json"), script,
    "--single-file", "out.html", "--history", "none", "--read-only", ...args
  ], { cwd: root, encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

const from = ["--from-stored-form", "data.fpk"];

async function metadata(...args: string[]) {
  const result = run(...from, ...args);
  expect(result.status, result.stderr).toBe(0);
  const html = await fs.readFile(path.join(root, "out.html"), "utf8");
  expect(html).not.toContain("never copy this prose");
  const bytes = /id="live-docs-stored-scan"[^>]*>([^<]*)</u.exec(html)?.[1];
  expect(bytes).toBe(Buffer.from(scan).toString("base64"));
  const json = /id="live-docs-scan-meta"[^>]*>([^<]*)</u.exec(html)?.[1];
  expect(json).toBeTruthy();
  expect(json).not.toContain(root);
  expect(json).not.toContain(os.tmpdir());
  const parsed = JSON.parse(json!) as { folderName?: string; board?: unknown; sampleRoots?: string[] };
  const { folderName: _ignoredFolderName, ...rest } = parsed;
  void _ignoredFolderName;
  expect(JSON.stringify(rest)).not.toContain(path.basename(root));
  return parsed;
}

it("keeps a nested board's address, workspace folderName, its exact text and just the sample folders represented in the scan", async () => {
  const meta = await metadata("--workspace", ".", "--board", "maps/board.md");
  expect(meta.folderName).toBe(path.basename(root));
  expect(meta.board).toEqual({ path: "maps/board.md", text: board });
  expect(meta.sampleRoots).toEqual(["demo"]);
}, 45_000);

it("does not implicitly attach the configured board or pick up another scan's sample rules", async () => {
  const configured = await metadata("--config", ".live-documentation.config.json");
  expect(configured.folderName).toBe("data");
  expect(configured.board).toBeUndefined();
  expect(configured.sampleRoots).toEqual(["demo"]);
  const standalone = await metadata("--board", path.join(root, "maps/board.md"));
  expect(standalone.folderName).toBe("data");
  expect(standalone.board).toEqual({ path: "maps/board.md", text: board });
  expect(standalone.sampleRoots).toBeUndefined();
}, 60_000);

it("reads workspace config, sampleRoots, and kept Markdown documents only when --workspace is passed explicitly", async () => {
  const ws = path.join(root, "sample-repo");
  await fs.mkdir(path.join(ws, ".live-documentation"), { recursive: true });
  await fs.mkdir(path.join(ws, "docs"), { recursive: true });
  await fs.mkdir(path.join(ws, "fixtures"), { recursive: true });
  await fs.writeFile(path.join(ws, ".live-documentation.config.json"), JSON.stringify({
    sampleRoots: ["fixtures", "missing-samples"],
    bundleExclude: ["docs/secret-draft.md"]
  }));
  await fs.writeFile(path.join(ws, "docs/guide.md"), "# Guide\n\nOpening.\n\n## Details\n\nKEPT-GUIDE-BODY\n");
  await fs.writeFile(path.join(ws, "docs/secret-draft.md"), "# Draft\n\nOpening.\n\n## Details\n\nEXCLUDED-DRAFT-BODY\n");
  await fs.writeFile(path.join(ws, "docs/ignored-later.md"), "# Later\n\nOpening.\n\n## Details\n\nIGNORED-LATER-BODY\n");
  await fs.writeFile(path.join(ws, ".gitignore"), "docs/ignored-later.md\n");

  const repoScan = await writeScan({
    head: { root: ".live-documentation", scanner: "portable-test", leftOut: [] },
    files: [
      { codePath: "docs/guide.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "docs/ignored-later.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "docs/secret-draft.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "fixtures/demo.js", archetype: "implementation", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "src/app.js", archetype: "implementation", entries: [], symbols: [], dependencies: [], authored: "" }
    ]
  });
  if (!repoScan.ok) throw new Error(repoScan.reason);
  await fs.writeFile(path.join(ws, ".live-documentation/scan.fpk"), repoScan.value);

  // Without `--workspace`, `scan.head.root` is never trusted to infer a workspace or read sibling files from disk.
  const withoutWs = run("--from-stored-form", "sample-repo/.live-documentation/scan.fpk");
  expect(withoutWs.status, withoutWs.stderr).toBe(0);
  const withoutWsHtml = await fs.readFile(path.join(root, "out.html"), "utf8");
  expect(withoutWsHtml).not.toContain('id="live-docs-bundled-docs"');
  expect(withoutWsHtml).not.toContain("KEPT-GUIDE-BODY");

  // With explicit `--workspace`, config, sampleRoots, and non-ignored documents are bundled.
  const result = run("--workspace", "sample-repo", "--from-stored-form", "sample-repo/.live-documentation/scan.fpk");
  expect(result.status, result.stderr).toBe(0);
  const html = await fs.readFile(path.join(root, "out.html"), "utf8");
  const metaJson = /id="live-docs-scan-meta"[^>]*>([^<]*)</u.exec(html)?.[1];
  expect(metaJson).toBeTruthy();
  const parsedMeta = JSON.parse(metaJson!) as { folderName?: string; sampleRoots?: string[] };
  expect(parsedMeta.folderName).toBe("sample-repo");
  expect(parsedMeta.sampleRoots).toEqual(["fixtures"]);

  const docsJson = /id="live-docs-bundled-docs"[^>]*>([^<]*)</u.exec(html)?.[1];
  expect(docsJson).toBeTruthy();
  const bundled = JSON.parse(docsJson!) as { bundledMarkdown: Record<string, string> };
  expect(Object.keys(bundled.bundledMarkdown)).toEqual(["docs/guide.md"]);
  expect(html).toContain("KEPT-GUIDE-BODY");
  expect(html).not.toContain("EXCLUDED-DRAFT-BODY");
  expect(html).not.toContain("IGNORED-LATER-BODY");
}, 45_000);

it("never lets a downloaded scan.fpk's root field walk up into a parent folder to bundle sibling files (e.g. ~/.ssh/id_rsa)", async () => {
  const fakeHome = path.join(root, "fakehome");
  await fs.mkdir(path.join(fakeHome, "Downloads"), { recursive: true });
  await fs.mkdir(path.join(fakeHome, ".ssh"), { recursive: true });
  await fs.writeFile(path.join(fakeHome, ".ssh", "id_rsa"), "VICTIM-PRIVATE-KEY-DO-NOT-READ\n");
  const crafted = await writeScan({
    head: { root: "Downloads", scanner: "portable-test", leftOut: [] },
    files: [
      { codePath: ".ssh/id_rsa", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" }
    ]
  });
  if (!crafted.ok) throw new Error(crafted.reason);
  await fs.writeFile(path.join(fakeHome, "Downloads", "scan.fpk"), crafted.value);

  const result = run("--from-stored-form", "fakehome/Downloads/scan.fpk");
  expect(result.status, result.stderr).toBe(0);
  const html = await fs.readFile(path.join(root, "out.html"), "utf8");
  expect(html).not.toContain("VICTIM-PRIVATE-KEY-DO-NOT-READ");
  expect(html).not.toContain('id="live-docs-bundled-docs"');
}, 45_000);

it("packs multiple --from-stored-form scans into one self-contained estate HTML with per-folder docs and leave-out boundaries", async () => {
  const estate = path.join(root, "estate");
  const portal = path.join(estate, "Portal");
  const gateway = path.join(estate, "Gateway");
  await fs.mkdir(path.join(portal, ".live-documentation"), { recursive: true });
  await fs.mkdir(path.join(portal, "docs"), { recursive: true });
  await fs.mkdir(path.join(gateway, ".live-documentation"), { recursive: true });
  await fs.mkdir(path.join(gateway, "docs"), { recursive: true });

  await fs.writeFile(path.join(portal, "docs/portal.md"), "# Portal\n\nOpening.\n\n## Details\n\nPORTAL-DOC-BODY\n");
  await fs.writeFile(path.join(gateway, "docs/gateway.md"), "# Gateway\n\nOpening.\n\n## Details\n\nGATEWAY-DOC-BODY\n");
  await fs.writeFile(path.join(gateway, "docs/private.md"), "# Private\n\nOpening.\n\n## Details\n\nGATEWAY-PRIVATE-BODY\n");
  await fs.writeFile(path.join(gateway, ".gitignore"), "docs/private.md\n");
  const estateBoard = [
    "# Estate", "", "## Metadata", "- Layer: 3", "", "## Authored", "### Purpose", "Two systems.", "",
    "## Declared", "", "### Things", "",
    "#### `Portal`", "- From: `Portal`", "",
    "#### `Gateway`", "- From: `Gateway`", "",
    "### Connections", "_No connections declared_", ""
  ].join("\n");
  await fs.writeFile(path.join(estate, "board.md"), estateBoard);

  const portalScan = await writeScan({
    head: { root: ".live-documentation", scanner: "portable-test", leftOut: [] },
    files: [
      { codePath: "docs/portal.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "src/client.cs", archetype: "implementation", entries: [], symbols: [], dependencies: [], authored: "" }
    ]
  });
  const gatewayScan = await writeScan({
    head: { root: ".live-documentation", scanner: "portable-test", leftOut: [] },
    files: [
      { codePath: "docs/gateway.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "docs/private.md", archetype: "document", entries: [], symbols: [], dependencies: [], authored: "" },
      { codePath: "src/api.cs", archetype: "implementation", entries: [], symbols: [], dependencies: [], authored: "" }
    ]
  });
  if (!portalScan.ok || !gatewayScan.ok) throw new Error("Could not encode estate scans");
  await fs.writeFile(path.join(portal, ".live-documentation/scan.fpk"), portalScan.value);
  await fs.writeFile(path.join(gateway, ".live-documentation/scan.fpk"), gatewayScan.value);

  const result = run(
    "--workspace", "estate",
    "--from-stored-form", "estate/Portal/.live-documentation/scan.fpk",
    "--from-stored-form", "estate/Gateway/.live-documentation/scan.fpk",
    "--board", "board.md"
  );
  expect(result.status, result.stderr).toBe(0);
  const html = await fs.readFile(path.join(root, "out.html"), "utf8");
  expect(/id="live-docs-stored-scan"[^>]*>([^<]*)</u.exec(html)?.[1]).toBe(Buffer.from(portalScan.value).toString("base64"));
  expect(/id="live-docs-stored-scan-2"[^>]*>([^<]*)</u.exec(html)?.[1]).toBe(Buffer.from(gatewayScan.value).toString("base64"));

  const parsedMeta = JSON.parse(/id="live-docs-scan-meta"[^>]*>([^<]*)</u.exec(html)![1]) as {
    folderName?: string;
    folders?: string[];
    readOnly?: boolean;
    board?: { path: string; text: string };
  };
  expect(parsedMeta.folderName).toBe("Portal + Gateway");
  expect(parsedMeta.folders).toEqual(["Portal", "Gateway"]);
  expect(parsedMeta.readOnly).toBe(true);
  expect(parsedMeta.board).toEqual({ path: "board.md", text: estateBoard });

  const bundled = JSON.parse(/id="live-docs-bundled-docs"[^>]*>([^<]*)</u.exec(html)![1]) as {
    bundledMarkdown: Record<string, string>;
  };
  expect(Object.keys(bundled.bundledMarkdown).sort()).toEqual(["Gateway/docs/gateway.md", "Portal/docs/portal.md"]);
  expect(html).toContain("PORTAL-DOC-BODY");
  expect(html).toContain("GATEWAY-DOC-BODY");
  expect(html).not.toContain("GATEWAY-PRIVATE-BODY");

  // Multiple --from-stored-form files without --single-file are refused cleanly.
  const siteAttempt = spawnSync(process.execPath, [
    require.resolve("tsx/cli"), "--tsconfig", path.join(repo, "tsconfig.base.json"), script,
    "--from-stored-form", "estate/Portal/.live-documentation/scan.fpk",
    "--from-stored-form", "estate/Gateway/.live-documentation/scan.fpk"
  ], { cwd: root, encoding: "utf8" });
  expect(siteAttempt.status).toBe(1);
  expect(siteAttempt.stderr).toMatch(/Multiple --from-stored-form files require --single-file/u);
}, 45_000);

it("refuses a missing scan, an unreadable or unparseable board, or a board outside the workspace before writing the page", async () => {
  await fs.writeFile(path.join(root, "maps/broken.md"), "# Broken board\n\nnot valid board syntax\n");
  for (const [options, expected] of [
    [["--board", "maps/board.md"], /requires --from-stored-form/u],
    [[...from, "--board", "missing.md"], /missing\.md/u],
    [[...from, "--board", "maps/broken.md"], /maps\/broken\.md/u],
    [[...from, "--workspace", "maps", "--board", "../private.md"], /outside the workspace/u]
  ] as const) {
    const result = run(...options);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(expected);
    await expect(fs.stat(path.join(root, "out.html"))).rejects.toMatchObject({ code: "ENOENT" });
  }
}, 45_000);

it("derives a meaningful folderName when packing a standalone scan.fpk without --workspace", () => {
  expect(resolveSingleFileFolderName("/archive/eshop-modernizing/scan.fpk", false, "/archive")).toBe("eshop-modernizing");
  expect(resolveSingleFileFolderName("/archive/BugNET/dist/scan.fpk", false, "/archive")).toBe("BugNET");
  expect(resolveSingleFileFolderName("/archive/BugNET/runs/scan.fpk", false, "/archive")).toBe("BugNET");
  expect(resolveSingleFileFolderName("/archive/eshop-modernizing/.live-documentation/scan.fpk", false, "/archive")).toBe("");
  expect(resolveSingleFileFolderName("/tmp/scan.fpk", false, "/tmp")).toBe("");
  expect(resolveSingleFileFolderName("/archive/custom-name.fpk", false, "/archive")).toBe("custom-name");
  expect(resolveSingleFileFolderName("/archive/custom-name.fpk", true, "/work/my-repo")).toBe("my-repo");
});
