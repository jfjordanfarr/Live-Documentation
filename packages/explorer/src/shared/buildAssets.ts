/**
 * Reader for the pre-built Explorer static assets produced at build time by
 * `scripts/build-explorer-assets.mjs` into `packages/explorer/dist/assets/`
 * (and copied beside `dist/cli/live-documentation.cjs` as `dist/cli/assets/`).
 *
 * Performs zero bundling at runtime and creates no temporary directories: the
 * build emits the minified classic IIFE `index.js`, default palette stylesheet,
 * stylesheets, and `template.html` once, and every static-site build copies from
 * those pre-built files directly.
 */

import { existsSync, realpathSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { bundledAssetsDir, isBundledCli } from "@live-documentation/engine/tooling/cliBundle";

/** Paths and HTML template supplied to static Explorer site builders. */
export interface ExplorerAssets {
    outDir: string;
    htmlTemplate: string;
}

/**
 * Resolves the pre-built `assets/` directory containing `manifest.json`,
 * `explorer/`, `scanner/`, and `grammars/`. Inside the compiled standalone CLI
 * bundle, reads the sibling `assets/` directory next to `realpathSync(__filename)`;
 * otherwise reads `packages/explorer/dist/assets/`. Throws one plain-English
 * error when the directory or its `manifest.json` is absent.
 */
export function resolveExplorerAssetsDir(commandLabel = "pack"): string {
    if (isBundledCli()) {
        return bundledAssetsDir(commandLabel);
    }
    // Works identically from `packages/explorer/src/shared` (tsx/Vitest) and `packages/explorer/dist/shared` (Node).
    const assetsDir = path.resolve(path.dirname(realpathSync(__filename)), "..", "..", "dist", "assets");
    if (!existsSync(path.join(assetsDir, "manifest.json"))) {
        throw new Error(
            `Cannot run ${commandLabel}: pre-built Explorer assets are missing at ${assetsDir}. Run "npm run build -w packages/explorer" (or "npm run build") to generate them.`
        );
    }
    return assetsDir;
}

/**
 * Exposes the pre-built Explorer static assets (`outDir` and `htmlTemplate`) to
 * `consume`. Consumers must treat `assets.outDir` as read-only and copy from it.
 */
export async function withExplorerAssets(consume: (assets: ExplorerAssets) => Promise<void>): Promise<void> {
    const assetsDir = resolveExplorerAssetsDir("pack");
    const outDir = path.join(assetsDir, "explorer", "static");
    const htmlTemplate = await fs.readFile(path.join(assetsDir, "explorer", "template.html"), "utf8");
    await consume({ outDir, htmlTemplate });
}
