/** Which package a name in the code is of, in the languages whose manifests are read. */
import { describe, expect, it } from "vitest";

import { askedFor, packageFinder, packageIn, PackagesUnder, type Named } from "./packageNames";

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

describe("what each building stands on", () => {
  const asks = (...labels: string[]): Named => ({ manifest: true, labels }), names = (...labels: string[]): Named => ({ manifest: false, labels }), houseOf = (path: string): string | undefined => path.startsWith("src/") ? "library" : path.startsWith("tests/") ? "tests" : path.startsWith("else/") ? undefined : "workshop";
  const seen = (all: PackagesUnder<string>, house: string): unknown[] => [...all.under(house)].map(([name, { label, manifest, users }]) => [name, label, manifest, users]);
  it("is what its own files name, though the manifest lies in another, and what nobody names stays with the manifest", () => {
    const all = new PackagesUnder(houseOf); all.turn([["setup.cfg", asks("urllib3@>=1.26", "idna", "ruff")], ["src/api.py", names("urllib3.util", "os")], ["src/more.py", names("urllib3", "idna")], ["tests/a.py", names("idna.core")], ["else/b.py", names("ruff")]]);
    expect(seen(all, "library")).toEqual([["urllib3", "urllib3@>=1.26", "setup.cfg", ["src/api.py", "src/more.py"]], ["idna", "idna", "setup.cfg", ["src/more.py"]]]); expect(seen(all, "tests")).toEqual([["idna", "idna", "setup.cfg", ["tests/a.py"]]]); expect(seen(all, "workshop")).toEqual([["ruff", "ruff", "setup.cfg", []]]);
  });
  it("takes a name by the nearest manifest above the file that asks for it", () => {
    const all = new PackagesUnder(houseOf); all.turn([["package.json", asks("web@^1", "kit@1")], ["src/package.json", asks("web@^2")], ["src/a.ts", names("web/part", "kit")], ["tests/b.ts", names("web")]]);
    expect(seen(all, "library")).toEqual([["web", "web@^2", "src/package.json", ["src/a.ts"]], ["kit", "kit@1", "package.json", ["src/a.ts"]]].sort((a, b) => a[2] < b[2] ? -1 : 1)); expect(seen(all, "tests")).toEqual([["web", "web@^1", "package.json", ["tests/b.ts"]]]);
  });
  it("goes on from day to day: a file that is gone uses nothing, and a manifest that changes is read again for all", () => {
    const all = new PackagesUnder(houseOf); all.turn([["package.json", asks("web@1")], ["src/a.ts", names("web", "tool")]]); all.turn([["package.json", asks("web@2", "tool@1")]]); expect(seen(all, "library")).toEqual([["web", "web@2", "package.json", ["src/a.ts"]], ["tool", "tool@1", "package.json", ["src/a.ts"]]]); expect(all.under("workshop").size).toBe(0);
    all.turn([["src/a.ts", null]]); expect(all.under("library").size).toBe(0); expect([...all.under("workshop").keys()]).toEqual(["web", "tool"]); all.turn([["package.json", null]]); expect(all.now().size).toBe(0);
  });
});
