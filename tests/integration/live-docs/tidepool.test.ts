/**
 * The tidepool sample exists to be looked at: its directories hold visibly different mixes of the kinds of file, so
 * that colour by kind can be judged on a project that has all of them (the owner, 2026-11-16: "I love that we can see
 * at a glance that a directory is more tests than implementations, or more assets than tests"). This holds the sample
 * to that make-up as the generator reads it, and to the connections that put its assets and documents on the map.
 */
import * as fs from "node:fs";
import { expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { renderStoredFileMarkdown } from "@live-documentation/generator/storedFormExport";
import { readScan } from "@live-documentation/stored-form";

import { copyFixture } from "../../../scripts/oracle/fixture";

const TIDEPOOL = `${__dirname}/../programs/typescript/tidepool`;
const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => { throw new Error(message); } };

it("keeps each directory's mix of kinds, and connects every asset but the test snapshot", async () => {
  const workDir = copyFixture(TIDEPOOL, "tidepool-");
  try {
    const config = normalizeLiveDocumentationConfig();
    const generated = await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    const graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
    const files = Object.values(graph.files);

    const mix: Record<string, Record<string, number>> = {};
    for (const file of files) {
      const directory = file.codePath.includes("/") ? file.codePath.slice(0, file.codePath.lastIndexOf("/")) : ".";
      const kind = file.archetype ?? "unknown";
      (mix[directory] ??= {})[kind] = (mix[directory][kind] ?? 0) + 1;
    }
    expect(mix).toEqual({
      ".": { implementation: 3, document: 1 },
      docs: { document: 3 },
      src: { implementation: 8, test: 1 },
      "src/render": { implementation: 3, test: 2, asset: 1 },
      "src/audio": { implementation: 2, asset: 2, document: 1 },
      tests: { test: 8, asset: 1 },
      "assets/images": { asset: 5 },
      "assets/fonts": { asset: 2 },
      "assets/sounds": { asset: 2 },
      styles: { implementation: 1 },
      levels: { implementation: 2 }
    });

    // An asset is used through the page's attributes or the stylesheet's url(); the test reads its snapshot with
    // readFileSync, which the generator does not record.
    const unused = files.filter(file => file.archetype === "asset" && file.inbound.length === 0).map(file => file.codePath);
    expect(unused).toEqual(["tests/snapshot.png"]);

    // First-class Markdown document graph edges: `docs/design.md` resolves directly to `src/pool.ts` in the graph,
    // without legacy `Cited By` blocks and without reading or writing `.live-documentation/source/` Markdown mirrors.
    expect(graph.files["docs/design.md"]?.archetype).toBe("document");
    expect(graph.files["docs/design.md"]?.outbound).toContain("src/pool.ts");
    expect(graph.files["src/pool.ts"]?.inbound).toContain("docs/design.md");
    expect(graph.files["src/pool.ts"]?.citedBy ?? []).toEqual([]);
    expect(fs.existsSync(`${workDir}/.live-documentation/source/src/pool.ts.md`)).toBe(false);
    const decoded = await readScan(generated.storedFormBytes);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      const poolStored = decoded.value.files.find(file => file.codePath === "src/pool.ts")!;
      expect(renderStoredFileMarkdown(poolStored, { root: "", extension: ".md" })).not.toContain("## Cited By");
    }
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
