import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { dropSafeTempRoot, resolveDropSafeTempRoot } from "../oracle/fixture";
import type { CorpusResult } from "../real-repositories/table";
import { incompleteExpectedLegs } from "./compare";
import { copySample, LONG_PATH_LENGTH, withCrlf } from "./copies";
import { compareDigests, say, type DigestFile } from "./digests";
import { corpusClean, corpusLine } from "./real-verdict";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const text = (data: Uint8Array): string => new TextDecoder().decode(data);

describe("withCrlf, as git checks out a text file with core.autocrlf=true", () => {
  it("makes every lone line feed CRLF and leaves CRLF and a lone CR as they are", () => {
    expect(text(withCrlf(bytes("a\nb\r\nc\rd\n")))).toBe("a\r\nb\r\nc\rd\r\n");
    expect(text(withCrlf(bytes("\nfirst")))).toBe("\r\nfirst");
  });

  it("leaves a file with a zero byte in its first 8,000 bytes alone, as git leaves a binary", () => {
    const binary = new Uint8Array([0x89, 0x50, 0x00, 0x0a, 0x41, 0x0a]);
    expect(withCrlf(binary)).toBe(binary);
    const lateZero = new Uint8Array(8_100).fill(0x0a);
    lateZero[8_050] = 0;
    expect(withCrlf(lateZero).length).toBe(8_100 + 8_099);
  });

  it("returns the same bytes when there is no lone line feed", () => {
    const already = bytes("a\r\nb");
    expect(withCrlf(already)).toBe(already);
  });
});

describe("copySample", () => {
  const made: Array<() => void> = [];
  afterEach(() => {
    for (const remove of made.splice(0)) remove();
  });

  function sample(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "windows-proof-sample-"));
    made.push(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.mkdirSync(path.join(root, "src"));
    fs.mkdirSync(path.join(root, "bin"));
    fs.mkdirSync(path.join(root, "expected"));
    fs.writeFileSync(path.join(root, "src", "a.cs"), "class A\n{\n}\n");
    fs.writeFileSync(path.join(root, "logo.png"), new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x0a]));
    fs.writeFileSync(path.join(root, "bin", "built.dll"), "x\n");
    fs.writeFileSync(path.join(root, "expected", "facts.json"), "{}\n");
    return root;
  }

  it("copies as checked out, leaving build output and the expected folder behind", () => {
    const copy = copySample(sample(), "lf");
    made.push(copy.remove);
    expect(fs.readFileSync(path.join(copy.folder, "src", "a.cs"), "utf8")).toBe("class A\n{\n}\n");
    expect(fs.existsSync(path.join(copy.folder, "bin"))).toBe(false);
    expect(fs.existsSync(path.join(copy.folder, "expected"))).toBe(false);
    expect(copy.converted).toBe(0);
  });

  it("makes text files CRLF and keeps a picture's bytes", () => {
    const root = sample();
    const copy = copySample(root, "crlf");
    made.push(copy.remove);
    expect(fs.readFileSync(path.join(copy.folder, "src", "a.cs"), "utf8")).toBe("class A\r\n{\r\n}\r\n");
    expect(Buffer.compare(fs.readFileSync(path.join(copy.folder, "logo.png")), fs.readFileSync(path.join(root, "logo.png")))).toBe(0);
    expect(copy.converted).toBe(1);
  });

  it("puts the long copy past Windows' 260 characters, under names with spaces, and removes all of it", () => {
    const copy = copySample(sample(), "long");
    expect(copy.folder.length).toBeGreaterThanOrEqual(LONG_PATH_LENGTH);
    expect(path.relative(dropSafeTempRoot(), copy.folder)).toContain(" ");
    expect(fs.readFileSync(path.join(copy.folder, "src", "a.cs"), "utf8")).toBe("class A\n{\n}\n");
    copy.remove();
    expect(fs.existsSync(copy.folder)).toBe(false);
  });
});

describe("resolveDropSafeTempRoot", () => {
  it("keeps os.tmpdir unchanged on POSIX", () => {
    expect(resolveDropSafeTempRoot({ platform: "linux", tmpdir: "/tmp", homedir: "/home/alice", env: { RUNNER_TEMP: "/runner/tmp" } })).toBe("/tmp");
    expect(resolveDropSafeTempRoot({ platform: "darwin", tmpdir: "/var/folders/x", homedir: "/Users/alice", env: {} })).toBe("/var/folders/x");
  });

  it("moves Windows browser drop copies out of AppData\\Local\\Temp so Edge's File System Access blocklist does not stall drops", () => {
    const appDataTmp = "C:\\Users\\runneradmin\\AppData\\Local\\Temp";
    const env = {
      LOCALAPPDATA: "C:\\Users\\runneradmin\\AppData\\Local",
      APPDATA: "C:\\Users\\runneradmin\\AppData\\Roaming"
    };
    expect(resolveDropSafeTempRoot({
      platform: "win32",
      tmpdir: appDataTmp,
      homedir: "C:\\Users\\runneradmin",
      env: { ...env, RUNNER_TEMP: "D:\\a\\_temp" }
    })).toBe("D:\\a\\_temp");

    expect(resolveDropSafeTempRoot({
      platform: "win32",
      tmpdir: appDataTmp,
      homedir: "C:\\Users\\alice",
      env
    })).toBe("C:\\Users\\alice\\live-documentation-tmp");

    // Respects a Windows TEMP already placed outside AppData, and rejects a RUNNER_TEMP placed inside AppData.
    expect(resolveDropSafeTempRoot({
      platform: "win32",
      tmpdir: "D:\\Temp",
      homedir: "C:\\Users\\alice",
      env
    })).toBe("D:\\Temp");

    expect(resolveDropSafeTempRoot({
      platform: "win32",
      tmpdir: appDataTmp,
      homedir: "C:\\Users\\alice",
      env: { ...env, RUNNER_TEMP: "C:\\Users\\alice\\AppData\\Local\\RunnerTemp" }
    })).toBe("C:\\Users\\alice\\live-documentation-tmp");
  });
});

describe("compareDigests", () => {
  const leg = (kind: "node" | "page", label: string, digests: Record<string, string>): DigestFile => ({ format: 1, kind, label, digests });

  it("holds a folder's digests to the others of its kind only", () => {
    const result = compareDigests([
      leg("node", "node on linux", { a: "1", b: "2", c: "3" }),
      leg("node", "node on win32", { a: "1", b: "9" }),
      // The page writes another head than the command line, so its digest of a is held only to other pages'.
      leg("page", "page in chromium on linux", { a: "7" }),
      leg("page", "page in msedge on win32", { a: "7" })
    ]);
    expect(result.agreed).toEqual([
      { kind: "node", name: "a", labels: ["node on linux", "node on win32"] },
      { kind: "page", name: "a", labels: ["page in chromium on linux", "page in msedge on win32"] }
    ]);
    expect(result.disagreed).toEqual([{ kind: "node", name: "b", by: { "node on linux": "2", "node on win32": "9" } }]);
    expect(result.alone).toEqual([{ kind: "node", name: "c", label: "node on linux" }]);
  });
});

describe("incompleteExpectedLegs", () => {
  const leg = (kind: "node" | "page", label: string, digests: Record<string, string>): DigestFile => ({ format: 1, kind, label, digests });

  it("flags an expected page leg that omitted dropped or remaining sample digests (the run 47468348490 failure shape)", () => {
    const files = [
      leg("page", "page in chromium on linux", {
        "csharp/estate": "a1",
        "csharp/estate (dropped)": "a2",
        "typescript/tidepool": "b1",
        "typescript/tidepool (dropped)": "b2"
      }),
      leg("page", "page in chromium on win32", {
        "csharp/estate": "a1",
        "typescript/tidepool": "b1"
      }),
      leg("page", "page in msedge on win32", {
        "csharp/estate": "a1"
      })
    ];
    expect(
      incompleteExpectedLegs(files, [
        "page in chromium on linux",
        "page in chromium on win32",
        "page in msedge on win32"
      ])
    ).toEqual([
      {
        kind: "page",
        label: "page in chromium on win32",
        missing: ["csharp/estate (dropped)", "typescript/tidepool (dropped)"]
      },
      {
        kind: "page",
        label: "page in msedge on win32",
        missing: ["csharp/estate (dropped)", "typescript/tidepool", "typescript/tidepool (dropped)"]
      }
    ]);
  });

  it("returns empty when all expected legs cover every committed sample folder, ignoring missing external real/ repos", () => {
    const files = [
      leg("node", "node on linux", { "csharp/estate": "1", "real/dnn-platform": "2" }),
      leg("node", "node on win32", { "csharp/estate": "1" }),
      leg("page", "page in chromium on linux", { "csharp/estate": "a", "csharp/estate (dropped)": "b" }),
      leg("page", "page in msedge on win32", { "csharp/estate": "a", "csharp/estate (dropped)": "b" })
    ];
    expect(
      incompleteExpectedLegs(files, [
        "node on linux",
        "node on win32",
        "page in chromium on linux",
        "page in msedge on win32"
      ])
    ).toEqual([]);
  });

  it("does not complain when no --expect legs were requested (partial local comparison)", () => {
    const files = [
      leg("page", "page in chromium on linux", { "csharp/estate": "a", "csharp/estate (dropped)": "b" }),
      leg("page", "page in msedge on win32", { "csharp/estate": "a" })
    ];
    expect(incompleteExpectedLegs(files, [])).toEqual([]);
  });
});

describe("say", () => {
  it("writes an annotation in a GitHub run, its title and message escaped as GitHub's toolkit escapes them", () => {
    const logged: string[] = [];
    const original = console.log;
    console.log = (line: string) => logged.push(line);
    try {
      say("error", "Page: on win32, 1", "50% done\nnext", { GITHUB_ACTIONS: "true" });
      say("notice", "Plain", "said", {});
    } finally {
      console.log = original;
    }
    expect(logged).toEqual(["::error title=Page%3A on win32%2C 1::50%25 done%0Anext", "Plain: said"]);
  });
});

describe("corpusClean and corpusLine", () => {
  function baseCorpus(overrides: Partial<CorpusResult> = {}): CorpusResult {
    return {
      name: "sample",
      url: "https://example.org/sample",
      commit: "0123456789abcdef0123456789abcdef01234567",
      licence: "MIT",
      standsFor: "test",
      fetch: { fromCache: true, seconds: 0.1 },
      ending: "finished",
      wallSeconds: 10,
      mapped: 5,
      couldNotMap: [],
      couldNotRead: [],
      unsupportedKinds: [],
      notices: [],
      warnings: [],
      kinds: [],
      ...overrides
    };
  }

  it("shares strictFindings truth: rejects non-finished scans, broken true lines, drawn false lines, out-of-date expectations, and corpus mutations", () => {
    expect(corpusClean(baseCorpus())).toBe(true);
    expect(corpusClean(baseCorpus({ ending: "out-of-heap" }))).toBe(false);
    expect(corpusClean(baseCorpus({ leftInCorpus: { count: 1, first: ["leaked.txt"] } }))).toBe(false);
    expect(corpusClean(baseCorpus({
      lines: { lines: 1, held: 0, falseDrawn: 0, falseLines: [], falseUndrawn: 0, expectedMissing: 0, outOfDate: [], broken: [{ from: "a.cs", to: "b.cs", at: "a.cs:1" }] }
    }))).toBe(false);
    expect(corpusClean(baseCorpus({
      lines: { lines: 1, held: 0, falseDrawn: 1, falseLines: [{ from: "a.sql", to: "b.sql", at: "a.sql:1" }], falseUndrawn: 0, expectedMissing: 0, outOfDate: [], broken: [] }
    }))).toBe(false);
    expect(corpusClean(baseCorpus({
      lines: { lines: 1, held: 0, falseDrawn: 0, falseLines: [], falseUndrawn: 0, expectedMissing: 0, outOfDate: [{ from: "a.cs", to: "b.sql", truth: "expected" }], broken: [] }
    }))).toBe(false);
  });

  it("reports line oracle failures in corpusLine", () => {
    const line = corpusLine(baseCorpus({
      lines: { lines: 2, held: 0, falseDrawn: 1, falseLines: [{ from: "a.sql", to: "b.sql", at: "a.sql:1" }], falseUndrawn: 0, expectedMissing: 0, outOfDate: [], broken: [{ from: "a.cs", to: "b.cs", at: "a.cs:1" }] }
    }));
    expect(line).toContain("1 true lines lost");
    expect(line).toContain("1 false lines drawn");
  });
});
