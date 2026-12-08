import { describe, expect, it } from "vitest";

import {
  aggregateShellPolarities,
  characteristicFieldRadius,
  computeFilePolarities,
  DEFAULT_DOOR_PULL,
  exteriorDoorWeight,
  FLOW_POLARITY_PRESETS,
  isBuildFoundationNode,
  MAX_DOOR_PULL,
  type PolarityLinkInput,
  type PolarityNodeInput
} from "./forceGraphPolarity";

const file = (
  id: string,
  extra: Partial<PolarityNodeInput> = {}
): PolarityNodeInput => ({
  id,
  archetype: "implementation",
  ...extra
});

describe("3D Flow apical/basal polarity model (forceGraphPolarity.ts)", () => {
  it("classifies exterior World Map doors accurately while excluding SQL foundations and unhosted contracts", () => {
    expect(exteriorDoorWeight(undefined)).toBe(0);
    expect(exteriorDoorWeight([])).toBe(0);
    // HTTP route attached opening -> 1.0
    expect(
      exteriorDoorWeight([{ name: "CreatePayment", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }])
    ).toBe(1);
    // Hosted SOAP service-contract opening -> 1.0
    expect(
      exteriorDoorWeight([{ name: "PaymentHub", kind: "class", openings: [{ name: "{urn:hub}IPaymentHub", kind: "service-contract" }] }])
    ).toBe(1);
    // Standalone legacy route/service-contract symbol kind -> 1.0
    expect(exteriorDoorWeight([{ name: "GET /api/brands", kind: "route" }])).toBe(1);
    expect(exteriorDoorWeight([{ name: "ICatalogService", kind: "service-contract" }])).toBe(1);
    // Hosted endpoint address config -> 0.65
    expect(exteriorDoorWeight([{ name: "net.tcp://hub", kind: "address" }])).toBe(0.65);
    // Shared contract without hosted opening -> NOT an exterior door
    expect(
      exteriorDoorWeight([{ name: "IPaymentHub", kind: "interface", contracts: [{ name: "{urn:hub}IPaymentHub", kind: "service-contract" }] }])
    ).toBe(0);
    // SQL tables, views, procedures, sequences -> basal data foundations, NOT exterior doors
    for (const kind of ["table", "view", "procedure", "sql-function", "sequence", "sql-type"]) {
      expect(exteriorDoorWeight([{ name: "dbo.Payment", kind }]), kind).toBe(0);
      expect(exteriorDoorWeight([{ name: "dbo.Payment", kind: "class", openings: [{ name: "dbo.Payment", kind }] }]), `opening:${kind}`).toBe(0);
      // Even if tagged with an entry, pure SQL object scripts stay basal (0)
      expect(exteriorDoorWeight([{ name: "dbo.Payment", kind }], [{ reason: "declared" }]), `sql+entry:${kind}`).toBe(0);
    }
    // Runtime execution entries: command / program / declared -> 0.85; build-time module exports -> 0 (NOT runtime doors!)
    expect(exteriorDoorWeight(undefined, [{ reason: "command", command: "live-docs:generate" }])).toBe(0.85);
    expect(exteriorDoorWeight([], [{ reason: "program" }])).toBe(0.85);
    expect(exteriorDoorWeight([], [{ reason: "declared" }])).toBe(0.85);
    expect(exteriorDoorWeight([], [{ reason: "module" }])).toBe(0);
    // Precedence: route (1.0) > command (0.85) > address (0.65) > module (0)
    expect(
      exteriorDoorWeight(
        [{ name: "Post", kind: "method", openings: [{ name: "POST api/pay", kind: "route" }] }],
        [{ reason: "command", command: "serve" }]
      )
    ).toBe(1);
    expect(
      exteriorDoorWeight(
        [{ name: "net.tcp://hub", kind: "address" }],
        [{ reason: "command", command: "host" }]
      )
    ).toBe(0.85);
    expect(
      exteriorDoorWeight(
        [{ name: "net.tcp://hub", kind: "address" }],
        [{ reason: "module" }]
      )
    ).toBe(0.65);
  });

  it("stratifies a layered chain monotonically from apical doors down to basal foundations and keeps directory hubs/tests/docs/isolates neutral", () => {
    const nodes: PolarityNodeInput[] = [
      file("Portal/Controller.cs", {
        publicSymbolsExtended: [{ name: "Post", kind: "method", openings: [{ name: "POST api/pay", kind: "route" }] }]
      }),
      file("Portal/Service.cs"),
      file("Hub/PaymentHub.cs", {
        publicSymbolsExtended: [{ name: "Submit", kind: "class", openings: [{ name: "{urn:hub}IHub", kind: "service-contract" }] }]
      }),
      file("Data/Context.cs"),
      file("Db/dbo.usp_Pay.sql", { publicSymbolsExtended: [{ name: "dbo.usp_Pay", kind: "procedure" }] }),
      file("Db/dbo.Payment.sql", { publicSymbolsExtended: [{ name: "dbo.Payment", kind: "table" }] }),
      file("Contracts/Request.cs"),
      file("Cli/Runner.ts"),
      file("Tests/Request.test.ts", { archetype: "test" }),
      file("related:docs/arch.md", { archetype: "related-doc" }),
      file("directory:Portal", { directoryPath: "Portal", archetype: "directory" }),
      file("Orphan.ts")
    ];
    const links: PolarityLinkInput[] = [
      { source: "Portal/Controller.cs", target: "Portal/Service.cs", forward: 2, backward: 0, kind: "dependency" },
      { source: "Portal/Service.cs", target: "Hub/PaymentHub.cs", forward: 2, backward: 0, kind: "dependency" },
      { source: "Hub/PaymentHub.cs", target: "Data/Context.cs", forward: 2, backward: 0, kind: "dependency" },
      { source: "Data/Context.cs", target: "Db/dbo.usp_Pay.sql", forward: 1, backward: 0, kind: "dependency" },
      { source: "Db/dbo.usp_Pay.sql", target: "Db/dbo.Payment.sql", forward: 1, backward: 0, kind: "dependency" },
      // Shared DTO used across multiple layers -> basal bedrock
      { source: "Portal/Controller.cs", target: "Contracts/Request.cs", forward: 2, backward: 0, kind: "dependency" },
      { source: "Portal/Service.cs", target: "Contracts/Request.cs", forward: 2, backward: 0, kind: "dependency" },
      { source: "Hub/PaymentHub.cs", target: "Contracts/Request.cs", forward: 3, backward: 0, kind: "dependency" },
      { source: "Cli/Runner.ts", target: "Portal/Service.cs", forward: 1, backward: 0, kind: "dependency" },
      // Non-code and structural edges must not skew production code polarity
      { source: "Tests/Request.test.ts", target: "Contracts/Request.cs", forward: 4, backward: 0, kind: "dependency" },
      { source: "related:docs/arch.md", target: "Portal/Controller.cs", forward: 1, backward: 0, kind: "cited-by" },
      { source: "directory:Portal", target: "Portal/Controller.cs", forward: 1, backward: 0, kind: "containment" }
    ];

    const polarities = computeFilePolarities(nodes, links);

    // Non-code observers, directory hubs, and isolated files get zero polarity (absent)
    expect(polarities.has("Tests/Request.test.ts")).toBe(false);
    expect(polarities.has("related:docs/arch.md")).toBe(false);
    expect(polarities.has("directory:Portal")).toBe(false);
    expect(polarities.has("Orphan.ts")).toBe(false);

    // Doors get strong apical vertical and strong outward weight
    const ctrl = polarities.get("Portal/Controller.cs")!;
    const hub = polarities.get("Hub/PaymentHub.cs")!;
    expect(ctrl.door).toBe(1);
    expect(ctrl.vertical).toBeGreaterThan(0.75);
    expect(ctrl.outward).toBeGreaterThan(0.8);
    expect(hub.door).toBe(1);
    expect(hub.vertical).toBeGreaterThan(0.65);
    expect(hub.outward).toBeGreaterThan(0.75);

    // Pure entry CLI consumer gets moderate apical and moderate outward weight (< true doors)
    const cli = polarities.get("Cli/Runner.ts")!;
    expect(cli.door).toBe(0);
    expect(cli.vertical).toBeGreaterThan(0.3);
    expect(cli.outward).toBeGreaterThan(0.1);
    expect(cli.outward).toBeLessThan(ctrl.outward);

    // Basal layers descend below mid layers and have zero outward push
    const ctx = polarities.get("Data/Context.cs")!;
    const proc = polarities.get("Db/dbo.usp_Pay.sql")!;
    const table = polarities.get("Db/dbo.Payment.sql")!;
    const req = polarities.get("Contracts/Request.cs")!;
    expect(ctx.vertical).toBeGreaterThan(proc.vertical);
    expect(proc.vertical).toBeGreaterThan(table.vertical);
    expect(table.vertical).toBeLessThan(-0.5);
    expect(table.outward).toBe(0);
    expect(req.vertical).toBeLessThan(-0.5);
    expect(req.outward).toBe(0);
  });

  it("is deterministic and invariant to input order, handles pure cycles symmetrically, and scales field radius smoothly", () => {
    const nodes: PolarityNodeInput[] = [file("a.ts"), file("b.ts"), file("c.ts"), file("d.ts")];
    const links: PolarityLinkInput[] = [
      { source: "a.ts", target: "b.ts", count: 3 },
      { source: "b.ts", target: "c.ts", count: 2 },
      { source: "c.ts", target: "d.ts", count: 1 }
    ];
    const forward = computeFilePolarities(nodes, links);
    const reversed = computeFilePolarities([...nodes].reverse(), [...links].reverse());
    expect([...reversed.entries()].sort()).toEqual([...forward.entries()].sort());

    // Symmetric 2-cycle cancels cleanly to neutral
    const cycle = computeFilePolarities(
      [file("x.ts"), file("y.ts")],
      [{ source: "x.ts", target: "y.ts", forward: 2, backward: 2 }]
    );
    expect(cycle.size).toBe(0);

    // Characteristic radius reflects true component packing without inflating tiny components
    const small = characteristicFieldRadius([4, 4, 4], 110);
    const large = characteristicFieldRadius(new Array(200).fill(8), 110);
    expect(small).toBeGreaterThanOrEqual(40);
    expect(small).toBeLessThan(120);
    expect(large).toBeGreaterThan(small * 3);
  });

  it("lifts CLI command and declared app entries to apical doorway weight while keeping foundational module exports ordered", () => {
    const nodes: PolarityNodeInput[] = [
      file("scripts/live-docs/generate.ts", { entries: [{ reason: "command", command: "live-docs:generate" }] }),
      file("packages/explorer/src/client/index.ts", { entries: [{ reason: "declared" }] }),
      file("packages/stored-form/src/storedForm.ts", { entries: [{ reason: "module" }] }),
      file("packages/engine/src/live-docs/coreTypes.ts"),
      file("packages/explorer/src/client/stored-scan.ts")
    ];
    const links: PolarityLinkInput[] = [
      { source: "scripts/live-docs/generate.ts", target: "packages/engine/src/live-docs/coreTypes.ts", forward: 2, backward: 0 },
      { source: "packages/explorer/src/client/index.ts", target: "packages/explorer/src/client/stored-scan.ts", forward: 3, backward: 0 },
      { source: "packages/explorer/src/client/stored-scan.ts", target: "packages/stored-form/src/storedForm.ts", forward: 4, backward: 0 },
      { source: "packages/explorer/src/client/stored-scan.ts", target: "packages/engine/src/live-docs/coreTypes.ts", forward: 2, backward: 0 }
    ];
    const pol = computeFilePolarities(nodes, links);
    const gen = pol.get("scripts/live-docs/generate.ts")!;
    const idx = pol.get("packages/explorer/src/client/index.ts")!;
    const mod = pol.get("packages/stored-form/src/storedForm.ts")!;
    const core = pol.get("packages/engine/src/live-docs/coreTypes.ts")!;

    expect(gen.door).toBe(0.85);
    expect(idx.door).toBe(0.85);
    // Build-time library module export is NOT an exterior runtime door and sits basally when depended upon.
    expect(mod.door).toBe(0);
    expect(mod.outward).toBe(0);
    expect(core.door).toBe(0);
    expect(gen.vertical).toBeGreaterThan(0.65);
    expect(idx.vertical).toBeGreaterThan(0.75);
    expect(gen.outward).toBeGreaterThan(0.65);
    expect(idx.outward).toBeGreaterThan(0.65);
    expect(core.vertical).toBeLessThan(-0.5);
    expect(mod.vertical).toBeLessThan(0);
    expect(mod.vertical).toBeLessThan(idx.vertical - 0.8);
  });

  it("anchors build-time solutions, project manifests, and non-hosting configs basally without demoting hosted address configs", () => {
    const nodes: PolarityNodeInput[] = [
      file("Estate.sln"),
      file("Contracts/Contracts.csproj", { publicSymbolsExtended: [{ name: "Contracts", kind: "library" }] }),
      file("Gateway/Gateway.csproj", { publicSymbolsExtended: [{ name: "Gateway", kind: "library" }] }),
      file("Gateway/Web.config"),
      file("Hub/App.config", { publicSymbolsExtended: [{ name: "net.tcp://hub:8731/PaymentHub", kind: "address" }] }),
      file("package.json", { publicSymbolsExtended: [{ name: "app", kind: "package" }] }),
      file("Gateway/Controllers/PaymentsController.cs", {
        publicSymbolsExtended: [{ name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }]
      }),
      file("Contracts/IPaymentHub.cs")
    ];
    const links: PolarityLinkInput[] = [
      { source: "Estate.sln", target: "Contracts/Contracts.csproj", forward: 1, backward: 0 },
      { source: "Estate.sln", target: "Gateway/Gateway.csproj", forward: 1, backward: 0 },
      { source: "Gateway/Gateway.csproj", target: "Contracts/Contracts.csproj", forward: 1, backward: 0 },
      { source: "Gateway/Web.config", target: "Contracts/IPaymentHub.cs", forward: 1, backward: 0 },
      { source: "Gateway/Controllers/PaymentsController.cs", target: "Contracts/IPaymentHub.cs", forward: 2, backward: 0 },
      { source: "Gateway/Controllers/PaymentsController.cs", target: "Gateway/Web.config", forward: 1, backward: 0 },
      { source: "Hub/App.config", target: "Contracts/IPaymentHub.cs", forward: 1, backward: 0 },
      { source: "package.json", target: "Contracts/IPaymentHub.cs", forward: 1, backward: 0 }
    ];

    expect(isBuildFoundationNode(nodes[0])).toBe(true);
    expect(isBuildFoundationNode(nodes[1])).toBe(true);
    expect(isBuildFoundationNode(nodes[3])).toBe(true);
    expect(isBuildFoundationNode(nodes[4])).toBe(false); // App.config hosting an address stays a runtime doorway!
    expect(isBuildFoundationNode(nodes[5])).toBe(true);

    const pol = computeFilePolarities(nodes, links);
    for (const id of ["Estate.sln", "Contracts/Contracts.csproj", "Gateway/Gateway.csproj", "Gateway/Web.config", "package.json"]) {
      const p = pol.get(id)!;
      expect(p.buildFoundation, id).toBe(true);
      expect(p.vertical, id).toBeLessThanOrEqual(-0.8);
      expect(p.outward, id).toBe(0);
      expect(p.door, id).toBe(0);
    }
    const appCfg = pol.get("Hub/App.config")!;
    expect(appCfg.door).toBe(0.65);
    expect(appCfg.vertical).toBeGreaterThan(0.4);
    expect(appCfg.buildFoundation).toBeUndefined();
    const ctrl = pol.get("Gateway/Controllers/PaymentsController.cs")!;
    expect(ctrl.vertical).toBeGreaterThan(0.75);
  });

  it("gates shell doorway boost by doorway concentration so one stray script in a large foundation community does not invert the core", () => {
    const coreFiles = Array.from({ length: 40 }, (_, i) => file(`core/m${i}.ts`));
    const strayScript = file("scripts/one-off.ts", { entries: [{ reason: "command", command: "one-off" }] });
    const appFiles = [
      file("app/index.ts", { entries: [{ reason: "declared" }] }),
      file("app/cli.ts", { entries: [{ reason: "command", command: "cli" }] }),
      file("app/view.ts")
    ];
    const links: PolarityLinkInput[] = [
      ...coreFiles.map((c, i) => ({ source: appFiles[i % appFiles.length].id, target: c.id, forward: 2, backward: 0 })),
      { source: "scripts/one-off.ts", target: "core/m0.ts", forward: 1, backward: 0 }
    ];
    const filePol = computeFilePolarities([...coreFiles, strayScript, ...appFiles], links);
    const shells = [
      { id: "comm:app", files: appFiles.map(f => f.id) },
      { id: "comm:core", files: [...coreFiles.map(f => f.id), strayScript.id] }
    ];
    const macroLinks: PolarityLinkInput[] = [{ source: "comm:app", target: "comm:core", forward: 9, backward: 0 }];
    const agg = aggregateShellPolarities(shells, filePol, macroLinks);
    expect(agg.get("comm:app")!.door).toBeCloseTo(0.85, 6);
    expect(agg.get("comm:core")!.door).toBeLessThan(0.25);
    expect(agg.get("comm:app")!.vertical).toBeGreaterThan(0.5);
    expect(agg.get("comm:core")!.vertical).toBeLessThan(-0.2);
    expect(agg.get("comm:app")!.outward).toBeGreaterThan(agg.get("comm:core")!.outward + 0.3);
  });

  it("aggregates community macro-shell polarities from constituent files and inter-community directed flow", () => {
    const nodes: PolarityNodeInput[] = [
      file("web/a.cs", { publicSymbolsExtended: [{ name: "Get", kind: "method", openings: [{ name: "GET api/items", kind: "route" }] }] }),
      file("web/b.cs"),
      file("core/types.cs"),
      file("core/model.cs"),
      file("tests/only.test.ts", { archetype: "test" })
    ];
    const links: PolarityLinkInput[] = [
      { source: "web/a.cs", target: "web/b.cs", forward: 2, backward: 0 },
      { source: "web/b.cs", target: "core/types.cs", forward: 4, backward: 0 },
      { source: "web/b.cs", target: "core/model.cs", forward: 3, backward: 0 },
      { source: "core/model.cs", target: "core/types.cs", forward: 2, backward: 0 }
    ];
    const filePol = computeFilePolarities(nodes, links);
    const shells = [
      { id: "community:web", files: ["web/a.cs", "web/b.cs"] },
      { id: "community:core", files: ["core/types.cs", "core/model.cs"] },
      { id: "community:tests", files: ["tests/only.test.ts"] }
    ];
    const macroLinks: PolarityLinkInput[] = [
      { source: "community:web", target: "community:core", forward: 7, backward: 0, kind: "dependency" }
    ];
    const agg = aggregateShellPolarities(shells, filePol, macroLinks);
    expect(agg.get("community:web")!.vertical).toBeGreaterThan(0.5);
    expect(agg.get("community:web")!.outward).toBeGreaterThan(0.7);
    expect(agg.get("community:core")!.vertical).toBeLessThan(-0.4);
    expect(agg.get("community:core")!.outward).toBe(0);
    expect(agg.has("community:tests")).toBe(false);
  });

  it("exports door pull bounds, preserves distinct preset profiles, and uses sqrt concentration for multi-door communities while gating single-entry cores", () => {
    expect(DEFAULT_DOOR_PULL).toBe(4);
    expect(MAX_DOOR_PULL).toBe(6);

    // Presets are strictly ordered vertically (off < outward < gentle < hyphae) and radially (gentle < hyphae < outward).
    expect(FLOW_POLARITY_PRESETS.off.verticalStrength).toBe(0);
    expect(FLOW_POLARITY_PRESETS.off.directedStrength).toBe(0);
    expect(FLOW_POLARITY_PRESETS.outward.verticalSpan).toBeLessThan(FLOW_POLARITY_PRESETS.gentle.verticalSpan);
    expect(FLOW_POLARITY_PRESETS.gentle.verticalSpan).toBeLessThan(FLOW_POLARITY_PRESETS.hyphae.verticalSpan);
    expect(FLOW_POLARITY_PRESETS.outward.directedStrength).toBeLessThan(FLOW_POLARITY_PRESETS.gentle.directedStrength);
    expect(FLOW_POLARITY_PRESETS.gentle.directedStrength).toBeLessThan(FLOW_POLARITY_PRESETS.hyphae.directedStrength);
    expect(FLOW_POLARITY_PRESETS.gentle.outwardStrength).toBeLessThan(FLOW_POLARITY_PRESETS.hyphae.outwardStrength);
    expect(FLOW_POLARITY_PRESETS.hyphae.outwardStrength).toBeLessThan(FLOW_POLARITY_PRESETS.outward.outwardStrength);

    // 150-file CLI community with 10 real command doors vs 500-file core with 1 stray entry.
    const cliDoors = Array.from({ length: 10 }, (_, i) =>
      file(`cli/cmd${i}.ts`, { entries: [{ reason: "command", command: `cmd-${i}` }] })
    );
    const cliHelpers = Array.from({ length: 140 }, (_, i) => file(`cli/helper${i}.ts`));
    const coreFiles = Array.from({ length: 499 }, (_, i) => file(`core/base${i}.ts`));
    const strayEntry = file("core/stray.ts", { entries: [{ reason: "command", command: "stray" }] });
    const links: PolarityLinkInput[] = [
      ...cliHelpers.map((h, i) => ({ source: cliDoors[i % cliDoors.length].id, target: h.id, forward: 2, backward: 0 })),
      ...coreFiles.map((c, i) => ({ source: cliHelpers[i % cliHelpers.length].id, target: c.id, forward: 1, backward: 0 })),
      { source: strayEntry.id, target: coreFiles[0].id, forward: 1, backward: 0 }
    ];
    const filePol = computeFilePolarities([...cliDoors, ...cliHelpers, ...coreFiles, strayEntry], links);
    const agg = aggregateShellPolarities(
      [
        { id: "comm:cli", files: [...cliDoors, ...cliHelpers].map(f => f.id) },
        { id: "comm:core", files: [...coreFiles, strayEntry].map(f => f.id) }
      ],
      filePol,
      [{ source: "comm:cli", target: "comm:core", forward: 25, backward: 0 }]
    );

    const cliShell = agg.get("comm:cli")!;
    const coreShell = agg.get("comm:core")!;
    // 10/150 doorShare -> sqrt(10/150) * 1.45 ≈ 0.374 -> effectiveDoor ≈ 0.85 * 0.374 ≈ 0.318 (not ~0.056!)
    expect(cliShell.door).toBeCloseTo(0.85 * Math.sqrt(10 / 150) * 1.45, 3);
    expect(cliShell.outward).toBeGreaterThan(0.25);
    // Single stray entry in 500-file core stays tightly gated (doorShare * 8 = 0.016 -> door ≈ 0.0136)
    expect(coreShell.door).toBeLessThan(0.02);
    expect(coreShell.outward).toBeLessThan(0.02);
    expect(coreShell.vertical).toBeLessThan(-0.2);
  });
});
