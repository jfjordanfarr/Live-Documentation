import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { parseLiveDoc, renderLiveDoc, type LiveDoc, type SymbolBlock } from "./document";
import { deriveEstateGraph, contains, scanTagOf, type EstateScan, type JoinMeasure } from "./estateGraph";
import { deriveLiveDocGraph, fileAt, type LiveDocGraph } from "./graph";

const location = { root: ".live-documentation", extension: ".md" };

function doc(codePath: string, parts: Partial<LiveDoc>): { docPath: string; doc: LiveDoc } {
  const text = renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nX.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts });
  return { docPath: `${location.root}/${codePath}${location.extension}`, doc: parseLiveDoc(text) };
}

function symbol(name: string, slug: string, kind: string): SymbolBlock {
  return { name, slug, kind, flags: [], references: [], sections: [] };
}

function scan(...docs: Array<{ docPath: string; doc: LiveDoc }>): LiveDocGraph {
  return deriveLiveDocGraph(docs, location);
}

/** The portal: a client that calls a route its own controller also serves, linked at home by the scan, and a route nothing serves. */
const portal = scan(
  doc("Controllers/PaymentsController.cs", { symbols: [symbol("POST api/payments", "symbol-post-apipayments", "route")] }),
  doc("Services/GatewayClient.cs", {
    dependencies: [
      { label: "PaymentsController.POST api/payments", link: "../Controllers/PaymentsController.cs.md#symbol-post-apipayments", qualifiers: ["contract"] },
      { label: "GET api/nowhere", qualifiers: ["contract"] }
    ]
  }),
  doc("Scripts/portal.js", {
    dependencies: [
      { label: "PaymentsController.POST api/payments", link: "../Controllers/PaymentsController.cs.md#symbol-post-apipayments", qualifiers: ["contract"] },
      { label: "POST api/elsewhere", qualifiers: ["contract"] }
    ]
  }),
  doc("Portal.csproj", {
    symbols: [symbol("Portal", "symbol-portal", "web")],
    dependencies: [{ label: "Contracts", qualifiers: [] }, { label: "Microsoft.AspNet.WebApi.Core@5.3.0", qualifiers: [] }]
  })
);

/** The gateway: serves the same route shape with a parameter, listens nowhere, calls the hub's address, and references the contracts project by name. */
const gateway = scan(
  doc("Controllers/PaymentsController.cs", { symbols: [symbol("POST api/payments", "symbol-post-apipayments", "route"), symbol("GET api/payments/{paymentId}", "symbol-get-apipaymentspaymentid", "route")] }),
  doc("Web.config", { dependencies: [{ label: "net.tcp://hub.onprem.example:8731/PaymentHub", qualifiers: ["configuration"] }] }),
  doc("Gateway.csproj", { symbols: [symbol("Gateway", "symbol-gateway", "web")], dependencies: [{ label: "Contracts", qualifiers: [] }] })
);

const hub = scan(doc("App.config", { symbols: [symbol("net.tcp://hub.onprem.example:8731/PaymentHub", "symbol-hub-address", "address")] }));

const contracts = scan(doc("Contracts.csproj", { symbols: [symbol("Estate.Contracts", "symbol-estatecontracts", "library")] }));

const payments = scan(
  doc("Data/PaymentsContext.cs", { dependencies: [{ label: "dbo.usp_PostPayment", qualifiers: ["contract"] }, { label: "dbo.Audit", qualifiers: ["contract"] }] })
);

const sqlserver = scan(
  doc("dbo.usp_PostPayment.sql", {
    symbols: [symbol("dbo.usp_PostPayment", "symbol-dbousp_postpayment", "procedure")],
    dependencies: [{ label: "ORACLE_CENTRAL..CENTRAL.ACCOUNT", qualifiers: ["contract"] }]
  })
);

const oracle = scan(doc("CENTRAL.ACCOUNT.sql", { symbols: [symbol("CENTRAL.ACCOUNT", "symbol-centralaccount", "table")] }));

const estate = deriveEstateGraph(
  [
    { folder: "Portal", graph: portal },
    { folder: "Gateway", graph: gateway },
    { folder: "Hub", graph: hub },
    { folder: "Contracts", graph: contracts },
    { folder: "PaymentService", graph: payments },
    { folder: "Database/SqlServer", graph: sqlserver },
    { folder: "Database/Oracle", graph: oracle }
  ],
  location
);

describe("deriveEstateGraph", () => {
  it("gives one scan at the estate's root its own files back, with nothing joined, and says it is the one scan", () => {
    const alone = deriveEstateGraph([{ folder: "", graph: portal, scanner: "a scanner", leftOut: [{ reason: "a reason", count: 2, detail: "" }] }], location);
    expect(alone.files).toBe(portal.files);
    expect(alone.root).toBe(portal.root);
    expect(alone.scans).toEqual([{ folder: "", files: Object.keys(portal.files).length, scanner: "a scanner", leftOut: [{ reason: "a reason", count: 2, detail: "" }] }]);
    expect(alone.joined).toBeUndefined();
    expect(alone.unjoined).toBeUndefined();
  });

  it("keys every file from the estate's root, in path order", () => {
    expect(Object.keys(estate.files)).toEqual([
      "Contracts/Contracts.csproj",
      "Database/Oracle/CENTRAL.ACCOUNT.sql",
      "Database/SqlServer/dbo.usp_PostPayment.sql",
      "Gateway/Controllers/PaymentsController.cs",
      "Gateway/Gateway.csproj",
      "Gateway/Web.config",
      "Hub/App.config",
      "PaymentService/Data/PaymentsContext.cs",
      "Portal/Controllers/PaymentsController.cs",
      "Portal/Portal.csproj",
      "Portal/Scripts/portal.js",
      "Portal/Services/GatewayClient.cs"
    ]);
    expect(estate.files["Hub/App.config"].codePath).toBe("Hub/App.config");
  });

  it("adds the server another scan publishes to a route call the scan linked at home, keeping the home link and the basis", () => {
    const client = estate.files["Portal/Services/GatewayClient.cs"];
    const routes = client.edges.filter((edge) => edge.basis === "contract" && edge.to !== undefined);
    expect(routes.map((edge) => [edge.to, edge.toSymbol])).toEqual([
      ["Portal/Controllers/PaymentsController.cs", "symbol-post-apipayments"],
      ["Gateway/Controllers/PaymentsController.cs", "symbol-post-apipayments"]
    ]);
    expect(client.outbound).toEqual(["Gateway/Controllers/PaymentsController.cs", "Portal/Controllers/PaymentsController.cs"]);
    expect(estate.files["Gateway/Controllers/PaymentsController.cs"].inbound).toEqual(["Portal/Services/GatewayClient.cs"]);
    // The scan's own graph is untouched.
    expect(portal.files["Services/GatewayClient.cs"].edges.filter((edge) => edge.to !== undefined)).toHaveLength(1);
  });

  it("keeps a browser script's call at home, matching only what its scan could not serve", () => {
    const script = estate.files["Portal/Scripts/portal.js"];
    expect(script.edges.map((edge) => [edge.label, edge.to])).toEqual([
      ["PaymentsController.POST api/payments", "Portal/Controllers/PaymentsController.cs"],
      ["POST api/elsewhere", undefined]
    ]);
  });

  it("leaves a name no scan serves as it was", () => {
    const client = estate.files["Portal/Services/GatewayClient.cs"];
    expect(client.edges.find((edge) => edge.label === "GET api/nowhere")).toEqual({ kind: "import", label: "GET api/nowhere", basis: "contract" });
    expect(estate.files["PaymentService/Data/PaymentsContext.cs"].edges.find((edge) => edge.label === "dbo.Audit")?.to).toBeUndefined();
  });

  it("links an address to the listener another scan publishes", () => {
    const edge = estate.files["Gateway/Web.config"].edges[0];
    expect(edge).toEqual({ kind: "import", label: "net.tcp://hub.onprem.example:8731/PaymentHub", basis: "configuration", to: "Hub/App.config", toSymbol: "symbol-hub-address", across: true });
  });

  it("links a database object by schema and name, and a linked-server name by its last two parts", () => {
    const context = estate.files["PaymentService/Data/PaymentsContext.cs"];
    expect(context.edges.find((edge) => edge.label === "dbo.usp_PostPayment")).toEqual({ kind: "import", label: "dbo.usp_PostPayment", basis: "contract", to: "Database/SqlServer/dbo.usp_PostPayment.sql", toSymbol: "symbol-dbousp_postpayment", across: true });
    const procedure = estate.files["Database/SqlServer/dbo.usp_PostPayment.sql"];
    expect(procedure.edges[0]).toEqual({ kind: "import", label: "ORACLE_CENTRAL..CENTRAL.ACCOUNT", basis: "contract", to: "Database/Oracle/CENTRAL.ACCOUNT.sql", toSymbol: "symbol-centralaccount", across: true });
    expect(estate.files["Database/Oracle/CENTRAL.ACCOUNT.sql"].inbound).toEqual(["Database/SqlServer/dbo.usp_PostPayment.sql"]);
  });

  it("links a project reference kept by name to the project another scan publishes, by the file's stem when the assembly is named otherwise, and leaves packages alone", () => {
    const gatewayProject = estate.files["Gateway/Gateway.csproj"];
    expect(gatewayProject.edges).toEqual([{ kind: "import", label: "Contracts", to: "Contracts/Contracts.csproj", toSymbol: "symbol-estatecontracts", across: true }]);
    const portalProject = estate.files["Portal/Portal.csproj"];
    expect(portalProject.edges.find((edge) => edge.label === "Microsoft.AspNet.WebApi.Core@5.3.0")?.to).toBeUndefined();
    expect(estate.files["Contracts/Contracts.csproj"].inbound).toEqual(["Gateway/Gateway.csproj", "Portal/Portal.csproj"]);
  });

  // An independent review of the shared Bin rule, 2026-12-04: WebsitePanel's branch 1.2.0, Trunk and release 1.1.0 scanned
  // apart, the branch's DLL reference a scan of its own leaves unjoined was drawn to both other copies' projects.
  it("joins a project or assembly a manifest names by name only where no project of its own scan and one project of the other scans has it, and says several", () => {
    const copy = (name: string) => scan(doc("Sources/WebsitePanel.Providers.Base/WebsitePanel.Providers.Base.csproj", { symbols: [symbol("WebsitePanel.Providers.Base", "symbol-base", "library")] }), doc(`Sources/${name}.csproj`, { symbols: [symbol(name, "symbol-x", "library")] }));
    const consumer = scan(doc("Sources/HyperVForPC/HyperVForPC.csproj", { symbols: [symbol("HyperVForPC", "symbol-hyperv", "library")], dependencies: [{ label: "WebsitePanel.Providers.Base", qualifiers: [] }, { label: "onlyintrunk", qualifiers: [] }] }));
    const joined = deriveEstateGraph([{ folder: "Consumer", graph: consumer }, { folder: "Trunk", graph: copy("OnlyInTrunk") }, { folder: "Release", graph: copy("OnlyInRelease") }], location);
    const edges = joined.files["Consumer/Sources/HyperVForPC/HyperVForPC.csproj"].edges;
    expect(edges.find((edge) => edge.label === "WebsitePanel.Providers.Base")?.to).toBeUndefined();
    expect(edges.find((edge) => edge.label === "onlyintrunk")?.to).toBe("Trunk/Sources/OnlyInTrunk.csproj");
    expect(joined.unjoined).toEqual([{
      file: "Consumer/Sources/HyperVForPC/HyperVForPC.csproj",
      label: "WebsitePanel.Providers.Base",
      candidates: ["Release/Sources/WebsitePanel.Providers.Base/WebsitePanel.Providers.Base.csproj", "Trunk/Sources/WebsitePanel.Providers.Base/WebsitePanel.Providers.Base.csproj"]
    }]);

    // Real WebsitePanel branches 1.2.0 + SSL (2 copies): 1.2.0 already has its own Providers.Base project and left
    // HyperVForPC's reference unlinked because its HintPath pointed into Server/bin; never steal SSL's copy.
    const branch120 = scan(
      doc("Sources/WebsitePanel.Providers.Base/WebsitePanel.Providers.Base.csproj", { symbols: [symbol("WebsitePanel.Providers.Base", "symbol-base", "library")] }),
      doc("Sources/HyperVForPC/HyperVForPC.csproj", { symbols: [symbol("HyperVForPC", "symbol-hyperv", "library")], dependencies: [{ label: "WebsitePanel.Providers.Base", qualifiers: [] }] })
    );
    const twoCopies = deriveEstateGraph([{ folder: "1.2.0", graph: branch120 }, { folder: "SSL", graph: copy("OnlyInSSL") }], location);
    expect(twoCopies.files["1.2.0/Sources/HyperVForPC/HyperVForPC.csproj"].edges[0].to).toBeUndefined();
    expect(twoCopies.unjoined).toBeUndefined();
  });

  // Independent adversarial review (2026-12-05): non-.NET manifests (package.json, pyproject.toml, Cargo.toml) must
  // never link to .NET projects across scans, and a .csproj whose Left Unlinked already recorded an own-scan assembly
  // match (such as a conditional AssemblyName) must never be stolen across to another copy.
  it("never joins a non-.NET package manifest to a .NET project, nor steals an assembly already flagged in the file's own Left Unlinked", () => {
    const py = scan(doc("pyproject.toml", { symbols: [symbol("python-svc", "symbol-py", "package")], dependencies: [{ label: "core", qualifiers: [] }] }));
    const rust = scan(doc("Cargo.toml", { symbols: [symbol("rust-svc", "symbol-rs", "package")], dependencies: [{ label: "core", qualifiers: [] }] }));
    const dotnetA = scan(doc("Core/Core.csproj", { symbols: [symbol("Core", "symbol-core", "library")] }));
    const dotnetB = scan(doc("Core/Core.csproj", { symbols: [symbol("Core", "symbol-core", "library")] }));
    const crossEco = deriveEstateGraph([{ folder: "Py", graph: py }, { folder: "Rust", graph: rust }, { folder: "DotNetA", graph: dotnetA }, { folder: "DotNetB", graph: dotnetB }], location);
    expect(crossEco.files["Py/pyproject.toml"].edges[0].to).toBeUndefined();
    expect(crossEco.files["Rust/Cargo.toml"].edges[0].to).toBeUndefined();
    expect(crossEco.unjoined).toBeUndefined();

    const trunk = scan(
      doc("Lib/Lib.csproj", { symbols: [symbol("MyLib.Modern", "symbol-modern", "library")] }),
      doc("App/App.csproj", {
        symbols: [symbol("App", "symbol-app", "program")],
        dependencies: [{ label: "MyLib.Legacy", qualifiers: [] }],
        leftUnlinked: [{ reason: "assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked", names: ["MyLib.Legacy (..\\Bin\\MyLib.Legacy.dll)"] }]
      })
    );
    const release = scan(doc("Legacy/MyLib.Legacy.csproj", { symbols: [symbol("MyLib.Legacy", "symbol-legacy", "library")] }));
    const copies = deriveEstateGraph([{ folder: "Trunk", graph: trunk }, { folder: "Release", graph: release }], location);
    expect(copies.files["Trunk/App/App.csproj"].edges[0].to).toBeUndefined();
    expect(copies.unjoined).toBeUndefined();
  });

  describe("a package one folder publishes, named by a file of another", () => {
    const npm = (name: string, ...rest: Array<{ docPath: string; doc: LiveDoc }>): LiveDocGraph => scan(doc("package.json", { symbols: [symbol(name, "symbol-package", "package")] }), ...rest);
    const line = (label: string) => ({ label, qualifiers: [] });
    const imports = (...labels: string[]) => doc("src/app.ts", { dependencies: labels.map(line) });
    const reached = (graph: ReturnType<typeof deriveEstateGraph>, file: string) => graph.files[file].edges.map(({ label, to }) => [label, to]);

    it("is joined by an import, of the whole package or of a part, and by the manifest that asks for it", () => {
      const app = scan(doc("package.json", { symbols: [symbol("app", "symbol-app", "package")], dependencies: [line("@shop/prices@^2.0.0"), line("left-pad@1.0.0")] }), imports("@shop/prices", "@shop/prices/tax", "@shop/other", "./@shop/prices"));
      const both = deriveEstateGraph([{ folder: "App", graph: app }, { folder: "Prices", graph: npm("@shop/prices") }], location);
      expect(reached(both, "App/src/app.ts")).toEqual([["@shop/prices", "Prices/package.json"], ["@shop/prices/tax", "Prices/package.json"], ["@shop/other", undefined], ["./@shop/prices", undefined]]);
      expect(reached(both, "App/package.json")).toEqual([["@shop/prices@^2.0.0", "Prices/package.json"], ["left-pad@1.0.0", undefined]]);
      expect(both.joined).toHaveLength(3);
      expect(both.files["App/src/app.ts"].edges.filter(({ across }) => across)).toHaveLength(2);
    });

    it("is not what Node itself loads by that name, nor what a file in no script's language names", () => {
      const both = deriveEstateGraph([{ folder: "App", graph: scan(imports("events", "node:events"), doc("app.py", { dependencies: [line("events")] })) }, { folder: "Events", graph: npm("events") }], location);
      expect(both.joined).toBeUndefined();
    });

    it("is joined to none where two folders publish it, which is said, nor where the file's own folder holds a copy", () => {
      const two = deriveEstateGraph([{ folder: "App", graph: scan(imports("prices")) }, { folder: "Old", graph: npm("prices") }, { folder: "New", graph: npm("prices") }], location);
      expect(two.joined).toBeUndefined();
      expect(two.unjoined).toEqual([{ file: "App/src/app.ts", label: "prices", candidates: ["New/package.json", "Old/package.json"] }]);
      const copy = deriveEstateGraph([{ folder: "App", graph: scan(imports("prices"), doc("reading/prices/package.json", { symbols: [symbol("prices", "symbol-prices", "package")] })) }, { folder: "Prices", graph: npm("prices") }], location);
      expect(copy.joined).toBeUndefined();
      expect(copy.unjoined).toBeUndefined();
    });

    it("belongs to its own ecosystem, and Python's names are compared as Python does", () => {
      const all = deriveEstateGraph([
        { folder: "Rust", graph: scan(doc("Cargo.toml", { symbols: [symbol("tool", "symbol-tool", "package")], dependencies: [line("my-lib@1")] })) },
        { folder: "Node", graph: npm("my-lib") },
        { folder: "Python", graph: scan(doc("pyproject.toml", { symbols: [symbol("My_Lib", "symbol-lib", "package")] })) },
        { folder: "Job", graph: scan(doc("pyproject.toml", { symbols: [symbol("job", "symbol-job", "package")], dependencies: [line("my-lib@>=2")] })) }
      ], location);
      expect(all.joined).toEqual([{ from: "Job/pyproject.toml", label: "my-lib@>=2", to: "Python/pyproject.toml", toSymbol: "symbol-lib" }]);
    });
  });

  describe("a kept name joins like to like: its line says the kind of opening it names (2026-12-04, the third milestone of Probes/service-proxies)", () => {
    const contract = (name: string, slug: string) => symbol(name, slug, "service-contract");
    // Another scan serving a catch-all, a three-segment and a one-segment route, a table, a procedure, and two contracts.
    const routes = scan(doc("FallbackController.cs", { symbols: [symbol("GET {*url}", "symbol-get-url", "route"), symbol("GET {a}/{b}/{c}", "symbol-get-abc", "route"), symbol("GET {slug}", "symbol-get-slug", "route")] }));
    const database = scan(
      doc("dbo.Orders.sql", { symbols: [symbol("dbo.Orders", "symbol-dboorders", "table")] }),
      doc("dbo.usp_Orders.sql", { symbols: [symbol("dbo.usp_Orders", "symbol-dbousp_orders", "procedure")] }),
      doc("dbo.Twin.sql", { symbols: [symbol("dbo.Twin", "symbol-dbotwin", "table")] }),
      doc("dbo.Lines.sql", { symbols: [symbol("dbo.Lines", "symbol-dbolines", "table")] }),
      doc("dbo.Items.sql", { symbols: [symbol("dbo.Items", "symbol-dboitems", "table")] })
    );
    const hub = scan(doc("Contracts/IPaymentHub.cs", { symbols: [contract("{urn:hub}IPaymentHub", "symbol-hub")] }));
    const gateway = scan(doc("Connected Services/Hub/Reference.cs", {
      dependencies: [
        { label: "{urn:hub}IPaymentHub", qualifiers: ["contract", "service-contract"] },
        { label: "{http://tempuri.org/}GoneSoap", qualifiers: ["contract", "service-contract"] },
        { label: "{urn:e04}IE04Gone", qualifiers: ["contract", "service-contract"] },
        { label: "dbo.Twin", qualifiers: ["contract", "procedure"] },
        { label: "dbo.usp_Orders", qualifiers: ["contract", "procedure"] },
        { label: "dbo.Orders", qualifiers: ["contract", "database-object"] },
        { label: "{0}..Lines", qualifiers: ["contract"] },
        { label: "{1}..Items", qualifiers: ["contract", "database-object"] },
        { label: "GET a/b/c", qualifiers: ["contract", "route"] }
      ]
    }));
    const joined = deriveEstateGraph([{ folder: "Gateway", graph: gateway }, { folder: "Hub", graph: hub }, { folder: "Routes", graph: routes }, { folder: "Database", graph: database }], location);
    const landed = (label: string) => [...new Set(joined.files["Gateway/Connected Services/Hub/Reference.cs"].edges.filter((edge) => edge.label === label).map((edge) => edge.to))];

    it("joins a gateway's proxy to the hub's contract in another scan, the one file that declares it", () => {
      expect(landed("{urn:hub}IPaymentHub")).toEqual(["Hub/Contracts/IPaymentHub.cs"]);
    });

    it("draws a contract no scan declares to no route, however many segments its name reads as (the second review's e03 and e04)", () => {
      expect(landed("{http://tempuri.org/}GoneSoap")).toEqual([undefined]);
      expect(landed("{urn:e04}IE04Gone")).toEqual([undefined]);
    });

    it("joins a procedure only to a procedure, and a database object to any object of a database", () => {
      expect(landed("dbo.usp_Orders")).toEqual(["Database/dbo.usp_Orders.sql"]);
      expect(landed("dbo.Twin")).toEqual([undefined]);
      expect(landed("dbo.Orders")).toEqual(["Database/dbo.Orders.sql"]);
    });

    it("joins a route only to a route, and a line of the old form, which says no kind, to a route or a database object as before (the first review's `{0}..Orders`)", () => {
      expect(landed("GET a/b/c")).toEqual(["Routes/FallbackController.cs"]);
      // The old form keeps its old meaning, a route or a table, the catch-all route among them; written today, the C# reader says `database-object`.
      expect(landed("{0}..Lines").sort()).toEqual(["Database/dbo.Lines.sql", "Routes/FallbackController.cs"]);
      expect(landed("{1}..Items")).toEqual(["Database/dbo.Items.sql"]);
    });

    it("reads the kind from the line and keeps it on the edge, and the old form reads as it did", () => {
      const edges = gateway.files["Connected Services/Hub/Reference.cs"].edges;
      expect(edges.find((edge) => edge.label === "{urn:hub}IPaymentHub")?.opening).toBe("service-contract");
      expect(edges.find((edge) => edge.label === "{0}..Lines")).toEqual({ kind: "import", label: "{0}..Lines", basis: "contract" });
    });
  });

  it("matches a service contract a scan joined to no door of another scan, a route's or a table's least of all", () => {
    // The second review of 2026-12-04: `{http://tempuri.org/}ISvc` reads as a route of three segments, which a catch-all
    // or `{a}/{b}/{c}` takes; a contract's door is no door of the estate's join.
    const client = scan(
      doc("Reference.cs", { dependencies: [{ label: "ISvc.{http://tempuri.org/}ISvc", link: "./ISvc.cs.md#symbol-svc", qualifiers: ["contract"] }] }),
      doc("ISvc.cs", { symbols: [symbol("{http://tempuri.org/}ISvc", "symbol-svc", "service-contract")] })
    );
    const routes = scan(doc("FallbackController.cs", { symbols: [symbol("GET {*url}", "symbol-get-url", "route"), symbol("GET {a}/{b}/{c}", "symbol-get-abc", "route")] }));
    const joined = deriveEstateGraph([{ folder: "A", graph: client }, { folder: "B", graph: routes }], location);
    expect(joined.files["A/Reference.cs"].edges.map((edge) => edge.to)).toEqual(["A/ISvc.cs"]);
  });

  describe("the readers' rule of one creator, across scans (root's ruling of 2026-12-04, the census builder's review)", () => {
    // Three copies of a product's database, as WebsitePanel's export keeps them: two in other scans create the procedure.
    const app = scan(
      doc("DataProvider.cs", { dependencies: [{ label: "dbo.GetMyPackages", qualifiers: ["contract", "procedure"] }, { label: "dbo.Single", qualifiers: ["contract", "database-object"] }, { label: "{urn:a}SvcSoap", qualifiers: ["contract", "service-contract"] }] }),
      doc("Home.cs", { dependencies: [{ label: "install_db.dbo.Home", link: "./install_db.sql.md#symbol-dbohome", qualifiers: ["contract"] }] }),
      doc("install_db.sql", { symbols: [symbol("dbo.Home", "symbol-dbohome", "table")] })
    );
    const release = (with_single: boolean) => scan(doc("install_db.sql", { symbols: [
      symbol("dbo.GetMyPackages", "symbol-dbogetmypackages", "procedure"),
      symbol("dbo.Home", "symbol-dbohome", "table"),
      ...(with_single ? [symbol("dbo.Single", "symbol-dbosingle", "table")] : [])
    ] }), doc("Svc.asmx.cs", { symbols: [symbol("{urn:a}SvcSoap", "symbol-svc", "service-contract")] }));
    const joined = deriveEstateGraph([{ folder: "App", graph: app }, { folder: "Release1", graph: release(true) }, { folder: "Release2", graph: release(false) }], location);
    const landed = (file: string, label: string) => joined.files[file].edges.filter((edge) => edge.label === label).map((edge) => edge.to);

    it("joins a kept name two other scans create, or declare, to none, and keeps the files it was not joined to", () => {
      expect(landed("App/DataProvider.cs", "dbo.GetMyPackages")).toEqual([undefined]);
      expect(landed("App/DataProvider.cs", "{urn:a}SvcSoap")).toEqual([undefined]);
      expect(joined.unjoined).toEqual([
        { file: "App/DataProvider.cs", label: "dbo.GetMyPackages", opening: "procedure", candidates: ["Release1/install_db.sql", "Release2/install_db.sql"] },
        { file: "App/DataProvider.cs", label: "{urn:a}SvcSoap", opening: "service-contract", candidates: ["Release1/Svc.asmx.cs", "Release2/Svc.asmx.cs"] }
      ]);
    });

    it("joins a kept name one other scan creates, and adds no other scan's creator to a name joined at home", () => {
      expect(landed("App/DataProvider.cs", "dbo.Single")).toEqual(["Release1/install_db.sql"]);
      expect(landed("App/Home.cs", "install_db.dbo.Home")).toEqual(["App/install_db.sql"]);
    });
  });

  it("links a database object whose kept name begins with a braced placeholder, as a contract's name does", () => {
    // The first review of 2026-12-04: `string.Format("SELECT COUNT(*) FROM [{0}]..Orders", db)` keeps `{0}..Orders`.
    const reader = scan(doc("OrdersReader.cs", { dependencies: [{ label: "{0}..Orders", qualifiers: ["contract"] }] }));
    const database = scan(doc("Orders.sql", { symbols: [symbol("dbo.Orders", "symbol-doboorders", "table")] }));
    const joined = deriveEstateGraph([{ folder: "A", graph: reader }, { folder: "B", graph: database }], location);
    expect(joined.files["A/OrdersReader.cs"].edges[0]).toEqual({ kind: "import", label: "{0}..Orders", basis: "contract", to: "B/Orders.sql", toSymbol: "symbol-doboorders", across: true });
  });

  it("does not leak toSymbol across multi-target routes or drop distinct unslugged routes on the same target file", () => {
    const client = scan(
      doc("Client.cs", {
        dependencies: [
          { label: "POST api/payments", qualifiers: ["contract", "route"] },
          { label: "GET api/health", qualifiers: ["contract", "route"] }
        ]
      })
    );
    const gatewayA = scan(
      doc("RoutesA.cs", { symbols: [symbol("POST api/payments", "symbol-post", "route")] })
    );
    const gatewayB = scan(
      doc("RoutesB.cs", {
        symbols: [
          { name: "POST api/payments", kind: "route", flags: [], references: [], sections: [] },
          { name: "GET api/health", kind: "route", flags: [], references: [], sections: [] }
        ]
      })
    );
    const joined = deriveEstateGraph(
      [{ folder: "Client", graph: client }, { folder: "GatewayA", graph: gatewayA }, { folder: "GatewayB", graph: gatewayB }],
      location
    );
    const edges = joined.files["Client/Client.cs"].edges;
    expect(edges).toContainEqual({ kind: "import", label: "POST api/payments", basis: "contract", opening: "route", to: "GatewayA/RoutesA.cs", toSymbol: "symbol-post", across: true });
    expect(edges).toContainEqual({ kind: "import", label: "POST api/payments", basis: "contract", opening: "route", to: "GatewayB/RoutesB.cs", across: true });
    expect(edges).toContainEqual({ kind: "import", label: "GET api/health", basis: "contract", opening: "route", to: "GatewayB/RoutesB.cs", across: true });
  });

  it("refuses scans that nest or repeat", () => {
    expect(() => deriveEstateGraph([{ folder: "", graph: hub }, { folder: "Hub", graph: hub }], location)).toThrow("a scan lies inside another");
    expect(() => deriveEstateGraph([{ folder: "a", graph: hub }, { folder: "a/b", graph: hub }], location)).toThrow("a scan lies inside another");
    expect(() => deriveEstateGraph([{ folder: "a", graph: hub }, { folder: "a", graph: hub }], location)).toThrow("two scans cover a");
  });

  it("knows which folders contain which", () => {
    expect(contains("", "anything")).toBe(true);
    expect(contains("a", "a/b")).toBe(true);
    expect(contains("a", "ab")).toBe(false);
    expect(contains("a/b", "a")).toBe(false);
  });

  it("leaves a cross-scan WCF address unlinked (preserving fromSymbol) and records candidates in unjoined when 2+ scans listen on it", () => {
    const client = scan(
      doc("App.config", {
        symbols: [symbol("CalcClient", "symbol-calcclient", "endpoint")],
        dependencies: [{
          label: "http://localhost:8000/svc",
          from: { name: "CalcClient", slug: "symbol-calcclient" },
          qualifiers: ["configuration"]
        }]
      })
    );
    const svcA = scan(doc("App.config", { symbols: [symbol("http://localhost:8000/svc", "symbol-addr", "address")] }));
    const svcB = scan(doc("App.config", { symbols: [symbol("http://localhost:8000/svc", "symbol-addr", "address")] }));
    const joined = deriveEstateGraph([
      { folder: "Client", graph: client },
      { folder: "ServiceA", graph: svcA },
      { folder: "ServiceB", graph: svcB }
    ], location);
    expect(joined.files["Client/App.config"].edges).toEqual([
      { kind: "import", label: "http://localhost:8000/svc", basis: "configuration", from: "symbol-calcclient" }
    ]);
    expect(joined.unjoined).toEqual([
      {
        file: "Client/App.config",
        label: "http://localhost:8000/svc",
        opening: "address",
        candidates: ["ServiceA/App.config", "ServiceB/App.config"]
      }
    ]);
  });
});

// ============================================================================
// What the join adds stays apart from what each scan found (2026-12-16)
// ============================================================================

const SEVEN: EstateScan[] = [
  { folder: "Portal", graph: portal },
  { folder: "Gateway", graph: gateway },
  { folder: "Hub", graph: hub },
  { folder: "Contracts", graph: contracts },
  { folder: "PaymentService", graph: payments },
  { folder: "Database/SqlServer", graph: sqlserver },
  { folder: "Database/Oracle", graph: oracle }
];

/** Freezes a value and everything it holds, so that a write anywhere inside it throws. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const held of Object.values(value)) deepFreeze(held);
  }
  return value;
}

/** A seeded sequence of numbers below a bound, the same on every run. */
function seeded(seed: number): (below: number) => number {
  let state = (seed * 2654435761) >>> 0;
  return (below) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % below;
  };
}

/** The scan a file of a joined graph came from, by its folder. */
const scanOfFile = (file: string, scans: readonly EstateScan[]): string => scans.map((scan) => scan.folder).filter((folder) => file.startsWith(`${folder}/`)).sort((a, b) => b.length - a.length)[0];

describe("the join keeps each scan whole", () => {
  it("writes to no graph it is given: every scan deep-frozen, it joins all the same and leaves each as it was", () => {
    const before = JSON.stringify(SEVEN.map((scan) => scan.graph));
    const frozen = SEVEN.map((scan) => ({ ...scan, graph: deepFreeze(structuredClone(scan.graph)) }));
    const joined = deriveEstateGraph(frozen, location);
    expect(joined.joined?.length).toBeGreaterThan(0);
    expect(JSON.stringify(frozen.map((scan) => scan.graph))).toBe(before);
    expect(JSON.stringify(joined.files)).toBe(JSON.stringify(estate.files));
  });

  it("marks every link between two scans and only those, and lists each once", () => {
    const marked: Array<{ from: string; label: string; to: string; toSymbol?: string }> = [];
    for (const file of Object.values(estate.files)) {
      for (const edge of file.edges) {
        const between = edge.to !== undefined && scanOfFile(edge.to, SEVEN) !== scanOfFile(file.codePath, SEVEN);
        // A link between two scans is one the join made, since no scan sees another; and the join makes no other.
        expect(edge.across === true, `${file.codePath} -> ${edge.to ?? "(no file)"} (${edge.label})`).toBe(between);
        if (edge.across) marked.push({ from: file.codePath, label: edge.label, to: edge.to!, ...(edge.toSymbol !== undefined ? { toSymbol: edge.toSymbol } : {}) });
      }
    }
    const key = (each: { from: string; label: string; to: string; toSymbol?: string }): string => JSON.stringify([each.from, each.label, each.to, each.toSymbol ?? null]);
    expect(estate.joined!.map(key).sort()).toEqual(marked.map(key).sort());
    expect(estate.joined!.map(key)).toEqual([...new Set(estate.joined!.map(key))]);
    expect(estate.joined).toContainEqual({ from: "Gateway/Web.config", label: "net.tcp://hub.onprem.example:8731/PaymentHub", basis: "configuration", to: "Hub/App.config", toSymbol: "symbol-hub-address" });
    expect(estate.joined).toContainEqual({ from: "Portal/Services/GatewayClient.cs", label: "PaymentsController.POST api/payments", basis: "contract", to: "Gateway/Controllers/PaymentsController.cs", toSymbol: "symbol-post-apipayments" });
    expect(estate.scans.map((scan) => [scan.folder, scan.files])).toEqual([["Contracts", 1], ["Database/Oracle", 1], ["Database/SqlServer", 1], ["Gateway", 3], ["Hub", 1], ["PaymentService", 1], ["Portal", 4]]);
  });

  it("keeps every link a scan found itself, unchanged and unmarked, under its folder's name", () => {
    for (const scan of SEVEN) {
      for (const file of Object.values(scan.graph.files)) {
        const joinedFile = estate.files[`${scan.folder}/${file.codePath}`];
        for (const edge of file.edges) {
          const own = edge.to === undefined ? edge : { ...edge, to: `${scan.folder}/${edge.to}` };
          const kept = joinedFile.edges.some((candidate) => JSON.stringify(candidate) === JSON.stringify(own));
          // A name the scan kept without a link either stands as it was, or was joined: then the link is marked.
          const joinedSince = edge.to === undefined && joinedFile.edges.some((candidate) => candidate.across === true && candidate.label === edge.label);
          expect(kept || joinedSince, `${scan.folder}/${file.codePath}: ${edge.label}`).toBe(true);
        }
        expect(joinedFile.edges.filter((edge) => edge.across !== true).length).toBeLessThanOrEqual(file.edges.length);
      }
    }
  });

  it("gives the same answer whatever order the scans come in", () => {
    const first = JSON.stringify(deriveEstateGraph(SEVEN, location));
    const random = seeded(7);
    for (let round = 0; round < 20; round += 1) {
      const order = [...SEVEN];
      for (let at = order.length - 1; at > 0; at -= 1) {
        const other = random(at + 1);
        [order[at], order[other]] = [order[other], order[at]];
      }
      expect(JSON.stringify(deriveEstateGraph(order, location)), order.map((scan) => scan.folder).join(", ")).toBe(first);
    }
    // And where a kept name has two servers, which it is joined to first does not depend on which scan came first.
    const client = scan(doc("Client.cs", { dependencies: [{ label: "POST api/payments", qualifiers: ["contract", "route"] }] }));
    const one = scan(doc("Routes.cs", { symbols: [symbol("POST api/payments", "symbol-post", "route")] }));
    const two = scan(doc("Routes.cs", { symbols: [symbol("POST api/payments", "symbol-post", "route")] }));
    const forward = deriveEstateGraph([{ folder: "Client", graph: client }, { folder: "One", graph: one }, { folder: "Two", graph: two }], location);
    const backward = deriveEstateGraph([{ folder: "Two", graph: two }, { folder: "One", graph: one }, { folder: "Client", graph: client }], location);
    expect(forward.files["Client/Client.cs"].edges.map((edge) => edge.to)).toEqual(["One/Routes.cs", "Two/Routes.cs"]);
    expect(backward).toEqual(forward);
  });

  it("carries what each scan's own head says, each scan's apart from the others", () => {
    const joined = deriveEstateGraph([
      { folder: "B", graph: hub, scanner: "scanner two", leftOut: [{ reason: "left out by the list", count: 3, detail: "" }] },
      { folder: "A", graph: contracts, scanner: "scanner one", leftOut: [] }
    ], location);
    expect(joined.scans).toEqual([
      { folder: "A", files: 1, scanner: "scanner one", leftOut: [] },
      { folder: "B", files: 1, scanner: "scanner two", leftOut: [{ reason: "left out by the list", count: 3, detail: "" }] }
    ]);
  });
});

describe("a scan beside another cannot take what the other holds", () => {
  /** A's own: a client joined at home to a contract its own scan declares, a call to a route, and a kept contract no file of A declares. */
  const home = scan(
    doc("Service.cs", { symbols: [symbol("{urn:a}IHome", "symbol-ihome", "service-contract"), symbol("POST api/pay", "symbol-post", "route")] }),
    doc("Client.cs", {
      dependencies: [
        { label: "{urn:a}IHome", link: "./Service.cs.md#symbol-ihome", qualifiers: ["contract"] },
        { label: "POST api/pay", link: "./Service.cs.md#symbol-post", qualifiers: ["contract"] },
        { label: "{urn:x}IShared", qualifiers: ["contract", "service-contract"] }
      ]
    })
  );
  /** A scan made to look like A's: the same contract, the same route, the contract A kept, and a file named as A's is. */
  const lookalike = scan(
    doc("Service.cs", { symbols: [symbol("{urn:a}IHome", "symbol-ihome", "service-contract"), symbol("POST api/pay", "symbol-post", "route"), symbol("{urn:x}IShared", "symbol-ishared", "service-contract")] })
  );
  const third = scan(doc("Shared.cs", { symbols: [symbol("{urn:x}IShared", "symbol-ishared", "service-contract")] }));

  it("neither a link A made at home, nor a file of A's, nor A's place in the graph", () => {
    const joined = deriveEstateGraph([{ folder: "A", graph: home }, { folder: "B", graph: lookalike }], location);
    const client = joined.files["A/Client.cs"];
    // The contract A joined at home stays joined at home, and to nothing else: another creator would make two.
    expect(client.edges.filter((edge) => edge.label === "{urn:a}IHome")).toEqual([{ kind: "import", label: "{urn:a}IHome", basis: "contract", to: "A/Service.cs", toSymbol: "symbol-ihome" }]);
    // A route lands on every server of it: A's own link stands as it was, and B's is one more, marked.
    expect(client.edges.filter((edge) => edge.label === "POST api/pay")).toEqual([
      { kind: "import", label: "POST api/pay", basis: "contract", to: "A/Service.cs", toSymbol: "symbol-post" },
      { kind: "import", label: "POST api/pay", basis: "contract", to: "B/Service.cs", toSymbol: "symbol-post", across: true }
    ]);
    // Every file of B's lies under B's name, and A's path gives A's file.
    expect(Object.keys(joined.files)).toEqual(["A/Client.cs", "A/Service.cs", "B/Service.cs"]);
    expect(fileAt(joined.files, "A/Service.cs")?.symbols.map((each) => each.name)).toEqual(home.files["Service.cs"].symbols.map((each) => each.name));
    expect(joined.files["A/Service.cs"].inbound).toEqual(["A/Client.cs"]);
  });

  it("and a name two other scans answer is joined to neither: both are said, in order", () => {
    const joined = deriveEstateGraph([{ folder: "C", graph: third }, { folder: "B", graph: lookalike }, { folder: "A", graph: home }], location);
    expect(joined.files["A/Client.cs"].edges.find((edge) => edge.label === "{urn:x}IShared")).toEqual({ kind: "import", label: "{urn:x}IShared", basis: "contract", opening: "service-contract" });
    expect(joined.unjoined).toEqual([{ file: "A/Client.cs", label: "{urn:x}IShared", opening: "service-contract", candidates: ["B/Service.cs", "C/Shared.cs"] }]);
    expect(joined.joined?.some((each) => each.label === "{urn:x}IShared")).toBe(false);
  });

  it("nor can a folder's name reach outside the table of files, whatever it is called", () => {
    const joined = deriveEstateGraph([{ folder: "__proto__", graph: hub }, { folder: "constructor", graph: contracts }, { folder: "toString", graph: oracle }], location);
    expect(Object.getPrototypeOf(joined.files)).toBeNull();
    expect(Object.keys(joined.files)).toEqual(["__proto__/App.config", "constructor/Contracts.csproj", "toString/CENTRAL.ACCOUNT.sql"]);
    expect(fileAt(joined.files, "__proto__")).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("nor is a connection a scan withheld, to a file its list left out, ever joined to what another scan publishes", () => {
    // Two files that each name the same route: one as any kept name, one on a line marked as leading to a file left
    // out. A scan writes no name on a withheld line; this one carries a name another scan serves, as a scan from
    // anywhere might, so that the mark and nothing else is what keeps it from being joined.
    const route = { label: "POST api/pay", qualifiers: ["contract", "route"] };
    const withheld = scan(
      doc("Kept.cs", { dependencies: [route] }),
      doc("Withheld.cs", { dependencies: [{ ...route, qualifiers: [...route.qualifiers, "left out"] }] })
    );
    const server = scan(doc("Service.cs", { symbols: [symbol("POST api/pay", "symbol-post", "route")] }));
    const joined = deriveEstateGraph([{ folder: "A", graph: withheld }, { folder: "B", graph: server }], location);
    // The kept name is joined: the control, without which the rest would prove nothing.
    expect(joined.files["A/Kept.cs"].edges).toEqual([expect.objectContaining({ label: "POST api/pay", to: "B/Service.cs", toSymbol: "symbol-post", across: true })]);
    // The withheld one is as its scan left it: marked, with no file and no mark of the join.
    const kept = joined.files["A/Withheld.cs"].edges;
    expect(kept).toEqual(withheld.files["Withheld.cs"].edges);
    expect(kept).toEqual([expect.objectContaining({ label: "POST api/pay", leftOut: true })]);
    expect(kept[0].to).toBeUndefined();
    expect(kept[0].across).toBeUndefined();
    expect(joined.joined).toEqual([expect.objectContaining({ from: "A/Kept.cs", to: "B/Service.cs" })]);
    expect(joined.unjoined ?? []).toEqual([]);
  });
});

describe("the join's index of doors", () => {
  /** Scans of every kind of name the join matches, made from a seed: several files of doors, and several of names kept. */
  function seededScans(seed: number): EstateScan[] {
    const random = seeded(seed);
    const pick = <T>(from: readonly T[]): T => from[random(from.length)];
    const segments = ["api", "Api", "pay", "orders", "v1", "health"];
    const routeOf = (): string => {
      const parts = Array.from({ length: 1 + random(3) }, () => (random(5) === 0 ? "{id}" : pick(segments)));
      if (random(9) === 0) parts.push("{*rest}");
      return `${pick(["GET ", "POST ", ""])}${parts.join("/")}`;
    };
    const objects = ["dbo.Orders", "sales.Orders", "Orders", "dbo.Audit", "LINKED.db.dbo.Orders", "db..Audit"];
    const contractsNamed = ["{urn:a}IOne", "{urn:a}ITwo", "{urn:b}IOne"];
    const addresses = ["net.tcp://one:1/a", "http://two/b"];
    const projects = ["Core", "core", "Shared.Lib", "Web"];
    const packages = ["prices", "@shop/prices", "@shop/tax", "events"];
    return Array.from({ length: 3 + random(3) }, (_unused, at) => {
      const doors: SymbolBlock[] = Array.from({ length: 6 + random(10) }, (_each, index) => {
        const kind = pick(["route", "route", "table", "procedure", "service-contract", "address"]);
        const name = kind === "route" ? routeOf() : kind === "service-contract" ? pick(contractsNamed) : kind === "address" ? pick(addresses) : pick(objects.slice(0, 4));
        return symbol(name, `symbol-${index}`, kind);
      });
      const kept = Array.from({ length: 8 + random(12) }, () => {
        const what = random(6);
        if (what === 0) return { label: routeOf(), qualifiers: ["contract", "route"] };
        if (what === 1) return { label: routeOf(), qualifiers: ["contract"] };
        if (what === 2) return { label: pick(objects), qualifiers: ["contract", pick(["database-object", "table", "procedure"])] };
        if (what === 3) return { label: pick(contractsNamed), qualifiers: ["contract", "service-contract"] };
        if (what === 4) return { label: pick(addresses), qualifiers: ["configuration"] };
        return { label: pick(objects), qualifiers: ["contract"] };
      });
      const homeRoute = doors.find((door) => door.kind === "route");
      return {
        folder: `S${at}`,
        graph: scan(
          doc("Doors.cs", { symbols: doors }),
          doc("Names.cs", { dependencies: [...kept, ...(homeRoute ? [{ label: homeRoute.name, link: `./Doors.cs.md#${homeRoute.slug}`, qualifiers: ["contract"] }] : [])] }),
          doc(`${pick(projects)}.csproj`, { symbols: [symbol(pick(projects), "symbol-project", pick(["library", "web"]))], dependencies: Array.from({ length: 3 }, () => ({ label: pick(projects), qualifiers: [] })) }),
          doc("package.json", { symbols: [symbol(pick(packages), "symbol-package", "package")], dependencies: [{ label: `${pick(packages)}@^1.0.0`, qualifiers: [] }] }),
          doc("names.ts", { dependencies: Array.from({ length: 3 }, () => ({ label: `${pick(packages)}${pick(["", "/part"])}`, qualifiers: [] })) })
        )
      };
    });
  }

  it("gives the answer the rule gives with every name held against every door: on the estate, and over seeded scans of every kind of name", () => {
    expect(deriveEstateGraph(SEVEN, location)).toEqual(deriveEstateGraph(SEVEN, location, { withoutIndex: true }));
    let joinedInAll = 0;
    let unjoinedInAll = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const scans = seededScans(seed);
      const indexed = deriveEstateGraph(scans, location);
      expect(indexed, `seed ${seed}`).toEqual(deriveEstateGraph(scans, location, { withoutIndex: true }));
      joinedInAll += indexed.joined?.length ?? 0;
      unjoinedInAll += indexed.unjoined?.length ?? 0;
    }
    // The seeds do exercise the join: a comparison of two empty answers would prove nothing.
    expect(joinedInAll).toBeGreaterThan(200);
    expect(unjoinedInAll).toBeGreaterThan(50);
  });

  it("holds a name against the doors that could answer it, so that the cost grows with the names and not with names times doors", () => {
    const pair = (names: number): EstateScan[] => [
      {
        folder: "Names",
        graph: scan(doc("Names.cs", {
          dependencies: Array.from({ length: names }, (_unused, at) => (at % 2 === 0
            ? { label: `{urn:estate}IContract${at}`, qualifiers: ["contract", "service-contract"] }
            : { label: `GET api/thing${at}/{id}`, qualifiers: ["contract", "route"] }))
        }))
      },
      {
        folder: "Doors",
        graph: scan(doc("Doors.cs", {
          symbols: Array.from({ length: names }, (_unused, at) => (at % 2 === 0
            ? symbol(`{urn:estate}IContract${at}`, `symbol-${at}`, "service-contract")
            : symbol(`GET api/thing${at}/{id}`, `symbol-${at}`, "route")))
        }))
      }
    ];
    const cost = (names: number, withoutIndex: boolean): number => {
      const measure: JoinMeasure = { compared: 0 };
      const joined = deriveEstateGraph(pair(names), location, { measure, ...(withoutIndex ? { withoutIndex: true as const } : {}) });
      expect(joined.joined).toHaveLength(names);
      return measure.compared;
    };
    // Each name finds its one door: a contract by its name, a route by its segments, one step for each.
    expect(cost(1000, false)).toBe(1000);
    expect(cost(2000, false)).toBe(2000);
    // Without the index every name is held against every door, names times doors, and a route's name twice: once as
    // a route and once as a database object, which it may be when its line does not say.
    expect(cost(200, true)).toBe(100 * 200 + 100 * 2 * 200);
  });
});

describe("the tag of a copy's scans", () => {
  const sha256 = (input: string | Uint8Array): string => createHash("sha256").update(input).digest("hex");
  /** Names made for the example, as the SHA-256 of two texts: the same three lines as the rule's written example. */
  const gatewayName = sha256("scan of Gateway");
  const portalName = sha256("scan of Portal");
  /** The rule worked by hand with the platform's own SHA-256, apart from the engine's: the bytes of each scan in the order of its folder's bytes. */
  const byHand = (scans: ReadonlyArray<{ folder: string; name: string }>): string => {
    const lines = scans
      .map((scan) => Buffer.concat([Buffer.from(scan.folder, "utf8"), Buffer.from([0x00]), Buffer.from(scan.name, "ascii"), Buffer.from([0x0a])]))
      .sort((a, b) => Buffer.compare(a.subarray(0, a.length - 66), b.subarray(0, b.length - 66)));
    return sha256(Buffer.concat(lines)).slice(0, 8);
  };

  it("is the three values of the written example", () => {
    expect(gatewayName).toBe("7df2a68dfc57b55f80102909c113d1aba02d4dac5fc4b5ade798dc299aad9926");
    expect(portalName).toBe("80f1e470b3b293ed6532c73563ad28598c6a7aed9f678edd8d2e63e786123252");
    // One scan whose paths start at its own root: the first 8 characters of its name.
    expect(scanTagOf([{ folder: "", name: gatewayName }])).toBe("7df2a68d");
    // Two scans: 145 bytes hashed.
    expect(scanTagOf([{ folder: "Gateway", name: gatewayName }, { folder: "Portal", name: portalName }])).toBe("441db119");
    // One scan whose paths begin with its folder's name is another set of addresses than the scan alone.
    expect(scanTagOf([{ folder: "Gateway", name: gatewayName }])).toBe("033994a2");
  });

  it("does not depend on the order the scans come in, and does depend on each folder's name and each scan's name", () => {
    const two = [{ folder: "Gateway", name: gatewayName }, { folder: "Portal", name: portalName }];
    expect(scanTagOf([...two].reverse())).toBe(scanTagOf(two));
    const tags = new Set([
      scanTagOf(two),
      scanTagOf([{ folder: "gatewayName", name: gatewayName }, { folder: "Portal", name: portalName }]),
      scanTagOf([{ folder: "Gateway", name: portalName }, { folder: "Portal", name: gatewayName }]),
      scanTagOf([{ folder: "Gateway", name: gatewayName }, { folder: "Portal", name: gatewayName }]),
      scanTagOf([{ folder: "Gateway", name: gatewayName }])
    ]);
    expect(tags.size).toBe(5);
  });

  it("agrees with the rule worked by hand over seeded folders' names of every script, and orders them by their bytes", () => {
    const random = seeded(20261216);
    const letters = ["a", "Z", "0", " ", ".", "-", "é", "ß", "中", "\uff5e", "\u{1f600}", "\u{10000}", "/"];
    for (let round = 0; round < 200; round += 1) {
      const folders = new Set<string>();
      while (folders.size < 1 + random(5)) folders.add(Array.from({ length: 1 + random(6) }, () => letters[random(letters.length)]).join(""));
      const scans = [...folders].map((folder) => ({ folder, name: sha256(`${round} ${folder}`) }));
      const tag = scanTagOf(scans);
      expect(tag, JSON.stringify(scans)).toBe(byHand(scans));
      expect(tag).toMatch(/^[0-9a-f]{8}$/u);
    }
    // U+FF5E sorts after U+1F600 as JavaScript compares text and before it as bytes: the rule is the bytes'.
    const apart = [{ folder: "\uff5e", name: gatewayName }, { folder: "\u{1f600}", name: portalName }];
    expect("\uff5e" > "\u{1f600}").toBe(true);
    expect(scanTagOf(apart)).toBe(sha256(Buffer.concat([
      Buffer.from("\uff5e", "utf8"), Buffer.from([0]), Buffer.from(gatewayName), Buffer.from([10]),
      Buffer.from("\u{1f600}", "utf8"), Buffer.from([0]), Buffer.from(portalName), Buffer.from([10])
    ])).slice(0, 8));
  });

  it("is absent with no scan, and with any name that is not 64 lower-case hexadecimal characters", () => {
    expect(scanTagOf([])).toBeUndefined();
    for (const name of ["", gatewayName.slice(1), `${gatewayName}0`, gatewayName.toUpperCase(), `${gatewayName.slice(0, 63)}g`, `${gatewayName.slice(0, 63)}\n`]) {
      expect(scanTagOf([{ folder: "", name }]), JSON.stringify(name)).toBeUndefined();
      expect(scanTagOf([{ folder: "Gateway", name: gatewayName }, { folder: "Portal", name }]), JSON.stringify(name)).toBeUndefined();
    }
    expect(() => scanTagOf([{ folder: "a\u0000b", name: gatewayName }])).toThrow(/zero character/u);
  });

  it("is given by the join when every scan came with its name, and the names themselves are in nothing the join returns", () => {
    const alone = deriveEstateGraph([{ folder: "", graph: portal, name: portalName }], location);
    expect(alone.scanHash).toBe(portalName.slice(0, 8));
    const two = deriveEstateGraph([{ folder: "Portal", graph: portal, name: portalName }, { folder: "Gateway", graph: gateway, name: gatewayName }], location);
    expect(two.scanHash).toBe("441db119");
    for (const answer of [alone, two]) {
      const written = JSON.stringify(answer);
      expect(written).not.toContain(gatewayName);
      expect(written).not.toContain(portalName);
      expect(answer.scans.every((scan) => !("name" in scan))).toBe(true);
    }
    // A scan that came with no name leaves the copy without a tag: half a tag would say less than none.
    expect(deriveEstateGraph([{ folder: "", graph: portal }], location).scanHash).toBeUndefined();
    expect("scanHash" in deriveEstateGraph([{ folder: "Portal", graph: portal, name: portalName }, { folder: "Gateway", graph: gateway }], location)).toBe(false);
  });

  it("changes nothing else of what the join answers", () => {
    const scans: EstateScan[] = [{ folder: "Portal", graph: portal }, { folder: "Gateway", graph: gateway }];
    const { scanHash, ...named } = deriveEstateGraph(scans.map((scan, at) => ({ ...scan, name: at === 0 ? portalName : gatewayName })), location);
    expect(scanHash).toBeDefined();
    expect(named).toEqual(deriveEstateGraph(scans, location));
  });

  it("threads nestedRepositories onto EstateScanFacts and omits the key when empty", () => {
    const empty = deriveEstateGraph([{ folder: "", graph: portal, nestedRepositories: [] }], location);
    expect("nestedRepositories" in empty.scans[0]).toBe(false);
    const entry = { path: "libs/auth", kind: "submodule" as const, state: "initialized" as const, pinnedSha: "a".repeat(40) };
    const populated = deriveEstateGraph([{ folder: "Portal", graph: portal, nestedRepositories: [entry] }], location);
    expect(populated.scans[0].nestedRepositories).toEqual([entry]);
  });
});
