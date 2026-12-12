/**
 * The first boards: the estate sample's, measured against its hand-verified remote
 * edges, and this repository's own, kept valid against its docs.
 */
import * as fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, type LiveDocumentationConfigInput } from "@live-documentation/engine/config/liveDocumentationConfig";
import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { exploreBranches } from "../../../packages/explorer/src/client/views/localView/branches";
import { EMPTY_PIN_SET } from "../../../packages/explorer/src/client/views/pin-state";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import { readHandVerifiedEdges } from "../../../scripts/oracle/files";
import { copyFixture } from "../../../scripts/oracle/fixture";

const ESTATE = path.resolve(__dirname, "../programs/csharp/estate");
const REPOSITORY = path.resolve(__dirname, "../../..");

describe("the estate's board", () => {
  it("draws every remote hand-verified edge as a wire between two things, and the declared tunnel", async () => {
    const workDir = copyFixture(ESTATE, "board-");
    try {
      const config = normalizeLiveDocumentationConfig();
      await generateLiveDocs({ workspaceRoot: workDir, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => console.error(message) } });
      const graph = await readLiveDocGraph({ workspaceRoot: workDir, config });

      const board = parseBoard(fs.readFileSync(path.join(ESTATE, "board.md"), "utf8"));
      expect(lintBoard(board)).toEqual([]);
      const derived = deriveBoardGraph(board, graph, "board.md");
      expect(derived.issues).toEqual([]);

      const thingOf = (file: string): string | undefined => derived.things.find((entry) => entry.files.includes(file))?.thing.name;
      const handVerified = readHandVerifiedEdges(path.join(ESTATE, "expected", "hand-verified-edges.json"), ESTATE)!;
      const remote = handVerified.edges.filter((edge) => edge.remote);
      expect(remote.length).toBeGreaterThan(0);
      for (const edge of remote) {
        const from = thingOf(edge.from);
        const to = thingOf(edge.to);
        expect(from, edge.from).toBeDefined();
        expect(to, edge.to).toBeDefined();
        const wire = derived.wires.find((candidate) => candidate.from === from && candidate.to === to && candidate.basis !== "declared");
        expect(wire, `${edge.from} to ${edge.to}: ${edge.via}`).toBeDefined();
      }

      // The gateway config names the hub address but gives no evidence that either appSetting uses it.
      const lines = derived.wires.flatMap(wire => wire.lines);
      const hub = lines.filter(line => line.from === "Gateway/Web.config" && line.to === "Hub/App.config");
      expect(hub).toMatchObject([{ basis: "configuration", toSymbol: "symbol-nettcphubonpremexample8731paymenthub" }]);
      expect(hub[0]).not.toHaveProperty("fromSymbol");
      // Both edges say PaymentRequest. Only the parameter on Post identifies a row at the gateway end.
      const requests = lines.filter(line => line.from === "Gateway/Controllers/PaymentsController.cs" && line.to === "Contracts/PaymentRequest.cs");
      expect(requests).toHaveLength(2);
      expect(requests).toEqual(expect.arrayContaining([
        expect.objectContaining({ kind: "import", toSymbol: "symbol-paymentrequest" }),
        expect.objectContaining({ kind: "parameter", parameter: "request", fromSymbol: "symbol-post", toSymbol: "symbol-paymentrequest" })
      ]));

      // PaymentsController.cs imports Estate.Contracts and declares Post(PaymentRequest request).
      // Opening one reference must not light the other. Asking about the whole file includes both.
      const payload = explorerGraphOf(graph);
      const drawn = (source: string | undefined, exact: boolean) => exploreBranches(null, payload, EMPTY_PIN_SET, () => true, {
        path: {
          nodeIds: ["Contracts/PaymentRequest.cs", "Gateway/Controllers/PaymentsController.cs"],
          rows: ["PaymentRequest", source], exact
        }
      }).subgraph.links.map(link => [link.sourceSymbol, link.targetSymbol]);
      expect(drawn("Post", true)).toEqual([["Post", "PaymentRequest"]]);
      expect(drawn(undefined, true)).toEqual([[undefined, "PaymentRequest"]]);
      expect(drawn("Post", false)).toEqual([["Post", "PaymentRequest"]]);
      expect(drawn(undefined, false)).toHaveLength(2);

      expect(derived.wires.filter((wire) => wire.basis === "declared")).toEqual([{ from: "CLOUD", to: "ON-PREM", basis: "declared", edges: 1, lines: [], over: "IPsec tunnel" }]);
      expect(derived.things.find((entry) => entry.thing.name === "gateway")?.doors.map((door) => door.name)).toContain("POST api/payments");
      // Declared on the board and published by the docs too, so the door carries the file that publishes it.
      expect(derived.things.find((entry) => entry.thing.name === "oracle")?.doors).toEqual([{ name: "CENTRAL.ACCOUNT", kind: "table", file: "Database/Oracle/CENTRAL.ACCOUNT.sql" }]);
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  });
});

describe("this repository's board", () => {
  it("keeps the payment sample inside the repository without offering its payment API", async () => {
    const config = normalizeLiveDocumentationConfig(JSON.parse(fs.readFileSync(path.join(REPOSITORY, ".live-documentation.config.json"), "utf8")) as LiveDocumentationConfigInput);
    const graph = await readLiveDocGraph({ workspaceRoot: REPOSITORY, config });
    const board = parseBoard(fs.readFileSync(path.join(REPOSITORY, "board.md"), "utf8"));
    const [piece] = deriveBoardGraph(board, graph, "board.md", config.sampleRoots).things.filter(item => item.folder !== undefined);
    const controller = "tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs";
    expect(fs.readFileSync(path.join(REPOSITORY, controller), "utf8")).toContain("Post(");
    expect(piece.files).toContain(controller);
    expect(piece.doors.map(door => door.name)).not.toContain("POST api/payments");
    expect(piece.incidental?.doors).toContainEqual({ file: controller, name: "POST api/payments", kind: "route" });
  });

  it("keeps a sample's actual crossings traceable without assigning them to its host", async () => {
    const config = normalizeLiveDocumentationConfig(JSON.parse(fs.readFileSync(path.join(REPOSITORY, ".live-documentation.config.json"), "utf8")) as LiveDocumentationConfigInput);
    const graph = await readLiveDocGraph({ workspaceRoot: REPOSITORY, config });
    const board = parseBoard(fs.readFileSync(path.join(REPOSITORY, "board.md"), "utf8"));
    const dir = "tests/integration/programs/csharp/estate";
    const { wires } = deriveBoardGraph({ ...board, things: [
      { name: "repo", from: ".", holds: [], serves: [] },
      { name: "gateway", from: dir + "/Gateway", holds: [], serves: [] }
    ], connections: [] }, graph, "board.md", config.sampleRoots);
    const configWire = wires.find(w => w.lines.some(line => line.from === dir + "/Gateway/Web.config" && line.to === dir + "/Hub/App.config"));
    expect(configWire).toMatchObject({ from: "gateway", to: "repo", incidental: true, basis: "configuration" });
    expect(wires.find(w => w.door?.name === "GET api/payments/{paymentId}")).toMatchObject({ from: "repo", to: "gateway", incidental: true });
  });

  it("includes the entire scan and separates delivery from dependencies inside the download", async () => {
    const configInput = JSON.parse(fs.readFileSync(path.join(REPOSITORY, ".live-documentation.config.json"), "utf8")) as LiveDocumentationConfigInput;
    const config = normalizeLiveDocumentationConfig(configInput);
    const graph = await readLiveDocGraph({ workspaceRoot: REPOSITORY, config });

    const boardPath = config.board;
    expect(boardPath, "configured board path").toBeDefined();
    const board = parseBoard(fs.readFileSync(path.join(REPOSITORY, boardPath!), "utf8"));
    expect(lintBoard(board)).toEqual([]);
    const derived = deriveBoardGraph(board, graph, boardPath!, config.sampleRoots);
    expect(derived.issues).toEqual([]);
    const scanned = derived.things.filter(entry => entry.thing.from !== undefined);
    expect(scanned).toHaveLength(1);
    expect(scanned[0].files).toEqual(Object.keys(graph.files).sort());
    const workflow = fs.readFileSync(path.join(REPOSITORY, ".github/workflows/pages.yml"), "utf8");
    const readme = fs.readFileSync(path.join(REPOSITORY, "README.md"), "utf8");
    const actions = derived.wires.filter(w => w.from === "github-actions");
    expect(actions.map(w => w.over)).toEqual(["actions/deploy-pages", "actions/checkout"]);
    for (const action of actions) expect(workflow).toContain(`uses: ${action.over}@`);
    const download = derived.wires.find(w => w.to === "github-pages" && w.door);
    expect(download).toMatchObject({ basis: "declared", from: "browser", door: { kind: "address" } });
    expect(download!.door!.name).toMatch(/\/live-documentation-scanner\.html$/u);
    expect(readme).toContain(`](${download!.door!.name})`);
    expect(derived.wires.filter(w => w.dependency).map(w => [w.from, w.to])).toEqual([["browser", "grammars"], ["browser", "web-tree-sitter"]]);
    expect(derived.wires.every(w => w.basis === "declared" && w.lines.length === 0)).toBe(true);
  });
});
