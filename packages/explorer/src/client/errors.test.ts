/** What the page says of an error that nobody caught: a fault stops the Explorer, and a notice about sizes does not. */
import { afterEach, expect, it, vi } from "vitest";

import { attachGlobalErrorHandler } from "./errors";

afterEach(() => vi.unstubAllGlobals());

it("tells a fault as one that stopped the Explorer, and not the browser's notice about sizes", () => {
  let hear = (_: { error?: unknown; message?: string }): void => {};
  const page = { addEventListener: (_: string, listener: typeof hear) => { hear = listener; } } as { __liveDocsExplorerError?: unknown };
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", { getElementById: () => null });
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  attachGlobalErrorHandler();

  hear({ message: "ResizeObserver loop completed with undelivered notifications." });
  expect(page.__liveDocsExplorerError).toBeUndefined();
  expect(said).not.toHaveBeenCalled();

  const fault = new Error("no such file");
  hear({ error: fault, message: "no such file" });
  expect(page.__liveDocsExplorerError).toBe(fault);
});
