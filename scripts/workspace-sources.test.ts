import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Every command of this repository runs TypeScript through `tsx` with `tsconfig.base.json`, whose `paths` send each
 * workspace package's name to its source. A name left out is found through the package's manifest instead, which
 * names a `dist/` that only a build makes: a working copy built once runs, and a fresh checkout cannot start. That was
 * the stored form from 2026-11-22 to 2026-12-04, and CI and the Pages build were red on every push to `main` from
 * 2026-11-29 for it while the gate passed here. This holds every import of a workspace package, wherever the
 * repository's code makes one, to a mapping onto that package's own source.
 */

const root = path.resolve(__dirname, "..");

function json(file: string): Record<string, unknown> {
  const parsed = ts.parseConfigFileTextToJson(file, readFileSync(file, "utf8"));
  expect(parsed.error, `${file} parses`).toBeUndefined();
  return parsed.config as Record<string, unknown>;
}

const workspaces = new Map(
  (json(path.join(root, "package.json")).workspaces as string[]).map((folder) => [json(path.join(root, folder, "package.json")).name as string, folder])
);
const paths = (json(path.join(root, "tsconfig.base.json")).compilerOptions as { paths: Record<string, string[]> }).paths;

/** The file a specifier is sent to by the paths, as TypeScript and tsx match them: an exact key, else the `/*` key whose prefix is longest. */
function mapped(specifier: string): string[] | null {
  if (paths[specifier]) {
    return paths[specifier];
  }
  const pattern = Object.keys(paths)
    .filter((key) => key.endsWith("/*") && specifier.startsWith(key.slice(0, -1)))
    .sort((a, b) => b.length - a.length)[0];
  return pattern ? paths[pattern].map((target) => target.replace("*", specifier.slice(pattern.length - 1))) : null;
}

/** Each workspace package specifier imported by the repository's code outside the session records, with one file that imports it. */
function importedSpecifiers(): Map<string, string> {
  const names = [...workspaces.keys()].map((name) => name.replace(/[\\^$.*+?()[\]{}|]/gu, "\\$&")).join("|");
  const importOf = new RegExp(`(?:from\\s*|import\\s*\\(\\s*|require\\s*\\(\\s*)["']((?:${names})(?:/[^"']*)?)["']`, "gu");
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", "*.ts", "*.tsx", "*.mts", "*.cts", "*.js", "*.mjs", "*.cjs", ":!AI-Agent-Workspace"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  const found = new Map<string, string>();
  for (const file of files) {
    const absolute = path.join(root, file);
    if (!existsSync(absolute)) continue;
    for (const match of readFileSync(absolute, "utf8").matchAll(importOf)) {
      if (!found.has(match[1])) {
        found.set(match[1], file);
      }
    }
  }
  return found;
}

describe("the base TypeScript configuration's paths", () => {
  const specifiers = importedSpecifiers();

  it("are held to the imports the code really makes, not to a scan that found none", () => {
    const importedPackages = new Set([...specifiers.keys()].map((specifier) => specifier.split("/").slice(0, 2).join("/")));
    expect([...importedPackages]).toEqual(
      expect.arrayContaining(["@live-documentation/engine", "@live-documentation/explorer", "@live-documentation/generator", "@live-documentation/stored-form"])
    );
  });

  it("send every import of a workspace package to that package's source, so that nothing needs a build to run", () => {
    const unmapped: string[] = [];
    for (const [specifier, file] of specifiers) {
      const folder = workspaces.get(specifier.split("/").slice(0, 2).join("/"));
      const targets = mapped(specifier);
      const source = path.join(root, folder ?? "", "src");
      if (!targets || targets.some((target) => path.relative(source, path.resolve(root, target)).startsWith(".."))) {
        unmapped.push(`${specifier} (imported by ${file})`);
      }
    }
    expect(unmapped).toEqual([]);
  });
});
