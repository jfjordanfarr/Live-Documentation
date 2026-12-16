import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";

import { graphFilesByPath, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { LINK_FORMAT, packLink } from "../../../packages/explorer/src/client/persistence/link-format";
import { encodeViewCode } from "../../../packages/explorer/src/client/persistence/view-code";
import { EXIT_COULD_NOT_ASK, EXIT_FOUND, EXIT_VIEW_INCOMPLETE } from "./emit";
import { evaluateInspectView, formatViewLineName, MAX_VIEW_TEXT_NAME_CHARS } from "./view";

function sampleGraph(): LiveDocGraph {
  const fileA: GraphFile = {
    codePath: "src/app.ts",
    archetype: "implementation",
    entries: [],
    authored: "",
    description: "App entry",
    symbols: [
      {
        name: "run",
        slug: "run",
        kind: "function",
        flags: [],
        references: [],
        sections: []
      }
    ],
    dependencies: [],
    edges: [{ to: "src/store.ts", kind: "import", label: "load", from: "run", toSymbol: "load" }],
    outbound: ["src/store.ts"],
    inbound: [],
    citedBy: []
  };
  const fileB: GraphFile = {
    codePath: "src/store.ts",
    archetype: "implementation",
    entries: [],
    authored: "",
    description: "Store",
    symbols: [
      {
        name: "load",
        slug: "load",
        kind: "function",
        flags: [],
        references: [],
        sections: []
      }
    ],
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: ["src/app.ts"],
    citedBy: []
  };
  const files = graphFilesByPath();
  files[fileA.codePath] = fileA;
  files[fileB.codePath] = fileB;
  return { root: ".live-documentation", files };
}

describe("inspect --view evaluator", () => {
  it("accepts ld: view codes, query/hash URLs, bare packed codes, and plain addresses with exit 0 when complete", () => {
    const graph = sampleGraph();
    const packed = packLink({
      scan: "1234abcd",
      ask: {
        subject: "src/app.ts",
        held: ["src/app.ts#run", "src/store.ts"],
        to: "src/store.ts"
      },
      start: { picture: "cards", arranged: "flow" }
    });

    for (const input of [
      encodeViewCode(packed),
      `/?s=${packed}`,
      `file:///tmp/share.html#s=${packed}`,
      `https://example.test/explorer/?s=${packed}`,
      packed
    ]) {
      const out = evaluateInspectView(input, graph, { scanHash: "1234abcd", json: true });
      expect(out.exitCode).toBe(EXIT_FOUND);
      expect(out.stderr).toBe("");
      const parsed = JSON.parse(out.stdout);
      expect(parsed.kind).toBe("view");
      expect(parsed.format).toBe(LINK_FORMAT);
      expect(parsed.scan).toBe("1234abcd");
      expect(parsed.currentScan).toBe("1234abcd");
      expect(parsed.scanMatches).toBe(true);
      expect(parsed.state.ask.subject).toBe("src/app.ts");
      expect(parsed.notFound).toEqual([]);
      expect(parsed.ambiguous).toEqual([]);
      expect(parsed.droppedSettings).toEqual([]);
    }

    const plain = evaluateInspectView("/?view=local&mode=3d&node=src/app.ts", graph, { scanHash: "1234abcd" });
    expect(plain.exitCode).toBe(EXIT_FOUND);
    expect(plain.stdout).toContain("View: 3D Local Map (flow)");
    expect(plain.stdout).toContain("Subject: src/app.ts");
  });

  it("exits 0 with a calm stderr note on scan mismatch and lists skipped retired settings", () => {
    const graph = sampleGraph();
    const raw = JSON.stringify({
      v: 4,
      scan: "aaaaaaaa",
      ask: { subject: "src/app.ts", held: ["src/app.ts"] },
      start: { picture: "cards", arranged: "flow" },
      look: { settings: { localMap: { retiredSpacing: 12 } } }
    });
    const packed = compressToEncodedURIComponent(raw);

    const textOut = evaluateInspectView(`ld:${packed}`, graph, { scanHash: "bbbbbbbb" });
    expect(textOut.exitCode).toBe(EXIT_FOUND);
    expect(textOut.stderr).toContain("aaaaaaaa");
    expect(textOut.stderr).toContain("bbbbbbbb");
    expect(textOut.stdout).toContain("Scan: link aaaaaaaa, this scan bbbbbbbb (different scan)");
    expect(textOut.stdout).toContain("Skipped settings (1): localMap.retiredSpacing");

    const jsonOut = evaluateInspectView(`ld:${packed}`, graph, { scanHash: "bbbbbbbb", json: true });
    expect(jsonOut.exitCode).toBe(EXIT_FOUND);
    const parsed = JSON.parse(jsonOut.stdout);
    expect(parsed.scanMatches).toBe(false);
    expect(parsed.droppedSettings).toEqual(["localMap.retiredSpacing"]);
  });

  it("exits 5 when valid link names are missing, capping long absent names in text while preserving lossless JSON", () => {
    const graph = sampleGraph();
    const longPath = `${"deep/".repeat(60)}missing.ts`;
    expect(longPath.length).toBeGreaterThan(MAX_VIEW_TEXT_NAME_CHARS);
    const packed = packLink({
      ask: {
        subject: "src/app.ts",
        held: ["src/app.ts", longPath]
      },
      start: { picture: "cards", arranged: "flow" }
    });

    const textOut = evaluateInspectView(`ld:${packed}`, graph, { scanHash: "1234abcd" });
    expect(textOut.exitCode).toBe(EXIT_VIEW_INCOMPLETE);
    expect(textOut.stdout).toContain("Not in this scan (1):");
    expect(textOut.stdout).toContain(`(${longPath.length} chars)`);

    const jsonOut = evaluateInspectView(`ld:${packed}`, graph, { scanHash: "1234abcd", json: true });
    expect(jsonOut.exitCode).toBe(EXIT_VIEW_INCOMPLETE);
    const parsed = JSON.parse(jsonOut.stdout);
    expect(parsed.notFound).toEqual([{ field: "held", text: longPath, why: "not in this scan" }]);
    expect(parsed.summary.absentNames).toEqual([longPath]);
  });

  it("refuses format 3, bombs, and non-links with exit 1, empty stdout, and one-line stderr echoing nothing", () => {
    const graph = sampleGraph();
    const v3 = compressToEncodedURIComponent(JSON.stringify({ v: 3, p: { i: ["secret-token-xyz"] } }));
    const v3Out = evaluateInspectView(`ld:${v3}`, graph);
    expect(v3Out.exitCode).toBe(EXIT_COULD_NOT_ASK);
    expect(v3Out.stdout).toBe("");
    expect(v3Out.stderr).toBe("This link is in format 3. This version reads format 4.");
    expect(v3Out.stderr).not.toContain("secret-token-xyz");

    const garbage = "secret-untrusted-string-with-\x1b[31m-and-newline\nnext";
    const badOut = evaluateInspectView(garbage, graph);
    expect(badOut.exitCode).toBe(EXIT_COULD_NOT_ASK);
    expect(badOut.stdout).toBe("");
    expect(badOut.stderr).toBe("This is not a Live Documentation link or view code.");
    expect(badOut.stderr).not.toContain("secret");
  });

  it("sanitizes single-line terminal names against controls, line breaks, and bidi marks without splitting escapes", () => {
    const hostile = `a\nb\rc\u2028d\u2029e\u001b[31mf\u009bg\u202eh`;
    const formatted = formatViewLineName(hostile);
    // eslint-disable-next-line no-control-regex
    expect(formatted).not.toMatch(/[\r\n\u2028\u2029\u001b\u009b\u202e]/u);
    expect(formatted.split("\n")).toHaveLength(1);

    // Ensure truncation right on an escape boundary does not leave a dangling `\u00` fragment.
    const boundary = `${"x".repeat(MAX_VIEW_TEXT_NAME_CHARS - 2)}\u202e${"y".repeat(20)}`;
    const cut = formatViewLineName(boundary);
    expect(cut).toContain(`(${boundary.length} chars)`);
    expect(cut).not.toMatch(/\\u[0-9a-f]{0,3}\u2026/u);
  });
});
