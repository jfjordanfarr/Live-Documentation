import { describe, expect, it } from "vitest";

import { PATH_REASONS } from "./adapters/webPaths";
import { MISSING_FILE_REASONS, missingFilesIn, missingFilesOf } from "./missingFiles";
import { classifyReaderReason } from "./stops";

const of = (codePath: string, ...names: string[]) => missingFilesOf({ codePath, leftUnlinked: [{ reason: PATH_REASONS.none, names }] });

describe("the files that are named and not there", () => {
  it("knows only sentences that readers say, each of a name that nothing answers", () => {
    expect([...MISSING_FILE_REASONS].map(classifyReaderReason)).toEqual(["unanswered", "unanswered", "unanswered", "unanswered"]);
  });

  it("says where each would stand, from the folder of the file that names it", () => {
    expect(of("site/index.html", "css/gone.css", "../shared/logo.png")).toEqual([
      { written: "css/gone.css", path: "site/css/gone.css" },
      { written: "../shared/logo.png", path: "shared/logo.png" }
    ]);
    expect(of("App.csproj", "Core\\Core.csproj")).toEqual([{ written: "Core\\Core.csproj", path: "Core/Core.csproj" }]);
    expect(of("tools/run.ps1", "$PSScriptRoot/lib/none.ps1")).toEqual([{ written: "$PSScriptRoot/lib/none.ps1", path: "tools/lib/none.ps1" }]);
    expect(of("docs/a.md", "my%20picture.png")).toEqual([{ written: "my%20picture.png", path: "docs/my picture.png" }]);
  });

  it("gives no place where the text settles none", () => {
    expect(of("web/Page.aspx", "~/Controls/Cart.ascx")).toEqual([{ written: "~/Controls/Cart.ascx" }]);
  });

  it("takes a handler's address for no file", () => {
    expect(of("admin/admin.master", "admin.res.axd", "WebResource.AXD")).toEqual([]);
  });

  it("says a file once, however often and however it is written", () => {
    expect(of("site/index.html", "gone.css", "./gone.css")).toEqual([{ written: "gone.css", path: "site/gone.css" }]);
  });

  it("says who names each, those that most files name first", () => {
    const files = [["a/page.aspx", "~/Cart.ascx"], ["b/two.css", "../shared/gone.png"], ["a/one.css", "../shared/gone.png"]].map(([codePath, name]) => ({ codePath, leftUnlinked: [{ reason: PATH_REASONS.none, names: [name] }] }));
    expect(missingFilesIn(files)).toEqual([{ missing: "shared/gone.png", namedBy: ["a/one.css", "b/two.css"] }, { missing: "~/Cart.ascx", namedBy: ["a/page.aspx"] }]);
  });

  it("takes nothing that a reader left for another reason", () => {
    expect(missingFilesOf({ codePath: "site/index.html", leftUnlinked: [{ reason: PATH_REASONS.siteRoot, names: ["/app.js"] }] })).toEqual([]);
    expect(missingFilesOf({ codePath: "site/index.html" })).toEqual([]);
  });
});
