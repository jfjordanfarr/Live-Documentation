import { describe, expect, it } from "vitest";

import { toWorkspaceRelativePath } from "../tooling/pathUtils";
import { workspaceListing } from "../tooling/workspaceListing";
import { resolveDependency } from "./dependencies";
import { pnpmMembers } from "./nodePackages";

/** A repository in memory: each file's text, and how an import in one of them is answered. */
function repository(texts: Record<string, string>, root = "/r") {
  const files = Object.assign(workspaceListing(root, Object.keys(texts)), {
    readingOf: async (file: string) => ({ encoding: "utf-8" as const, text: texts[toWorkspaceRelativePath(file, root)!] })
  });
  return (specifier: string, from: string, mode?: 1 | 99) => resolveDependency(specifier, `${root}/${from}`, root, files, mode);
}
const manifest = (value: object): string => JSON.stringify(value);

describe("an import by the name of a package of the same repository", () => {
  it.each(["/r", "C:\\r"])("follows a pnpm workspace's exports, their patterns and their conditions, under %s", async root => {
    const ask = repository({
      "pnpm-workspace.yaml": "packages:\n  # ours\n  - 'apps/*'\n  - packages/*   # shared\n  - '!packages/old'\n\nallowBuilds:\n  - other\n",
      "package.json": manifest({ name: "root" }),
      "apps/web/package.json": manifest({ name: "web", dependencies: { "@x/kit": "workspace:*" } }),
      "apps/web/tsconfig.json": manifest({ compilerOptions: { module: "Preserve", paths: { "~/*": ["./src/*"] } } }),
      "apps/web/src/main.ts": "", "apps/web/src/near.ts": "",
      "packages/kit/package.json": manifest({ name: "@x/kit", exports: {
        ".": "./src/index.ts", "./state/runtime": "./src/state/runtime.ts", "./parts/*": "./src/parts/*.ts", "./parts/secret": null,
        "./styles.css": "./src/styles.css", "./built": { types: "./dist/built.d.ts", import: "./dist/built.js" }
      } }),
      "packages/kit/tsconfig.json": manifest({ compilerOptions: { outDir: "dist", rootDir: "src" } }),
      "packages/kit/src/index.ts": "", "packages/kit/src/state/runtime.ts": "", "packages/kit/src/parts/one.ts": "", "packages/kit/src/parts/secret.ts": "",
      "packages/kit/src/styles.css": "", "packages/kit/src/built.ts": "", "packages/kit/src/hidden.ts": "",
      "packages/old/package.json": manifest({ name: "@x/old", main: "index.js" }), "packages/old/index.js": "",
      "copies/zod/package.json": manifest({ name: "zod", main: "index.js" }), "copies/zod/index.js": ""
    }, root);
    const from = "apps/web/src/main.ts";
    expect(await ask("~/near", from)).toBe("apps/web/src/near.ts");
    expect(await ask("@x/kit", from)).toBe("packages/kit/src/index.ts");
    expect(await ask("@x/kit/state/runtime", from)).toBe("packages/kit/src/state/runtime.ts");
    expect(await ask("@x/kit/parts/one", from)).toBe("packages/kit/src/parts/one.ts");
    expect(await ask("@x/kit/styles.css", from)).toBe("packages/kit/src/styles.css");
    expect(await ask("@x/kit/built", from)).toBe("packages/kit/src/built.ts");
    // What a package does not offer, what the workspace leaves out, and a copy of a library that is no member.
    for (const name of ["@x/kit/hidden", "@x/kit/parts/secret", "@x/old", "zod", "react", "@x/kitten"]) expect(await ask(name, from), name).toBeUndefined();
  });

  it("follows npm's and Yarn's workspaces where a package only has a main, or neither", async () => {
    for (const workspaces of [["packages/*"], { packages: ["./packages/*/"] }]) {
      const ask = repository({
        "package.json": manifest({ workspaces }), "index.js": "",
        "packages/a/package.json": manifest({ name: "a", main: "lib/main" }), "packages/a/lib/main.js": "", "packages/a/lib/more.js": "",
        "packages/b/package.json": manifest({ name: "b" }), "packages/b/index.js": "",
        "packages/c/package.json": manifest({ name: "c", main: "dist/index.js" }), "packages/c/src/index.ts": "",
        "packages/c/tsconfig.json": manifest({ compilerOptions: { outDir: "./dist" } }),
        "packages/d/package.json": manifest({ name: "twice" }), "packages/e/package.json": manifest({ name: "twice" }), "packages/d/index.js": "", "packages/e/index.js": ""
      });
      expect(await ask("a", "index.js")).toBe("packages/a/lib/main.js");
      expect(await ask("a/lib/more", "packages/b/index.js")).toBe("packages/a/lib/more.js");
      expect(await ask("b", "packages/a/lib/main.js")).toBe("packages/b/index.js");
      expect(await ask("c", "index.js")).toBe("packages/c/src/index.ts");
      expect(await ask("twice", "index.js")).toBeUndefined();
    }
  });

  it("finds the source of a package that is built once for each kind of module, and leads to the manifest of one whose files only a build writes", async () => {
    const ask = repository({
      "package.json": manifest({ workspaces: ["module/*"] }), "index.js": "",
      "module/mode/package.json": manifest({ name: "@x/mode", main: "dist/cjs/index.js", module: "dist/esm/index.js" }),
      "module/mode/tsconfig.json": manifest({ compilerOptions: { outDir: "dist", rootDir: "src" } }),
      "module/mode/src/index.ts": "", "module/mode/src/complete/index.ts": "", "module/mode/src/parser.ts": "",
      "module/grammar/package.json": manifest({ name: "@x/grammar", main: "dist/index.cjs", exports: { ".": { import: "./dist/index.es.js", require: "./dist/index.cjs" }, "./none": null } }),
      "module/grammar/src/promql.grammar": "",
      "module/bare/package.json": manifest({ name: "bare" })
    });
    expect(await ask("@x/mode", "index.js")).toBe("module/mode/src/index.ts");
    expect(await ask("@x/mode/dist/esm/complete", "index.js")).toBe("module/mode/src/complete/index.ts");
    expect(await ask("@x/mode/dist/cjs/parser.js", "index.js")).toBe("module/mode/src/parser.ts");
    expect(await ask("@x/grammar", "index.js")).toBe("module/grammar/package.json");
    // What it says it does not offer, and a package that says nothing of what it offers.
    // So is a file that is not there under one that says only what it is as a whole.
    for (const name of ["@x/grammar/none", "@x/grammar/other", "bare", "@x/mode/src/removed"]) expect(await ask(name, "index.js"), name).toBeUndefined();
  });

  it("follows a folder a manifest names by its path, a package's own name and its private names, with no workspace at all", async () => {
    const ask = repository({
      "app/package.json": manifest({ name: "app", dependencies: { shared: "file:../shared", other: "^1.0.0" }, exports: "./main.ts", imports: { "#db": "./db.ts", "#in/*": "./in/*.ts" } }),
      "app/main.ts": "", "app/db.ts": "", "app/in/one.ts": "",
      "shared/package.json": manifest({ name: "shared" }), "shared/index.ts": "", "other/package.json": manifest({ name: "other" }), "other/index.ts": ""
    });
    expect(await ask("shared", "app/main.ts")).toBe("shared/index.ts");
    expect(await ask("app", "app/db.ts")).toBe("app/main.ts");
    expect(await ask("#db", "app/main.ts")).toBe("app/db.ts");
    expect(await ask("#in/one", "app/main.ts")).toBe("app/in/one.ts");
    expect(await ask("other", "app/main.ts")).toBeUndefined();
  });

  it("asks the workspace nearest to whoever asks: a repository kept inside another is its own", async () => {
    const ask = repository({
      "package.json": manifest({ workspaces: ["packages/*"] }), "packages/kit/package.json": manifest({ name: "kit" }), "packages/kit/index.ts": "", "packages/use/index.ts": "",
      "vendor/r/package.json": manifest({ workspaces: ["packages/*"] }), "vendor/r/packages/kit/package.json": manifest({ name: "kit" }), "vendor/r/packages/kit/index.ts": "", "vendor/r/packages/use/index.ts": ""
    });
    expect(await ask("kit", "packages/use/index.ts")).toBe("packages/kit/index.ts");
    expect(await ask("kit", "vendor/r/packages/use/index.ts")).toBe("vendor/r/packages/kit/index.ts");
  });
});

describe("an import of a file that is no script", () => {
  const ask = repository({
    "tsconfig.json": manifest({ compilerOptions: { module: "Preserve", paths: { "~/*": ["./src/*"] } } }),
    "src/main.ts": "", "src/index.css": "", "src/clock.html": "", "src/logo.svg": "", "src/work.ts": "", "src/a.dependencies.ts": "", "src/both.css": "", "src/both.css.ts": ""
  });
  it("leads to a style sheet, a page or a picture by its name, near or by an alias, whatever a bundler is told after it", async () => {
    for (const [name, file] of [["./index.css", "index.css"], ["./index.css?inline", "index.css"], ["./clock.html?raw", "clock.html"], ["./logo.svg?url&no-inline", "logo.svg"],
      ["./work.ts?worker&url", "work.ts"], ["./work?worker", "work.ts"], ["~/index.css", "index.css"], ["~/logo.svg?url", "logo.svg"], ["./a.dependencies", "a.dependencies.ts"], ["./both.css", "both.css"]]) expect(await ask(name, "src/main.ts"), name).toBe(`src/${file}`);
    expect(await ask("./gone.css", "src/main.ts")).toBeUndefined();
    expect(await ask("~/gone.svg?url", "src/main.ts")).toBeUndefined();
  });
});

describe("pnpmMembers", () => {
  it("reads either way of writing the list, and stops where the list does", () => {
    expect(pnpmMembers("packages: [ 'a/*', \"b\" ] # both\nother: 1\n")).toEqual(["a/*", "b"]);
    expect(pnpmMembers("catalog:\n  x: 1\npackages:\n- a\n- \"b/**\" # deep\n# still\n- '!c'\nonly:\n- d\n")).toEqual(["a", "b/**", "!c"]);
    expect(pnpmMembers("catalog:\n  x: 1\n")).toEqual([]);
  });
});
