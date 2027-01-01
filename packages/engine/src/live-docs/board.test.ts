/** Check the board a person writes against the parser, writer and consistency checks. */
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_LEGEND,
  isSafeExternalBoardUrl,
  legendFor,
  lintBoard,
  MAX_BOARD_LINK_LABEL_LENGTH,
  MAX_BOARD_LINK_URL_LENGTH,
  parseBoard,
  renderBoard,
  safeBoardLinks,
  type Board
} from "./board";

const AUTHORED = "### Purpose\nThe estate.\n\n### Notes\nNone.";

/** A board with every section filled. */
function fullBoard(): Board {
  return {
    title: "Payments estate",
    layer: 3,
    authored: AUTHORED,
    things: [
      { name: "CLOUD", kind: "cloud", serves: [], holds: ["portal", "gateway"] },
      { name: "portal", kind: "web", from: "../portal", serves: [], holds: [] },
      { name: "gateway", kind: "web", from: "../gateway", serves: [], holds: [] },
      { name: "warehouse", kind: "database", serves: [{ name: "usp_PostPayment", kind: "procedure" }, { name: "dbo.Payments", kind: "table" }], holds: [] },
      { name: "nobody", serves: [], holds: [] }
    ],
    connections: [
      { from: "CLOUD", to: "warehouse", over: "site-to-site VPN" },
      { from: "gateway", to: "warehouse", door: "usp_PostPayment" },
      { from: "portal", to: "gateway", dependency: true, over: "bundled client" },
      { from: "portal", to: "gateway", door: "POST api/payments", over: "HTTPS" }
    ],
    legend: [{ kind: "cloud", as: "blue" }, { kind: "web", as: "cube" }],
    layout: [{ name: "portal", x: 2, y: 1 }, { name: "gateway", x: 5.5, y: -1 }]
  };
}

const FULL_TEXT = [
  "# Payments estate",
  "",
  "## Metadata",
  "- Layer: 3",
  "",
  "## Authored",
  "### Purpose",
  "The estate.",
  "",
  "### Notes",
  "None.",
  "",
  "## Declared",
  "",
  "### Things",
  "",
  "#### `CLOUD`",
  "- Kind: cloud",
  "- Holds: `portal`, `gateway`",
  "",
  "#### `portal`",
  "- Kind: web",
  "- From: `../portal`",
  "",
  "#### `gateway`",
  "- Kind: web",
  "- From: `../gateway`",
  "",
  "#### `warehouse`",
  "- Kind: database",
  "- Serves: `usp_PostPayment` (procedure), `dbo.Payments` (table)",
  "",
  "#### `nobody`",
  "",
  "### Connections",
  "- `CLOUD` to `warehouse` over `site-to-site VPN`",
  "- `gateway` to `warehouse.usp_PostPayment`",
  "- `portal` depends on `gateway` over `bundled client`",
  "- `portal` to `gateway.POST api/payments` over `HTTPS`",
  "",
  "## Legend",
  "- `cloud` as blue",
  "- `web` as cube",
  "",
  "## Layout",
  "- `portal` at 2, 1",
  "- `gateway` at 5.5, -1",
  ""
].join("\n");

describe("renderBoard and parseBoard", () => {
  it("write and read back a full board, byte for byte", () => {
    expect(renderBoard(fullBoard())).toBe(FULL_TEXT);
    expect(parseBoard(FULL_TEXT)).toEqual(fullBoard());
    expect(renderBoard(parseBoard(FULL_TEXT))).toBe(FULL_TEXT);
  });

  it("write and read back what is only proposed, what a thing is for, and a story that moves in time", () => {
    const board: Board = {
      ...fullBoard(),
      things: [
        { name: "payments", kind: "service", about: "Posts payments, and nothing else.", from: "PaymentService", serves: [], holds: [] },
        { name: "statements", kind: "service", proposed: true, about: "Writes one letter for each account.", serves: [], holds: [] }
      ],
      connections: [{ from: "statements", to: "payments", over: "HTTPS", proposed: true }, { from: "payments", to: "statements", proposed: true }],
      layout: [],
      stories: [
        { title: "A letter every night", steps: [
          { at: "payments", words: "All day: payments come in, `one` at a time." },
          { at: "statements", to: "payments.GET api/day", words: "At two it asks for the day.", when: "That night" },
          { at: "PaymentService/PaymentService.cs#Get", words: "They are read here.", when: "That night" },
          { at: "statements", words: "The letters are gone.", when: "In the morning" }
        ] },
        { title: "Another", steps: [{ at: "payments", words: "One step is a story." }] }
      ]
    };
    const text = renderBoard(board);
    expect(text).toContain("#### `statements`\n- Kind: service\n- Proposed\n- About: Writes one letter for each account.\n");
    expect(text).toContain("- `statements` to `payments` over `HTTPS`, proposed\n- `payments` to `statements`, proposed\n");
    expect(text.slice(text.indexOf("## Stories"))).toBe([
      "## Stories", "",
      "### A letter every night", "",
      "1. `payments`: All day: payments come in, `one` at a time.", "",
      "#### That night", "",
      "2. `statements` to `payments.GET api/day`: At two it asks for the day.",
      "3. `PaymentService/PaymentService.cs#Get`: They are read here.", "",
      "#### In the morning", "",
      "4. `statements`: The letters are gone.", "",
      "### Another", "",
      "1. `payments`: One step is a story.", ""
    ].join("\n"));
    expect(parseBoard(text)).toEqual(board);
  });

  it("read a story whose steps are all numbered one, and refuse one without steps or with a line that is no step", () => {
    const told = (story: string): string => renderBoard({ ...fullBoard(), layout: [] }).trimEnd() + `\n\n## Stories\n\n${story}\n`;
    expect(parseBoard(told("### S\n\n1. `portal`: One.\n1. `gateway`: Two.")).stories?.[0].steps.map((step) => step.words)).toEqual(["One.", "Two."]);
    expect(() => parseBoard(told("### S\n\n### T\n\n1. `portal`: One."))).toThrow("S has no steps");
    expect(() => parseBoard(told("### S\n\n1. portal: One."))).toThrow("a step, as");
    expect(() => parseBoard(told("Words."))).toThrow("a story's title");
  });

  it("say when there is nothing, and leave out the sections that are empty", () => {
    const board: Board = { title: "Empty", layer: 3, authored: AUTHORED, things: [], connections: [], legend: [], layout: [] };
    const text = renderBoard(board);
    expect(text).toContain("### Things\n_No things declared_\n\n### Connections\n_No connections declared_\n");
    expect(text).not.toContain("## Legend");
    expect(text).not.toContain("## Layout");
    expect(parseBoard(text)).toEqual(board);
  });

  it("accept a board that ends after its last thing", () => {
    const head = "# T\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nX.\n\n## Declared\n\n### Things\n";
    expect(parseBoard(`${head}\n#### \`a\`\n- Kind: service\n\n#### \`b\`\n`)).toMatchObject({ things: [{ name: "a" }, { name: "b" }], connections: [] });
    expect(parseBoard(`${head}_No things declared_\n`)).toMatchObject({ things: [], connections: [] });
  });

  it("accept a layout without a legend", () => {
    const board = { ...fullBoard(), legend: [] };
    expect(parseBoard(renderBoard(board))).toEqual(board);
  });

  it.each([
    ["a line the grammar does not know under a thing", "#### `a`\n- Colour: red\n", "unexpected line"],
    ["a thing named with a space", "#### `a b`\n", "a thing heading"],
    ["a things section with neither things nor the placeholder", "### Connections", "the Things section is empty"],
    ["a connection to a name with a dot in the door but a space in the thing", "- `a` to `b c.door`\n", "unexpected connection line"],
    ["a legend word with digits", "- `web` as cube2\n", "unexpected legend line"],
    ["a layout line without both numbers", "- `a` at 2\n", "unexpected layout line"],
    ["text after the layout", "- `a` at 2, 1\n\nmore\n", 'expected "## Stories"']
  ])("refuse %s", (_name, fragment, detail) => {
    const head = "# T\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nX.\n\n## Declared\n\n### Things\n";
    let text: string;
    if (fragment.startsWith("####")) {
      text = `${head}\n${fragment}\n### Connections\n_No connections declared_\n`;
    } else if (fragment === "### Connections") {
      text = `${head}${fragment}\n_No connections declared_\n`;
    } else if (fragment.startsWith("- `a` to") || fragment.startsWith("- `a` at") || fragment.startsWith("- `web`")) {
      const section = fragment.startsWith("- `a` at") ? "## Layout" : fragment.startsWith("- `web`") ? "## Legend" : "### Connections";
      const things = "\n#### `a`\n\n#### `b`\n\n";
      text = section === "### Connections"
        ? `${head}${things}### Connections\n${fragment}`
        : `${head}${things}### Connections\n_No connections declared_\n\n${section}\n${fragment}`;
    } else {
      text = `${head}${fragment}`;
    }
    expect(() => parseBoard(text)).toThrow(detail);
  });
});

describe("lintBoard", () => {
  it("passes a well-formed board", () => {
    expect(lintBoard(fullBoard())).toEqual([]);
  });

  it("requires a dependency to name two pieces and no door", () => {
    const board = fullBoard();
    board.connections = [
      { from: "CLOUD", to: "gateway", dependency: true },
      { from: "portal", to: "CLOUD", dependency: true },
      { from: "portal", to: "gateway", dependency: true, door: "POST api/payments" }
    ];
    expect(lintBoard(board).map(issue => issue.message)).toEqual([
      "CLOUD depends on gateway: a dependency joins two pieces",
      "portal depends on CLOUD: a dependency joins two pieces",
      "portal depends on gateway: a dependency cannot name a door"
    ]);
  });

  it("names every fault the grammar cannot refuse", () => {
    const board: Board = {
      title: "Faulty",
      layer: 3,
      authored: AUTHORED,
      things: [
        { name: "a", serves: [{ name: "x", kind: "widget" }, { name: "y", kind: "table" }, { name: "y", kind: "table" }], holds: ["b", "ghost"] },
        { name: "b", serves: [], holds: ["a"] },
        { name: "c", serves: [], holds: ["b"] },
        { name: "a", serves: [], holds: [] }
      ],
      connections: [{ from: "a", to: "a" }, { from: "a", to: "nowhere" }],
      legend: [{ kind: "a", as: "sphere" }],
      layout: [{ name: "a", x: 0, y: 0 }, { name: "a", x: 1, y: 1 }, { name: "missing", x: 0, y: 0 }]
    };
    expect(lintBoard(board).map((issue) => issue.message)).toEqual([
      "a is declared twice",
      "a serves x as widget, which is not an opening kind",
      "a serves y twice",
      "a names ghost, which is not declared",
      "b is held by both a and c",
      "a holds itself through b",
      "b holds itself through a",
      "a connects to itself",
      "a connection names nowhere, which is not declared",
      "the legend draws a as sphere, which is neither a shape nor a tint",
      "the layout places a twice",
      "the layout names missing, which is not declared"
    ]);
  });
});

describe("legendFor", () => {
  it("prefers the board's legend and falls back to the tool's", () => {
    const board = fullBoard();
    expect(legendFor(board, "web")).toEqual({ kind: "web", as: "cube" });
    expect(legendFor({ ...board, legend: [{ kind: "web", as: "sheet" }] }, "web")).toEqual({ kind: "web", as: "sheet" });
    expect(legendFor(board, "database")).toEqual(DEFAULT_LEGEND.find((entry) => entry.kind === "database"));
    expect(legendFor(board, "storefront")).toBeUndefined();
    expect(legendFor(board, undefined)).toBeUndefined();
  });
});

describe("authored external links on board things", () => {
  it("round-trips - Links: on scanned pieces, dark unscanned third-party pieces, and regions", () => {
    const board: Board = {
      title: "Delivery",
      layer: 3,
      authored: AUTHORED,
      things: [
        {
          name: "CLOUD",
          kind: "cloud",
          serves: [],
          holds: ["portal", "third-party-idp"],
          links: [{ label: "Cloud overview", url: "https://example.com/wiki/cloud" }]
        },
        {
          name: "portal",
          kind: "web",
          from: "Portal",
          serves: [],
          holds: [],
          links: [
            { label: "Repository (main)", url: "https://tfs.example.com:8443/DefaultCollection/Pay/_git/Portal?version=GBmain" },
            { label: "Topic (v2)", url: "https://example.com/wiki/Payments_(v2)?tags=a,b" }
          ]
        },
        {
          name: "third-party-idp",
          kind: "service",
          serves: [{ name: "POST oauth/token", kind: "route" }],
          holds: [],
          links: [
            { label: "Vendor status", url: "https://status.example.com/" },
            { label: "Runbook", url: "https://example.com/runbooks/idp#failover" }
          ]
        }
      ],
      connections: [{ from: "portal", to: "third-party-idp", door: "POST oauth/token" }],
      legend: [],
      layout: []
    };

    const rendered = renderBoard(board);
    expect(rendered).toContain("- Links: [Repository (main)](https://tfs.example.com:8443/DefaultCollection/Pay/_git/Portal?version=GBmain), [Topic (v2)](https://example.com/wiki/Payments_(v2)?tags=a,b)");
    expect(rendered).toContain("- Links: [Vendor status](https://status.example.com/), [Runbook](https://example.com/runbooks/idp#failover)");
    const reparsed = parseBoard(rendered);
    expect(reparsed).toEqual(board);
    expect(renderBoard(reparsed)).toBe(rendered);
    expect(lintBoard(reparsed)).toEqual([]);
  });

  it("accepts multiple - Links: lines and bare http(s) URLs without leaking query parameters into derived labels", () => {
    const text = [
      "# Links variants",
      "",
      "## Metadata",
      "- Layer: 3",
      "",
      "## Authored",
      "### Purpose",
      "Test variants.",
      "",
      "## Declared",
      "",
      "### Things",
      "",
      "#### `vendor-api`",
      "- Kind: service",
      "- Links: https://example.com/docs/api/?token=secret_query, [Main branch](https://example.com/org/vendor)",
      "- Links: http://intranet.example.com/runbooks/vendor",
      "",
      "### Connections",
      "_No connections declared_",
      ""
    ].join("\n");

    const parsed = parseBoard(text);
    expect(parsed.things[0].links).toEqual([
      { label: "example.com/docs/api", url: "https://example.com/docs/api/?token=secret_query" },
      { label: "Main branch", url: "https://example.com/org/vendor" },
      { label: "intranet.example.com/runbooks/vendor", url: "http://intranet.example.com/runbooks/vendor" }
    ]);
    expect(lintBoard(parsed)).toEqual([]);
    expect(parseBoard(renderBoard(parsed))).toEqual(parsed);
  });

  it.each([
    ["empty label", "- Links: [](https://example.com)\n", "empty link label or URL"],
    ["empty url", "- Links: [Repo]()\n", "empty link label or URL"],
    ["unclosed parenthesis", "- Links: [Repo](https://example.com\n", "unclosed link URL"],
    ["trailing comma", "- Links: [Repo](https://example.com), \n", "expected \", \" between links"],
    ["bare non-url text", "- Links: not a link\n", "unexpected link"],
    ["bare javascript scheme", "- Links: javascript:alert(1)\n", "unexpected link"],
    ["bare protocol-relative UNC", "- Links: //corp-server/share\n", "unexpected link"]
  ])("refuses malformed Links syntax (%s)", (_label, line, detail) => {
    const text = [
      "# Bad links",
      "",
      "## Metadata",
      "- Layer: 3",
      "",
      "## Authored",
      "### Purpose",
      "X.",
      "",
      "## Declared",
      "",
      "### Things",
      "",
      "#### `svc`",
      line.trimEnd(),
      "",
      "### Connections",
      "_No connections declared_",
      ""
    ].join("\n");
    expect(() => parseBoard(text)).toThrow(detail);
  });

  it("enforces the strict http/https allowlist in isSafeExternalBoardUrl and safeBoardLinks", () => {
    for (const allowed of [
      "https://github.com/jfjordanfarr/Live-Documentation",
      "HTTPS://example.com/path/to/doc?a=1&b=2#section",
      "http://intranet.example.com:8080/tfs/DefaultCollection/_git/Payments",
      "https://example.com/wiki/Payments_(v2)"
    ]) {
      expect(isSafeExternalBoardUrl(allowed), allowed).toBe(true);
    }

    const rejected = [
      "javascript:alert(1)",
      "JavaScript:void(0)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "file://corp-server/share/readme.md",
      "vbscript:msgbox(1)",
      "blob:https://example.com/1234",
      "mailto:ops@example.com",
      "vscode://file/etc/passwd",
      "ms-word:ofe|u|https://example.com/a.docx",
      "ftp://example.com/archive.zip",
      "git://example.com/repo.git",
      "ssh://git@example.com/repo.git",
      "//corp-server/share",
      "///etc/passwd",
      "https:no-slashes.example.com",
      "http:///empty-host",
      "../relative.md",
      "/root-relative",
      "",
      "   ",
      "https://user:secret@example.com/repo",
      "https://token@example.com/repo",
      "https://example.com/a\r\nInjected: yes",
      "https://example.com/a\nb",
      "https://example.com/a\tb",
      "https://example.com/has space",
      "https://example.com\\backslash",
      "https://example.com/\u0000nul",
      "https://example.com/\u001b[31mansi",
      "https://example.com/\u202ebidi",
      " https://example.com/leading",
      "https://example.com/trailing ",
      `https://example.com/${"a".repeat(MAX_BOARD_LINK_URL_LENGTH)}`
    ];

    for (const url of rejected) {
      expect(isSafeExternalBoardUrl(url), JSON.stringify(url.slice(0, 48))).toBe(false);
    }

    const filtered = safeBoardLinks([
      { label: "  Good repo  ", url: "https://example.com/good" },
      { label: "XSS", url: "javascript:alert(1)" },
      { label: "UNC", url: "//corp/share" },
      { label: "Creds", url: "https://user:pass@example.com/repo" },
      { label: "   ", url: "https://example.com/empty-label" },
      { label: "Bad\u202elabel", url: "https://example.com/bidi-label" },
      { label: "x".repeat(MAX_BOARD_LINK_LABEL_LENGTH + 1), url: "https://example.com/long-label" }
    ]);
    expect(filtered).toEqual([{ label: "Good repo", url: "https://example.com/good" }]);
  });

  it("reports unsafe or invalid URLs and labels in lintBoard without echoing credentials or raw hostile URLs", () => {
    const board: Board = {
      title: "Hostile board",
      layer: 3,
      authored: AUTHORED,
      things: [
        {
          name: "third-party",
          kind: "service",
          serves: [],
          holds: [],
          links: [
            { label: "Runbook", url: "https://example.com/ok" },
            { label: "Script", url: "javascript:alert(1)" },
            { label: "Data", url: "data:text/html,boom" },
            { label: "Local", url: "file:///etc/passwd" },
            { label: "Share", url: "//corp-server/share" },
            { label: "Creds", url: "https://alice:TOP_SECRET_TOKEN_99@example.com/repo" },
            { label: "CRLF", url: "https://example.com/path\r\nFake: header" },
            { label: "Spoof\u202eLabel", url: "https://example.com/ok-url" }
          ]
        }
      ],
      connections: [],
      legend: [],
      layout: []
    };

    const messages = lintBoard(board).map((issue) => issue.message);
    expect(messages).toHaveLength(7); // 6 unsafe URLs + 1 invalid bidi label
    const joined = messages.join("\n");
    expect(joined).toContain('third-party has link "Script"');
    expect(joined).toContain('third-party has link "Creds"');
    expect(joined).toContain("third-party has a link with an invalid label");
    expect(joined).not.toContain("TOP_SECRET_TOKEN_99");
    expect(joined).not.toContain("javascript:");
    expect(joined).not.toContain("Fake: header");
    expect(joined).not.toContain("\u202e");
  });

  it("keeps the checked-in repository board and estate fixture board valid and round-trippable", () => {
    const rootDir = path.resolve(__dirname, "..", "..", "..", "..");
    for (const rel of ["board.md", "tests/integration/programs/csharp/estate/board.md"]) {
      const raw = fs.readFileSync(path.join(rootDir, rel), "utf8");
      const parsed = parseBoard(raw);
      expect(lintBoard(parsed), rel).toEqual([]);
      expect(renderBoard(parsed), rel).toBe(raw);
      expect(parsed.things.some((thing) => (thing.links?.length ?? 0) > 0), `${rel} carries authored external links`).toBe(true);
    }
  });
});
