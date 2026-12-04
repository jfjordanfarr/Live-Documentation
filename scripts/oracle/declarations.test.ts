import { describe, expect, it } from "vitest";

import { declaredInText, languageOf, withoutCommentsAndStrings, type OracleLanguage } from "./declarations";

const names = (language: OracleLanguage, text: string): string[] => declaredInText(language, text).map((declaration) => `${declaration.keyword} ${declaration.name}`);

describe("the plain-text declarations oracle", () => {
  it("names each language a reader reads with a grammar by its extension, and no other", () => {
    expect(languageOf("src/Widget.cs")).toBe("csharp");
    expect(languageOf("C:\\code\\Widget.CS")).toBe("csharp");
    expect(languageOf("lib/a.hpp")).toBe("cpp");
    expect(languageOf("Tools.psm1")).toBe("powershell");
    expect(languageOf("Tools.psd1")).toBeUndefined();
    expect(languageOf("README.md")).toBeUndefined();
    expect(languageOf(".cs")).toBeUndefined();
  });

  it("counts C#'s types, in every branch of a conditional section, and nothing a comment, string or directive holds", () => {
    const text = [
      "// class Commented { }",
      "/* interface Hidden { } */",
      "#region class InRegion",
      "namespace Shop",
      "{",
      "    public sealed class Widget<T> where T : class, new()",
      "    {",
      "        string a = \"class InString\";",
      "        string b = @\"class \"\"InVerbatim\"\" \";",
      "        string c = $\"{x} class InInterpolated\";",
      "        string d = \"\"\"",
      "            class InRaw",
      "            \"\"\";",
      "        char e = '\"';",
      "        object f = new { @class = 1 };",
      "    }",
      "#if NET48",
      "    internal struct Point { }",
      "#else",
      "    internal record struct Point(int X);",
      "#endif",
      "    public interface IWidget { }",
      "    enum Status { On }",
      "    public record Snapshot(string Name);",
      "}"
    ].join("\n");
    expect(names("csharp", text)).toEqual(["class Widget", "struct Point", "record Point", "interface IWidget", "enum Status", "record Snapshot"]);
    expect(declaredInText("csharp", text).map((declaration) => declaration.line)).toEqual([6, 18, 20, 22, 23, 24]);
  });

  it("counts nothing of a C# `#if false` section, which is no code, and both branches of any other", () => {
    const text = ["#if false", "class Skipped { }", "#if DEBUG", "class AlsoSkipped { }", "#endif", "#else", "class Kept { }", "#endif", "  #if false // old", "  class Gone { }", "  #endif", "#if DEBUG", "class Debug { }", "#endif"].join("\n");
    expect(names("csharp", text)).toEqual(["class Kept", "class Debug"]);
    expect(names("csharp", "﻿#if false\nclass AfterByteOrderMark { }\n#endif\n")).toEqual([]);
  });

  it("reads a C# file whose names are contextual keywords as declaring its types", () => {
    const text = "public class BackupProxy\n{\n    public int Backup(bool async) { return Run(new object[] { async }); }\n}\npublic class BackupCompletedEventArgs { }\n";
    expect(names("csharp", text)).toEqual(["class BackupProxy", "class BackupCompletedEventArgs"]);
  });

  it("counts Java's types and not `.class` or an annotation's use", () => {
    expect(names("java", "@interface Marker { }\nclass A { Class<?> k = A.class; String s = \"class B\"; }\nenum E { X }\nrecord R(int x) { }")).toEqual(["@interface Marker", "class A", "enum E", "record R"]);
  });

  it("counts Go's top-level functions, methods and types, not a raw string's", () => {
    expect(names("go", "package p\n\nfunc Run() {}\nfunc (w *Widget) Name() string { return `\nfunc Hidden() {}` }\ntype Widget struct{}\n")).toEqual(["func Run", "func Name", "type Widget"]);
  });

  it("counts Rust's items, not a raw string's or a lifetime's", () => {
    expect(names("rust", "pub fn run<'a>(x: &'a str) {}\nstruct Point;\nconst S: &str = r#\"fn hidden() {}\"#;\nmod tests {}\n")).toEqual(["fn run", "struct Point", "const S", "mod tests"]);
  });

  it("counts a C or C++ type with a body, not a forward declaration or a type named by its tag", () => {
    expect(names("cpp", "#include <class.h>\nstruct Forward;\nstruct Point { int x; };\nclass Widget : public Base {\n  struct Point p;\n};\nenum class Color { Red };\n")).toEqual(["struct Point", "class Widget", "enum Color"]);
  });

  it("counts PowerShell's functions, filters, classes and enums, not a comment's, a here-string's or a parameter's", () => {
    const text = [
      "<# function InBlockComment { } #>",
      "# function InComment { }",
      "function Get-Widget { }",
      "Function Set-Widget { }",
      "filter Select-Widget { }",
      "$text = @'",
      "function InHereString { }",
      "'@",
      "Get-WmiObject -Class Win32_Process",
      "class Widget { }",
      "enum Status { On }"
    ].join("\n");
    expect(names("powershell", text)).toEqual(["function Get-Widget", "Function Set-Widget", "filter Select-Widget", "class Widget", "enum Status"]);
  });

  it("counts Python's definitions, not a docstring's", () => {
    expect(names("python", "class Widget:\n    \"\"\"\n    def hidden(): pass\n    \"\"\"\n    async def run(self): pass\n# def commented(): pass\n")).toEqual(["class Widget", "def run"]);
  });

  it("counts Ruby's definitions, not a comment's or an =begin block's", () => {
    expect(names("ruby", "module Shop\n  class Widget\n    def self.build; end\n    # def hidden; end\n  end\nend\n=begin\ndef documented; end\n=end\n")).toEqual(["module Shop", "class Widget", "def build"]);
  });

  it("keeps the text's lines where it writes over comments and strings", () => {
    const text = "a /* b\nc */ d \"e\"\n";
    const blank = withoutCommentsAndStrings("csharp", text);
    expect(blank.split("\n")).toHaveLength(text.split("\n").length);
    expect(blank).toBe("a     \n     d    \n");
  });
});
