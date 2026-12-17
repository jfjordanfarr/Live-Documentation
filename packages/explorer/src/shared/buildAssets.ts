/**
 * Build-time asset pipeline for the Explorer: bundles the client with esbuild,
 * prepends the generated default palette stylesheet ahead of `styles.css`, and
 * stages the HTML template in a temporary directory cleaned up after export.
 *
 * Emits a classic IIFE script rather than an ES module so a bundle opened
 * directly over `file:` still executes long enough to display its refusal
 * message instead of stalling on a silent module error.
 */

import { build } from "esbuild";
import * as fs from "fs/promises";
import * as os from "node:os";
import * as path from "path";

import { DEFAULT_PALETTE, PALETTES, paletteStylesheet } from "../client/palette";

/** Paths and HTML template produced by the Explorer asset build step. */
export interface ExplorerAssets {
    outDir: string;
    htmlTemplate: string;
}

const moduleDirectory = __dirname;
const explorerPackageRoot = path.resolve(moduleDirectory, "..", "..");
const explorerRoot = path.resolve(moduleDirectory, "..", "");
const clientRoot = path.join(explorerRoot, "client");
const clientSourceRoot = path.join(explorerPackageRoot, "src", "client");

const layoutWorkerCache = new Map<boolean, Promise<string>>();

/**
 * Bundles the pure-math 2D Local Map layout worker (`layout-worker-entry.ts`)
 * as a single browser IIFE string so Hosted, Portable Workbench, and Read-Only
 * HTML all inline the exact same SHA-256-covered Blob Worker payload.
 */
export function bundleLayoutWorkerScript(minify = true): Promise<string> {
    const cached = layoutWorkerCache.get(minify);
    if (cached) return cached;
    const pending = build({
        entryPoints: [path.join(clientSourceRoot, "views", "localView", "layout-worker-entry.ts")],
        bundle: true,
        write: false,
        format: "iife",
        platform: "browser",
        target: "es2022",
        minify,
        tsconfig: path.join(clientSourceRoot, "tsconfig.json"),
        logLevel: "silent",
        loader: { ".ts": "ts" }
    }).then(
        result => result?.outputFiles?.[0]?.text ?? "",
        error => {
            layoutWorkerCache.delete(minify);
            throw error;
        }
    );
    layoutWorkerCache.set(minify, pending);
    return pending;
}

/**
 * Returns the temporary esbuild `define` entries selecting the build-time 3D layout variant and drag-mode override,
 * shared across both static-site (`withExplorerAssets`) and single-file (`buildScannerHtml`) bundles.
 */
export function spatialVariantDefines(): Record<string, string> {
    return {
        SPATIAL_LAYOUT_VARIANT: JSON.stringify(process.env.LIVE_DOCS_3D_VARIANT ?? "control"),
        SPATIAL_DRAG_OVERRIDE: JSON.stringify(process.env.LIVE_DOCS_3D_DRAG ?? "default")
    };
}

/**
 * Builds the client assets in a temporary directory and keeps them available
 * only while the consumer writes its output. The directory is removed whether
 * building or consuming the assets succeeds or fails.
 */
export async function withExplorerAssets(consume: (assets: ExplorerAssets) => Promise<void>): Promise<void> {
    const outDir = await fs.mkdtemp(path.join(os.tmpdir(), "live-docs-explorer-"));
    try {
        const entryPoint = path.join(clientRoot, "index.ts");
        const outFile = path.join(outDir, "index.js");
        const layoutWorkerScript = await bundleLayoutWorkerScript(true);

        await build({
            entryPoints: [entryPoint],
            outfile: outFile,
            bundle: true,
            // A classic script, not a module: a browser refuses a module script to a page opened as a file, and the
            // page must run there to say that it must be served (2026-11-12). esbuild keeps it strict, as the module was.
            format: "iife",
            sourcemap: true,
            // The force graph brings three.js, which unminified makes the bundle several times larger.
            minify: true,
            define: {
                LAYOUT_WORKER_SCRIPT: JSON.stringify(layoutWorkerScript),
                ...spatialVariantDefines()
            },
            target: "es2022",
            logLevel: "silent",
            loader: { ".ts": "ts" }
        });

        // The palette's colours come first, as the custom properties every stylesheet reads, written from the one table
        // that the client's scripts read too (client/palette.ts); a palette chosen by name is written over them at startup.
        const cssSource = await fs.readFile(path.join(clientRoot, "styles.css"), "utf8");
        await fs.writeFile(path.join(outDir, "styles.css"), `@import url("./styles/palette.css");\n${cssSource}`, "utf8");

        const stylesDir = path.join(clientRoot, "styles");
        await fs.mkdir(path.join(outDir, "styles"), { recursive: true });
        const styleEntries = await fs.readdir(stylesDir);
        for (const entry of styleEntries) {
            if (entry.endsWith(".css")) {
                await fs.copyFile(path.join(stylesDir, entry), path.join(outDir, "styles", entry));
            }
        }

        await fs.writeFile(path.join(outDir, "styles", "palette.css"), paletteStylesheet(PALETTES[DEFAULT_PALETTE]), "utf8");

        const template = await fs.readFile(path.join(moduleDirectory, "template.html"), "utf8");
        await consume({ outDir, htmlTemplate: template });
    } finally {
        await fs.rm(outDir, { recursive: true, force: true });
    }
}
