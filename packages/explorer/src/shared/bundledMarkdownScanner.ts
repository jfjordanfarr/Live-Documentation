/**
 * Bundles related Markdown documents' text, builds their folder tree for the
 * Explorer reader and Knowledge Sources view, and drops links whose targets
 * were not read so the bundle never points to missing files.
 *
 * Link discovery itself lives in the engine's `relatedDocsOf` so current
 * exports and historical commits follow the same authored-link rule.
 *
 * This puts a file's whole text into what gets published, and it opens no file
 * itself: each document comes from the reader its caller gives it, which is
 * the one place a published copy reads the workspace (`publishedCopy.ts`) and
 * says of each document it does not hand over why not.
 */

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

/** Why a document was not read: it lies beyond a link out of the workspace, an ignore rule leaves it out today, or the disk would not give it. */
export type DocumentNotRead = "outside" | "ignored" | "unreadable";

/**
 * Options for bundling the documents the Live Docs link to.
 */
export interface BundleRelatedDocsOptions {
    /** Each link from a file's doc to a document, as `relatedDocsOf` reads them from the graph. */
    links: readonly RelatedDocLink[];
    /** Workspace-relative paths of first-class scanned Markdown documents in the graph to bundle for full prose reading. */
    documentPaths?: readonly string[];
    /** Gives one document's text by its workspace path, or says why it is not read. */
    read: (documentPath: string) => Promise<{ text: string } | { not: DocumentNotRead }>;
}

/** The bundled documents, and how many were not read, by why. */
export interface BundledDocuments extends BundledMarkdownResult {
    notRead: Record<DocumentNotRead, number>;
}

/**
 * Bundle every scanned and linked document once, single hop: a document's own links are not followed here. A link to a
 * document that was not read is dropped with it, so that Related Docs name only what the bundle carries.
 */
export async function bundleRelatedDocs(options: BundleRelatedDocsOptions): Promise<BundledDocuments> {
    const { links, documentPaths = [], read } = options;
    const bundledMarkdown: Record<string, string> = {};
    const dropped = new Set<string>();
    const notRead: Record<DocumentNotRead, number> = { outside: 0, ignored: 0, unreadable: 0 };
    const allPaths = [...new Set([...documentPaths, ...links.map(link => link.targetPath)])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const documentPath of allPaths) {
        const given = await read(documentPath);
        if ("not" in given) {
            notRead[given.not] += 1;
            dropped.add(documentPath);
        } else {
            bundledMarkdown[documentPath] = given.text;
        }
    }
    const relatedDocLinks = links.filter(link => !dropped.has(link.targetPath));
    return { bundledMarkdown, bundledMarkdownTree: buildMarkdownTree(Object.keys(bundledMarkdown)), relatedDocLinks, notRead };
}
