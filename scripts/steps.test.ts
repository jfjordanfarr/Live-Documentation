import { describe, expect, it, vi } from "vitest";

import { runParallelSteps, runStep, runStepAsync } from "./steps.mjs";

/** A step that runs one line of JavaScript in a child node. */
const node = (script: string): [string, string[]] => [process.execPath, ["-e", script]];

/** Everything the runner prints while the capture stands. */
function capturePrinted(): { printed: () => string; restore: () => void } {
  const parts: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    parts.push(`${args.join(" ")}\n`);
  });
  const write = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: string | Uint8Array) => {
    parts.push(chunk.toString());
    return true;
  }) as typeof process.stdout.write);
  return {
    printed: () => parts.join(""),
    restore: () => {
      log.mockRestore();
      write.mockRestore();
    }
  };
}

describe("runStep", () => {
  it("returns when the command exits clean and throws its label and exit code otherwise", () => {
    const capture = capturePrinted();
    try {
      expect(() => runStep("clean", ...node("process.exit(0)"))).not.toThrow();
      expect(() => runStep("broken", ...node("process.exit(2)"))).toThrow("broken failed with exit code 2");
    } finally {
      capture.restore();
    }
    expect(capture.printed()).toContain("=== clean ===");
  });
});

describe("runStepAsync and runParallelSteps", () => {
  it("buffers each async step's output cleanly and surfaces every failing step in parallel", async () => {
    const capture = capturePrinted();
    try {
      await expect(runStepAsync("async-ok", ...node("process.stdout.write('hello\\n')"))).resolves.toBeUndefined();
      await expect(
        runParallelSteps([
          () => runStepAsync("ok-a", ...node("process.exit(0)")),
          () => runStepAsync("bad-b", ...node("process.exit(3)")),
          () => runStepAsync("bad-c", ...node("process.exit(4)"))
        ], 3)
      ).rejects.toThrow(/bad-b failed with exit code 3[\s\S]*bad-c failed with exit code 4|bad-c failed with exit code 4[\s\S]*bad-b failed with exit code 3/u);
    } finally {
      capture.restore();
    }
    expect(capture.printed()).toContain("=== async-ok (");
    expect(capture.printed()).toContain("hello\n");
  });
});
