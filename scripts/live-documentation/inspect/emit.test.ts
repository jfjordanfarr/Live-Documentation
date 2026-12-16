/**
 * The command the inspect answers offer for the way back, held to a shell: each end is an address in single quotes
 * where a shell would split or read it, and the text that comes back out of bash is the address that went in.
 */
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import { parseAddress } from "@live-documentation/engine/live-docs/address";

import { setCommandInvocation } from "../cli";
import { labelAddress, reverseCommand, sanitizeSingleLineTerminalText, stringifyTerminalSafeJson } from "./emit";

describe("the command for the way back", () => {
  it("leaves a plain address bare and puts any other in single quotes", () => {
    expect(reverseCommand("src/a.ts", "src/b.ts#run", "outbound")).toBe("npm run live-documentation:inspect -- --from src/b.ts#run --to src/a.ts");
    expect(reverseCommand("src/Store.cs#Get(int)", "docs/How to build.md", "inbound", 3))
      .toBe("npm run live-documentation:inspect -- --from 'docs/How to build.md' --to 'src/Store.cs#Get(int)' --direction inbound --max-depth 3");
  });

  it("writes a file or a directory as the address that reads back to it", () => {
    expect(labelAddress("src/a.ts")).toBe("src/a.ts");
    expect(labelAddress("src/")).toBe("src/");
    expect(labelAddress("./")).toBe(".");
    expect(labelAddress("docs/C#/it's 100%.md")).toBe("docs/C%23/it%27s 100%25.md");
    expect(parseAddress(labelAddress("docs/C#/it's 100%.md"))).toEqual({ ok: true, value: { kind: "file", path: "docs/C#/it's 100%.md" } });
    expect(parseAddress(labelAddress("docs/C#/"))).toEqual({ ok: true, value: { kind: "folder", path: "docs/C#" } });
  });

  it("gives bash each end whole, whatever a path or a symbol's name holds", () => {
    // Names a shell would otherwise read: a space, quotes of both kinds, a dollar, a backtick, a semicolon, a glob.
    const ends = [
      labelAddress("docs/it's \"quoted\" $HOME `id`; rm *.md"),
      "src/Store.cs#Get<T>(ref int,List<string>?)@GET api/orders/{id}",
      labelAddress("notes/a -> b & c | d.md")
    ];
    for (const from of ends) {
      for (const to of ends) {
        const command = reverseCommand(to, from, "outbound");
        const words = command.slice(command.indexOf("--from"));
        const out = spawnSync("bash", ["-c", `printf '%s\\n' ${words}`], { encoding: "utf8" });
        expect(out.status, out.stderr).toBe(0);
        expect(out.stdout.split("\n").slice(0, 4), command).toEqual(["--from", from, "--to", to]);
      }
    }
  });

  it("adapts reverseCommand to standalone CLI invocation when set", () => {
    setCommandInvocation("live-documentation inspect");
    try {
      expect(reverseCommand("src/a.ts", "src/b.ts", "outbound")).toBe("live-documentation inspect --from src/b.ts --to src/a.ts");
    } finally {
      setCommandInvocation(null);
    }
  });

  it("escapes line breaks, C1/ANSI controls, and bidi marks for single-line text and terminal-safe JSON", () => {
    const hostile = "a\nb\rc\u2028d\u2029e\u001b[31mf\u009bg\u202eh";
    const escaped = sanitizeSingleLineTerminalText(hostile);
    // eslint-disable-next-line no-control-regex
    expect(escaped).not.toMatch(/[\r\n\u2028\u2029\u001b\u009b\u202e]/u);
    expect(escaped).toContain("\\u000a");
    expect(escaped).toContain("\\u000d");
    expect(escaped).toContain("\\u2028");
    expect(escaped).toContain("\\u2029");
    expect(escaped).toContain("\\u001b");
    expect(escaped).toContain("\\u009b");
    expect(escaped).toContain("\\u202e");

    const json = stringifyTerminalSafeJson({ text: hostile });
    // eslint-disable-next-line no-control-regex
    expect(json).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u);
    expect(JSON.parse(json)).toEqual({ text: hostile });
  });
});
