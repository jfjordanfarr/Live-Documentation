/**
 * The command the inspect answers offer for the way back, held to a shell: each end is an address in single quotes
 * where a shell would split or read it, and the text that comes back out of bash is the address that went in.
 */
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import { parseAddress } from "@live-documentation/engine/live-docs/address";

import { labelAddress, reverseCommand } from "./emit";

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
});
