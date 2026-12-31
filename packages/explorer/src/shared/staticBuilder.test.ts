/** Verify the delivered site and what it leaves behind after successful and failed writes. */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { writeScan } from "@live-documentation/stored-form";

import { buildStaticExplorer } from "./staticBuilder";

let scratch: string | undefined;
const tempVariables = ["TMPDIR", "TMP", "TEMP"] as const;
const originalTempVariables = {
    TMPDIR: process.env.TMPDIR,
    TMP: process.env.TMP,
    TEMP: process.env.TEMP
};
const quiet = { log: () => undefined, error: () => undefined };
// Each test runs the real client bundle through esbuild: about 1.2 s alone on 2026-10-20, and over the 5 s default
// under the unit suite's parallel load. What these tests check is the output and its cleanup, not the build's speed.
const BUNDLE_BUDGET_MS = 30_000;

afterEach(async () => {
    for (const name of tempVariables) {
        const original = originalTempVariables[name];
        if (original === undefined) delete process.env[name];
        else process.env[name] = original;
    }
    if (scratch) await fs.rm(scratch, { recursive: true, force: true });
    scratch = undefined;
});

async function workspace(): Promise<{ root: string; output: string; assetsTemp: string }> {
    scratch = await fs.mkdtemp(path.join(os.tmpdir(), "explorer-bundle-assets-"));
    const root = path.join(scratch, "workspace");
    const output = path.join(scratch, "output");
    const assetsTemp = path.join(scratch, "temporary-assets");
    await fs.mkdir(root);
    await fs.mkdir(assetsTemp);
    const scanFile = storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG);
    await fs.mkdir(path.dirname(scanFile), { recursive: true });
    const emptyScan = await writeScan({
        head: {
            root: DEFAULT_LIVE_DOCUMENTATION_CONFIG.root,
            scanner: "static-builder-test",
            leftOut: []
        },
        files: []
    });
    if (!emptyScan.ok) throw new Error(emptyScan.reason);
    await fs.writeFile(scanFile, emptyScan.value);
    for (const name of tempVariables) process.env[name] = assetsTemp;
    expect(path.resolve(os.tmpdir())).toBe(path.resolve(assetsTemp));
    return { root, output, assetsTemp };
}

it("writes the existing folder bundle and removes its temporary assets", async () => {
    const { root, output, assetsTemp } = await workspace();
    const result = await buildStaticExplorer({ workspaceRoot: root, outputDir: output, logger: quiet });

    expect(await fs.readdir(assetsTemp)).toEqual([]);
    const html = await fs.readFile(path.join(output, "index.html"), "utf8");
    expect(html).toContain('./static/styles.css');
    // A classic script, which a page opened as a file still runs so that it can say it must be served; a browser
    // refuses such a page a module script, and the page then sat at "Loading..." (2026-11-12).
    expect(html).toContain('<script defer src="./static/index.js"></script>');
    expect(html).not.toContain('type="module"');
    await expect(fs.stat(path.join(output, "static", "index.js"))).resolves.toBeDefined();
    await expect(fs.stat(path.join(output, "static", "styles", "theme.css"))).resolves.toBeDefined();
    const script = await fs.readFile(path.join(output, "static", "index.js"), "utf8");
    // Strict, as the module it was, and wrapped, so that nothing it declares lands among the page's globals.
    expect(script.startsWith('"use strict";(()=>{')).toBe(true);
    const data = JSON.parse(await fs.readFile(path.join(output, "explorer-data.json"), "utf8")) as {
        graph: { files: Record<string, unknown> };
        folderName?: string;
        blankScannerHref?: string;
    };
    expect(data.graph.files).toEqual({});
    expect(data.folderName).toBe("workspace");
    expect(data.blankScannerHref).toBeUndefined();
    expect(result.stats.bundleSizeBytes).toBeGreaterThan(0);
}, BUNDLE_BUDGET_MS);

it("records blankScannerHref in explorer-data.json only when provided", async () => {
    const { root, output } = await workspace();
    await buildStaticExplorer({
        workspaceRoot: root,
        outputDir: output,
        blankScannerHref: "./live-documentation-scanner.html",
        logger: quiet
    });

    const data = JSON.parse(await fs.readFile(path.join(output, "explorer-data.json"), "utf8")) as {
        blankScannerHref?: string;
    };
    expect(data.blankScannerHref).toBe("./live-documentation-scanner.html");
}, BUNDLE_BUDGET_MS);

it("counts the bytes it wrote, not what else lies in the output folder", async () => {
    const { root, output } = await workspace();
    // Another build beside this one, as the samples lie under dist/explorer/samples (2026-11-12).
    const other = path.join(output, "samples", "other", "explorer-data.json");
    await fs.mkdir(path.dirname(other), { recursive: true });
    await fs.writeFile(other, "x".repeat(4 * 1024 * 1024), "utf8");

    const result = await buildStaticExplorer({ workspaceRoot: root, outputDir: output, logger: quiet });

    const written = ["index.html", "explorer-data.json", "static"].map(entry => path.join(output, entry));
    expect(result.stats.bundleSizeBytes).toBe((await Promise.all(written.map(bytesUnder))).reduce((sum, size) => sum + size, 0));
}, BUNDLE_BUDGET_MS);

async function bytesUnder(target: string): Promise<number> {
    const stat = await fs.stat(target);
    if (!stat.isDirectory()) return stat.size;
    const entries = await fs.readdir(target);
    return (await Promise.all(entries.map(entry => bytesUnder(path.join(target, entry))))).reduce((sum, size) => sum + size, 0);
}

it("removes temporary assets when the output writer fails", async () => {
    const { root, output, assetsTemp } = await workspace();
    const viewerFile = path.join(output, "index.html");
    await fs.mkdir(viewerFile, { recursive: true });

    await expect(buildStaticExplorer({ workspaceRoot: root, outputDir: output, logger: quiet })).rejects.toMatchObject({
        syscall: "rename",
        dest: viewerFile,
        code: expect.stringMatching(/^(EISDIR|EPERM|EACCES)$/u)
    });
    expect(await fs.readdir(assetsTemp)).toEqual([]);
    expect((await fs.readdir(output)).sort()).toEqual(["explorer-data.json", "index.html"]);
}, BUNDLE_BUDGET_MS);

it("preserves nestedRepositories in explorer-data.json when present and omits the key when empty", async () => {
    const { root, output, assetsTemp } = await workspace();
    await buildStaticExplorer({ workspaceRoot: root, outputDir: output, prebuiltAssets: { outDir: assetsTemp, htmlTemplate: "" }, logger: quiet });
    const emptyData = JSON.parse(await fs.readFile(path.join(output, "explorer-data.json"), "utf8")) as Record<string, unknown>;
    expect(Object.hasOwn(emptyData, "nestedRepositories")).toBe(false);

    const nestedRepositories = [
        { path: "libs/auth", kind: "submodule" as const, state: "initialized" as const, pinnedSha: "a".repeat(40) },
        { path: "vendor/plain", kind: "nested" as const, state: "initialized" as const }
    ];
    const scanFile = storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG);
    const written = await writeScan({
        head: { root: DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, scanner: "static-builder-test", leftOut: [], nestedRepositories },
        files: []
    });
    if (!written.ok) throw new Error(written.reason);
    await fs.writeFile(scanFile, written.value);

    const outputWithNested = path.join(path.dirname(output), "output-nested");
    await buildStaticExplorer({ workspaceRoot: root, outputDir: outputWithNested, prebuiltAssets: { outDir: assetsTemp, htmlTemplate: "" }, logger: quiet });
    const populatedData = JSON.parse(await fs.readFile(path.join(outputWithNested, "explorer-data.json"), "utf8")) as { nestedRepositories?: unknown };
    expect(populatedData.nestedRepositories).toEqual(nestedRepositories);
});

it("carries a scene that was prepared ahead, made from what the site carries, and leaves none of an earlier build behind", async () => {
    const { root, output, assetsTemp } = await workspace();
    const build = (prepareScene?: Parameters<typeof buildStaticExplorer>[0]["prepareScene"]): Promise<unknown> => buildStaticExplorer({ workspaceRoot: root, outputDir: output, prebuiltAssets: { outDir: assetsTemp, htmlTemplate: "" }, logger: quiet, ...(prepareScene ? { prepareScene } : {}) });
    const said = async (): Promise<Record<string, unknown>> => JSON.parse(await fs.readFile(path.join(output, "explorer-data.json"), "utf8")) as Record<string, unknown>;
    await build(copy => Promise.resolve({ title: "Ahead", files: Object.keys(copy.graph.files) }));
    expect((await said()).scene).toEqual({ file: "explorer-scene.json" });
    expect(JSON.parse(await fs.readFile(path.join(output, "explorer-scene.json"), "utf8"))).toEqual({ title: "Ahead", files: [] });
    await build();
    expect(Object.hasOwn(await said(), "scene")).toBe(false);
    await expect(fs.stat(path.join(output, "explorer-scene.json"))).rejects.toMatchObject({ code: "ENOENT" });
});
