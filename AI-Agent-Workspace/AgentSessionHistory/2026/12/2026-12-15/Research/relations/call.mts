/** Test what can be recovered from scan bytes when a subclass reads a member or calls it. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const local = (file: string) => pathToFileURL(resolve(file)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { fileAt } = await import(local("packages/engine/src/live-docs/graph.ts"));
const provider = "export class Channel { static open(): void {} }\n";
const alternatives = ["void Channel.open();", "void Channel.open;", "void 0;"];
async function check(body: string) {
  const dir = mkdtempSync(resolve(tmpdir(), "ld-member-"));
  try {
    const consumer = [
      'import { Channel } from "./channel";',
      "export class Stream extends Channel {",
      "  start(): void { " + body.padEnd(alternatives[0].length) + " }",
      "}",
      "",
    ].join("\n");
    writeFileSync(resolve(dir, "channel.ts"), provider);
    writeFileSync(resolve(dir, "stream.ts"), consumer);
    const file = resolve(dir, ".live-documentation/scan.fpk");
    execFileSync(
      process.execPath,
      [
        "node_modules/tsx/dist/cli.mjs",
        "--tsconfig",
        "tsconfig.base.json",
        "scripts/live-documentation/generate.ts",
        "--workspace",
        dir,
        "--stored-form",
        file,
        "--no-cache",
      ],
      { stdio: "pipe" },
    );
    const { graph } = await readStoredFormGraph(file);
    const scan = readFileSync(file);
    const edges = fileAt(graph.files, "stream.ts")!.edges;
    assert.ok(edges.some((edge) => edge.kind === "extends" && edge.to === "channel.ts"));
    return {
      body,
      consumer,
      sha256: createHash("sha256").update(scan).digest("hex"),
      bytes: scan.length,
      edges,
      scan,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const runs = [];
for (const source of alternatives) runs.push(await check(source));
const result = {
  provider,
  identical: runs.every((r) => r.scan.equals(runs[0].scan)),
  variants: runs.map(({ scan, ...r }) => r),
};
console.log(
  result.identical,
  result.variants.map((v) => v.sha256),
  runs[0].edges,
);
writeFileSync(new URL("call.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
