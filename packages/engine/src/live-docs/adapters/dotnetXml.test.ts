import { describe, expect, it } from "vitest";

import { withoutXmlComments } from "./dotnetXml";

describe("withoutXmlComments", () => {
  it("writes every comment over in spaces, keeping its line breaks, so that positions and lines stay where they were", () => {
    const text = "<a>\n<!-- <b/>\n<c/> -->\n<d/></a>";
    const result = withoutXmlComments(text);
    expect(result.length).toBe(text.length);
    expect(result.split("\n").length).toBe(text.split("\n").length);
    expect(result).not.toContain("<b/>");
    expect(result).not.toContain("<c/>");
    expect(result.indexOf("<d/>")).toBe(text.indexOf("<d/>"));
  });

  it("runs a comment left open to the end, and passes a CDATA section over whole", () => {
    expect(withoutXmlComments("<a/><!-- <b/>").trimEnd()).toBe("<a/>");
    expect(withoutXmlComments("<e><![CDATA[ <!-- kept --> ]]></e><!-- gone -->").trimEnd()).toBe("<e><![CDATA[ <!-- kept --> ]]></e>");
  });

  it("reads a file of many CDATA sections and one comment at its end in one pass (an independent review's case: 40,000 took 77 s)", () => {
    const text = "<C><![CDATA[x]]></C>".repeat(40_000) + "<!-- e -->";
    const start = Date.now();
    const result = withoutXmlComments(text);
    expect(Date.now() - start).toBeLessThan(5_000);
    expect(result.endsWith("<![CDATA[x]]></C>          ")).toBe(true);
  });

  it("finds each CDATA section among many comments, before, between and after them", () => {
    const text = "<!-- a --><x/><!-- b --><e><![CDATA[ <!-- c --> ]]></e><!-- d --><f><![CDATA[<!-- e -->]]></f><!-- f -->";
    expect(withoutXmlComments(text).replace(/ +/gu, " ")).toBe(" <x/> <e><![CDATA[ <!-- c --> ]]></e> <f><![CDATA[<!-- e -->]]></f> ");
  });
});
