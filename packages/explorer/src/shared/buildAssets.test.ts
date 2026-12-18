import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveExplorerAssetsDir, withExplorerAssets } from "./buildAssets";

const state = vi.hoisted(() => ({ hideManifest: false }));

vi.mock("node:fs", async (importOriginal) => {
    const actual = await importOriginal<typeof import("node:fs")>();
    return {
        ...actual,
        existsSync: (target: Parameters<typeof actual.existsSync>[0]) => {
            if (state.hideManifest && String(target).endsWith(`${path.sep}manifest.json`)) {
                return false;
            }
            return actual.existsSync(target);
        }
    };
});

let scratch: string | undefined;
const tempVariables = ["TMPDIR", "TMP", "TEMP"] as const;
const originalTempVariables = {
    TMPDIR: process.env.TMPDIR,
    TMP: process.env.TMP,
    TEMP: process.env.TEMP
};

afterEach(async () => {
    state.hideManifest = false;
    for (const name of tempVariables) {
        const original = originalTempVariables[name];
        if (original === undefined) delete process.env[name];
        else process.env[name] = original;
    }
    if (scratch) await fs.rm(scratch, { recursive: true, force: true });
    scratch = undefined;
});

describe("buildAssets (pre-built asset reader)", () => {
    it("reads pre-built Explorer static assets and template.html without creating temp files or shipping index.js.map", async () => {
        scratch = await fs.mkdtemp(path.join(os.tmpdir(), "explorer-assets-reader-"));
        for (const name of tempVariables) process.env[name] = scratch;
        expect(path.resolve(os.tmpdir())).toBe(path.resolve(scratch));

        let seenOutDir = "";
        let seenTemplate = "";
        await withExplorerAssets(async (assets) => {
            seenOutDir = assets.outDir;
            seenTemplate = assets.htmlTemplate;
            const entries = await fs.readdir(assets.outDir);
            expect(entries).toContain("index.js");
            expect(entries).toContain("styles.css");
            expect(entries).toContain("styles");
            expect(entries).not.toContain("index.js.map");
            const styleEntries = await fs.readdir(path.join(assets.outDir, "styles"));
            expect(styleEntries).toContain("palette.css");
            const css = await fs.readFile(path.join(assets.outDir, "styles.css"), "utf8");
            expect(css.startsWith('@import url("./styles/palette.css");')).toBe(true);
        });

        expect(seenOutDir).toBe(path.join(resolveExplorerAssetsDir("pack"), "explorer", "static"));
        expect(seenTemplate).toContain("<!DOCTYPE html>");
        expect(await fs.readdir(scratch)).toEqual([]);
    });

    it("fails clearly when pre-built Explorer assets are missing before calling the consumer", async () => {
        state.hideManifest = true;
        let consumed = false;

        await expect(withExplorerAssets(async () => { consumed = true; })).rejects.toThrow(
            /pre-built Explorer assets are missing.*npm run build/u
        );
        expect(consumed).toBe(false);
    });
});
