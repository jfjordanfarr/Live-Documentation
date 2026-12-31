/** Which package a name in the code is of, in the languages whose manifests are read. */
import { describe, expect, it } from "vitest";

import { askedFor, packageFinder, packageIn } from "./packageNames";

describe("which package a name in the code is of", () => {
  const find = packageFinder(["lodash", "@x/kit", "serde_json", "regex-automata", "Newtonsoft.Json", "github.com/go-kit/kit", "go.opentelemetry.io/otel", "go.opentelemetry.io/otel/sdk", "org.junit.jupiter:junit-jupiter", "org.jmh:core", "org.jmh:more"]);
  it("is the longest that fits, whatever parts the names of its language are parted by", () => {
    for (const [label, name] of [["lodash", "lodash"], ["lodash/fp", "lodash"], ["@x/kit/deep/in", "@x/kit"], ["serde_json::Value", "serde_json"], ["regex_automata", "regex-automata"], ["Newtonsoft.Json.Linq", "Newtonsoft.Json"], ["github.com/go-kit/kit/log", "github.com/go-kit/kit"], ["go.opentelemetry.io/otel/sdk/trace", "go.opentelemetry.io/otel/sdk"], ["go.opentelemetry.io/otel/attribute", "go.opentelemetry.io/otel"], ["org.junit.jupiter.api.Test", "org.junit.jupiter:junit-jupiter"]] as const) expect(find(label), label).toBe(name);
  });
  it("is none where a name only begins alike, or where a group has two", () => { for (const label of ["lodash-es", "@x/kitchen", "@x", "./lodash", "../lodash", "Newtonsoft", "org.jmh.annotations.Benchmark", "go.opentelemetry.io/contrib"]) expect(find(label), label).toBeUndefined(); });
});

describe("what manifests ask for", () => {
  it("is told by name, with every version that is written, within the folder that is asked about", () => {
    const files = [["package.json", { manifest: true, labels: ["web@^1", "@x/kit@2", "bare"] }], ["apps/one/package.json", { manifest: true, labels: ["web@^2", "alias@npm:real@3"] }], ["apps/one/a.ts", { manifest: false, labels: ["web"] }]] as const;
    expect([...askedFor(files)]).toEqual([["web", "^1, ^2"], ["@x/kit", "2"], ["bare", ""], ["alias", "npm:real@3"]]); expect([...askedFor(files, "apps/one")]).toEqual([["web", "^2"], ["alias", "npm:real@3"]]); expect(askedFor(files, "apps/on").size).toBe(0); expect(packageIn("@x/kit")).toEqual({ name: "@x/kit", version: "" });
  });
});
