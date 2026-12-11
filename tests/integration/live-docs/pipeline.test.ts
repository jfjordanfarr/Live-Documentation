import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const repository = path.resolve(__dirname, "..", "..", "..");
const tsx = path.join(repository, "node_modules", "tsx", "dist", "cli.mjs");
const tsconfig = path.join(repository, "tsconfig.base.json");
const pipeline = path.join(repository, "scripts", "live-documentation", "run-all.ts");
const temporary: string[] = [];

afterEach(() => {
  for (const workspace of temporary.splice(0))
    fs.rmSync(workspace, { recursive: true, force: true });
});

function workspace(): { root: string; source: string; scan: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "live-docs-pipeline-"));
  temporary.push(root);
  fs.mkdirSync(path.join(root, "src"));
  fs.writeFileSync(
    path.join(root, ".live-documentation.config.json"),
    JSON.stringify({
      root: ".live-documentation",
      glob: ["src/**/*.ts"],
    })
  );
  const source = path.join(root, "src", "app.ts");
  fs.writeFileSync(source, "export const value = 1;\n");
  return {
    root,
    source,
    scan: path.join(root, ".live-documentation", "scan.fpk"),
  };
}

function run(root: string, ...args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(
    process.execPath,
    [tsx, "--tsconfig", tsconfig, pipeline, "--workspace", root, ...args],
    { cwd: repository, encoding: "utf8" }
  );
  if (result.error) throw result.error;
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

describe("the Live Documentation pipeline", () => {
  it("finishes generation before lint reads a fresh workspace", () => {
    const { root, scan } = workspace();
    const result = run(root);
    expect(result.status, result.stderr).toBe(0);
    expect(fs.existsSync(scan)).toBe(true);
    expect(result.stdout).toContain("live-documentation:lint — 1 file(s) validated");
    expect(result.stdout).toContain("Processed 1 file(s)");
    expect(result.stdout.indexOf("Processed 1 file(s)")).toBeLessThan(
      result.stdout.indexOf("Running live-documentation:lint")
    );
  });

  it("stops before lint when generation fails", () => {
    const { root } = workspace();
    fs.writeFileSync(path.join(root, ".live-documentation.config.json"), "not JSON\n");
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("live-documentation:generate failed");
    expect(result.stdout).not.toContain("Running live-documentation:lint");
  });

  it("propagates lint failure", () => {
    const { root, scan } = workspace();
    fs.mkdirSync(path.dirname(scan), { recursive: true });
    fs.writeFileSync(scan, "not a stored-form scan\n");
    const result = run(root, "--skip-generate");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Running live-documentation:lint");
    expect(result.stdout).not.toContain("Pipeline complete");
  });

  it("checks missing, changed and deleted sources without writing; dry-run remains a successful preview", () => {
    const { root, source, scan } = workspace();
    const missing = run(root, "--check");
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("Stored form is missing");
    expect(fs.existsSync(scan)).toBe(false);
    expect(run(root, "--dry-run").status).toBe(0);
    expect(fs.existsSync(scan)).toBe(false);

    expect(run(root).status).toBe(0);
    const originalScan = fs.readFileSync(scan);
    expect(run(root, "--check").status).toBe(0);

    fs.writeFileSync(source, "export const value = 1;\nexport const extra = 2;\n");
    const changed = run(root, "--check");
    expect(changed.status).toBe(1);
    expect(changed.stderr).toContain("differs from source");
    expect(fs.readFileSync(scan)).toEqual(originalScan);

    fs.rmSync(source);
    const deleted = run(root, "--check");
    expect(deleted.status).toBe(1);
    expect(deleted.stderr).toContain("differs from source");
    expect(fs.readFileSync(scan)).toEqual(originalScan);
  });
});
