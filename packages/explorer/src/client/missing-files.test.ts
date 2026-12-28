import { describe, expect, it } from "vitest";

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import type { ExplorerGraphPayload } from "../shared/types";
import { isMissing, missingOnMap, withMissing } from "./missing-files";

const NONE = "paths no file in the workspace holds, left unlinked", TOP = "paths from the site's root, left unlinked";
const file = (codePath: string, names: string[] = [], reason = NONE): GraphFile => ({ codePath, entries: [], authored: "", symbols: [], dependencies: [], edges: [], outbound: [], inbound: [],
  ...(names.length ? { leftUnlinked: [{ reason, names }] } : {}) }) as unknown as GraphFile;
const scan = (...files: GraphFile[]): Record<string, GraphFile> => Object.fromEntries(files.map(each => [each.codePath, each]));

describe("the empty places of files that are named and not there", () => {
  it("stands each in the nearest folder that is there, and names it from that folder", () => {
    const { byId, links } = missingOnMap(scan(file("site/index.html", ["img/banner.png", "css/dark/gone.css"]), file("site/img/logo.png")));
    expect([...byId.values()].map(({ id, name, standsIn, codeRelativePath }) => ({ id, name, standsIn, codeRelativePath }))).toEqual([
      { id: "missing:site/img/banner.png", name: "banner.png", standsIn: "site/img", codeRelativePath: "site/img/banner.png" },
      { id: "missing:site/css/dark/gone.css", name: "css/dark/gone.css", standsIn: "site", codeRelativePath: "site/css/dark/gone.css" }
    ]);
    expect(links.map(({ source, target }) => [source, target])).toEqual([["site/index.html", "missing:site/img/banner.png"], ["site/index.html", "missing:site/css/dark/gone.css"]]);
  });

  it("is one place for all the files that name it", () => {
    const { byId, links } = missingOnMap(scan(file("a/one.css", ["../shared/gone.png"]), file("b/two.css", ["../shared/gone.png"])));
    expect([...byId.values()].map(({ id, dependents, standsIn }) => ({ id, dependents, standsIn }))).toEqual([{ id: "missing:shared/gone.png", dependents: ["a/one.css", "b/two.css"], standsIn: "" }]);
    expect(links).toHaveLength(2);
  });

  it("stands beside the file that names it where the text does not settle its place", () => {
    const { byId } = missingOnMap(scan(file("web/Page.aspx", ["~/Controls/Cart.ascx"])));
    expect([...byId.values()].map(({ name, standsIn }) => ({ name, standsIn }))).toEqual([{ name: "~/Controls/Cart.ascx", standsIn: "web" }]);
  });

  it("has nothing for a path that is only not known", () => {
    expect(missingOnMap(scan(file("site/index.html", ["/app.js"], TOP), file("site/app.js"))).byId.size).toBe(0);
  });

  it("joins a graph without changing it, and without a new one each time it is asked", () => {
    const graph: ExplorerGraphPayload = { nodes: [], links: [], stats: { nodes: 0, links: 0, references: 0, dependenciesOutsideScan: 0 } };
    const missing = missingOnMap(scan(file("index.html", ["gone.css"]))), joined = withMissing(graph, missing);
    expect(joined.nodes.map(node => [node.id, isMissing(node.id)])).toEqual([["missing:gone.css", true]]);
    expect(joined.stats).toBe(graph.stats);
    expect(graph.nodes).toEqual([]);
    expect(withMissing(graph, missing)).toBe(joined);
    expect(withMissing(graph, missingOnMap({}))).toBe(graph);
  });
});
