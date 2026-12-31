/** Which file a Ruby file means by a constant, read from small projects laid out as Ruby's are. */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import type { WorkspaceFileIndex } from "./index";
import { rubyAdapter } from "./ruby";
import { SEVERAL_OPEN } from "./ruby.constants";

const made: string[] = [];
afterAll(async () => { for (const folder of made) await fs.rm(folder, { recursive: true, force: true }); });
async function project(files: Record<string, string>) {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "ruby-constants-")); made.push(workspaceRoot);
  for (const [file, text] of Object.entries(files)) { await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true }); await fs.writeFile(path.join(workspaceRoot, file), text); }
  const fileIndex = new Set(Object.keys(files)) as WorkspaceFileIndex, read = async (file: string) => (await rubyAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex }))!;
  return { read, to: async (file: string) => Object.fromEntries((await read(file)).dependencies.flatMap(({ resolvedPath, symbols }) => (resolvedPath ? [[resolvedPath, symbols]] : []))) };
}

describe("a Ruby constant", () => {
  it("is looked up from the inside out, then in what the class inherits, then at the top", async () => {
    const { to } = await project({
      "lib/shop.rb": "module Shop\n  VERSION = \"1\"\nend\n", "lib/shop/base.rb": "module Shop\n  class Base\n    LIMIT = 3\n  end\nend\n",
      "lib/shop/order.rb": "module Shop\n  class Order < Base\n    def full? = lines > LIMIT && Tax.of(self) && ::Tax\n  end\nend\n",
      "lib/shop/tax.rb": "module Shop\n  class Tax\n    def self.of(order) = 1\n  end\nend\n", "lib/tax.rb": "class Tax\nend\n"
    });
    expect(await to("lib/shop/order.rb")).toEqual({ "lib/shop/base.rb": ["Base", "LIMIT"], "lib/shop/tax.rb": ["self.of", "Tax"], "lib/tax.rb": ["Tax"] });
  });

  it("that many files open belongs to the file named after it", async () => {
    const { to } = await project({ "lib/active_store.rb": "module ActiveStore\n  def self.root = 1\nend\n", "lib/active_store/a.rb": "module ActiveStore\n  class A\n  end\nend\n", "lib/active_store/b.rb": "module ActiveStore\n  class B\n    A.new\n  end\nend\n", "app.rb": "ActiveStore.root\nActiveStore::B.new\n" });
    expect(await to("app.rb")).toEqual({ "lib/active_store.rb": ["ActiveStore", "self.root"], "lib/active_store/b.rb": ["B"] });
    expect(await to("lib/active_store/b.rb")).toEqual({ "lib/active_store/a.rb": ["A"] });
  });

  it("of a test is no answer for code outside the tests, and a test means its own package's", async () => {
    const { to } = await project({ "one/lib/one.rb": "class One\n  Post\nend\n", "one/test/post.rb": "class Post\nend\n", "one/test/one_test.rb": "Post.new\nOne\n", "two/lib/two.rb": "class Post\nend\n", "two/test/post.rb": "class Post\nend\n" });
    expect(await to("one/lib/one.rb")).toEqual({ "two/lib/two.rb": ["Post"] });
    expect(await to("one/test/one_test.rb")).toMatchObject({ "one/lib/one.rb": ["One"] });
    expect(Object.keys(await to("one/test/one_test.rb"))).not.toContain("two/test/post.rb");
  });

  it("that two files give something to, with no file of its name, is counted and not drawn; Ruby's own classes are nobody's", async () => {
    const { read, to } = await project({ "lib/a.rb": "class Pair\n  def a; end\nend\nclass String\n  def shout; end\nend\n", "lib/b.rb": "class Pair\n  def b; end\nend\n", "lib/c.rb": "Pair.new\nString.new\n" });
    expect(await to("lib/c.rb")).toEqual({}); expect((await read("lib/c.rb")).notices).toEqual([{ reason: SEVERAL_OPEN, subject: "Pair" }]);
  });

  it("is what `require`, `autoload` and `include` lead to as well, each file once", async () => {
    const { read, to } = await project({
      "gem/lib/gem.rb": "require \"gem/base\"\nrequire \"json\"\nmodule Gem2\n  autoload :Late, \"gem/late\"\n  include Comparable\n  include Loud\nend\n", "gem/lib/gem/base.rb": "class Base\nend\n", "gem/lib/gem/late.rb": "module Gem2\n  class Late\n  end\nend\n", "gem/lib/loud.rb": "module Loud\n  def loud; end\nend\n",
      "gem/spec/helper.rb": "require \"gem\"\n", "gem/spec/a_spec.rb": "require \"helper\"\n"
    });
    expect(await to("gem/lib/gem.rb")).toEqual({ "gem/lib/gem/base.rb": [], "gem/lib/gem/late.rb": ["Late"], "gem/lib/loud.rb": ["Loud"] });
    expect((await read("gem/lib/gem.rb")).dependencies.filter(({ resolvedPath }) => !resolvedPath).map(({ specifier }) => specifier)).toEqual(["Comparable", "json"]);
    expect(Object.keys(await to("gem/spec/a_spec.rb"))).toEqual(["gem/spec/helper.rb"]); expect(Object.keys(await to("gem/spec/helper.rb"))).toEqual(["gem/lib/gem.rb"]);
  });
});
