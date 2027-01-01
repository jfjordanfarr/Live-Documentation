/** What the map says of a licence, a readme and their kin, which have no format to hold a title or a link. */
import { describe, expect, it } from "vitest";

import { analyzeWithLanguageAdapters, type WorkspaceFileIndex } from "./index";

async function read(name: string, text: string): ReturnType<typeof analyzeWithLanguageAdapters> {
  const fileIndex = Object.assign(new Set([name]), { readingOf: () => Promise.resolve({ text, encoding: "utf-8" }) }) as unknown as WorkspaceFileIndex;
  return analyzeWithLanguageAdapters({ absolutePath: `/w/${name}`, workspaceRoot: "/w", fileIndex });
}

describe("the reader of plain-text documents", () => {
  it("says what the file is in its own first words, and gives it no symbols and no links", async () => {
    const said = async (name: string, text: string): Promise<string | undefined> => {
      const result = await read(name, text);
      expect(result?.symbols, name).toEqual([]);
      expect(result?.dependencies, name).toEqual([]);
      return result?.description;
    };
    expect(await said("LICENSE", "\n                  Apache License\n           Version 2.0, January 2004\n        http://www.apache.org/licenses/\n\n   TERMS AND CONDITIONS\n")).toBe("Apache License Version 2.0, January 2004");
    expect(await said("LICENSE-MIT", "MIT License\r\n\r\nCopyright (c) 2026 Nobody\r\n")).toBe("MIT License");
    expect(await said("README", "Kettle\n======\n\nKettle boils water,\nand only water. See [it](src/kettle.c).\n")).toBe("Kettle boils water, and only water. See [it](src/kettle.c).");
    expect(await said("README.txt", "README\n\nBoils water.\n")).toBe("Boils water.");
    expect(await said("AUTHORS", "# Authors ordered by first contribution.\nNobody <nobody@example.com>\nSomebody <somebody@example.com>\n")).toBe("Authors ordered by first contribution.");
    expect(await said("CONTRIBUTING", "=========\nContributing\n=========\n")).toBe("Contributing");
    expect(await said("NOTICE", "\n\n----\n")).toBeUndefined();
  });

  it("keeps the beginning of a file that is one paragraph from end to end", async () => {
    const description = (await read("CHANGELOG", "A change like any other.\n".repeat(5_000)))?.description;
    expect(description?.length).toBeLessThan(700);
    expect(description?.endsWith("any other.")).toBe(true);
  });

  it("reads a file by its name alone, and no file whose name only begins so", async () => {
    expect(await read("license.ts.txt", "MIT License\n")).toBeNull();
    expect(await read("LICENSES", "MIT License\n")).toBeNull();
  });
});
