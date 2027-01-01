import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { isBinaryContent, resolveArchetype } from "./archetype";

// What makes a file a test in each language is held by the table of archetype.languages.test.ts; this file holds the
// sample roots, which the configuration names, and the reading of binary content.
describe("sample archetypes", () => {
  const config = normalizeLiveDocumentationConfig({ sampleRoots: ["tests/scenarios"] });

  it.each([
    ["typescript/src/main.ts", "implementation"],
    ["python/main.py", "implementation"],
    ["java/Main.java", "implementation"],
    ["csharp/App.cs", "implementation"],
    ["ruby/lib/main.rb", "implementation"],
    ["go/main.go", "implementation"],
    ["rust/src/main.rs", "implementation"],
    ["c/helpers.h", "implementation"],
    ["catalog.json", "implementation"],
    ["expected/compiler-edges.json", "implementation"],
    ["picture.svg", "implementation"],
    ["typescript/helpers.test.ts", "test"],
    ["python/test_helpers.py", "test"],
    ["java/HelpersTest.java", "test"],
    ["csharp/HelpersTests.cs", "test"],
    ["go/helpers_test.go", "test"],
    ["rust/helpers_test.rs", "test"],
    ["rust/tests/report.rs", "test"],
    ["typescript/__tests__/helpers.ts", "test"],
    ["python/test/helpers.py", "test"],
    ["typescript/tests/config.json", "test"],
    ["ruby/spec/helpers.rb", "test"],
    ["ruby/helpers_spec.rb", "test"],
    ["c/test_helpers.c", "test"]
  ])("retains the role of %s when its collection, named a sample root, lies beneath tests/", (file, expected) => {
    // As the rosetta sample's main.rs declares it: `#[cfg(test)] mod helpers_test;`, a fact of the Rust reader's.
    const facts = { projects: new Map<string, boolean>(), files: new Set(["tests/scenarios/rust/helpers_test.rs"]) };
    expect(resolveArchetype(`tests/scenarios/${file}`, config, false, facts)).toBe(expected);
  });

  it("does not change neighboring test directories or similarly prefixed names", () => {
    expect(resolveArchetype("tests/scenarios-other/main.ts", config)).toBe("test");
    expect(resolveArchetype("tests/unit/catalog.json", config)).toBe("test");
    expect(resolveArchetype("app/main.ts", config)).toBe("implementation");
  });

  it("reads a folder named fixtures as any other folder where the configuration does not name it a sample root", () => {
    // Until 2026-11-21 the word fixtures made a sample root of any folder; now only the configuration's sampleRoots do,
    // and a fixture under tests/ is there for the tests, in every language.
    expect(resolveArchetype("tests/fixtures/typescript/src/main.ts", config)).toBe("test");
    expect(resolveArchetype("tests/fixtures/catalog.json", config)).toBe("test");
    expect(resolveArchetype("src/__fixtures__/catalog.json", config)).toBe("implementation");
    expect(resolveArchetype("tests/fixtures/csharp/App.cs", config)).toBe("test");
    expect(resolveArchetype("tests/fixtures/rust/src/main.rs", config)).toBe("test");
  });

  it("respects explicit role overrides ahead of sample conventions", () => {
    const overridden = normalizeLiveDocumentationConfig({
      sampleRoots: ["tests/scenarios"],
      archetypeOverrides: { "tests/scenarios/special.json": "implementation" }
    });
    expect(resolveArchetype("tests/scenarios/special.json", overridden)).toBe("implementation");
  });

  it("supports a sample opened as its own workspace", () => {
    const standalone = normalizeLiveDocumentationConfig({ sampleRoots: ["."] });
    expect(resolveArchetype("src/main.ts", standalone)).toBe("implementation");
    expect(resolveArchetype("expected/compiler-edges.json", standalone)).toBe("implementation");
    expect(resolveArchetype("src/helpers.test.ts", standalone)).toBe("test");
  });
});

describe("binary files are assets, wherever they lie", () => {
  const config = normalizeLiveDocumentationConfig({ sampleRoots: ["tests/scenarios"] });

  it("calls a binary file an asset inside a sample, outside one and under a test folder, and a text file by its place", () => {
    expect(resolveArchetype("tests/scenarios/picture.png", config, true)).toBe("asset");
    expect(resolveArchetype("src/logo.png", config, true)).toBe("asset");
    expect(resolveArchetype("tests/unit/fixture.bin", config, true)).toBe("asset");
    expect(resolveArchetype("tests/scenarios/picture.svg", config, false)).toBe("implementation");
    expect(resolveArchetype("src/logo.svg", config)).toBe("implementation");
  });

  it("lets an override name a binary file's role ahead of its content", () => {
    const overridden = normalizeLiveDocumentationConfig({ archetypeOverrides: { "src/font.woff2": "implementation" } });
    expect(resolveArchetype("src/font.woff2", overridden, true)).toBe("implementation");
  });

  it("reads the content as git does: a NUL byte in the head is binary, a byte order mark of UTF-16 or UTF-32 is text", () => {
    const text = (value: string): Uint8Array => new TextEncoder().encode(value);
    expect(isBinaryContent(text("function Get-Thing { 'x' }\n"))).toBe(false);
    expect(isBinaryContent(text("﻿café with a BOM\n"))).toBe(false);
    expect(isBinaryContent(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]))).toBe(true);
    expect(isBinaryContent(new Uint8Array([0xff, 0xfe, 0x66, 0x00, 0x75, 0x00]))).toBe(false);
    expect(isBinaryContent(new Uint8Array([0xfe, 0xff, 0x00, 0x66, 0x00, 0x75]))).toBe(false);
    expect(isBinaryContent(new Uint8Array([0x00, 0x00, 0xfe, 0xff, 0x00, 0x00, 0x00, 0x66]))).toBe(false);
    expect(isBinaryContent(new Uint8Array(0))).toBe(false);
    // UTF-16 without a mark, as the one reading step reads it: text in either order, however long.
    expect(isBinaryContent(Buffer.from("export const a = 1;\n", "utf16le"))).toBe(false);
    expect(isBinaryContent(Buffer.from(Buffer.from("export const a = 1;\n", "utf16le")).swap16())).toBe(false);
    expect(isBinaryContent(Buffer.from("x".repeat(9000), "utf16le"))).toBe(false);
    const late = new Uint8Array(9000).fill(0x61);
    late[8500] = 0;
    expect(isBinaryContent(late)).toBe(false);
    late[7999] = 0;
    expect(isBinaryContent(late)).toBe(true);
  });
});

describe("documents are documents, wherever they lie", () => {
  const config = normalizeLiveDocumentationConfig({ sampleRoots: ["tests/scenarios"] });

  it("classifies .md and .markdown files as document even inside test folders and sample roots", () => {
    expect(resolveArchetype("README.md", config)).toBe("document");
    expect(resolveArchetype("docs/guide.markdown", config)).toBe("document");
    expect(resolveArchetype("docs/GUIDE.MD", config)).toBe("document");
    expect(resolveArchetype("tests/README.md", config)).toBe("document");
    expect(resolveArchetype("tests/scenarios/docs/design.md", config)).toBe("document");
  });

  it("classifies reStructuredText, AsciiDoc and the plain-text documents known by name as Markdown is", () => {
    for (const file of ["docs/index.rst", "README.adoc", "tests/guide.asciidoc", "LICENSE", "tests/scenarios/COPYING.txt", "crates/x/LICENSE-MIT"]) {
      expect(resolveArchetype(file, config), file).toBe("document");
    }
    expect(resolveArchetype("docs/index.rst", config, true), "a binary one is an asset").toBe("asset");
    expect(resolveArchetype("src/license.ts", config)).toBe("implementation");
  });

  it("still calls a binary .md file an asset", () => {
    expect(resolveArchetype("README.md", config, true)).toBe("asset");
    expect(resolveArchetype("docs/guide.markdown", config, true)).toBe("asset");
  });

  it("lets explicit archetypeOverrides take precedence over document", () => {
    const overridden = normalizeLiveDocumentationConfig({
      archetypeOverrides: {
        "prompts/**": "implementation",
        "tests/README.md": "test"
      }
    });
    expect(resolveArchetype("prompts/agent.md", overridden)).toBe("implementation");
    expect(resolveArchetype("tests/README.md", overridden)).toBe("test");
    expect(resolveArchetype("README.md", overridden)).toBe("document");
  });
});
