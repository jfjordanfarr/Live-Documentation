import { describe, expect, it } from "vitest";

import {
  DEFAULT_AUTHORED_BLOCK,
  LiveDocSyntaxError,
  authoredBlockOf,
  documentationReferenceLine,
  encodeLinkPath,
  everyLineUnread,
  mostLinesUnread,
  parseLiveDoc,
  readDocumentationReference,
  renderLiveDoc,
  unreadLinesWords,
  type DocumentationReference,
  type LiveDoc
} from "./document";

/** A doc that uses every production of the grammar once. */
const FULL: LiveDoc = {
  codePath: "src/widgets/widget.ts",
  layer: 4,
  archetype: "implementation",
  entries: [
    { reason: "program", symbol: { name: "main", link: "#symbol-main" } },
    { reason: "command", command: "build", declarer: { label: "package.json", link: "../../package.json.md" } },
    { reason: "module", declarer: { label: "src/widgets/package.json", link: "./package.json.md" } },
    { reason: "opening", symbol: { name: "GET api/widgets", link: "#symbol-get-apiwidgets" } },
    { reason: "tooling" },
    { reason: "declared" }
  ],
  generatedAt: "2026-09-27T12:00:00.000Z",
  authored: ["### Purpose", "Draws widgets.", "", "### Notes", "- Keep it small.", "- A line with `code` and a [link](../other.md)."].join("\n"),
  symbols: [
    {
      name: "Widget",
      slug: "symbol-widget",
      kind: "interface",
      flags: [],
      source: { path: "../../../../src/widgets/widget.ts", line: 3 },
      references: [
        { role: "Extends", types: [{ name: "Shape", link: "./shape.ts.md#symbol-shape" }] }
      ],
      sections: [
        { title: "Summary", body: ["A widget."] },
        { title: "Remarks", body: ["First paragraph.", "", "Second paragraph."] }
      ]
    },
    {
      name: "draw (function)",
      slug: "symbol-draw-function",
      kind: "function",
      flags: ["default", "type-only"],
      source: { path: "../../../../src/widgets/widget.ts", line: 10 },
      references: [
        { role: "Returns", types: [{ name: "Widget", link: "#symbol-widget", array: true }, { name: "Error" }] },
        { role: "Parameters", parameters: [
          { name: "items", types: [{ name: "Widget", link: "#symbol-widget", array: true }] },
          { name: "options", types: [{ name: "DrawOptions" }, { name: "Result", promise: true }] }
        ] },
        { role: "Implements", types: [{ name: "Drawable", link: "./drawable.ts.md#symbol-drawable" }] },
        { role: "Constraints", types: [{ name: "Number", link: "../stock/quantity.go.md#symbol-number" }] }
      ],
      sections: [
        { title: "Parameters", body: ["- `items`: the widgets", "- `options`: _Not documented_"] },
        { title: "Examples", body: ["Draw one:", "", "```ts", "#### not a heading", "draw([widget]);", "```"] },
        { title: "Links", body: ["- [docs](https://example.test)", "- `Shape` — the base"] }
      ]
    },
    { name: "SIZE", slug: "symbol-size", kind: "const", flags: [], references: [], sections: [] }
  ],
  dependencies: [
    { label: "shape.Shape", link: "./shape.ts.md#symbol-shape", qualifiers: [] },
    { label: "types.DrawOptions", link: "./types.ts.md#symbol-drawoptions", qualifiers: ["type-only"] },
    { label: "index.Widget", link: "./index.ts.md#symbol-widget", qualifiers: ["re-export", "type-only"] },
    { label: "node:path", qualifiers: [] },
    { label: "node:fs", symbols: ["Dirent"], qualifiers: ["type-only"] },
    { label: "vitest", symbols: ["describe", "expect", "it"], qualifiers: [] }
  ],
  leftUnlinked: [
    { reason: "names several scripts create, left unlinked", names: ["dbo.GetWidgets"] },
    { reason: "type names several projects in reach declare, left unlinked", names: ["Shape.Area", "a `quoted` name"] }
  ],
  citedBy: [
    { label: "README.md", link: "../../../../README.md" },
    { label: "docs/widgets.md", link: "../../../../docs/widgets.md" }
  ],
  reExports: [
    { name: "Circle", slug: "symbol-circle", from: { label: "circle", link: "./circle.ts.md#symbol-circle" }, flags: [] },
    { name: "Square", slug: "symbol-square", from: { label: "square", link: "./square.ts.md#symbol-square" }, flags: ["type-only"] },
    { name: "Vendor", slug: "symbol-vendor", flags: [] }
  ]
};

const EMPTY: LiveDoc = {
  codePath: "assets/logo.png",
  layer: 4,
  archetype: "asset",
  entries: [],
  authored: DEFAULT_AUTHORED_BLOCK,
  symbols: [],
  dependencies: []
};

describe("the Live Doc grammar", () => {
  it("renders a doc and reads it back unchanged", () => {
    const text = renderLiveDoc(FULL);
    expect(parseLiveDoc(text)).toEqual(FULL);
    expect(renderLiveDoc(parseLiveDoc(text))).toBe(text);
  });

  it("renders and reads back Opening and Contract binding lines on public symbols", () => {
    const doc: LiveDoc = {
      ...EMPTY,
      codePath: "src/PaymentsController.cs",
      archetype: "implementation",
      symbols: [
        {
          name: "GetAlive",
          slug: "symbol-getalive",
          kind: "method",
          flags: [],
          source: { path: "../../src/PaymentsController.cs", line: 12 },
          openings: [
            { name: "GET alive", kind: "route" },
            { name: "GET now", kind: "route" }
          ],
          references: [],
          sections: []
        },
        {
          name: "IPaymentHub",
          slug: "symbol-ipaymenthub",
          kind: "interface",
          flags: [],
          contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }],
          references: [],
          sections: []
        }
      ]
    };
    const text = renderLiveDoc(doc);
    expect(text).toContain("- Opening: `GET alive` (route)");
    expect(text).toContain("- Opening: `GET now` (route)");
    expect(text).toContain("- Contract: `{http://estate.example/payments/hub}IPaymentHub` (service-contract)");
    expect(parseLiveDoc(text)).toEqual(doc);
    expect(renderLiveDoc(parseLiveDoc(text))).toBe(text);
  });

  it("renders and reads back what holds a row and its reduced parameters, each as code so no angle bracket reads as a tag", () => {
    const row = (slug: string, owner: string | undefined, reducedParameters: string | undefined): LiveDoc["symbols"][number] => ({
      name: `Get (method overload ${slug})`,
      slug: `symbol-get-method-overload-${slug}`,
      kind: "method",
      flags: [],
      ...(owner === undefined ? {} : { owner }),
      ...(reducedParameters === undefined ? {} : { reducedParameters }),
      references: [],
      sections: []
    });
    const doc: LiveDoc = {
      ...EMPTY,
      codePath: "src/Orders.cs",
      archetype: "implementation",
      symbols: [
        row("1", "Orders", "<T>(string,List<int>?)"),
        row("2", "Orders.Lines", undefined),
        row("3", undefined, "()"),
        row("4", undefined, "(Money*[],...)")
      ]
    };
    const text = renderLiveDoc(doc);
    expect(text).toContain("- Owner: `Orders`\n- Parameter Types: `<T>(string,List<int>?)`");
    expect(text).toContain("- Owner: `Orders.Lines`");
    expect(text).toContain("- Parameter Types: `(Money*[],...)`");
    // No line of the page carries a bare `<T>`: outside a code span a Markdown reader may take it for a tag.
    expect(text.split("\n").filter((line) => line.includes("<T>") && !/`[^`]*<T>[^`]*`/u.test(line))).toEqual([]);
    expect(parseLiveDoc(text)).toEqual(doc);
    expect(renderLiveDoc(parseLiveDoc(text))).toBe(text);
    // As in the stored scan, a line that is there says something: an empty holder or an empty list is refused, not read as none.
    expect(() => parseLiveDoc(text.replace("- Owner: `Orders.Lines`", "- Owner: `\"\"`"))).toThrow(LiveDocSyntaxError);
    expect(() => parseLiveDoc(text.replace("- Parameter Types: `()`", "- Parameter Types: `\"\"`"))).toThrow(LiveDocSyntaxError);
    expect(() => parseLiveDoc(text.replace("- Owner: `Orders.Lines`", "- Owner: `Orders.Lines` and more"))).toThrow(LiveDocSyntaxError);
  });

  it("renders and reads back (left out) dependency qualifiers on imports, type-only imports and re-exports", () => {
    const doc: LiveDoc = {
      ...EMPTY,
      codePath: "src/index.ts",
      archetype: "implementation",
      dependencies: [
        { label: "../assets/logo.png", qualifiers: ["left out"] },
        { label: "../generated/api", qualifiers: ["re-export", "left out"] },
        { label: "../generated/types", symbols: ["Thing"], qualifiers: ["type-only", "left out"] }
      ]
    };
    const text = renderLiveDoc(doc);
    expect(text).toContain("- `../assets/logo.png` (left out)\n");
    expect(text).toContain("- `../generated/api` (re-export, left out)\n");
    expect(text).toContain("- `../generated/types` - `Thing` (type-only, left out)\n");
    expect(parseLiveDoc(text)).toEqual(doc);
  });

  it("renders an empty doc with the placeholder lines and reads it back", () => {
    const text = renderLiveDoc(EMPTY);
    expect(text).toContain("_No public symbols detected_");
    expect(text).toContain("_No dependencies documented yet_");
    expect(text).not.toContain("Re-Exported");
    expect(text).not.toContain("Cited By");
    expect(parseLiveDoc(text)).toEqual(EMPTY);
  });

  it("writes the Cited By section after the Dependencies and before the Re-Exported Symbol Anchors, each present on its own", () => {
    const text = renderLiveDoc(FULL);
    const order = ["Public Symbols", "Dependencies", "Cited By", "Re-Exported Symbol Anchors"].map((name) => text.indexOf(`<!-- LIVE-DOC:BEGIN ${name} -->`));
    expect(order.every((at, index) => at > (order[index - 1] ?? -1))).toBe(true);
    expect(text).toContain([
      "<!-- LIVE-DOC:BEGIN Cited By -->",
      "### Cited By",
      "- [`README.md`](../../../../README.md)",
      "- [`docs/widgets.md`](../../../../docs/widgets.md)",
      "<!-- LIVE-DOC:END Cited By -->"
    ].join("\n"));
    const cited = { ...EMPTY, citedBy: FULL.citedBy };
    expect(parseLiveDoc(renderLiveDoc(cited))).toEqual(cited);
    const { reExports, ...withoutReExports } = FULL;
    void reExports;
    expect(parseLiveDoc(renderLiveDoc(withoutReExports))).toEqual(withoutReExports);
  });

  it("writes what the file left unlinked after the Dependencies, each reason once with its names beneath it, and reads it back", () => {
    const text = renderLiveDoc(FULL);
    const order = ["Dependencies", "Left Unlinked", "Cited By"].map((name) => text.indexOf(`<!-- LIVE-DOC:BEGIN ${name} -->`));
    expect(order.every((at, index) => at > (order[index - 1] ?? -1))).toBe(true);
    expect(text).toContain([
      "<!-- LIVE-DOC:BEGIN Left Unlinked -->",
      "### Left Unlinked",
      "- names several scripts create, left unlinked",
      "  - `dbo.GetWidgets`",
      "- type names several projects in reach declare, left unlinked",
      "  - `Shape.Area`",
      "  - ``a `quoted` name``",
      "<!-- LIVE-DOC:END Left Unlinked -->"
    ].join("\n"));
    const alone = { ...EMPTY, leftUnlinked: FULL.leftUnlinked };
    expect(parseLiveDoc(renderLiveDoc(alone))).toEqual(alone);
    // Nothing to say, no section: every other doc keeps its bytes.
    expect(renderLiveDoc({ ...EMPTY, leftUnlinked: [] })).toBe(renderLiveDoc(EMPTY));
    // The reason's own commas and parentheses are its words, never the grammar's.
    const asmx = { ...EMPTY, leftUnlinked: [{ reason: "ASMX services whose class gives no contract of its own (a [WebService] name, a proxy), left without a door", names: ["Esquel.Proxy"] }] };
    expect(parseLiveDoc(renderLiveDoc(asmx))).toEqual(asmx);
  });

  it("refuses a reason it could not read back as itself, a reason with no name, and a name with no reason", () => {
    for (const reason of ["", " leading", "trailing ", "two\nlines", "a b", "a\u0085", "\u0085", "a\u0000b", "a\u001bb", "a\ud800b"]) {
      expect(() => renderLiveDoc({ ...EMPTY, leftUnlinked: [{ reason, names: ["x"] }] }), JSON.stringify(reason)).toThrow(/cannot write the reason/u);
    }
    expect(() => renderLiveDoc({ ...EMPTY, leftUnlinked: [{ reason: "why", names: [] }] })).toThrow(/with 0 name/u);
    const written = renderLiveDoc({ ...EMPTY, leftUnlinked: [{ reason: "why", names: ["x"] }, { reason: "why not", names: ["y"] }] });
    expect(() => parseLiveDoc(written.replace("  - `x`\n", ""))).toThrow(/unexpected line left unlinked/u);
    expect(() => parseLiveDoc(written.replace("  - `y`\n", ""))).toThrow(/no name beneath it/u);
    expect(() => parseLiveDoc(written.replace("- why\n", ""))).toThrow(/unexpected name left unlinked/u);
    expect(() => parseLiveDoc(written.replace("  - `x`", "  - x"))).toThrow(/unexpected name left unlinked/u);
  });

  it("refuses a Cited By line it cannot read", () => {
    const text = renderLiveDoc({ ...EMPTY, citedBy: [{ label: "README.md", link: "../README.md" }] }).replace("- [`README.md`](../README.md)", "- README.md");
    expect(() => parseLiveDoc(text)).toThrow(/line 28: unexpected Cited By line/u);
  });

  it("writes exactly the shape the generator has always written", () => {
    expect(renderLiveDoc(EMPTY)).toBe([
      "# `assets/logo.png`",
      "",
      "## Metadata",
      "- Layer: 4",
      "- Archetype: asset",
      "- Code Path: `assets/logo.png`",
      "",
      "## Authored",
      "### Purpose",
      "_Pending authored purpose_",
      "",
      "### Notes",
      "_Pending notes_",
      "",
      "## Generated",
      "<!-- LIVE-DOC:BEGIN Public Symbols -->",
      "### Public Symbols",
      "_No public symbols detected_",
      "<!-- LIVE-DOC:END Public Symbols -->",
      "",
      "<!-- LIVE-DOC:BEGIN Dependencies -->",
      "### Dependencies",
      "_No dependencies documented yet_",
      "<!-- LIVE-DOC:END Dependencies -->",
      ""
    ].join("\n"));
  });

  it("writes the Entry lines between the Code Path and the Generated At, one per reason with its evidence", () => {
    const lines = renderLiveDoc(FULL).split("\n");
    const codePath = lines.indexOf("- Code Path: `src/widgets/widget.ts`");
    expect(lines.slice(codePath + 1, codePath + 8)).toEqual([
      "- Entry: program [`main`](#symbol-main)",
      "- Entry: command `build` of [`package.json`](../../package.json.md)",
      "- Entry: module of [`src/widgets/package.json`](./package.json.md)",
      "- Entry: opening [`GET api/widgets`](#symbol-get-apiwidgets)",
      "- Entry: tooling",
      "- Entry: declared",
      "- Generated At: 2026-09-27T12:00:00.000Z"
    ]);
  });

  it("writes the lines its reader could not read after the Entry lines, and reads them back; none, no line", () => {
    const doc: LiveDoc = { ...EMPTY, entries: [{ reason: "program" }], unreadLines: [{ from: 1, to: 1 }, { from: 3, to: 40 }, { from: 52, to: 52 }] };
    const text = renderLiveDoc(doc);
    expect(text).toContain("- Entry: program\n- Unread Lines: 1, 3-40, 52\n");
    expect(parseLiveDoc(text)).toEqual(doc);
    expect(renderLiveDoc({ ...EMPTY, unreadLines: [] })).toBe(renderLiveDoc(EMPTY));
    expect(renderLiveDoc(EMPTY)).not.toContain("Unread Lines");
  });

  it("says after the runs a file its reader read none of, and reads that back as a fact of its own (2026-12-04)", () => {
    const doc: LiveDoc = { ...EMPTY, unreadLines: [{ from: 1, to: 128 }], unreadWhole: true };
    const text = renderLiveDoc(doc);
    expect(text).toContain("- Unread Lines: 1-128 (the whole file)\n");
    expect(parseLiveDoc(text)).toEqual(doc);
    expect(unreadLinesWords([{ from: 2, to: 5 }, { from: 7, to: 9 }], true)).toBe("2-5, 7-9 (the whole file)");
    expect(unreadLinesWords([{ from: 2, to: 5 }], undefined)).toBe("2-5");
    // The words alone are no runs.
    expect(() => parseLiveDoc(text.replace("1-128 (the whole file)", "(the whole file)"))).toThrow(/not runs of lines/u);
  });

  it("calls a file unread whole when its runs hold every line that holds anything, counted at line feeds", () => {
    expect(everyLineUnread("a\nb\nc\n", [{ from: 1, to: 3 }])).toBe(true);
    // A line of spaces, or the empty end after the last line feed, holds nothing.
    expect(everyLineUnread("a\n  \nc\n", [{ from: 1, to: 1 }, { from: 3, to: 3 }])).toBe(true);
    expect(everyLineUnread("a\nb\nc\n", [{ from: 1, to: 2 }])).toBe(false);
    expect(everyLineUnread("a\nb\nc", [{ from: 2, to: 3 }])).toBe(false);
    // A carriage return alone is no line to the runs, as it is none to a grammar's rows.
    expect(everyLineUnread("a\rb\nc", [{ from: 1, to: 2 }])).toBe(true);
    expect(everyLineUnread("", [{ from: 1, to: 1 }])).toBe(false);
    expect(everyLineUnread("a\n", [])).toBe(false);
    expect(mostLinesUnread("a\nb\n\nc\nd\n", [{ from: 1, to: 2 }])).toBe(false);
    expect(mostLinesUnread("a\nb\n\nc\nd\n", [{ from: 1, to: 4 }])).toBe(true);
    expect(mostLinesUnread("", [{ from: 1, to: 1 }])).toBe(false);
  });

  it("refuses Unread Lines that are not runs of lines in order and apart, each written in its one form", () => {
    const text = renderLiveDoc(EMPTY);
    const withLine = (line: string): string => text.replace("- Code Path: `assets/logo.png`\n", `- Code Path: \`assets/logo.png\`\n${line}\n`);
    expect(parseLiveDoc(withLine("- Unread Lines: 7, 9-12")).unreadLines).toEqual([{ from: 7, to: 7 }, { from: 9, to: 12 }]);
    for (const runs of ["0", "3-3", "5-4", "9, 3", "3-5, 6", "3-5,7", "x", "03", "3 - 5"]) {
      expect(() => parseLiveDoc(withLine(`- Unread Lines: ${runs}`)), runs).toThrow(/line 7: the Unread Lines are not runs of lines in order and apart/u);
    }
  });

  it("reads a program entry with a bare symbol, or with none, back as written", () => {
    const forms: LiveDoc["entries"][] = [[{ reason: "program" }], [{ reason: "program", symbol: { name: "main" } }]];
    for (const entries of forms) {
      const doc: LiveDoc = { ...EMPTY, entries };
      const text = renderLiveDoc(doc);
      expect(text).toContain(entries[0].symbol ? "- Entry: program `main`\n" : "- Entry: program\n");
      expect(parseLiveDoc(text)).toEqual(doc);
    }
  });

  it("refuses an Entry line whose evidence does not fit its reason", () => {
    const text = renderLiveDoc(EMPTY);
    const withLine = (line: string): string => text.replace("- Code Path: `assets/logo.png`\n", `- Code Path: \`assets/logo.png\`\n${line}\n`);
    expect(() => parseLiveDoc(withLine("- Entry: opening `GET api/widgets`"))).toThrow(/line 7: unexpected evidence on the opening entry/u);
    expect(() => parseLiveDoc(withLine("- Entry: command `build`"))).toThrow(/unexpected evidence on the command entry/u);
    expect(() => parseLiveDoc(withLine("- Entry: module [`package.json`](../package.json.md)"))).toThrow(/unexpected evidence on the module entry/u);
    expect(() => parseLiveDoc(withLine("- Entry: tooling by hand"))).toThrow(/unexpected evidence on the tooling entry/u);
    expect(() => parseLiveDoc(withLine("- Entry: program main"))).toThrow(/unexpected evidence on the program entry/u);
    expect(() => parseLiveDoc(withLine("- Entry: whim"))).toThrow(LiveDocSyntaxError);
  });

  it("names the line of anything outside the grammar", () => {
    const lines = renderLiveDoc(FULL).split("\n");
    const detail = lines.findIndex((line) => line === "- Type: interface");
    lines.splice(detail + 1, 0, "- Colour: blue");
    expect(() => parseLiveDoc(lines.join("\n"))).toThrow(LiveDocSyntaxError);
    expect(() => parseLiveDoc(lines.join("\n"))).toThrow(`line ${detail + 2}: unexpected detail line "- Colour: blue"`);
  });

  it("refuses a dependency line it cannot read", () => {
    const text = renderLiveDoc(EMPTY).replace("_No dependencies documented yet_", "- something unlinked without code spans");
    expect(() => parseLiveDoc(text)).toThrow(/unexpected dependency line/u);
  });

  it("refuses a section that belongs to another symbol", () => {
    const text = renderLiveDoc(FULL).replace("##### `Widget` — Remarks", "##### `Other` — Remarks");
    expect(() => parseLiveDoc(text)).toThrow(/section of Other under Widget/u);
  });

  it("refuses a missing section marker", () => {
    const text = renderLiveDoc(EMPTY).replace("<!-- LIVE-DOC:END Dependencies -->\n", "");
    expect(() => parseLiveDoc(text)).toThrow(/the end of Dependencies never comes/u);
  });

  it("refuses text after the last section and text without a final newline", () => {
    expect(() => parseLiveDoc(`${renderLiveDoc(EMPTY)}stray\n`)).toThrow(/text after the last generated section/u);
    expect(() => parseLiveDoc(renderLiveDoc(EMPTY).trimEnd())).toThrow(/must end with a newline/u);
  });

  it("writes a value its plain form cannot carry as a JSON string, every other as before, and reads each back as itself", () => {
    const doc: LiveDoc = {
      ...EMPTY,
      codePath: "we\nird.ts",
      entries: [
        { reason: "command", command: "a`b", declarer: { label: "d`x/package.json", link: "./d`x/package.json.md" } },
        { reason: "command", command: "", declarer: { label: "package.json", link: "./package.json.md" } },
        { reason: "command", command: "a\nb", declarer: { label: "app/(auth)/package.json", link: "./app/(auth)/package.json.md" } }
      ],
      symbols: ["a\nb", "", '""', "\ud800", "plain"].map((name, index) => ({ name, slug: `symbol-${index}`, kind: "key", flags: [], references: [], sections: [] })),
      dependencies: [
        { label: "b", link: "./app/(auth)/b.ts.md#symbol-b", qualifiers: ["type-only"] },
        { label: "a`b", symbols: ["x, y", "z"], qualifiers: [] }
      ]
    };
    const text = renderLiveDoc(doc);
    const lines = text.split("\n");
    for (const line of [
      '# `"we\\nird.ts"`',
      '- Code Path: `"we\\nird.ts"`',
      "- Entry: command ``a`b`` of [``d`x/package.json``](./d`x/package.json.md)",
      '- Entry: command `""` of [`package.json`](./package.json.md)',
      '- Entry: command `"a\\nb"` of [`app/(auth)/package.json`]("./app/(auth)/package.json.md")',
      '#### `"a\\nb"` {#symbol-0}',
      '#### `""` {#symbol-1}',
      '#### `"\\"\\""` {#symbol-2}',
      '#### `"\\ud800"` {#symbol-3}',
      "#### `plain` {#symbol-4}",
      '- [`b`]("./app/(auth)/b.ts.md#symbol-b") (type-only)',
      "- ``a`b`` - `x, y`, `z`"
    ]) {
      expect(lines).toContain(line);
    }
    expect(parseLiveDoc(Buffer.from(text, "utf8").toString("utf8"))).toEqual(doc);
  });

  it("quotes a path whose plain form would begin with a double quote, which the reader would take for a quoted value", () => {
    // A file at the root named `"q".ts`: its plain title would begin with `"`, the quoted form's first character.
    const doc: LiveDoc = { ...EMPTY, codePath: '"q".ts' };
    const text = renderLiveDoc(doc);
    expect(text.split("\n")[0]).toBe('# `"\\"q\\".ts"`');
    expect(parseLiveDoc(text)).toEqual(doc);
  });

  it("percent-encodes an ampersand in a link's path, since CommonMark reads `&amp;` in a target as `&`", () => {
    expect(encodeLinkPath("notes/Q&amp;A.md")).toBe("notes/Q%26amp;A.md");
    expect(encodeLinkPath("R&D/plan (draft) #2?.md")).toBe("R%26D/plan%20%28draft%29%20%232%3F.md");
    // A browser, or the markdown links module, reads it back as the path.
    expect(decodeURIComponent(encodeLinkPath("R&D/plan (draft) #2?.md"))).toBe("R&D/plan (draft) #2?.md");
  });

  it("writes a link whose path holds a lone surrogate, which no URL can hold, as a JSON string, and reads it back", () => {
    // Deliberate: the one rule of every slot, plain where that reads back and quoted elsewhere; the doc still carries the fact.
    const link = `./d${String.fromCharCode(0xd800)}/a.ts.md`;
    const doc: LiveDoc = { ...EMPTY, citedBy: [{ label: "README.md", link }] };
    const text = renderLiveDoc(doc);
    expect(text).toContain('- [`README.md`]("./d\\ud800/a.ts.md")');
    expect(parseLiveDoc(Buffer.from(text, "utf8").toString("utf8"))).toEqual(doc);
  });

  it("refuses a quoted value its plain form could carry, so that each value has one form", () => {
    const text = renderLiveDoc(FULL);
    expect(() => parseLiveDoc(text.replace("#### `Widget` {#symbol-widget}", '#### "Widget" {#symbol-widget}'))).toThrow(/expected a symbol heading/u);
    expect(() => parseLiveDoc(text.replace("- `node:path`", '- "node:path"'))).toThrow(/unexpected dependency line/u);
  });

  it("writes a docstring's line the reader would take for structure with a backslash in front, and gives it back", () => {
    const body = [
      "#### `z`",
      "",
      "##### `Widget` — Summary",
      "<!-- LIVE-DOC:END Public Symbols -->",
      "\\#### `z`",
      "\\plain",
      "```md",
      "#### `inside a fence`",
      "```",
      "```stray"
    ];
    const doc: LiveDoc = { ...FULL, symbols: [{ ...FULL.symbols[0], sections: [{ title: "Remarks", body }] }, FULL.symbols[2]] };
    const text = renderLiveDoc(doc);
    expect(text).toContain([
      "##### `Widget` — Remarks",
      "\\#### `z`",
      "",
      "\\##### `Widget` — Summary",
      "\\<!-- LIVE-DOC:END Public Symbols -->",
      "\\\\#### `z`",
      "\\plain",
      "```md",
      "#### `inside a fence`",
      "```",
      "\\```stray",
      "",
      "#### `SIZE` {#symbol-size}"
    ].join("\n"));
    expect(parseLiveDoc(text)).toEqual(doc);
  });

  it("reads a doc with CRLF line endings, as Git for Windows checks one out, as the doc written with LF", () => {
    const text = renderLiveDoc(FULL);
    const crlf = text.split("\n").join("\r\n");
    expect(parseLiveDoc(crlf)).toEqual(FULL);
    expect(authoredBlockOf(crlf)).toBe(FULL.authored);
    // And saved by an editor that ends lines with CR alone.
    const cr = text.split("\n").join("\r");
    expect(parseLiveDoc(cr)).toEqual(FULL);
    expect(authoredBlockOf(cr)).toBe(FULL.authored);
  });

  it("reads the authored block by LF and CRLF lines only, so that a name holding a line separator and a heading is no heading", () => {
    const separator = String.fromCharCode(0x2028);
    const command = `x${separator}## Authored${separator}`;
    const text = renderLiveDoc({ ...FULL, entries: [{ reason: "command", command, declarer: { label: "package.json", link: "../../package.json.md" } }] });
    expect(authoredBlockOf(text)).toBe(FULL.authored);
    expect(parseLiveDoc(text).entries[0].command).toBe(command);
  });

  it("writes a docstring's fence or HTML block that nothing in it closes behind a backslash, so it cannot run on over the doc", () => {
    // CommonMark runs a fence, of backticks or tildes, and a comment, a `<script>`, `<pre>`, `<style>`, `<textarea>`, a
    // processing instruction, a declaration or a CDATA section on to their closers, not to a blank line.
    // `</pre>` would close a `<script>` opened before it, as CommonMark closes any of the four by any of their end tags.
    const body = ["Opens:", "<!-- one line -->", "<!-- never closed", "~~~", "````", "```", "<pre>", "kept", "</pre>", "<script>"];
    const doc: LiveDoc = { ...FULL, symbols: [{ ...FULL.symbols[0], sections: [{ title: "Remarks", body }] }, FULL.symbols[2]] };
    const text = renderLiveDoc(doc);
    expect(text).toContain(["Opens:", "<!-- one line -->", "\\<!-- never closed", "\\~~~", "\\````", "\\```", "<pre>", "kept", "</pre>", "\\<script>"].join("\n"));
    expect(parseLiveDoc(text)).toEqual(doc);
  });

  it("lets no docstring line that stands in a list open a fence or an HTML block, closed or not, since CommonMark ends one with its item", () => {
    // A fence opened in the first item ends with that item; the fence line after the second would open one that runs on.
    const body = ["- [a](b)", "   ```", "- `next` — a `<!--` below", "<!--", "```", "-->"];
    const doc: LiveDoc = { ...FULL, symbols: [{ ...FULL.symbols[0], sections: [{ title: "Links", body }] }, FULL.symbols[2]] };
    const text = renderLiveDoc(doc);
    expect(text).toContain(["- [a](b)", "\\   ```", "- `next` — a `<!--` below", "\\<!--", "\\```", "-->"].join("\n"));
    expect(parseLiveDoc(text)).toEqual(doc);
  });

  it("writes and reads a doc of hundreds of thousands of lines in one section, bounded by memory and not by a call's arguments", () => {
    // A generation of Dnn.Platform died in renderLiveDoc with "Maximum call stack size exceeded": a section's lines were
    // spread into one push, which the engine refuses past some hundred thousand arguments.
    // 200,000: past the engine's limit on a call's arguments, about 130,000 here; the test bounds size, not speed.
    const count = 200_000;
    const doc: LiveDoc = {
      ...EMPTY,
      authored: Array.from({ length: count }, (_, index) => `Line ${index} of the words.`).join("\n"),
      symbols: [{ name: "Big", slug: "symbol-big", kind: "const", flags: [], references: [], sections: [{ title: "Remarks", body: Array.from({ length: count }, (_, index) => `Remark ${index}.`) }] }],
      dependencies: Array.from({ length: count }, (_, index) => ({ label: `module${index}`, qualifiers: [] }))
    };
    const text = renderLiveDoc(doc);
    const read = parseLiveDoc(text);
    expect(read.dependencies).toHaveLength(count);
    expect(read.symbols[0].sections[0].body).toHaveLength(count);
    expect(read.authored).toBe(doc.authored);
  }, 60_000);

  it("reads the authored block of any text that has one", () => {
    expect(authoredBlockOf(renderLiveDoc(FULL))).toBe(FULL.authored);
    expect(authoredBlockOf("# x\n\n## Authored\n\n### Purpose\nOld words\n\n\n## Generated\nwhatever")).toBe("### Purpose\nOld words");
    expect(authoredBlockOf("no sections here")).toBe(DEFAULT_AUTHORED_BLOCK);
    expect(authoredBlockOf(undefined)).toBe(DEFAULT_AUTHORED_BLOCK);
    expect(authoredBlockOf("## Authored\n\n\n## Generated\n")).toBe(DEFAULT_AUTHORED_BLOCK);
  });

  it("writes and reads File Bytes in Metadata as an exact inverse, including 0 and sizes above 4 GiB, and refuses malformed lines", () => {
    for (const fileBytes of [0, 1, 4096, 5_368_709_120, Number.MAX_SAFE_INTEGER]) {
      const doc: LiveDoc = { ...FULL, unreadLines: [{ from: 1, to: 10 }], fileBytes };
      const text = renderLiveDoc(doc);
      expect(text).toContain(`- Unread Lines: 1-10\n- File Bytes: ${fileBytes}\n- Generated At: `);
      expect(parseLiveDoc(text)).toEqual(doc);
      expect(renderLiveDoc(parseLiveDoc(text))).toBe(text);
    }

    // Older docs without File Bytes parse with fileBytes absent.
    const withoutBytes = renderLiveDoc(EMPTY);
    expect(withoutBytes).not.toContain("File Bytes");
    const parsedWithout = parseLiveDoc(withoutBytes);
    expect("fileBytes" in parsedWithout).toBe(false);

    // Non-negative safe integers only when rendering.
    expect(renderLiveDoc({ ...EMPTY, fileBytes: -1 })).toBe(withoutBytes);
    expect(renderLiveDoc({ ...EMPTY, fileBytes: 1.5 })).toBe(withoutBytes);
    expect(renderLiveDoc({ ...EMPTY, fileBytes: Number.NaN })).toBe(withoutBytes);

    // Malformed File Bytes lines are refused so parse/render stays an exact inverse.
    const valid = renderLiveDoc({ ...EMPTY, fileBytes: 42 });
    for (const bad of ["-1", "01", "00", "42.0", "1e3", "42 bytes", " 42", "9007199254740992"]) {
      expect(() => parseLiveDoc(valid.replace("- File Bytes: 42", `- File Bytes: ${bad}`)), bad).toThrow(LiveDocSyntaxError);
    }
  });

  it("writes and reads the optional Description section before Public Symbols as an exact inverse, escaping hostile prose", () => {
    const hostileDescription = [
      "Extracts file-level prose cleanly.",
      "",
      "### Purpose",
      "#### `SneakySymbol`",
      "##### `Widget` — Remarks",
      "<!-- LIVE-DOC:END Description -->",
      "\\<!-- LIVE-DOC:END Description -->",
      "```ts",
      "<!-- LIVE-DOC:END Description -->",
      "export const x = 1;",
      "```",
      "```unclosed",
      "<script>",
      "plain tail"
    ].join("\n");

    const doc: LiveDoc = { ...FULL, description: hostileDescription };
    const text = renderLiveDoc(doc);
    expect(text).toContain("## Generated\n<!-- LIVE-DOC:BEGIN Description -->\n### Description\n");
    expect(text).toContain("<!-- LIVE-DOC:END Description -->\n\n<!-- LIVE-DOC:BEGIN Public Symbols -->");
    expect(parseLiveDoc(text)).toEqual(doc);
    expect(renderLiveDoc(parseLiveDoc(text))).toBe(text);

    // Absent or blank description omits the section completely, keeping output byte-identical.
    const withoutDesc = renderLiveDoc(EMPTY);
    expect(withoutDesc).not.toContain("LIVE-DOC:BEGIN Description");
    expect(renderLiveDoc({ ...EMPTY, description: "   \n\t  " })).toBe(withoutDesc);
    expect("description" in parseLiveDoc(withoutDesc)).toBe(false);

    // Blank Description section in raw markdown is refused by parseLiveDoc.
    const blankSection = text.replace(
      /<!-- LIVE-DOC:BEGIN Description -->\n### Description\n[\s\S]*?<!-- LIVE-DOC:END Description -->/u,
      "<!-- LIVE-DOC:BEGIN Description -->\n### Description\n   \n<!-- LIVE-DOC:END Description -->"
    );
    expect(() => parseLiveDoc(blankSection)).toThrow(/Description is blank/u);
  });
});

describe("a documentation reference's line", () => {
  it("writes the name, its link where the reader resolved it, its element and its text, and reads each back as itself", () => {
    const references: DocumentationReference[] = [
      { name: "Base.Gadget", link: "./Base.cs.mdmd.md#symbol-gadget" },
      { name: "Derived", link: "./Derived.cs.mdmd.md#symbol-derived", element: "permission" },
      { name: "Lib.Thing", element: "exception" },
      { name: "Missing", text: "the author's text (with a parenthesis)" },
      { name: "Lib.Helper<T>", link: "./HelperOfT.cs.mdmd.md#symbol-helper", element: "inheritdoc", text: "a — dash" },
      { name: "`odd` name", link: "./a (b).cs.mdmd.md" }
    ];
    const lines = references.map(documentationReferenceLine);
    expect(lines.slice(0, 4)).toEqual([
      "- [`Base.Gadget`](./Base.cs.mdmd.md#symbol-gadget)",
      "- [`Derived`](./Derived.cs.mdmd.md#symbol-derived) (permission)",
      "- `Lib.Thing` (exception)",
      "- `Missing` — the author's text (with a parenthesis)"
    ]);
    expect(lines.map(readDocumentationReference)).toEqual(references);
  });

  it("reads no reference from a web link, a link of no kind or a line of another form", () => {
    for (const line of ["- [docs](https://example.test)", "- ../../docs/registry.md — Widget architecture", "- `A` (Exception)", "- `A` trailing", "not a list item"]) {
      expect(readDocumentationReference(line), line).toBeUndefined();
    }
  });
});
