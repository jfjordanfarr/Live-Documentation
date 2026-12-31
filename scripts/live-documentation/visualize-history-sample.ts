/**
 * @file visualize-history-sample.ts
 * @description Builds the static Explorer over the scripted repository of the
 * history command's integration test, with its history computed, so that the
 * history control can be looked at and tested over a sequence that is not this
 * repository's own and is the same on every machine (2026-10-18). The whole
 * history and a window of its last commits share one repository; separate
 * repositories exercise a rename collision, large growth and, since 2026-11-11, a picture
 * large enough to veil. Each temporary
 * repository is removed when its bundles are built.
 *
 * ## Usage
 *
 * ```bash
 * npm run live-documentation:visualize:history-sample
 * npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/visualize-history-sample.ts --output dist/explorer/samples/history --window-output dist/explorer/samples/history-window --window 4 --collision-output dist/explorer/samples/history-collision --growth-output dist/explorer/samples/history-growth --veil-output dist/explorer/samples/history-veil
 * ```
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { withExplorerAssets, type ExplorerAssets } from "@live-documentation/explorer/shared/buildAssets";
import { buildStaticExplorer } from "@live-documentation/explorer/shared/staticBuilder";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { boardOf } from "../../packages/explorer/src/client/scene/one-folder";
import { DRAWN_FILES } from "../../packages/explorer/src/client/views/forceGraphShells";
import { computeHistory } from "../../packages/generator/src/history/computeHistory";
import { buildRepository, COLLISION_CONFIG, COLLISION_SCRIPT, GROWTH_CONFIG, GROWTH_SCRIPT, PACKAGES_CONFIG, PACKAGES_SCRIPT, SCRIPT, SCRIPTED_CONFIG, VEIL_CONFIG, veilScript, type ScriptedCommit } from "../../tests/integration/live-docs/scripted-repository";
import { optionValue, runCommand, UsageError } from "./cli";
import { buildScene } from "./sceneBuild";

interface CliOptions {
    help: boolean;
    outputDir: string;
    windowOutputDir?: string;
    window: number;
    /** Where the second script's bundle goes, the rename onto a deleted file's path (2026-10-18). */
    collisionOutputDir?: string;
    /** A separate history growing one to 64 TypeScript files plus its configuration. */
    growthOutputDir?: string;
    /** A history whose 3D picture veils, past the files it draws within skins, `DRAWN_FILES` (2026-11-11). */
    veilOutputDir?: string;
    /** A program whose packages come, go and bring others along, with its lock file beside its manifest. */
    packagesOutputDir?: string;
}

function parseArgs(args: string[]): CliOptions {
    const options: CliOptions = { help: false, outputDir: "", window: 4 };
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--help" || arg === "-h") {
            options.help = true;
        } else if (arg === "--output" || arg === "-o") {
            options.outputDir = optionValue(args, ++i, arg);
        } else if (arg === "--window-output") {
            options.windowOutputDir = optionValue(args, ++i, arg);
        } else if (arg === "--collision-output") {
            options.collisionOutputDir = optionValue(args, ++i, arg);
        } else if (arg === "--growth-output") {
            options.growthOutputDir = optionValue(args, ++i, arg);
        } else if (arg === "--veil-output") {
            options.veilOutputDir = optionValue(args, ++i, arg);
        } else if (arg === "--packages-output") {
            options.packagesOutputDir = optionValue(args, ++i, arg);
        } else if (arg === "--window") {
            const count = Number(optionValue(args, ++i, arg));
            if (!Number.isInteger(count) || count < 1) {
                throw new UsageError("--window takes a count of one or more.");
            }
            options.window = count;
        } else {
            throw new UsageError(`${arg} is not an option.`);
        }
    }
    if (!options.help && !options.outputDir) {
        throw new UsageError("Name where to write with --output.");
    }
    return options;
}

function usage(): string {
    return [
        "Usage: npm run live-documentation:visualize:history-sample -- [options]",
        "",
        "Builds the Explorer over scripted repositories made in a temporary folder, each with its history",
        "computed. The npm script names every output below; options given after it replace those.",
        "",
        "Options:",
        "  -o, --output <dir>          The scripted repository with all of its history.",
        "  --window-output <dir>       The same repository carrying only its last commits.",
        "  --window <n>                How many last commits the window carries (default: 4).",
        "  --collision-output <dir>    A rename onto a deleted file's path.",
        "  --growth-output <dir>       A history growing to sixty-five documents.",
        "  --veil-output <dir>         A picture large enough to veil.",
        "  --packages-output <dir>     A program whose packages come and go.",
        "  -h, --help                  Print this help."
    ].join("\n");
}

/** One Explorer to build of a scripted repository: where it goes, how much of the history it carries, and what to call it. */
interface SampleOutput {
    dir: string;
    history: Parameters<typeof buildStaticExplorer>[0]["history"];
    label: string;
    /** Whether its one scene is prepared ahead, with every day and the sound of every change. */
    scene?: true;
}

/** Builds a script's repository in a temporary folder, computes its history and writes the bundles asked for. */
async function buildSample(
    script: ScriptedCommit[],
    configInput: typeof SCRIPTED_CONFIG,
    outputs: SampleOutput[],
    prebuiltAssets: ExplorerAssets,
    jobs: number
): Promise<void> {
    const tempParent = fs.mkdtempSync(path.join(os.tmpdir(), "history-sample-"));
    const repository = path.join(tempParent, "history");
    fs.mkdirSync(repository, { recursive: true });
    try {
        const commits = buildRepository(repository, script);
        const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };
        const run = await computeHistory({ workspace: repository, sampling: { rule: "every-commit" }, jobs, keepIndex: false, authors: true, progress: () => undefined });
        const config = normalizeLiveDocumentationConfig(configInput);
        await generateLiveDocs({ workspaceRoot: repository, config, logger: quiet });
        const logger = { log: () => undefined, error: (message: string) => console.error(message) };
        for (const output of outputs) {
            const built = await buildStaticExplorer({ workspaceRoot: repository, outputDir: path.resolve(output.dir), config, history: output.history, prebuiltAssets, logger, ...(output.scene ? { prepareScene: async copy => buildScene({ graph: copy.graph, board: boardOf("history"), folder: repository, history: await copy.history!.read(), git: repository }) } : {}) });
            console.log(`Built ${output.label}: ${commits.length} commits, ${run.head.commits - 1} steps, ${built.stats.historyCommits ?? 0} carried, ${built.stats.fileCount} files today, at ${path.resolve(output.dir)}`);
        }
    } finally {
        fs.rmSync(tempParent, { recursive: true, force: true });
    }
}

async function main(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
        console.log(usage());
        return;
    }
    const jobs = Math.max(1, Math.min(4, Math.floor(os.cpus().length / 4)));
    const outputs: SampleOutput[] = [{ dir: options.outputDir, history: { rule: "all" }, label: "the scripted repository", scene: true }];
    if (options.windowOutputDir) outputs.push({ dir: options.windowOutputDir, history: { rule: "last", count: options.window }, label: `its window of the last ${options.window}` });
    await withExplorerAssets(async (assets) => {
        const tasks: Array<Promise<void>> = [
            buildSample(SCRIPT, SCRIPTED_CONFIG, outputs, assets, jobs)
        ];
        if (options.collisionOutputDir) {
            tasks.push(buildSample(COLLISION_SCRIPT, COLLISION_CONFIG, [{ dir: options.collisionOutputDir, history: { rule: "all" } as const, label: "the rename onto a deleted file's path" }], assets, jobs));
        }
        if (options.growthOutputDir) {
            tasks.push(buildSample(GROWTH_SCRIPT, GROWTH_CONFIG, [{ dir: options.growthOutputDir, history: { rule: "all" } as const, label: "the two-to-sixty-five-document growth" }], assets, jobs));
        }
        if (options.veilOutputDir) {
            // Sized from the product's own budget of files drawn within skins, so that it veils whatever that becomes.
            tasks.push(buildSample(veilScript(DRAWN_FILES), VEIL_CONFIG, [{ dir: options.veilOutputDir, history: { rule: "all" } as const, label: "the picture that veils" }], assets, jobs));
        }
        if (options.packagesOutputDir) {
            tasks.push(buildSample(PACKAGES_SCRIPT, PACKAGES_CONFIG, [{ dir: options.packagesOutputDir, history: { rule: "all" } as const, label: "the program whose packages come and go", scene: true }], assets, jobs));
        }
        await Promise.all(tasks);
    });
}

runCommand("live-documentation:visualize:history-sample", main);
