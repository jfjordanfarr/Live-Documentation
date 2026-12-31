import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";

import { packLink, type Format4Payload } from "./link-format";
import {
  beyondCode,
  encodeViewCode,
  EXPLORER_QUERY_KEYS,
  extractCompressedFromInput,
  hasExplorerParams,
  isShareableWebSurface,
  isValidCompressedSnapshot,
  mergeExplorerSearchParams,
  parseHashParams,
  readCompressedPayload,
  readLocationParam,
  SNAPSHOT_VERSION,
  VIEW_CODE_PREFIX
} from "./view-code";

const richPayload: Omit<Format4Payload, "v"> = {
  ask: {
    subject: "packages/explorer/src/client/index.ts",
    held: ["packages/explorer/src/client/", "system:explorer"],
    builtOn: true
  },
  start: { picture: "room", arranged: "structure" },
  look: { connections: { world: false } }
};

describe("view-code codec", () => {
  it("prefixes packed links with ld: without introducing a second format or double-prefixing", () => {
    const compressed = packLink(richPayload);
    expect(SNAPSHOT_VERSION).toBe(4);
    expect(VIEW_CODE_PREFIX).toBe("ld:");
    expect(encodeViewCode(compressed)).toBe(`ld:${compressed}`);
    expect(encodeViewCode(`ld:${compressed}`)).toBe(`ld:${compressed}`);
    expect(encodeViewCode(`  LD:${compressed}  `)).toBe(`ld:${compressed}`);
  });

  it("validates genuine format-4 links and rejects ordinary words, paths, and corrupted strings", () => {
    const valid = packLink(richPayload);
    expect(isValidCompressedSnapshot(valid)).toBe(true);
    expect(isValidCompressedSnapshot(packLink({ ask: {}, start: { picture: "cards" } }))).toBe(true);

    const nonSnapshots = [
      "",
      "   ",
      "index",
      "index.ts",
      "search-bar.ts",
      "packages/explorer/src/client/index.ts",
      "createSharePopover",
      "hello world",
      "N4Ig",
      "not-a-valid-snapshot",
      "{}",
      '{"v":4}',
      "1234567890"
    ];
    for (const sample of nonSnapshots) {
      expect(isValidCompressedSnapshot(sample), sample).toBe(false);
    }
  });

  it("refuses unsupported versions including format 3 in pasted codes, links, and search input", () => {
    for (const v of [undefined, "4", -1, 0, 1, 2, 3, 3.5, 5]) {
      const compressed = compressToEncodedURIComponent(JSON.stringify({ v, ask: {}, start: { picture: "cards" } }));
      expect(isValidCompressedSnapshot(compressed)).toBe(false);
      expect(readCompressedPayload(compressed)).toBeNull();
      for (const input of [compressed, `ld:${compressed}`, `?s=${compressed}`, `#s=${compressed}`]) {
        expect(extractCompressedFromInput(input)).toBeNull();
      }
    }
  });

  it("lets a code say after itself where one stands in the scene, as an address does", () => {
    const compressed = packLink(richPayload), code = `ld:${compressed}&scene=packages/engine&day=2026-11-20`;
    expect(extractCompressedFromInput(code)).toBe(compressed);
    expect(beyondCode(` <${code}> `)).toBe("scene=packages/engine&day=2026-11-20");
    expect(beyondCode(`https://example.org/map?s=${compressed}&scene=/`)).toBe(`s=${compressed}&scene=/`);
    expect([beyondCode(`ld:${compressed}`), beyondCode("no code at all")]).toEqual(["", ""]);
  });

  it("extracts packed links from ld: view codes, full/relative URLs (?s= and #s=), and bare codes", () => {
    const compressed = packLink(richPayload);
    const code = encodeViewCode(compressed);

    // View codes (case-insensitive prefix, whitespace, angle brackets)
    expect(extractCompressedFromInput(code)).toBe(compressed);
    expect(extractCompressedFromInput(`  LD:${compressed}  `)).toBe(compressed);
    expect(extractCompressedFromInput(`Ld: ${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`<${code}>`)).toBe(compressed);

    // Full URLs with ?s= and foreign params
    expect(extractCompressedFromInput(`https://docs.example.com/explorer/?s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`https://contoso.sharepoint.com/sites/eng/map.html?csf=1&web=1&s=${encodeURIComponent(compressed)}&e=xyz`)).toBe(compressed);
    expect(extractCompressedFromInput(`https://contoso.sharepoint.com/sites/eng/map.html?csf=1&web=1#s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`https://docs.example.com/map.html#?s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`file:///C:/Users/Alice/map.html?s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`<https://docs.example.com/?s=${compressed}>`)).toBe(compressed);

    // Relative URLs, query-only, hash-only
    expect(extractCompressedFromInput(`map.html?web=1&s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`map.html?csf=1#s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`?s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`#s=${compressed}`)).toBe(compressed);
    expect(extractCompressedFromInput(`#?s=${compressed}`)).toBe(compressed);

    // Bare packed link
    expect(extractCompressedFromInput(compressed)).toBe(compressed);

    // Round-trips cleanly back to the original Format 4 payload
    const extracted = extractCompressedFromInput(code);
    expect(extracted).not.toBeNull();
    expect(readCompressedPayload(extracted!)).toEqual({ v: 4, ...richPayload });
  });

  it("restores literal + signs in unencoded ?s= and #s= URLs", () => {
    let compressedWithPlus = "";
    for (let i = 0; i < 64; i++) {
      const candidate = packLink({
        ...richPayload,
        ask: { ...richPayload.ask, subject: `packages/pkg-${i}/src/file-${i}.ts` }
      });
      if (candidate.includes("+")) {
        compressedWithPlus = candidate;
        break;
      }
    }
    expect(compressedWithPlus).toContain("+");
    expect(extractCompressedFromInput(`https://docs.example.com/map.html?s=${compressedWithPlus}`)).toBe(compressedWithPlus);
    expect(extractCompressedFromInput(`https://docs.example.com/map.html#s=${compressedWithPlus}`)).toBe(compressedWithPlus);
  });

  it("never falsely matches ordinary search words, random URLs, or malformed view codes", () => {
    const rejects = [
      "",
      "   ",
      "ld:",
      "ld:   ",
      "ld:not-valid",
      "ld:two words",
      "https://example.com/?s=not-valid",
      "https://example.com/#s=not-valid",
      "https://example.com/map.html#overview",
      "search-bar.ts",
      "packages/explorer",
      "createSharePopover",
      "hello world"
    ];
    for (const input of rejects) {
      expect(extractCompressedFromInput(input), input).toBeNull();
    }
  });

  it("honours a custom validation callback when provided", () => {
    const acceptOnly = (value: string): boolean => value === "TOKEN+123";
    expect(extractCompressedFromInput("ld:TOKEN+123", acceptOnly)).toBe("TOKEN+123");
    expect(extractCompressedFromInput("https://example.com/?s=TOKEN+123", acceptOnly)).toBe("TOKEN+123");
    expect(extractCompressedFromInput("TOKEN+123", acceptOnly)).toBe("TOKEN+123");
    expect(extractCompressedFromInput("ld:OTHER", acceptOnly)).toBeNull();
    expect(extractCompressedFromInput("search-bar.ts", acceptOnly)).toBeNull();
  });
});

describe("readLocationParam and hash fallback", () => {
  it("reads from search first and falls back passively to hash (#s=, #?s=, #view=local&node=)", () => {
    expect(readLocationParam({ search: "?s=from-search", hash: "#s=from-hash" }, "s")).toBe("from-search");
    expect(readLocationParam({ search: "", hash: "#s=from-hash" }, "s")).toBe("from-hash");
    expect(readLocationParam({ search: "?csf=1&web=1", hash: "#s=from-hash" }, "s")).toBe("from-hash");
    expect(readLocationParam({ search: "?csf=1", hash: "#?s=from-hash-q" }, "s")).toBe("from-hash-q");
    expect(readLocationParam({ search: "", hash: "#view=local&node=src/a.ts" }, "view")).toBe("local");
    expect(readLocationParam({ search: "", hash: "#view=local&node=src/a.ts" }, "node")).toBe("src/a.ts");
    expect(readLocationParam({ search: "", hash: "#dir=" }, "dir")).toBe("");
    expect(readLocationParam({ search: "?s=", hash: "#s=from-hash" }, "s")).toBe("from-hash");
  });

  it("ignores plain section anchors without key=value syntax", () => {
    expect(parseHashParams("#overview").toString()).toBe("");
    expect(parseHashParams("#dir").toString()).toBe("");
    expect(readLocationParam({ search: "", hash: "#view" }, "view")).toBeNull();
    expect(hasExplorerParams(parseHashParams("#overview"))).toBe(false);
    expect(hasExplorerParams(new URLSearchParams("?csf=1&web=1&utm_source=teams"))).toBe(false);
    expect(hasExplorerParams(new URLSearchParams("?s="))).toBe(false);
    expect(hasExplorerParams(new URLSearchParams("?dir="))).toBe(true);
  });
});

describe("mergeExplorerSearchParams", () => {
  it("preserves all foreign query parameters while updating or removing only Explorer keys", () => {
    expect(EXPLORER_QUERY_KEYS).toEqual(["s", "view", "mode", "layout", "node", "dir"]);

    const href = "https://contoso.sharepoint.com/sites/eng/map.html?csf=1&web=1&e=abc123&d=wxyz&data=.%2Fcustom.json&utm_source=teams&view=world&node=old.ts";
    const merged = mergeExplorerSearchParams(href, {
      s: "NEW_SNAP",
      view: null,
      mode: null,
      layout: null,
      node: null,
      dir: null
    });
    const parsed = new URL(merged);
    expect(parsed.origin + parsed.pathname).toBe("https://contoso.sharepoint.com/sites/eng/map.html");
    expect(parsed.searchParams.get("csf")).toBe("1");
    expect(parsed.searchParams.get("web")).toBe("1");
    expect(parsed.searchParams.get("e")).toBe("abc123");
    expect(parsed.searchParams.get("d")).toBe("wxyz");
    expect(parsed.searchParams.get("data")).toBe("./custom.json");
    expect(parsed.searchParams.get("utm_source")).toBe("teams");
    expect(parsed.searchParams.get("s")).toBe("NEW_SNAP");
    expect(parsed.searchParams.has("view")).toBe(false);
    expect(parsed.searchParams.has("node")).toBe(false);
  });

  it("refuses to overwrite or delete foreign parameters even if named in explorerParams", () => {
    const merged = mergeExplorerSearchParams("https://example.com/map.html?csf=1&web=1&tag=a&tag=b", {
      csf: null,
      web: "0",
      s: "SNAP"
    });
    const parsed = new URL(merged);
    expect(parsed.searchParams.get("csf")).toBe("1");
    expect(parsed.searchParams.get("web")).toBe("1");
    expect(parsed.searchParams.getAll("tag")).toEqual(["a", "b"]);
    expect(parsed.searchParams.get("s")).toBe("SNAP");
  });

  it("clears stale Explorer hash parameters while keeping non-Explorer anchor hashes and relative paths", () => {
    expect(mergeExplorerSearchParams("https://example.com/map.html?csf=1#s=OLD", { s: "NEW" }))
      .toBe("https://example.com/map.html?csf=1&s=NEW");
    expect(mergeExplorerSearchParams("https://example.com/map.html?csf=1#overview", { s: "NEW" }))
      .toBe("https://example.com/map.html?csf=1&s=NEW#overview");
    expect(mergeExplorerSearchParams("/explorer/index.html?data=alt.json&view=local", { view: null, s: "NEW" }))
      .toBe("/explorer/index.html?data=alt.json&s=NEW");
    expect(mergeExplorerSearchParams("https://example.com/map.html?view=local", { view: null }))
      .toBe("https://example.com/map.html");
  });
});

describe("isShareableWebSurface", () => {
  it("returns true for real hosted HTTP(S) origins", () => {
    expect(isShareableWebSurface({ protocol: "https:", hostname: "docs.example.com", pathname: "/explorer/index.html" })).toBe(true);
    expect(isShareableWebSurface({ protocol: "https:", hostname: "org.github.io", pathname: "/Live-Documentation/" })).toBe(true);
    expect(isShareableWebSurface({ protocol: "http:", hostname: "127.0.0.1", pathname: "/" })).toBe(true);
    expect(isShareableWebSurface({ protocol: "http:", hostname: "localhost", pathname: "/index.html" })).toBe(true);
  });

  it("returns false for standalone read-only HTML exports, in-page scans, non-HTTP(S) protocols, and SharePoint /_layouts/", () => {
    const hosted = { protocol: "https:", hostname: "docs.example.com", pathname: "/map.html" };
    expect(isShareableWebSurface(hosted, { readOnlyShare: true })).toBe(false);
    expect(isShareableWebSurface(hosted, { scannedInPage: true })).toBe(false);
    expect(isShareableWebSurface({ protocol: "file:", hostname: "", pathname: "/C:/Users/Alice/map.html" })).toBe(false);
    expect(isShareableWebSurface({ protocol: "blob:", hostname: "", pathname: "https://example.com/uuid" })).toBe(false);
    expect(isShareableWebSurface({ protocol: "data:", hostname: "", pathname: "text/html,..." })).toBe(false);
    expect(isShareableWebSurface({ protocol: "about:", hostname: "", pathname: "blank" })).toBe(false);
    expect(isShareableWebSurface({ protocol: "https:", hostname: "", pathname: "/map.html" })).toBe(false);
    expect(isShareableWebSurface({
      protocol: "https:",
      hostname: "contoso.sharepoint.com",
      pathname: "/sites/eng/_layouts/15/download.aspx"
    })).toBe(false);
    expect(isShareableWebSurface({
      protocol: "https:",
      hostname: "contoso-my.sharepoint.com",
      pathname: "/personal/alice/_LAYOUTS/15/Doc.aspx"
    })).toBe(false);
  });
});
