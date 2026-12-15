/**
 * Compare the evidence inside three verified saved scans with a few hand-read declarations and uses.
 * From the project root, npx tsx <this file> .live-documentation/scan.fpk <real-repositories> > findings.json
 * The C# checks also read the source pairs with today's adapter. No builds or execution of scanned projects.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const local = (file: string) => pathToFileURL(resolve(file)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { csharpAdapter } = await import(local("packages/engine/src/live-docs/adapters/csharp.ts"));
const { registerNodeDiskFallback } = await import(local("packages/engine/src/tooling/nodeHost.ts"));
registerNodeDiskFallback();
const { registerNodeGrammars } = await import(local("packages/engine/src/tooling/nodeGrammars.ts"));
registerNodeGrammars();
const { explorerGraphOf } = await import(local("packages/explorer/src/shared/graph.ts"));
const { referenceIndex, referenceKey } = await import(local("packages/explorer/src/client/reference.ts"));
const [, , repoScan, root] = process.argv;
if (!repoScan || !root) throw Error("Pass this repository's .fpk and the real-repositories cache directory");
const engine = "packages/engine/src/live-docs/";
const port = "DNN Platform/Library/Entities/Portals/";
const tasks = "Build/Tasks/";
const site = "Sources/WebsitePanel.Providers.Web.";
const specimens = [
  {
    sample: "repo",
    from: engine + "boardGraph.ts",
    to: engine + "board.ts",
    user: "ServedDoor",
    a: [/interface ServedDoor extends Door/, /\.flatMap\(symbolDoors\)/, /= doorLandedOn\(symbol, label\)/],
    b: [/interface Door \{/, /function symbolDoors\(/, /function doorLandedOn\(/],
  },
  {
    sample: "dnn-platform",
    from: tasks + "PackageMicrosoftCodeDomProvidersDotNetCompilerPlatform.cs",
    to: tasks + "PackageComponentTaskBase.cs",
    user: "PackageMicrosoftCodeDomProvidersDotNetCompilerPlatform",
    a: [/: PackageComponentTaskBase\(/, /await base\.RunAsync\(context\)/],
    b: [/class PackageComponentTaskBase /, /override Task RunAsync\(/],
  },
  {
    sample: "dnn-platform",
    from: port + "PortalAliasCollection.cs",
    to: port + "PortalAliasInfo.cs",
    user: "PortalAliasCollection",
    a: [/class PortalAliasCollection : DictionaryBase, IDictionary<string, PortalAliasInfo>/],
    b: [/class PortalAliasInfo :/],
  },
  {
    sample: "websitepanel-trunk",
    from: site + "IIS70/IIs70.cs",
    to: site + "IIs60/IIs60.cs",
    user: "IIs70",
    a: [/class IIs70 : IIs60, IWebServer/],
    b: [/class IIs60 :/],
  },
];

const histogram = (rows: string[]) =>
  Object.fromEntries([...new Set(rows)].sort().map((k) => [k, rows.filter((r) => r === k).length]));
const report: object[] = [];
for (const sample of ["repo", "dnn-platform", "websitepanel-trunk"]) {
  const workspaceRoot =
    sample === "repo"
      ? process.cwd()
      : resolve(root, sample, sample === "websitepanel-trunk" ? "WebsitePanel/Trunk" : "");
  const { scan, graph } = await readStoredFormGraph(
    sample === "repo" ? repoScan : resolve(root, "runs", sample, "scan.fpk"),
  );
  const index = referenceIndex(graph);
  const { nodes, links } = explorerGraphOf(graph);
  const references: string[] = [];
  let mixedPairs = 0,
    multiReference = 0,
    choice = 0,
    grouped = 0,
    exposed = 0,
    first;
  const kinds = new Map<string, Set<string>>();
  for (const node of nodes) {
    const file = graph.files[node.id];
    for (const edge of file.edges) {
      if (!edge.to || edge.to === node.id || !graph.files[edge.to]) continue;
      references.push(edge.basis ?? (edge.typeOnly ? "type import" : edge.kind));
      const key = JSON.stringify([node.id, edge.to]);
      if (!kinds.has(key)) kinds.set(key, new Set());
      kinds.get(key)!.add(edge.kind);
    }
    // card-factory groups type references by symbol and role before picking the first resolved file.
    // This counts eligible groups in the payload, independent of the viewport, filters and folded rows.
    for (const row of node.publicSymbolsExtended) {
      const rows = row.typeReferences ?? [];
      for (const role of ["extends", "implements", "return", "parameter"]) {
        const group = rows.filter((ref) => ref.role === role);
        if (!group.length) continue;
        grouped++;
        const targets = [...new Set(group.filter((r) => r.isResolved).map((r) => r.targetId))];
        if (targets.length) exposed++;
        if (targets.length > 1) {
          choice++;
          if (!first) first = { source: node.id, symbol: row.name, role, targets };
        }
      }
    }
  }
  for (const roles of kinds.values())
    if ((roles.has("extends") || roles.has("implements")) && roles.has("import")) mixedPairs++;
  let multipleKinds = 0,
    missing = 0,
    firstMixed;
  for (const { source, target, sourceSymbol, targetSymbol, referenceCount } of links) {
    if (!(referenceCount > 1)) continue;
    multiReference++;
    const matches = index.forLink({ sourceId: source, targetId: target, sourceSymbol, targetSymbol });
    if (!matches.length) missing++;
    if (new Set(matches.map((m) => m.kind)).size > 1) {
      multipleKinds++;
      firstMixed ??= {
        source,
        target,
        sourceSymbol,
        targetSymbol,
        referenceCount,
        details: matches.map(({ kind, parameter }) => ({ kind, parameter })),
      };
    }
  }
  const checks = [];
  for (const { from, to, user, a, b } of specimens.filter((pair) => pair.sample === sample)) {
    const pick = (file: string, needles: RegExp[]) => {
      const bytes = readFileSync(join(workspaceRoot, file));
      assert.ok(
        [bytes.length, Buffer.byteLength(bytes.toString().replaceAll("\r\n", "\n"))].includes(
          graph.files[file].fileBytes,
        ),
        file,
      );
      const source = bytes.toString().split(/\r?\n/);
      return needles.map((needle) => {
        const line = source.findIndex((text) => needle.test(text));
        assert.ok(line >= 0, "Check the specimen against the current source");
        return line + 1;
      });
    };
    const evidence = graph.files[from].edges.filter((edge) => edge.to === to);
    const projectedLinks = links
      .filter((link) => link.source === from && link.target === to)
      .map(({ sourceSymbol, targetSymbol, kind }) => {
        const lines = index.forLink({ sourceId: from, targetId: to, sourceSymbol, targetSymbol });
        assert.ok(lines.length && lines.every((line) => index.find(from, referenceKey(line))));
        return {
          sourceSymbol,
          targetSymbol,
          kind,
          references: lines.map((line) => (line.typeOnly ? "type import" : line.kind)),
        };
      });
    const selected = nodes
      .find((node) => node.id === from)
      .publicSymbolsExtended.find((row) => row.name === user || row.name === user + " (class)");
    const badges = selected.typeReferences
      ?.filter((ref) => ref.targetId === to)
      .map((ref) => [ref.role, ref.typeName]);
    let fresh;
    if (sample !== "repo") {
      const analysis = await csharpAdapter.analyze({
        workspaceRoot,
        absolutePath: join(workspaceRoot, from),
        fileIndex: new Set([from, to]),
      });
      fresh = analysis.symbols
        .find((row) => row.name === user)
        .typeReferences?.map((ref) => [ref.role, ref.name]);
    }
    checks.push({
      from,
      to,
      user,
      sourceLines: pick(from, a),
      targetLines: pick(to, b),
      stored: evidence.map(({ to, ...rest }) => rest),
      projectedLinks,
      badges,
      freshTwoFileBaseList: fresh,
    });
  }
  report.push({
    sample,
    scan: scan.name,
    files: nodes.length,
    referencesAcrossFiles: histogram(references),
    filePairsWithHeritageAndImport: mixedPairs,
    eligibleRoleGroups: grouped,
    groupsWithResolvedFiles: exposed,
    groupsWithSeveralResolvedFiles: choice,
    firstMultiFileGroup: first,
    explorerLinksWithSeveralReferences: multiReference,
    ofWhichSeveralKindsInIndex: multipleKinds,
    ofWhichMissingFromIndex: missing,
    firstMixed,
    checks,
  });
}
console.log(JSON.stringify(report, null, 2));
