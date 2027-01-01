/**
 * The readers of reStructuredText and AsciiDoc, held to the programs that read those formats for a living: docutils with
 * Sphinx, and Asciidoctor. Their answers about the documents of `fixtures/documents` are kept there
 * (`npm run oracle:documents`), each document named with its digest, so that nothing here starts Python or Asciidoctor,
 * and a document added or changed fails until the answers are written again. Some of the documents are real
 * (docutils' own demonstration, two pages of bedtools), and two are written to hold what is easily read wrong.
 *
 * Where they disagree the disagreement is listed, in words, and the list must equal the register below exactly.
 */
import * as fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { compareDocuments, DOCUMENT_ORACLES, documentSources, type DocumentFormatName, type DocumentsRecord } from "../../../scripts/oracle/documents";
import { sourceDigests, sourcesDiffer } from "../../../scripts/oracle/sources";

const FOLDER = path.resolve(__dirname, "../fixtures/documents");

/**
 * The measured disagreements, which are meant: a title under a condition (`ifdef::book[]`) stands in the file, and is
 * read whichever way the condition would go; Asciidoctor, asked here with nothing set, goes one way.
 */
const MEASURED_MISSES: Record<DocumentFormatName, string[]> = {
  restructuredtext: [],
  asciidoc: ["asciidoc/chapters/two.adoc: the title \"For the book\" is read, and is none"]
};

const recordOf = (format: DocumentFormatName): DocumentsRecord =>
  JSON.parse(fs.readFileSync(path.join(FOLDER, DOCUMENT_ORACLES[format].record), "utf8")) as DocumentsRecord;

describe("the readers of documents against docutils, Sphinx and Asciidoctor", () => {
  for (const format of Object.keys(DOCUMENT_ORACLES) as DocumentFormatName[]) {
    it(`read the titles, the sections and the links of ${format} as its own program does, but for the measured misses`, async () => {
      const record = recordOf(format);
      expect(sourcesDiffer(sourceDigests(FOLDER, documentSources(FOLDER, format)), record.sources), "write the answers again: npm run oracle:documents -- tests/integration/fixtures/documents --python … --asciidoctor … --write").toEqual([]);
      expect(Object.keys(record.files).sort()).toEqual(documentSources(FOLDER, format));
      expect(await compareDocuments(FOLDER, record)).toEqual(MEASURED_MISSES[format]);
    });
  }

  it("says so where a title, its place or a link is not as the record has it", async () => {
    const record = recordOf("restructuredtext"), file = "sphinx/guide/install.rst", answer = record.files[file];
    const altered: DocumentsRecord = { ...record, files: { [file]: { titles: answer.titles.map(({ title }) => ({ level: 1, title })), files: ["sphinx/conf.py"] } } };
    expect(await compareDocuments(FOLDER, altered)).toEqual(expect.arrayContaining([
      `${file}: the link to sphinx/conf.py is not read`,
      `${file}: the link to sphinx/index.rst is read, and is none`,
      `${file}: the title "From source" is not read`,
      `${file}: the title ">From source" is read, and is none`
    ]));
  });
});
