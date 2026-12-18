/**
 * What every Live Docs command shares at its edge, held to what a person on
 * Windows meets first: a configuration saved by Windows PowerShell 5.1, which
 * writes UTF-8 with a byte-order mark (`Set-Content -Encoding UTF8`) and
 * UTF-16 with `>` and `Out-File`, after the cold run of 2026-11-19 found every
 * command stopping on such a file.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { defaultOutputFile } from "./build-scanner";
import {
  formatHelpCommand,
  getCommandInvocation,
  invocationFolder,
  isBundledCli,
  isDirectEntry,
  nearestConfiguredFolder,
  packageVersion,
  readConfiguration,
  setCommandInvocation
} from "./cli";
import { defaultOutputDir } from "./visualize-static";

const folders: string[] = [];

afterAll(() => {
  for (const folder of folders.splice(0)) {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

function workspaceWith(bytes: Uint8Array): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "cli-config-"));
  folders.push(folder);
  fs.writeFileSync(path.join(folder, ".live-documentation.config.json"), bytes);
  return folder;
}

const TEXT = `{ "root": "docs", "exclude": ["Vendor/**", "Ünïcode/**"] }\r\n`;
const EXPECTED = { root: "docs", exclude: ["Vendor/**", "Ünïcode/**"] };

/** The text in UTF-16, little- or big-endian, after its mark, as Windows PowerShell 5.1's `Out-File` writes it. */
function utf16(text: string, endian: "le" | "be"): Uint8Array {
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
  return endian === "le" ? le : Buffer.from(le).swap16();
}

describe("readConfiguration", () => {
  it("reads a configuration saved as UTF-8 without a mark", async () => {
    expect(await readConfiguration(workspaceWith(Buffer.from(TEXT, "utf8")), undefined)).toEqual(EXPECTED);
  });

  it("reads a configuration saved as UTF-8 with a byte-order mark", async () => {
    expect(await readConfiguration(workspaceWith(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(TEXT, "utf8")])), undefined)).toEqual(EXPECTED);
  });

  it("reads a configuration saved as UTF-16, little-endian or big-endian, by its mark", async () => {
    expect(await readConfiguration(workspaceWith(utf16(TEXT, "le")), undefined)).toEqual(EXPECTED);
    expect(await readConfiguration(workspaceWith(utf16(TEXT, "be")), undefined)).toEqual(EXPECTED);
  });

  it("reads the file --config names, saved with a mark, the same way", async () => {
    const folder = workspaceWith(Buffer.from("{}", "utf8"));
    const given = path.join(folder, "other.json");
    fs.writeFileSync(given, utf16(TEXT, "le"));
    expect(await readConfiguration(folder, given)).toEqual(EXPECTED);
  });

  it("leaves the defaults when the workspace has none, and names the file it cannot read", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "cli-config-"));
    folders.push(folder);
    expect(await readConfiguration(folder, undefined)).toEqual({});
    fs.writeFileSync(path.join(folder, ".live-documentation.config.json"), "{ root: ", "utf8");
    await expect(readConfiguration(folder, undefined)).rejects.toThrow(`cannot read the configuration at ${path.join(folder, ".live-documentation.config.json")}`);
  });
});

/**
 * `npm run` starts a script in this checkout's folder wherever the person
 * stands, and says where they stood in `INIT_CWD`; the cold run of 2026-11-19
 * found every `--help` calling that checkout "the current directory".
 */
describe("invocationFolder", () => {
  const checkout = path.resolve("/tools/Live-Documentation");
  const script = path.join(checkout, "scripts", "live-documentation", "generate.ts");
  const stoodIn = path.resolve("/work/MyRepo");
  const ranByNpm = { INIT_CWD: stoodIn, npm_lifecycle_script: "tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/generate.ts" };

  it("is where the person stood when npm ran this very script", () => {
    expect(invocationFolder(ranByNpm, checkout, script)).toBe(stoodIn);
  });

  it("is the working directory of a process npm did not start, though it inherits npm's variables", () => {
    // Another script npm ran, as a test runner or the pipeline, starting this one as a process of its own in a folder of its choosing.
    const elsewhere = path.resolve("/tmp/fixture");
    expect(invocationFolder({ ...ranByNpm, npm_lifecycle_script: "vitest run --project integration" }, elsewhere, script)).toBe(elsewhere);
    expect(invocationFolder({ ...ranByNpm, npm_lifecycle_script: "tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/run-all.ts" }, elsewhere, script)).toBe(elsewhere);
  });

  it("is the working directory outside npm", () => {
    expect(invocationFolder({}, stoodIn, script)).toBe(stoodIn);
    expect(invocationFolder({ INIT_CWD: checkout }, stoodIn, script)).toBe(stoodIn);
  });

  it("matches Windows drive letters, casing, slashes, extended-length prefixes, quoted paths, and file URLs", () => {
    const winCheckout = "D:\\a\\Live-Documentation\\Live-Documentation";
    const winStoodIn = "C:\\Users\\runneradmin\\AppData\\Local\\Temp\\mine";
    const winNpm = { INIT_CWD: winStoodIn, npm_lifecycle_script: "tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/generate.ts" };

    expect(invocationFolder(winNpm, winCheckout, "D:\\a\\Live-Documentation\\Live-Documentation\\scripts\\live-documentation\\generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(winNpm, winCheckout, "d:\\a\\live-documentation\\live-documentation\\scripts\\live-documentation\\generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(winNpm, winCheckout, "D:/a/Live-Documentation/Live-Documentation/scripts/live-documentation/generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(winNpm, winCheckout, "\\\\?\\D:\\a\\Live-Documentation\\Live-Documentation\\scripts\\live-documentation\\generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(winNpm, winCheckout, "file:///D:/a/Live-Documentation/Live-Documentation/scripts/live-documentation/generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(winNpm, winCheckout, "scripts/live-documentation/generate.ts")).toBe(winStoodIn);
    expect(invocationFolder(
      { init_cwd: winStoodIn, NPM_LIFECYCLE_SCRIPT: 'tsx --tsconfig ./tsconfig.base.json "my scripts/live-documentation/generate.ts"' },
      winCheckout,
      "D:\\a\\Live-Documentation\\Live-Documentation\\my scripts\\live-documentation\\generate.ts"
    )).toBe(winStoodIn);
    // An unrelated npm script inherited by a child process still uses its own working directory on Windows.
    expect(invocationFolder(
      { INIT_CWD: winStoodIn, npm_lifecycle_script: "vitest run --project integration" },
      winCheckout,
      "D:\\a\\Live-Documentation\\Live-Documentation\\scripts\\live-documentation\\generate.ts"
    )).toBe(winCheckout);
  });

  it("matches when the working directory reaches the same script through a symlink", () => {
    if (process.platform === "win32") return;
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "cli-invocation-"));
    folders.push(base);
    const real = path.join(base, "real");
    const link = path.join(base, "link");
    const target = path.join(real, "scripts", "live-documentation", "generate.ts");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, "", "utf8");
    fs.symlinkSync(real, link);
    expect(invocationFolder(
      { INIT_CWD: stoodIn, npm_lifecycle_script: "tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/generate.ts" },
      link,
      target
    )).toBe(stoodIn);
  });
});

/**
 * The workspace when none is named: the nearest folder at or above where the
 * command was run that holds a configuration, as git finds a repository, so
 * that a shell that has drifted into a subfolder still maps the repository
 * (the root's ruling of 2026-11-19).
 */
describe("nearestConfiguredFolder", () => {
  it("is the folder itself, or the nearest above it, that holds a .live-documentation.config.json", () => {
    const repository = workspaceWith(Buffer.from("{}", "utf8"));
    const deep = path.join(repository, "src", "deep");
    fs.mkdirSync(deep, { recursive: true });
    expect(nearestConfiguredFolder(repository)).toBe(repository);
    expect(nearestConfiguredFolder(deep)).toBe(repository);
    // A nested repository with its own configuration is its own workspace.
    const nested = path.join(repository, "src");
    fs.writeFileSync(path.join(nested, ".live-documentation.config.json"), "{}", "utf8");
    expect(nearestConfiguredFolder(deep)).toBe(nested);
  });

  it("is nothing when no folder up to the root holds one, and a folder of that name is not one", () => {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), "cli-bare-"));
    folders.push(bare);
    fs.mkdirSync(path.join(bare, "sub", ".live-documentation.config.json"), { recursive: true });
    expect(nearestConfiguredFolder(path.join(bare, "sub"))).toBeUndefined();
  });
});

describe("standalone CLI helpers", () => {
  it("resolves workspace package versions via Node module resolution", async () => {
    expect(await packageVersion("engine")).toMatch(/^\d+\.\d+\.\d+/u);
    expect(await packageVersion("generator")).toMatch(/^\d+\.\d+\.\d+/u);
  });

  it("identifies direct script entry without firing when bundled into live-documentation.cjs or imported by tests", () => {
    expect(isBundledCli()).toBe(false);
    expect(isDirectEntry("lint.ts", "/repo/scripts/live-documentation/lint.ts")).toBe(true);
    expect(isDirectEntry("lint.ts", "file:///repo/scripts/live-documentation/lint.ts")).toBe(true);
    expect(isDirectEntry("lint.ts", "/repo/dist/cli/live-documentation.cjs")).toBe(false);
    expect(isDirectEntry("lint.ts", "/usr/local/bin/live-documentation")).toBe(false);
    expect(isDirectEntry("lint.ts", "/repo/node_modules/vitest/dist/workers/forks.js")).toBe(false);
    expect(isDirectEntry("lint.ts", undefined)).toBe(false);
  });

  it("resolves default pack and scanner output paths from the invocation folder rather than __dirname", () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "cli-out-"));
    folders.push(outside);
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(outside);
    try {
      expect(defaultOutputDir()).toBe(path.join(outside, "dist", "explorer"));
      expect(defaultOutputFile()).toBe(path.join(outside, "dist", "scanner", "live-documentation-scanner.html"));
    } finally {
      cwdSpy.mockRestore();
    }
  });

  it("formats --help hints according to whether a standalone invocation is active", () => {
    try {
      setCommandInvocation(null);
      expect(getCommandInvocation()).toBeNull();
      expect(formatHelpCommand("live-documentation:lint")).toBe("npm run live-documentation:lint -- --help");

      setCommandInvocation("live-documentation scan lint");
      expect(getCommandInvocation()).toBe("live-documentation scan lint");
      expect(formatHelpCommand("live-documentation:lint")).toBe("live-documentation scan lint --help");
    } finally {
      setCommandInvocation(null);
    }
  });
});
