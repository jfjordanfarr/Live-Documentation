/** Compare syntax and the TypeScript checker's declaration for an invocation, including a shadowed name. */
import ts from "typescript";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { basename, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const { provider, variants } = JSON.parse(readFileSync(new URL("call.json", import.meta.url), "utf8"));
const { readStoredFormGraph } = await import(
  pathToFileURL(resolve("scripts/live-documentation/storedFormCli.ts")).href
);
const cases = [
  ...variants.map((v, i) => ({
    title: ["Invoke", "Read", "Neither"][i],
    source: v.consumer,
    expected: i === 0 ? ["channel.ts"] : [],
    privateRow: false,
    scan: v,
  })),
  {
    title: "Private helper",
    source: variants[0].consumer.replace(
      "void Channel.open();",
      "this.begin(); }\n  private begin(): void { void Channel.open();",
    ),
    expected: ["stream.ts", "channel.ts"],
    privateRow: true,
  },
  {
    title: "Local namesake",
    source: variants[0].consumer.replace(
      "void Channel.open();",
      "const Channel = { open(): void {} }; void Channel.open();",
    ),
    expected: ["stream.ts"],
    privateRow: false,
  },
];
const results = [];
for (const c of cases) {
  const folder = mkdtempSync(resolve(tmpdir(), "ld-where-"));
  try {
    const left = resolve(folder, "stream.ts"),
      right = resolve(folder, "channel.ts");
    writeFileSync(left, c.source);
    writeFileSync(right, provider);
    const program = ts.createProgram([left, right], {
      noEmit: true,
      types: [],
      strict: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.Node16,
    });
    assert.equal(program.getSyntacticDiagnostics().length, 0);
    assert.equal(program.getSemanticDiagnostics().length, 0);
    const checker = program.getTypeChecker(),
      file = program.getSourceFile(left)!;
    const sites = [];
    function visit(n: ts.Node, owner = "", priv = false) {
      if (ts.isMethodDeclaration(n)) {
        owner = n.name.getText();
        priv = !!n.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword);
      }
      if (ts.isPropertyAccessExpression(n)) {
        const invoked = ts.isCallExpression(n.parent) && n.parent.expression === n;
        const symbol = checker.getSymbolAtLocation(n.name);
        const declaration = symbol?.valueDeclaration;
        assert.ok(declaration);
        const target = declaration.getSourceFile();
        sites.push({
          owner,
          priv,
          name: n.getText(),
          invoked,
          line: file.getLineAndCharacterOfPosition(n.getStart()).line + 1,
          target: basename(target.fileName),
          targetLine: target.getLineAndCharacterOfPosition(declaration.getStart()).line + 1,
        });
      }
      ts.forEachChild(n, (child) => visit(child, owner, priv));
    }
    visit(file);
    assert.deepEqual(
      sites.filter((s) => s.invoked).map((s) => s.target),
      c.expected,
    );
    assert.equal(
      sites.some((s) => s.priv),
      c.privateRow,
    );
    let edges = c.scan?.edges;
    if (!edges) {
      const out = resolve(folder, ".live-documentation/scan.fpk");
      execFileSync(
        process.execPath,
        [
          "node_modules/tsx/dist/cli.mjs",
          "--tsconfig",
          "tsconfig.base.json",
          "scripts/live-documentation/generate.ts",
          "--workspace",
          folder,
          "--stored-form",
          out,
          "--no-cache",
        ],
        { stdio: "pipe" },
      );
      edges = (await readStoredFormGraph(out)).graph.files["stream.ts"].edges;
    }
    results.push({ title: c.title, source: c.source, edges, sites });
    console.log(
      c.title,
      sites.map((s) => s.owner + " " + s.name + " " + s.invoked + " " + s.target),
      edges.map((e) => e.kind),
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
writeFileSync(new URL("deep.json", import.meta.url), JSON.stringify(results, null, 2) + "\n");
