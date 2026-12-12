/** A portable share carries the requested board beside the exact scan, without copying the rest of a workspace. */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

import { writeScan } from "@live-documentation/stored-form";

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
  expect(json).not.toContain(path.basename(root));
  return JSON.parse(json!) as { board?: unknown; sampleRoots?: string[] };
}

it("keeps a nested board's address, its exact text and just the sample folders represented in the scan", async () => {
  const meta = await metadata("--workspace", ".", "--board", "maps/board.md");
  expect(meta.board).toEqual({ path: "maps/board.md", text: board });
  expect(meta.sampleRoots).toEqual(["demo"]);
}, 45_000);

it("does not implicitly attach the configured board or pick up another scan's sample rules", async () => {
  const configured = await metadata("--config", ".live-documentation.config.json");
  expect(configured.board).toBeUndefined();
  expect(configured.sampleRoots).toEqual(["demo"]);
  const standalone = await metadata("--board", path.join(root, "maps/board.md"));
  expect(standalone.board).toEqual({ path: "maps/board.md", text: board });
  expect(standalone.sampleRoots).toBeUndefined();
}, 60_000);

it("refuses a missing scan, an unreadable board or a board outside the workspace before writing the page", async () => {
  for (const [options, expected] of [
    [["--board", "maps/board.md"], /requires --from-stored-form/u],
    [[...from, "--board", "missing.md"], /missing\.md/u],
    [[...from, "--workspace", "maps", "--board", "../private.md"], /outside the workspace/u]
  ] as const) {
    const result = run(...options);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(expected);
    await expect(fs.stat(path.join(root, "out.html"))).rejects.toMatchObject({ code: "ENOENT" });
  }
}, 45_000);
