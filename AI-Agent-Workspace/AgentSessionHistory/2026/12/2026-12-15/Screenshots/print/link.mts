/** Pin the printable five-file estate without changing the application's runtime. */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  pathToFileURL(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts")).href
);
const s = compressSnapshot({
  ...DEFAULT_SNAPSHOT,
  selectedNodeId: "Portal/Services/GatewayClient.cs",
  descriptions: false,
});
function link(name: string, code: string, title: string) {
  const href = "Estate.html?s=" + code;
  writeFileSync(
    "dist/Print/" + name + ".html",
    '﻿<!doctype html><html lang="en"><meta charset="utf-8"><title>' +
      title +
      '</title><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=' +
      href +
      '"><a href="' +
      href +
      '">' +
      title +
      "</a></html>",
  );
}
link("Isolate", s, "Print GatewayClient.cs");
link(
  "Post",
  compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "world",
    spatialLayout: "flow",
    worldMap: { pinned: { kind: "road", id: "portal>gateway:POST api/payments:contract" } },
  }),
  "Follow POST api/payments",
);
