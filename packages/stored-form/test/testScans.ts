/**
 * Scans made for the stored form's tests: one that holds every kind of fact, and many made from a seed.
 *
 * @remarks
 * Test support, imported by the tests and by the fuzzer's worker, never by the module. It imports nothing, so that it
 * moves with the module.
 *
 * @module
 */

import type { Scan, StoredFile, StoredPart, StoredType } from "../src/storedForm";

/** A scan of three files that holds every field the layout has, each mark set and unset somewhere. */
export function everyFact(): Scan {
  const files: StoredFile[] = [
    {
      codePath: "src/a.ts",
      archetype: "implementation",
      entries: [{ reason: "program", symbol: { name: "main", slug: "main" } }, { reason: "command", command: "build", declarer: "package.json" }, { reason: "tooling" }],
      generatedAt: "2026-11-22T00:00:00.000Z",
      authored: "### Purpose\nSays hello.\n\n### Notes\n<script>alert(1)</script> is text here, never markup.",
      symbols: [
        {
          name: "main",
          slug: "main",
          kind: "function",
          flags: ["default"],
          sourceLine: 3,
          parts: [
            { name: "items", role: "takes", type: "Item[]", many: true, types: [{ name: "Item", to: "src/b.ts" }], summary: "What to show, in order." },
            { name: "options", role: "takes", type: "{}", optional: true, parts: [{ name: "colour", type: "string", parts: [{ name: "red", role: "choice" }, { name: "blue", role: "choice" }] }, { name: "", role: "does" }] },
            { name: "", role: "gives", type: "Widget", types: [{ name: "Widget", to: "src/b.ts", toSymbol: "widget" }], symbol: "main" }
          ],
          references: [
            { role: "Returns", types: [{ name: "Widget", to: "src/b.ts", toSymbol: "widget", promise: true }] },
            { role: "Parameters", parameters: [{ name: "items", types: [{ name: "Item", to: "src/b.ts", array: true }, { name: "string" }] }] }
          ],
          sections: [
            { title: "Summary", body: ["Starts the program.", "Line two, with a tab\tand ünïcödé 😀."] },
            { title: "Links", body: ["- [`Widget`](./b.ts#widget)", "- [`Gone`](./gone.ts) (exception)", "- [`Self`](#thing) (inheritdoc)", "- `Unlinked`"] }
          ],
          documentation: [
            { name: "Widget", to: "src/b.ts", toSymbol: "widget" },
            { name: "Gone", element: "exception", to: "src/gone.ts" },
            { name: "Self", element: "inheritdoc", to: "src/a.ts", toSymbol: "thing" },
            { name: "Unlinked" }
          ]
        },
        { name: "Thing (interface)", kind: "interface", flags: [], references: [{ role: "Extends", types: [{ name: "Gone", to: "src/gone.ts" }] }], sections: [], documentation: [] }
      ],
      dependencies: [
        { label: "src/b.ts", to: "src/b.ts", qualifiers: ["type-only"] },
        { label: "node:fs", symbols: ["readFileSync"], qualifiers: [] },
        { label: "outside", to: "outside.ts", qualifiers: ["configuration"] }
      ],
      citedBy: ["README.md"],
      description: "Entry point module for widget orchestration.\n\nRuns once per build."
    },
    {
      codePath: "src/b.ts",
      entries: [],
      authored: "### Purpose\n_Pending authored purpose_",
      symbols: [{ name: "Widget", slug: "widget", kind: "class", flags: [], references: [{ role: "Implements", types: [{ name: "Thing", to: "src/a.ts", toSymbol: "thing" }] }], sections: [], documentation: [] }],
      dependencies: [{ label: "src/a.ts", to: "src/a.ts", qualifiers: ["re-export"] }],
      reExports: [{ name: "Thing", slug: "thing", from: { label: "src/a.ts", to: "src/a.ts", toSymbol: "thing" }, flags: ["type-only"] }, { name: "Other", flags: [] }]
    },
    { codePath: "src/c.ts", entries: [], authored: "", symbols: [], dependencies: [], citedBy: [], reExports: [] }
  ];
  return { head: { root: ".live-documentation", scanner: "a test 1.0", leftOut: [{ reason: "excluded by configuration", count: 2, detail: "AI-Agent-Workspace/**" }] }, files };
}

/** A small deterministic generator of numbers from a seed (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A scan of `count` files made from a seed: names drawn from a small vocabulary, so strings repeat as real ones do. */
export function seededScan(seed: number, count: number): Scan {
  const next = random(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  const words = ["alpha", "beta", "gamma", "delta", "Ωmega", "名前", "a b", "x\ny", "", "#", "../"] as const;
  const anchors = ["alpha", "beta", "gamma", "delta", "Ωmega", "名前", "a b", "symbol-1"] as const;
  const kinds = ["method", "class", "property", "function"] as const;
  const paths = Array.from({ length: count }, (_, i) => `dir${i % 7}/file-${String(i).padStart(5, "0")}.ts`).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  // Direct canonical target paths: a scanned file, an unscanned path, or unlinked.
  const target = (): { to: string; toSymbol?: string } | undefined => {
    const at = next();
    if (at >= 0.85) return undefined;
    const to = at < 0.7 ? pick(paths) : "not/scanned.ts";
    return next() < 0.5 ? { to, toSymbol: pick(anchors) } : { to };
  };
  const type = (): StoredType => {
    const t: StoredType = { name: pick(words) };
    if (next() < 0.6) {
      const ref = target();
      if (ref) {
        t.to = ref.to;
        if (ref.toSymbol !== undefined) t.toSymbol = ref.toSymbol;
      }
    }
    if (next() < 0.2) t.array = true;
    if (next() < 0.1) t.promise = true;
    return t;
  };
  const part = (depth: number): StoredPart => ({
    name: pick(words),
    ...(next() < 0.4 ? { role: pick(["takes", "gives", "choice", "does"] as const) } : {}),
    ...(next() < 0.7 ? { type: pick(["string", "Order[]", "Map<string,Order>"]) } : {}),
    ...(next() < 0.2 ? { many: true as const } : {}),
    ...(next() < 0.2 ? { optional: true as const } : {}),
    ...(next() < 0.3 ? { types: [type()] } : {}),
    ...(next() < 0.1 ? { symbol: pick(anchors) } : {}),
    ...(depth < 3 && next() < 0.3 ? { parts: [part(depth + 1), part(depth + 1)] } : {}),
    ...(next() < 0.2 ? { summary: "What it is for." } : {})
  });
  const files = paths.map((codePath): StoredFile => {
    const file: StoredFile = {
      codePath,
      entries: next() < 0.1 ? [{ reason: "module", declarer: "package.json" }] : [],
      authored: next() < 0.7 ? "### Purpose\n_Pending authored purpose_" : `### Purpose\n${pick(words)} ${Math.floor(next() * 1e6)}`,
      symbols: Array.from({ length: Math.floor(next() * 4) }, (_, k) => ({
        name: `${pick(words)}${k}`,
        ...(next() < 0.8 ? { slug: `s${k}` } : {}),
        kind: pick(kinds),
        flags: next() < 0.1 ? ["default"] : [],
        ...(next() < 0.5 ? { sourceLine: 1 + Math.floor(next() * 500) } : {}),
        ...(next() < 0.4 ? { parts: Array.from({ length: 1 + Math.floor(next() * 3) }, () => part(0)) } : {}),
        references: next() < 0.5 ? [{ role: "Returns" as const, types: [type()] }, { role: "Parameters" as const, parameters: [{ name: "p", types: [type(), type()] }] }] : [],
        sections: next() < 0.5 ? [{ title: "Summary", body: [`${pick(words)} ${Math.floor(next() * 1e9)}`] }] : [],
        documentation: next() < 0.2 ? [{ name: pick(words), ...(target() ?? {}), ...(next() < 0.5 ? { element: "exception" } : {}) }] : []
      })),
      dependencies: Array.from({ length: Math.floor(next() * 5) }, () => {
        const t = type();
        return { label: t.name, ...(t.to !== undefined ? { to: t.to } : {}), ...(t.toSymbol !== undefined ? { toSymbol: t.toSymbol } : {}), qualifiers: next() < 0.2 ? ["type-only"] : [] };
      })
    };
    if (next() < 0.3) file.archetype = pick(["implementation", "test", "config"]);
    if (next() < 0.5) file.generatedAt = `2026-11-${String(1 + Math.floor(next() * 28)).padStart(2, "0")}`;
    if (next() < 0.1) file.citedBy = ["README.md"];
    return file;
  });
  return { head: { root: ".live-documentation", scanner: `seed ${seed}`, leftOut: [] }, files };
}
