/**
 * The designer files of .NET data access (a typed DataSet's `.xsd`, LINQ to SQL's `.dbml`, Entity Framework's `.edmx`)
 * joined to the database objects they name outright: the made fixture `programs/csharp/designers` generated, and each
 * designer file's symbols, its lines to `.sql` files and the names it keeps with no wire held to
 * `expected/designer-edges.json`, written by hand from the files. `Database/dbo.Traps.sql` creates an object for every
 * name a designer file holds where no rule reads one, so that a trap read shows as a line to it. The forms were read on
 * real designer files first: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md.
 */
import * as fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { copyFixture } from "../../../scripts/oracle/fixture";

const FIXTURE = path.resolve(__dirname, "../programs/csharp/designers");

interface Expected {
  files: Record<string, {
    /** What the file offers; left out for a C# file, whose symbols are the C# reader's. */
    symbols?: Array<{ name: string; kind: string }>;
    joins: Array<{ to: string; object: string; why: string }>;
    names: Array<{ name: string; why: string }>;
  }>;
}

/** A C# file of the fixture: only its lines to a script and its names kept by contract are held here, its type links being the C# reader's. */
const isCode = (file: string): boolean => file.endsWith(".cs");

const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };

describe("designer files to the database objects they name", () => {
  let workDir: string;
  let graph: LiveDocGraph;
  const expected = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "designer-edges.json"), "utf8")) as Expected;
  const designers = Object.keys(expected.files).sort();

  beforeAll(async () => {
    workDir = copyFixture(FIXTURE, "designers-");
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
  }, 120_000);

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  /** The object a line to a script names: its label is the script's stem and the object, or the object alone where the two are the same. */
  const objectOf = (label: string, to: string): string => {
    const stem = path.posix.basename(to).replace(/\.sql$/u, "");
    return label.startsWith(`${stem}.`) && label !== stem ? label.slice(stem.length + 1) : label;
  };

  it("reads every designer file of the fixture and offers what its designer shows", () => {
    const offered = Object.fromEntries(designers.filter((file) => expected.files[file].symbols !== undefined).map((file) => [file, graph.files[file].symbols.map((symbol) => ({ name: symbol.name, kind: symbol.kind })).sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind))]));
    const wanted = Object.fromEntries(designers.filter((file) => expected.files[file].symbols !== undefined).map((file) => [file, [...expected.files[file].symbols!].sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind))]));
    expect(offered).toEqual(wanted);
  });

  it("joins each designer file to the objects it names, by the script that creates each, and to nothing else", () => {
    const joined = Object.fromEntries(designers.map((file) => [file, [...new Set(graph.files[file].edges.filter((edge) => edge.to !== undefined && (!isCode(file) || edge.to.endsWith(".sql"))).map((edge) => `${edge.to} ${objectOf(edge.label, edge.to!)} ${edge.basis ?? "source"}`))].sort()]));
    const wanted = Object.fromEntries(designers.map((file) => [file, [...new Set(expected.files[file].joins.map((join) => `${join.to} ${join.object} contract`))].sort()]));
    expect(joined).toEqual(wanted);
  });

  it("keeps each name nothing in the scan creates as a name with no wire, and keeps no other name", () => {
    const names = Object.fromEntries(designers.map((file) => [file, graph.files[file].edges.filter((edge) => edge.to === undefined && (!isCode(file) || edge.basis === "contract")).map((edge) => `${edge.label} ${edge.basis ?? "source"}`).sort()]));
    const wanted = Object.fromEntries(designers.map((file) => [file, expected.files[file].names.map((entry) => `${entry.name} contract`).sort()]));
    expect(names).toEqual(wanted);
  });

  it("draws no line from a designer file to an object only a trap names", () => {
    const toTraps = designers.filter((file) => graph.files[file].edges.some((edge) => edge.to === "Database/dbo.Traps.sql"));
    expect(toTraps).toEqual([]);
  });

  it("says a designer's extension on a file that is none of its designer's unsupported, and every designer file read (2026-12-04)", () => {
    // Billing/Invoice.xsd is an XML schema of a document, no DataSet: until 2026-12-04 it was called read and drawn as
    // working code that offers nothing; its archetype says now that no reader read it.
    expect(graph.files["Billing/Invoice.xsd"].archetype).toBe("unsupported");
    const designerKinds = Object.keys(graph.files).filter((file) => /\.(?:xsd|dbml|edmx)$/u.test(file) && file !== "Billing/Invoice.xsd");
    expect(designerKinds.length).toBeGreaterThan(0);
    expect(designerKinds.filter((file) => graph.files[file].archetype === "unsupported")).toEqual([]);
  });
});
