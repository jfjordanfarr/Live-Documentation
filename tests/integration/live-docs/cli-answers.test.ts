/**
 * The command line's answers mended after the parity probe of 2026-11-22
 * (`docs/parity.md`): the lint's report in one order, the orphans
 * command reading the docs where the configuration puts them, a file's
 * neighbours in place of every terminal path, and a path that runs only the
 * other way offered as the command to run. Each case was seen failing before
 * its mend. Over the estate sample, its docs generated into a copy.
 */
import * as assert from "node:assert";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { addressOfRow, formatAddress, parseAddress, resolveAddress, rowsWithoutAddress } from "../../../packages/engine/src/live-docs/address";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { readThing } from "../../../scripts/live-documentation/inspect/resolve";
import { NOT_FIXTURE } from "../../../scripts/oracle/fixture";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const estateSource = path.join(repoRoot, "tests", "integration", "programs", "csharp", "estate");
const folders: string[] = [];
let estate = "";
let names = "";
let webforms = "";

function cli(script: string, workspace: string, args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-documentation", script), "--workspace", workspace, ...args],
    { cwd: workspace, encoding: "utf8" });
  return { status: result.status ?? 0, stdout: result.stdout, stderr: result.stderr };
}

async function estateCopy(config: Record<string, string>, source = estateSource): Promise<string> {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "cli-answers-"));
  folders.push(folder);
  // A fixture is copied without what a compiler or an indexer left in it (`obj`, `bin`): a checkout that has run the
  // C# oracles holds such folders, ignored by git, and a copy that took them scanned thirty files more.
  fs.cpSync(source, folder, { recursive: true, filter: (from) => !NOT_FIXTURE.has(path.basename(from)) });
  if (Object.keys(config).length) {
    fs.writeFileSync(path.join(folder, ".live-documentation.config.json"), JSON.stringify(config), "utf8");
  }
  await generateLiveDocs({ workspaceRoot: folder, config: normalizeLiveDocumentationConfig(config),
    logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  return folder;
}

beforeAll(async () => {
  estate = await estateCopy({});
  // The names sample: App/Documented.cs names six files of the program only in its documentation.
  names = await estateCopy({}, path.join(repoRoot, "tests", "integration", "programs", "csharp", "names"));
  webforms = await estateCopy({}, path.join(repoRoot, "tests", "integration", "programs", "csharp", "webforms"));
});

afterAll(() => {
  for (const folder of folders) {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

describe("live-documentation:lint", () => {
  it("reports the same files in the same order, the order of their paths", () => {
    const first = cli("lint.ts", estate, []);
    const second = cli("lint.ts", estate, []);
    assert.strictEqual(first.status, 0, first.stderr);
    assert.match(first.stdout, /live-documentation:lint — \d+ file\(s\) validated/u);
    const files = first.stderr.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2, line.indexOf(": ")));
    assert.deepStrictEqual(files, [...files].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    assert.strictEqual(second.stderr, first.stderr);
    assert.strictEqual(second.stdout, first.stdout);
  });
});

describe("live-documentation:inspect, a file alone", () => {
  it("answers with its direct users, counted, one line each, not every terminal path whole", () => {
    const result = cli("inspect.ts", estate, ["--from", "Contracts/IPaymentService.cs", "--direction", "inbound"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.strictEqual(result.stdout.replace(/ \[[^\]]+\]/g, ""),
      "Contracts/IPaymentService.cs is used by 4 files directly (inbound).\n  Hub/App.config\n  Hub/PaymentHub.cs\n  PaymentService/App.config\n  PaymentService/PaymentService.cs\n" +
      // Hub/PaymentHub.cs's documentation names the contract too: the author's word, printed apart and not counted.
      "Contracts/IPaymentService.cs is named by the documentation of 1 file (the author's word, not a use).\n  Hub/PaymentHub.cs\n");
  });
});

describe("live-documentation:inspect, a route between two files", () => {
  // The owner, 2026-11-22: a route asked is told as asked, the relation of each step said in the product's word.
  it("is told from --from to --to when the dependency runs the other way, each step said as used by the next", () => {
    const result = cli("inspect.ts", estate, ["--from", "Database/SqlServer/dbo.Payment.sql", "--to", "Portal/Pages/Default.aspx"]);
    assert.strictEqual(result.status, 0, result.stderr);
    const lines = result.stdout.replace(/ \[[^\]]+\]/g, "").split("\n");
    assert.strictEqual(lines[0], "Path from Database/SqlServer/dbo.Payment.sql to Portal/Pages/Default.aspx, 11 hop(s): each file is used by the next. One of 2 equally short paths.");
    assert.strictEqual(lines[1], "  1. Database/SqlServer/dbo.Payment.sql is used by PaymentService/Data/Payment.cs: dbo.Payment", "a step says which names join it");
    assert.strictEqual(lines[11], "  11. Portal/Scripts/portal.js is used by Portal/Pages/Default.aspx");
    const json = JSON.parse(cli("inspect.ts", estate, ["--from", "Database/SqlServer/dbo.Payment.sql", "--to", "Portal/Pages/Default.aspx", "--json"]).stdout) as { direction: string; each: string };
    assert.deepStrictEqual([json.direction, json.each], ["inbound", "is used by"]);
  });

  // The owner's own test, 2025-11-17: "point our CLI tool at a javascript variable which consumes that server-rendered-to-client
  // hidden field value and locate its original true plain string value all the way back from the Web.config file". The script
  // reads the field through a function of its own; until 2026-12-23 the answer was "No path found".
  it("leads from a script that reads a hidden field through its own helper back to the setting in Web.config, and back again", () => {
    const back = cli("inspect.ts", webforms, ["--from", "src/Scripts/appConfig.js", "--to", "src/Web.config#ClientConfig"]);
    assert.strictEqual(back.status, 2, "a file path: no single row runs through the page's code");
    assert.deepStrictEqual(back.stdout.split("\n").filter((line) => /^ +\d+\./u.test(line)), [
      "  1. src/Scripts/appConfig.js uses src/Pages/Default.aspx: ClientConfigHidden, WidgetToggleHidden",
      "  2. src/Pages/Default.aspx uses src/Pages/Default.aspx.cs",
      "  3. src/Pages/Default.aspx.cs uses src/App_Code/Globals.cs: Globals",
      "  4. src/App_Code/Globals.cs uses src/Web.config#ClientConfig"
    ]);
    const changed = cli("inspect.ts", webforms, ["--from", "src/Web.config", "--reachable", "--direction", "inbound"]);
    assert.match(changed.stdout, /src\/Scripts\/appConfig\.js/u, "what a change to Web.config can reach");
    const held = cli("inspect.ts", estate, ["--held", "Portal/Scripts/portal.js", "--held", "Portal/Pages/Default.aspx"]);
    for (const field of ["GatewayBaseUrlHidden", "PaymentsEnabledHidden", "paymentForm"]) assert.ok(held.stdout.includes(`Portal/Pages/Default.aspx#${field}`), held.stdout);
  });

  it("is told with each file using the next when the dependency runs as asked", () => {
    const result = cli("inspect.ts", estate, ["--from", "Portal/Pages/Default.aspx", "--to", "Database/SqlServer/dbo.Payment.sql"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout.replace(/ \[[^\]]+\]/g, ""), /^Path from Portal\/Pages\/Default\.aspx to Database\/SqlServer\/dbo\.Payment\.sql, 11 hop\(s\): each file uses the next\. One of 2 equally short paths\.\n {2}1\. Portal\/Pages\/Default\.aspx uses Portal\/Scripts\/portal\.js\n/u);
  });

  it("kept to one way by --direction, says in one line that none runs, exits 4, and gives the command for the way back, which answers, then what was not read", () => {
    const result = cli("inspect.ts", estate, ["--from", "Database/SqlServer/dbo.Payment.sql", "--to", "Portal/Pages/Default.aspx", "--direction", "outbound"]);
    assert.strictEqual(result.status, 4);
    assert.strictEqual(result.stdout,
      "No path found from Database/SqlServer/dbo.Payment.sql to Portal/Pages/Default.aspx (outbound); one runs the other way, 11 hop(s): npm run live-documentation:inspect -- --from Portal/Pages/Default.aspx --to Database/SqlServer/dbo.Payment.sql\n"
      // The table uses nothing, so the walk outward from it had one file to pass through, and that file was read whole.
      + "Nothing reported unread on the 1 file a path could pass through.\n");
    const offered = result.stdout.split("\n")[0].slice(result.stdout.indexOf("-- ") + 3).trim().split(" ");
    const back = cli("inspect.ts", estate, offered);
    assert.strictEqual(back.status, 0, back.stderr);
    assert.match(back.stdout, /^Path from Portal\/Pages\/Default\.aspx to Database\/SqlServer\/dbo\.Payment\.sql, 11 hop\(s\): each file uses the next\./u);
  });

  it("says in one line that none runs either way and exits 4 when none does, then what was not read", () => {
    const result = cli("inspect.ts", estate, ["--from", "Estate.sln", "--to", "Hub/ServiceRouting.cs"]);
    assert.strictEqual(result.status, 4);
    assert.strictEqual(result.stdout, "No path found between Estate.sln and Hub/ServiceRouting.cs, either way.\nNothing reported unread on the 7 files a path could pass through.\n");
  });
});

describe("live-documentation:board", () => {
  it("keeps every scanned reference apart from the author's declarations in JSON", () => {
    const result = cli("board.ts", estate, ["board.md", "--json"]);
    assert.strictEqual(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout) as {
      boardPath: string; issues: unknown[];
      things: { thing: { name: string }; files: string[] }[];
      wires: { basis: string; edges: number; lines: { from: string; to: string; kind: string; fromSymbol?: string; toSymbol?: string; parameter?: string }[] }[];
    };
    assert.strictEqual(report.boardPath, "board.md");
    assert.deepStrictEqual(report.issues, []);
    const controller = "Gateway/Controllers/PaymentsController.cs";
    assert.ok(report.things.find(t => t.thing.name === "gateway")?.files.includes(controller));
    assert.deepStrictEqual(report.wires.filter(w => w.basis === "declared").map(w => w.lines), [[]]);
    for (const wire of report.wires.filter(w => w.basis !== "declared")) {
      assert.strictEqual(wire.lines.length, wire.edges);
    }
    // The using directive and Post(PaymentRequest request) are two different ways to reach the same file.
    const uses = report.wires.flatMap(w => w.lines).filter(l => l.from === controller && l.to === "Contracts/PaymentRequest.cs");
    assert.deepStrictEqual(uses.map(l => [l.kind, l.fromSymbol, l.toSymbol, l.parameter]).sort(), [
      ["import", undefined, "symbol-paymentrequest", undefined],
      ["parameter", "symbol-post", "symbol-paymentrequest", "request"]
    ]);
  });

  it("lists each thing's files and each wire's file-level edges", () => {
    const result = cli("board.ts", estate, ["board.md", "--files"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout, /\n {2}portal \(web\) {2}from Portal: 11 files\n[\s\S]*?\n {4}files \(11\):\n {6}Portal\/App_Code\/Globals\.cs\n/u);
    assert.match(result.stdout, /\n {2}gateway -> contracts {2}\[source\] {2}x13\n(?: {6}\S.*\n){13}/u);
    assert.ok(result.stdout.includes("\n      Gateway/Wcf/HubProxy.cs uses Contracts/IPaymentHub.cs (IPaymentHub)\n"), result.stdout);
  });
});

describe("live-documentation:inspect, an author's documentation reference", () => {
  // The owner, 2026-11-21: "If an author made an effort to tell us in their own words that these two things are
  // related, we should honor their word." Root's ruling, 2026-11-22: it is shown, and never counted as a use.
  const namedFiles = ["App/Base.cs", "App/Derived.cs", "App/Helper.cs", "App/HelperOfT.cs", "App/Runner.Text.cs", "App/Runner.cs"];

  it("is printed for a file both ways, after its neighbours, with the element's word", () => {
    const result = cli("inspect.ts", names, ["--from", "App/Documented.cs", "--direction", "both"]);
    assert.strictEqual(result.status, 0, result.stderr);
    const text = result.stdout.replace(/ \[[^\]]+\]/g, "");
    assert.ok(text.startsWith("App/Documented.cs uses 0 files directly (outbound).\nApp/Documented.cs is used by 0 files directly (inbound).\nApp/Documented.cs's documentation names 11 declarations in 6 files (the author's word, not a use).\n"), text);
    assert.ok(text.includes("\n  Derived (permission) in App/Derived.cs\n"), text);
    assert.ok(text.includes("\n  Base.Gadget (inheritdoc) in App/Base.cs\n"), text);
    const named = cli("inspect.ts", names, ["--from", "App/HelperOfT.cs", "--direction", "inbound"]);
    assert.ok(named.stdout.replace(/ \[[^\]]+\]/g, "").includes("App/HelperOfT.cs is named by the documentation of 1 file (the author's word, not a use).\n  App/Documented.cs\n"), named.stdout);
    const json = JSON.parse(cli("inspect.ts", names, ["--from", "App/Documented.cs", "--json"]).stdout) as {
      neighbours: Array<{ count: number }>; documentation: { names: { count: number; references: Array<{ to: string }> }; namedBy: { count: number } };
    };
    assert.deepStrictEqual(json.neighbours.map((way) => way.count), [0]);
    assert.strictEqual(json.documentation.names.count, 11);
    assert.deepStrictEqual([...new Set(json.documentation.names.references.map((reference) => reference.to))].sort(), namedFiles);
  });

  it("is no neighbour, and nothing it names is reached or pathed through it", () => {
    const neighbours = JSON.parse(cli("inspect.ts", names, ["--from", "App/Documented.cs", "--direction", "both", "--json"]).stdout) as { neighbours: Array<{ count: number }> };
    assert.deepStrictEqual(neighbours.neighbours.map((way) => way.count), [0, 0]);
    const reached = JSON.parse(cli("inspect.ts", names, ["--from", "App/Documented.cs", "--reachable", "--direction", "both", "--json"]).stdout) as { reached: Array<{ files: unknown[] }> };
    assert.deepStrictEqual(reached.reached.map((way) => way.files.length), [0, 0]);
    for (const to of namedFiles) {
      const route = cli("inspect.ts", names, ["--from", "App/Documented.cs", "--to", to]);
      assert.strictEqual(route.status, 4, to);
      // The answer's sentence, then the one line that says what was not read where a path could have run.
      const [answer, notRead, ...rest] = route.stdout.split("\n");
      assert.strictEqual(answer, `No path found between App/Documented.cs and ${to}, either way.`, to);
      assert.match(notRead, /^Nothing reported unread on the \d+ files? a path could pass through\.$/u, to);
      assert.deepStrictEqual(rest, [""], to);
    }
  });
});

describe("live-documentation:inspect, a directory as an end", () => {
  // A directory stands for every file under it, by the engine's `under`, the rule the Explorer's path ends read.
  it("is the end of a path: the nearest file under it answers, the route told as asked", () => {
    const result = cli("inspect.ts", estate, ["--from", "Portal/Pages/Default.aspx", "--to", "PaymentService"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout.replace(/ \[[^\]]+\]/g, ""), /^Path from Portal\/Pages\/Default\.aspx to PaymentService\/App\.config, 8 hop\(s\): each file uses the next; asked to PaymentService\/\. One of 2 equally short paths\.\n/u);
  });

  it("is the start of a path, with or without its closing slash and in any case", () => {
    for (const typed of ["PaymentService", "PaymentService/", "paymentservice"]) {
      const result = cli("inspect.ts", estate, ["--from", typed, "--to", "Hub/App.config"]);
      assert.strictEqual(result.status, 0, `${typed}: ${result.stderr}`);
      assert.match(result.stdout.replace(/ \[[^\]]+\]/g, ""), /^Path from PaymentService\/App\.config to Hub\/App\.config, 1 hop\(s\): each file is used by the next; asked from PaymentService\/\.\n {2}1\. PaymentService\/App\.config is used by Hub\/App\.config: net\.tcp:\/\/payments\.onprem\.example:8732\/PaymentService\n$/u, typed);
    }
  });

  it("is the start of a reach, its own files not listed", () => {
    const result = JSON.parse(cli("inspect.ts", estate, ["--from", "PaymentService", "--reachable", "--json"]).stdout) as { from: { codePath: string }; reached: Array<{ files: Array<{ node: { codePath: string } }> }> };
    assert.strictEqual(result.from.codePath, "PaymentService/");
    const reached = result.reached[0].files.map((file) => file.node.codePath);
    assert.ok(reached.includes("Contracts/IPaymentService.cs") && reached.includes("Database/SqlServer/dbo.Payment.sql"), reached.join(", "));
    assert.ok(reached.every((file) => !file.startsWith("PaymentService/")), reached.join(", "));
  });

  it("alone, with neither --to nor --reachable, is refused in one line", () => {
    const result = cli("inspect.ts", estate, ["--from", "PaymentService"]);
    assert.strictEqual(result.status, 1);
    assert.strictEqual(result.stderr, "PaymentService is a directory: give --to for a path from any of its files, or --reachable for what they reach.\n");
  });
});

describe("live-documentation:inspect, two ends that share files", () => {
  // Root's rule, 2026-11-22, after the engine review: a path's ends are each a file or a directory, so apart or one
  // holding the other; when one holds the other the path runs between the inner end and the rest of the outer, and when
  // the two are the same there is no path. A name in another case is one directory only when one answers to it.
  let nested = "";
  beforeAll(async () => {
    nested = fs.mkdtempSync(path.join(os.tmpdir(), "cli-answers-nested-"));
    folders.push(nested);
    const files: Record<string, string> = {
      "src/a.ts": 'import { b } from "./b";\nexport const a = b;\n',
      "src/b.ts": "export const b = 1;\n",
      "src/Pay/p.ts": 'import { a } from "../a";\nexport const p = a;\n',
      "src/PaymentService/s.ts": "export const s = 2;\n"
    };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(nested, file)), { recursive: true });
      fs.writeFileSync(path.join(nested, file), text);
    }
    await generateLiveDocs({ workspaceRoot: nested, config: normalizeLiveDocumentationConfig({}),
      logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  });

  it("runs from the rest of an outer directory to a file it holds, and says the outer was taken without the inner", () => {
    const result = cli("inspect.ts", nested, ["--from", "src/", "--to", "src/b.ts"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.strictEqual(result.stdout.replace(/ \[[^\]]+\]/g, ""), "Path from src/a.ts to src/b.ts, 1 hop(s): each file uses the next; asked from src/ without src/b.ts.\n  1. src/a.ts uses src/b.ts: b\n");
    const json = JSON.parse(cli("inspect.ts", nested, ["--from", "src/", "--to", "src/b.ts", "--json"]).stdout) as { kind: string; asked: unknown };
    assert.deepStrictEqual([json.kind, json.asked], ["path", { from: "src/", to: "src/b.ts", narrowed: "from" }]);
  });

  it("runs from an inner directory to the rest of the outer one", () => {
    const result = cli("inspect.ts", nested, ["--from", "src/Pay", "--to", "src"]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout.replace(/ \[[^\]]+\]/g, ""), /^Path from src\/Pay\/p\.ts to src\/a\.ts, 1 hop\(s\): each file uses the next; asked from src\/Pay\/ to src\/ without src\/Pay\/\.\n/u);
  });

  it("is no path and exits 1 when the two ends are the same, a directory or a file", () => {
    for (const [end, label] of [["src", "src/"], ["src/a.ts", "src/a.ts"]]) {
      const result = cli("inspect.ts", nested, ["--from", end, "--to", end]);
      assert.strictEqual(result.status, 1);
      assert.strictEqual(result.stdout, `No path found between ${label} and ${label}: the two ends are the same.\n`);
      const json = JSON.parse(cli("inspect.ts", nested, ["--from", end, "--to", end, "--json"]).stdout) as { kind: string; verdict: string; asked: { narrowed: string } };
      assert.deepStrictEqual([json.kind, json.verdict, json.asked.narrowed], ["not-found", "no-path", "same"]);
    }
  });

  it("takes a directory named in another case as the one directory that answers, spelled as it is", () => {
    const json = JSON.parse(cli("inspect.ts", nested, ["--from", "src/PAY", "--to", "src/a.ts", "--json"]).stdout) as { asked: { from: string } };
    assert.strictEqual(json.asked.from, "src/Pay/");
  });

  it("is no path and exits 1 from a symbol to itself, or from a symbol to its own file", () => {
    for (const to of ["src/a.ts#a", "src/a.ts"]) {
      const result = cli("inspect.ts", nested, ["--from", "src/a.ts#a", "--to", to]);
      assert.strictEqual(result.status, 1, to);
      assert.strictEqual(result.stdout, `No path found from src/a.ts#a to ${to} (both).\n`);
    }
  });
});

describe("live-documentation:inspect, both ways between two directories", () => {
  // The engine review's second pass, 2026-11-22: a way that finds nothing says what that walk tested and no more, the
  // ends named by their paths as asked; the JSON has a path's shape: what was asked, and the files that answered.
  it("says of the reverse walk only that no scanned reference leads from --to to --from, and names the directories as asked", () => {
    const result = cli("inspect.ts", estate, ["--from", "PaymentService", "--to", "Contracts", "--direction", "both"]);
    assert.strictEqual(result.status, 0, result.stderr);
    const text = result.stdout.replace(/ \[[^\]]+\]/g, "");
    assert.ok(text.startsWith("Dual-direction search from PaymentService/ to Contracts/:\n"), text);
    assert.ok(text.includes("  REVERSE PATH (inbound): No path found.\n    No scanned reference leads from Contracts/ to PaymentService/.\n"), text);
    const json = JSON.parse(cli("inspect.ts", estate, ["--from", "PaymentService", "--to", "Contracts", "--direction", "both", "--json"]).stdout) as {
      verdict: string; asked: unknown; forward: { found: boolean; verdict: string; each: string; from: { codePath: string }; to: { codePath: string } }; reverse: { found: boolean; verdict: string };
    };
    assert.strictEqual(json.verdict, "found-files");
    assert.deepStrictEqual(json.asked, { from: "PaymentService/", to: "Contracts/", narrowed: null });
    assert.deepStrictEqual([json.forward.found, json.forward.verdict, json.forward.each, json.forward.from.codePath.startsWith("PaymentService/"), json.forward.to.codePath.startsWith("Contracts/"), json.reverse.found, json.reverse.verdict], [true, "found-files", "uses", true, true, false, "no-path"]);
  });

  it("gives a one-way path's JSON the same asked ends", () => {
    const json = JSON.parse(cli("inspect.ts", estate, ["--from", "Portal/Pages/Default.aspx", "--to", "PaymentService", "--json"]).stdout) as { asked: unknown; to: { codePath: string } };
    assert.deepStrictEqual(json.asked, { from: "Portal/Pages/Default.aspx", to: "PaymentService/", narrowed: null });
    assert.strictEqual(json.to.codePath, "PaymentService/App.config");
  });
});

describe("live-documentation:inspect, the scan root as an end", () => {
  // Root's ruling, 2026-11-22: "." and "./" are the scan root, every file, by the rule of any directory, as on the page.
  it("is every file, taken without the other end it holds", () => {
    for (const typed of [".", "./"]) {
      const result = cli("inspect.ts", estate, ["--from", typed, "--to", "Database/SqlServer/dbo.Payment.sql", "--json"]);
      assert.strictEqual(result.status, 0, `${typed}: ${result.stderr}`);
      const json = JSON.parse(result.stdout) as { asked: unknown; to: { codePath: string }; length: number };
      assert.deepStrictEqual(json.asked, { from: "./", to: "Database/SqlServer/dbo.Payment.sql", narrowed: "from" }, typed);
      assert.strictEqual(json.to.codePath, "Database/SqlServer/dbo.Payment.sql");
      assert.strictEqual(json.length, 1, typed);
    }
    const same = cli("inspect.ts", estate, ["--from", ".", "--to", "./"]);
    assert.strictEqual(same.status, 1);
    assert.strictEqual(same.stdout, "No path found between ./ and ./: the two ends are the same.\n");
  });
});

describe("live-documentation:inspect, symbols that share a name, by their addresses", () => {
  // Two overloads of Get, told apart by their parameter types: the first returns Money, the second Label.
  let shop = "";
  beforeAll(async () => {
    shop = fs.mkdtempSync(path.join(os.tmpdir(), "cli-answers-shop-"));
    folders.push(shop);
    const files: Record<string, string> = {
      "src/Types.cs": "namespace Shop\n{\n    public class Money { }\n    public class Label { }\n}\n",
      "src/Store.cs": "namespace Shop\n{\n    public class Store\n    {\n        public Money Get(int id) => null;\n        public Label Get(string name) => null;\n        public int Count => 0;\n    }\n}\n",
      "src/Till.cs": "namespace Shop\n{\n    public class Till\n    {\n        private readonly Store store = new Store();\n        public Money Total() => store.Get(1);\n    }\n}\n"
    };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(shop, file)), { recursive: true });
      fs.writeFileSync(path.join(shop, file), text);
    }
    await generateLiveDocs({ workspaceRoot: shop, config: normalizeLiveDocumentationConfig({}),
      logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  });

  it("answers for the overload an address names, and prints that address, never its place among the overloads", () => {
    const first = cli("inspect.ts", shop, ["--from", "src/Store.cs#Get(int)", "--to", "src/Types.cs#Money"]);
    assert.strictEqual(first.status, 0, first.stderr);
    assert.strictEqual(first.stdout, "Symbol path from src/Store.cs#Get(int) to src/Types.cs#Money (1 hop(s), outbound).\n  1. src/Store.cs#Get(int) uses src/Types.cs#Money\n");
    // The other overload returns Label: for Money only the files join, and the answer says so with exit 2.
    const second = cli("inspect.ts", shop, ["--from", "src/Store.cs#Get(string)", "--to", "src/Types.cs#Money"]);
    assert.strictEqual(second.status, 2, second.stderr);
    assert.match(second.stdout, /^File path only from src\/Store\.cs#Get\(string\) to src\/Types\.cs#Money \(1 hop\(s\), outbound\)\./u);
    assert.doesNotMatch(first.stdout + second.stdout, /overload/u);
    // The heading this scan gave the second overload is still taken when typed, and the answer names it by its address.
    const headed = cli("inspect.ts", shop, ["--from", "src/Store.cs#Get (method overload 2)", "--to", "src/Types.cs#Label"]);
    assert.strictEqual(headed.status, 0, headed.stderr);
    assert.match(headed.stdout, /^Symbol path from src\/Store\.cs#Get\(string\) to src\/Types\.cs#Label/u);
  });

  it("names every end by its address in JSON, and gives the way back as a command a shell takes whole", () => {
    const found = cli("inspect.ts", shop, ["--from", "src/Store.cs#Get(int)", "--to", "src/Types.cs#Money", "--json"]);
    const answer = JSON.parse(found.stdout) as { from: unknown; to: unknown; hops: Array<{ from: unknown; to: unknown }> };
    const get = { address: "src/Store.cs#Get(int)", kind: "row", path: "src/Store.cs" };
    const money = { address: "src/Types.cs#Money", kind: "row", path: "src/Types.cs" };
    assert.deepStrictEqual([answer.from, answer.to], [get, money]);
    assert.deepStrictEqual(answer.hops.map((hop) => [hop.from, hop.to]), [[get, money]]);
    const back = cli("inspect.ts", shop, ["--from", "src/Types.cs#Money", "--to", "src/Store.cs#Get(int)", "--direction", "outbound"]);
    assert.strictEqual(back.status, 4, back.stderr);
    assert.match(back.stdout, /The requested rows connect in reverse\. npm run live-documentation:inspect -- --from 'src\/Store\.cs#Get\(int\)' --to src\/Types\.cs#Money$/mu);
  });

  it("refuses a name two symbols share with each one's address, and the retired colon with the spelling to use", () => {
    const shared = cli("inspect.ts", shop, ["--from", "src/Store.cs#Get", "--to", "src/Types.cs"]);
    assert.strictEqual(shared.status, 1);
    assert.match(shared.stderr, /src\/Store\.cs exposes 2 symbols named Get: Get\(int\), Get\(string\); give one in full, as src\/Store\.cs#Get\(int\)\./u);
    const colon = cli("inspect.ts", shop, ["--from", "src/Store.cs:Count", "--to", "src/Types.cs"]);
    assert.strictEqual(colon.status, 1);
    assert.match(colon.stderr, /Use # to name a symbol: 'src\/Store\.cs#Count'\./u);
    assert.strictEqual(colon.stdout, "");
  });

  it("lists with --verbose one descriptor for each symbol, each with the address that names it alone", () => {
    const verbose = cli("inspect.ts", shop, ["--from", "src/Types.cs", "--to", "src/Store.cs", "--direction", "inbound", "--verbose", "--json"]);
    assert.strictEqual(verbose.status, 0, verbose.stderr);
    const answer = JSON.parse(verbose.stdout) as { to: { symbols: Array<{ name: string; address: string }> } };
    // Until 2026-12-16 two overloads were one descriptor, with the first one's words.
    assert.deepStrictEqual(answer.to.symbols.map((symbol) => [symbol.name, symbol.address]), [
      ["Store", "src/Store.cs#Store"],
      ["Get", "src/Store.cs#Get(int)"],
      ["Get", "src/Store.cs#Get(string)"],
      ["Count", "src/Store.cs#Count"]
    ]);
  });
});

describe("live-documentation:inspect --held", () => {
  let shop = "";
  beforeAll(async () => {
    shop = fs.mkdtempSync(path.join(os.tmpdir(), "cli-answers-held-"));
    folders.push(shop);
    const files: Record<string, string> = {
      "src/Types.cs": "namespace Shop\n{\n    public class Money { }\n    public class Label { }\n}\n",
      "src/Store.cs": "namespace Shop\n{\n    public class Store\n    {\n        public Money Get(int id) => null;\n        public Label Get(string name) => null;\n    }\n}\n",
      "app/Till.cs": "namespace Shop\n{\n    public class Till\n    {\n        private readonly Store store = new Store();\n        public Money Total() => store.Get(1);\n    }\n}\n"
    };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(shop, file)), { recursive: true });
      fs.writeFileSync(path.join(shop, file), text);
    }
    await generateLiveDocs({ workspaceRoot: shop, config: normalizeLiveDocumentationConfig({}),
      logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  });

  it("lists every reference among the things held, and counts for each what joins it to what is not held", () => {
    const run = cli("inspect.ts", shop, ["--held", "src/Store.cs#Get(string)", "--held", "src/Types.cs"]);
    assert.strictEqual(run.status, 0, run.stderr);
    assert.strictEqual(run.stdout, [
      "Held: 1 file and 1 symbol.",
      "  src/Store.cs#Get(string)",
      "  src/Types.cs",
      "Among them: 3 references.",
      // The file's own imports name no symbol of it: the held symbol shows them, each printed as the file.
      "  src/Store.cs uses src/Types.cs#Label  (import: Types.Label)",
      "  src/Store.cs uses src/Types.cs#Money  (import: Types.Money)",
      "  src/Store.cs#Get(string) uses src/Types.cs#Label  (returns: Label)",
      // The other overload's use of Money, and the till's two: one end of each is held, the other is not.
      "Beyond them: 3 references to or from what is not held, in 2 files (--beyond lists them).",
      "  src/Store.cs#Get(string): uses 0 files, is used by 0 files",
      "  src/Types.cs: uses 0 files, is used by 2 files",
      "Nothing reported unread on the 2 files held.",
      ""
    ].join("\n"));
    const listed = cli("inspect.ts", shop, ["--held", "src/Store.cs#Get(string)", "--held", "src/Types.cs", "--beyond"]);
    assert.match(listed.stdout, /^Beyond them: 3 references to or from what is not held, in 2 files\.\n {2}app\/Till\.cs uses src\/Types\.cs#Money {2}\(import: Types\.Money\)\n {2}app\/Till\.cs#Total uses src\/Types\.cs#Money {2}\(returns: Money\)\n {2}src\/Store\.cs#Get\(int\) uses src\/Types\.cs#Money {2}\(returns: Money\)$/mu);
  });

  it("answers for a directory with what is inside it and what crosses its edge, and for a file's internals alone", () => {
    const folder = JSON.parse(cli("inspect.ts", shop, ["--held", "src/", "--json"]).stdout) as {
      kind: string; held: Array<{ address: string; kind: string; files?: number; uses: unknown[]; usedBy: Array<{ file: string; references: number }> }>;
      files: string[]; among: Array<{ from: { address: string }; to: { address: string }; kind: string }>; beyond: Array<{ from: { address: string }; held: string }>;
    };
    assert.strictEqual(folder.kind, "held");
    assert.deepStrictEqual(folder.held.map((thing) => [thing.address, thing.kind, thing.files]), [["src/", "folder", 2]]);
    assert.deepStrictEqual(folder.files, ["src/Store.cs", "src/Types.cs"]);
    assert.deepStrictEqual(folder.among.map((line) => `${line.from.address} ${line.kind} ${line.to.address}`), [
      "src/Store.cs import src/Types.cs#Label",
      "src/Store.cs import src/Types.cs#Money",
      "src/Store.cs#Get(int) returns src/Types.cs#Money",
      "src/Store.cs#Get(string) returns src/Types.cs#Label"
    ]);
    assert.deepStrictEqual(folder.beyond.map((line) => [line.from.address, line.held]), [["app/Till.cs", "to"], ["app/Till.cs", "to"], ["app/Till.cs#Total", "to"]]);
    assert.deepStrictEqual(folder.held[0].usedBy, [{ file: "app/Till.cs", references: 3 }]);
    // A file's internals hold only what names no symbol of it: the two imports, and neither overload's own return.
    const internals = cli("inspect.ts", shop, ["--held", "internals:src/Store.cs", "--beyond"]);
    assert.strictEqual(internals.status, 0, internals.stderr);
    assert.match(internals.stdout, /^Held: the internals of 1 file\.\n {2}internals:src\/Store\.cs\nAmong them: 0 references\.\nBeyond them: 2 references to or from what is not held, in 1 file\.\n {2}src\/Store\.cs uses src\/Types\.cs#Label {2}\(import: Types\.Label\)\n {2}src\/Store\.cs uses src\/Types\.cs#Money {2}\(import: Types\.Money\)\n/u);
    assert.doesNotMatch(internals.stdout, /#Get/u);
  });

  it("refuses, in one line and with exit 1, a name the scan does not hold, a thing named twice, and other questions beside it", () => {
    const refused = (args: string[], words: RegExp): void => {
      const run = cli("inspect.ts", shop, args);
      assert.strictEqual(run.status, 1, run.stdout);
      assert.match(run.stderr, words);
      assert.strictEqual(run.stdout, "");
    };
    refused(["--held", "src/Nothing.cs"], /Unable to resolve --held 'src\/Nothing\.cs'\./u);
    refused(["--held", "src/Store.cs", "--held", "SRC\\store.cs"], /--held SRC\\store\.cs is named twice; name it once\./u);
    refused(["--held", "src/Store.cs#Get"], /exposes 2 symbols named Get: Get\(int\), Get\(string\)/u);
    refused(["--held", "src/Store.cs", "--from", "src/Types.cs"], /--held lists the references among the things it names/u);
    refused(["--beyond"], /--beyond lists what joins held things to other files; name the things with --held\./u);
  });
});

describe("a file that is named and is not there", () => {
  it("is asked about by its path, and answered with who names it", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "cli-missing-"));
    folders.push(folder);
    fs.mkdirSync(path.join(folder, "site"));
    fs.writeFileSync(path.join(folder, "site", "index.html"), "<link rel=\"stylesheet\" href=\"css/gone.css\"><a href=\"/contact\">Contact</a>", "utf8");
    fs.writeFileSync(path.join(folder, "README.md"), "# Site\n\nIts colours are in [the sheet](site/css/gone.css).\n", "utf8");
    await generateLiveDocs({ workspaceRoot: folder, config: normalizeLiveDocumentationConfig({}), logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
    const said = cli("inspect.ts", folder, ["--from", "site/css/gone.css"]);
    assert.strictEqual(said.status, 0, said.stderr);
    assert.strictEqual(said.stdout, "No file at site/css/gone.css. 2 files name it:\n  README.md\n  site/index.html\n");
    assert.deepStrictEqual(JSON.parse(cli("inspect.ts", folder, ["--from", "site/css/gone.css", "--json"]).stdout), { kind: "missing", path: "site/css/gone.css", namedBy: ["README.md", "site/index.html"] });
    // A name that nothing names is still refused, and so is a way to or from a file that is not there.
    assert.strictEqual(cli("inspect.ts", folder, ["--from", "site/css/never.css"]).status, 1);
    assert.strictEqual(cli("inspect.ts", folder, ["--from", "site/css/gone.css", "--to", "README.md"]).status, 1);
  });
});

describe("every address a scan gives a row", () => {
  it("is read back as that row, by the command line and by a link's strict reading, on the estate and the names samples", async () => {
    const config = normalizeLiveDocumentationConfig({});
    let read = 0;
    for (const workspace of [estate, names]) {
      const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
      for (const file of Object.values(graph.files)) {
        for (const row of file.symbols) {
          const address = addressOfRow(file, row);
          if (!address) continue;
          const text = formatAddress(address);
          // As a person pastes it at the command line.
          const typed = readThing(text, workspace, config, graph);
          assert.ok(typed?.kind === "row" && typed.row === row, `${text} typed`);
          // As a link holds it: no heading, no anchor, no other case.
          const parsed = parseAddress(text);
          assert.ok(parsed.ok, text);
          const linked = resolveAddress({ files: graph.files }, parsed.value, "link");
          assert.ok(linked.outcome === "one" && linked.thing.kind === "row" && linked.thing.row === row, `${text} from a link`);
          read += 1;
        }
        // Neither sample holds a row that nothing tells from another of its name.
        assert.deepStrictEqual(rowsWithoutAddress(file).map((row) => `${file.codePath}#${row.name}`), []);
      }
    }
    // The names sample is there for its overloads, generic twins and members of one name in two types. 181 rows on 2026-12-16.
    assert.ok(read > 150, `${read} rows read`);
  });
});
