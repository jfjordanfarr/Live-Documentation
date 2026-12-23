/**
 * Unit tests for symbol-highlight pure computation functions.
 *
 * Tests cover the logic for computing which symbols, edges, and nodes
 * should be highlighted when a symbol is hovered or pinned.
 */

import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload } from "../../../shared/types";
import { pairLines } from "./directory-flow";
import { computeSymbolHighlight } from "./symbol-highlight";
import type { LocalSubgraph, LocalEdge } from "./types";

describe("symbol-highlight", () => {
  /**
   * Creates a minimal node for testing.
   */
  function createNode(id: string, archetype = "implementation"): ExplorerNodePayload {
    return {
      id,
      name: id,
      codePath: `/${id}`,
      codeRelativePath: id,
      archetype,
      dependencies: [],
      dependents: [],
      missingDependencies: [],
      publicSymbols: [],
    };
  }

  /**
   * Creates a link for testing.
   */
  function createLink(
    sourceId: string,
    targetId: string,
    direction: "inbound" | "outbound",
    sourceSymbol?: string,
    targetSymbol?: string,
    kind = "dependency"
  ): LocalEdge {
    return {
      sourceId,
      targetId,
      direction,
      kind,
      sourceSymbol,
      targetSymbol
    };
  }

  describe("computeSymbolHighlight", () => {
    it("includes hovered node+symbol in relatedSymbols", () => {
      const center = createNode("center");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center],
        links: [],
        inboundIds: new Set(),
        outboundIds: new Set()
      };
      const result = computeSymbolHighlight(subgraph, "center", "MyFunction");

      expect(result.relatedSymbols.has("center:MyFunction")).toBe(true);
      expect(result.relatedNodeIds.has("center")).toBe(true);
    });

    it("finds outbound edges where source matches hovered symbol", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          createLink("center", "dep", "outbound", "useHelper", "helper")
        ],
        inboundIds: new Set(),
        outboundIds: new Set(["dep"])
      };
      const result = computeSymbolHighlight(subgraph, "center", "useHelper");

      expect(result.relatedEdges).toHaveLength(1);
      expect(result.relatedSymbols.has("center:useHelper")).toBe(true);
      expect(result.relatedSymbols.has("dep:helper")).toBe(true);
      expect(result.relatedNodeIds.has("dep")).toBe(true);
    });

    it("finds inbound edges where target matches hovered symbol", () => {
      const center = createNode("center");
      const dependent = createNode("dependent");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dependent],
        links: [
          createLink("dependent", "center", "inbound", "consumerFunc", "exportedAPI")
        ],
        inboundIds: new Set(["dependent"]),
        outboundIds: new Set()
      };
      const result = computeSymbolHighlight(subgraph, "center", "exportedAPI");

      expect(result.relatedEdges).toHaveLength(1);
      expect(result.relatedSymbols.has("center:exportedAPI")).toBe(true);
      expect(result.relatedSymbols.has("dependent:consumerFunc")).toBe(true);
      expect(result.relatedNodeIds.has("dependent")).toBe(true);
    });

    it("does not merge distinct case-sensitive documented identities", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          createLink("center", "dep", "outbound", "MyFunction", "targetFunc")
        ],
        inboundIds: new Set(),
        outboundIds: new Set(["dep"])
      };
      // The projection resolves references to exact documented headings; a differently named symbol has no such edge.
      const result = computeSymbolHighlight(subgraph, "center", "MYFUNCTION");

      expect(result.relatedEdges).toHaveLength(0);
      expect(computeSymbolHighlight(subgraph, "center", "MyFunction").relatedEdges).toHaveLength(1);
    });

    it("handles __internals__ hover on center node", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          // Edge where center's source symbol is empty (Internals)
          createLink("center", "dep", "outbound", "", "helper"),
          // Edge where center's target symbol is empty (Internals)
          createLink("dep", "center", "inbound", "consumer", "")
        ],
        inboundIds: new Set(["dep"]),
        outboundIds: new Set(["dep"])
      };
      const result = computeSymbolHighlight(subgraph, "center", "__internals__");

      // Should find both edges since they involve Internals on center
      expect(result.relatedEdges).toHaveLength(2);
    });

    it("isolates a neighbor’s private/file references independently of the reading focus", () => {
      const center = createNode("center");
      const neighbor = createNode("neighbor");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, neighbor],
        links: [
          createLink("center", "neighbor", "outbound", "funcA", "targetA"),
          createLink("neighbor", "center", "inbound", "funcB", "targetB"),
          createLink("neighbor", "center", "inbound", undefined, "helper"),
          createLink("center", "neighbor", "outbound", "caller", undefined)
        ],
        inboundIds: new Set(["neighbor"]),
        outboundIds: new Set(["neighbor"])
      };
      const result = computeSymbolHighlight(subgraph, "neighbor", "__internals__");

      expect(result.relatedEdges).toEqual(subgraph.links.slice(2));
      expect(result.relatedSymbols.has("neighbor:funcb")).toBe(false);
      const refocused = computeSymbolHighlight({ ...subgraph, center: neighbor }, "neighbor", "__internals__");
      expect(refocused.relatedEdges).toEqual(result.relatedEdges);
    });

    it("marks edges without source symbol as __internals__", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          createLink("center", "dep", "outbound", undefined, "helper")
        ],
        inboundIds: new Set(),
        outboundIds: new Set(["dep"])
      };
      const result = computeSymbolHighlight(subgraph, "center", "__internals__");

      expect(result.relatedSymbols.has("center:__internals__")).toBe(true);
    });

    it("marks edges without target symbol as __internals__", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          createLink("dep", "center", "inbound", "consumer", undefined)
        ],
        inboundIds: new Set(["dep"]),
        outboundIds: new Set()
      };
      const result = computeSymbolHighlight(subgraph, "center", "__internals__");

      expect(result.relatedSymbols.has("center:__internals__")).toBe(true);
    });

    it("handles multiple edges with same symbol on different nodes", () => {
      const center = createNode("center");
      const dep1 = createNode("dep1");
      const dep2 = createNode("dep2");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep1, dep2],
        links: [
          createLink("center", "dep1", "outbound", "commonFunc", "handler"),
          createLink("center", "dep2", "outbound", "commonFunc", "handler")
        ],
        inboundIds: new Set(),
        outboundIds: new Set(["dep1", "dep2"])
      };
      const result = computeSymbolHighlight(subgraph, "center", "commonFunc");

      expect(result.relatedEdges).toHaveLength(2);
      expect(result.relatedNodeIds.has("dep1")).toBe(true);
      expect(result.relatedNodeIds.has("dep2")).toBe(true);
    });

    it("only matches edges where hovered node is the relevant endpoint", () => {
      const center = createNode("center");
      const dep = createNode("dep");
      const subgraph: LocalSubgraph = {
        center,
        nodes: [center, dep],
        links: [
          // Edge where the symbol is on dep, not on center
          createLink("center", "dep", "outbound", "centerFunc", "depFunc")
        ],
        inboundIds: new Set(),
        outboundIds: new Set(["dep"])
      };
      // Hovering 'depFunc' on center should NOT match (depFunc is on dep)
      const resultWrong = computeSymbolHighlight(subgraph, "center", "depFunc");
      expect(resultWrong.relatedEdges).toHaveLength(0);

      // Hovering 'centerFunc' on center SHOULD match
      const resultRight = computeSymbolHighlight(subgraph, "center", "centerFunc");
      expect(resultRight.relatedEdges).toHaveLength(1);

      // Hovering 'depFunc' on dep SHOULD match
      const resultDep = computeSymbolHighlight(subgraph, "dep", "depFunc");
      expect(resultDep.relatedEdges).toHaveLength(1);
    });

    // The owner's picture of 2026-11-19: in Flow, the default, every wire between two cards of an opened directory is a
    // pair line between the files' hubs, standing for the links the picture does not draw symbol by symbol. A row's
    // hover kept none of them, so it faded every wire of the picture.
    describe("a pair line of an opened directory", () => {
      const service = createNode("PaymentService.cs"), config = createNode("App.config"), context = createNode("PaymentsContext.cs");
      const subgraph: LocalSubgraph = {
        center: null,
        nodes: [service, config, context],
        links: pairLines([
          // App.config's Internals uses PaymentService.cs's row PaymentService: the cycle's return.
          { sourceId: "App.config", targetId: "PaymentService.cs", kind: "dependency", targetSymbol: "PaymentService" },
          { sourceId: "PaymentService.cs", targetId: "PaymentsContext.cs", kind: "dependency", targetSymbol: "PaymentsContext (class)" },
          { sourceId: "PaymentsContext.cs", targetId: "App.config", kind: "dependency", targetSymbol: "PaymentsDb" }
        ]),
        inboundIds: new Set(),
        outboundIds: new Set()
      };
      const pairsOf = (edges: readonly LocalEdge[]): string[] => edges.map(edge => `${edge.sourceId} uses ${edge.targetId}`);

      it("is kept by the hover of a row one of its links ends at, at either end", () => {
        const offering = computeSymbolHighlight(subgraph, "PaymentService.cs", "PaymentService");
        expect(pairsOf(offering.relatedEdges)).toEqual(["App.config uses PaymentService.cs"]);
        expect(offering.relatedNodeIds).toEqual(new Set(["PaymentService.cs", "App.config"]));
        // The row at the link's far end is lit, here App.config's Internals.
        expect(offering.relatedSymbols).toEqual(new Set(["PaymentService.cs:PaymentService", "App.config:__internals__"]));
        const using = computeSymbolHighlight(subgraph, "App.config", "__internals__");
        expect(pairsOf(using.relatedEdges)).toEqual(["App.config uses PaymentService.cs"]);
        const offered = computeSymbolHighlight(subgraph, "App.config", "PaymentsDb");
        expect(pairsOf(offered.relatedEdges)).toEqual(["PaymentsContext.cs uses App.config"]);
        expect(offered.relatedSymbols).toEqual(new Set(["App.config:PaymentsDb", "PaymentsContext.cs:__internals__"]));
      });

      it("is not kept by the hover of a row none of its links ends at", () => {
        expect(computeSymbolHighlight(subgraph, "App.config", "Estate.Payments.PaymentService").relatedEdges).toEqual([]);
        expect(pairsOf(computeSymbolHighlight(subgraph, "PaymentService.cs", "__internals__").relatedEdges))
          .toEqual(["PaymentService.cs uses PaymentsContext.cs"]);
      });
    });
  });
});
