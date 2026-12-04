// Runs each case of cases/ through ASP.NET Web API 2 itself and writes what answered each request to results/.
// Usage: node run.mjs <build folder outside the repository> [case ...]
// Needs the .NET SDK and the Microsoft.AspNet.WebApi.Core 5.3.0 package (restored from NuGet on first build).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [build, ...only] = process.argv.slice(2);
if (!build) throw new Error("usage: node run.mjs <build folder> [case ...]");
fs.mkdirSync(path.join(build, "Case"), { recursive: true });
for (const file of ["Program.cs", "Oracle.csproj"]) fs.copyFileSync(path.join(here, file), path.join(build, file));
fs.mkdirSync(path.join(here, "results"), { recursive: true });
const cases = only.length > 0 ? only : fs.readdirSync(path.join(here, "cases")).filter((file) => file.endsWith(".cs")).map((file) => file.slice(0, -3)).sort();
for (const name of cases) {
  fs.copyFileSync(path.join(here, "cases", `${name}.cs`), path.join(build, "Case", "Case.cs"));
  execFileSync("dotnet", ["build", "-nologo", "-v", "q", "-o", path.join(build, "out")], { cwd: build, stdio: ["ignore", "ignore", "inherit"] });
  const output = execFileSync("dotnet", [path.join(build, "out", "Oracle.dll")], { input: fs.readFileSync(path.join(here, "cases", `${name}.requests`)), encoding: "utf8" });
  fs.writeFileSync(path.join(here, "results", `${name}.jsonl`), output);
  console.log(`${name}: ${output.trim().split("\n").length} requests`);
}
