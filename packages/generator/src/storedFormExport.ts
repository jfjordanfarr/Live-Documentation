/**
 * Re-exports the pure Markdown Live Doc exporter and cross-platform export path
 * validator from `@live-documentation/engine/live-docs/export`.
 *
 * Imports no `node:*` modules so both the CLI (`export-markdown.ts`) and browser
 * bundles share one implementation.
 */

export {
  checkExportPaths,
  docLinkOf,
  docPathOf,
  renderStoredFileMarkdown,
  storedFileToLiveDoc,
  validateExportLocation,
  workspaceLinkOf,
  type ExportPathCheckResult,
  type ExportPathEntry,
  type ExportPathIssue
} from "@live-documentation/engine/live-docs/export";
