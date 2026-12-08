/**
 * A change's summary as a person or a command reads it: the documents the configuration's bundle exclusions name
 * taken out of its document links and its `Cited By` lists, by the rule the bundle reads today's graph by
 * (`excluded` in `relatedDocs.ts`).
 *
 * @remarks
 * Since 2026-11-19 a summary keeps every document a file's words link to and every document that cites a file, with
 * no bundle exclusion applied, and the exclusion is applied here, where the history command reads the summaries into
 * the sequence. So `bundleExclude` is not in the lens's key: an edit of it rewrites the sequence from the cache in
 * minutes rather than summarizing every change again. Before, the summarizing process applied it and the key held the
 * whole configuration, so that the archive's move of 2026-11-18, whose patterns moved with it, left the records under
 * the archive's former path linked at every old change until a rebuild. This module is not the summarizing
 * process's and is not in the key.
 *
 * @module
 */

import { isDocumentArchetype } from "../../config/liveDocumentationConfig";
import { excluded } from "../relatedDocs";
import type { CommitSummary } from "./summary";

/** The summary without the documents `bundleExclude` names, in its files, dependency links, document links and files' `Cited By`; the summary itself is left as it was. */
export function bundledSummary(summary: CommitSummary, bundleExclude: readonly string[]): CommitSummary {
  if (bundleExclude.length === 0) return summary;
  const excludedDocs = new Set<string>();
  for (const file of summary.files) {
    if (isDocumentArchetype(file) && excluded(file.path, bundleExclude)) {
      excludedDocs.add(file.path);
    }
  }
  const files = summary.files
    .filter((file) => !excludedDocs.has(file.path))
    .map((file) => {
      let next = file;
      if (excludedDocs.size > 0) {
        const dependencies = next.dependencies.filter((dep) => dep.to === undefined || !excludedDocs.has(dep.to));
        if (dependencies.length !== next.dependencies.length) {
          next = { ...next, dependencies };
        }
      }
      if (next.citedBy !== undefined) {
        const citedBy = next.citedBy.filter((document) => !excluded(document, bundleExclude));
        if (citedBy.length !== next.citedBy.length) {
          if (citedBy.length > 0) {
            next = { ...next, citedBy };
          } else {
            const { citedBy: _gone, ...rest } = next;
            next = rest;
          }
        }
      }
      return next;
    });
  const docLinks = summary.docLinks.filter(
    ([from, document]) => !excludedDocs.has(from) && !excluded(document, bundleExclude)
  );
  return { ...summary, files, docLinks };
}
