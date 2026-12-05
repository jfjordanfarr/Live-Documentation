import { describe, expect, it } from "vitest";

import {
  detectDuplicateTreeCopies,
  estimateScanMemoryBytes,
  evaluateLargeFolderWarning,
  formatMemorySize,
  readBrowserHeapLimit
} from "./large-folder-warning";

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

/** Generates a realistic nested source tree under `prefix` with `count` `.cs` files across 4 subdirectories. */
function makeTree(prefix: string, count: number, ext = ".cs"): string[] {
  const subdirs = ["Server/Code", "Web/Controls", "Providers/Mail", "Core/Models"];
  const files: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const sub = subdirs[i % subdirs.length];
    files.push(`${prefix}/${sub}/Item${i}${ext}`);
  }
  return files;
}

describe("large-folder warning and repeated-copy detection", () => {
  it("stays quiet on small and ordinary single-copy repositories", () => {
    const small = makeTree("src", 80, ".ts");
    expect(
      evaluateLargeFolderWarning({
        keptFiles: small,
        ended: true,
        ignoreCase: true,
        heapLimitBytes: 3.8 * GIB,
        readableBytes: 400_000
      })
    ).toBeNull();

    // Ordinary large repository like DNN Platform (~6,800 readable, ~10,900 kept) on a 3.8 GB tab stays quiet.
    const ordinary = [...makeTree("Platform", 6800, ".cs"), ...makeTree("Assets", 4100, ".png")];
    expect(
      evaluateLargeFolderWarning({
        keptFiles: ordinary,
        ended: true,
        ignoreCase: true,
        heapLimitBytes: 3.8 * GIB,
        readableBytes: 60 * MIB
      })
    ).toBeNull();
    expect(
      evaluateLargeFolderWarning({
        keptFiles: ordinary,
        ended: true,
        ignoreCase: true,
        heapLimitBytes: null,
        readableBytes: 60 * MIB
      })
    ).toBeNull();
  });

  it("does not mistake flat sibling folders, language mirrors, or tiny copies for full tree copies", () => {
    // Flat folders (0 subdirectories) with identical file names — like Entities vs BLL or DB providers.
    const flatSiblings = [
      ...Array.from({ length: 300 }, (_, i) => `Data.MSSQL/Repo${i}.cs`),
      ...Array.from({ length: 300 }, (_, i) => `Data.MySql/Repo${i}.cs`),
      ...Array.from({ length: 300 }, (_, i) => `Data.SQLite/Repo${i}.cs`)
    ];
    expect(detectDuplicateTreeCopies(flatSiblings)).toEqual([]);

    // Language mirrors (CS/*.cs vs VB/*.vb) have different extensions, so relative paths never match.
    const languageMirrors = [...makeTree("Samples/CS", 600, ".cs"), ...makeTree("Samples/VB", 600, ".vb")];
    expect(detectDuplicateTreeCopies(languageMirrors)).toEqual([]);

    // Folders that only share identical media assets (.png) and have distinct source files are not duplicate codebases.
    const sharedIcons = [
      ...makeTree("ThemeA", 300, ".png"),
      ...makeTree("ThemeA/CodeA", 200, ".cs"),
      ...makeTree("ThemeB", 300, ".png"),
      ...makeTree("ThemeB/CodeB", 200, ".cs")
    ];
    expect(detectDuplicateTreeCopies(sharedIcons)).toEqual([]);

    // Small duplicated vendored tree representing < 25% of a larger repo is ignored.
    const mostlyUnique = [
      ...makeTree("App", 4000, ".cs"),
      ...makeTree("Vendor/CopyA", 220, ".js"),
      ...makeTree("Vendor/CopyB", 220, ".js")
    ];
    expect(detectDuplicateTreeCopies(mostlyUnique)).toEqual([]);
  });

  it("detects multi-branch SVN/TFS exports, proposes keeping Trunk, and removes the warning once trimmed", () => {
    const trunk = makeTree("WebsitePanel/Trunk", 2800, ".cs");
    const branches = [
      ...makeTree("WebsitePanel/Branches/1.0", 2800, ".cs"),
      ...makeTree("WebsitePanel/Branches/1.2.0", 2800, ".cs"),
      ...makeTree("WebsitePanel/Releases/1.0", 2750, ".cs"),
      ...makeTree("WebsitePanel/Releases/1.1", 2780, ".cs")
    ];
    const all = [...trunk, ...branches];

    const warning = evaluateLargeFolderWarning({
      keptFiles: all,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: 3.76 * GIB,
      readableBytes: 120 * MIB
    });

    expect(warning).not.toBeNull();
    expect(warning!.severity).toBe("caution");
    expect(warning!.copies?.keep).toBe("WebsitePanel/Trunk");
    expect(warning!.copies?.leaveOut).toEqual([
      "WebsitePanel/Branches/1.0",
      "WebsitePanel/Branches/1.2.0",
      "WebsitePanel/Releases/1.0",
      "WebsitePanel/Releases/1.1"
    ]);
    expect(warning!.keepOneLabel).toBe("Keep one copy: WebsitePanel/Trunk");
    // Must never contradict itself by claiming it needs more memory than 3.8 GB when estimating ~760 MB.
    expect(warning!.message).not.toContain("more than");
    expect(warning!.message).not.toContain("run out of memory");
    expect(warning!.message).toContain("4 other copies of WebsitePanel/Trunk");
    expect(warning!.message).toContain("3.8 GB");

    // After keeping only Trunk, the warning disappears completely.
    const afterKeepOne = evaluateLargeFolderWarning({
      keptFiles: trunk,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: 3.76 * GIB,
      readableBytes: 24 * MIB
    });
    expect(afterKeepOne).toBeNull();
  });

  it("prefers true multi-copy roots over accidental Branches/Releases container overlap when version names match", () => {
    const all = [
      ...makeTree("App/Trunk", 1400, ".cs"),
      ...makeTree("App/Branches/1.0", 1400, ".cs"),
      ...makeTree("App/Branches/2.0", 1400, ".cs"),
      ...makeTree("App/Releases/1.0", 1400, ".cs")
    ];
    const clusters = detectDuplicateTreeCopies(all);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].keep).toBe("App/Trunk");
    expect(clusters[0].leaveOut).toEqual(["App/Branches/1.0", "App/Branches/2.0", "App/Releases/1.0"]);
  });

  it("chooses the latest natural version when no Trunk/Main copy exists", () => {
    const copies = [
      ...makeTree("Releases/1.0", 3000, ".cs"),
      ...makeTree("Releases/2.0", 3000, ".cs"),
      ...makeTree("Releases/10.0", 3000, ".cs")
    ];
    const clusters = detectDuplicateTreeCopies(copies);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].keep).toBe("Releases/10.0");
    expect(clusters[0].leaveOut).toEqual(["Releases/1.0", "Releases/2.0"]);
  });

  it("uses high-risk wording only when estimated memory is genuinely near or past the tab limit", () => {
    const large = makeTree("Monolith", 32_000, ".cs");
    const est = estimateScanMemoryBytes(32_000, 32_000);
    expect(est).toBeGreaterThan(1.4 * GIB);

    // Against a 3.8 GB tab limit (~41%): calm large-folder warning, never self-contradictory.
    const onLargeTab = evaluateLargeFolderWarning({
      keptFiles: large,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: 3.8 * GIB,
      readableBytes: null
    });
    expect(onLargeTab?.severity).toBe("caution");
    expect(onLargeTab?.copies).toBeNull();
    expect(onLargeTab?.keepOneLabel).toBeNull();
    expect(onLargeTab?.message).toContain("Large folder for a browser tab");
    expect(onLargeTab?.message).not.toContain("run out of memory");

    // Against a 1.8 GB weak tab limit (~87%): honestly warns it may run out of memory.
    const onTightTab = evaluateLargeFolderWarning({
      keptFiles: large,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: 1.8 * GIB,
      readableBytes: null
    });
    expect(onTightTab?.severity).toBe("high");
    expect(onTightTab?.message).toContain("May run out of memory");
    expect(onTightTab?.message).toContain("against this tab's 1.8 GB limit");

    // Against a 1.2 GB tab limit (>100%): honestly says "more than this tab's 1.2 GB limit".
    const overTab = evaluateLargeFolderWarning({
      keptFiles: large,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: 1.2 * GIB,
      readableBytes: null
    });
    expect(overTab?.severity).toBe("high");
    expect(overTab?.message).toContain("more than this tab's 1.2 GB limit");
  });

  it("never invents a browser RAM ceiling when jsHeapSizeLimit is unavailable (non-Chromium)", () => {
    const large = makeTree("Monolith", 15_000, ".cs");
    const withBytes = evaluateLargeFolderWarning({
      keptFiles: large,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: null,
      readableBytes: 92 * MIB
    });
    expect(withBytes).not.toBeNull();
    expect(withBytes!.heapLimitBytes).toBeNull();
    expect(withBytes!.message).toContain("15,000 files to read");
    expect(withBytes!.message).toContain("92 MB of text");
    expect(withBytes!.message).not.toContain("limit");
    expect(withBytes!.message).not.toContain("tab's");

    const withoutBytes = evaluateLargeFolderWarning({
      keptFiles: large,
      ended: true,
      ignoreCase: true,
      heapLimitBytes: null,
      readableBytes: null
    });
    expect(withoutBytes!.message).toContain("15,000 files to read");
    expect(withoutBytes!.message).not.toContain("MB of text");
    expect(withoutBytes!.message).not.toContain("limit");
  });

  it("defers copy detection while the folder walk is still going, while still warning on huge scale", () => {
    const copies = [...makeTree("Project/Trunk", 7000, ".cs"), ...makeTree("Project/Branches/v1", 7000, ".cs")];
    const partial = evaluateLargeFolderWarning({
      keptFiles: copies,
      ended: false,
      ignoreCase: true,
      heapLimitBytes: 3.8 * GIB,
      readableBytes: null
    });
    expect(partial).not.toBeNull();
    expect(partial!.copies).toBeNull();
    expect(partial!.keepOneLabel).toBeNull();
  });

  it("formats sizes cleanly and reads browser heap limit safely", () => {
    expect(formatMemorySize(512 * MIB)).toBe("512 MB");
    expect(formatMemorySize(1.64 * GIB)).toBe("1.6 GB");
    expect(readBrowserHeapLimit({} as Performance)).toBeNull();
    expect(readBrowserHeapLimit({ memory: { jsHeapSizeLimit: 0 } } as unknown as Performance)).toBeNull();
    expect(readBrowserHeapLimit({ memory: { jsHeapSizeLimit: 4_043_309_056 } } as unknown as Performance)).toBe(4_043_309_056);
  });
});
