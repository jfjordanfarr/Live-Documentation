/** A partial controller must recognize its own route prefix when the file comes from a Windows host. */
import { posix, win32 } from "node:path";
import { expect, it } from "vitest";

import { decodeSourceText } from "../../tooling/sourceText";
import { csharpAdapter } from "./csharp";

it.each([
  { name: "POSIX",   paths: posix, workspaceRoot: "/work/site" },
  { name: "Windows", paths: win32, workspaceRoot: "C:\\work\\site" }
])("keeps the route on the part that declares the prefix with $name paths", async ({ paths, workspaceRoot }) => {
  // Web API 2 answered GET api/parts/recent with Case.PartsController.GetRecent in the
  // December 4 web-api-routes oracle (cases/usings.cs and results/usings.jsonl).
  const file = "Controllers/PartsController.cs";
  const absolutePath = paths.join(workspaceRoot, file);
  const source = new TextEncoder().encode([
    "using System.Web.Http;",
    "namespace Case {",
    '[RoutePrefix("api/parts")]',
    'public partial class PartsController : ApiController { [Route("recent")] public string GetRecent() => ""; }',
    'public partial class PartsController { [Route("{id}")] public string GetPart(int id) => ""; }',
    "}"
  ].join("\n"));
  const fileIndex = Object.assign(new Set([file]), {
    readingOf: async (requested: string) => {
      expect(paths.normalize(requested)).toBe(absolutePath);
      return decodeSourceText(source);
    }
  });

  const result = await csharpAdapter.analyze({ absolutePath, workspaceRoot, fileIndex });
  const recent = result?.symbols.find((symbol) => symbol.name === "GetRecent");
  expect(recent?.openings).toMatchObject([{ kind: "route", name: "GET api/parts/recent" }]);
});
