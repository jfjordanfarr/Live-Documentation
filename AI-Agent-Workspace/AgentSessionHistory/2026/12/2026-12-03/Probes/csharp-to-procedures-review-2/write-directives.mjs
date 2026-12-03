// Writes the fixture's files whose directives stand after characters an editor will not keep: a form feed, a vertical
// tab, a no-break space, a line separator, a byte-order mark.
import * as fs from "node:fs";
import path from "node:path";

const folder = process.argv[2];
const body = (name, before, lineBreak, why) => [
  "using System.Data;",
  "using System.Data.SqlClient;",
  "",
  "namespace Review2.Procedures",
  "{",
  `    /// <summary>${why}</summary>`,
  `    public class ${name}Directive`,
  "    {",
  "        public int Run(SqlConnection connection)",
  "        {",
  `            var command = new SqlCommand("${name}Run", connection);`,
  "            command.CommandType = CommandType.StoredProcedure;" + lineBreak + `${before}#if false` + lineBreak +
  `            command.CommandText = "${name}Proc";` + lineBreak + `${before}#endif`,
  "            return command.ExecuteNonQuery();",
  "        }",
  "    }",
  "}",
  ""
].join("\n");

const cases = [
  ["FormFeed", "\f", "\n", "A form feed before the directive's hash: C# counts it as whitespace, so the section is skipped."],
  ["VerticalTab", "\v", "\n", "A vertical tab before the directive's hash: C# counts it as whitespace, so the section is skipped."],
  ["NoBreakSpace", " ", "\n", "A no-break space (Unicode class Zs) before the directive's hash: C# counts it as whitespace, so the section is skipped."],
  ["LineSeparator", "", " ", "The directives stand after a line separator (U+2028), which C# counts as a line's end, so the section is skipped."]
];
for (const [name, before, lineBreak, why] of cases) {
  fs.writeFileSync(path.join(folder, `${name}Directive.cs`), body(name, before, lineBreak, why), "utf8");
}

const bom = [
  "﻿#if false",
  "using System.Data;",
  "using System.Data.SqlClient;",
  "",
  "namespace Review2.Procedures",
  "{",
  "    /// <summary>The whole file stands under an #if false on its first line, after a byte-order mark: nothing here is compiled.</summary>",
  "    public class ByteOrderMarkDirective",
  "    {",
  "        public int Run(SqlConnection connection)",
  "        {",
  "            var command = new SqlCommand(\"ByteOrderMarkProc\", connection);",
  "            command.CommandType = CommandType.StoredProcedure;",
  "            return command.ExecuteNonQuery();",
  "        }",
  "    }",
  "}",
  "#endif",
  ""
].join("\n");
fs.writeFileSync(path.join(folder, "ByteOrderMarkDirective.cs"), bom, "utf8");
