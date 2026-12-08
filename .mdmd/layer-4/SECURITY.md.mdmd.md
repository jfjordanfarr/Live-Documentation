# `SECURITY.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `SECURITY.md`
- File Bytes: 6159
- Generated At: 2026-12-08T22:05:34.919Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Live Documentation is built for environments that need offline, auditable tooling, including PCI-DSS scopes and air-gapped networks. This document states the posture and how to check it yourself.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Security Policy` {#symbol-security-policy}
- Type: heading
- Source: [source](../../SECURITY.md#L1)

##### `Security Policy` — Summary
Live Documentation is built for environments that need offline, auditable tooling, including PCI-DSS scopes and air-gapped networks. This document states the posture and how to check it yourself.

#### `No network access` {#symbol-no-network-access}
- Type: heading
- Source: [source](../../SECURITY.md#L5)

##### `No network access` — Summary
The generator, the CLI and the static-site builder open no sockets. They read source files, write markdown, and write a folder of static files. The Explorer page, once served, reads only the site it was loaded from: its own script and styles, its bundled data and its history. Its Content-Security-Policy refuses every other request, whatever a doc, an address or the page's own code asks for. A doc's raw HTML is shown as text, never run. An image written in a doc is shown as a link to the image and is never fetched. The `?data=` parameter must name a path on the page's own site. Every library the page uses, the force graph's included, is bundled into it at build time. A link to a web page written in a doc opens only when someone clicks it.

#### `How to verify` {#symbol-how-to-verify}
- Type: heading
- Source: [source](../../SECURITY.md#L11)

##### `How to verify` — Summary
Search the product code and the page template for network APIs and scripts loaded from elsewhere. The hits should be the Explorer client loading its own data and a comment in the route heuristic that names `fetch`:

#### `Dependencies (heading)` {#symbol-dependencies}
- Type: heading
- Source: [source](../../SECURITY.md#L41)

##### `Dependencies (heading)` — Summary
Production dependencies are kept to a minimum. Everything else is a development dependency.

#### `Reporting a vulnerability` {#symbol-reporting-a-vulnerability}
- Type: heading
- Source: [source](../../SECURITY.md#L66)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
