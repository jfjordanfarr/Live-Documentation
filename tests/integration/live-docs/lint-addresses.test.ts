/**
 * What `live-documentation:lint` says about the rows of a scan that have no address of their own: the exact count on
 * every run, and, where there are any, the files and names. Overloads that their parameter types tell apart are not
 * among them; two rows of one name that nothing recorded tells apart are.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const repository = path.resolve(__dirname, "..", "..", "..");
const tsx = path.join(repository, "node_modules", "tsx", "dist", "cli.mjs");
const tsconfig = path.join(repository, "tsconfig.base.json");
const temporary: string[] = [];

afterEach(() => {
  for (const workspace of temporary.splice(0)) fs.rmSync(workspace, { recursive: true, force: true });
});

function workspace(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "live-docs-lint-addresses-"));
  temporary.push(root);
  fs.writeFileSync(path.join(root, ".live-documentation.config.json"), JSON.stringify({ root: ".live-documentation", glob: ["src/**/*"] }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  return root;
}

function run(script: string, root: string): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsx, "--tsconfig", tsconfig, path.join(repository, "scripts", "live-documentation", script), "--workspace", root], { cwd: repository, encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

const ORDERS = [
  "namespace Shop;",
  "public class Orders",
  "{",
  "    public string Get(int id) => id.ToString();",
  "    public string Get(string name) => name;",
  "    public int Total => 0;",
  "}",
  ""
].join("\n");

describe("the rows lint counts as having no address of their own", () => {
  it("counts none where parameter types tell every overload apart", () => {
    const root = workspace({ "src/Orders.cs": ORDERS });
    expect(run("generate.ts", root).status).toBe(0);
    const lint = run("lint.ts", root);
    expect(lint.status, lint.stderr).toBe(0);
    expect(lint.stdout).toContain("live-documentation:lint — 1 file(s) validated");
    expect(lint.stdout).toContain("live-documentation:lint — 0 of 4 row(s) have no address of their own");
    expect(lint.stderr).not.toContain("address of their own");
  });

  it("counts exactly the rows that share a name and that nothing recorded tells apart, names them, and does not fail", () => {
    const root = workspace({
      "src/Orders.cs": ORDERS,
      // One procedure made twice in one script: the same name, kind and holder, and no parameter types recorded.
      "src/setup.sql": [
        "CREATE PROCEDURE dbo.Refresh AS SELECT 1;",
        "GO",
        "CREATE PROCEDURE dbo.Refresh AS SELECT 2;",
        "GO",
        "CREATE PROCEDURE dbo.Once AS SELECT 3;",
        "GO",
        ""
      ].join("\n")
    });
    expect(run("generate.ts", root).status).toBe(0);
    const lint = run("lint.ts", root);
    expect(lint.status, lint.stderr).toBe(0);
    expect(lint.stdout).toContain("live-documentation:lint — 2 file(s) validated");
    expect(lint.stdout).toContain("live-documentation:lint — 2 of 7 row(s) have no address of their own");
    expect(lint.stderr).toContain("- (graph): 2 row(s) have no address of their own (each shares its name with another row of its file, and nothing recorded tells them apart):\n    - src/setup.sql#dbo.Refresh (2 rows)");
  });
});
