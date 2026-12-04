// What a doc's "Left Unlinked" section costs, as built (2026-12-04): each scan is generated, its docs' bytes summed and
// its sections' bytes summed, and its stored form written twice, as it is and with every file's section taken away,
// the difference being the section's cost there. Run before the section was built, the same probe wrote the proposed
// one-line-a-name form from the run's notices instead (the record's first table).
// Usage: npx tsx --tsconfig ./tsconfig.base.json notice-cost.mts <workspace>...
import * as fs from "node:fs/promises";
import path from "node:path";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig } from "../../../../../../../packages/engine/src/config/liveDocumentationConfig";
import { generateLiveDocs } from "../../../../../../../packages/generator/src/generator";
import { readScan, writeScan } from "../../../../../../../packages/stored-form/src/storedForm";

const SECTION = /\n<!-- LIVE-DOC:BEGIN Left Unlinked -->\n[\s\S]*?<!-- LIVE-DOC:END Left Unlinked -->\n/u;

async function docsUnder(folder: string): Promise<{ bytes: number; section: number; files: number; reasons: number; names: number }> {
  const total = { bytes: 0, section: 0, files: 0, reasons: 0, names: 0 };
  for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      const inner = await docsUnder(full);
      for (const key of Object.keys(total) as Array<keyof typeof total>) total[key] += inner[key];
    } else if (entry.name.endsWith(".md")) {
      const text = await fs.readFile(full, "utf8");
      total.bytes += Buffer.byteLength(text);
      const section = SECTION.exec(text)?.[0];
      if (section === undefined) continue;
      total.files += 1;
      // The section and the blank line that parts it from the one before.
      total.section += Buffer.byteLength(section);
      total.reasons += section.split("\n").filter((line) => line.startsWith("- ")).length;
      total.names += section.split("\n").filter((line) => line.startsWith("  - ")).length;
    }
  }
  return total;
}

for (const workspace of process.argv.slice(2)) {
  const config = normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG });
  const result = await generateLiveDocs({
    workspaceRoot: workspace,
    config,
    storedForm: { scanner: "live-documentation probe", skipMarkdownOutput: false },
    logger: { info: () => undefined, warn: () => undefined, error: () => undefined }
  } as Parameters<typeof generateLiveDocs>[0]);
  const docs = await docsUnder(path.join(workspace, config.root, config.baseLayer));
  const read = await readScan(result.storedFormBytes!);
  if (!read.ok) throw new Error(read.reason);
  const without = await writeScan({ ...read.value, files: read.value.files.map(({ leftUnlinked: _taken, ...file }) => file) });
  if (!without.ok) throw new Error(without.reason);
  const stored = result.storedFormBytes!.byteLength;
  console.log(JSON.stringify({
    workspace,
    docs: { bytes: docs.bytes, sectionBytes: docs.section, share: `${((100 * docs.section) / docs.bytes).toFixed(2)} %`, files: docs.files, reasons: docs.reasons, names: docs.names },
    storedForm: { bytes: stored, withoutSection: without.value.byteLength, sectionBytes: stored - without.value.byteLength, share: `${((100 * (stored - without.value.byteLength)) / stored).toFixed(2)} %` }
  }));
}
