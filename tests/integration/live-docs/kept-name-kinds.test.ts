/**
 * The words a kept name's line gives for the kind of opening it names are one list, though two packages read them: the
 * engine's graph from the Live Docs and the stored form's graph from its own encoding, which does not depend on the
 * engine. Since 2026-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`).
 */
import { describe, expect, it } from "vitest";

import { KEPT_NAME_KINDS as ENGINE } from "@live-documentation/engine/live-docs/openings";
import { KEPT_NAME_KINDS as STORED } from "@live-documentation/stored-form";

describe("the kinds a kept name may say", () => {
  it("are the same words in the engine and in the stored form", () => {
    expect([...STORED].sort()).toEqual([...ENGINE].sort());
  });
});
