/** Use the same verified builds, browser options and server as the full suite. */
import { resolve } from "node:path";
const suite = require(resolve("tests/e2e/playwright.config.ts")).default;
export default {
  ...suite,
  globalSetup: ["served-build", "renderer-report"].map(name => resolve("tests/e2e/", name + ".ts")),
  testDir: __dirname
};
