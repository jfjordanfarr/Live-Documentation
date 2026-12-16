/**
 * Browser-side display-name helpers for the scan root across Explorer chrome,
 * breadcrumbs, search, pin tray, detail reader, Knowledge Center, and 2D/3D/World Map views.
 * Re-exports the pure sanitization logic from `../shared/rootName`.
 *
 * @module root-name
 */

import { sanitizeFolderLabel } from "../shared/rootName";

export {
  displayDirectoryName,
  rootDisplayName,
  sanitizeFolderLabel,
  shortDirectoryName,
  type RootNameBundle,
  type RootNameMeta
} from "../shared/rootName";

/** Reads the active sanitized root basename from `document.documentElement.dataset.rootName` (fallback `"."`). */
export function activeRootName(): string {
  if (typeof document === "undefined") return ".";
  return sanitizeFolderLabel(document.documentElement?.dataset?.rootName) || ".";
}
