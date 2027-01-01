/** Which file a C or C++ file is led to behind the headers it names. */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { cAdapter } from "./c";
import { SEVERAL_DEFINE } from "./c.links";
import type { WorkspaceFileIndex } from "./index";

const made: string[] = [];
afterAll(async () => { for (const folder of made) await fs.rm(folder, { recursive: true, force: true }); });

/** Where each file of a small project leads, by the adapter given the whole of it. */
async function links(files: Record<string, string>): Promise<{ to: (file: string) => Promise<Record<string, string[]>>; open: (file: string) => Promise<string[]> }> {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "c-links-")); made.push(workspaceRoot);
  for (const [file, text] of Object.entries(files)) { await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true }); await fs.writeFile(path.join(workspaceRoot, file), text); }
  const fileIndex = new Set(Object.keys(files)) as WorkspaceFileIndex, read = (file: string) => cAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex });
  return { to: async (file) => Object.fromEntries((await read(file))!.dependencies.flatMap(({ resolvedPath, symbols }) => (resolvedPath ? [[resolvedPath, symbols]] : []))), open: async (file) => ((await read(file))!.notices ?? []).filter(({ reason }) => reason === SEVERAL_DEFINE).map(({ subject }) => subject) };
}

describe("a C file behind the headers", () => {
  it("is led to the file that defines what it calls, and to the header further in that declares a type it uses", async () => {
    const { to } = await links({
      "main.c": "#include \"store.h\"\nint main(void) { struct item one = { 1 }; return put(&one); }\n",
      "store.h": "#include \"types.h\"\nint put(struct item *one);\n", "types.h": "struct item { int id; };\n",
      "store.c": "#include \"store.h\"\nint put(struct item *one) { return one->id; }\n"
    });
    expect(await to("main.c")).toEqual({ "store.h": ["put"], "store.c": ["put"], "types.h": ["item"] });
    expect(await to("store.h"), "a prototype is no use").toEqual({ "types.h": ["item"] });
  });

  it("is led to the library that lies beside its own project, where only one place can be meant", async () => {
    const files = { "tool/src/main.c": "#include \"lib/api.h\"\n#include \"config.h\"\nint main(void) { return api_open(); }\n", "lib/lib/api.h": "int api_open(void);\n", "other/config.h": "#define A 1\n" };
    expect(await (await links(files)).to("tool/src/main.c")).toEqual({ "lib/lib/api.h": ["api_open"] });
    expect(await (await links({ ...files, "old/lib/api.h": "int api_open(void);\n" })).to("tool/src/main.c"), "two places, and nothing says which").toEqual({});
    // A library offers what lies in its include folder, and a copy in a vendor folder serves the project that keeps it.
    const api = "int api_open(void);\n", used = async (at: string): Promise<unknown> => (await links({ "tool/src/main.c": files["tool/src/main.c"], [at]: api })).to("tool/src/main.c");
    expect(await used("deep/down/include/lib/api.h")).toEqual({ "deep/down/include/lib/api.h": ["api_open"] }); expect(await used("tool/vendor/include/lib/api.h")).toEqual({ "tool/vendor/include/lib/api.h": ["api_open"] });
    expect(await used("other/vendor/include/lib/api.h"), "somebody else's copy of what may be installed here").toEqual({}); expect(await used("other/lib/api.h"), "a folder of a neighbour that happens to have the same name").toEqual({});
  });

  it("does not take a function's own variable, a file's own function or the C library's for another file's", async () => {
    const { to } = await links({
      "main.c": "#include \"all.h\"\nstatic int check(void) { return 1; }\nint main(void) { int count = 2; return count + check() + (int)strlen(\"a\"); }\n",
      "all.h": "extern int count;\nint check(void);\nint strlen(const char *text);\n", "count.c": "#include \"all.h\"\nint count;\n", "check.c": "#include \"all.h\"\nint check(void) { return 0; }\n", "text.c": "#include \"all.h\"\nint strlen(const char *text) { return 0; }\n"
    });
    expect(Object.keys(await to("main.c"))).toEqual(["all.h"]);
  });

  it("follows what a macro writes to the file that defines it", async () => {
    const { to } = await links({ "a.c": "#include \"assert.h\"\n#include \"check.h\"\nvoid a(int x) { ensure(x); }\n", "check.h": "#define ensure(x) ((x) ? 0 : failed(#x))\nint failed(const char *what);\n", "check.c": "#include \"check.h\"\nint failed(const char *what) { return 1; }\n" });
    expect(await to("a.c")).toEqual({ "check.h": ["ensure"], "check.c": ["failed"] });
  });

  it("follows them alike in a file that calls something `new`, which C allows and C++ does not", async () => {
    const { to } = await links({
      "list.c": "#include \"list.h\"\nstruct node *push(struct node *new) { NOTE(new->id); return new; }\n",
      "list.h": "enum colour { RED, BLUE };\nstruct node { int id; };\n#define NOTE(what) note_down(what)\nvoid note_down(int what);\nstruct node *push(struct node *new);\n",
      "note.c": "#include \"list.h\"\nstatic int shade(int class) { return class == RED; }\nvoid note_down(int what) { shade(what); }\n"
    });
    expect(await to("list.c")).toEqual({ "list.h": ["NOTE", "node", "push"], "note.c": ["note_down"] }); expect(await to("note.c"), "a choice is its enumeration's").toEqual({ "list.h": ["colour", "note_down"] });
  });

  it("means its own folder's where every program keeps one, each system's where each has its own, and none where it cannot tell", async () => {
    const program = (folder: string): Record<string, string> => ({ [`${folder}/main.c`]: "#include \"../shared.h\"\nvoid run(void) { say(\"hi\"); }\n", [`${folder}/say.c`]: "#include \"../shared.h\"\nvoid say(const char *text) { }\n" });
    const { to, open } = await links({
      "shared.h": "void say(const char *text);\nint now(void);\n", ...program("client"), ...program("server"), "tool.c": "#include \"shared.h\"\nvoid tool(void) { say(\"hi\"); now(); }\n",
      "src/unix/time.c": "#include \"../../shared.h\"\nint now(void) { return 1; }\n", "src/win/time.c": "#include \"../../shared.h\"\nint now(void) { return 2; }\n"
    });
    expect(await to("client/main.c")).toEqual({ "shared.h": ["say"], "client/say.c": ["say"] });
    expect(await to("tool.c")).toEqual({ "shared.h": ["now", "say"], "src/unix/time.c": ["now"], "src/win/time.c": ["now"] });
    expect(await open("tool.c")).toEqual(["say"]); expect(await open("client/main.c")).toEqual([]);
  });

  it("finds a class's methods and constructor by a type it names, and not by a method's name alone", async () => {
    const { to } = await links({
      "queue.hpp": "class Queue { public: Queue(int size); void push(int one); static Queue* shared(); };\nclass Stack { public: void push(int one); };\n",
      "queue.cpp": "#include \"queue.hpp\"\nQueue::Queue(int size) { }\nvoid Queue::push(int one) { }\nQueue* Queue::shared() { return 0; }\n", "stack.cpp": "#include \"queue.hpp\"\nvoid Stack::push(int one) { }\n",
      "uses.cpp": "#include <queue.hpp>\nvoid fill() { Queue all(3); all.push(1); }\n", "asks.cpp": "#include \"queue.hpp\"\nvoid ask() { Queue::shared(); }\n", "other.cpp": "#include \"queue.hpp\"\ntemplate <class T> void any(T& it) { it.push(1); }\n"
    });
    expect(await to("uses.cpp")).toEqual({ "queue.hpp": ["Queue"], "queue.cpp": ["Queue", "push"] });
    expect(Object.keys(await to("asks.cpp"))).toEqual(["queue.cpp", "queue.hpp"]);
    expect(Object.keys(await to("other.cpp"))).toEqual(["queue.hpp"]);
  });
});
