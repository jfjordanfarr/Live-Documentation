import { describe, expect, it } from "vitest";

import { wholeOf } from "./keyboard";

const cut = (textContent: string, whole?: string): Parameters<typeof wholeOf>[1] extends Iterable<infer Each> ? Each : never => ({ textContent, dataset: whole === undefined ? {} : { whole } });

describe("copying a name that its card shows only the two ends of", () => {
  it("copies it whole", () => {
    expect(wholeOf("PaymentRepos\u2026ToryTests.cs", [cut("PaymentRepos\u2026ToryTests.cs", "PaymentRepositoryIntegrationToryTests.cs")])).toBe("PaymentRepositoryIntegrationToryTests.cs");
  });

  it("writes each one out where it stands among what else was selected", () => {
    expect(wholeOf("app/a\u2026z.ts\nlib/b\u2026y.ts", [cut("a\u2026z.ts", "a$&z.ts"), cut("b\u2026y.ts", "b-and-y.ts"), cut("c\u2026x.ts", "c-and-x.ts")])).toBe("app/a$&z.ts\nlib/b-and-y.ts");
  });

  it("leaves alone what is shown whole, and a part of a cut name", () => {
    expect(wholeOf("main.ts", [cut("main.ts", "main.ts")])).toBe("main.ts");
    expect(wholeOf("a\u2026", [cut("a\u2026z.ts", "a-and-z.ts")])).toBe("a\u2026");
    expect(wholeOf("more\u2026", [cut("more\u2026")])).toBe("more\u2026");
  });
});
