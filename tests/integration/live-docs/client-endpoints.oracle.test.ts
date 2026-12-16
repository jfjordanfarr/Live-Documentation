/** Check both ends of WCF references against the Payments example and the transport choices in Microsoft's WCF samples. */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

import { parseLiveDoc, symbolName } from "@live-documentation/engine/live-docs/document";
import { deriveEstateGraph } from "@live-documentation/engine/live-docs/estateGraph";
import { docPathOf, renderStoredFileMarkdown } from "@live-documentation/engine/live-docs/export";
import { deriveLiveDocGraph, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { graphOf, readScan } from "@live-documentation/stored-form";

import { hydrateEstate } from "../../../packages/explorer/src/client/stored-scan";

const gateway = "Gateway/Web.config";
const hub = "Hub/App.config";
const service = "PaymentService/App.config";
const hubAddress = "net.tcp://hub.onprem.example:8731/PaymentHub";
const production = "net.tcp://payments.onprem.example:8732/PaymentService";
const staging = "net.tcp://payments-staging.onprem.example:8732/PaymentService";
let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "client-endpoints-"));
  for (const file of [gateway, hub, service]) {
    fs.mkdirSync(path.dirname(path.join(root, file)));
    fs.copyFileSync(path.join(__dirname, "../programs/csharp/estate", file), path.join(root, file));
  }
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

async function read(bytes: Uint8Array) {
  const scan = await readScan(bytes);
  if (!scan.ok) throw new Error(scan.reason);
  return graphOf(scan.value);
}

async function scan(folder = "") {
  const result = await generateLiveDocs({ workspaceRoot: path.join(root, folder), logger: { info() {}, warn() {}, error() {} } });
  expect(result.failed).toEqual([]);
  const bytes = result.storedFormBytes;
  return { graph: await read(bytes), folder, folderName: folder, bytes };
}

// Compare the names and kinds on the actual headings, not a guess at how the scanner will spell the slugs.
function references(graph: LiveDocGraph, source: string) {
  const file = graph.files[source];
  return file.edges.filter(edge => edge.basis === "configuration").map(edge => {
    const client = edge.from && file.symbols.find(symbol => symbol.slug === edge.from);
    const listener = edge.to && graph.files[edge.to].symbols.find(symbol => symbol.slug === edge.toSymbol);
    return [
      client ? [client.kind, symbolName(client)] : edge.from,
      edge.to, listener ? [listener.kind, symbolName(listener)] : edge.label
    ];
  }).sort();
}

it("keeps the two names written with the addresses and never turns staging into a connection", async () => {
  const xml = (file: string) => fs.readFileSync(path.join(root, file), "utf8").replace(/\s+/gu, " ");
  expect(xml(gateway)).toContain(`<endpoint name="PaymentHub" address="${hubAddress}"`);
  expect(xml(hub)).toContain(`<endpoint address="${hubAddress}"`);
  expect(xml(hub)).toContain(`<endpoint name="PaymentService.Consumer.Production" address="${production}"`);
  expect(xml(hub)).toContain(`<endpoint name="PaymentService.Consumer.Staging" address="${staging}"`);
  expect(xml(service)).toContain(`<endpoint address="${production}"`);
  expect(xml(service)).not.toContain(staging);

  const { graph } = await scan();
  const location = { root: "", extension: ".md" };
  const exported = deriveLiveDocGraph(Object.values(graph.files).map(file => ({
    docPath: docPathOf(location, file.codePath), doc: parseLiveDoc(renderStoredFileMarkdown(file, location))
  })), location);
  const parts = await Promise.all(["Gateway", "Hub", "PaymentService"].map(scan));
  const joined = deriveEstateGraph(parts, { root: graph.root });
  const merged = (await hydrateEstate(parts)).bundle.graph;
  for (const view of [graph, exported, joined, merged]) {
    expect(references(view, gateway)).toEqual([[["endpoint", "PaymentHub"], hub, ["address", hubAddress]]]);
    expect(references(view, hub)).toEqual([
      [["endpoint", "PaymentService.Consumer.Production"], service, ["address", production]],
      [["endpoint", "PaymentService.Consumer.Staging"], undefined, staging]
    ]);
  }

  // Only the listener disappears. An unchanged client still identifies itself on the now-unresolved dependency.
  fs.unlinkSync(path.join(root, service));
  expect(references((await scan()).graph, hub)).toEqual([
    [["endpoint", "PaymentService.Consumer.Production"], undefined, production],
    [["endpoint", "PaymentService.Consumer.Staging"], undefined, staging]
  ]);
});

it("keeps multiple clients of one address separate on a sole listener and leaves them unlinked when two listeners share the address", async () => {
  // Microsoft's WCF HttpCookieSession sample has endpoints named CookieSession and AllowCookies on one address.
  // Add a slug collision, an unnamed client, a duplicate endpoint name and a name shared with a setting.
  fs.writeFileSync(path.join(root, gateway), `<configuration>
    <appSettings><add key="Setting" value="123"/></appSettings>
    <system.serviceModel><client>
      <endpoint name="Cookie.Session" address="${hubAddress}"/>
      <endpoint name="CookieSession" address="${hubAddress}"/>
      <endpoint address="${hubAddress}" name="AllowCookies"/>
      <endpoint address="${hubAddress}"/>
      <endpoint address="${staging}" name="Duplicate"/>
      <endpoint address="${production}" name="Duplicate"/>
      <endpoint address="${production}" name="Setting"/>
    </client></system.serviceModel>
  </configuration>`);
  // A setting whose key spells the listening address must never be the destination.
  const listener = path.join(root, service);
  fs.writeFileSync(listener, fs.readFileSync(listener, "utf8").replace("<configuration>",
    `<configuration><appSettings><add key="${production}" value="123"/></appSettings>`));

  // With only Hub listening on hubAddress, all four clients connect distinctly to Hub.
  const soleGraph = (await scan()).graph;
  const soleExpected = [
    ...["Cookie.Session", "CookieSession", "AllowCookies", undefined].map(name =>
      [name && ["endpoint", name], hub, ["address", hubAddress]]),
    [undefined, undefined, staging],
    [["endpoint", "Setting"], service, ["address", production]],
    [undefined, service, ["address", production]]
  ].sort();
  expect(references(soleGraph, gateway)).toEqual(soleExpected);

  // Adding a second listener on hubAddress makes it ambiguous: all four clients stay separate and unlinked
  // across single-scan, estate join, and merged stored scans rather than wiring to both listeners.
  const other = "Other/App.config";
  fs.mkdirSync(path.join(root, "Other"));
  fs.copyFileSync(path.join(root, hub), path.join(root, other));
  // A listener of its own, not the same folder twice: the page refuses to join a scan to a second copy of itself.
  fs.appendFileSync(path.join(root, other), "\n<!-- a second listener on the same address -->\n");
  const { graph } = await scan();
  const parts = await Promise.all(["Gateway", "Hub", "Other", "PaymentService"].map(scan));
  const joined = deriveEstateGraph(parts, { root: graph.root });
  const merged = (await hydrateEstate(parts)).bundle.graph;
  const ambiguousExpected = [
    ...["Cookie.Session", "CookieSession", "AllowCookies", undefined].map(name =>
      [name && ["endpoint", name], undefined, hubAddress]),
    [undefined, undefined, staging],
    [["endpoint", "Setting"], service, ["address", production]],
    [undefined, service, ["address", production]]
  ].sort();
  for (const view of [graph, joined, merged]) {
    expect(references(view, gateway)).toEqual(ambiguousExpected);
  }
  expect(graph.files[gateway].leftUnlinked).toContainEqual({
    reason: expect.stringContaining("two or more configurations"),
    names: [hubAddress]
  });
  expect(joined.unjoined).toContainEqual({
    file: gateway,
    label: hubAddress,
    opening: "address",
    candidates: [hub, other]
  });
});

it("finds all three services on one WCF host by their declared transports", async () => {
  // dotnet/samples @ 381055880, framework/wcf/Basic/Binding/Custom/Transport/CS/{client,service}/App.config.
  // Keep its clients, bases and transport elements. Rename the bindings so their names cannot give away the scheme.
  const http = "http://localhost:8000/servicemodelsamples/service";
  const tcp = "net.tcp://localhost:9000/servicemodelsamples/service";
  const pipe = "net.pipe://localhost/servicemodelsamples/service";
  fs.writeFileSync(path.join(root, gateway), `<configuration><system.serviceModel><client>
    <endpoint name="default" address="${http}"/>
    <endpoint name="tcp" address="${tcp}"/>
    <endpoint name="namedpipe" address="${pipe}"/>
  </client></system.serviceModel></configuration>`);
  fs.writeFileSync(path.join(root, hub), `<configuration><system.serviceModel>
    <services><service name="CalculatorService">
      <host><baseAddresses>
        <add baseAddress="${http}"/><add baseAddress="${tcp}"/><add baseAddress="${pipe}"/>
      </baseAddresses></host>
      <endpoint address="" binding="customBinding" bindingConfiguration="One"/>
      <endpoint address="" binding="customBinding" bindingConfiguration="Two"/>
      <endpoint address="" binding="customBinding" bindingConfiguration="Three"/>
    </service></services>
    <bindings><customBinding>
      <binding name="Two"><textMessageEncoding/><tcpTransport/></binding>
      <binding name="Three"><binaryMessageEncoding/><namedPipeTransport/></binding>
      <binding name="One"><textMessageEncoding/><httpTransport/></binding>
    </customBinding></bindings>
  </system.serviceModel></configuration>`);
  const { graph } = await scan();
  expect(references(graph, gateway)).toEqual([
    [["endpoint", "default"], hub, ["address", http]],
    [["endpoint", "namedpipe"], hub, ["address", pipe]],
    [["endpoint", "tcp"], hub, ["address", tcp]]
  ]);
});

it("does not join clients to an ambiguous or unsupported transport, even across scans", async () => {
  const assumed = "net.tcp://localhost:9000";
  fs.writeFileSync(path.join(root, gateway), `<configuration><system.serviceModel><client>
    <endpoint name="First" address="${assumed}/one"/>
    <endpoint name="Second" address="${assumed}/two"/>
  </client></system.serviceModel></configuration>`);
  fs.writeFileSync(path.join(root, hub), `<configuration><system.serviceModel>
    <bindings><customBinding>
      <binding name="A"><tcpTransport/></binding>
      <binding name="B"><unknownTransport/></binding>
    </customBinding></bindings>
    <services><service name="CalculatorService">
      <host><baseAddresses>
        <add baseAddress="${assumed}"/><add baseAddress="net.tcp://localhost:9001"/>
      </baseAddresses></host>
      <endpoint address="one" binding="customBinding" bindingConfiguration="A"/>
      <endpoint address="two" binding="customBinding" bindingConfiguration="B"/>
    </service></services>
  </system.serviceModel></configuration>`);
  const { graph } = await scan();
  const parts = await Promise.all(["Gateway", "Hub"].map(scan));
  for (const view of [graph, deriveEstateGraph(parts, { root: graph.root }), (await hydrateEstate(parts)).bundle.graph]) {
    expect(references(view, gateway)).toEqual([
      [["endpoint", "First"], undefined, `${assumed}/one`],
      [["endpoint", "Second"], undefined, `${assumed}/two`]
    ]);
    expect(view.files[gateway].outbound).toEqual([]);
    expect(view.files[hub].leftUnlinked).toEqual([{ reason: expect.stringContaining("host address"), names: ["one", "two"] }]);
  }
});
