/**
 * CLI security boundary tests for `inspect --view`: hostile inputs, terminal-escape safety,
 * single-line absent-name formatting, lossless `--json` output, retired settings, and exit codes.
 */
import { compressToEncodedURIComponent } from "lz-string";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { MAX_ADDRESS_LENGTH } from "@live-documentation/engine/live-docs/address";
import { emptyGitConfigFile } from "@live-documentation/engine/live-docs/history/git";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { readScan } from "@live-documentation/stored-form";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const INSPECT = path.join(REPOSITORY, "scripts", "live-documentation", "inspect.ts");
const CONFIG = normalizeLiveDocumentationConfig();
const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };

const LZ_URI_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";

// Any byte below 0x20 except line feed (\n), DEL/C1 controls (0x7f-0x9f), line/paragraph separators, or bidi controls.
// eslint-disable-next-line no-control-regex
const UNSAFE_TERMINAL_OUTPUT = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;

function packRaw(json: string): string {
  return compressToEncodedURIComponent(json);
}

function packJson(value: unknown): string {
  return packRaw(JSON.stringify(value));
}

/** Builds a compact valid `lz-string` inflation bomb naming `(steps + 1) * (steps + 2) / 2` `'a'` characters. */
function makeRepeatedABomb(steps: number): string {
  const out: string[] = [];
  let bits = 0;
  let count = 0;
  const pushBit = (bit: number): void => {
    bits = (bits << 1) | bit;
    count += 1;
    if (count === 6) {
      out.push(LZ_URI_ALPHABET[bits]);
      bits = 0;
      count = 0;
    }
  };
  const writeBits = (value: number, width: number): void => {
    for (let i = 0; i < width; i += 1) {
      pushBit((value >>> i) & 1);
    }
  };

  writeBits(0, 2);
  writeBits(97, 8);

  let nextCode = 4;
  let enlargeIn = 4;
  let bitCount = 3;
  for (let i = 0; i < steps; i += 1) {
    writeBits(nextCode, bitCount);
    nextCode += 1;
    enlargeIn -= 1;
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
  }
  writeBits(2, bitCount);
  if (count > 0) out.push(LZ_URI_ALPHABET[bits << (6 - count)]);
  return out.join("");
}

function runInspect(args: string[], cwd: string): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, INSPECT, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyGitConfigFile() }
  });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function differentTag(tag: string): string {
  const first = tag[0] === "0" ? "f" : "0";
  return `${first}${tag.slice(1)}`;
}

describe("inspect --view hostile input and terminal safety", () => {
  let workspace = "";
  let currentScanTag = "";

  beforeAll(async () => {
    workspace = fs.mkdtempSync(path.join(os.tmpdir(), "inspect-view-hostile-"));
    fs.mkdirSync(path.join(workspace, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(workspace, "src", "app.ts"),
      '/** Application entry point. */\nimport { helper } from "./helper";\nexport function startApp(): number { return helper(); }\n',
      "utf8"
    );
    fs.writeFileSync(
      path.join(workspace, "src", "helper.ts"),
      "/** Helper calculation. */\nexport function helper(): number { return 42; }\n",
      "utf8"
    );

    const generated = await generateLiveDocs({ workspaceRoot: workspace, config: CONFIG, logger: quiet });
    expect(generated.failed).toEqual([]);

    const bytes = new Uint8Array(fs.readFileSync(storedFormPath(workspace, CONFIG)));
    const read = await readScan(bytes);
    if (!read.ok) throw new Error(read.reason);
    currentScanTag = read.value.name.slice(0, 8);
  }, 60_000);

  afterAll(() => {
    if (workspace) fs.rmSync(workspace, { recursive: true, force: true });
  });

  it("exits 1 with empty stdout and a single-line stderr refusal echoing nothing for format 3, bombs, raw control names, over-length names, and non-links", () => {
    const sentinel = "SENSITIVE_INPUT_SENTINEL_7419";
    const bomb34M = makeRepeatedABomb(8_246);
    const format3 = `ld:${packJson({ v: 3, view: "local", node: `${sentinel}/app.ts` })}`;
    const rawControlName = `ld:${packJson({
      v: 4,
      ask: { held: [`missing/${sentinel}_\u001b[31m\n\r\u202e\u009b\u2028\u2029.ts`] },
      start: { picture: "cards" }
    })}`;
    const overLength100k = `ld:${packJson({
      v: 4,
      ask: { subject: `missing/${sentinel}_${"a".repeat(100_000)}.ts` },
      start: { picture: "cards" }
    })}`;
    const nonLink = `not-a-live-docs-link-${sentinel}`;

    const cases: Array<[string, string]> = [
      ["format 3", format3],
      ["34M decompression bomb", `ld:${bomb34M}`],
      ["non-link text", nonLink],
      ["raw control and bidi bytes in link name", rawControlName],
      ["100,000-character address", overLength100k]
    ];

    for (const [label, input] of cases) {
      for (const extraFlags of [[], ["--json"]]) {
        const res = runInspect(["--workspace", workspace, "--view", input, ...extraFlags], workspace);
        expect(res.status, `${label} ${extraFlags.join(" ")}`).toBe(1);
        expect(res.stdout, `${label} stdout must be empty`).toBe("");
        const stderrLines = res.stderr.trim().split(/\r?\n/u).filter(Boolean);
        expect(stderrLines, `${label} stderr must be one line`).toHaveLength(1);
        expect(res.stderr, `${label} stderr must not echo input`).not.toContain(sentinel);
        expect(res.stderr, `${label} stderr must not echo repeated padding`).not.toContain("aaaaaaaaaa");
        expect(UNSAFE_TERMINAL_OUTPUT.test(res.stderr), `${label} stderr must hold no unsafe control/bidi chars`).toBe(false);
      }
    }
  });

  it("exits 5 for absent names, keeps text output single-line, safe, and length-capped, and preserves exact link spellings in --json", () => {
    const longFillerLength = MAX_ADDRESS_LENGTH - "missing/LONG_MARK_.ts".length - 200;
    const longAbsent = `missing/LONG_MARK_${"q".repeat(longFillerLength)}.ts`;
    expect(longAbsent.length).toBeLessThanOrEqual(MAX_ADDRESS_LENGTH);
    expect(longAbsent.length).toBeGreaterThan(3_000);

    const hostileAbsentNames = [
      "missing/HOSTILE_ANSI_%1B[31mred%1B[0m.ts",
      "missing/HOSTILE_LF_%0ASubject: spoofed.ts",
      "missing/HOSTILE_CR_%0Doverwrite.ts",
      "missing/HOSTILE_RLO_%E2%80%AEspoof.ts",
      "missing/HOSTILE_CSI_%C2%9B31m.ts",
      "missing/HOSTILE_LSPS_%E2%80%A8_%E2%80%A9.ts",
      longAbsent
    ];

    const code = `ld:${packJson({
      v: 4,
      scan: currentScanTag,
      ask: {
        subject: "src/app.ts",
        held: ["src/app.ts", ...hostileAbsentNames]
      },
      start: { picture: "cards", arranged: "flow" }
    })}`;

    // Human text mode
    const textRun = runInspect(["--workspace", workspace, "--view", code], workspace);
    expect(textRun.status).toBe(5);
    expect(textRun.stderr).toBe("");
    expect(UNSAFE_TERMINAL_OUTPUT.test(textRun.stdout)).toBe(false);

    const lines = textRun.stdout.split("\n");
    // No spoofed injected line from percent-encoded line breaks.
    expect(lines.some(line => line.trim() === "Subject: spoofed.ts")).toBe(false);

    // Every hostile absent name occupies strictly one line.
    for (const marker of ["HOSTILE_ANSI_", "HOSTILE_LF_", "HOSTILE_CR_", "HOSTILE_RLO_", "HOSTILE_CSI_", "HOSTILE_LSPS_", "LONG_MARK_"]) {
      const matchingLines = lines.filter(line => line.includes(marker));
      expect(matchingLines, `${marker} must appear on exactly one line`).toHaveLength(1);
    }

    // The long absent name is capped in text output with its full character length stated.
    const longLine = lines.find(line => line.includes("LONG_MARK_"))!;
    expect(longLine.length).toBeLessThan(500);
    const plainLen = String(longAbsent.length);
    const groupedLen = longAbsent.length.toLocaleString("en-US");
    expect(longLine.includes(plainLen) || longLine.includes(groupedLen), `expected length ${plainLen} in ${longLine}`).toBe(true);

    // JSON mode preserves exact link text losslessly and contains no unsafe control/bidi bytes.
    const jsonRun = runInspect(["--workspace", workspace, "--view", code, "--json"], workspace);
    expect(jsonRun.status).toBe(5);
    expect(jsonRun.stderr).toBe("");
    expect(UNSAFE_TERMINAL_OUTPUT.test(jsonRun.stdout)).toBe(false);

    const parsed = JSON.parse(jsonRun.stdout) as {
      kind: string;
      format: number;
      scan: string | null;
      currentScan: string | null;
      scanMatches: boolean | null;
      notFound: Array<{ field: string; text: string; why: string }>;
      ambiguous: unknown[];
      droppedSettings: string[];
    };
    expect(parsed.kind).toBe("view");
    expect(parsed.format).toBe(4);
    expect(parsed.scan).toBe(currentScanTag);
    expect(parsed.currentScan).toBe(currentScanTag);
    expect(parsed.scanMatches).toBe(true);
    expect(parsed.ambiguous).toEqual([]);
    expect(parsed.droppedSettings).toEqual([]);
    expect(parsed.notFound.map(issue => issue.text)).toEqual(hostileAbsentNames);
    for (const issue of parsed.notFound) {
      expect(issue.field).toBe("held");
      expect(issue.why).toBe("not in this scan");
    }
  });

  it("exits 0 when all asked names resolve uniquely, prints retired settings escaped, and reports scan-tag agreement or mismatch", () => {
    const wrongTag = differentTag(currentScanTag);
    const makeLinkWithRetired = (scan: string): string =>
      `ld:${packRaw(`{
        "v": 4,
        "scan": "${scan}",
        "ask": { "subject": "src/app.ts", "held": ["src/app.ts", "src/helper.ts"] },
        "start": { "picture": "cards" },
        "look": {
          "settings": {
            "__proto__": 1,
            "localMap": {
              "columnGap": 112,
              "old_lever": 42,
              "legacy_mode": "wide"
            }
          }
        }
      }`)}`;

    // Matching scan tag + retired settings -> exit 0, empty stderr, retired settings named cleanly.
    const matchText = runInspect(["--workspace", workspace, "--view", makeLinkWithRetired(currentScanTag)], workspace);
    expect(matchText.status).toBe(0);
    expect(matchText.stderr).toBe("");
    expect(UNSAFE_TERMINAL_OUTPUT.test(matchText.stdout)).toBe(false);
    expect(matchText.stdout).toContain(currentScanTag);
    expect(matchText.stdout).toContain("__proto__");
    expect(matchText.stdout).toContain("localMap.old_lever");
    expect(matchText.stdout).toContain("localMap.legacy_mode");

    const matchJson = runInspect(["--workspace", workspace, "--view", makeLinkWithRetired(currentScanTag), "--json"], workspace);
    expect(matchJson.status).toBe(0);
    expect(matchJson.stderr).toBe("");
    const matchParsed = JSON.parse(matchJson.stdout) as {
      scan: string | null;
      currentScan: string | null;
      scanMatches: boolean | null;
      notFound: unknown[];
      ambiguous: unknown[];
      droppedSettings: string[];
    };
    expect(matchParsed.scan).toBe(currentScanTag);
    expect(matchParsed.currentScan).toBe(currentScanTag);
    expect(matchParsed.scanMatches).toBe(true);
    expect(matchParsed.notFound).toEqual([]);
    expect(matchParsed.ambiguous).toEqual([]);
    expect(matchParsed.droppedSettings).toEqual(["__proto__", "localMap.old_lever", "localMap.legacy_mode"]);

    // Mismatched scan tag + retired settings -> still exit 0 (scan tag decides nothing!), both tags printed, calm stderr note.
    const mismatchText = runInspect(["--workspace", workspace, "--view", makeLinkWithRetired(wrongTag)], workspace);
    expect(mismatchText.status).toBe(0);
    expect(UNSAFE_TERMINAL_OUTPUT.test(mismatchText.stdout)).toBe(false);
    expect(UNSAFE_TERMINAL_OUTPUT.test(mismatchText.stderr)).toBe(false);
    expect(mismatchText.stdout).toContain(wrongTag);
    expect(mismatchText.stdout).toContain(currentScanTag);
    expect(mismatchText.stdout).not.toBe(matchText.stdout);
    expect(mismatchText.stderr.trim().length).toBeGreaterThan(0);

    const mismatchJson = runInspect(["--workspace", workspace, "--view", makeLinkWithRetired(wrongTag), "--json"], workspace);
    expect(mismatchJson.status).toBe(0);
    const mismatchParsed = JSON.parse(mismatchJson.stdout) as {
      scan: string | null;
      currentScan: string | null;
      scanMatches: boolean | null;
      notFound: unknown[];
      ambiguous: unknown[];
      droppedSettings: string[];
    };
    expect(mismatchParsed.scan).toBe(wrongTag);
    expect(mismatchParsed.currentScan).toBe(currentScanTag);
    expect(mismatchParsed.scanMatches).toBe(false);
    expect(mismatchParsed.notFound).toEqual([]);
    expect(mismatchParsed.ambiguous).toEqual([]);
    expect(mismatchParsed.droppedSettings).toEqual(["__proto__", "localMap.old_lever", "localMap.legacy_mode"]);
  });
});
