import { describe, expect, it } from "vitest";

import { SUPPORTED_SCRIPT_EXTENSIONS } from "../live-docs/coreConstants";
import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  DOCUMENT_ARCHETYPE,
  LIVE_DOCUMENTATION_ASSET_EXTENSIONS,
  LIVE_DOCUMENTATION_DEFAULT_GLOBS,
  LIVE_DOCUMENTATION_SOURCE_EXTENSIONS,
  STORED_FORM_FILENAME,
  hasReader,
  isDocumentArchetype,
  isDocumentPath,
  isMediaAsset,
  normalizeConfigRoot,
  normalizeLiveDocumentationConfig,
  parseLiveDocumentationConfigBytes,
  storedFormPath
} from "./liveDocumentationConfig";

describe("the default globs", () => {
  it("are every file, anywhere in the workspace, so that discovery's own rules alone say what is never documented", () => {
    expect(LIVE_DOCUMENTATION_DEFAULT_GLOBS).toEqual(["**/*"]);
  });
});

describe("what a reader reads", () => {
  it("lists every extension once, the TypeScript parser's among them", () => {
    const extensions = [...LIVE_DOCUMENTATION_SOURCE_EXTENSIONS, ...LIVE_DOCUMENTATION_ASSET_EXTENSIONS];
    expect(new Set(extensions).size).toBe(extensions.length);
    expect(extensions.every((extension) => /^\.[a-z0-9]+$/u.test(extension))).toBe(true);
    for (const extension of SUPPORTED_SCRIPT_EXTENSIONS) {
      expect(LIVE_DOCUMENTATION_SOURCE_EXTENSIONS, `${extension} is read by the TypeScript parser`).toContain(extension);
    }
  });

  it("knows a file a reader handles by its extension, whatever its case, or a manifest by its exact name", () => {
    for (const read of ["src/index.ts", "src/App.TSX", "a/b/Program.cs", "Estate.sln", "README.md", "docs/GUIDE.MARKDOWN", "docs/index.rst", "README.adoc", "LICENSE", "crates/x/LICENSE-MIT", "Cargo.toml", "crates/x/Cargo.toml", "go.mod", "pom.xml", "app/pyproject.toml"]) {
      expect(hasReader(read), read).toBe(true);
    }
    for (const unread of [".github/workflows/ci.yml", ".gitignore", ".nvmrc", "Makefile", "Estate.vcxproj", "grammar.patch", "data/rows.toml", "cargo.toml", "pom.xml.bak", "tree-sitter-powershell.wasm", "logo.png"]) {
      expect(hasReader(unread), unread).toBe(false);
    }
  });

  it("knows a document by its extension, or by the name a repository gives one it keeps in plain text", () => {
    for (const document of [
      "README.md", "docs/GUIDE.MARKDOWN", "docs/index.rst", "man/git.adoc", "guide.asciidoc",
      "README", "readme.txt", "LICENSE", "licence", "LICENSE-MIT", "packages/app/LICENSE-APACHE-2.0", "UNLICENSE", "COPYING", "COPYING.txt", "NOTICE", "ChangeLog", "AUTHORS", "CONTRIBUTING"
    ]) {
      expect(isDocumentPath(document), document).toBe(true);
    }
    for (const other of ["src/license.ts", "readme-generator.ts", "src/notice_test.go", "LICENSES/list.json", "requirements.txt", "notes.txt", "NEWS", ".rst", "authors.csv", "docs/README/index.html"]) {
      expect(isDocumentPath(other), other).toBe(false);
    }
  });

  it("recognizes the document archetype by its canonical marker", () => {
    expect(isDocumentArchetype({ archetype: DOCUMENT_ARCHETYPE })).toBe(true);
    expect(isDocumentArchetype({ archetype: "document" })).toBe(true);
    expect(isDocumentArchetype({ archetype: "implementation" })).toBe(false);
    expect(isDocumentArchetype({ archetype: "unsupported" })).toBe(false);
    expect(isDocumentArchetype({})).toBe(false);
    expect(isDocumentArchetype(undefined)).toBe(false);
  });

  it("knows an image, a font or a recording by its extension, and nothing else as one", () => {
    for (const media of ["logo.png", "img/Photo.JPG", "fonts/x.woff2", "clip.webm"]) {
      expect(isMediaAsset(media), media).toBe(true);
    }
    for (const other of ["grammar.wasm", ".png", "ci.yml", "src/index.ts"]) {
      expect(isMediaAsset(other), other).toBe(false);
    }
  });
});

describe("normalizeLiveDocumentationConfig", () => {
  it("returns defaults when no input is provided", () => {
    const config = normalizeLiveDocumentationConfig();

    expect(config.root).toBe(DEFAULT_LIVE_DOCUMENTATION_CONFIG.root);
    expect(config.glob).toEqual(DEFAULT_LIVE_DOCUMENTATION_CONFIG.glob);
    expect(config.archetypeOverrides).toEqual({});
    expect(config.sampleRoots).toEqual([]);
    expect(config.entryPoints).toEqual([]);
    expect(config.exclude).toEqual([]);
    expect(config.bundleExclude).toEqual([]);
  });

  it("de-duplicates and trims bundleExclude patterns", () => {
    const config = normalizeLiveDocumentationConfig({
      bundleExclude: ["  notes/chat/**  ", "notes/chat/**", "", "drafts/*.md"]
    });

    expect(config.bundleExclude).toEqual(["notes/chat/**", "drafts/*.md"]);
  });

  it("normalizes sample directories without confusing a root with a similarly named sibling", () => {
    const config = normalizeLiveDocumentationConfig({
      sampleRoots: [" ./tests/scenarios/ ", "tests\\scenarios", "", "./", "examples"]
    });
    expect(config.sampleRoots).toEqual(["tests/scenarios", ".", "examples"]);
  });

  it("keeps the declared entry points as workspace-relative paths or globs, deduplicated", () => {
    const config = normalizeLiveDocumentationConfig({
      entryPoints: [" ./packages/explorer/src/client/index.ts ", "packages\\explorer\\src\\client\\styles.css", "", "packages/explorer/src/client/index.ts", "scripts/**/*.mjs"]
    });
    expect(config.entryPoints).toEqual(["packages/explorer/src/client/index.ts", "packages/explorer/src/client/styles.css", "scripts/**/*.mjs"]);
    expect(normalizeLiveDocumentationConfig({}).entryPoints).toEqual([]);
  });

  it("keeps the excluded paths and globs workspace-relative, deduplicated", () => {
    const config = normalizeLiveDocumentationConfig({
      exclude: [" ./AI-Agent-Workspace/** ", "vendor\\third-party\\**", "", "AI-Agent-Workspace/**", "tools/self/x.ts"]
    });
    expect(config.exclude).toEqual(["AI-Agent-Workspace/**", "vendor/third-party/**", "tools/self/x.ts"]);
    expect(normalizeLiveDocumentationConfig({}).exclude).toEqual([]);
  });

  it("keeps the board as a workspace-relative path, and has none unless one is named", () => {
    expect(normalizeLiveDocumentationConfig({ board: " ./.mdmd\\layer-3\\board.mdmd.md " }).board).toBe(".mdmd/layer-3/board.mdmd.md");
    expect("board" in normalizeLiveDocumentationConfig({})).toBe(false);
    expect("board" in normalizeLiveDocumentationConfig({ board: "  " })).toBe(false);
  });

  it("merges overrides and de-duplicates glob patterns", () => {
    const config = normalizeLiveDocumentationConfig({
      root: "  docs/ld  ",
      glob: [
        "  packages/**/src/**/*.ts  ",
        "packages/**/src/**/*.ts",
        "tests/**/integration/**/*.ts",
        ""
      ],
      archetypeOverrides: {
        "tests/**/*.ts": "test",
        "assets/**/*.png": "asset"
      }
    });

    expect(config.root).toBe("docs/ld");
    expect(config.glob).toEqual([
      "packages/**/src/**/*.ts",
      "tests/**/integration/**/*.ts"
    ]);
    expect(config.archetypeOverrides).toEqual({
      "tests/**/*.ts": "test",
      "assets/**/*.png": "asset"
    });
  });

  it("falls back to defaults when overrides are blank", () => {
    const config = normalizeLiveDocumentationConfig({
      root: "   ",
      glob: []
    });

    expect(config.root).toBe(DEFAULT_LIVE_DOCUMENTATION_CONFIG.root);
    expect(config.glob).toEqual(DEFAULT_LIVE_DOCUMENTATION_CONFIG.glob);
  });

  it("derives the canonical stored-form path under the configured root", () => {
    expect(STORED_FORM_FILENAME).toBe("scan.fpk");
    expect(storedFormPath("/repo", { root: ".mdmd" })).toBe("/repo/.mdmd/scan.fpk");
    expect(storedFormPath("/repo", normalizeLiveDocumentationConfig())).toBe("/repo/.live-documentation/scan.fpk");
    expect(normalizeConfigRoot("./docs/ld/")).toBe("docs/ld");
  });

  it("refuses absolute, drive-letter, UNC, climbing, self, and NUL root values", () => {
    for (const bad of ["/tmp/escaped", "//server/share", "\\Windows\\Temp", "\\\\server\\share", "C:\\escaped", "C:/escaped", "c:relative", "../escaped", "docs/../escaped", ".", "./", "docs\0bad"]) {
      expect(() => normalizeLiveDocumentationConfig({ root: bad }), bad).toThrow(/Invalid configuration "root"/u);
      expect(() => storedFormPath("/repo", { root: bad }), bad).toThrow(/Invalid configuration "root"/u);
    }
  });

  it("refuses non-string or wrong-typed configuration fields instead of crashing on .trim()", () => {
    const asInput = (value: unknown) => value as Parameters<typeof normalizeLiveDocumentationConfig>[0];
    expect(() => normalizeLiveDocumentationConfig(asInput(null))).toThrow(/expected a JSON object/u);
    expect(() => normalizeLiveDocumentationConfig(asInput([]))).toThrow(/expected a JSON object/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ root: 123 }))).toThrow(/"root": expected a string/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ root: null }))).toThrow(/"root": expected a string/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ glob: "src/**" }))).toThrow(/"glob": expected an array of strings/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ glob: ["src/**", 42] }))).toThrow(/"glob": expected an array of strings/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ exclude: [null] }))).toThrow(/"exclude": expected an array of strings/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ board: 99 }))).toThrow(/"board": expected a string/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ citedBy: "true" }))).toThrow(/"citedBy": expected a boolean/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ archetypeOverrides: [] }))).toThrow(/"archetypeOverrides": expected an object/u);
    expect(() => normalizeLiveDocumentationConfig(asInput({ archetypeOverrides: { "a.ts": 1 } }))).toThrow(/"archetypeOverrides" entry/u);
    for (const json of ["null", "[]", "\"text\"", "42"]) {
      expect(() => parseLiveDocumentationConfigBytes(Buffer.from(json, "utf8")), json).toThrow(/must be a JSON object/u);
    }
  });
});
