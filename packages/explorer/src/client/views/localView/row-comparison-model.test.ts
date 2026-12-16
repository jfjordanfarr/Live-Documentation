/**
 * Verifies one-hop row comparison resolution, target symbol preservation (`PaymentsEnabled` vs sibling
 * `GatewayBaseUrl`), `"Recorded on Post"` file-only attribution, multi-hop refusal (`no-path`),
 * eligibility ordering from held lists + explicit destinations, and `ask.compare` round-tripping.
 */
import { describe, expect, it } from "vitest";

import type { GraphFile, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import {
  directComparisonVerdict,
  findComparablePairs,
  NO_DIRECT_PATH_FOUND,
  resolveComparisonFromAsk
} from "./row-comparison-model";

function makeGraph(files: Record<string, GraphFile>): LiveDocGraph {
  const outbound = new Map<string, Set<string>>();
  const inbound = new Map<string, Set<string>>();
  for (const [path, file] of Object.entries(files)) {
    const out = new Set(file.outbound);
    outbound.set(path, out);
    for (const target of out) {
      let set = inbound.get(target);
      if (!set) {
        set = new Set();
        inbound.set(target, set);
      }
      set.add(path);
    }
  }
  return {
    root: ".live-documentation",
    files,
    outbound,
    inbound
  } as unknown as LiveDocGraph;
}

function makePortalGraph(): LiveDocGraph {
  const controller: GraphFile = {
    codePath: "Portal/Controllers/PaymentsController.cs",
    archetype: "implementation",
    entries: [],
    authored: "",
    symbols: [
      { name: "Post", slug: "symbol-post", kind: "method", flags: [], references: [], sections: [] },
      { name: "Get", slug: "symbol-get", kind: "method", flags: [], references: [], sections: [] }
    ],
    dependencies: [],
    edges: [
      { kind: "import", label: "PaymentsEnabled", from: "symbol-post", to: "Portal/App_Code/Globals.cs", toSymbol: "symbol-paymentsenabled" },
      { kind: "import", label: "GatewayBaseUrl", from: "symbol-get", to: "Portal/App_Code/Globals.cs", toSymbol: "symbol-gatewaybaseurl" },
      { kind: "import", label: "SendAsync", from: "symbol-post", to: "Portal/Services/GatewayClient.cs", toSymbol: "symbol-sendasync" }
    ],
    outbound: ["Portal/App_Code/Globals.cs", "Portal/Services/GatewayClient.cs"],
    inbound: []
  };

  const globals: GraphFile = {
    codePath: "Portal/App_Code/Globals.cs",
    archetype: "implementation",
    entries: [],
    authored: "",
    symbols: [
      { name: "PaymentsEnabled", slug: "symbol-paymentsenabled", kind: "property", flags: [], references: [], sections: [] },
      { name: "GatewayBaseUrl", slug: "symbol-gatewaybaseurl", kind: "property", flags: [], references: [], sections: [] }
    ],
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: ["Portal/Controllers/PaymentsController.cs"]
  };

  const gatewayClient: GraphFile = {
    codePath: "Portal/Services/GatewayClient.cs",
    archetype: "implementation",
    entries: [],
    authored: "",
    symbols: [
      { name: "SendAsync", slug: "symbol-sendasync", kind: "method", flags: [], references: [], sections: [] }
    ],
    dependencies: [],
    edges: [
      { kind: "import", label: "Log", from: "symbol-sendasync", to: "Portal/Services/AuditLog.cs", toSymbol: "symbol-log" }
    ],
    outbound: ["Portal/Services/AuditLog.cs"],
    inbound: ["Portal/Controllers/PaymentsController.cs"]
  };

  const auditLog: GraphFile = {
    codePath: "Portal/Services/AuditLog.cs",
    archetype: "implementation",
    entries: [],
    authored: "",
    symbols: [
      { name: "Log", slug: "symbol-log", kind: "method", flags: [], references: [], sections: [] }
    ],
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: ["Portal/Services/GatewayClient.cs"]
  };

  return makeGraph({
    [controller.codePath]: controller,
    [globals.codePath]: globals,
    [gatewayClient.codePath]: gatewayClient,
    [auditLog.codePath]: auditLog
  });
}

describe("row-comparison-model", () => {
  it("preserves exact target symbol PaymentsEnabled so Get is file-only recorded on Post, not falsely matched to GatewayBaseUrl", () => {
    const graph = makePortalGraph();
    const resolved = resolveComparisonFromAsk(graph, {
      rows: [
        "Portal/Controllers/PaymentsController.cs#Post",
        "Portal/Controllers/PaymentsController.cs#Get"
      ],
      with: "Portal/App_Code/Globals.cs#PaymentsEnabled",
      front: 1
    });

    expect(resolved).not.toBeNull();
    expect(resolved!.sourceId).toBe("Portal/Controllers/PaymentsController.cs");
    expect(resolved!.targetId).toBe("Portal/App_Code/Globals.cs");
    expect(resolved!.active).toBe(1);
    expect(resolved!.answers).toEqual([
      { symbol: "Post", verdict: "found-rows", offered: "PaymentsEnabled" },
      { symbol: "Get", verdict: "found-files", offered: "PaymentsEnabled", recordedOn: "Post" }
    ]);
    expect(directComparisonVerdict(resolved!.answers[0])).toBe("Post uses PaymentsEnabled");
    expect(directComparisonVerdict(resolved!.answers[1])).toBe("File path only \u00b7 Recorded on Post");
  });

  it("refuses multi-hop shortcuts: a 2-hop target returns no-path and 'No direct path found'", () => {
    const graph = makePortalGraph();
    const resolved = resolveComparisonFromAsk(graph, {
      rows: [
        "Portal/Controllers/PaymentsController.cs#Post",
        "Portal/Controllers/PaymentsController.cs#Get"
      ],
      with: "Portal/Services/AuditLog.cs#Log",
      front: 0
    });

    expect(resolved).not.toBeNull();
    expect(resolved!.answers).toEqual([
      { symbol: "Post", verdict: "no-path" },
      { symbol: "Get", verdict: "no-path" }
    ]);
    expect(directComparisonVerdict(resolved!.answers[0])).toBe(NO_DIRECT_PATH_FOUND);
  });

  it("finds eligible pairs from held items and prefers explicit destination over held third files", () => {
    const graph = makePortalGraph();
    const held = [
      "Portal/Controllers/PaymentsController.cs#Post",
      "Portal/Controllers/PaymentsController.cs#Get",
      "Portal/Services/GatewayClient.cs"
    ];

    const fromHeld = findComparablePairs(graph, held);
    expect(fromHeld).toHaveLength(1);
    expect(fromHeld[0]).toMatchObject({
      sourceId: "Portal/Controllers/PaymentsController.cs",
      targetId: "Portal/Services/GatewayClient.cs",
      symbols: ["Post", "Get"]
    });

    // Explicit destination (Globals.cs#PaymentsEnabled) takes precedence over held GatewayClient.cs
    const fromExplicit = findComparablePairs(graph, held, "Portal/App_Code/Globals.cs#PaymentsEnabled");
    expect(fromExplicit).toHaveLength(1);
    expect(fromExplicit[0]).toMatchObject({
      sourceId: "Portal/Controllers/PaymentsController.cs",
      targetId: "Portal/App_Code/Globals.cs",
      targetAddress: "Portal/App_Code/Globals.cs#PaymentsEnabled",
      symbols: ["Post", "Get"]
    });

    // Ignoring internals: and single-row holds produces zero pairs
    expect(findComparablePairs(graph, [
      "Portal/Controllers/PaymentsController.cs#Post",
      "internals:Portal/Controllers/PaymentsController.cs",
      "Portal/Services/GatewayClient.cs"
    ])).toEqual([]);
  });
});
