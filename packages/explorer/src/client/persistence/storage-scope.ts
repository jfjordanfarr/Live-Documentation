/** Distinguish saved pages even where the browser gives every file on disk the same local storage. */
import type { EmbeddedScanMeta } from "../../shared/staticExplorerData";
import { sha256Base64 } from "../worker-block";

/**
 * The page on disk and the board it carries. A new scan of the same roots keeps the reader's layout.
 * A different set of roots or a new authored board starts clean. A view link changes neither.
 * Hash the description so storage keys disclose no absolute path or board text.
 */
export async function scannerStorageScope(page: URL, meta?: EmbeddedScanMeta): Promise<string | null> {
  const roots = meta?.folders ? [...meta.folders].sort() : meta?.folderName;
  const description = [page.protocol, page.host, page.pathname, roots, meta?.board?.path, meta?.board?.text];
  try {
    return `live-docs-scanner:${await sha256Base64(JSON.stringify(description))}`;
  } catch {
    // Without a digest, keep this page's changes in the page.
    return null;
  }
}
