/**
 * The link command's mapping from a command line to Format 4 payloads, and its refusals, over the docs of a small
 * workspace generated with a configuration that is not this repository's, so every name is resolved through the
 * configuration and never through this repository's layout. The address is read back with the page's own reader.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, type LiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import type { LiveDocGraph } from "../../../packages/engine/src/live-docs/graph";
import { readLiveDocScan } from "../../../packages/engine/src/live-docs/graphFiles";
import { layoutSettingsOf } from "../../../packages/explorer/src/client/layout-presets";
import { packLink, readLinkText } from "../../../packages/explorer/src/client/persistence/link-format";
import { getDefaultTuning } from "../../../packages/explorer/src/client/persistence/local-storage";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { UsageError } from "../cli";
import { addressOf, parseLinkArgs, payloadOf, stateOf } from "./address";

const CONFIG = { root: "docs" };
let workspace = "";
let config: LiveDocumentationConfig;
let graph: LiveDocGraph;
let scanHash: string | undefined;

beforeAll(async () => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "link-address-"));
  const files: Record<string, string> = {
    "package.json": '{ "name": "link-address", "private": true }\n',
    ".live-documentation.config.json": JSON.stringify(CONFIG),
    "src/a.ts": "export interface Widget { size: number }\nexport function Widget(): Widget { return { size: 1 }; }\nexport function alpha(): number { return 1; }\n",
    "src/b.ts": 'import { alpha } from "./a";\nexport const beta = alpha() + 1;\n',
    "src/order.ts": "export interface Money { amount: number }\nexport interface Line { price: Money; sku: string }\nexport interface Order { lines: Line[]; note: string }\n",
    "src/quiet.ts": 'import { beta } from "./b";\nconsole.log(beta);\n',
    "lib/d.ts": 'import { beta } from "../src/b";\nexport function delta(): number { return beta; }\n'
  };
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(workspace, file)), { recursive: true });
    fs.writeFileSync(path.join(workspace, file), text);
  }
  config = normalizeLiveDocumentationConfig(CONFIG);
  await generateLiveDocs({ workspaceRoot: workspace, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  ({ graph, scanHash } = await readLiveDocScan({ workspaceRoot: workspace, config }));
}, 120_000);

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

const built = (...argv: string[]) => payloadOf(parseLinkArgs(argv), graph, workspace, config, scanHash);
const refusal = (...argv: string[]): string => {
  try {
    built(...argv);
  } catch (error) {
    expect(error).toBeInstanceOf(UsageError);
    return (error as Error).message;
  }
  throw new Error(`${argv.join(" ")} was not refused`);
};
const state = (...argv: string[]) => stateOf(addressOf(built(...argv)));
const DEFAULT_SETTINGS = layoutSettingsOf(getDefaultTuning());

describe("parseLinkArgs", () => {
  it("keeps the pins and the opened directories in the order given", () => {
    expect(parseLinkArgs(["--open", "src", "--pin", "src/a.ts", "--pin", "src/b.ts#beta"]).retained).toEqual([
      { kind: "open", typed: "src" }, { kind: "pin", typed: "src/a.ts" }, { kind: "pin", typed: "src/b.ts#beta" }
    ]);
  });

  it("refuses a layout and a switch value it does not know, an option twice, and words that are no option", () => {
    expect(() => parseLinkArgs(["--hops", "1"])).toThrow("--hops is not an option.");
    expect(() => parseLinkArgs(["--layout", "tree"])).toThrow("--layout takes structure or flow.");
    expect(() => parseLinkArgs(["--tests", "off"])).toThrow("--tests takes shown or hidden.");
    expect(() => parseLinkArgs(["--subject", "src/a.ts", "--subject", "src/b.ts"])).toThrow("--subject is given twice; give it once.");
    expect(() => parseLinkArgs(["--layout", "flow", "--layout", "structure"])).toThrow("--layout is given twice");
    expect(() => parseLinkArgs(["--link"])).toThrow("--link is not an option.");
    expect(() => parseLinkArgs(["src/a.ts"])).toThrow("src/a.ts is not an option; pin a file with --pin.");
  });
});

describe("payloadOf", () => {
  it("pins a file whole as the newest held entry and subject, carrying scan tag and default layout settings", () => {
    expect(scanHash).toMatch(/^[0-9a-f]{8}$/u);
    const made = built("--pin", "src/a.ts");
    expect(made).toEqual({
      scan: scanHash,
      ask: { subject: "src/a.ts", held: ["src/a.ts"] },
      start: { picture: "cards" },
      look: { settings: DEFAULT_SETTINGS }
    });
    expect(state("--pin", "src/a.ts")).toEqual({ v: 4, ...made });
  });

  it("reads a file named with backslashes or in another case", () => {
    expect(built("--pin", "SRC\\A.TS").ask.held).toEqual(["src/a.ts"]);
  });

  it("pins symbols by canonical address and internals by internals: prefix", () => {
    expect(built("--pin", "src/a.ts#alpha").ask.held).toEqual(["src/a.ts#alpha"]);
    expect(refusal("--pin", "src/a.ts:alpha")).toBe("Use # to name a symbol: 'src/a.ts#alpha'.");
    expect(refusal("--pin", "src/b.ts", "--to", "SRC\\a.ts:alpha")).toBe("Use # to name a symbol: 'src/a.ts#alpha'.");
    // Overloaded symbols carry their canonical Format 4 address, never headings.
    expect(built("--pin", "src/a.ts#Widget~function").ask.held).toEqual(["src/a.ts#Widget~function"]);
    expect(state("--pin", "src/b.ts", "--to", "src/a.ts#Widget~interface").ask.to).toBe("src/a.ts#Widget~interface");
    // Typed headings resolve cleanly to canonical Format 4 addresses.
    expect(built("--pin", "src/a.ts#Widget (interface)").ask.held).toEqual(["src/a.ts#Widget~interface"]);
    // Internals uses the canonical `internals:<file>` address.
    expect(built("--pin", "internals:src/b.ts").ask.held).toEqual(["internals:src/b.ts"]);
    expect(refusal("--pin", "src/b.ts", "--to", "internals:src/a.ts")).toBe("--to takes a file, a directory or a symbol, and internals:src/a.ts names references the scan cannot assign to a named row in this file. Give the file, src/a.ts.");
    expect(refusal("--open", "internals:src/a.ts")).toBe("internals:src/a.ts is a file: pin it with --pin internals:src/a.ts.");
  });

  it("resolves anchors to canonical row addresses at both ends of a link", () => {
    const asked = state("--pin", "src/b.ts#symbol-beta", "--to", "src/a.ts#symbol-alpha");
    expect(asked.ask.held).toEqual(["src/b.ts#beta"]);
    expect(asked.ask.to).toBe("src/a.ts#alpha");
  });

  it("refuses a symbol its file does not expose, naming what it does, and a bare name two symbols share, naming both", () => {
    expect(refusal("--pin", "src/a.ts#gamma")).toBe("src/a.ts exposes no symbol gamma; it exposes Widget (interface), Widget (function), alpha.");
    expect(refusal("--pin", "src/a.ts#Widget")).toBe("src/a.ts exposes 2 symbols named Widget: Widget~interface, Widget~function; give one in full, as src/a.ts#Widget~interface.");
    expect(refusal("--pin", "src/quiet.ts#beta")).toBe("src/quiet.ts exposes no symbols. Use the whole file without #beta.");
  });

  it("refuses a name the scan does not hold, a directory pinned and a file opened, each saying what to do instead", () => {
    expect(refusal("--pin", "src/nothing.ts")).toBe("The Live Documentation scan holds no file or directory at src/nothing.ts: name one by its path from the workspace's root, or run npm run live-documentation:generate if it is new.");
    expect(refusal("--open", "nowhere")).toContain("holds no file or directory at nowhere");
    expect(refusal("--to", "src/nothing.ts", "--pin", "src/a.ts")).toContain("holds no file or directory at src/nothing.ts");
    expect(refusal("--pin", "src")).toBe("src is a directory: open it with --open src.");
    expect(refusal("--open", "src/a.ts")).toBe("src/a.ts is a file: pin it with --pin src/a.ts.");
    expect(refusal("--subject", "src")).toBe("--subject names a file; open the directory with --open src.");
    expect(refusal("--subject", "src/a.ts#alpha")).toBe("--subject names a file; pin the symbol with --pin src/a.ts#alpha.");
  });

  it("refuses nothing asked, a name given twice, and a file pinned whole beside its own symbol", () => {
    expect(refusal("--3d")).toBe("Name what the link shows: --pin a file or file#Symbol, --open a directory, --made-of a symbol, or --subject a file.");
    expect(refusal("--pin", "src/a.ts", "--pin", "src/a.ts")).toBe("src/a.ts is named twice; name it once.");
    expect(refusal("--open", "src", "--open", "src/")).toBe("src/ is named twice; name it once.");
    expect(refusal("--pin", "src/a.ts", "--pin", "src/a.ts#alpha")).toContain("src/a.ts is pinned whole and by its symbol alpha");
  });

  it("makes the newest pinned file the subject, keeps a subject asked, and leaves none for opened directories alone", () => {
    expect(state("--pin", "src/a.ts", "--pin", "src/b.ts#beta", "--open", "lib").ask.subject).toBe("src/b.ts");
    expect(state("--pin", "src/a.ts", "--subject", "lib/d.ts").ask.subject).toBe("lib/d.ts");
    expect(state("--subject", "lib/d.ts").ask).toEqual({ subject: "lib/d.ts" });
    expect(state("--open", "src", "--open", ".").ask).toEqual({ held: ["src/", "."] });
  });

  it("keeps pins and opened directories in the single held list in the order given", () => {
    expect(state("--open", "lib", "--pin", "src/a.ts", "--pin", "src/b.ts#beta").ask.held).toEqual([
      "lib/", "src/a.ts", "src/b.ts#beta"
    ]);
  });

  it("in 3D opens in Structure as a fresh page does or in the layout asked, and in 2D names none", () => {
    expect(state("--pin", "src/a.ts", "--3d").start).toEqual({ picture: "room", arranged: "structure" });
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow").start).toEqual({ picture: "room", arranged: "flow" });
    expect(built("--pin", "src/a.ts", "--3d").look?.settings).toEqual(DEFAULT_SETTINGS);
    expect(built("--pin", "src/a.ts", "--3d", "--layout", "flow").look?.settings).toEqual(DEFAULT_SETTINGS);
    expect(state("--pin", "src/a.ts").start).toEqual({ picture: "cards" });
    expect(state("--open", "src").start).toEqual({ picture: "cards" });
    expect(built("--pin", "src/a.ts", "--3d").look?.settings?.forceGraph?.groupWrappers).toBe("skin");
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "structure").start).toEqual({ picture: "room", arranged: "structure" });
  });

  it("refuses --layout without --3d and encodes hidden file kinds in canonical order", () => {
    for (const layout of ["structure", "flow"]) {
      expect(refusal("--open", "src", "--layout", layout)).toBe("--layout arranges the 3D map only; add --3d. The 2D map arranges itself by what is pinned, and --connections shown draws every connection.");
    }
    expect(state("--pin", "src/a.ts").ask.hidden).toBeUndefined();
    expect(state("--pin", "src/a.ts", "--docs", "shown").ask.hidden).toBeUndefined();
    expect(state("--pin", "src/a.ts", "--docs", "hidden").ask.hidden).toEqual(["docs"]);
    expect(state("--pin", "src/a.ts", "--3d", "--docs", "hidden").ask.hidden).toEqual(["docs"]);
    expect(refusal("--pin", "src/a.ts", "--docs", "gone")).toBe("--docs takes shown or hidden.");
    expect(state("--pin", "src/a.ts", "--3d", "--unsupported", "hidden", "--code", "hidden", "--tests", "hidden", "--assets", "hidden", "--docs", "hidden").ask.hidden)
      .toEqual(["code", "tests", "assets", "docs", "unsupported"]);
  });

  it("asks a path from the newest pin or opened directory to a file, a symbol or a directory, and refuses invalid combinations", () => {
    expect(state("--pin", "lib/d.ts", "--to", "src/a.ts").ask.to).toBe("src/a.ts");
    expect(state("--pin", "lib/d.ts", "--to", "src/a.ts#alpha").ask.to).toBe("src/a.ts#alpha");
    expect(state("--open", "lib", "--to", "src").ask.to).toBe("src/");
    expect(refusal("--to", "src/a.ts")).toBe("--to names the end of a path from the newest pin; give --pin or --open for its start.");
    expect(refusal("--subject", "lib/d.ts", "--to", "src/a.ts")).toContain("give --pin or --open for its start");
    expect(refusal("--pin", "src/a.ts", "--to", "src/a.ts")).toBe("--to src/a.ts is the newest pin, where the path starts, so the path would have one end; name another end.");
    expect(refusal("--open", "src", "--to", "src")).toContain("is the newest pin");
    expect(refusal("--pin", "lib/d.ts", "--to", "src#alpha")).toBe("src is a directory and has no symbol alpha; name a file of it.");
    expect(state("--pin", "src/a.ts", "--pin", "lib/d.ts", "--to", "src/a.ts").ask.to).toBe("src/a.ts");
  });

  it("writes an address the page's own reader reads back as the exact Format 4 payload", () => {
    const made = built("--open", "lib", "--pin", "src/a.ts#alpha", "--3d", "--to", "src/b.ts");
    const reading = readLinkText(new URLSearchParams(addressOf(made).slice(1)).get("s")!);
    expect(reading.ok).toBe(true);
    if (reading.ok) expect(reading.payload).toEqual({ v: 4, ...made });
  });

  it("counts a step from the newest pin or opened directory, writing 0-based ask.at", () => {
    const args = ["--open", "src", "--pin", "lib/d.ts", "--to", "src/a.ts"];
    const second = state(...args, "--step", "2", "--without-tuning");
    expect(second.ask.at).toEqual({ step: 1, address: "src/b.ts" });
    expect(second.ask.subject).toBe("lib/d.ts");
    expect(state(...args).ask.at).toBeUndefined();
    expect(state("--3d", "--open", "lib", "--to", "src/a.ts", "--step", "3").ask.at).toEqual({ step: 2, address: "src/a.ts" });
    expect(state("--pin", "src/a.ts", "--to", "lib", "--step", "3").ask.at).toEqual({ step: 2, address: "lib/d.ts" });
  });

  it("tells a path step by step from its two ends, holding nothing else, and can hide the authors' words", () => {
    const told = state("--pin", "src/quiet.ts", "--to", "src/a.ts", "--told", "--step", "3", "--words", "hidden");
    expect(told).toMatchObject({ ask: { story: { path: ["src/quiet.ts", "src/a.ts"], step: 2 } }, start: { picture: "cards" }, look: { descriptions: false } });
    expect(told.ask.held).toBeUndefined();
    expect(refusal("--pin", "src/quiet.ts", "--to", "src/a.ts", "--told", "--step", "4")).toContain("3 steps");
    expect(refusal("--pin", "src/quiet.ts", "--told")).toContain("--to");
    expect(refusal("--pin", "lib/d.ts", "--to", "src/quiet.ts", "--told")).toContain("no path");
  });

  it("refuses a step without a path, past the end, or with an invalid number", () => {
    const args = ["--pin", "lib/d.ts", "--to", "src/a.ts"];
    expect(refusal("--pin", "lib/d.ts", "--step", "2")).toContain("--to");
    expect(refusal("--pin", "lib/d.ts", "--to", "src/quiet.ts", "--step", "1")).toContain("no path");
    expect(refusal(...args, "--step", "4")).toContain("3 steps");
    for (const invalid of ["0", "1.5", "apple", "9007199254740992"]) {
      expect(refusal(...args, "--step", invalid)).toContain("positive integer");
    }
    expect(refusal(...args, "--step", "2", "--step", "1")).toContain("twice");
  });

  it("opens a name, and goes on into its parts, holding the file it stands on", () => {
    expect(state("--made-of", "src/order.ts#Order/lines/price", "--without-tuning").ask).toEqual({
      subject: "src/order.ts",
      held: ["src/order.ts"],
      open: [{ of: "src/order.ts#Order", way: ["lines", "price"] }]
    });
    expect(state("--pin", "src/order.ts#Money", "--pin", "src/b.ts", "--made-of", "src/order.ts#Order").ask).toMatchObject({
      held: ["src/order.ts#Money", "src/b.ts"],
      open: [{ of: "src/order.ts#Order" }]
    });
  });

  it("refuses a way that leads nowhere, naming the parts that do open", () => {
    expect(refusal("--made-of", "src/order.ts#Order/note")).toContain("a part note that opens into nothing. These open: lines.");
    expect(refusal("--made-of", "src/order.ts#Order/lines/cost")).toContain("Line has no part cost. These open: price.");
    expect(refusal("--made-of", "src/order.ts#Order/lines/price/amount")).toContain("None of its parts opens further.");
    expect(refusal("--made-of", "src/order.ts")).toContain("src/order.ts#Symbol");
    expect(refusal("--made-of", "src/order.ts#Absent/lines")).toContain("Absent");
    expect(refusal("--made-of", "src/absent.ts#Order")).toContain("no file");
    expect(refusal("--made-of", "src/order.ts#Order", "--made-of", "src/order.ts#Order")).toContain("twice");
    expect(refusal("--made-of", "src/order.ts#Order", "--3d")).toContain("leave out --3d");
  });

  it.each([
    ["--connections", "shown", "--to", "src/a.ts#alpha"],
    ["--3d", "--layout", "flow", "--pop", "src", "--connected"]
  ])("omits only look.settings with --without-tuning and %s", (...options) => {
    const read = (...flags: string[]) => state("--open", "lib", "--pin", "src/b.ts#beta", "--tests", "hidden", ...options, ...flags);
    const normal = read();
    expect(normal.look?.settings).toEqual(DEFAULT_SETTINGS);
    const without = read("--without-tuning");
    expect(without.look?.settings).toBeUndefined();
    expect(without.ask).toEqual(normal.ask);
    expect(without.start).toEqual(normal.start);
  });

  it("can expand a 3D Flow selection to its connected group", () => {
    const args = ["--3d", "--layout", "flow", "--connected"];
    expect(state(...args, "--pin", "src/a.ts").ask.group).toBe(true);
    expect(state(...args, "--subject", "src/a.ts").ask.group).toBe(true);
    expect(state(...args, "--open", "lib").ask.group).toBe(true);
    expect(state("--3d", "--layout", "flow", "--pin", "src/a.ts").ask.group).toBeUndefined();
    expect(() => state("--pin", "src/a.ts", "--connected")).toThrow("--connected");
    expect(() => state("--pin", "src/a.ts", "--3d", "--connected")).toThrow("--connected");
    expect(() => state(...args, "--open", ".")).toThrow("--connected");
    expect(() => state(...args, "--pin", "src/a.ts", "--to", "src/b.ts")).toThrow("--connected");
  });

  it("pops 3D directory bubbles into look.popped and refuses invalid combinations", () => {
    expect(parseLinkArgs(["--3d", "--pin", "src/a.ts", "--pop", "lib", "--pop", "src"]).popped).toEqual(["lib", "src"]);
    expect(() => parseLinkArgs(["--3d", "--pin", "src/a.ts", "--pop"])).toThrow("--pop takes a value.");

    expect(state("--3d", "--layout", "flow", "--open", "src", "--pop", "src", "--pop", "lib").look?.popped).toEqual(["lib/", "src/"]);
    expect(state("--3d", "--layout", "flow", "--pin", "src/a.ts", "--pop", ".").look?.popped).toEqual(["."]);

    expect(refusal("--pin", "src/a.ts", "--pop", "lib")).toBe("--pop opens bubbles in the 3D map only; add --3d, or leave it out for the 2D map.");
    for (const layout of [["--layout", "structure"], []]) {
      expect(refusal("--pin", "src/a.ts", "--3d", ...layout, "--pop", "lib"))
        .toBe("--pop opens bubbles in the Flow layout only; add --layout flow, or open folders with --open in the Structure layout.");
    }
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "nowhere")).toContain("holds no file or directory at nowhere");
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "src/b.ts")).toBe("src/b.ts is a file: pin it with --pin src/b.ts.");
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "lib", "--pop", "lib/")).toBe("--pop lib/ is named twice; name it once.");
  });

  it("says the board's light where it is asked for, in a map, a told path and a story", () => {
    expect(state("--pin", "src/a.ts").look?.board).toBeUndefined();
    expect(state("--pin", "src/a.ts", "--dark-board", "on").look?.board).toBe("dark");
    expect(state("--pin", "src/a.ts", "--dark-board", "off", "--without-tuning").look).toEqual({ board: "light" });
    expect(state("--pin", "src/quiet.ts", "--to", "src/a.ts", "--told", "--dark-board", "on").look).toEqual({ board: "dark" });
    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--dark-board", "night"])).toThrow("--dark-board takes on or off.");
  });

  it("honours explicit --connections even when the recipient has changed a surface default", () => {
    expect(state("--pin", "src/a.ts", "--connections", "hidden").look?.connections).toEqual({ map: false });
    expect(state("--pin", "src/a.ts", "--connections", "shown").look?.connections).toEqual({ map: true });
    expect(state("--pin", "src/a.ts").look?.connections).toBeUndefined();

    expect(state("--open", "src", "--connections", "shown").look?.connections).toEqual({ map: true });
    expect(state("--open", "src", "--connections", "hidden").look?.connections).toEqual({ map: false });
    expect(state("--open", "src", "--connections", "hidden", "--without-tuning").look).toEqual({ connections: { map: false } });
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow", "--connections", "shown").look?.connections).toEqual({ map: true });
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow", "--connections", "hidden").look?.connections).toEqual({ map: false });
    expect(state("--pin", "src/a.ts", "--3d", "--connections", "shown").look?.connections).toEqual({ map: true });

    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--connections", "off"])).toThrow("--connections takes shown or hidden.");
    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--connections", "shown", "--connections", "hidden"])).toThrow("--connections is given twice; give it once.");
  });
});

describe("addressOf", () => {
  const made = () => built("--pin", "src/a.ts");
  it("prints the path and query alone with no base, and after a base given, with or without its closing slash", () => {
    const query = addressOf(made()).slice(1);
    expect(addressOf(made())).toMatch(/^\/\?s=[A-Za-z0-9+$-]+$/u);
    expect(addressOf(made(), "http://localhost:8766")).toBe(`http://localhost:8766/${query}`);
    expect(addressOf(made(), "http://localhost:8766/")).toBe(`http://localhost:8766/${query}`);
    expect(addressOf(made(), "https://example.org/samples/estate/")).toBe(`https://example.org/samples/estate/${query}`);
    expect(addressOf(made(), "/samples/estate")).toBe(`/samples/estate/${query}`);
  });

  it("supports file:// bases with #s= fragments and standalone --view-code ld:... outputs", () => {
    const view = made();
    const compressed = packLink(view);
    const fileUrl = addressOf(view, "file:///tmp/review-share.html");
    expect(fileUrl).toBe(`file:///tmp/review-share.html#s=${compressed}`);
    expect(stateOf(fileUrl)).toEqual(state("--pin", "src/a.ts"));

    const windowsFileUrl = addressOf(view, "file:///C:/Users/Alice/review.html");
    expect(windowsFileUrl).toBe(`file:///C:/Users/Alice/review.html#s=${compressed}`);
    expect(stateOf(windowsFileUrl)).toEqual(state("--pin", "src/a.ts"));

    const viewCode = addressOf(view, undefined, { viewCode: true });
    expect(viewCode).toBe(`ld:${compressed}`);
    expect(stateOf(viewCode)).toEqual(state("--pin", "src/a.ts"));
    expect(parseLinkArgs(["--pin", "src/a.ts", "--view-code"]).viewCode).toBe(true);
    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--view-code", "--base", "http://localhost:8766"])).toThrow("--view-code");
    expect(() => addressOf(view, "http://localhost:8766", { viewCode: true })).toThrow("--view-code");
  });

  it("refuses a base that is no address, uses an unsupported scheme, or carries a query or fragment of its own", () => {
    expect(() => addressOf(made(), "localhost")).toThrow("--base takes a web address");
    expect(() => addressOf(made(), "ftp://example.org/explorer")).toThrow("--base takes an http, https, or file address");
    expect(() => addressOf(made(), "javascript:alert(1)")).toThrow("--base takes an http, https, or file address");
    expect(() => addressOf(made(), "http://localhost:8766/?data=x")).toThrow("carries a query or fragment of its own");
    expect(() => addressOf(made(), "file:///tmp/share.html#existing")).toThrow("carries a query or fragment of its own");
    expect(() => addressOf(made(), "file:///tmp/share.html?foo=1")).toThrow("carries a query or fragment of its own");
    expect(() => addressOf(made(), "/samples/#top")).toThrow("carries a query or fragment of its own");
  });

  it("is deterministic for the same request", () => {
    expect(addressOf(built("--pin", "src/a.ts", "--open", "lib", "--3d"))).toBe(addressOf(built("--pin", "src/a.ts", "--open", "lib", "--3d")));
  });
});
