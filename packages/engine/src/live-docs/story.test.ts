/** What each step of a board's story stands on, held to a small board and scan. */
import { describe, expect, it } from "vitest";

import type { Board, StoryStep } from "./board";
import { deriveBoardGraph } from "./boardGraph";
import type { LiveDocGraph } from "./graph";

const file = (codePath: string, symbols: object[] = [], edges: object[] = []): object => ({ codePath, archetype: "implementation", symbols, edges });

const graph = { files: {
  "shop/web/page.ts": file("shop/web/page.ts", [], [{ kind: "import", label: "Orders.POST api/orders", to: "shop/api/orders.ts", toSymbol: "post", basis: "contract" }, { kind: "import", label: "shape", to: "shop/api/orders.ts" }]),
  "shop/api/orders.ts": file("shop/api/orders.ts", [
    { name: "Post", slug: "post", kind: "method", openings: [{ name: "POST api/orders", kind: "route" }] },
    { name: "Total (method overload 1)", slug: "total", kind: "method", reducedParameters: "(string)" },
    { name: "Total (method overload 2)", slug: "total-2", kind: "method", reducedParameters: "(number)" }
  ])
} } as unknown as LiveDocGraph;

const tell = (...steps: StoryStep[]) => {
  const board: Board = {
    title: "Shop", layer: 3, authored: "### Purpose\nX.", legend: [], layout: [],
    things: [
      { name: "CLOUD", serves: [], holds: ["web", "api"] },
      { name: "web", from: "web", serves: [], holds: [] },
      { name: "api", from: "api", serves: [], holds: [] },
      { name: "mail", serves: [], holds: [] }
    ],
    connections: [{ from: "api", to: "mail", over: "SMTP", proposed: true }],
    stories: [{ title: "An order", steps }]
  };
  const joined = deriveBoardGraph(board, graph, "shop/board.md");
  return { steps: joined.stories![0].steps, issues: joined.issues.map((issue) => issue.message), wires: joined.wires };
};

describe("the steps of a story", () => {
  it("stand on things, doors and connections of the board, and on files and names of the scan written from the board's folder", () => {
    const { steps, issues } = tell(
      { at: "CLOUD", words: "." },
      { at: "web", words: "." },
      { at: "api.POST api/orders", words: "." },
      { at: "web/page.ts", words: "." },
      { at: "api/orders.ts#Post", words: "." },
      { at: "api/", words: "." }
    );
    expect(steps.map((step) => step.held)).toEqual(["region:CLOUD", "system:web", "door:api.POST api/orders", "shop/web/page.ts", "shop/api/orders.ts#Post", "shop/api/"]);
    expect(issues).toEqual([]);
  });

  it("take a call before a dependency where several wires join two things, and a declared connection as its author wrote it", () => {
    const { steps, wires } = tell({ at: "web", to: "api", words: "." }, { at: "web", to: "api.POST api/orders", words: "." }, { at: "api", to: "mail", words: "." });
    expect(steps.map((step) => step.held)).toEqual([
      "system:web -> door:api.POST api/orders -> contract",
      "system:web -> door:api.POST api/orders -> contract",
      "system:api -> system:mail -> declared over SMTP"
    ]);
    expect(wires.find((wire) => wire.to === "mail")?.proposed).toBe(true);
  });

  it("are kept when they stand on nothing any more, and each says why", () => {
    const { steps, issues } = tell(
      { at: "till", words: "Kept." },
      { at: "api.DELETE api/orders", words: "." },
      { at: "web", to: "mail", words: "." },
      { at: "web", to: "till", words: "." },
      { at: "api/orders.ts#Total", words: "." },
      { at: "../elsewhere/x.ts", words: "." }
    );
    expect(steps[0]).toEqual({ at: "till", words: "Kept.", fault: "till is not in this scan" });
    expect(issues).toEqual([
      "step 1 of An order: till is not in this scan",
      "step 2 of An order: api serves no DELETE api/orders",
      "step 3 of An order: nothing joins web to mail: say it under Connections",
      "step 4 of An order: till is not on this board",
      "step 5 of An order: api/orders.ts#Total names 2 things of the scan",
      "step 6 of An order: ../elsewhere/x.ts is not in this scan"
    ]);
  });
});
