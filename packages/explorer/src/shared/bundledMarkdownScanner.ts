/**
 * Reads related Markdown files from disk, builds their folder tree for the
 * Explorer reader and Knowledge Sources view, and drops links whose targets
 * cannot be read so the bundle never points to missing files.
 *
 * Link discovery itself lives in the engine's `relatedDocsOf` so current
 * exports and historical commits follow the same authored-link rule.
 *
 * This is the one step after a scan that reads the disk again, and it puts a
 * file's whole text into what gets published. So it reads only the paths its
 * caller hands it, which the caller has held to the scan (`staticBuilder.ts`),
 * and never through a link that leads out of the workspace.
 */

import * as fs from "fs/promises";
import * as path from "path";

import type { BundledMarkdownTreeNode, RelatedDocLink } from "./staticExplorerData";

export type { BundledMarkdownTreeNode };

/**
 * The bundled documents, their tree, and the links to them.
 */
export interface BundledMarkdownResult {
    bundledMarkdown: Record<string, string>;
    bundledMarkdownTree: BundledMarkdownTreeNode;
    /** Links from source docs to bundled markdown files (for Force Graph Related Docs). */
    relatedDocLinks: RelatedDocLink[];
}

/**
 * Categorize a markdown file path.
 * Currently returns 'markdown' for all files - no special categorization.
 */
export function categorizeMarkdownPath(_filePath: string): BundledMarkdownTreeNode["category"] {
    return "markdown";
}

/**
 * Build a directory tree from a flat list of file paths.
 */
export function buildMarkdownTree(filePaths: string[]): BundledMarkdownTreeNode {
    const root: BundledMarkdownTreeNode = {
        name: "Related Documentation",
        path: "",
        type: "folder",
        children: []
    };

    for (const filePath of filePaths) {
        const parts = filePath.split("/");
        let current = root;

        // Navigate/create folder structure
        for (let i = 0; i < parts.length - 1; i++) {
            const part = parts[i];
            let child = current.children?.find(c => c.name === part && c.type === "folder");
            if (!child) {
                child = {
                    name: part,
                    path: parts.slice(0, i + 1).join("/"),
                    type: "folder",
                    children: []
                };
                current.children = current.children || [];
                current.children.push(child);
            }
            current = child;
        }

        // Add the file
        const fileName = parts[parts.length - 1];
        current.children = current.children || [];
        current.children.push({
            name: fileName,
            path: filePath,
            type: "file",
            category: categorizeMarkdownPath(filePath)
        });
    }

    // Sort children: folders first, then alphabetically
    const sortChildren = (node: BundledMarkdownTreeNode): void => {
        if (node.children) {
            node.children.sort((a, b) => {
                if (a.type !== b.type) {
                    return a.type === "folder" ? -1 : 1;
                }
                return a.name.localeCompare(b.name);
            });
            node.children.forEach(sortChildren);
        }
    };
    sortChildren(root);

    return root;
}

/**
 * Options for bundling the documents the Live Docs link to.
 */
export interface BundleRelatedDocsOptions {
    /** Each link from a file's doc to a document, as `relatedDocsOf` reads them from the graph. */
    links: readonly RelatedDocLink[];
    /** Workspace-relative paths of first-class scanned Markdown documents in the graph to bundle for full prose reading. */
    documentPaths?: readonly string[];
    /** Workspace root directory */
    workspaceRoot: string;
    /** Logger for progress messages */
    logger?: Pick<Console, "log" | "error">;
}

/**
 * Bundle every scanned and linked document once, single hop: a document's own links are not followed here. A link to a
 * document that cannot be read is dropped with it, so that Related Docs name only what the bundle carries. A document
 * whose path is a link to a place outside the workspace is not read: it is counted and dropped the same way.
 */
export async function bundleRelatedDocs(options: BundleRelatedDocsOptions): Promise<BundledMarkdownResult> {
    const { links, documentPaths = [], workspaceRoot, logger = console } = options;
    const bundledMarkdown: Record<string, string> = {};
    const unreadable = new Set<string>();
    let outside = 0;
    const allPaths = [...new Set([...documentPaths, ...links.map(link => link.targetPath)])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const realRoot = allPaths.length > 0 ? await fs.realpath(workspaceRoot) : workspaceRoot;
    for (const documentPath of allPaths) {
        try {
            const real = await fs.realpath(path.join(workspaceRoot, documentPath));
            if (real !== realRoot && !real.startsWith(realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`)) {
                outside += 1;
                unreadable.add(documentPath);
                continue;
            }
            bundledMarkdown[documentPath] = await fs.readFile(real, "utf-8");
        } catch {
            unreadable.add(documentPath);
        }
    }
    const relatedDocLinks = links.filter(link => !unreadable.has(link.targetPath));
    const unread = unreadable.size - outside;
    logger.log(`Bundled ${Object.keys(bundledMarkdown).length} documents${unread > 0 ? `; ${unread} documents could not be read` : ""}${outside > 0 ? `; ${outside} lead out of the workspace and were not read` : ""}`);
    return { bundledMarkdown, bundledMarkdownTree: buildMarkdownTree(Object.keys(bundledMarkdown)), relatedDocLinks };
}
