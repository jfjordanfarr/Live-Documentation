/** C as it is written round macros: what each of them writes that the grammar cannot know is no reason to lose the lines round it. */
import { describe, expect, it } from "vitest";

import { NODE_GRAMMAR_HOST } from "../../tooling/nodeGrammars";
import { withoutCommentsInMacros } from "./c.macros";
import { readC } from "./c.readable";
import { setGrammarHost } from "./treeSitter";

setGrammarHost(NODE_GRAMMAR_HOST);
/** The functions found, as they are written, and the lines nobody read. */
const read = (text: string): Promise<{ value: string[]; unread: unknown[] }> => readC(text, false, (root) => root.descendantsOfType("function_declarator").map((node) => node!.childForFieldName("declarator")!.text));

describe("a C file full of macros", () => {
  const AFTER = "\nint after(void) { return 1; }\n";
  it.each([
    ["a type among what is given to a call", "void f(va_list list) { char *name = va_arg(list, const char *); int n = va_arg(list, int); }", ["f"]],
    ["a type that a macro makes", "static khash_t(s2i) *names;\nvoid f(void) { khash_t(s2i) *own = names; }", ["f"]],
    ["a string that a macro stands for", "void f(long n) { printf(\"at \" PRId64 \" of \" NAME \" files\\n\", n); }", ["f"]],
    ["a word of the system before a pointer to a function", "typedef int (WINAPI *paint_t)(int, int);", []],
    ["a word behind a name", "void f(void) { int total HTS_UNUSED = 0; }", ["f"]],
    ["a word before a name", "void* __RPC_USER take(size_t size) { return 0; }\nstatic kh_inline int hash(int key) { return key; }", ["take", "hash"]],
    ["a macro that ends by itself", "KHASH_MAP_INIT_STR(names, int)\nvoid f(void) { }", ["f"]],
    ["a comment in the middle of a macro", "#define FIELDS \\\n  /* public */ \\\n  void* data; \\\n  /* read-only */ \\\n  int type;\nvoid f(void) { }", ["f"]]
  ])("loses nothing to %s", async (_what, text, names) => { const { value, unread } = await read(text + AFTER); expect(unread).toEqual([]); expect(value.filter((name) => /^\w+$/u.test(name))).toEqual([...names, "after"]); });
  it("leaves the types of a declaration beside it, which stand there by themselves", async () => {
    const text = "int api_open(const char *, struct api_ctx **);\nstatic inline unsigned char *api_next(va_list ap) { return va_arg(ap, unsigned char *); }\nunsigned char *api_read(const char *,\n  unsigned long *, void *);\n";
    const { value, unread } = await readC(text, false, (root) => root.descendantsOfType("parameter_list").map((node) => node!.text.replace(/\s+/gu, " ")));
    expect(unread).toEqual([]); expect(value).toEqual(["(const char *, struct api_ctx **)", "(va_list ap)", "(const char *, unsigned long *, void *)"]);
  });
  it("takes no longer than a moment for a very long word beside what it cannot read", async () => {
    const long = `const char *data = "${"ab12".repeat(15_000)}";\n`, begun = performance.now();
    await read(`${long}void f(void) { int total HTS_UNUSED = 0; }\n${long}`); expect(performance.now() - begun).toBeLessThan(5000);
  });
  it("leaves every place in a macro where it was, and a text that looks like a comment alone", () => {
    const text = "#define A \\\n  /* one */ x \\\n  \"/* two */\"\nint b; /* three */\n", made = withoutCommentsInMacros(text); expect(made).toHaveLength(text.length); expect(made).toBe("#define A \\\n            x \\\n  \"/* two */\"\nint b; /* three */\n");
  });
});
