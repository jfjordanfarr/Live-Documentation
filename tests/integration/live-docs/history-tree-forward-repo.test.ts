/**
 * A tree brought forward between this repository's own commits, near and far
 * apart, forward and back, held to the tree written anew as the oracle.
 *
 * Lives in its own test file beside `history-tree-forward.test.ts` so the
 * 13,000-file repository check and the 50-sample workspace check run in
 * parallel on separate Vitest workers rather than serially on one tail.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig, parseLiveDocumentationConfigBytes } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { git, holdAlong, makePrivateTemporary } from "./history-tree-forward-helpers";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const privateTemporary = makePrivateTemporary("lfr-");
afterAll(() => {
  fs.rmSync(privateTemporary, { recursive: true, force: true });
});

describe("a tree brought forward across this repository's own commits, against the tree written anew", () => {
  it("equals the new tree between this repository's own commits, near and far apart, forward and back", async () => {
    const line = git(repoRoot, ["rev-list", "--first-parent", "--reverse", "HEAD"]).split("\n");
    const input = parseLiveDocumentationConfigBytes(fs.readFileSync(path.join(repoRoot, ".live-documentation.config.json")));
    const configuration = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...input });
    const head = line.length - 1;
    const changes = [line[head - 1], line[head], line[Math.min(100, head)], line[head - 2]];
    const { forward, clashes } = await holdAlong(privateTemporary, repoRoot, changes, configuration, async (tree) => {
      // The docs root as the generator leaves it: scan.fpk and cache entries written.
      const root = path.join(tree.root, configuration.root);
      fs.mkdirSync(path.join(root, "cache"), { recursive: true });
      fs.writeFileSync(path.join(root, "scan.fpk"), "stub\n");
      fs.writeFileSync(path.join(root, "cache", "stray.json"), "{}\n");
    });
    expect(forward).toBe(changes.length - 1 - clashes);
  }, 300_000);
});
