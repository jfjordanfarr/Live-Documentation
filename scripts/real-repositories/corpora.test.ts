import { readCorpusList } from "./corpora";
import committed from "./corpora.json";

/** A list that keeps every rule, to break one rule at a time. */
function goodList(): { limits: Record<string, unknown>; corpora: Array<Record<string, unknown>>; [key: string]: unknown } {
  return {
    limits: { residentMegabytes: 8192, heapMegabytes: 2048, ceilingSeconds: 1800 },
    corpora: [
      {
        name: "first",
        url: "https://example.org/first",
        commit: "0123456789abcdef0123456789abcdef01234567",
        licence: "MIT, in LICENSE",
        standsFor: "PowerShell"
      }
    ]
  };
}

function problemsOf(input: unknown): string[] {
  const reading = readCorpusList(input);
  return reading.ok ? [] : reading.problems;
}

describe("the pinned list", () => {
  it("as committed keeps every rule, each corpus at a full commit", () => {
    const reading = readCorpusList(committed);
    expect(reading.ok ? [] : reading.problems).toEqual([]);
    if (!reading.ok) return;
    expect(reading.list.corpora.map((corpus) => corpus.name)).toEqual(["dbatools", "azurestack-tools", "al-go", "tsqlt", "dnn-platform", "mojoportal", "utplsql", "bugnet", "appleseed", "subtext",
      "websitepanel-trunk", "websitepanel-svn", "news-articles", "eshop-modernizing", "blogengine", "lazywinadmin-powershell", "bitwarden-sql",
      "bitwarden-whole", "wcf-samples", "websitepanel-branches"]);
    for (const corpus of reading.list.corpora) {
      expect(corpus.commit).toMatch(/^[0-9a-f]{40}$/u);
    }
  });

  it("is read back as given when it keeps every rule", () => {
    const reading = readCorpusList({ ...goodList(), about: "a note" });
    expect(reading).toEqual({ ok: true, list: { ...goodList(), about: "a note" } });
  });

  it.each([
    ["a short commit", { commit: "067b215b" }, "corpora[0].commit"],
    ["a branch for a commit", { commit: "development" }, "corpora[0].commit"],
    ["an upper-case commit", { commit: "0123456789ABCDEF0123456789ABCDEF01234567" }, "corpora[0].commit"],
    ["an address that is not https", { url: "http://example.org/first" }, "not an https:// address"],
    ["an address with a user", { url: "https://someone:secret@example.org/first" }, "names a user or a password"],
    ["an address with a query", { url: "https://example.org/first?token=1" }, "has a query or a fragment"],
    ["a name with a capital", { name: "First" }, "corpora[0].name"],
    ["a name with a slash", { name: "a/b" }, "corpora[0].name"],
    ["an empty licence", { licence: " " }, "corpora[0].licence: missing or empty"],
    ["no account of what it stands for", { standsFor: undefined }, "corpora[0].standsFor: missing or empty"],
    ["a folder that climbs out", { path: "src/../.." }, "corpora[0].path"],
    ["a folder with a backslash", { path: "src\\lib" }, "has a backslash"],
    ["an absolute folder", { path: "/etc" }, "not a relative folder"],
    ["a misspelt field", { lisence: "MIT" }, "\"lisence\" is not a field the list knows"]
  ])("refuses %s, naming the field", (_label, change, expected) => {
    const list = goodList();
    list.corpora[0] = { ...list.corpora[0], ...change };
    for (const [key, value] of Object.entries(change)) {
      if (value === undefined) delete list.corpora[0][key];
    }
    const problems = problemsOf(list);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join("\n")).toContain(expected);
  });

  it("refuses a name used twice, and a name in capitals, which could share a folder on Windows with one that is not", () => {
    const list = goodList();
    list.corpora.push({ ...list.corpora[0], name: "first", url: "https://example.org/other" });
    expect(problemsOf(list)).toEqual(["corpora[1].name: \"first\" is already the name of an earlier corpus"]);
    list.corpora[1].name = "FIRST";
    expect(problemsOf(list)).toEqual(["corpora[1].name: not lower-case letters, digits and hyphens, beginning with a letter or digit"]);
  });

  it("refuses the same address, commit and folder twice", () => {
    const list = goodList();
    list.corpora.push({ ...list.corpora[0], name: "second", url: "https://EXAMPLE.org/first" });
    expect(problemsOf(list)).toEqual(["corpora[1]: the same address, commit and folder as an earlier corpus"]);
  });

  it("refuses limits that are not whole numbers above zero, or a heap larger than the machine", () => {
    const list = goodList();
    list.limits = { residentMegabytes: 1024, heapMegabytes: 2048, ceilingSeconds: 0.5 };
    expect(problemsOf(list)).toEqual([
      "limits.ceilingSeconds: not a whole number above zero",
      "limits.heapMegabytes: larger than the machine's memory, limits.residentMegabytes"
    ]);
  });

  it("names every problem at once, not only the first", () => {
    const list = goodList();
    list.corpora[0] = { ...list.corpora[0], commit: "abc", url: "ftp://example.org" };
    list.extra = true;
    const problems = problemsOf(list);
    expect(problems).toHaveLength(3);
  });

  it("refuses an empty list, and a list that is not an object", () => {
    expect(problemsOf({ ...goodList(), corpora: [] })).toEqual(["corpora: not a list of at least one corpus"]);
    expect(problemsOf([goodList()])).toEqual(["the list is not a JSON object"]);
  });
});
