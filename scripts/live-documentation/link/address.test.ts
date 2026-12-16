/**
 * The link command's mapping from a command line to the page's state, and its refusals, over the docs of a small
 * workspace generated with a configuration that is not this repository's (its docs under `docs/mirror`, ending
 * `.md`), so that a name is resolved through the configuration and never through this repository's layout. The
 * address is read back with the page's own reader, which is what the page will see.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, type LiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import type { LiveDocGraph } from "../../../packages/engine/src/live-docs/graph";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { layoutSettingsOf } from "../../../packages/explorer/src/client/layout-presets";
import { compressSnapshot, decompressSnapshot } from "../../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../../packages/explorer/src/client/persistence/local-storage";
import { retainedKey } from "../../../packages/explorer/src/client/views/retained-state";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { UsageError } from "../cli";
import { addressOf, parseLinkArgs, snapshotOf, stateOf } from "./address";

const CONFIG = { root: "docs" };
let workspace = "";
let config: LiveDocumentationConfig;
let graph: LiveDocGraph;

beforeAll(async () => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "link-address-"));
  const files: Record<string, string> = {
    "package.json": '{ "name": "link-address", "private": true }\n',
    ".live-documentation.config.json": JSON.stringify(CONFIG),
    "src/a.ts": "export interface Widget { size: number }\nexport function Widget(): Widget { return { size: 1 }; }\nexport function alpha(): number { return 1; }\n",
    "src/b.ts": 'import { alpha } from "./a";\nexport const beta = alpha() + 1;\n',
    "src/quiet.ts": 'import { beta } from "./b";\nconsole.log(beta);\n',
    "lib/d.ts": 'import { beta } from "../src/b";\nexport function delta(): number { return beta; }\n'
  };
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(workspace, file)), { recursive: true });
    fs.writeFileSync(path.join(workspace, file), text);
  }
  config = normalizeLiveDocumentationConfig(CONFIG);
  await generateLiveDocs({ workspaceRoot: workspace, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
}, 120_000);

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

const snapshot = (...argv: string[]) => snapshotOf(parseLinkArgs(argv), graph, workspace, config);
const refusal = (...argv: string[]): string => {
  try {
    snapshot(...argv);
  } catch (error) {
    expect(error).toBeInstanceOf(UsageError);
    return (error as Error).message;
  }
  throw new Error(`${argv.join(" ")} was not refused`);
};
const state = (...argv: string[]) => stateOf(addressOf(snapshot(...argv)));
const COLD = { code: true, tests: true, assets: true, docs: true, unsupported: true };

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

describe("snapshotOf", () => {
  it("pins a file whole as the newest pin and the subject, in 2D with every Display switch as a fresh page has it", () => {
    const made = snapshot("--pin", "src/a.ts");
    expect(made.pinSet.entries).toEqual([{ nodeId: "src/a.ts", symbol: "*" }]);
    expect(made.retentionOrder).toEqual([retainedKey({ kind: "pin", pin: { nodeId: "src/a.ts", symbol: "*" } })]);
    expect(made.selectedNodeId).toBe("src/a.ts");
    expect(made.layout, "every layout setting a fresh page writes").toEqual(layoutSettingsOf(getDefaultTuning()));
    expect(state("--pin", "src/a.ts")).toEqual({
      perspective: "2d", layout: "flow", subject: "src/a.ts", pins: [{ file: "src/a.ts" }], destination: null, display: COLD
    });
  });

  it("reads a file named with backslashes or in another case", () => {
    expect(snapshot("--pin", "SRC\\A.TS").pinSet.entries).toEqual([{ nodeId: "src/a.ts", symbol: "*" }]);
  });

  it("pins a symbol by the name the page gives it, and by its bare name when one symbol answers", () => {
    expect(snapshot("--pin", "src/a.ts#alpha").pinSet.entries).toEqual([{ nodeId: "src/a.ts", symbol: "alpha" }]);
    // Until 2026-12-16 a colon named a symbol too. It is refused with the one spelling to use.
    expect(refusal("--pin", "src/a.ts:alpha")).toBe("Use # to name a symbol: 'src/a.ts#alpha'.");
    expect(refusal("--pin", "src/b.ts", "--to", "SRC\\a.ts:alpha")).toBe("Use # to name a symbol: 'src/a.ts#alpha'.");
    // One of two symbols of a name is pinned by its address; the link still holds the heading the page knows it by.
    expect(snapshot("--pin", "src/a.ts#Widget~function").pinSet.entries).toEqual([{ nodeId: "src/a.ts", symbol: "Widget (function)" }]);
    expect(state("--pin", "src/b.ts", "--to", "src/a.ts#Widget~interface").destination).toEqual({ file: "src/a.ts", symbol: "Widget (interface)" });
    // What a file does that none of its symbols names is pinned as the page pins its Internals row.
    expect(snapshot("--pin", "internals:src/b.ts").pinSet.entries).toEqual([{ nodeId: "src/b.ts", symbol: "__internals__" }]);
    expect(refusal("--pin", "src/b.ts", "--to", "internals:src/a.ts")).toBe("--to takes a file, a directory or a symbol, and internals:src/a.ts is what a file does that none of its symbols names. Give the file, src/a.ts.");
    expect(refusal("--open", "internals:src/a.ts")).toBe("internals:src/a.ts is a file: pin it with --pin internals:src/a.ts.");
    expect(snapshot("--pin", "src/a.ts#Widget (interface)").pinSet.entries).toEqual([{ nodeId: "src/a.ts", symbol: "Widget (interface)" }]);
  });

  it("resolves anchors to the page's exact headings at both ends of a link", () => {
    const asked = state("--pin", "src/b.ts#symbol-beta", "--to", "src/a.ts#symbol-alpha");
    expect(asked.pins).toEqual([{ file: "src/b.ts", symbol: "beta" }]);
    expect(asked.destination).toEqual({ file: "src/a.ts", symbol: "alpha" });
  });

  it("refuses a symbol its file does not expose, naming what it does, and a bare name two symbols share, naming both", () => {
    expect(refusal("--pin", "src/a.ts#gamma")).toBe("src/a.ts exposes no symbol gamma; it exposes Widget (interface), Widget (function), alpha.");
    expect(refusal("--pin", "src/a.ts#Widget")).toBe("src/a.ts exposes 2 symbols named Widget: Widget~interface, Widget~function; give one in full, as src/a.ts#Widget~interface.");
    expect(refusal("--pin", "src/quiet.ts#beta")).toBe("src/quiet.ts exposes no symbols. Use the whole file without #beta.");
  });

  it("refuses a name the docs do not hold, a directory pinned and a file opened, each saying what to do instead", () => {
    expect(refusal("--pin", "src/nothing.ts")).toBe("The Live Documentation scan holds no file or directory at src/nothing.ts: name one by its path from the workspace's root, or run npm run live-documentation:generate if it is new.");
    expect(refusal("--open", "nowhere")).toContain("holds no file or directory at nowhere");
    expect(refusal("--to", "src/nothing.ts", "--pin", "src/a.ts")).toContain("holds no file or directory at src/nothing.ts");
    expect(refusal("--pin", "src")).toBe("src is a directory: open it with --open src.");
    expect(refusal("--open", "src/a.ts")).toBe("src/a.ts is a file: pin it with --pin src/a.ts.");
    expect(refusal("--subject", "src")).toBe("--subject names a file; open the directory with --open src.");
    expect(refusal("--subject", "src/a.ts#alpha")).toBe("--subject names a file; pin the symbol with --pin src/a.ts#alpha.");
  });

  it("refuses nothing asked, a name given twice, and a file pinned whole beside its own symbol", () => {
    expect(refusal("--3d")).toBe("Name what the link shows: --pin a file or file#Symbol, --open a directory, or --subject a file.");
    expect(refusal("--pin", "src/a.ts", "--pin", "src/a.ts")).toBe("src/a.ts is named twice; name it once.");
    expect(refusal("--open", "src", "--open", "src/")).toBe("src/ is named twice; name it once.");
    expect(refusal("--pin", "src/a.ts", "--pin", "src/a.ts#alpha")).toContain("src/a.ts is pinned whole and by its symbol alpha");
  });

  it("makes the newest pinned file the subject, keeps a subject asked, and leaves none for opened directories alone", () => {
    expect(state("--pin", "src/a.ts", "--pin", "src/b.ts#beta", "--open", "lib").subject).toBe("src/b.ts");
    expect(state("--pin", "src/a.ts", "--subject", "lib/d.ts").subject).toBe("lib/d.ts");
    expect(state("--subject", "lib/d.ts")).toMatchObject({ subject: "lib/d.ts", pins: [] });
    expect(state("--open", "src", "--open", ".")).toMatchObject({ subject: null, pins: [{ directory: "src" }, { directory: "" }] });
  });

  it("keeps the pins and the opened directories in the order given, as the tray counts them", () => {
    expect(state("--open", "lib", "--pin", "src/a.ts", "--pin", "src/b.ts#beta").pins).toEqual([
      { directory: "lib" }, { file: "src/a.ts" }, { file: "src/b.ts", symbol: "beta" }
    ]);
  });

  it("in 3D opens in Structure as a fresh page does, and carries explicit --layout in both 2D and 3D", () => {
    expect(state("--pin", "src/a.ts", "--3d")).toMatchObject({ perspective: "3d", layout: "structure" });
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow")).toMatchObject({ perspective: "3d", layout: "flow" });
    expect(snapshot("--pin", "src/a.ts", "--3d").layout).toEqual(layoutSettingsOf(getDefaultTuning()));
    expect(snapshot("--pin", "src/a.ts", "--3d", "--layout", "flow").layout).toEqual(layoutSettingsOf(getDefaultTuning()));
    // A 2D link defaults to Flow when pinning files and Structure when opening directories, and honours explicit --layout.
    expect(snapshot("--pin", "src/a.ts").spatialLayout).toBe("structure");
    expect(snapshot("--pin", "src/a.ts").localLayout).toBe("flow");
    expect(snapshot("--pin", "src/a.ts", "--layout", "structure").localLayout).toBe("structure");
    expect(state("--pin", "src/a.ts", "--layout", "structure")).toMatchObject({ perspective: "2d", layout: "structure" });
    expect(state("--open", "src")).toMatchObject({ perspective: "2d", layout: "structure" });
    expect(state("--open", "src", "--layout", "flow")).toMatchObject({ perspective: "2d", layout: "flow" });
    expect(snapshot("--pin", "src/a.ts", "--3d").layout?.forceGraph?.groupWrappers).toBe("skin");
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "structure")).toMatchObject({ layout: "structure" });
  });

  it("refuses --layout structure with --to in 2D and carries unified --docs in both 2D and 3D", () => {
    expect(refusal("--pin", "src/a.ts", "--layout", "structure", "--to", "src/b.ts")).toBe("--layout structure is unavailable with --to; paths always stand in flow order.");
    expect(state("--pin", "src/a.ts").display.docs).toBe(true);
    expect(state("--pin", "src/a.ts", "--docs", "shown").display.docs).toBe(true);
    expect(state("--pin", "src/a.ts", "--docs", "hidden").display.docs).toBe(false);
    expect(state("--pin", "src/a.ts", "--3d", "--docs", "hidden").display.docs).toBe(false);
    expect(refusal("--pin", "src/a.ts", "--docs", "gone")).toBe("--docs takes shown or hidden.");
  });

  it("writes every Display switch as asked and defaults all five to shown", () => {
    expect(state("--pin", "src/a.ts").display)
      .toEqual({ code: true, tests: true, assets: true, docs: true, unsupported: true });
    expect(state("--pin", "src/a.ts", "--3d", "--code", "hidden", "--tests", "hidden", "--assets", "hidden", "--docs", "hidden", "--unsupported", "hidden").display)
      .toEqual({ code: false, tests: false, assets: false, docs: false, unsupported: false });
  });

  it("carries Open Connected, the hub trial's second act on a directory: the 2D map's alone, each directory once", () => {
    expect(state("--pin", "src/a.ts", "--open-connected", "lib").openConnected).toEqual(["lib"]);
    expect(state("--pin", "src/a.ts").openConnected).toBeUndefined();
    expect(refusal("--pin", "src/a.ts", "--3d", "--open-connected", "lib")).toBe("--open-connected shows a directory's connected files in the 2D map only; leave out --3d.");
    expect(refusal("--pin", "src/a.ts", "--open-connected", "lib", "--open-connected", "lib")).toBe("--open-connected lib is named twice; name it once.");
  });

  it("carries Show Unsupported Files and Show Code in both 2D and 3D: hidden as asked, shown by default (2026-12-05)", () => {
    expect(state("--pin", "src/a.ts", "--unsupported", "hidden").display.unsupported).toBe(false);
    expect(state("--pin", "src/a.ts", "--unsupported", "shown").display.unsupported).toBe(true);
    expect(state("--pin", "src/a.ts").display.unsupported).toBe(true);
    expect(snapshot("--pin", "src/a.ts", "--unsupported", "hidden").filters.showUnsupported).toBe(false);
    expect(state("--pin", "src/a.ts", "--3d", "--unsupported", "hidden").display.unsupported).toBe(false);
    expect(snapshot("--pin", "src/a.ts", "--3d", "--unsupported", "hidden").filters.showUnsupported).toBe(false);
    expect(refusal("--pin", "src/a.ts", "--unsupported", "gone")).toBe("--unsupported takes shown or hidden.");
    expect(refusal("--pin", "src/a.ts", "--unsupported", "hidden", "--unsupported", "shown")).toBe("--unsupported is given twice; give it once.");
    expect(state("--pin", "src/a.ts").display.code).toBe(true);
    expect(state("--pin", "src/a.ts", "--code", "hidden").display.code).toBe(false);
    expect(state("--pin", "src/a.ts", "--3d", "--code", "hidden").display.code).toBe(false);
    expect(snapshot("--pin", "src/a.ts", "--code", "hidden").filters.showCode).toBe(false);
    expect(refusal("--pin", "src/a.ts", "--code", "gone")).toBe("--code takes shown or hidden.");
  });

  it("asks a path from the newest pin or opened directory to a file, a symbol or a directory, and refuses one with no start or one end", () => {
    expect(state("--pin", "lib/d.ts", "--to", "src/a.ts").destination).toEqual({ file: "src/a.ts" });
    expect(state("--pin", "lib/d.ts", "--to", "src/a.ts#alpha").destination).toEqual({ file: "src/a.ts", symbol: "alpha" });
    expect(state("--open", "lib", "--to", "src").destination).toEqual({ directory: "src" });
    expect(refusal("--to", "src/a.ts")).toBe("--to names the end of a path from the newest pin; give --pin or --open for its start.");
    expect(refusal("--subject", "lib/d.ts", "--to", "src/a.ts")).toContain("give --pin or --open for its start");
    expect(refusal("--pin", "src/a.ts", "--to", "src/a.ts")).toBe("--to src/a.ts is the newest pin, where the path starts, so the path would have one end; name another end.");
    expect(refusal("--open", "src", "--to", "src")).toContain("is the newest pin");
    expect(refusal("--pin", "lib/d.ts", "--to", "src#alpha")).toBe("src is a directory and has no symbol alpha; name a file of it.");
    // The start is the newest item, so a path back to an older pin is a path.
    expect(state("--pin", "src/a.ts", "--pin", "lib/d.ts", "--to", "src/a.ts").destination).toEqual({ file: "src/a.ts" });
  });

  it("writes an address the page's own reader reads back as the state made", () => {
    const made = snapshot("--open", "lib", "--pin", "src/a.ts#alpha", "--3d", "--to", "src/b.ts");
    const read = decompressSnapshot(new URLSearchParams(addressOf(made).slice(1)).get("s")!);
    expect(read.pinSet).toEqual(made.pinSet);
    expect([...read.openDirectories]).toEqual([...made.openDirectories]);
    expect(read.retentionOrder).toEqual(made.retentionOrder);
    expect(read.selectedNodeId).toBe(made.selectedNodeId);
    expect(read.destination).toEqual(made.destination);
    expect(read.filters).toEqual(made.filters);
    expect(read.layout).toEqual(made.layout);
    expect(read.perspective).toBe("3d");
  });

  it("counts a step from the newest pin or opened directory, in the order asked", () => {
    const args = ["--open", "src", "--pin", "lib/d.ts", "--to", "src/a.ts"];
    const second = state(...args, "--step", "2", "--without-tuning");
    expect(second.step).toEqual({ number: 2, file: "src/b.ts" });
    expect(second.subject).toBe("lib/d.ts");
    expect(state(...args).step).toBeUndefined();
    expect(state("--3d", "--open", "lib", "--to", "src/a.ts", "--step", "3").step).toEqual({ number: 3, file: "src/a.ts" });
    expect(state("--pin", "src/a.ts", "--to", "lib", "--step", "3").step).toEqual({ number: 3, file: "lib/d.ts" });
  });

  it("refuses a step without a path, past the end or with no such number", () => {
    const args = ["--pin", "lib/d.ts", "--to", "src/a.ts"];
    expect(refusal("--pin", "lib/d.ts", "--step", "2")).toContain("--to");
    expect(refusal("--pin", "lib/d.ts", "--to", "src/quiet.ts", "--step", "1")).toContain("no path");
    expect(refusal(...args, "--step", "4")).toContain("3 steps");
    for (const invalid of ["0", "1.5", "apple", "9007199254740992"]) {
      expect(refusal(...args, "--step", invalid)).toContain("positive integer");
    }
    expect(refusal(...args, "--step", "2", "--step", "1")).toContain("twice");
  });

  it("expands rows on the named cards without pinning another file", () => {
    const args = ["--pin", "src/b.ts", "--show-symbols", "connected", "src/b.ts", "--show-symbols", "all", "SRC\\A.ts"];
    expect(state(...args, "--without-tuning")).toMatchObject({
      pins: [{ file: "src/b.ts" }], expandedCards: { "src/a.ts": "all", "src/b.ts": "connected" }
    });
    expect(state(...args, "--3d").expandedCards).toEqual(state(...args).expandedCards);
    expect(refusal(...args, "--show-symbols", "connected", "src/a.ts")).toContain("twice");
    expect(refusal(...args, "--show-symbols", "some", "lib/d.ts")).toContain("connected or all");
    expect(refusal(...args, "--show-symbols", "all", "src")).toContain("file");
    expect(refusal(...args, "--show-symbols", "all", "lib/d.ts#delta")).toContain("file");
    expect(refusal(...args, "--show-symbols", "all", "src/absent.ts")).toContain("no file");
  });

  it.each([
    ["--layout", "flow", "--open-connected", "src", "--to", "src/a.ts#alpha"],
    ["--3d", "--layout", "flow", "--pop", "src", "--connected"]
  ])("omits only layout tuning with --without-tuning and %s", (...options) => {
    const read = (...flags: string[]) => {
      const view = snapshot("--open", "lib", "--pin", "src/b.ts#beta", "--tests", "hidden", ...options, ...flags);
      return decompressSnapshot(new URLSearchParams(addressOf(view).slice(1)).get("s")!);
    };
    const normal = read();
    expect(normal.layout).toEqual(layoutSettingsOf(getDefaultTuning()));
    expect(read("--without-tuning")).toEqual({ ...normal, layout: undefined });
  });

  it("can expand a 3D Flow selection to its connected group", () => {
    const args = ["--3d", "--layout", "flow", "--connected"];
    expect(state(...args, "--pin", "src/a.ts").connectedGroup).toBe(true);
    expect(state(...args, "--subject", "src/a.ts").connectedGroup).toBe(true);
    expect(state(...args, "--open", "lib").connectedGroup).toBe(true);
    expect(state("--3d", "--layout", "flow", "--pin", "src/a.ts")).not.toHaveProperty("connectedGroup");
    expect(() => state("--pin", "src/a.ts", "--connected")).toThrow("--connected");
    expect(() => state("--pin", "src/a.ts", "--3d", "--connected")).toThrow("--connected");
    expect(() => state(...args, "--open", ".")).toThrow("--connected");
    expect(() => state(...args, "--pin", "src/a.ts", "--to", "src/b.ts")).toThrow("--connected");
  });

  it("pops 3D directory bubbles with repeatable --pop, validates against the Live Doc graph, and refuses invalid combinations (2026-12-01)", () => {
    expect(parseLinkArgs(["--3d", "--pin", "src/a.ts", "--pop", "lib", "--pop", "src"]).popped).toEqual(["lib", "src"]);
    expect(() => parseLinkArgs(["--3d", "--pin", "src/a.ts", "--pop"])).toThrow("--pop takes a value.");

    // Popping a neighbour directory, a pinned directory, and the scan root all validate and round-trip through the URL.
    const made = snapshot("--3d", "--layout", "flow", "--open", "src", "--pop", "src", "--pop", "lib");
    expect([...(made.poppedDirectories ?? [])].sort()).toEqual(["lib", "src"]);
    expect(state("--3d", "--layout", "flow", "--open", "src", "--pop", "src", "--pop", "lib").popped).toEqual(["lib", "src"]);
    const read = decompressSnapshot(new URLSearchParams(addressOf(made).slice(1)).get("s")!);
    expect([...(read.poppedDirectories ?? [])].sort()).toEqual(["lib", "src"]);
    expect(state("--3d", "--layout", "flow", "--pin", "src/a.ts", "--pop", ".").popped).toEqual([""]);

    // Refusals: without --3d, in the Structure layout (named or by default), unknown directory, file instead of
    // directory, duplicate --pop.
    expect(refusal("--pin", "src/a.ts", "--pop", "lib")).toBe("--pop opens bubbles in the 3D map only; add --3d, or leave it out for the 2D map.");
    for (const layout of [["--layout", "structure"], []]) {
      expect(refusal("--pin", "src/a.ts", "--3d", ...layout, "--pop", "lib"))
        .toBe("--pop opens bubbles in the Flow layout only; add --layout flow, or open folders with --open in the Structure layout.");
    }
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "nowhere")).toContain("holds no file or directory at nowhere");
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "src/b.ts")).toBe("src/b.ts is a file: pin it with --pin src/b.ts.");
    expect(refusal("--pin", "src/a.ts", "--3d", "--layout", "flow", "--pop", "lib", "--pop", "lib/")).toBe("--pop lib/ is named twice; name it once.");
  });

  it("carries --connections shown|hidden for Quiet Isolate and 3D/Structure resting wires, omitting surface defaults (2026-12-15)", () => {
    // 2D Flow defaults to shown, so --connections hidden encodes an explicit override while --connections shown omits sc.
    expect(state("--pin", "src/a.ts", "--connections", "hidden").connections).toBe(false);
    expect(state("--pin", "src/a.ts", "--connections", "shown")).not.toHaveProperty("connections");
    expect(state("--pin", "src/a.ts")).not.toHaveProperty("connections");

    // 2D Structure, 3D Flow, and 3D Structure default to hidden, so --connections shown encodes an explicit override.
    expect(state("--open", "src", "--connections", "shown").connections).toBe(true);
    expect(state("--open", "src", "--connections", "hidden")).not.toHaveProperty("connections");
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow", "--connections", "shown").connections).toBe(true);
    expect(state("--pin", "src/a.ts", "--3d", "--layout", "flow", "--connections", "hidden")).not.toHaveProperty("connections");
    expect(state("--pin", "src/a.ts", "--3d", "--connections", "shown").connections).toBe(true);

    // Round-trip through compressSnapshot/decompressSnapshot matches snapshot.showConnections.
    const quiet = snapshot("--pin", "src/a.ts", "--connections", "hidden");
    expect(decompressSnapshot(new URLSearchParams(addressOf(quiet).slice(1)).get("s")!).showConnections).toBe(false);
    const resting3d = snapshot("--pin", "src/a.ts", "--3d", "--layout", "flow", "--connections", "shown");
    expect(decompressSnapshot(new URLSearchParams(addressOf(resting3d).slice(1)).get("s")!).showConnections).toBe(true);

    // Refusals: unknown value and duplicate flag.
    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--connections", "off"])).toThrow("--connections takes shown or hidden.");
    expect(() => parseLinkArgs(["--pin", "src/a.ts", "--connections", "shown", "--connections", "hidden"])).toThrow("--connections is given twice; give it once.");
  });
});

describe("addressOf", () => {
  const made = () => snapshot("--pin", "src/a.ts");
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
    const compressed = compressSnapshot(view);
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

  it("is the same for the same request", () => {
    expect(addressOf(snapshot("--pin", "src/a.ts", "--open", "lib", "--3d"))).toBe(addressOf(snapshot("--pin", "src/a.ts", "--open", "lib", "--3d")));
  });
});
