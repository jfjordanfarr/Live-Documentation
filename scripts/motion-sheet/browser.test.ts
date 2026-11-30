import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { composeSite } from "./browser";

const made: string[] = [];
afterEach(() => { for (const dir of made.splice(0)) fs.rmSync(dir, { recursive: true, force: true }); });

/** A folder laid out as a built Explorer: each path's contents written, folders made as needed. */
function site(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "motion-sheet-site-"));
  made.push(root);
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  return root;
}

const read = (root: string, name: string): string => fs.readFileSync(path.join(root, name), "utf8");

describe("a site of one build's code with another's data", () => {
  it("takes the page and its scripts from the code's build and everything else from the data's, in each sample too", () => {
    const code = site({
      "index.html": "old page", "static/index.js": "old code", "explorer-data.json": "old data",
      "samples/estate/index.html": "old estate page", "samples/estate/static/index.js": "old estate code", "samples/estate/explorer-data.json": "old estate data"
    });
    const data = site({
      "index.html": "new page", "static/index.js": "new code", "explorer-data.json": "new data", "explorer-history.json": "new history",
      "explorer-history-words/a.json": "new words",
      "samples/estate/index.html": "new estate page", "samples/estate/static/index.js": "new estate code", "samples/estate/explorer-data.json": "new estate data",
      // A sample the code's build was not built with is left out, never drawn by the data's own code.
      "samples/tidepool/index.html": "new tidepool page", "samples/tidepool/explorer-data.json": "new tidepool data"
    });
    const out = path.join(site({}), "composed");
    composeSite(code, data, out);
    expect(read(out, "index.html")).toBe("old page");
    expect(read(out, "static/index.js")).toBe("old code");
    expect(read(out, "explorer-data.json")).toBe("new data");
    expect(read(out, "explorer-history.json")).toBe("new history");
    expect(read(out, "explorer-history-words/a.json")).toBe("new words");
    expect(read(out, "samples/estate/static/index.js")).toBe("old estate code");
    expect(read(out, "samples/estate/explorer-data.json")).toBe("new estate data");
    expect(fs.existsSync(path.join(out, "samples/tidepool"))).toBe(false);
    // Made again over itself, it is made afresh.
    composeSite(code, data, out);
    expect(read(out, "index.html")).toBe("old page");
  });
});
