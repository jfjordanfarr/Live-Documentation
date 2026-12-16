import { describe, expect, it } from "vitest";

import { displayDirectoryName, rootDisplayName, sanitizeFolderLabel, shortDirectoryName } from "./root-name";

describe("rootDisplayName and folder label sanitization", () => {
  it("prefers embedded scan metadata folderName, then single folder, then bundle folderName, then board title, then dot", () => {
    expect(rootDisplayName({ folderName: "Repo" }, { folderName: "LocalFolder" })).toBe("LocalFolder");
    expect(rootDisplayName({ folderName: "Repo" }, { folders: ["OnlyFolder"] })).toBe("OnlyFolder");
    expect(rootDisplayName({ folderName: "Live-Documentation" })).toBe("Live-Documentation");
    expect(rootDisplayName({ board: { text: "# Payment Estate\n\n## Portal\n" } })).toBe("Payment Estate");
    expect(rootDisplayName({})).toBe(".");
    expect(rootDisplayName()).toBe(".");
  });

  it("strips machine paths, slashes, traversal dots, control bytes, and Unicode bidi overrides", () => {
    expect(sanitizeFolderLabel("/home/alice/work/My-App/")).toBe("My-App");
    expect(sanitizeFolderLabel("C:\\Users\\bob\\Repos\\Orders")).toBe("Orders");
    expect(sanitizeFolderLabel("foo\u0007\u202ebar\n")).toBe("foobar");
    expect(sanitizeFolderLabel("../../")).toBe("");
    expect(rootDisplayName({ folderName: "///.." })).toBe(".");
  });

  it("replaces empty directory paths with the sanitized root name without altering subdirectories", () => {
    expect(displayDirectoryName("", "Live-Documentation")).toBe("Live-Documentation");
    expect(displayDirectoryName("packages/explorer", "Live-Documentation")).toBe("packages/explorer");
    expect(shortDirectoryName("", "Live-Documentation")).toBe("Live-Documentation");
    expect(shortDirectoryName("packages/explorer/", "Live-Documentation")).toBe("explorer");
  });
});
