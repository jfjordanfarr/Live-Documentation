# `packages/engine/src/live-docs/adapters/csharp.serviceContracts.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/csharp.serviceContracts.test.ts`
- File Bytes: 39469
- Generated At: 2026-12-08T20:42:21.310Z

## Authored
### Purpose
Holds the C# reader to the rule that joins a generated SOAP proxy to the service it was made from: a WCF service reference's contract or an ASMX proxy's binding, matched by the contract's name in its namespace to the one file that declares it. Written on 2026-12-04 for the owner's own boundary, a Web API 2 gateway calling WCF services through generated proxies ([the day's record, turn 1](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
Each case is shaped on code read by hand in [the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md): WebsitePanel's ASMX proxies and services (two services of one namespace that must not cross), eShopModernizing's two copies of one WCF service (joined to neither, and said), a WCF client of an ASMX service from Microsoft's WCF samples, mojoPortal's handlers that carry the ASMX template's attributes and serve nothing. The tests sit apart from `csharp.test.ts` so that other work on the C# reader the same day does not meet them in one file.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A generated SOAP proxy joined to the service it was made from, by the contract's name in its namespace: the rule in
three sentences of the probe of 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
service-proxies/README.md). The cases are shaped on what was read by hand there: WebsitePanel's ASMX proxies and
services, eShopModernizing's two copies of one WCF service, and Microsoft's WCF samples.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:os`
- `node:path`
- [`aspnet.aspNetMarkupAdapter`](./aspnet.ts.mdmd.md#symbol-aspnetmarkupadapter)
- [`csharp.ASMX_REASONS`](./csharp.ts.mdmd.md#symbol-asmx_reasons)
- [`csharp.SERVICE_CONTRACT_REASONS`](./csharp.ts.mdmd.md#symbol-service_contract_reasons)
- [`csharp.csharpAdapter`](./csharp.ts.mdmd.md#symbol-csharpadapter)
- [`coreTypes.ResolvedSymbolLocation`](../coreTypes.ts.mdmd.md#symbol-resolvedsymbollocation) (type-only)
- `vitest` - `afterEach`, `beforeEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
