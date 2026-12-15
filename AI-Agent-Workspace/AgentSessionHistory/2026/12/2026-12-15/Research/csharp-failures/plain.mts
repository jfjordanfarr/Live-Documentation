// Read the five C# suites as ordinary tests in memory for an independent diagnostic run.
import base from "../../../../../../../vitest.config.ts";
export default {
  ...base,
  plugins: [
    {
      name: "show-known-failures",
      enforce: "pre",
      transform(code, id) {
        if (/(?:csharp(?:\.serviceContracts)?|procedures(?:-review(?:-2)?)?)\.test\.ts$/.test(id)) {
          return code.replaceAll(/\bit\.fails\b/g, "it");
        }
      },
    },
  ],
  test: {
    ...base.test,
    projects: undefined,
    maxWorkers: 1,
    testTimeout: 120_000,
    hookTimeout: 180_000,
    include: [
      "packages/engine/src/live-docs/adapters/csharp.test.ts",
      "packages/engine/src/live-docs/adapters/csharp.serviceContracts.test.ts",
      "tests/integration/live-docs/procedures.test.ts",
      "tests/integration/live-docs/procedures-review.test.ts",
      "tests/integration/live-docs/procedures-review-2.test.ts",
    ],
  },
};
