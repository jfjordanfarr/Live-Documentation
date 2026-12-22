/**
 * Lets a test compare a scan with the graph read back from its exported Markdown. What a symbol is made of is written in
 * the export for a person to read, a line for each part, and is not read back as parts; so this checks that section
 * against the scan's own parts, then takes both out, and the rest of the two graphs must be equal as they stand.
 */
import assert from "node:assert";

import type { GraphFile } from "@live-documentation/stored-form";

/** Both graphs as plain JSON, without the parts and the section that writes them; `symbols` counts the symbols that had any. */
export function withoutExportedParts<Read extends { files: Record<string, GraphFile> }>(read: Read, stored: { files: Record<string, GraphFile> }): { read: Read; stored: typeof stored; symbols: number } {
  const exported = JSON.parse(JSON.stringify(read)) as Read;
  const scanned = JSON.parse(JSON.stringify(stored)) as typeof stored;
  let symbols = 0;
  for (const [codePath, file] of Object.entries(scanned.files)) {
    file.symbols.forEach((symbol, at) => {
      if (!symbol.parts) return;
      const section = exported.files[codePath].symbols[at].sections.pop();
      assert.equal(section?.title, "Made Of", `${codePath}#${symbol.name}`);
      assert.equal(section?.body.filter((line) => line.startsWith("- ")).length, symbol.parts.length, `${codePath}#${symbol.name}`);
      delete symbol.parts;
      symbols += 1;
    });
  }
  return { read: exported, stored: scanned, symbols };
}
