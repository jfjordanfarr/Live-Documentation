/**
 * What the AsciiDoc reader gives beside titles and links, which `documents.oracle.test.ts` holds to Asciidoctor: the
 * words of a document, its attributes, the files it names that are not there, and the addresses of Antora, which
 * Asciidoctor does not know.
 */
import { describe, expect, it } from "vitest";

import type { SourceAnalysisResult } from "../coreTypes";
import { asciidocAdapter } from "./asciidoc";
import type { WorkspaceFileIndex } from "./index";

/** Reads one document among files of these names, from memory. */
async function read(text: string, files: readonly string[] = [], document = "docs/guide.adoc"): Promise<SourceAnalysisResult> {
  const fileIndex = Object.assign(new Set([document, ...files]), { readingOf: () => Promise.resolve({ text, encoding: "utf-8" }) }) as unknown as WorkspaceFileIndex;
  return (await asciidocAdapter.analyze({ absolutePath: `/w/${document}`, workspaceRoot: "/w", fileIndex }))!;
}

const lines = (...text: string[]): string => `${text.join("\n")}\n`;
const linked = (result: SourceAnalysisResult): string[] => result.dependencies.map(({ resolvedPath }) => resolvedPath!);
const missing = (result: SourceAnalysisResult): string[] => (result.notices ?? []).map(({ subject }) => subject);

describe("the words of an AsciiDoc document", () => {
  it("takes the first paragraph that says something for the description, and each section's for its title", async () => {
    const { description, symbols } = await read(lines(
      "= Kettle", "Nobody <nobody@example.com>", ":idseparator: -", "", ":toc:", "image::https://example.com/badge.svg[]", "",
      "Made for {nobody-sets-this}.", "",
      "*Kettle* boils `water`; see https://example.com[its home], xref:use.adoc[how] and `+{this}+`.footnote:[Mostly.]", "",
      "== Use it", "", "Pour.", "", "== Use it", "", "* a list", "", "[#why]", "== Why so?"
    ));
    expect(description).toBe("Kettle boils `water`; see its home, how and `{this}`.");
    expect(symbols.map(({ name, qualifiedName, owner, location, documentation }) => [name, qualifiedName, owner, location?.line, documentation?.summary])).toEqual([
      ["Kettle", "_kettle", undefined, 1, description],
      ["Use it", "_use-it", "_kettle", 12, "Pour."],
      ["Use it", "_use-it-2", "_kettle", 16, undefined],
      ["Why so?", "why", "_kettle", 21, undefined]
    ]);
  });

  it("falls back to the title, and says nothing of a document that says nothing", async () => {
    expect((await read("= Kettle\n\n* a list\n")).description).toBe("Kettle");
    expect((await read("")).description).toBeUndefined();
  });
});

describe("the links of an AsciiDoc document", () => {
  it("puts in an attribute the document sets, and draws nothing for one it does not", async () => {
    const result = await read(lines(
      ":code: ../src", ":folder: {code}/deep", "ifdef::env-github[:code: https://example.com]", "",
      "include::{folder}/a.c[]", "include::{elsewhere}/a.c[]", "link:{code}/b.c[b] and link:{elsewhere}/b.c[b]"
    ), ["src/deep/a.c", "src/b.c", "a.c", "b.c"]);
    expect(linked(result)).toEqual(["src/b.c", "src/deep/a.c"]);
    expect(missing(result)).toEqual([]);
  });

  it("says a picture is missing only where the document says in which folder its pictures lie", async () => {
    expect(missing(await read("image::plan.png[]\n\ninclude::gone.adoc[]\n\nSee xref:gone.adoc#a[] and link:gone.html[].\n"))).toEqual(["gone.adoc"]);
    expect(missing(await read(":imagesdir: img\n\nimage::plan.png[]\n"))).toEqual(["img/plan.png"]);
    expect(missing(await read(":imagesdir: https://example.com\n\nimage::plan.png[]\n"))).toEqual([]);
  });

  it("reads an address in a module of Antora from the top of the module's pages, pictures or partials", async () => {
    const files = ["docs/antora.yml", "docs/modules/ROOT/pages/index.adoc", "docs/modules/ROOT/pages/deep/b.adoc", "docs/modules/ROOT/partials/note.adoc", "docs/modules/ROOT/images/plan.png", "docs/modules/api/pages/index.adoc", "docs/modules/ROOT/pages/deep/index.adoc"];
    const text = "include::partial$note.adoc[]\n\nimage::plan.png[]\n\nSee xref:index.adoc[], xref:api:index.adoc[], xref:./b.adoc[], xref:other::index.adoc[] and xref:gone.adoc[].\n";
    const result = await read(text, files, "docs/modules/ROOT/pages/deep/a.adoc");
    expect(linked(result)).toEqual(["docs/modules/api/pages/index.adoc", "docs/modules/ROOT/images/plan.png", "docs/modules/ROOT/pages/deep/b.adoc", "docs/modules/ROOT/pages/index.adoc", "docs/modules/ROOT/partials/note.adoc"]);
    expect(missing(result)).toEqual(["../gone.adoc"]);
    // Without Antora's own file above them the same folders are any folders.
    expect(linked(await read(text, files.slice(1), "docs/modules/ROOT/pages/deep/a.adoc"))).toEqual(["docs/modules/ROOT/pages/deep/b.adoc", "docs/modules/ROOT/pages/deep/index.adoc"]);
  });
});

describe("a text made to exhaust the reader of AsciiDoc", () => {
  it("is read in time that grows with its length", async () => {
    const repeated = (text: string): string => text.repeat(Math.ceil(60_000 / text.length));
    const doubled = `:a0: aaaaaaaaaa\n${Array.from({ length: 60 }, (_, index) => `:a${index + 1}: {a${index}}{a${index}}`).join("\n")}\n\n${repeated("{a7}")}`;
    const texts = [...["<<a", "link:", "link:a[", "xref:a ", "pass:[", "footnote:[", "http:a[", "+a", "+++", "#a ", "_a ", "`a", "{a", "[a]#b ", "a:: "].map(repeated), doubled];
    const started = performance.now();
    for (const text of texts) await read(text);
    expect(performance.now() - started).toBeLessThan(4_000);
  });
});
