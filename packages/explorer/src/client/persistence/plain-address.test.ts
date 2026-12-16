import { afterEach, describe, expect, it, vi } from "vitest";

import { parseAddress } from "@live-documentation/engine/live-docs/address";

import { packLink, readLinkText, type Format4Payload } from "./link-format";
import { resolveLink } from "./link-resolve";
import { localMapHref, readPlainAddress, writePlainAddress } from "./plain-address";

interface NavigationProjection {
  view: "map" | "world" | "sources";
  perspective: "2d" | "3d" | null;
  spatialLayout: "structure" | "flow" | null;
  nodeId: string | null;
  openDirectories: ReadonlySet<string>;
  hasUrlState: boolean;
}

/** Projects a Format 4 payload back onto navigation fields to verify every plain-address form. */
function projectPayload(payload: Format4Payload | null): NavigationProjection {
  if (!payload) {
    return {
      view: "map",
      perspective: null,
      spatialLayout: null,
      nodeId: null,
      openDirectories: new Set(),
      hasUrlState: false
    };
  }
  const view: NavigationProjection["view"] = payload.start.picture === "world"
    ? "world"
    : payload.start.picture === "center"
      ? "sources"
      : "map";
  const perspective: NavigationProjection["perspective"] = payload.start.picture === "room"
    ? "3d"
    : payload.start.picture === "cards"
      ? "2d"
      : payload.look?.picture === "room"
        ? "3d"
        : payload.look?.picture === "cards"
          ? "2d"
          : null;
  const spatialLayout: NavigationProjection["spatialLayout"] = payload.start.picture === "room"
    ? payload.start.arranged ?? null
    : payload.look?.room ?? null;
  const parsedSubject = payload.ask.subject ? parseAddress(payload.ask.subject) : null;
  const nodeId = parsedSubject?.ok && parsedSubject.value.kind === "file" ? parsedSubject.value.path : null;
  const openDirectories = new Set<string>();
  for (const item of payload.ask.held ?? []) {
    const parsed = parseAddress(item);
    if (parsed.ok && parsed.value.kind === "folder") openDirectories.add(parsed.value.path);
  }
  return { view, perspective, spatialLayout, nodeId, openDirectories, hasUrlState: true };
}

const sampleCode = packLink({ ask: { subject: "src/a.ts" }, start: { picture: "room", arranged: "flow" } });

describe("readPlainAddress plain-address navigation table", () => {
  const cases: Array<{
    label: string;
    search: string;
    hash?: string;
    expected: Partial<NavigationProjection>;
  }> = [
    { label: "empty address", search: "", expected: { hasUrlState: false } },
    { label: "foreign query params only", search: "?csf=1&web=1&utm_source=teams", expected: { hasUrlState: false } },
    { label: "plain section anchor fragment", search: "?csf=1", hash: "#overview", expected: { hasUrlState: false } },
    { label: "bare hash key without equals", search: "", hash: "#dir", expected: { hasUrlState: false } },
    { label: "world view", search: "?view=world", expected: { view: "world", perspective: null, spatialLayout: null } },
    { label: "sources view", search: "?view=sources", expected: { view: "sources", perspective: null, spatialLayout: null } },
    { label: "sources view retaining 3d mode", search: "?view=sources&mode=3d", expected: { view: "sources", perspective: "3d", spatialLayout: null } },
    { label: "sources view retaining 2d mode", search: "?view=sources&mode=2d", expected: { view: "sources", perspective: "2d", spatialLayout: null } },
    { label: "world view retaining 3d mode", search: "?view=world&mode=3d", expected: { view: "world", perspective: "3d", spatialLayout: null } },
    { label: "local view default", search: "?view=local", expected: { view: "map", perspective: "2d", spatialLayout: null } },
    { label: "unknown view falls back to local map", search: "?view=unexpected", expected: { view: "map", perspective: "2d", spatialLayout: null } },
    { label: "local 3d without layout keeps room arrangement unsaid", search: "?view=local&mode=3d", expected: { view: "map", perspective: "3d", spatialLayout: null } },
    { label: "local 3d with explicit flow layout", search: "?view=local&mode=3d&layout=flow", expected: { view: "map", perspective: "3d", spatialLayout: "flow" } },
    { label: "local 3d with explicit structure layout", search: "?view=local&mode=3d&layout=structure", expected: { view: "map", perspective: "3d", spatialLayout: "structure" } },
    { label: "local 3d with nonsense layout normalizes to flow", search: "?view=local&mode=3d&layout=nonsense", expected: { view: "map", perspective: "3d", spatialLayout: "flow" } },
    { label: "local 2d with explicit room layout structure", search: "?view=local&layout=structure", expected: { view: "map", perspective: "2d", spatialLayout: "structure" } },
    { label: "local 2d with nonsense mode normalizes to cards", search: "?view=local&mode=nonsense", expected: { view: "map", perspective: "2d", spatialLayout: null } },
    { label: "local 3d with node uses flow", search: "?view=local&mode=3d&node=src/a.ts", expected: { view: "map", perspective: "3d", spatialLayout: "flow", nodeId: "src/a.ts" } },
    { label: "local 3d with dir uses flow", search: "?view=local&mode=3d&dir=src", expected: { view: "map", perspective: "3d", spatialLayout: "flow", openDirectories: new Set(["src"]) } },
    { label: "local 3d with node and explicit structure overrides flow", search: "?view=local&mode=3d&node=src/a.ts&layout=structure", expected: { view: "map", perspective: "3d", spatialLayout: "structure", nodeId: "src/a.ts" } },
    { label: "local 2d with file node", search: "?view=local&node=src/a.ts", expected: { view: "map", perspective: "2d", spatialLayout: null, nodeId: "src/a.ts" } },
    { label: "bare node without view", search: "?node=src/a.ts", expected: { view: "map", perspective: "2d", spatialLayout: null, nodeId: "src/a.ts" } },
    { label: "node with spaces and ampersand", search: "?view=local&node=src%2Fa+%26+b.ts", expected: { view: "map", perspective: "2d", spatialLayout: null, nodeId: "src/a & b.ts" } },
    { label: "folder with trailing slash", search: "?view=local&dir=src%2F", expected: { view: "map", perspective: "2d", spatialLayout: null, openDirectories: new Set(["src"]) } },
    { label: "folder with multiple trailing slashes", search: "?view=local&dir=src///", expected: { view: "map", perspective: "2d", spatialLayout: null, openDirectories: new Set(["src"]) } },
    { label: "empty dir opens scan root", search: "?dir=", expected: { view: "map", perspective: "2d", spatialLayout: null, openDirectories: new Set([""]) } },
    { label: "combined node and dir in 2d", search: "?view=local&node=src/a.ts&dir=Portal%2FServices", expected: { view: "map", perspective: "2d", spatialLayout: null, nodeId: "src/a.ts", openDirectories: new Set(["Portal/Services"]) } },
    { label: "combined node and dir in 3d", search: "?view=local&mode=3d&node=src/a.ts&dir=Portal%2FServices", expected: { view: "map", perspective: "3d", spatialLayout: "flow", nodeId: "src/a.ts", openDirectories: new Set(["Portal/Services"]) } },
    { label: "hash fallback with node and 3d mode", search: "", hash: "#view=local&node=src/b.ts&mode=3d", expected: { view: "map", perspective: "3d", spatialLayout: "flow", nodeId: "src/b.ts" } },
    { label: "hash fallback with #? prefix and foreign search params", search: "?csf=1&web=1", hash: "#?view=local&mode=3d&dir=src", expected: { view: "map", perspective: "3d", spatialLayout: "flow", openDirectories: new Set(["src"]) } },
    { label: "hash fallback with empty dir=", search: "", hash: "#dir=", expected: { view: "map", perspective: "2d", spatialLayout: null, openDirectories: new Set([""]) } },
    { label: "empty s= falls back passively to hash plain params", search: "?s=", hash: "#view=local&node=src/b.ts&mode=3d", expected: { view: "map", perspective: "3d", spatialLayout: "flow", nodeId: "src/b.ts" } },
    { label: "query view=world beats hash compressed snapshot", search: "?view=world", hash: `#s=${sampleCode}`, expected: { view: "world", perspective: null, spatialLayout: null } },
    { label: "query node beats hash node", search: "?view=local&node=src/from-query.ts", hash: "#view=local&node=src/from-hash.ts", expected: { view: "map", perspective: "2d", spatialLayout: null, nodeId: "src/from-query.ts" } }
  ];

  for (const testCase of cases) {
    it(`reads: ${testCase.label}`, () => {
      const payload = readPlainAddress(testCase.search, testCase.hash ?? "");
      const projected = projectPayload(payload);
      const expected: NavigationProjection = {
        view: "map",
        perspective: null,
        spatialLayout: null,
        nodeId: null,
        openDirectories: new Set(),
        hasUrlState: true,
        ...testCase.expected
      };
      expect(projected).toEqual(expected);

      // Every non-null Format 4 payload returned by readPlainAddress must pack and read back cleanly.
      if (payload !== null) {
        const { v: _v, ...rest } = payload;
        const roundTripped = readLinkText(packLink(rest));
        expect(roundTripped).toEqual({ ok: true, payload, droppedSettings: [] });
      }
    });
  }

  it("returns null when a non-empty packed link parameter `s` takes precedence", () => {
    expect(readPlainAddress(`?s=${sampleCode}&view=world&mode=2d&node=elsewhere.ts`)).toBeNull();
    expect(readPlainAddress("", `#s=${sampleCode}`)).toBeNull();
    expect(readPlainAddress(new URLSearchParams(`s=${sampleCode}&view=local&node=src/a.ts`))).toBeNull();
  });
});

describe("readPlainAddress format-4 structure and strictness", () => {
  it("accepts URLSearchParams directly and produces canonical Format 4 payloads", () => {
    expect(readPlainAddress(new URLSearchParams("view=local&node=src/Orders.cs"))).toEqual({
      v: 4,
      ask: { subject: "src/Orders.cs" },
      start: { picture: "cards" }
    });
    expect(readPlainAddress(new URLSearchParams("view=local&dir=src/"))).toEqual({
      v: 4,
      ask: { held: ["src/"] },
      start: { picture: "cards" }
    });
    expect(readPlainAddress(new URLSearchParams("view=local&dir="))).toEqual({
      v: 4,
      ask: { held: ["."] },
      start: { picture: "cards" }
    });
    expect(readPlainAddress(new URLSearchParams("view=local&dir=."))).toEqual({
      v: 4,
      ask: { held: ["."] },
      start: { picture: "cards" }
    });
    expect(readPlainAddress(new URLSearchParams("view=world"))).toEqual({
      v: 4,
      ask: {},
      start: { picture: "world" }
    });
    expect(readPlainAddress(new URLSearchParams("view=sources"))).toEqual({
      v: 4,
      ask: {},
      start: { picture: "center" }
    });
    expect(readPlainAddress(new URLSearchParams("view=sources&mode=3d"))).toEqual({
      v: 4,
      ask: {},
      start: { picture: "center" },
      look: { picture: "room" }
    });
    expect(readPlainAddress(new URLSearchParams("view=local&layout=structure"))).toEqual({
      v: 4,
      ask: {},
      start: { picture: "cards" },
      look: { room: "structure" }
    });
  });

  it("refuses non-file node values and invalid paths without guessing", () => {
    const badNodes = [
      "src/a.ts#Post",
      "src/",
      ".",
      "system:portal",
      "internals:src/a.ts",
      "../outside.ts",
      "/etc/passwd",
      "src\\a.ts",
      "src/a\nb.ts",
      ""
    ];
    for (const bad of badNodes) {
      const params = new URLSearchParams();
      params.set("view", "local");
      params.set("node", bad);
      const payload = readPlainAddress(params);
      expect(payload, JSON.stringify(bad)).toEqual({
        v: 4,
        ask: {},
        start: { picture: "cards" }
      });
    }

    const badDirs = [
      "/etc",
      "/",
      "../outside",
      "src\\sub",
      "src/a.ts#Row",
      "src/a\nb"
    ];
    for (const bad of badDirs) {
      const params = new URLSearchParams();
      params.set("view", "local");
      params.set("dir", bad);
      const payload = readPlainAddress(params);
      expect(payload, JSON.stringify(bad)).toEqual({
        v: 4,
        ask: {},
        start: { picture: "cards" }
      });
    }
  });
});

describe("writePlainAddress", () => {
  it("writes the short address for files, folders, and the scan root and round-trips through readPlainAddress and resolveLink", () => {
    expect(writePlainAddress({ file: "src/Orders.cs" }, "cards")).toBe("?view=local&mode=2d&node=src%2FOrders.cs");
    expect(writePlainAddress({ file: "src/Orders.cs" }, "room")).toBe("?view=local&mode=3d&node=src%2FOrders.cs");
    expect(writePlainAddress({ folder: "src/app" }, "cards")).toBe("?view=local&mode=2d&dir=src%2Fapp");
    expect(writePlainAddress({ folder: "src/app/" }, "room")).toBe("?view=local&mode=3d&dir=src%2Fapp");
    expect(writePlainAddress({ folder: "" }, "cards")).toBe("?view=local&mode=2d&dir=");
    expect(writePlainAddress({ folder: "." }, "room")).toBe("?view=local&mode=3d&dir=");

    // Special characters in file and folder paths survive round-trip cleanly into resolveLink.
    const trickyFile = "src/C#/it's -> ok & 100%.ts";
    const fileQuery = writePlainAddress({ file: trickyFile }, "cards");
    const filePayload = readPlainAddress(fileQuery);
    expect(filePayload).not.toBeNull();
    const resolvedFile = resolveLink(filePayload!, {
      scan: { files: { [trickyFile]: { codePath: trickyFile, symbols: [] } } }
    });
    expect(resolvedFile.notFound).toEqual([]);
    expect(resolvedFile.state.subject).toEqual({ kind: "file", path: trickyFile });
    expect(resolvedFile.state.held).toEqual([]);

    const trickyFolder = "packages/C#";
    const folderQuery = writePlainAddress({ folder: trickyFolder }, "room");
    const folderPayload = readPlainAddress(folderQuery);
    expect(folderPayload).not.toBeNull();
    const resolvedFolder = resolveLink(folderPayload!, {
      scan: { files: { "packages/C#/Program.cs": { codePath: "packages/C#/Program.cs", symbols: [] } } }
    });
    expect(resolvedFolder.notFound).toEqual([]);
    expect(resolvedFolder.state.held).toEqual([{ kind: "folder", path: trickyFolder }]);
    expect(resolvedFolder.state.start).toEqual({ picture: "room", arranged: "flow" });
  });
});

describe("localMapHref", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps foreign host parameters and active 3D picture while replacing prior map state", () => {
    const packed = packLink({ ask: {}, start: { picture: "world" }, look: { picture: "room" } });
    vi.stubGlobal("window", { location: new URL(`https://example.invalid/map/?csf=1&from=host&dir=old&s=${packed}`) });
    expect(localMapHref("src/a & b.ts")).toBe("/map/?csf=1&from=host&view=local&node=src%2Fa+%26+b.ts&mode=3d");
  });
});
