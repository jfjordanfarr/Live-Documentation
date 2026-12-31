/** What is done to a C or C++ text that the grammar cannot read as it stands, each case taken from a public project. */
import { describe, expect, it } from "vitest";

import { readC } from "./c.readable";
import { unreadLines } from "./treeSitter";

const kinds = async (text: string, cpp = false): Promise<{ kinds: string[]; unread: number[] }> => {
  const { value, unread } = await readC(text, cpp, (root) => { const found: string[] = []; const visit = (node: typeof root): void => { if (/^(?:function_definition|class_specifier|struct_specifier|declaration|field_declaration)$/u.test(node.type)) found.push(`${node.startPosition.row + 1} ${node.type}`); node.namedChildren.forEach(visit); }; visit(root); expect(unreadLines(root)).toBeDefined(); return found; });
  return { kinds: value, unread: unread.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, i) => from + i)) };
};
const lines = (...text: string[]): string => `${text.join("\n")}\n`;

describe("a C text made readable", () => {
  it("reads a brace that two branches both open in one of them, and the same one everywhere in the file", async () => {
    const read = await kinds(lines("int one(int a) {", "#ifdef FAST", "  if (a > 1) {", "    a = 1;", "#else", "  if (a > 2) {", "#endif", "    a = 3;", "  }", "  return a;", "}", "int two(int a) {", "#ifdef FAST", "  while (a) {", "#else", "  for (;;) {", "#endif", "    a--;", "  }", "  return a;", "}"));
    expect(read.kinds.filter((kind) => kind.includes("function"))).toEqual(["1 function_definition", "12 function_definition"]);
    expect(read.unread).toEqual([6, 16]);
  });

  it("loses no line of a list that has a choice between directives in it, nor of what stands round a whole file", async () => {
    const read = await kinds(lines("#ifdef USE_DICT", "static const char * const names[] = {", "#ifndef NO_DICT", "  \"dict\",", "#endif", "#ifndef NO_FTP", "  \"ftp\",", "#endif", "  0", "};", "int count(void) { return 2; }", "#endif"));
    expect(read).toEqual({ kinds: ["2 declaration", "11 function_definition"], unread: [] });
  });

  it("passes over macros that decorate: before a declaration, after its parameters, between type and name, on a line of their own", async () => {
    expect(await kinds(lines("CURL_EXTERN CURLcode easy_perform(CURL *curl);", "static int push(int a, const char *label)", "  WARN_UNUSED_RESULT;", "HTSLIB_EXPORT", "int hts_open(const char *name);", "int HTS_RESULT_USED parse(const char *text) { return 0; }", "const STACK_OF(X509_NAME) *names;"))).toMatchObject({ unread: [] });
  });

  it("reads a class whose name follows its library's macro as a class, with what stands in it", async () => {
    const read = await kinds(lines("class LEVELDB_EXPORT TableBuilder {", " public:", "  TableBuilder(const TableBuilder&) = delete;", "  TableBuilder& operator=(const TableBuilder&) = delete;", "  void Add(int key) EXCLUSIVE_LOCKS_REQUIRED(mutex_);", " private:", "  int count_ GUARDED_BY(mutex_);", "};"), true);
    expect(read.kinds).toContain("1 class_specifier"); expect(read.unread).toEqual([]);
  });

  it("lets a C file call a thing `new` or `class`, and gives the name back as it is written", async () => {
    const { value, unread } = await readC(lines("struct node { int class; };", "int swap(struct node *new) { new->class = 1; return new->class; }"), false, (root) => { const names: string[] = []; const visit = (node: typeof root): void => { if (/identifier$/u.test(node.type)) names.push(node.text); node.namedChildren.forEach(visit); }; visit(root); return names; });
    expect(unread).toEqual([]); expect(value).toEqual(["node", "class", "swap", "node", "new", "new", "class", "new", "class"]);
  });

  it("reads what one compiler alone knows: `_Atomic(…)`, `__asm { … }`", async () => {
    expect(await kinds(lines("struct client { _Atomic(int) pending; int id; };", "long ftol(float f) {", "  int tmp;", "  __asm {", "    fld f", "    fistp tmp", "  }", "  return tmp;", "}"))).toMatchObject({ unread: [] });
  });

  it("reads a file with Windows' line ends as one without, a line that goes on among them", async () => {
    const text = lines("#define TWICE(a) \\", "  ((a) * 2)", "#ifdef A", "int f(void) { return TWICE(1); }", "#endif", "const char *help = \"one\\n\\", "two\";");
    expect(await kinds(text.replaceAll("\n", "\r\n"))).toEqual(await kinds(text));
  });
});
