import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ResolvedSymbolLocation } from "../coreTypes";
import { buildWorkspaceIndexes } from "../discovery";
import { csharpAdapter } from "./csharp";

describe("csharpAdapter", () => {
  let workspaceRoot: string;
  /** The workspace's file index: every file the test wrote. */
  let written: Set<string>;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "csharp-adapter-"));
    written = new Set();
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  async function write(relativePath: string, lines: string[]): Promise<string> {
    const absolutePath = path.join(workspaceRoot, relativePath);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, `${lines.join("\n")}\n`, "utf8");
    written.add(relativePath);
    return absolutePath;
  }

  async function analyze(relativePath: string, symbolIndex?: Map<string, ResolvedSymbolLocation[]>) {
    const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, relativePath), workspaceRoot, fileIndex: written, symbolIndex });
    if (!result) throw new Error("adapter returned null");
    return result;
  }

  describe("symbols", () => {
    it("publishes types, their non-private members, interface members, and XML documentation", async () => {
      await write("Widgets.cs", [
        "using System;",
        "namespace Shop.Widgets",
        "{",
        "    /// <summary>A widget.</summary>",
        "    public sealed class Widget : BaseWidget, IWidget",
        "    {",
        "        public const string Kind = \"widget\";",
        "        private int count;",
        "        internal Widget(string name) { }",
        "        /// <summary>The name.</summary>",
        "        public string Name { get; }",
        "        protected void Touch() { }",
        "        public event EventHandler Changed;",
        "        void Hidden() { }",
        "        public class Nested { }",
        "    }",
        "    public interface IWidget { string Name { get; } void Run(); }",
        "    public enum Status { On, Off }",
        "    public record Snapshot(string Name);",
        "    public delegate void Handler(string message);",
        "}"
      ]);

      const { symbols } = await analyze("Widgets.cs");

      expect(symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual([
        "class Widget",
        "field Kind",
        "constructor Widget",
        "property Name",
        "method Touch",
        "event Changed",
        "class Nested",
        "interface IWidget",
        "property Name",
        "method Run",
        "enum Status",
        "record Snapshot",
        "delegate Handler"
      ]);
      expect(symbols[0].qualifiedName).toBe("Shop.Widgets.Widget");
      expect(symbols[0].documentation?.summary).toBe("A widget.");
      expect(symbols[0].typeReferences).toEqual([
        // A base the workspace does not declare is left as text; IWidget, declared here, links within the doc.
        { name: "BaseWidget", role: "extends", binding: { kind: "bound" } },
        { name: "IWidget",    role: "implements" }
      ]);
      expect(symbols.find((symbol) => symbol.name === "Nested")?.qualifiedName).toBe("Shop.Widgets.Widget.Nested");
      expect(symbols.find((symbol) => symbol.name === "Name")?.documentation?.summary).toBe("The name.");
    });

    it("records parameter and return types, without framework types, and handles file-scoped namespaces", async () => {
      await write("Service.cs", [
        "namespace Shop;",
        "public class Service",
        "{",
        "    public Task<Receipt> Pay(Order order, decimal amount, List<Item> items) => null;",
        "}"
      ]);

      const { symbols } = await analyze("Service.cs");
      const pay = symbols.find((symbol) => symbol.name === "Pay");

      expect(symbols[0].qualifiedName).toBe("Shop.Service");
      expect(pay?.typeReferences).toEqual([
        // None is declared in the workspace, so each is left as text rather than linked to a namesake.
        { name: "Receipt", role: "return", binding: { kind: "bound" } },
        { name: "Order",   role: "parameter", parameterName: "order", binding: { kind: "bound" } },
        { name: "Item",    role: "parameter", parameterName: "items", binding: { kind: "bound" } }
      ]);
    });

    it("records a params parameter's type, which the grammar reads as three children of the list", async () => {
      await write("Service.cs", [
        "namespace Shop;",
        "public class Service",
        "{",
        "    public void Pay(ref Order order, params Item[] items) { }",
        "    public void Each(this Order order, params List<Item>[] lists) { }",
        "}"
      ]);

      const { symbols } = await analyze("Service.cs");

      expect(symbols.find((symbol) => symbol.name === "Pay")?.typeReferences).toEqual([
        { name: "Order", role: "parameter", parameterName: "order", binding: { kind: "bound" } },
        { name: "Item",  role: "parameter", parameterName: "items", binding: { kind: "bound" } }
      ]);
      expect(symbols.find((symbol) => symbol.name === "Each")?.typeReferences).toEqual([
        { name: "Order", role: "parameter", parameterName: "order", binding: { kind: "bound" } },
        { name: "Item",  role: "parameter", parameterName: "lists", binding: { kind: "bound" } }
      ]);
    });

    // A base is bound as a parameter written with the same words is: whole, with its type arguments' count. The cases
    // are the smallest forms of the one cause the compiler's grading of 2026-12-03 found behind 39 of 43 wrong links.
    describe("a base type, bound by the name as written", () => {
      const typeReferencesOf = async (file: string, name: string) =>
        (await analyze(file)).symbols.find((symbol) => symbol.name === name)?.typeReferences;

      it("links a qualified base to the type its whole name finds, as a parameter of the same words is linked", async () => {
        await write("A.cs", ["namespace Other.Ns { public class A { } }"]);
        await write("B.cs", ["namespace Mine { public class B : Other.Ns.A { } }"]);
        await write("P.cs", ["namespace Mine { public class P { public Other.Ns.A Make(Other.Ns.A a) { return a; } } }"]);

        expect(await typeReferencesOf("B.cs", "B")).toEqual([{ name: "A", role: "extends", binding: { kind: "import", specifier: "A.cs", exportedName: "A" } }]);
        expect(await typeReferencesOf("P.cs", "Make")).toEqual([
          { name: "A", role: "return", binding: { kind: "import", specifier: "A.cs", exportedName: "A" } },
          { name: "A", role: "parameter", parameterName: "a", binding: { kind: "import", specifier: "A.cs", exportedName: "A" } }
        ]);
      });

      it("links a generic type's non-generic base to the non-generic type, not to itself", async () => {
        await write("V0.cs", ["namespace Mine { public class V { } }"]);
        await write("V1.cs", ["namespace Mine { public class V<T> : V { } }"]);

        expect(await typeReferencesOf("V1.cs", "V")).toEqual([{ name: "V", role: "extends", binding: { kind: "import", specifier: "V0.cs", exportedName: "V" } }]);
      });

      it("links a generic base to the generic type, not to its non-generic namesake", async () => {
        await write("V0.cs", ["namespace Mine { public class V { } }"]);
        await write("V1.cs", ["namespace Mine { public class V<T> : V { } }"]);
        await write("W.cs", ["namespace Mine { public class W<T> : V<T> { } }"]);

        expect(await typeReferencesOf("W.cs", "W")).toEqual([{ name: "V", role: "extends", binding: { kind: "import", specifier: "V1.cs", exportedName: "V" } }]);
      });

      it("leaves a base qualified to a type outside the workspace as text, though the class bears its name", async () => {
        await write("Button.cs", ["namespace Mine.Controls { public class Button : System.Web.UI.WebControls.Button { } }"]);

        expect(await typeReferencesOf("Button.cs", "Button")).toEqual([{ name: "Button", role: "extends", binding: { kind: "bound" } }]);
      });

      // Known misses the compiler's grading found, each once in the six corpora; expected failures until mended.
      it("binds through a `using` inside a namespace, its name looked up from that namespace outward, as C# looks it up", async () => {
        await write("M.cs", ["namespace Other.Massive { public class M { } }"]);
        await write("E.cs", ["namespace Other.Dal { using Massive; public class E : M { } }"]);

        expect(await typeReferencesOf("E.cs", "E")).toEqual([{ name: "M", role: "extends", binding: { kind: "import", specifier: "M.cs", exportedName: "M" } }]);
      });

      it.fails("a known miss: a type brought in by `using static` from the type that nests it", async () => {
        await write("F.cs", ["namespace Other.Ns { public class Holder { public enum Mode { On } } }"]);
        await write("H.cs", ["using static Other.Ns.Holder;", "namespace Mine { public class H { public static Mode Get() { return default; } } }"]);

        expect(await typeReferencesOf("H.cs", "Get")).toEqual([{ name: "Mode", role: "return", binding: { kind: "import", specifier: "F.cs", exportedName: "Mode" } }]);
      });
    });
  });

  describe("dependencies", () => {
    it("links a file to the files that declare the types it names, by scope", async () => {
      await write("Contracts/Request.cs",   ["namespace Estate.Contracts { public class Request { public string Account { get; set; } } }"]);
      await write("Contracts/Result.cs",    ["namespace Estate.Contracts { public class Result { } }"]);
      await write("Gateway/Settings.cs",    ["namespace Estate.Gateway { public static class Settings { public static string Workload => \"x\"; } }"]);
      await write("Gateway/Proxy.cs", [
        "using System;",
        "using Estate.Contracts;",
        "namespace Estate.Gateway.Wcf",
        "{",
        "    public sealed class Proxy",
        "    {",
        "        public Result Post(Request request)",
        "        {",
        "            request.Account = Settings.Workload;",
        "            var other = new Estate.Contracts.Result();",
        "            return other;",
        "        }",
        "    }",
        "}"
      ]);

      const { dependencies } = await analyze("Gateway/Proxy.cs");

      expect(dependencies).toEqual([
        { specifier: "Contracts/Request.cs", resolvedPath: "Contracts/Request.cs", symbols: ["Request"],  kind: "import" },
        { specifier: "Contracts/Result.cs",  resolvedPath: "Contracts/Result.cs",  symbols: ["Result"],   kind: "import" },
        { specifier: "Gateway/Settings.cs",  resolvedPath: "Gateway/Settings.cs",  symbols: ["Settings"], kind: "import" }
      ]);
    });

    describe("what a file's project lets it see", () => {
      const classic = (references: string[] = []) => [
        "<Project ToolsVersion=\"15.0\" xmlns=\"http://schemas.microsoft.com/developer/msbuild/2003\">",
        "  <ItemGroup>",
        ...references.map((reference) => `    <ProjectReference Include="${reference}" />`),
        "  </ItemGroup>",
        "</Project>"
      ];
      const sdk = (references: string[] = []) => [
        "<Project Sdk=\"Microsoft.NET.Sdk\">",
        "  <ItemGroup>",
        ...references.map((reference) => `    <ProjectReference Include="${reference}" />`),
        "  </ItemGroup>",
        "</Project>"
      ];
      const links = async (file: string) => (await analyze(file)).dependencies.map((entry) => entry.resolvedPath ?? entry.specifier);

      it("links a name to the one type a file declares in both branches of a conditional section (log4net's PropertiesDictionary)", async () => {
        await write("Util/PropertiesDictionary.cs", [
          "namespace Log.Util",
          "{",
          "#if NETCF",
          "    public sealed class PropertiesDictionary : ReadOnlyPropertiesDictionary, IDictionary",
          "    {",
          "    }",
          "#else",
          "    public sealed class PropertiesDictionary : ReadOnlyPropertiesDictionary, ISerializable, IDictionary",
          "    {",
          "    }",
          "#endif",
          "}"
        ]);
        await write("Core/LoggingEvent.cs", ["using Log.Util;", "namespace Log.Core { public class LoggingEvent { PropertiesDictionary properties; } }"]);
        expect((await analyze("Util/PropertiesDictionary.cs")).symbols.filter((symbol) => symbol.kind === "class").map((symbol) => symbol.name)).toEqual(["PropertiesDictionary", "PropertiesDictionary"]);
        expect(await links("Core/LoggingEvent.cs")).toContain("Util/PropertiesDictionary.cs");
      });

      it("reads a file written for a platform that has what it asks for, and none of its lines unread (Json.NET's asynchronous reader)", async () => {
        await write("Reader.cs", [
          "#if HAVE_ASYNC", "using System;", "#if HAVE_BIG_INTEGER", "using System.Numerics;", "#endif", "using System.Threading.Tasks;",
          "namespace Text", "{", "    public partial class Reader", "    {", "        public Task<bool> ReadAsync()", "        {",
          "#if HAVE_CANCEL", "            if (Stopped()) {", "#endif", "            return Token.Next();", "#if HAVE_CANCEL", "            }", "#endif", "        }", "    }", "}", "#endif"
        ]);
        await write("Token.cs", ["namespace Text { public static class Token { public static object Next() => null; } }"]);
        const read = await analyze("Reader.cs");
        expect(read.symbols.map(({ name }) => name)).toEqual(expect.arrayContaining(["Reader", "ReadAsync"])); expect(read.unreadLines ?? []).toEqual([]);
        expect(await links("Reader.cs")).toEqual(["Token.cs"]);
      });

      it("links a name to the namesake in the file's own project or a project it references, never to one it cannot see (the estate's two PaymentsControllers)", async () => {
        await write("Contracts/Contracts.csproj", sdk());
        await write("Contracts/PaymentRequest.cs", ["namespace Estate.Contracts { public class PaymentRequest { } }"]);
        await write("Portal/Portal.csproj", classic());
        await write("Portal/Controllers/PaymentsController.cs", ["namespace Estate.Controllers { public class PaymentsController { } }"]);
        await write("Portal/Models/PaymentRequest.cs", ["namespace Estate.Contracts { public class PaymentRequest { } }"]);
        await write("Portal/Pages/Default.aspx.cs", [
          "using Estate.Contracts;",
          "namespace Estate.Controllers { public class Page { PaymentsController controller; PaymentRequest request; } }"
        ]);
        await write("Gateway/Gateway.csproj", classic(["..\\Contracts\\Contracts.csproj"]));
        await write("Gateway/Controllers/PaymentsController.cs", ["namespace Estate.Controllers { public class PaymentsController { } }"]);
        await write("Gateway/Wcf/HubProxy.cs", [
          "using Estate.Contracts;",
          "namespace Estate.Controllers { public class HubProxy { PaymentsController controller; PaymentRequest request; } }"
        ]);

        expect(await links("Portal/Pages/Default.aspx.cs")).toEqual(["Portal/Controllers/PaymentsController.cs", "Portal/Models/PaymentRequest.cs"]);
        expect(await links("Gateway/Wcf/HubProxy.cs")).toEqual(["Contracts/PaymentRequest.cs", "Gateway/Controllers/PaymentsController.cs"]);
      });

      it("sees the references of a reference from an SDK-style project and not from a classic one, as MSBuild passes them to the compiler", async () => {
        await write("Data/Data.csproj", sdk());
        await write("Data/Row.cs", ["namespace Shop.Data { public class Row { } }"]);
        await write("Core/Core.csproj", sdk(["../Data/Data.csproj"]));
        await write("App/App.csproj", classic(["..\\Core\\Core.csproj"]));
        await write("App/Program.cs", ["using Shop.Data;", "namespace Shop { class Program { Row row; } }"]);
        await write("Web/Web.csproj", sdk(["../Core/Core.csproj"]));
        await write("Web/Startup.cs", ["using Shop.Data;", "namespace Shop { class Startup { Row row; } }"]);
        await write("Tool/Tool.csproj", [
          "<Project Sdk=\"Microsoft.NET.Sdk\">",
          "  <PropertyGroup><DisableTransitiveProjectReferences>true</DisableTransitiveProjectReferences></PropertyGroup>",
          "  <ItemGroup><ProjectReference Include=\"../Core/Core.csproj\" /></ItemGroup>",
          "</Project>"
        ]);
        await write("Tool/Run.cs", ["using Shop.Data;", "namespace Shop { class Run { Row row; } }"]);

        expect(await links("App/Program.cs")).toEqual([]);
        expect(await links("Web/Startup.cs")).toEqual(["Data/Row.cs"]);
        expect(await links("Tool/Run.cs")).toEqual([]);
      });

      // The reviewer's case of 2026-11-21: MSBuild gives A no reference, so the compiler cannot see Lib.Thing from A.
      it("sees no project a commented-out reference names", async () => {
        await write("A/A.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><!-- <ProjectReference Include=\"../B/B.csproj\" /> --></ItemGroup></Project>"]);
        await write("A/UseIt.cs", ["using Lib;", "namespace A { public class UseIt { public Thing Item { get; set; } } }"]);
        await write("B/B.csproj", sdk());
        await write("B/Thing.cs", ["namespace Lib { public class Thing { } }"]);
        expect(await links("A/UseIt.cs")).toEqual([]);
      });

      it("hands the reasons a type name has no link to the run as notices, each subject the name as written, since the run names the file", async () => {
        await write("Data/Data.csproj", sdk());
        await write("Data/Row.cs", ["namespace Shop.Data { public class Row { } }"]);
        await write("Left/Left.csproj", sdk());
        await write("Left/Item.cs", ["namespace Shop.Items { public class Item { } }"]);
        await write("Right/Right.csproj", sdk());
        await write("Right/Item.cs", ["namespace Shop.Items { public class Item { } }"]);
        await write("App/App.csproj", sdk(["../Left/Left.csproj", "../Right/Right.csproj"]));
        await write("App/Program.cs", ["using Shop.Data;", "using Shop.Items;", "namespace Shop { class Program { Row row; Item item; } }"]);

        const analysis = await analyze("App/Program.cs");
        expect(analysis.dependencies.filter((entry) => entry.resolvedPath)).toEqual([]);
        expect(analysis.notices).toEqual([
          { reason: "type names declared only outside the project's reach, left unlinked", subject: "Row" },
          { reason: "type names several projects in reach declare, left unlinked", subject: "Item" }
        ]);
      });

      // Too many open files, a file Windows holds: no property of the project file, so never read as a project that references nothing.
      it("throws a failure of the machine's in reading a project file for its references, and reads one of the file's own as referencing nothing", async () => {
        vi.resetModules();
        const failing = { error: undefined as Error | undefined };
        vi.doMock("../../tooling/sourceText", async (importOriginal) => {
          const actual = await importOriginal<typeof import("../../tooling/sourceText")>();
          return { ...actual, readSourceText: (file: string) => (failing.error !== undefined && file.endsWith("Core.csproj") ? Promise.reject(failing.error) : actual.readSourceText(file)) };
        });
        try {
          const { csharpAdapter: own } = await vi.importActual<typeof import("./csharp")>("./csharp");
          await write("Data/Data.csproj", sdk());
          await write("Data/Row.cs", ["namespace Shop.Data { public class Row { } }"]);
          await write("Core/Core.csproj", sdk(["../Data/Data.csproj"]));
          await write("Web/Web.csproj", sdk(["../Core/Core.csproj"]));
          const startup = await write("Web/Startup.cs", ["using Shop.Data;", "namespace Shop { class Startup { Row row; } }"]);
          // A new index each time, as each generation makes, so that nothing the last read kept is read again.
          const read = async () => (await own.analyze({ absolutePath: startup, workspaceRoot, fileIndex: new Set(written) }))?.dependencies.map((entry) => entry.resolvedPath ?? entry.specifier);
          expect(await read()).toEqual(["Data/Row.cs"]);
          failing.error = Object.assign(new Error("EMFILE: too many open files, open 'Core.csproj'"), { code: "EMFILE", syscall: "open", errno: -24 });
          await expect(read()).rejects.toThrow("EMFILE: too many open files");
          // `Core` read as referencing nothing passes `Data` on to nobody, so `Row` lies outside `Web`'s reach.
          failing.error = new Error("the project file's bytes could not be read");
          expect(await read()).toEqual([]);
        } finally {
          vi.doUnmock("../../tooling/sourceText");
          vi.resetModules();
        }
      });

      it("prefers the own project's declaration, links every half of a partial type, and draws nothing for a true ambiguity", async () => {
        await write("LibA/LibA.csproj", sdk());
        await write("LibA/Helper.cs", ["namespace Shop { public class Helper { } public class Util { } }"]);
        await write("LibB/LibB.csproj", sdk());
        await write("LibB/Helper.cs", ["namespace Shop { public class Helper { } }"]);
        await write("LibC/LibC.csproj", sdk());
        await write("LibC/Order.cs", ["namespace Shop { public partial class Order { } }"]);
        await write("LibC/Order.Lines.cs", ["namespace Shop { public partial class Order { } }"]);
        await write("App/App.csproj", sdk(["../LibA/LibA.csproj", "../LibB/LibB.csproj", "../LibC/LibC.csproj"]));
        await write("App/Util.cs", ["namespace Shop { public class Util { } }"]);
        await write("App/Uses.cs", ["namespace Shop { class Uses { Helper helper; Util util; Order order; } }"]);
        await write("Ref/Ref.csproj", [
          "<Project Sdk=\"Microsoft.NET.Sdk\">",
          "  <ItemGroup><ProjectReference Include=\"../LibB/LibB.csproj\" ReferenceOutputAssembly=\"false\" /></ItemGroup>",
          "</Project>"
        ]);
        await write("Ref/Uses.cs", ["namespace Shop { class RefUses { Helper helper; } }"]);

        expect(await links("App/Uses.cs")).toEqual(["App/Util.cs", "LibC/Order.cs", "LibC/Order.Lines.cs"]);
        expect(await links("Ref/Uses.cs")).toEqual([]);
      });

      it("links a name to the declaration with as many type parameters as the use writes type arguments", async () => {
        await write("Mvc/Mvc.csproj", sdk());
        await write("Mvc/Helpers/DnnHelper.cs", ["namespace Dnn.Mvc { public class DnnHelper { } }"]);
        await write("Mvc/Helpers/DnnHelper{TModel}.cs", ["namespace Dnn.Mvc { public class DnnHelper<TModel> : DnnHelper { } }"]);
        await write("Mvc/Helpers/Pair{TKey,TValue}.cs", ["namespace Dnn.Mvc { public class Pair<TKey, TValue> { } public class Pair { } }"]);
        await write("Mvc/Framework/DnnWebViewPage.cs", ["namespace Dnn.Mvc { public class DnnWebViewPage { public DnnHelper<object> Dnn; } }"]);
        await write("Mvc/Framework/Plain.cs", ["namespace Dnn.Mvc { public class Plain { public DnnHelper Dnn; } }"]);
        await write("Mvc/Framework/Open.cs", ["namespace Dnn.Mvc { public class Open { object a = typeof(DnnHelper<>); object b = typeof(Pair<,>); } }"]);

        expect(await links("Mvc/Framework/DnnWebViewPage.cs")).toEqual(["Mvc/Helpers/DnnHelper{TModel}.cs"]);
        expect(await links("Mvc/Framework/Plain.cs")).toEqual(["Mvc/Helpers/DnnHelper.cs"]);
        expect(await links("Mvc/Framework/Open.cs")).toEqual(["Mvc/Helpers/DnnHelper{TModel}.cs", "Mvc/Helpers/Pair{TKey,TValue}.cs"]);
      });

      // Each answer is the C# compiler's (Roslyn 4.12, by `npm run oracle:csharp`), on these files as written.
      it("looks a name up in each enclosing type's base classes, up the chain and across a project reference, before any namespace or using, as C# does", async () => {
        await write("Core/Core.csproj", sdk());
        await write("Core/Root.cs", ["namespace Shop.Core { public class Root { public class Settings { } } }"]);
        await write("Core/OtherSettings.cs", ["namespace Shop.Other { public class Settings { } public class Options { } }"]);
        await write("Web/Web.csproj", sdk(["../Core/Core.csproj"]));
        await write("Web/Middle.cs", ["using Shop.Core;", "namespace Shop.Web { public class Middle : Root { } }"]);
        await write("Web/Leaf.cs", ["using Shop.Other;", "namespace Shop.Web { public class Leaf : Middle { public Settings Kept { get; set; } } }"]);
        await write("Web/Outer.cs", ["using Shop.Other;", "namespace Shop.Web { public class Outer : Shop.Core.Root { public class Inner { public Settings Kept { get; set; } } } }"]);

        expect(await links("Web/Leaf.cs")).toEqual(["Core/Root.cs", "Web/Middle.cs"]);
        expect(await links("Web/Outer.cs")).toEqual(["Core/Root.cs"]);
      });

      it("takes an interface's nested types into the interfaces that extend it and not into a class that implements it, as C# does", async () => {
        await write("Core/Core.csproj", sdk());
        await write("Core/IShape.cs", ["namespace Shop.Core { public interface IShape { public class Options { } } }"]);
        await write("Core/IShaped.cs", ["using Shop.Other;", "namespace Shop.Core { public interface IShaped : IShape { Options Get(); } }"]);
        await write("Core/OtherSettings.cs", ["namespace Shop.Other { public class Options { } }"]);
        await write("Core/Circle.cs", ["using Shop.Other;", "namespace Shop.Core { public class Circle : IShape { public Options Kept { get; set; } } }"]);

        expect(await links("Core/IShaped.cs")).toEqual(["Core/IShape.cs"]);
        expect(await links("Core/Circle.cs")).toEqual(["Core/IShape.cs", "Core/OtherSettings.cs"]);
      });

      it("searches a namespace's own using directives before the namespaces around it, as C# does (DNN writes every using inside the namespace)", async () => {
        await write("Abstractions/Abstractions.csproj", sdk());
        await write("Abstractions/ClientResources/FileOrder.cs", ["namespace DotNetNuke.Abstractions.ClientResources { public enum FileOrder { } }"]);
        await write("Client/Client.csproj", sdk(["../Abstractions/Abstractions.csproj"]));
        await write("Client/FileOrder.cs", ["namespace DotNetNuke.Web.Client { public enum FileOrder { } }"]);
        await write("Client/Controls/Inside.cs", [
          "namespace DotNetNuke.Web.Client.ClientResourceManagement",
          "{",
          "    using DotNetNuke.Abstractions.ClientResources;",
          "    public class Inside { FileOrder order; }",
          "}"
        ]);
        await write("Client/Controls/Outside.cs", [
          "using DotNetNuke.Abstractions.ClientResources;",
          "namespace DotNetNuke.Web.Client.ClientResourceManagement",
          "{",
          "    public class Outside { FileOrder order; }",
          "}"
        ]);
        await write("Client/Controls/FileScoped.cs", [
          "namespace DotNetNuke.Web.Client.ClientResourceManagement;",
          "using DotNetNuke.Abstractions.ClientResources;",
          "public class FileScoped { FileOrder order; }"
        ]);

        expect(await links("Client/Controls/Inside.cs")).toEqual(["Abstractions/ClientResources/FileOrder.cs"]);
        expect(await links("Client/Controls/Outside.cs")).toEqual(["Client/FileOrder.cs"]);
        expect(await links("Client/Controls/FileScoped.cs")).toEqual(["Abstractions/ClientResources/FileOrder.cs"]);
      });

      it("reads the type arguments of a generic name anywhere in a member access, not only at its end", async () => {
        await write("Library/Library.csproj", sdk());
        await write("Library/EventHandlersContainer.cs", ["namespace Shop { public class EventHandlersContainer<T> { public static EventHandlersContainer<T> Instance; } }"]);
        await write("Library/Users/IFriendshipEventHandlers.cs", ["namespace Shop.Friends { public interface IFriendshipEventHandlers { } }"]);
        await write("Library/EventManager.cs", [
          "using Shop.Friends;",
          "namespace Shop { class EventManager { void Raise() { var all = EventHandlersContainer<IFriendshipEventHandlers>.Instance.ToString(); } } }"
        ]);

        expect(await links("Library/EventManager.cs")).toEqual(["Library/EventHandlersContainer.cs", "Library/Users/IFriendshipEventHandlers.cs"]);
      });

      it("applies a project's global using directives to every file of that project, and to no other project's", async () => {
        await write("Core/Core.csproj", sdk());
        await write("Core/Configuration/AppConfig.cs", ["namespace Shop.Core.Configuration; public static class AppConfig { }"]);
        await write("Web/Web.csproj", classic(["..\\Core\\Core.csproj"]));
        await write("Web/Components/GlobalUsings.cs", ["global using Shop.Core.Configuration;"]);
        await write("Web/Controls/NewPageLink.cs", ["namespace Shop.Web.UI;", "public class NewPageLink { bool Enabled() => AppConfig.Enabled; }"]);
        await write("Admin/Admin.csproj", classic(["..\\Core\\Core.csproj"]));
        await write("Admin/Page.cs", ["namespace Shop.Admin; public class Page { bool Enabled() => AppConfig.Enabled; }"]);

        expect(await links("Web/Controls/NewPageLink.cs")).toEqual(["Core/Configuration/AppConfig.cs"]);
        expect(await links("Admin/Page.cs")).toEqual([]);
      });

      describe("a DLL in a shared Bin folder (Probes/shared-bin)", () => {
        /** A classic project that builds `name` into `output` and references each `[name, hint]` by a HintPath. */
        const built = (output: string | undefined, hints: Array<[string, string]> = [], more: string[] = []) => [
          "<Project ToolsVersion=\"4.0\" xmlns=\"http://schemas.microsoft.com/developer/msbuild/2003\">",
          ...more,
          ...(output === undefined ? [] : [
            "  <PropertyGroup Condition=\" '$(Configuration)|$(Platform)' == 'Debug|AnyCPU' \"><OutputPath>" + output + "</OutputPath></PropertyGroup>",
            "  <PropertyGroup Condition=\" '$(Configuration)|$(Platform)' == 'Release|AnyCPU' \"><OutputPath>" + output + "</OutputPath></PropertyGroup>"
          ]),
          "  <ItemGroup>",
          ...hints.map(([name, hint]) => `    <Reference Include="${name}, Version=1.0.1.0, Culture=neutral"><SpecificVersion>False</SpecificVersion><HintPath>${hint}</HintPath></Reference>`),
          "  </ItemGroup>",
          "</Project>"
        ];

        // WebsitePanel's portal: ES.cs names esPackages, which the proxies' project builds into ..\..\Bin\.
        it("sees the project that builds the very file a HintPath names, and in a checkout of copies only the copy the path names", async () => {
          for (const copy of ["Trunk", "Releases/1.1.0"]) {
            await write(`${copy}/Sources/Client/Client.csproj`, built("..\\..\\Bin\\", [], ["  <PropertyGroup><AssemblyName>WebsitePanel.EnterpriseServer.Client</AssemblyName></PropertyGroup>"]));
            await write(`${copy}/Sources/Client/PackagesProxy.cs`, ["namespace WebsitePanel.EnterpriseServer { public class esPackages { } }"]);
            await write(`${copy}/Sources/Portal/Portal.csproj`, built("bin\\", [["WebsitePanel.EnterpriseServer.Client", "..\\..\\Bin\\WebsitePanel.EnterpriseServer.Client.dll"]]));
            await write(`${copy}/Sources/Portal/Code/ES.cs`, ["using WebsitePanel.EnterpriseServer;", "namespace WebsitePanel.Portal { public class ES { public esPackages Packages; } }"]);
          }
          expect(await links("Trunk/Sources/Portal/Code/ES.cs")).toEqual(["Trunk/Sources/Client/PackagesProxy.cs"]);
          expect(await links("Releases/1.1.0/Sources/Portal/Code/ES.cs")).toEqual(["Releases/1.1.0/Sources/Client/PackagesProxy.cs"]);
        });

        it("reads the path as Windows does: either slash, any case; the assembly named after the project file when it names none, an .exe for a program", async () => {
          await write("Src/Core/Core.csproj", built("../../BIN/"));
          await write("Src/Core/Thing.cs", ["namespace Shop { public class Thing { } }"]);
          await write("Src/Tool/Tool.csproj", built("..\\..\\Bin\\", [], ["  <PropertyGroup><OutputType>WinExe</OutputType><AssemblyName>Shop.Tool</AssemblyName></PropertyGroup>"]));
          await write("Src/Tool/Runner.cs", ["namespace Shop { public class Runner { } }"]);
          await write("Src/App/App.csproj", built("bin\\", [["core", "..\\..\\bin\\core.DLL"], ["Shop.Tool", "..\\..\\Bin\\Shop.Tool.exe"]]));
          await write("Src/App/Uses.cs", ["namespace Shop { class Uses { Thing thing; Runner runner; } }"]);
          expect(await links("Src/App/Uses.cs")).toEqual(["Src/Core/Thing.cs", "Src/Tool/Runner.cs"]);
        });

        it("joins nothing where the path names no one project's build: a copy another build left in its own bin, a vendor's or a checked-in DLL, two projects building one file", async () => {
          await write("Bin/Shared.dll", ["MZ"]);
          await write("Base/Base.csproj", built("..\\Bin\\", [], ["  <PropertyGroup><AssemblyName>Shared</AssemblyName></PropertyGroup>"]));
          await write("Base/ProviderBase.cs", ["namespace Shop { public class ProviderBase { } }"]);
          await write("Twin/Twin.csproj", built("..\\Bin\\", [], ["  <PropertyGroup><AssemblyName>Shared</AssemblyName></PropertyGroup>"]));
          await write("Twin/Other.cs", ["namespace Shop { public class Other { } }"]);
          await write("Lib/Vendor.dll", ["MZ"]);
          await write("Server/Server.csproj", built("bin\\"));
          await write("CopyUser/CopyUser.csproj", built("bin\\", [["Shared", "..\\Server\\bin\\Shared.dll"], ["Vendor", "..\\Lib\\Vendor.dll"]]));
          await write("CopyUser/Provider.cs", ["namespace Shop { class Provider : ProviderBase { } }"]);
          await write("BothUser/BothUser.csproj", built("bin\\", [["Shared", "..\\Bin\\Shared.dll"]]));
          await write("BothUser/Provider.cs", ["namespace Shop { class Provider : ProviderBase { Other other; } }"]);
          expect(await links("CopyUser/Provider.cs")).toEqual([]);
          expect((await analyze("CopyUser/Provider.cs")).notices).toEqual([{ reason: "type names declared only outside the project's reach, left unlinked", subject: "ProviderBase" }]);
          expect(await links("BothUser/Provider.cs")).toEqual([]);
        });

        it("builds an SDK-style project's framework into a folder of its own under its OutputPath, unless it says not to", async () => {
          await write("Inst/Inst.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputPath>bin</OutputPath><TargetFrameworks>netstandard2.0;net48</TargetFrameworks></PropertyGroup></Project>"]);
          await write("Inst/Log.cs", ["namespace Shop { public class Log { } }"]);
          await write("Ctl/Ctl.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputPath>bin</OutputPath><AppendTargetFrameworkToOutputPath>false</AppendTargetFrameworkToOutputPath><TargetFramework>net48</TargetFramework></PropertyGroup></Project>"]);
          await write("Ctl/Menu.cs", ["namespace Shop { public class Menu { } }"]);
          await write("Mod/Mod.csproj", built("bin\\", [["Inst", "..\\Inst\\bin\\Inst.dll"], ["Ctl", "..\\Ctl\\bin\\Ctl.dll"]]));
          await write("Mod/Uses.cs", ["namespace Shop { class Uses { Log log; Menu menu; } }"]);
          await write("Net/Net.csproj", built("bin\\", [["Inst", "..\\Inst\\bin\\net48\\Inst.dll"]]));
          await write("Net/Uses.cs", ["namespace Shop { class Uses { Log log; } }"]);
          expect(await links("Mod/Uses.cs")).toEqual(["Ctl/Menu.cs"]);
          expect(await links("Net/Uses.cs")).toEqual(["Inst/Log.cs"]);
        });

        it("gives the compiler the one built assembly: what its project references is not passed on, from either form", async () => {
          await write("Data/Data.csproj", sdk());
          await write("Data/Row.cs", ["namespace Shop.Data { public class Row { } }"]);
          await write("Core/Core.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputPath>..\\Bin\\</OutputPath><AppendTargetFrameworkToOutputPath>false</AppendTargetFrameworkToOutputPath></PropertyGroup><ItemGroup><ProjectReference Include=\"../Data/Data.csproj\" /></ItemGroup></Project>"]);
          await write("Core/Order.cs", ["namespace Shop.Core { public class Order { } }"]);
          await write("Web/Web.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><Reference Include=\"Core\"><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Web/Startup.cs", ["using Shop.Core;", "using Shop.Data;", "namespace Shop { class Startup { Order order; Row row; } }"]);
          await write("Mid/Mid.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><Reference Include=\"Core\"><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Top/Top.csproj", sdk(["../Mid/Mid.csproj"]));
          await write("Top/Page.cs", ["using Shop.Core;", "namespace Shop { class Page { Order order; } }"]);
          expect(await links("Web/Startup.cs")).toEqual(["Core/Order.cs"]);
          expect(await links("Top/Page.cs")).toEqual([]);
        });

        // The second review of 2026-12-04 broke the reading of the build as MSBuild chooses it for one configuration a
        // second time (a name or an OutDir under a condition, a classic project's default Exe, an SDK Exe that builds a
        // .dll, a .winmd); the stop rule: what is read now is every name and every folder the project file writes.
        it("takes every name and folder a project file writes for its build, of any configuration and extension, %XX decoded", async () => {
          await write("Lib/Lib.csproj", built("bin\\Debug\\", [], ["  <PropertyGroup><OutDir>..\\Bin\\</OutDir><AssemblyName>Lib</AssemblyName></PropertyGroup>", "  <PropertyGroup Condition=\" '$(Configuration)' == 'Mono' \"><AssemblyName>Lib.Mono</AssemblyName></PropertyGroup>"]));
          await write("Lib/Widget.cs", ["namespace Shop { public class Widget { } }"]);
          await write("Rid/Rid.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><RuntimeIdentifier>win-x86</RuntimeIdentifier><OutputPath>..\\Bin\\</OutputPath></PropertyGroup></Project>"]);
          await write("Rid/Gadget.cs", ["namespace Shop { public class Gadget { } }"]);
          await write("Space/Space.csproj", built("..\\Bin\\", [], ["  <PropertyGroup><AssemblyName>My Lib</AssemblyName><OutputType>winmdobj</OutputType></PropertyGroup>"]));
          await write("Space/Gizmo.cs", ["namespace Shop { public class Gizmo { } }"]);
          await write("Imp/Imp.csproj", ["<Project><Import Project=\"Sdk.props\" Sdk=\"Microsoft.NET.Sdk\" /><PropertyGroup><AssemblyName></AssemblyName><TargetFramework>net48</TargetFramework><OutputPath>..\\Bin\\</OutputPath></PropertyGroup></Project>"]);
          await write("Imp/Part.cs", ["namespace Shop { public class Part { } }"]);
          await write("Old/Old.csproj", built("bin\\", [["Lib", "..\\Lib\\bin\\Debug\\Lib.dll"], ["Lib.Mono", "..\\Bin\\Lib.Mono.dll"], ["Rid", "..\\Bin\\net8.0\\Rid.dll"]]));
          await write("Old/Uses.cs", ["namespace Shop { class Uses { Widget widget; Gadget gadget; } }"]);
          await write("App/App.csproj", built("bin\\", [["Lib", "..\\Bin\\Lib.exe"], ["Rid", "..\\Bin\\net8.0\\win-x86\\Rid.dll"], ["My Lib", "..\\Bin\\My%20Lib.winmd"], ["Imp", "..\\Bin\\net48\\Imp.dll"]]));
          await write("App/Uses.cs", ["namespace Shop { class Uses { Widget widget; Gadget gadget; Gizmo gizmo; Part part; } }"]);
          expect(await links("Old/Uses.cs")).toEqual(["Lib/Widget.cs", "Rid/Gadget.cs"]);
          expect(await links("App/Uses.cs")).toEqual(["Imp/Part.cs", "Lib/Widget.cs", "Rid/Gadget.cs", "Space/Gizmo.cs"]);
        });

        // The second review: MSBuild takes a hint path's file only when its assembly is the reference's, and the last
        // HintPath a reference writes.
        it("joins only where the reference names the file's own assembly, by the last HintPath it writes", async () => {
          await write("Core/Core.csproj", built("..\\Bin\\"));
          await write("Core/Thing.cs", ["namespace Shop { public class Thing { } }"]);
          await write("Other/Other.csproj", built("bin\\", [["Vendor.Core", "..\\Bin\\Core.dll"]]));
          await write("Other/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          await write("Last/Last.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"Core\"><HintPath>..\\lib\\Core.dll</HintPath><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Last/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          await write("First/First.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"Core\"><HintPath>..\\Bin\\Core.dll</HintPath><HintPath>..\\lib\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("First/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          expect(await links("Other/Uses.cs")).toEqual([]);
          expect(await links("Last/Uses.cs")).toEqual(["Core/Thing.cs"]);
          expect(await links("First/Uses.cs")).toEqual([]);
        });

        // The review's generator: a Bin above the scanned folder (WebsitePanel's Sources scanned alone) is compared as
        // text and joined; an output the text does not place still makes its project a namesake, said and not joined.
        it("joins through a Bin folder above the scanned one, and says a reference to a project whose output it cannot place", async () => {
          await write("Lib/Lib.csproj", built("..\\..\\Bin\\"));
          await write("Lib/Widget.cs", ["namespace Lib { public class Widget { } }"]);
          await write("Dir/Dir.csproj", built("$(SolutionDir)Bin\\"));
          await write("Dir/Part.cs", ["namespace Lib { public class Part { } }"]);
          await write("Sdk/Sdk.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><TargetFramework>net48</TargetFramework></PropertyGroup></Project>"]);
          await write("Sdk/Piece.cs", ["namespace Lib { public class Piece { } }"]);
          await write("App/App.csproj", built("bin\\", [["Lib", "..\\..\\Bin\\Lib.dll"], ["Dir", "..\\Bin\\Dir.dll"], ["Sdk", "..\\Sdk\\bin\\Debug\\net48\\Sdk.dll"]]));
          await write("App/User.cs", ["using Lib;", "namespace App { class User { Widget w; Part p; Piece q; } }"]);
          expect(await links("App/User.cs")).toEqual(["Lib/Widget.cs"]);
        });

        // The third review: MSBuild takes a hint's file for a reference naming a version only where the file is of it,
        // which the text does not say; and a project that may build anywhere may build the very file a reference names.
        it("joins no reference that names a version it does not let go of, nor one a project of unplaced output may build", async () => {
          await write("Core/Core.csproj", built("..\\Bin\\"));
          await write("Core/Thing.cs", ["namespace Shop { public class Thing { } }"]);
          await write("Pinned/Pinned.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"Core, Version=1.0.0.0, Culture=neutral\"><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Pinned/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          await write("Loose/Loose.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"Core, Version=1.0.0.0, Culture=neutral\"><SpecificVersion>False</SpecificVersion><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Loose/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          await write("Shared/Shared.csproj", built("$(SolutionDir)Bin\\", [], ["  <PropertyGroup><AssemblyName>Shared</AssemblyName></PropertyGroup>"]));
          await write("Shared/Part.cs", ["namespace Shop { public class Part { } }"]);
          await write("Old/Old.csproj", built("..\\Bin\\", [], ["  <PropertyGroup><AssemblyName>Shared</AssemblyName></PropertyGroup>"]));
          await write("Old/Part.cs", ["namespace Shop { public class Part { } }"]);
          await write("App/App.csproj", built("bin\\", [["Shared", "..\\Bin\\Shared.dll"]]));
          await write("App/Uses.cs", ["namespace Shop { class Uses { Part part; } }"]);
          expect(await links("Pinned/Uses.cs")).toEqual([]);
          expect(await links("Loose/Uses.cs")).toEqual(["Core/Thing.cs"]);
          expect(await links("App/Uses.cs")).toEqual([]);
        });

        it("reads no reference a comment holds, and follows no path written with a property", async () => {
          await write("Core/Core.csproj", built("..\\Bin\\"));
          await write("Core/Thing.cs", ["namespace Shop { public class Thing { } }"]);
          await write("App/App.csproj", built("bin\\", [["Core", "$(SolutionDir)Bin\\Core.dll"]], ["  <!-- <ItemGroup><Reference Include=\"Core\"><HintPath>..\\Bin\\Core.dll</HintPath></Reference></ItemGroup> -->"]));
          await write("App/Uses.cs", ["namespace Shop { class Uses { Thing thing; } }"]);
          expect(await links("App/Uses.cs")).toEqual([]);
        });

        it("reads MSBuild 15 attribute HintPath and SpecificVersion, decoded %XX in Include, blocks when an unnamed project builds into the same folder, and does not self-block when one project mixes placed and unplaced outputs", async () => {
          await write("Lib/Lib.csproj", [
            "<Project ToolsVersion=\"4.0\">",
            "  <PropertyGroup><AssemblyName>My%20Lib</AssemblyName></PropertyGroup>",
            "  <PropertyGroup Condition=\" '$(Configuration)' == 'Debug' \"><OutputPath>..\\Bin\\</OutputPath></PropertyGroup>",
            "  <PropertyGroup Condition=\" '$(Configuration)' == 'Release' \"><OutputPath>$(SolutionDir)Bin\\</OutputPath></PropertyGroup>",
            "</Project>"
          ]);
          await write("Lib/Widget.cs", ["namespace Shop { public class Widget { } }"]);
          await write("Attr/Attr.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><Reference include=\"My%20Lib, Version=1.0.0.0\" SpecificVersion=\"false\" HintPath=\"..\\Bin\\My%20Lib.dll\" /></ItemGroup></Project>"]);
          await write("Attr/Uses.cs", ["namespace Shop { class Uses { Widget w; } }"]);
          await write("Named/Named.csproj", built("..\\Shared\\"));
          await write("Named/Part.cs", ["namespace Shop { public class Part { } }"]);
          await write("Dynamic/Dynamic.csproj", built("..\\Shared\\", [], ["  <PropertyGroup><AssemblyName>$(RootNamespace)</AssemblyName></PropertyGroup>"]));
          await write("Dynamic/Hidden.cs", ["namespace Shop { public class Hidden { } }"]);
          await write("Caller/Caller.csproj", built("bin\\", [["Named", "..\\Shared\\Named.dll"]]));
          await write("Caller/Uses.cs", ["namespace Shop { class Uses { Part p; } }"]);
          expect(await links("Attr/Uses.cs")).toEqual(["Lib/Widget.cs"]);
          expect(await links("Caller/Uses.cs")).toEqual([]);
        });

        it("reads file-based ASP.NET Web Site projects and their ProjectReferences from Visual Studio solutions", async () => {
          for (const copy of ["Coded", "Designer"]) {
            await write(`${copy}/Common/Common.csproj`, built("bin\\"));
            await write(`${copy}/Common/Vendor.cs`, ["namespace Purchase { public class Vendor { } }"]);
            await write(`${copy}/Site/Default.aspx.cs`, ["namespace Purchase.Web { public class Default { Vendor v; } }"]);
            await write(`${copy}/Purchase.sln`, [
              "Microsoft Visual Studio Solution File, Format Version 11.00",
              "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Common\", \"Common\\Common.csproj\", \"{11111111-1111-1111-1111-111111111111}\"",
              "EndProject",
              "Project(\"{E24C65DC-7377-472B-9ABA-BC803B73C61A}\") = \"Site\", \"Site\\\", \"{22222222-2222-2222-2222-222222222222}\"",
              "\tProjectSection(WebsiteProperties) = preProject",
              "\t\tProjectReferences = \"{11111111-1111-1111-1111-111111111111}|Common.dll;\"",
              "\tEndProjectSection",
              "EndProject"
            ]);
          }
          // IIS-URL Web Site entry resolved through Debug.AspNetCompiler.PhysicalPath.
          await write("Iis/Core/Core.csproj", built("bin\\"));
          await write("Iis/Core/Order.cs", ["namespace Iis { public class Order { } }"]);
          await write("Iis/Portal/Home.aspx.cs", ["namespace Iis.Portal { public class Home { Order o; } }"]);
          await write("Iis/Iis.sln", [
            "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Core\", \"Core\\Core.csproj\", \"{33333333-3333-3333-3333-333333333333}\"",
            "EndProject",
            "Project(\"{E24C65DC-7377-472B-9ABA-BC803B73C61A}\") = \"http://localhost/Portal\", \"http://localhost/Portal\", \"{44444444-4444-4444-4444-444444444444}\"",
            "\tProjectSection(WebsiteProperties) = preProject",
            "\t\tProjectReferences = \"{33333333-3333-3333-3333-333333333333}|Core.dll;\"",
            "\t\tDebug.AspNetCompiler.PhysicalPath = \"Portal\\\"",
            "\tEndProjectSection",
            "EndProject"
          ]);
          expect(await links("Coded/Site/Default.aspx.cs")).toEqual(["Coded/Common/Vendor.cs"]);
          expect(await links("Designer/Site/Default.aspx.cs")).toEqual(["Designer/Common/Vendor.cs"]);
          expect(await links("Iis/Portal/Home.aspx.cs")).toEqual(["Iis/Core/Order.cs"]);
        });

        // Independent adversarial review (2026-12-05): MSBuild / Roslyn oracle cases for SDK output folders,
        // PublicKeyToken, single-quoted attributes, %XX escapes on ProjectReference, Include="Lib.dll", Aliases, and Web Sites.
        it("honors SDK AppendTargetFrameworkToOutputPath/RuntimeIdentifier combinations, PublicKeyToken, single-quoted and escaped references, Aliases, and Web Site PhysicalPath/transitivity", async () => {
          // 1.3A: Unconditional AppendTargetFrameworkToOutputPath=false without RID must NOT match phantom net48 subfolder.
          await write("NoTfm/NoTfm.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><TargetFramework>net48</TargetFramework><OutputPath>..\\BinA\\</OutputPath><AppendTargetFrameworkToOutputPath>false</AppendTargetFrameworkToOutputPath></PropertyGroup></Project>"]);
          await write("NoTfm/Alpha.cs", ["namespace R13 { public class Alpha { } }"]);
          await write("GhostA/GhostA.csproj", built("bin\\", [["NoTfm", "..\\BinA\\net48\\NoTfm.dll"]]));
          await write("GhostA/Use.cs", ["namespace R13 { class Use { Alpha a; } }"]);
          await write("RealA/RealA.csproj", built("bin\\", [["NoTfm", "..\\BinA\\NoTfm.dll"]]));
          await write("RealA/Use.cs", ["namespace R13 { class Use { Alpha a; } }"]);

          // 1.3B: Unconditional AppendTargetFrameworkToOutputPath=false WITH RID builds into BinB/linux-x64, NOT BinB/net10.0.
          await write("RidBare/RidBare.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><TargetFramework>net10.0</TargetFramework><RuntimeIdentifier>linux-x64</RuntimeIdentifier><OutputPath>..\\BinB\\</OutputPath><AppendTargetFrameworkToOutputPath>false</AppendTargetFrameworkToOutputPath></PropertyGroup></Project>"]);
          await write("RidBare/Beta.cs", ["namespace R13 { public class Beta { } }"]);
          await write("RealB/RealB.csproj", built("bin\\", [["RidBare", "..\\BinB\\linux-x64\\RidBare.dll"]]));
          await write("RealB/Use.cs", ["namespace R13 { class Use { Beta b; } }"]);
          await write("GhostB/GhostB.csproj", built("bin\\", [["RidBare", "..\\BinB\\net10.0\\RidBare.dll"]]));
          await write("GhostB/Use.cs", ["namespace R13 { class Use { Beta b; } }"]);

          // 1.3C: Conditional AppendRuntimeIdentifierToOutputPath=false must not wipe Debug's RID output.
          await write("CondRid/CondRid.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><TargetFramework>net10.0</TargetFramework><RuntimeIdentifier>linux-x64</RuntimeIdentifier><OutputPath>..\\BinC\\</OutputPath><AppendRuntimeIdentifierToOutputPath Condition=\"'$(Configuration)'=='Release'\">false</AppendRuntimeIdentifierToOutputPath></PropertyGroup></Project>"]);
          await write("CondRid/Gamma.cs", ["namespace R13 { public class Gamma { } }"]);
          await write("RealC/RealC.csproj", built("bin\\", [["CondRid", "..\\BinC\\net10.0\\linux-x64\\CondRid.dll"]]));
          await write("RealC/Use.cs", ["namespace R13 { class Use { Gamma g; } }"]);

          // 1.4: Strong-named PublicKeyToken without Version= and without SpecificVersion=False must NOT join.
          await write("Signed/Signed.csproj", built("..\\BinD\\"));
          await write("Signed/Delta.cs", ["namespace R14 { public class Delta { } }"]);
          await write("Pkt/Pkt.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"Signed, Culture=neutral, PublicKeyToken=b77a5c561934e089\"><HintPath>..\\BinD\\Signed.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("Pkt/Use.cs", ["namespace R14 { class Use { Delta d; } }"]);

          // 1.5 + 2.7 + 1.15: Single-quoted ReferenceOutputAssembly='false', %20-escaped ProjectReference, Include="Lib.dll", and Aliases.
          await write("My Lib/My Lib.csproj", built("..\\BinE\\"));
          await write("My Lib/Eps.cs", ["namespace R15 { public class Eps { } }"]);
          await write("NoOut/NoOut.csproj", built("bin\\"));
          await write("NoOut/Zeta.cs", ["namespace R15 { public class Zeta { } }"]);
          await write("SingleQ/SingleQ.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><ProjectReference Include='..\\NoOut\\NoOut.csproj' ReferenceOutputAssembly='false' /><ProjectReference Include='..\\My%20Lib\\My%20Lib.csproj' /></ItemGroup></Project>"]);
          await write("SingleQ/Use.cs", ["namespace R15 { class Use { Eps e; Zeta z; } }"]);
          await write("WithDll/WithDll.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"My Lib.dll\"><HintPath>..\\BinE\\My Lib.dll</HintPath></Reference></ItemGroup></Project>"]);
          await write("WithDll/Use.cs", ["namespace R15 { class Use { Eps e; } }"]);
          await write("Aliased/Aliased.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><Reference Include=\"My Lib\"><HintPath>..\\BinE\\My Lib.dll</HintPath><Aliases>ExtAlias</Aliases></Reference></ItemGroup></Project>"]);
          await write("Aliased/Use.cs", ["namespace R15 { class Use { Eps e; } }"]);

          // 2.8: Custom config PhysicalPath, IIS Express virtual name, and transitive Web Site reach.
          await write("Ws/Core/Core.csproj", built("bin\\"));
          await write("Ws/Core/Deep.cs", ["namespace WsNs { public class Deep { } }"]);
          await write("Ws/Mid/Mid.csproj", ["<Project ToolsVersion=\"4.0\"><ItemGroup><ProjectReference Include=\"..\\Core\\Core.csproj\" /></ItemGroup></Project>"]);
          await write("Ws/Mid/Middle.cs", ["namespace WsNs { public class Middle { } }"]);
          await write("Ws/Portal/Page.aspx.cs", ["namespace WsNs.Web { public class Page { Middle m; Deep d; } }"]);
          await write("Ws/Ws.sln", [
            "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Core\", \"Core\\Core.csproj\", \"{A1111111-1111-1111-1111-111111111111}\"",
            "EndProject",
            "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Mid\", \"Mid\\Mid.csproj\", \"{A2222222-2222-2222-2222-222222222222}\"",
            "EndProject",
            "Project(\"{E24C65DC-7377-472B-9ABA-BC803B73C61A}\") = \"localhost_12345\", \"localhost_12345\", \"{A3333333-3333-3333-3333-333333333333}\"",
            "\tProjectSection(WebsiteProperties) = preProject",
            "\t\tProjectReferences = \"{A2222222-2222-2222-2222-222222222222}|Mid.dll;\"",
            "\t\tStaging.AspNetCompiler.PhysicalPath = \"Portal\\\"",
            "\tEndProjectSection",
            "EndProject"
          ]);

          expect(await links("GhostA/Use.cs")).toEqual([]);
          expect(await links("RealA/Use.cs")).toEqual(["NoTfm/Alpha.cs"]);
          expect(await links("RealB/Use.cs")).toEqual(["RidBare/Beta.cs"]);
          expect(await links("GhostB/Use.cs")).toEqual([]);
          expect(await links("RealC/Use.cs")).toEqual(["CondRid/Gamma.cs"]);
          expect(await links("Pkt/Use.cs")).toEqual([]);
          expect(await links("SingleQ/Use.cs")).toEqual(["My Lib/Eps.cs"]);
          expect(await links("WithDll/Use.cs")).toEqual(["My Lib/Eps.cs"]);
          expect(await links("Aliased/Use.cs")).toEqual([]);
          expect(await links("Ws/Portal/Page.aspx.cs")).toEqual(["Ws/Core/Deep.cs", "Ws/Mid/Middle.cs"]);
        });
      });

      describe("a name in a string or a variable (Probes/what-a-file-sees)", () => {
        // Microsoft's WCF samples: every sample's generated `Properties/Resources.cs` names `"Properties.Resources"` in a
        // string, and each was linked to the 158 other samples' until the string was read from the file's own project out.
        it("takes a type named in a string from the file's own project before its references, its output and the scan", async () => {
          for (const sample of ["One", "Two"]) {
            await write(`${sample}/${sample}.csproj`, sdk());
            await write(`${sample}/Properties/Resources.cs`, ["namespace Properties { class Resources { object m = new System.Resources.ResourceManager(\"Properties.Resources\", typeof(Resources).Assembly); } }"]);
            await write(`${sample}/Properties/Loader.cs`, ["namespace Properties { class Loader { object t = System.Type.GetType(\"Properties.Resources\"); } }"]);
          }
          expect(await links("One/Properties/Resources.cs")).toEqual([]);
          expect(await links("One/Properties/Loader.cs")).toEqual(["One/Properties/Resources.cs"]);
        });

        // DNN's library loads `DotNetNuke.Web.Mvc.MvcModuleControlFactory` from an assembly it does not reference.
        // The stop rule's reading (the fourth review): where else a program loads a bare name from is not in the text, so a
        // name only another project declares is said, DNN's MVC factory loaded from beside the library among them.
        it("says, and does not draw, a type named in a string that only another project declares", async () => {
          await write("Library/Library.csproj", sdk());
          await write("Library/Factory.cs", ["namespace Dnn { class Factory { object a = Reflection.CreateType(\"Dnn.Mvc.MvcFactory\"); object b = System.Type.GetType(\"Dnn.Twice.Thing\", true); } }"]);
          await write("Mvc/Mvc.csproj", sdk(["../Library/Library.csproj"]));
          await write("Mvc/MvcFactory.cs", ["namespace Dnn.Mvc { public class MvcFactory { } }"]);
          await write("Left/Left.csproj", sdk());
          await write("Left/Thing.cs", ["namespace Dnn.Twice { public class Thing { } }"]);
          await write("Right/Right.csproj", sdk());
          await write("Right/Thing.cs", ["namespace Dnn.Twice { public class Thing { } }"]);
          const analysis = await analyze("Library/Factory.cs");
          expect(analysis.dependencies.filter((entry) => entry.resolvedPath)).toEqual([]);
          expect(analysis.notices?.map((notice) => `${notice.reason}: ${notice.subject}`).sort()).toEqual([
            "type names declared only outside the project's reach, left unlinked: Dnn.Mvc.MvcFactory",
            "type names declared only outside the project's reach, left unlinked: Dnn.Twice.Thing"
          ]);
        });

        // WebsitePanel's CRM proxy declares classes named `service`, `site`, `list`; mojoPortal declares a page `layout`.
        it("reads a name written where a value stands as the file's variable of that name, not a type of it", async () => {
          await write("Crm/Crm.csproj", sdk());
          await write("Crm/CRMProxy.cs", ["namespace Hosting { public partial class site { } public partial class list { } public partial class layout { } }"]);
          await write("Crm/MailList.cs", ["namespace Hosting { public class MailList { public bool Open; } public class WebSite { public string Version; } }"]);
          await write("Crm/Provider.cs", [
            "namespace Hosting {",
            "  class Provider {",
            "    private string layout = string.Empty;",
            "    public string Layout { get { return layout; } }",
            "    void Run(WebSite site) { site.Version = \"7\"; MailList list = new MailList(); list.Open = true; }",
            "  }",
            "}"
          ]);
          await write("Crm/Maker.cs", ["namespace Hosting { class Maker { object Make() { var made = new site(); return made; } } }"]);
          expect(await links("Crm/Provider.cs")).toEqual(["Crm/MailList.cs"]);
          expect(await links("Crm/Maker.cs")).toEqual(["Crm/CRMProxy.cs"]);
        });

        // The third and fourth reviews broke two readings of which one C# takes, the variable in scope or the type (each
        // answer Roslyn's). By the stop rule: where a name standing as a value is also a variable the file declares, it
        // is said and not drawn, unless the variable's declaration writes the type's own name ("Color Color").
        it("says a name standing as a value that the file also declares as a variable, and draws it only where the variable is typed by that name", async () => {
          await write("P/P.csproj", sdk());
          await write("P/site.cs", ["namespace N { public class site { public static int Count; public static site Active; } }"]);
          await write("P/Status.cs", ["namespace N { public class Status { public static Status Active; } }"]);
          await write("P/Repo.cs", ["namespace N { public static class Repo { public static Status Load() => null; } }"]);
          await write("P/OtherMethod.cs", ["namespace N { class OtherMethod { void A() { int site = 1; } int B() { return site.Count; } } }"]);
          await write("P/Inferred.cs", ["namespace N { class Inferred { bool B() { var Status = Repo.Load(); return Status == Status.Active; } } }"]);
          await write("P/Named.cs", ["namespace N { class Named { Status Status; bool B() { return Status == Status.Active; } } }"]);
          await write("P/Places.cs", [
            "namespace N {",
            "  class Places {",
            "    async System.Threading.Tasks.Task M(object site, object[] list, int k) {",
            "      var a = site?.ToString(); System.Func<object> f = () => site; foreach (var x in (object[])site) { }",
            "      var c = (int)site; var d = site is null; var e = new { site }; await (System.Threading.Tasks.Task)site;",
            "      object o = site; for (; site != null; ) { } var s = k switch { 1 => site, _ => null }; var q = from v in list select site;",
            "    }",
            "  }",
            "}"
          ]);
          const otherMethod = await analyze("P/OtherMethod.cs");
          expect(otherMethod.dependencies.filter((entry) => entry.resolvedPath)).toEqual([]);
          expect(otherMethod.notices).toEqual([{ reason: "names that may be the file's variable or a type, left unlinked", subject: "site.Count" }]);
          expect(await links("P/Inferred.cs")).toEqual(["P/Repo.cs"]);
          expect(await links("P/Named.cs")).toEqual(["P/Status.cs"]);
          expect(await links("P/Places.cs")).toEqual([]);
        });

        // The third review: reflection loads by the full name as written, and an assembly-qualified name from that
        // assembly (DNN's `Type.GetType("DotNetNuke.Common.Globals, DotNetNuke")`, the library its caller does not
        // reference; mojoPortal's `"mojoPortal.Web.Caching.MemoryCacheAdapter, mojoPortal.Web"`, a lowercase first name).
        it("reads a type named in a string by its full name, from the assembly it names where it names one", async () => {
          await write("Web/Web.csproj", sdk());
          await write("Web/Models.cs", ["namespace App.Models { public class User { } }"]);
          await write("Web/Page.cs", ["namespace App.Web { class Page { object a = System.Type.GetType(\"Models.User\"); object b = System.Type.GetType(\"Dnn.Common.Globals, DnnLib\"); string c = \"mojo.Caching.Adapter, mojo.Web\"; } }"]);
          await write("Far/Far.csproj", sdk());
          await write("Far/User.cs", ["namespace Models { public class User { } }"]);
          await write("Lib/Lib.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><AssemblyName>DnnLib</AssemblyName></PropertyGroup></Project>"]);
          await write("Lib/Globals.cs", ["namespace Dnn.Common { public class Globals { } }"]);
          await write("Copy/Copy.csproj", sdk());
          await write("Copy/Globals.cs", ["namespace Dnn.Common { public class Globals { } }"]);
          await write("Mojo/Mojo.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><AssemblyName>mojo.Web</AssemblyName></PropertyGroup></Project>"]);
          await write("Mojo/Adapter.cs", ["namespace mojo.Caching { public class Adapter { } }"]);
          const page = await analyze("Web/Page.cs");
          expect(page.dependencies.map((entry) => entry.resolvedPath ?? entry.specifier)).toEqual(["Lib/Globals.cs", "Mojo/Adapter.cs"]);
          expect(page.notices).toEqual([{ reason: "type names declared only outside the project's reach, left unlinked", subject: "Models.User" }]);
        });

        it("skips method calls, initializer/pattern member names, and labels as type uses while keeping partial-class peer calls, qualified Color-Color checks, LINQ query variables, and reflection generic arity", async () => {
          await write("P/P.csproj", sdk());
          await write("P/Types.cs", [
            "namespace Other { public class Status { public static Status Active; } }",
            "namespace N {",
            "  public class Status { public static Status Active; }",
            "  public class Text { }",
            "  public class Message { }",
            "  public class Name { }",
            "  public class Mode { }",
            "  public class MyLabel { }",
            "  public class RightType { public static int Value = 1; }",
            "  public class Repo { }",
            "  public class Repo<T> { }",
            "  public record Box(string Name, int Mode);",
            "  public class Widget { public string Text; }",
            "}"
          ]);
          await write("P/Members.cs", [
            "namespace N {",
            "  class Members {",
            "    int Status() => 0;",
            "    void Run(Box b, object o) {",
            "      var k = Status();",
            "      var w = new Widget { Text = \"a\" };",
            "      var anon = new { Message = 1 };",
            "      var copy = b with { Name = \"x\" };",
            "      var pat = o is { Mode: 1 };",
            "      MyLabel: if (k > 0) goto MyLabel;",
            "    }",
            "  }",
            "}"
          ]);
          // Partial peer method call must still link to peer half even though bare calls are not type uses.
          await write("P/Page.cs", ["namespace N { public partial class Page { void Run() { Helper(); } } }"]);
          await write("P/Page.Peer.cs", ["namespace N { public partial class Page { public void Helper() { } } }"]);
          // Qualified variable type `Other.Status Status` does not satisfy the unqualified Color-Color exception for `N.Status`.
          await write("P/Qualified.cs", ["namespace N { class Qualified { Other.Status Status; object M() => Status.Active; } }"]);
          // LINQ query variables suppress false type links while RHS expressions (`RightType.Value`) still link.
          await write("P/Query.cs", [
            "using System.Linq;",
            "namespace N {",
            "  class Query {",
            "    void M(object[] xs, object[] ys) {",
            "      var a = from x in xs select x into Status select Status.ToString();",
            "      var b = from x in xs let Status = RightType.Value select Status;",
            "      var c = from x in xs join object Status in ys on RightType.Value equals Status.GetHashCode() into Mode select Mode;",
            "    }",
            "  }",
            "}"
          ]);
          // Reflection generic arity disambiguates Repo vs Repo<T> and handles closed generic arguments with commas.
          await write("P/RepoPlain.cs", ["namespace Gen { public class Repo { } }"]);
          await write("P/RepoGeneric.cs", ["namespace Gen { public class Repo<T> { } }"]);
          await write("P/OnlyPlain.cs", ["namespace Gen { public class Plain { } }"]);
          await write("P/Reflect.cs", [
            "namespace Gen {",
            "  class Reflect {",
            "    object a = System.Type.GetType(\"Gen.Repo`1\");",
            "    object b = System.Type.GetType(\"Gen.Repo`1[[System.Int32, mscorlib]], P\");",
            "    object c = System.Type.GetType(\"Gen.Plain`1\");",
            "  }",
            "}"
          ]);
          const members = await analyze("P/Members.cs");
          expect(members.dependencies.filter((entry) => entry.resolvedPath).map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual(["P/Types.cs:Box,Widget"]);
          expect(members.notices).toBeUndefined();
          expect(await links("P/Page.cs")).toEqual(["P/Page.Peer.cs"]);
          const qualified = await analyze("P/Qualified.cs");
          expect(qualified.notices).toEqual([{ reason: "names that may be the file's variable or a type, left unlinked", subject: "Status.Active" }]);
          const query = await analyze("P/Query.cs");
          expect(query.dependencies.filter((entry) => entry.resolvedPath).map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual(["P/Types.cs:RightType"]);
          expect(query.notices?.map((notice) => notice.subject).sort()).toEqual(["Mode", "Status", "Status.GetHashCode", "Status.ToString"]);
          const reflect = await analyze("P/Reflect.cs");
          expect(reflect.dependencies.filter((entry) => entry.resolvedPath)).toEqual([{ specifier: "P/RepoGeneric.cs", resolvedPath: "P/RepoGeneric.cs", symbols: ["Repo"], kind: "import" }]);
          expect(reflect.notices).toBeUndefined();
        });

        // Independent adversarial review (2026-12-05): Roslyn-verified false-line and missed-true-line cases.
        it("guards params, generic method calls, extended property patterns, method groups, (ident) - 1, cross-namespace Color-Color, and type parameters; keeps this.httpClient, is-pattern types, global::, partial peer initializers, and using static", async () => {
          await write("R/R.csproj", sdk());
          await write("R/Status.cs", ["namespace R { public class Status { public static int Length => 1; } }"]);
          await write("R/GlobalStatus.cs", ["public class GlobalStatus { public static int Ok => 1; }"]);
          await write("R/Box.cs", ["namespace R { public class Box<T> { } public class Cargo { } }"]);
          await write("R/Sub.cs", ["namespace R { public class Sub { public static int Target = 1; } }"]);
          await write("R/Item.cs", ["namespace R { public class Inner { public int Target { get; set; } } public class Item { public Inner Sub { get; set; } } }"]);
          await write("R/ModelOrder.cs", ["namespace Model { public class Order { } }"]);
          await write("R/OtherStatus.cs", ["namespace Other { public class Status { } }"]);
          await write("R/MathHelpers.cs", ["namespace R { public static class MathHelpers { public static int Double(int x) => x * 2; } }"]);

          // 1.6: params parameter + 1.7: generic method call + 1.8: extended property pattern + 1.9: method group + 1.10: (Status) - 1 + 1.15: type param
          await write("R/Params.cs", ["namespace R { class Params { int Run(params int[] Status) => Status.Length; } }"]);
          await write("R/GenCall.cs", ["namespace R { class GenCall { void Box<T>() { } void Run() { Box<Cargo>(); } } }"]);
          await write("R/ExtPat.cs", ["namespace R { class ExtPat { bool Check(Item item) => item is { Sub.Target: 2 }; } }"]);
          await write("R/MethGrp.cs", ["using System; namespace R { class MethGrp { void Status() { } void Run() { Action a = Status; } } }"]);
          await write("R/ParenSub.cs", ["namespace R { class ParenSub { int Run(int Status) => (Status) - 1; } }"]);
          await write("R/TypeParam.cs", ["namespace R { class Holder<Status> { public Status Value; } }"]);
          // 1.12: Color-Color declared in namespace Local must NOT leak into namespace ConsumerNs using Other.
          await write("R/CrossNs.cs", [
            "namespace Local { public class Status { } public class BaseHolder { public Status Status; } }",
            "namespace ConsumerNs { using Other; public class Derived : Local.BaseHolder { public string Run() => Status.ToString(); } }"
          ]);

          // 2.2: `x is Status` and `x is Model.Order` beat local variables; `switch` with `const int Status` stays guarded.
          await write("R/IsPat.cs", ["namespace R { class IsPat { int Status; int Model; bool A(object x) => x is Status; bool B(object x) => x is Model.Order; } }"]);
          await write("R/SwitchConst.cs", ["namespace R { class SwitchConst { const int Status = 1; int M(object x) => x switch { Status => 1, _ => 0 }; } }"]);
          // 2.3: `global::GlobalStatus.Ok` beats local `int GlobalStatus`.
          await write("R/GlobalUse.cs", ["namespace R { class GlobalUse { int Run(int GlobalStatus) => global::GlobalStatus.Ok + GlobalStatus; } }"]);
          // 2.4: partial peer members in object initializer, `with`, and property pattern.
          await write("R/Order.Part1.cs", [
            "namespace R {",
            "  public partial record Order {",
            "    public Order Make() => new Order { PeerProp = 42 };",
            "    public Order Clone() => this with { PeerProp = 42 };",
            "    public bool Check() => this is { PeerProp: 42 };",
            "  }",
            "}"
          ]);
          await write("R/Order.Part2.cs", ["namespace R { public partial record Order { public int PeerProp { get; set; } } }"]);
          // 2.5: `using static R.MathHelpers;`.
          await write("R/UsingStatic.cs", ["using static R.MathHelpers; namespace R { class UsingStatic { int Run(int x) => Double(x); } }"]);
          // 2.1 + 1.6B: `this.http.GetStringAsync(...)` links, while `params FakeList client` breaks HttpClient purity.
          await write("R/ThisHttp.cs", ["using System.Net.Http; namespace R { class ThisHttp { private readonly HttpClient http; void Go() { this.http.GetStringAsync(\"/api/orders\"); } } }"]);
          await write("R/SneakyHttp.cs", ["using System.Net.Http; namespace R { class SneakyHttp { private readonly HttpClient client; void Sneaky(params FakeList[] client) { client.GetStringAsync(\"/api/orders\"); } } }"]);

          const routeIndex = new Map<string, ResolvedSymbolLocation[]>([
            ["GET api/orders", [{ sourcePath: "R/OrdersController.cs", anchor: "a", kind: "route" }]]
          ]);

          expect(await links("R/Params.cs")).toEqual([]);
          expect((await analyze("R/GenCall.cs")).dependencies.filter((entry) => entry.resolvedPath).map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual(["R/Box.cs:Cargo"]);
          expect(await links("R/ExtPat.cs")).toEqual(["R/Item.cs"]);
          expect(await links("R/MethGrp.cs")).toEqual([]);
          expect(await links("R/ParenSub.cs")).toEqual([]);
          expect(await links("R/TypeParam.cs")).toEqual([]);
          expect(await links("R/CrossNs.cs")).toEqual([]);
          expect(await links("R/IsPat.cs")).toEqual(["R/ModelOrder.cs", "R/Status.cs"]);
          expect(await links("R/SwitchConst.cs")).toEqual([]);
          expect(await links("R/GlobalUse.cs")).toEqual(["R/GlobalStatus.cs"]);
          expect(await links("R/Order.Part1.cs")).toEqual(["R/Order.Part2.cs"]);
          expect(await links("R/UsingStatic.cs")).toEqual(["R/MathHelpers.cs"]);
          expect((await analyze("R/ThisHttp.cs", routeIndex)).dependencies.filter((entry) => entry.resolvedPath).map((entry) => entry.resolvedPath)).toEqual(["R/OrdersController.cs"]);
          expect((await analyze("R/SneakyHttp.cs", routeIndex)).dependencies.filter((entry) => entry.resolvedPath).map((entry) => entry.resolvedPath)).toEqual([]);
        });
      });

      it("keeps today's reading for a file no project holds, except that several namesakes draw nothing", async () => {
        await write("Lib/Thing.cs", ["namespace Shop { public class Thing { } public class Only { } }"]);
        await write("Other/Thing.cs", ["namespace Shop { public class Thing { } }"]);
        await write("Loose.cs", ["namespace Shop { class Loose { Thing thing; Only only; } }"]);

        expect(await links("Loose.cs")).toEqual(["Lib/Thing.cs"]);
      });
    });

    it("prefers the enclosing namespace over a using directive, and never links a file to itself", async () => {
      await write("A/Thing.cs", ["namespace Shop.A { public class Thing { } }"]);
      await write("B/Thing.cs", ["namespace Shop.B { public class Thing { } }"]);
      await write("B/User.cs", [
        "using Shop.A;",
        "namespace Shop.B",
        "{",
        "    public class User { public Thing Item; public User Next; }",
        "}"
      ]);

      const { dependencies } = await analyze("B/User.cs");

      expect(dependencies.map((entry) => entry.resolvedPath)).toEqual(["B/Thing.cs"]);
    });

    it("resolves aliases and attribute names", async () => {
      await write("Audit/AuditAttribute.cs", ["namespace Shop.Audit { public class AuditAttribute : System.Attribute { } }"]);
      await write("Models/Item.cs",          ["namespace Shop.Models { public class Item { } }"]);
      await write("App.cs", [
        "using Product = Shop.Models.Item;",
        "using Shop.Audit;",
        "namespace Shop",
        "{",
        "    [Audit]",
        "    public class App { public Product Current; }",
        "}"
      ]);

      const { dependencies } = await analyze("App.cs");

      expect(dependencies.map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual([
        "Audit/AuditAttribute.cs:AuditAttribute",
        "Models/Item.cs:Item"
      ]);
    });

    // The C# compiler's answer (Roslyn 4.12, by `npm run oracle:csharp`), on these files as written.
    it("resolves an alias to the declaration with as many type parameters as its target writes type arguments", async () => {
      await write("Lib/Helper.cs", ["namespace Lib { public class Helper { } }"]);
      await write("Lib/HelperOfT.cs", ["namespace Lib { public class Helper<T> { } }"]);
      await write("App/UsePlain.cs", ["using H = Lib.Helper;", "namespace App { public class UsePlain { public H Item { get; set; } } }"]);
      await write("App/UseGeneric.cs", ["using HT = Lib.Helper<int>;", "namespace App { public class UseGeneric { public HT Item { get; set; } } }"]);

      expect((await analyze("App/UsePlain.cs")).dependencies.map((entry) => entry.resolvedPath)).toEqual(["Lib/Helper.cs"]);
      expect((await analyze("App/UseGeneric.cs")).dependencies.map((entry) => entry.resolvedPath)).toEqual(["Lib/HelperOfT.cs"]);
    });

    it("links a partial class to the peer file that declares the members it uses", async () => {
      await write("Pages/Default.aspx.cs", [
        "namespace Portal.Pages",
        "{",
        "    public partial class Default : System.Web.UI.Page",
        "    {",
        "        protected void Page_Load(object sender, System.EventArgs e) { Toggle.Value = \"on\"; Local(); }",
        "        private void Local() { }",
        "    }",
        "}"
      ]);
      await write("Pages/Default.aspx.designer.cs", [
        "namespace Portal.Pages",
        "{",
        "    public partial class Default",
        "    {",
        "        protected global::System.Web.UI.WebControls.HiddenField Toggle;",
        "    }",
        "}"
      ]);

      const { dependencies } = await analyze("Pages/Default.aspx.cs");

      expect(dependencies).toEqual([
        { specifier: "Pages/Default.aspx.designer.cs", resolvedPath: "Pages/Default.aspx.designer.cs", symbols: ["Toggle"], kind: "import" }
      ]);
    });

    it("lists using directives for namespaces outside the workspace, except System", async () => {
      await write("Job.cs", ["using System.Linq;", "using Hangfire;", "using Newtonsoft.Json;", "namespace Shop { public class Job { } }"]);

      const { dependencies } = await analyze("Job.cs");

      expect(dependencies).toEqual([
        { specifier: "Hangfire",        symbols: [], kind: "import" },
        { specifier: "Newtonsoft.Json", symbols: [], kind: "import" }
      ]);
    });

    it("links a partial class to its peer through members named as `this.member`, and through nothing else that starts at `this` or `base`", async () => {
      await write("Controls/Card.ascx.cs", [
        "namespace Site.Controls",
        "{",
        "    public partial class Card : Site.Controls.CardBase",
        "    {",
        "        protected void Page_Load(object sender, System.EventArgs e)",
        "        {",
        "            this.cmdSave.Click += this.OnSave;",
        "            (this).lblTitle.Text = this.Caption.Trim();",
        "            base.Render();",
        "            ((CardBase)this).Shared = 1;",
        "        }",
        "        private void OnSave(object sender, System.EventArgs e) { }",
        "        private string Caption => \"\";",
        "    }",
        "}"
      ]);
      await write("Controls/Card.ascx.designer.cs", [
        "namespace Site.Controls",
        "{",
        "    public partial class Card",
        "    {",
        "        protected global::System.Web.UI.WebControls.LinkButton cmdSave;",
        "        protected global::System.Web.UI.WebControls.Label lblTitle;",
        "        protected global::System.Web.UI.WebControls.Label Render;",
        "        protected global::System.Web.UI.WebControls.Label Shared;",
        "    }",
        "}"
      ]);
      await write("Controls/CardBase.cs", [
        "namespace Site.Controls { public class CardBase : System.Web.UI.UserControl { public int Shared; } }"
      ]);
      await write("Text/Trim.cs", ["namespace Site.Controls { public class Trim { } }"]);

      const { dependencies } = await analyze("Controls/Card.ascx.cs");

      expect(dependencies).toEqual([
        { specifier: "Controls/Card.ascx.designer.cs", resolvedPath: "Controls/Card.ascx.designer.cs", symbols: ["cmdSave", "lblTitle"], kind: "import" },
        { specifier: "Controls/CardBase.cs",           resolvedPath: "Controls/CardBase.cs",           symbols: ["CardBase"],            kind: "import" }
      ]);
    });

    // Since the night of 2026-12-03 no constant is folded: a key held in a constant is read where the constant is
    // declared, when its whole value is a key the scan's configuration declares; another file's constant is not followed.
    it("reads a configuration key held in a constant where the constant is declared, and follows no constant of another file", async () => {
      await write("Web.config", ["<configuration><appSettings><add key=\"Portal.Url\" value=\"x\" /><add key=\"Portal.Flag\" value=\"y\" /></appSettings></configuration>"]);
      await write("Globals.cs", [
        "using System.Configuration;",
        "namespace Portal",
        "{",
        "    public static class Globals",
        "    {",
        "        public const string UrlKey = \"Portal.Url\";",
        "        public static string Url => ConfigurationManager.AppSettings[UrlKey];",
        "    }",
        "}"
      ]);
      await write("Flags.cs", [
        "using System.Configuration;",
        "namespace Portal",
        "{",
        "    public static class Flags",
        "    {",
        "        public const string FlagKey = \"Portal.Flag\";",
        "        public static string Flag => ConfigurationManager.AppSettings[Globals.UrlKey] + ConfigurationManager.AppSettings[\"Portal.Flag\"];",
        "        public static string Both => ConfigurationManager.AppSettings[FlagKey];",
        "    }",
        "}"
      ]);

      const keys = new Map<string, ResolvedSymbolLocation[]>([
        ["Portal.Url",  [{ sourcePath: "Web.config", anchor: "symbol-portalurl",  kind: "setting" }]],
        ["Portal.Flag", [{ sourcePath: "Web.config", anchor: "symbol-portalflag", kind: "setting" }]]
      ]);
      const globals = await analyze("Globals.cs", keys);
      const flags   = await analyze("Flags.cs", keys);

      expect(globals.dependencies).toEqual([
        { specifier: "Web.config", resolvedPath: "Web.config", symbols: ["Portal.Url"], kind: "import" }
      ]);
      // `Globals.UrlKey` is Globals.cs's constant: Globals.cs draws that key, and Flags.cs reaches Globals.cs.
      expect(flags.dependencies).toEqual([
        { specifier: "Globals.cs", resolvedPath: "Globals.cs", symbols: ["Globals"], kind: "import" },
        { specifier: "Web.config", resolvedPath: "Web.config", symbols: ["Portal.Flag"], kind: "import" }
      ]);
    });

    it("finds a configuration file named in any case, as Windows does, in its own spelling", async () => {
      await write("Shop/WEB.CONFIG", ["<configuration><appSettings><add key=\"AuditMode\" value=\"on\" /></appSettings></configuration>"]);
      await write("Shop/Audit.cs", [
        "using System.Configuration;",
        "namespace Shop { public static class Audit { public static string Mode => ConfigurationManager.AppSettings[\"AuditMode\"]; } }"
      ]);

      expect((await analyze("Shop/Audit.cs")).dependencies).toEqual([
        { specifier: "Shop/WEB.CONFIG", resolvedPath: "Shop/WEB.CONFIG", symbols: ["AuditMode"], kind: "import" }
      ]);
    });

    it("links a WCF client to the endpoint it names in configuration", async () => {
      await write("Web.config", ["<configuration><system.serviceModel><client><endpoint name=\"Hub\" contract=\"Shop.IHub\" /></client></system.serviceModel></configuration>"]);
      await write("IHub.cs",   ["namespace Shop { public interface IHub { void Ping(); } }"]);
      await write("Proxy.cs", [
        "using System.ServiceModel;",
        "namespace Shop",
        "{",
        "    public class Proxy",
        "    {",
        "        public const string EndpointName = \"Hub\";",
        "        public void Ping() { var factory = new ChannelFactory<IHub>(EndpointName); factory.CreateChannel().Ping(); }",
        "    }",
        "}"
      ]);

      // The endpoint's name is held in a constant of the file, read where it is declared since no constant is folded.
      const { dependencies } = await analyze("Proxy.cs", new Map([["Hub", [{ sourcePath: "Web.config", anchor: "symbol-hub", kind: "endpoint" }]]]));

      expect(dependencies).toEqual([
        { specifier: "IHub.cs",    resolvedPath: "IHub.cs",    symbols: ["IHub"], kind: "import" },
        { specifier: "Web.config", resolvedPath: "Web.config", symbols: ["Hub"],  kind: "import" }
      ]);
    });

    it("resolves reflection targets named in string literals", async () => {
      await write("Handlers/TelemetryHandler.cs", ["namespace App.Handlers { public sealed class TelemetryHandler { } }"]);
      await write("Factory.cs", [
        "using System;",
        "namespace App",
        "{",
        "    public static class Factory",
        "    {",
        "        public static object Create() => Activator.CreateInstance(Type.GetType(\"App.Handlers.TelemetryHandler\"));",
        "    }",
        "}"
      ]);

      const { dependencies } = await analyze("Factory.cs");

      expect(dependencies).toEqual([
        { specifier: "Handlers/TelemetryHandler.cs", resolvedPath: "Handlers/TelemetryHandler.cs", symbols: ["TelemetryHandler"], kind: "import" }
      ]);
    });
  });

  describe("documentation references", () => {
    /** Each reference of a file's symbols' documentation, as `symbol: reference (element) -> file#symbol@line`. */
    async function references(relativePath: string): Promise<string[]> {
      const result = await analyze(relativePath);
      return result.symbols.flatMap((symbol) => (symbol.documentation?.links ?? []).filter((link) => link.kind === "cref").map((link) =>
        `${symbol.name}: ${link.target}${link.element ? ` (${link.element})` : ""} -> ${(link.targets ?? []).map((target) => `${target.path}#${target.symbol}@${target.line}`).join(", ")}`));
    }

    it("resolves a reference from the declaration it documents, as the compiler does, through the reader's own resolution of names", async () => {
      await write("App/App.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
      await write("App/Base.cs", [
        "namespace App",
        "{",
        "    public class Base",
        "    {",
        "        public int Layout { get; set; }",
        "        public Base() { }",
        "        public Base(int size) { }",
        "    }",
        "}"
      ]);
      await write("App/Layout.cs", ["namespace App", "{", "    public class Layout { }", "}"]);
      await write("App/Color.cs", ["namespace App", "{", "    public enum Color", "    {", "        Red,", "        Blue", "    }", "}"]);
      await write("App/Store.cs", [
        "namespace App",
        "{",
        "    public partial class Store",
        "    {",
        "        public void Put(int count) { }",
        "        void Hidden() { }",
        "    }",
        "}"
      ]);
      await write("App/Store.Text.cs", ["namespace App", "{", "    public partial class Store", "    {", "        public void Put(string text) { }", "    }", "}"]);
      await write("App/Derived.cs", [
        "namespace App",
        "{",
        "    /// <summary>Names its own <see cref=\"Run\"/>, an inherited <see cref=\"Layout\"/>, and <see cref=\"Base.Layout\"/>.</summary>",
        "    /// <seealso cref=\"Derived.Layout\"/>",
        "    public class Derived : Base",
        "    {",
        "        /// <summary>A constructor, <see cref=\"Base.#ctor\"/>, and the other, <see cref=\"Base(int)\"/>.</summary>",
        "        /// <exception cref=\"Color.Red\">An enum's member.</exception>",
        "#pragma warning disable CS0618",
        "        public void Run() { }",
        "",
        "        /// <summary><see cref=\"Store.Put(string)\"/>, <see cref=\"Store.Put(System.Int32)\"/>, <see cref=\"Store.Hidden\"/>.</summary>",
        "        /* a comment of its own */",
        "        public void Other() { }",
        "",
        "        /// <summary>A documentation ID, <see cref=\"T:App.Base\"/>, is copied by the compiler unresolved.</summary>",
        "        public void Third() { }",
        "    }",
        "}"
      ]);
      expect(await references("App/Derived.cs")).toEqual([
        // A name alone finds the type's own member, and not one it only inherits: `Layout` is the class of that name.
        // Named through the type that declares it, a member is found; named through a type that only inherits it, it
        // is not, as the compiler binds nothing for it (asked on 2026-11-22 by the engine review's third pass, and the
        // build warns CS1574): the link is what the compiler binds, and this case said the opposite until then.
        "Derived: Base.Layout -> App/Base.cs#Layout@5",
        "Derived: Derived.Layout -> ",
        "Derived: Layout -> App/Layout.cs#Layout@3",
        "Derived: Run -> App/Derived.cs#Run@10",
        // Across a `#pragma`: the constructor of one parameter; the constructors' name alone, every one, as the
        // compiler, which cannot choose, names each; and an enum's member, on the enum, which the file shows.
        "Run: Base(int) -> App/Base.cs#Base@7",
        "Run: Base..ctor -> App/Base.cs#Base@6, App/Base.cs#Base@7",
        "Run: Color.Red (exception) -> App/Color.cs#Color@3",
        // Across a comment: the overload by its parameters, in the part that declares it; a member that is not public
        // lands on its type, which the file shows.
        "Other: Store.Hidden -> App/Store.cs#Store@3",
        "Other: Store.Put(string) -> App/Store.Text.cs#Put@5",
        "Other: Store.Put(System.Int32) -> App/Store.cs#Put@5",
        "Third: T:App.Base -> "
      ]);
    });
  });

  describe("openings", () => {
    it("publishes the routes a controller serves, from its prefix and its actions' attributes", async () => {
      await write("Gateway/Controllers/PaymentsController.cs", [
        "using System.Web.Http;",
        "namespace Estate.Gateway.Controllers",
        "{",
        "    [RoutePrefix(\"api/payments\")]",
        "    public class PaymentsController : ApiController",
        "    {",
        "        [HttpPost]",
        "        [Route(\"\")]",
        "        public IHttpActionResult Post() => Ok();",
        "        [HttpGet]",
        "        [Route(\"{paymentId:guid}\")]",
        "        public IHttpActionResult Get(string paymentId) => Ok();",
        "        [Route(\"~/api/health\")]",
        "        public IHttpActionResult GetHealth() => Ok();",
        "        [AcceptVerbs(\"PUT\", \"PATCH\")]",
        "        [Route(\"{paymentId}\")]",
        "        public IHttpActionResult Amend(string paymentId) => Ok();",
        "        public IHttpActionResult Helper() => Ok();",
        "    }",
        "}"
      ]);

      const { symbols } = await analyze("Gateway/Controllers/PaymentsController.cs");

      // Routes attach directly to their real C# action methods as `openings`, never as duplicate sibling `route` symbols.
      expect(symbols.some((symbol) => symbol.kind === "route")).toBe(false);
      expect(
        symbols.flatMap((symbol) => (symbol.openings ?? []).filter((o) => o.kind === "route").map((o) => `${o.name} -> ${symbol.name} @${symbol.location?.line}`))
      ).toEqual([
        "POST api/payments -> Post @9",
        "GET api/payments/{paymentId} -> Get @12",
        "GET api/health -> GetHealth @14",
        "PUT api/payments/{paymentId} -> Amend @17",
        "PATCH api/payments/{paymentId} -> Amend @17"
      ]);
    });

    // Attribute routes as the text settles them. The Web API 2 expectations were asked of Web API 2 itself
    // (System.Web.Http 5.3, in memory): AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-api-routes/.
    describe("attribute routes", () => {
      const routesOf = async (file: string) => {
        const result = await analyze(file);
        expect(result.symbols.some((symbol) => symbol.kind === "route")).toBe(false);
        return result.symbols.flatMap((symbol) =>
          (symbol.openings ?? []).filter((o) => o.kind === "route").map((o) => `${o.name} @${symbol.location?.line}`)
        );
      };

      // BlogEngine's `LookupsController` carried the route "PUT ": a bare `[HttpPut]` read as a route of an empty path.
      // Same-class `const string` references fold cleanly (`Path = "items"` -> `POST api/other/items`), whereas an
      // unresolvable/non-constant expression still yields no route.
      it("gives a bare verb attribute no route, folds own const string templates, and drops unresolvable expressions", async () => {
        await write("Site/Api/PrefixedController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/other\")]",
          "public class PrefixedController : ApiController",
          "{",
          "    public const string Path = \"items\";",
          "    [HttpPut] public string Update() => \"\";",
          "    [HttpGet] [Route(\"listed\")] public string Listed() => \"\";",
          "    [Route(Path)] public string Items() => \"\";",
          "    [Route(UnknownConst)] public string Dynamic() => \"\";",
          "    [Route(\"\")] public string Post() => \"\";",
          "}",
          "public class BareController : ApiController { [HttpPut] public bool Update() => true; }"
        ]);

        expect(await routesOf("Site/Api/PrefixedController.cs")).toEqual([
          "GET api/other/listed @7",
          "POST api/other/items @8",
          "POST api/other @10"
        ]);
      });

      // The independent review of 2026-12-04, round 1: a class `Route` under a `RoutePrefix` lost the prefix (`GET {id}`).
      it("puts Web API 2's prefix before the class's route, lets an action's own route replace it, and takes no class for a controller without the name", async () => {
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/orders\")] [Route(\"{id?}\")]",
          "public class OrdersController : ApiController",
          "{",
          "    public string GetOrders() => \"\";",
          "    [Route(\"{id}/details\")] public string GetDetails(int id) => \"\";",
          "    [Route(\"~/api/all-orders\")] public string Everything() => \"\";",
          "    protected string GetProtected() => \"\";",
          "}",
          "[Route(\"api/items/{id?}\")] public class ItemsController : ApiController { public string Get() => \"\"; [Route(\"api/items/{id}/parts\")] public string GetParts(int id) => \"\"; }",
          "[Route(\"api\")] public class CatalogController2 : ApiController { [HttpGet] public string Index() => \"\"; }"
        ]);

        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual([
          "GET api/orders/{id} @5",
          "GET api/orders/{id}/details @6",
          "POST api/all-orders @7",
          "GET api/items/{id} @10",
          "GET api/items/{id}/parts @10"
        ]);
      });

      it("answers by an action's name in Web API 2, the method it starts with in any case, else POST", async () => {
        await write("Site/Api/SearchController.cs", [
          "using System.Web.Http;",
          "public class SearchController : ApiController",
          "{",
          "    [Route(\"api/find\")] public string Find() => \"\";",
          "    [Route(\"api/names/getall\")] public string Getall() => \"\";",
          "    [Route(\"api/names/{name}\")] [ActionName(nameof(Getall))] public string Named(string name) => \"\";",
          "    [Route(\"api/do/{action}\")] [ActionName(nameof(Getall))] public string Unnamed() => \"\";",
          "}"
        ]);

        expect(await routesOf("Site/Api/SearchController.cs")).toEqual(["POST api/find @4", "GET api/names/getall @5", "POST api/names/{name} @6"]);
      });

      // Resolves `const string` prefixes from workspace classes (`ApiRoutes.Orders`), while unresolvable prefixes/areas
      // still suppress routes beneath them (preserving `~/` overrides that bypass the prefix).
      it("resolves const string prefixes and draws nothing under an unresolvable prefix or area, except `~/` overrides", async () => {
        await write("Site/Api/ConstantController.cs", [
          "using System.Web.Http;",
          "public static class ApiRoutes { public const string Orders = \"api/orders\"; }",
          "[RoutePrefix(ApiRoutes.Orders)]",
          "public class ConstantController : ApiController",
          "{",
          "    [Route(\"{id:int}\")] public string GetOrder(int id) => \"\";",
          "    [Route(\"~/api/recent\")] public string GetRecent() => \"\";",
          "}",
          "[RoutePrefix(ExternalRoutes.Missing)]",
          "public class UnknownPrefixController : ApiController",
          "{",
          "    [Route(\"{id:int}\")] public string GetItem(int id) => \"\";",
          "    [Route(\"~/api/fallback\")] public string GetFallback() => \"\";",
          "}",
          "[RouteArea(AreaName)] [RoutePrefix(\"about\")] public class AboutController : ApiController { [Route(\"\")] public string Get() => \"\"; }"
        ]);

        expect(await routesOf("Site/Api/ConstantController.cs")).toEqual([
          "GET api/orders/{id} @6",
          "GET api/recent @7",
          "GET api/fallback @13"
        ]);
      });

      it("puts MVC 5's area prefix before the route prefix, and answers any method where neither an attribute nor the name as a word says", async () => {
        await write("Site/Areas/Admin/RolesController.cs", [
          "using System.Web.Mvc;",
          "[RouteArea(\"Administration\", AreaPrefix = \"Admin\")] [RoutePrefix(\"Roles\")] [Route(\"{action=Index}\")]",
          "public class RolesController : Controller",
          "{",
          "    public ActionResult Index() => null;",
          "    [HttpPost] [Route(\"save/{id}\")] public ActionResult Save(int id) => null;",
          "}"
        ]);

        expect(await routesOf("Site/Areas/Admin/RolesController.cs")).toEqual(["Admin/Roles/Index @5", "POST Admin/Roles/save/{id} @6"]);
      });

      // Round 2: an ASP.NET Core project's own base named `ApiController` was taken for Web API 2's.
      it("joins the class's route before an action's own, as ASP.NET Core does, where the scan names a type `ApiController` of its own", async () => {
        await write("Web/Controllers/ApiController.cs", ["using Microsoft.AspNetCore.Mvc;", "public abstract class ApiController : ControllerBase { }"]);
        await write("Web/Controllers/TodosController.cs", [
          "using Microsoft.AspNetCore.Mvc;",
          "[Route(\"api/[controller]\")]",
          "public class TodosController : ApiController",
          "{",
          "    [HttpGet(\"{id}\")] public int Get(int id) => id;",
          "    [HttpPost] public void Create() { }",
          "    [HttpGet(\"search\")] public void Search(string term) { }",
          "}"
        ]);

        expect(await routesOf("Web/Controllers/TodosController.cs")).toEqual(["GET api/Todos/{id} @5", "POST api/Todos @6", "GET api/Todos/search @7"]);
      });

      // Round 2: a Web API 2 controller through a base of the project's own, in a file that opens no namespace, lost its
      // GET; the third milestone reads whose its attributes are from their names as written (Rock's form).
      it("takes the framework from a route attribute written with its namespace, whatever the base", async () => {
        await write("Rest/Controllers/ReportsController.cs", [
          "public class ReportsController : BaseApiController",
          "{",
          "    [System.Web.Http.Route(\"api/reports/children\")] public string GetChildren() => \"\";",
          "    [System.Web.Http.Route(\"api/reports/run\")] public string Run() => \"\";",
          "}"
        ]);

        expect(await routesOf("Rest/Controllers/ReportsController.cs")).toEqual(["GET api/reports/children @3", "POST api/reports/run @4"]);
      });

      // The third review's E and F, and the second's R6: the framework from the file's own `using`s, or left unsettled.
      it("takes the framework from the file's using directives, whatever the base, and leaves the method of an attribute written as another's", async () => {
        await write("Site/Api/BaseApi.cs", ["using System.Web.Http;", "public abstract class BaseApi : ApiController { }"]);
        await write("Other/ApiController.cs", ["namespace Other.Core { public abstract class ApiController { } }"]);
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[Route(\"api/orders\")]",
          "public class OrdersController : BaseApi",
          "{",
          "    public string Get() => \"\";",
          "    [Route(\"api/orders/{id}/lines\")] public string GetLines(int id) => \"\";",
          "    [System.Web.Mvc.HttpGet] [Route(\"api/orders/lookup\")] public string Lookup() => \"\";",
          "    [Route(\"api/orders/run\")] public string Run() => \"\";",
          "}",
          "[Route(\"api/items\")] public class ItemsController : ApiController { [Route(\"api/items/{id}\")] public string GetItem(int id) => \"\"; }"
        ]);
        await write("Site/Home/HomeController.cs", [
          "using System.Web.Mvc;",
          "[Route(\"home/{id}\")]",
          "public class HomeController : Controller",
          "{",
          "    [Route(\"about-us\")] public ActionResult About() => null;",
          "}"
        ]);

        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual([
          "GET api/orders @5",
          "GET api/orders/{id}/lines @6",
          "POST api/orders/lookup @7",
          "POST api/orders/run @8",
          "GET api/items/{id} @10"
        ]);
        expect(await routesOf("Site/Home/HomeController.cs")).toEqual(["about-us @5"]);
      });

      it("draws, where the text settles no framework, only the paths every framework would give, with the method open", async () => {
        await write("Lib/ReportsController.cs", [
          "[Route(\"api/reports\")]",
          "public class ReportsController : BaseController",
          "{",
          "    public string GetAll() => \"\";",
          "    [Route(\"{id}\")] public string GetOne(int id) => \"\";",
          "    [Route(\"~/api/health\")] public string Health() => \"\";",
          "}",
          "public class PlainController : BaseController",
          "{",
          "    [Route(\"api/plain/{id}\")] public string GetPlain(int id) => \"\";",
          "    [Route(\"api/[controller]/x\")] public string Token() => \"\";",
          "}"
        ]);

        expect(await routesOf("Lib/ReportsController.cs")).toEqual(["api/reports @4", "api/health @6", "api/plain/{id} @10"]);
      });

      // Rock's dual-targeted controllers: `#if NETFRAMEWORK` aliases Web API 2's attributes, `#else` ASP.NET Core's, with its
      // `Route` under the name `RoutePrefix`; both read the same paths.
      it("draws the path a Web API 2 prefix and an ASP.NET Core class route aliased as one would both give", async () => {
        await write("Rest/v2/PeopleController.cs", [
          "#if NETFRAMEWORK",
          "using HttpPostAttribute = System.Web.Http.HttpPostAttribute;",
          "using RouteAttribute = System.Web.Http.RouteAttribute;",
          "using RoutePrefixAttribute = System.Web.Http.RoutePrefixAttribute;",
          "#else",
          "using Microsoft.AspNetCore.Mvc;",
          "using RoutePrefixAttribute = Microsoft.AspNetCore.Mvc.RouteAttribute;",
          "#endif",
          "[RoutePrefix(\"api/v2/models/people\")]",
          "public partial class PeopleController : ApiControllerBase",
          "{",
          "    [HttpPost] [Route(\"\")] public string PostItem() => \"\";",
          "    [Route(\"findperson\")] public string FindPerson() => \"\";",
          "}"
        ]);

        expect(await routesOf("Rest/v2/PeopleController.cs")).toEqual(["POST api/v2/models/people @12", "api/v2/models/people/findperson @13"]);
      });

      // The third review of 2026-12-04, each answer Web API 2's own (or ASP.NET Core's documented one, where said).
      it("gives no route to a member that is not a public instance action, even with a route of its own", async () => {
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/orders\")]",
          "public class OrdersController : ApiController",
          "{",
          "    [Route(\"internal\")] internal string GetInternal() => \"\";",
          "    [Route(\"protected\")] protected string GetProtected() => \"\";",
          "    [Route(\"static\")] public static string GetStatic() => \"\";",
          "    [Route(\"nonaction\"), NonAction] public string GetNonAction() => \"\";",
          "    [Route(\"real\")] public string GetReal() => \"\";",
          "}"
        ]);

        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual(["GET api/orders/real @9"]);
      });

      it("gives no route to a class that is not a public, concrete, non-generic controller", async () => {
        await write("Site/Api/BaseControllers.cs", [
          "using System.Web.Http;",
          "public abstract class BaseOrdersController : ApiController { [Route(\"api/base/ping\")] public string GetPing() => \"\"; }",
          "public class OrdersController : BaseOrdersController { }",
          "public abstract class CrudController<T> : ApiController { [Route(\"{id}\")] public string GetOne(int id) => \"\"; }",
          "[RoutePrefix(\"api/hidden\")] internal class HiddenController : ApiController { [Route(\"x\")] public string GetX() => \"\"; }",
          "internal static class Outer { [RoutePrefix(\"api/inner\")] public class InnerController : ApiController { [Route(\"y\")] public string GetY() => \"\"; } }",
          "public class GenericController<T> : ApiController { [Route(\"api/generic\")] public string GetAll() => \"\"; }",
          "public class Shell { [RoutePrefix(\"api/nested\")] public class NestedController : ApiController { [Route(\"z\")] public string GetZ() => \"\"; } }"
        ]);
        await write("Web/Controllers/CrudController.cs", [
          "using Microsoft.AspNetCore.Mvc;",
          "public abstract class CrudController<T> : ControllerBase",
          "{",
          "    [HttpGet(\"{id}\")] public T Get(int id) => default;",
          "}"
        ]);

        expect(await routesOf("Site/Api/BaseControllers.cs")).toEqual(["GET api/nested/z @8"]);
        expect(await routesOf("Web/Controllers/CrudController.cs")).toEqual([]);
      });

      it("replaces ASP.NET Core's tokens only under its own joining: Web API 2 knows none", async () => {
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/[controller]\")]",
          "public class OrdersController : ApiController",
          "{",
          "    [Route(\"[action]\")] public string GetAll() => \"\";",
          "}"
        ]);

        // Web API 2's own route table holds `api/[controller]/[action]` as written.
        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual(["GET api/[controller]/[action] @5"]);
      });

      // ASP.NET Core, from its documented rules.
      it("reads ASP.NET Core's other ways of writing an action's template", async () => {
        await write("Web/Controllers/TodosController.cs", [
          "using Microsoft.AspNetCore.Mvc;",
          "[Route(\"api/todos\")]",
          "public class TodosController : ControllerBase",
          "{",
          "    [AcceptVerbs(\"GET\", Route = \"items\")] public int Items() => 0;",
          "    [HttpGet(\"/health\")] public int Health() => 0;",
          "    [HttpGet(\"[controller]/count\")] public int Count() => 0;",
          "}"
        ]);

        expect(await routesOf("Web/Controllers/TodosController.cs")).toEqual(["GET api/todos/items @5", "GET health @6", "GET api/todos/Todos/count @7"]);
      });

      it("joins no absolute URL a C# client calls to a server at its own home", async () => {
        const partnerPath = await write("Gateway/Services/Partner.cs", [
          "using System.Net.Http;",
          "public class Partner { private static readonly HttpClient Http = new HttpClient(); public async System.Threading.Tasks.Task Get(string id) { await Http.GetAsync(\"https://partner.example.com/api/orders/\" + id); } }"
        ]);
        const server = "Gateway/Controllers/OrdersController.cs";
        const symbolIndex = new Map([["GET api/orders/{id}", [{ sourcePath: server, anchor: "a", kind: "route" }]]]);
        const fileIndex = new Set(["Gateway/Gateway.csproj", server, "Gateway/Services/Partner.cs"]);

        const result = await csharpAdapter.analyze({ absolutePath: partnerPath, workspaceRoot, fileIndex, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([{ specifier: "GET api/orders/{}", symbols: [], kind: "import", basis: "contract", opening: "route" }]);
      });

      // Known false lines the third review drew by means the rules do not close; handed back, not mended.
      // The third review's partial controllers, real in Rock (`v2/Models/PeopleController.cs` gave "POST "): a part of a
      // partial class draws no route unless it writes the class's route attributes itself, or no part does.
      it("draws no route from a part of a partial class whose route attributes another part writes", async () => {
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/orders\")]",
          "public partial class OrdersController : ApiController { [Route(\"recent\")] public string GetRecent() => \"\"; }",
          "public partial class OrdersController",
          "{",
          "    [Route(\"{id}\")] public string GetOrder(int id) => \"\";",
          "}"
        ]);
        await write("Site/Api/OrdersController.More.cs", ["using System.Web.Http;", "public partial class OrdersController { [Route(\"~/api/everything\")] public string GetAll() => \"\"; }"]);
        await write("Site/Api/ItemsController.cs", ["using System.Web.Http;", "public partial class ItemsController : ApiController { [Route(\"api/items/{id}\")] public string GetItem(int id) => \"\"; }"]);
        await write("Site/Api/ItemsController.More.cs", ["using System.Web.Http;", "public partial class ItemsController { [Route(\"api/items\")] public string GetItems() => \"\"; }"]);
        await write("Site/Api/HiddenController.cs", ["using System.Web.Http;", "public partial class HiddenController : ApiController { [Route(\"api/hidden\")] public string GetAll() => \"\"; }"]);
        await write("Site/Api/HiddenController.More.cs", ["abstract partial class HiddenController { }"]);

        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual(["GET api/orders/recent @3"]);
        expect(await routesOf("Site/Api/OrdersController.More.cs")).toEqual([]);
        expect(await routesOf("Site/Api/ItemsController.cs")).toEqual(["GET api/items/{id} @2"]);
        expect(await routesOf("Site/Api/ItemsController.More.cs")).toEqual(["GET api/items @2"]);
        expect(await routesOf("Site/Api/HiddenController.cs")).toEqual([]);
      });

      // The fourth review of 2026-12-04, each answer Web API 2's own, or ASP.NET Core 10's listed endpoints where said.
      it("takes no attribute of the project's own for a framework's route: one its namespace declares, one written or aliased so", async () => {
        await write("Site/Site.csproj", ["<Project/>"]);
        await write("Site/Mine.cs", ["namespace Mine { public class RouteAttribute : System.Attribute { public RouteAttribute(string t) { } } }"]);
        await write("Site/Api/RouteAttribute.cs", ["namespace Case { public class RouteAttribute : System.Attribute { public RouteAttribute(string t) { } } }"]);
        await write("Site/Api/ShadowedController.cs", ["using System.Web.Http;", "namespace Case", "{", "    public class ShadowedController : ApiController { [Route(\"api/shadowed/{id}\")] public string GetOrder(int id) => \"\"; }", "}"]);
        await write("Site/Api/QualifiedController.cs", ["using System.Web.Http;", "[RoutePrefix(\"api/qualified\")]", "public class QualifiedController : ApiController { [Mine.Route(\"{id}\")] public string GetOrder(int id) => \"\"; [System.Web.Http.Route(\"real\")] public string GetReal() => \"\"; }"]);
        await write("Site/Api/AliasedController.cs", ["using System.Web.Http;", "using RouteAttribute = Mine.RouteAttribute;", "[RoutePrefix(\"api/aliased\")]", "public class AliasedController : ApiController { [Route(\"{id}\")] public string GetOrder(int id) => \"\"; }"]);
        await write("Site/Api/ColonController.cs", ["using Microsoft.AspNetCore.Mvc;", "using H = System.Web.Http;", "[H::Route(\"api/c\")]", "public class ColonController : H::ApiController { [H::Route(\"y\")] public string GetY() => \"\"; }"]);
        await write("Web/Shim.cs", ["namespace Shim { public class RoutePrefixAttribute : System.Attribute { public RoutePrefixAttribute(string t) { } } }"]);
        await write("Web/Controllers/ThingsController.cs", ["using Microsoft.AspNetCore.Mvc;", "using Shim;", "[RoutePrefix(\"api/things\")]", "public class ThingsController : ControllerBase { [HttpGet(\"x\")] public int Get() => 0; }"]);

        expect(await routesOf("Site/Api/ShadowedController.cs")).toEqual([]);
        expect(await routesOf("Site/Api/QualifiedController.cs")).toEqual(["GET api/qualified/real @3"]);
        expect(await routesOf("Site/Api/AliasedController.cs")).toEqual([]);
        // Web API 2 serves `GET y`: an action's own route replaces the class's.
        expect(await routesOf("Site/Api/ColonController.cs")).toEqual(["GET y @4"]);
        expect(await routesOf("Web/Controllers/ThingsController.cs")).toEqual([]);
      });

      it("draws nothing from a part of a partial class while another part writes route attributes of the class", async () => {
        await write("Site/Api/OrdersController.cs", ["using System.Web.Http;", "[RoutePrefix(\"api/orders\")]", "public partial class OrdersController : ApiController { }"]);
        await write("Site/Api/OrdersController.More.cs", ["using System.Web.Http;", "[Route(\"{id}\")]", "public partial class OrdersController", "{", "    public string GetOne(int id) => \"\";", "    [Route(\"recent\")] public string GetRecent() => \"\";", "}"]);
        await write("Site/Api/Outer.cs", ["using System.Web.Http;", "internal class Outer", "{", "    public partial class InnerController : ApiController { [Route(\"api/inner\")] public string GetInner() => \"\"; }", "}"]);

        expect(await routesOf("Site/Api/OrdersController.More.cs")).toEqual([]);
        expect(await routesOf("Site/Api/Outer.cs")).toEqual([]);
      });

      it("draws no ASP.NET Core path whose token the reader does not set", async () => {
        await write("Web/Controllers/UsersController.cs", ["using Microsoft.AspNetCore.Mvc;", "[Area(\"Admin\")] [Route(\"[area]/[controller]\")]", "public class UsersController : Controller { [HttpGet(\"\")] public int Index() => 0; }"]);

        expect(await routesOf("Web/Controllers/UsersController.cs")).toEqual([]);
      });

      it("reads no HttpClient method's call on a name some other declaration of the file gives another type, in any form", async () => {
        const server = "Gateway/Controllers/OrdersController.cs";
        const symbolIndex = new Map([["GET api/orders", [{ sourcePath: server, anchor: "a", kind: "route" }]]]);
        const locals = [
          "foreach (var client in caches) await client.GetStringAsync(\"api/orders\");",
          "var all = caches.Select(client => client.GetStringAsync(\"api/orders\")).ToArray();",
          "if (o is ICache client) await client.GetStringAsync(\"api/orders\");",
          "if (store.TryGet(out ICache client)) await client.GetStringAsync(\"api/orders\");",
          "var q = from client in caches select client.GetStringAsync(\"api/orders\");",
          "var (client, n) = store.Make(); await client.GetStringAsync(\"api/orders\");",
          "try { } catch (CacheException client) { await client.GetStringAsync(\"api/orders\"); }"
        ];
        for (const [index, local] of locals.entries()) {
          const file = `Other/Warm${index}.cs`;
          const absolute = await write(file, ["using System.Net.Http;", "using System.Linq;", "public class Warm", "{", "    private readonly HttpClient client = new HttpClient();", `    public async System.Threading.Tasks.Task Run(ICache[] caches, object o, Store store) { ${local} }`, "}"]);
          const result = await csharpAdapter.analyze({ absolutePath: absolute, workspaceRoot, fileIndex: new Set(["Gateway/Gateway.csproj", "Other/Other.csproj", server, file]), symbolIndex });
          expect(result?.dependencies.filter((entry) => entry.basis === "contract"), local).toEqual([]);
        }
      });

      // The third review: a cache's `GetStringAsync` was joined to a route. Measured on six corpora on 2026-12-04, a call so
      // named stands on mojoPortal's `DiscoveryCache` and DNN's file wrappers as well as on clients.
      it("reads a call named like an HttpClient method only on something the file declares as an HttpClient", async () => {
        const cachePath = await write("Gateway/Services/Cache.cs", [
          "using System.Net.Http;",
          "using Microsoft.Extensions.Caching.Distributed;",
          "public class Cache",
          "{",
          "    private readonly IDistributedCache cache;",
          "    private readonly HttpClient http = new HttpClient();",
          "    public HttpClient Shared { get; set; }",
          "    public async System.Threading.Tasks.Task Read(HttpClient given, IStore store)",
          "    {",
          "        await cache.GetStringAsync(\"orders\");",
          "        await store.GetAsync(\"orders/1\");",
          "        await http.PutAsync(\"orders/2\", null);",
          "        await this.http.PatchAsync(\"orders/3\", null);",
          "        await Shared.DeleteAsync(\"orders/4\");",
          "        await given.PostAsync(\"orders/5\", null);",
          "        using (var local = new HttpClient()) { await local.GetStringAsync(\"orders/6\"); }",
          "        await new HttpClient().GetAsync(\"orders/7\");",
          "        var store2 = Factory.Make(); await store2.GetAsync(\"orders/8\");",
          "    }",
          "    private void Other(Cache http) { }",
          "}"
        ]);
        const server = "Gateway/Controllers/OrdersController.cs";
        const route = { sourcePath: server, anchor: "a", kind: "route" };
        const symbolIndex = new Map([["GET Orders", [route]], ["GET orders/{id}", [route]], ["DELETE orders/{id}", [route]], ["POST orders/{id}", [route]], ["PUT orders/{id}", [route]], ["PATCH orders/{id}", [route]]]);

        const result = await csharpAdapter.analyze({ absolutePath: cachePath, workspaceRoot, fileIndex: new Set(["Other/Other.csproj", "Gateway/Gateway.csproj", server, "Gateway/Services/Cache.cs"]), symbolIndex });

        // `http` is declared as a `Cache` too, so neither of its calls is read; `Shared`, `given`, `local` and a new client are.
        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([
          { specifier: server, resolvedPath: server, symbols: ["DELETE orders/{id}", "GET orders/{id}", "POST orders/{id}"], kind: "import", basis: "contract" }
        ]);
      });

      it("inherits [RoutePrefix] and [Route] from abstract base controllers and folds concatenated const string routes", async () => {
        await write("Site/Api/ApiRoutes.cs", [
          "namespace Site.Api;",
          "public static class ApiRoutes",
          "{",
          "    public const string Root = \"api/v2\";",
          "    public const string Orders = Root + \"/orders\";",
          "}"
        ]);
        await write("Site/Api/BaseV2Controller.cs", [
          "using System.Web.Http;",
          "namespace Site.Api;",
          "[RoutePrefix(ApiRoutes.Root)]",
          "public abstract class BaseV2Controller : ApiController { }"
        ]);
        await write("Site/Api/InvoicesController.cs", [
          "using System.Web.Http;",
          "namespace Site.Api;",
          "public class InvoicesController : BaseV2Controller",
          "{",
          "    private const string Resource = \"invoices\";",
          "    [HttpGet, Route(Resource + \"/{id:int}\")]",
          "    public string GetOne(int id) => \"\";",
          "    [HttpPost, Route(\"~/legacy/invoices\")]",
          "    public string LegacyCreate() => \"\";",
          "}"
        ]);
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "namespace Site.Api;",
          "[RoutePrefix(ApiRoutes.Orders)]",
          "public class OrdersController : BaseV2Controller",
          "{",
          "    [HttpGet, Route(\"\")]",
          "    public string List() => \"\";",
          "}"
        ]);
        await write("Site/Bll/OrderController.cs", [
          "namespace Site.Bll;",
          "// Internal BLL class named *Controller with no route attributes must emit zero routes.",
          "public class OrderController { public string GetAll() => \"\"; }"
        ]);

        expect(await routesOf("Site/Api/BaseV2Controller.cs")).toEqual([]);
        expect(await routesOf("Site/Api/InvoicesController.cs")).toEqual([
          "GET api/v2/invoices/{id} @7",
          "POST legacy/invoices @9"
        ]);
        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual([
          "GET api/v2/orders @7"
        ]);
        expect(await routesOf("Site/Bll/OrderController.cs")).toEqual([]);
      });

      it("attaches Minimal API named-handler routes and SignalR hubs onto real symbols, keeping standalone route symbols only for anonymous lambdas", async () => {
        await write("App/NotificationsHub.cs", [
          "namespace App;",
          "public class NotificationsHub { public void Send() { } }"
        ]);
        await write("App/InfoEndpoints.cs", [
          "using Microsoft.AspNetCore.Builder;",
          "using Microsoft.AspNetCore.Routing;",
          "namespace App;",
          "public static class InfoEndpoints",
          "{",
          "    public static void MapInfoEndpoints(this IEndpointRouteBuilder endpoints)",
          "    {",
          "        endpoints.MapGet(\"/alive\", GetNow);",
          "        endpoints.MapGet(\"/now\", GetNow);",
          "        endpoints.MapPost(\"/ping\", () => \"pong\");",
          "    }",
          "    public static string GetNow() => \"ok\";",
          "}"
        ]);
        await write("App/Startup.cs", [
          "using Microsoft.AspNetCore.Builder;",
          "namespace App;",
          "public class Startup",
          "{",
          "    public void Configure(IApplicationBuilder app)",
          "    {",
          "        app.UseEndpoints(endpoints =>",
          "        {",
          "            endpoints.MapHub<NotificationsHub>(\"/hub\");",
          "            endpoints.MapInfoEndpoints();",
          "        });",
          "    }",
          "}"
        ]);

        const hubFile = await analyze("App/NotificationsHub.cs");
        expect(hubFile.symbols.find((s) => s.name === "NotificationsHub")?.openings).toEqual([
          { name: "hub", kind: "route" }
        ]);
        expect(hubFile.symbols.some((s) => s.kind === "route")).toBe(false);

        const infoFile = await analyze("App/InfoEndpoints.cs");
        expect(infoFile.symbols.find((s) => s.name === "GetNow")?.openings).toEqual([
          { name: "GET alive", kind: "route" },
          { name: "GET now", kind: "route" }
        ]);
        // Anonymous lambda has no named public symbol -> keeps a standalone `route` opening symbol.
        expect(infoFile.symbols.filter((s) => s.kind === "route").map((s) => s.name)).toEqual(["POST ping"]);
      });
    });

    // A name every JavaScript object inherits is no HTTP verb and no HTTP client method: the route reader threw on
    // `$.hasOwnProperty(...)` in bootstrap.js on 2026-12-04, and the C# reader looked verbs up the same way.
    const INHERITED = ["constructor", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "__proto__", "__defineGetter__", "__lookupGetter__"];

    it("reads no verb from an attribute named after a property every object inherits, and does not throw", async () => {
      await write("Api/OddController.cs", [
        "using System.Web.Http;",
        "public class OddController : ApiController",
        "{",
        ...INHERITED.map((name, index) => `    [${name}] [Route("api/odd/${index}")] public string Action${index}() => "";`),
        "}"
      ]);

      const { symbols } = await analyze("Api/OddController.cs");

      // Web API 2 lets an action no verb attribute names answer the method its name starts with, else POST.
      expect(symbols.flatMap((symbol) => (symbol.openings ?? []).filter((o) => o.kind === "route").map((o) => o.name))).toEqual(INHERITED.map((_, index) => `POST api/odd/${index}`));
    });

    it("reads no HTTP call from a method named after a property every object inherits, and does not throw", async () => {
      await write("Client/OddClient.cs", [
        "public class OddClient",
        "{",
        ...INHERITED.map((name, index) => `    public void Call${index}(dynamic http) { http.${name}("api/odd/${index}"); }`),
        "}"
      ]);

      const { dependencies } = await analyze("Client/OddClient.cs", new Map());

      expect(dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
    });

    it("links a client to the controller that serves what it calls, away from home, observed from a contract", async () => {
      const clientPath = await write("Portal/Services/GatewayClient.cs", [
        "using System;",
        "using System.Net.Http;",
        "using System.Threading.Tasks;",
        "namespace Estate.Portal.Services",
        "{",
        "    public sealed class GatewayClient",
        "    {",
        "        private static readonly HttpClient Http = new HttpClient();",
        "        private readonly Uri baseUrl;",
        "        public const string Receipts = \"api/receipts\";",
        "        public async Task Post(object request) { await Http.PostAsJsonAsync(new Uri(baseUrl, \"api/payments\"), request); }",
        "        public async Task Get(string id) { await Http.GetAsync(new Uri(baseUrl, \"api/payments/\" + id)); }",
        "        public async Task Receipt(string id) { await Http.GetStringAsync($\"{Receipts}/{id}\"); }",
        "        public async Task Ping() { await Http.SendAsync(new HttpRequestMessage(HttpMethod.Head, \"api/health\")); }",
        "        public async Task Missing() { await Http.DeleteAsync(\"api/nothing/1\"); }",
        "    }",
        "}"
      ]);
      const gateway = "Gateway/Controllers/PaymentsController.cs";
      const portal  = "Portal/Controllers/PaymentsController.cs";
      const route   = (sourcePath: string, anchor: string) => ({ sourcePath, anchor, kind: "route" });
      const symbolIndex = new Map([
        ["POST api/payments",            [route(portal, "symbol-post-apipayments"), route(gateway, "symbol-post-apipayments")]],
        ["GET api/payments/{paymentId}", [route(gateway, "symbol-get-apipaymentspaymentid")]],
        ["GET api/receipts/{id}",        [route(gateway, "symbol-get-apireceiptsid")]],
        ["HEAD api/health",              [route(gateway, "symbol-head-apihealth")]]
      ]);
      const fileIndex = new Set(["Portal/Portal.csproj", "Gateway/Gateway.csproj", "Portal/Services/GatewayClient.cs"]);

      const result = await csharpAdapter.analyze({ absolutePath: clientPath, workspaceRoot, fileIndex, symbolIndex });

      // `$"{Receipts}/{id}"` holds its route only in a constant: since the night of 2026-12-03 no constant is folded, so it
      // names no route of its own and is held below as a known miss.
      expect(result?.dependencies).toEqual([
        { specifier: gateway, resolvedPath: gateway, symbols: ["GET api/payments/{paymentId}", "HEAD api/health", "POST api/payments"], kind: "import", basis: "contract" },
        { specifier: "DELETE api/nothing/1", symbols: [], kind: "import", basis: "contract", opening: "route" }
      ]);
    });

    it.fails("a known miss: a route held in a constant (`$\"{Receipts}/{id}\"`, `Receipts = \"api/receipts\"`), since no constant is folded", async () => {
      const clientPath = await write("Portal/Services/ReceiptsClient.cs", [
        "using System.Net.Http;",
        "namespace Estate.Portal.Services",
        "{",
        "    public sealed class ReceiptsClient",
        "    {",
        "        private static readonly HttpClient Http = new HttpClient();",
        "        public const string Receipts = \"api/receipts\";",
        "        public async System.Threading.Tasks.Task Receipt(string id) { await Http.GetStringAsync($\"{Receipts}/{id}\"); }",
        "    }",
        "}"
      ]);
      const symbolIndex = new Map([["GET api/receipts/{id}", [{ sourcePath: "Gateway/Controllers/PaymentsController.cs", anchor: "symbol-get-apireceiptsid", kind: "route" }]]]);

      const result = await csharpAdapter.analyze({ absolutePath: clientPath, workspaceRoot, fileIndex: new Set(["Portal/Services/ReceiptsClient.cs"]), symbolIndex });

      expect(result?.dependencies.map((entry) => entry.specifier)).toContain("Gateway/Controllers/PaymentsController.cs");
    });

    it("links a data context to its connection string and to the procedure and table it names, each held in a constant of the file, and keeps by name an object nothing declares", async () => {
      await write("PaymentService/App.config", ["<configuration><connectionStrings><add name=\"PaymentsDb\" connectionString=\"x\" /></connectionStrings></configuration>"]);
      const contextPath = await write("PaymentService/Data/PaymentsContext.cs", [
        "using System.Data.Entity;",
        "namespace Estate.Payments.Data",
        "{",
        "    [Table(\"Payment\", Schema = \"dbo\")]",
        "    public class Payment { }",
        "    public class PaymentsContext : DbContext",
        "    {",
        "        public const string ConnectionName = \"PaymentsDb\";",
        "        public const string PostPaymentProcedure = \"dbo.usp_PostPayment\";",
        "        public PaymentsContext() : base(\"name=\" + ConnectionName) { }",
        "        public void Post() { Database.SqlQuery<int>(\"EXEC \" + PostPaymentProcedure + \" @AccountNumber\"); }",
        "        public void Audit() { Database.ExecuteSqlCommand(\"INSERT INTO dbo.Audit (Note) VALUES ('x')\"); }",
        "    }",
        "}"
      ]);
      const symbolIndex = new Map([
        ["dbo.usp_PostPayment", [{ sourcePath: "Database/dbo.usp_PostPayment.sql", anchor: "symbol-dbousp_postpayment", kind: "procedure" }]],
        ["dbo.Payment",         [{ sourcePath: "Database/dbo.Payment.sql",         anchor: "symbol-dbopayment",         kind: "table" }]],
        ["PaymentsDb",          [{ sourcePath: "PaymentService/App.config",         anchor: "symbol-paymentsdb",         kind: "connection-string" }]]
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: contextPath, workspaceRoot, fileIndex: written, symbolIndex });

      expect(result?.dependencies).toEqual([
        { specifier: "PaymentService/App.config",       resolvedPath: "PaymentService/App.config",       symbols: ["PaymentsDb"],          kind: "import" },
        { specifier: "Database/dbo.Payment.sql",         resolvedPath: "Database/dbo.Payment.sql",         symbols: ["dbo.Payment"],         kind: "import", basis: "contract" },
        { specifier: "Database/dbo.usp_PostPayment.sql", resolvedPath: "Database/dbo.usp_PostPayment.sql", symbols: ["dbo.usp_PostPayment"], kind: "import", basis: "contract" },
        { specifier: "dbo.Audit",                        symbols: [], kind: "import", basis: "contract", opening: "database-object" }
      ]);
    });

    // T-SQL's order of search (`bindSqlName`): a name in a C# string is no module's, so it binds as a loose script's does.
    it("binds a one-part SQL name to `dbo`'s object and not to a namesake in another schema, and a two-part name to its own schema's", async () => {
      const callerPath = await write("Reports/Orders.cs", [
        "namespace Shop.Reports",
        "{",
        "    public class Orders",
        "    {",
        "        public void Count() { Database.SqlQuery<int>(\"EXEC CountOrders\"); }",
        "        public void Kept() { Database.SqlQuery<int>(\"SELECT * FROM archive.OrdersKept\"); }",
        "        public void Archived() { Database.SqlQuery<int>(\"EXEC PurgeOrders\"); }",
        "    }",
        "}"
      ]);
      const symbolIndex = new Map([
        ["CountOrders",         [{ sourcePath: "Database/procs.sql",   anchor: "symbol-countorders",         kind: "procedure" }]],
        ["archive.CountOrders", [{ sourcePath: "Database/archive.sql", anchor: "symbol-archivecountorders",  kind: "procedure" }]],
        ["archive.OrdersKept",  [{ sourcePath: "Database/archive.sql", anchor: "symbol-archiveorderskept",   kind: "table" }]],
        ["archive.PurgeOrders", [{ sourcePath: "Database/archive.sql", anchor: "symbol-archivepurgeorders",  kind: "procedure" }]]
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

      expect(result?.dependencies).toEqual([
        { specifier: "Database/archive.sql", resolvedPath: "Database/archive.sql", symbols: ["archive.OrdersKept"], kind: "import", basis: "contract" },
        { specifier: "Database/procs.sql",   resolvedPath: "Database/procs.sql",   symbols: ["CountOrders"],        kind: "import", basis: "contract" },
        { specifier: "PurgeOrders",          symbols: [], kind: "import", basis: "contract", opening: "procedure" }
      ]);
    });

    // The independent review of the kept kinds, 2026-12-04: the first place a name was kept from chose its kind.
    it("keeps a name two strings name by different verbs as any of a database's objects, whichever string comes first", async () => {
      const callerPath = await write("Reports/Mixed.cs", [
        "namespace Shop.Reports",
        "{",
        "    public class Mixed",
        "    {",
        "        public void RunFoo() { Database.SqlQuery<int>(\"EXEC Foo\"); }",
        "        public void ReadFoo() { Database.SqlQuery<int>(\"SELECT * FROM Foo\"); }",
        "        public void ReadBar() { Database.SqlQuery<int>(\"SELECT * FROM Bar\"); }",
        "        public void RunBar() { Database.SqlQuery<int>(\"EXEC Bar\"); }",
        "        public void RunBaz() { Database.SqlQuery<int>(\"EXEC Baz\"); }",
        "    }",
        "}"
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex: new Map() });

      expect(result?.dependencies).toEqual([
        { specifier: "Bar", symbols: [], kind: "import", basis: "contract", opening: "database-object" },
        { specifier: "Baz", symbols: [], kind: "import", basis: "contract", opening: "procedure" },
        { specifier: "Foo", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
      ]);
    });

    // A statement where a statement begins (the sql-naming-census record of 2026-12-04, section 9): a statement's verb
    // counts only at the string's start, a line's start, or after `;`, a bracket, a quote or a keyword that ends a clause;
    // the string's clauses are read only when one counts, or when the string is a query's fragment beginning with FROM, a
    // JOIN, WHERE or UNION in capitals. English that holds "from" or "update" names nothing, and keeps no name.
    it("reads a statement only where a statement begins, and a query's fragment only when it begins as one", async () => {
      await write("Shop/Messages.cs", [
        "using System;",
        "using System.Text;",
        "[assembly: System.Reflection.AssemblyTitle(\"04. Delete data from XML\")]",
        "namespace Shop {",
        "  class Messages {",
        "    void Log(ILogger logger, DateTime when) { logger.LogError(\"Error while trying to restore product from time {DateModified}\", when); }",
        "    void Show() { Notify(\"Update successful\"); Notify(\"from process\"); Notify(\"Connect and demo Create, Read, Update and Delete operations.\"); }",
        "    void Run() { Notify(\"Could not update mailbox\"); Notify(\"Please execute the job\"); }",
        "    string Insert(string table) { return string.Format(\"INSERT INTO [{0}] VALUES (1)\", table); }",
        "    string Sheet(string sheet) { return \"SELECT * FROM [\" + sheet + \"]\"; }",
        "    string Query() {",
        "      var sql = new StringBuilder();",
        "      sql.Append(\"SELECT o.Id, l.Amount \");",
        "      sql.Append(\"FROM Orders o \");",
        "      sql.Append(\"LEFT JOIN Lines l ON l.OrderId = o.Id \");",
        "      sql.Append(\"from Archive a \");",
        "      return sql.ToString();",
        "    }",
        "    string Union(string text) { text += \" UNION ALL SELECT * FROM Refunds\"; return text; }",
        "    string Lower() { return \"select count(*) from Customers where 1 = 1\"; }",
        "    string Guarded() { return \"IF EXISTS (SELECT 1 FROM Orders) EXEC dbo.CountOrders\"; }",
        "    void Notify(string text) { }",
        "  }",
        "}"
      ]);
      const located = (name: string, kind = "table"): [string, ResolvedSymbolLocation[]] => [name, [{ sourcePath: `Database/${name}.sql`, anchor: `symbol-${name.toLowerCase()}`, kind }]];
      const symbolIndex = new Map<string, ResolvedSymbolLocation[]>([
        located("dbo.Time"), located("dbo.process"), located("dbo.operations"), located("dbo.Orders"), located("dbo.Lines"), located("dbo.Archive"),
        located("dbo.Refunds"), located("dbo.Customers"), located("dbo.CountOrders", "procedure"), located("dbo.data"), located("dbo.job")
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Shop/Messages.cs"), workspaceRoot, fileIndex: written, symbolIndex });

      // The lowercase fragment `from Archive a` is no fragment by the rule, and a script that holds a statement's pieces
      // in capitals is read; no English line, and no name kept from English, an empty name or a placeholder.
      expect(result?.dependencies.filter((entry) => entry.basis === "contract").map((entry) => entry.specifier).sort()).toEqual([
        "Database/dbo.CountOrders.sql", "Database/dbo.Customers.sql", "Database/dbo.Lines.sql", "Database/dbo.Orders.sql", "Database/dbo.Refunds.sql"
      ]);
    });

    // The adversarial review of 2026-12-04 (the sql-naming-census record, section 10): each false line or name it made,
    // mended, as a plain case; what the rules cannot tell from the text, as known faults below.
    describe("the adversarial review of 2026-12-04", () => {
      const located = (name: string, kind = "table"): [string, ResolvedSymbolLocation[]] => [name, [{ sourcePath: `Database/${name}.sql`, anchor: `symbol-${name.toLowerCase()}`, kind }]];
      const contract = async (file: string, lines: string[], index: Map<string, ResolvedSymbolLocation[]>) => {
        await write(file, lines);
        const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: written, symbolIndex: index });
        return (result?.dependencies ?? []).filter((entry) => entry.basis === "contract").map((entry) => entry.specifier).sort();
      };

      it("reads a string joined with + once, whole, so that a name a value touches is no name and no piece is read alone", async () => {
        expect(await contract("Shop/Joined.cs", [
          "namespace Shop { class Joined {",
          "  string Report(string period) { return \"EXEC dbo.usp_Report\" + period; }",
          "  string ByYear(int year) { return \"SELECT * FROM Orders_\" + year; }",
          "  string InSchema(string table) { return \"SELECT * FROM dbo.\" + table; }",
          "  string Recent() { return \"WITH recent AS (SELECT Id FROM dbo.Orders) \" + \"SELECT * FROM recent\"; }",
          "} }"
        ], new Map([located("dbo.usp_Report", "procedure"), located("dbo.usp_ReportDaily", "procedure"), located("dbo.Orders")]))).toEqual(["Database/dbo.Orders.sql"]);
      });

      it("never reads a verb put out of sight as the name of the verb before it", async () => {
        expect(await contract("Shop/Usage.cs", ["namespace Shop { class Usage { string Text() { return \"Update Delete set\"; } } }"], new Map())).toEqual([]);
      });

      it("keeps no reserved word, and from a call that passes the type no name but its only plain string", async () => {
        expect(await contract("Shop/Calls.cs", [
          "using System.Data;",
          "using System.Data.SqlClient;",
          "namespace Shop { class Calls {",
          "  void Configure(SqlConnection conn) {",
          "    var cmd = new SqlCommand(\"sp_configure\", conn) { CommandType = CommandType.StoredProcedure };",
          "    cmd.CommandType = CommandType.Text;",
          "    cmd.CommandText = \"RECONFIGURE\";",
          "  }",
          "  void Orders(IDbConnection conn) { conn.Query<Order, Customer, Order>(\"usp_GetOrders\", Map, splitOn: \"CustomerId\", commandType: CommandType.StoredProcedure); }",
          "  void Save(Db db) { db.Execute(\"ReportingDb\", \"usp_Save\", CommandType.StoredProcedure); }",
          "} }"
        ], new Map([located("dbo.usp_Save", "procedure")]))).toEqual(["Database/dbo.usp_Save.sql", "sp_configure"]);
        // `sp_configure`, SQL Server's own procedure, is kept, as the code names it as a command's text; `usp_GetOrders`
        // beside Dapper's `splitOn: "CustomerId"` is not, the cost of keeping no name from a call of two plain strings.
      });

      it("links only the table in a query whose EXTRACT column also names a table", async () => {
        expect(await contract("Shop/OrderYears.cs", [
          "namespace Shop { class OrderYears { string Q = \"SELECT EXTRACT(YEAR FROM placed_at) FROM orders\"; } }"
        ], new Map([located("dbo.orders"), located("dbo.placed_at")]))).toEqual(["Database/dbo.orders.sql"]);
      });

      // Known faults: shapes the text alone does not tell from SQL. Each lists what it draws or keeps today.
      const faults: Array<[string, string[], Map<string, ResolvedSymbolLocation[]>]> = [
        ["a sentence that begins as a statement would (\"Select a file from the list\", \"Delete from cart?\", \"Execute command failed\")",
          ["namespace Shop { class F1 { void Show() { Say(\"Select a file from the list\"); Say(\"Delete from cart?\"); Say(\"Execute command failed\"); } void Say(string s) { } } }"], new Map()],
        ["English with a verb after a quote or a bracket (\"Press \\\"Update\\\" to set the value from Settings\", \"Error (delete from Users failed)\")",
          ["namespace Shop { class F2 { void Show() { Say(\"Press \\\"Update\\\" to set the value from Settings\"); Say(\"Error (delete from Users failed)\"); } void Say(string s) { } } }"], new Map([located("dbo.Settings"), located("dbo.Users")])],
        ["query languages that look like SQL: WMI's, Cosmos DB's, Salesforce's, JPQL",
          ["namespace Shop { class F3 { string[] Q = { \"SELECT * FROM Win32_Process\", \"SELECT * FROM c WHERE c.id = @id\", \"SELECT Id FROM Account\", \"SELECT c FROM Customer c\" }; } }"], new Map()],
        ["a route constant whose value also names a stored procedure",
          ["namespace Shop { static class Routes { public const string Login = \"Login\"; } }"], new Map([located("dbo.Login", "procedure")])]
      ];
      faults.forEach(([name, lines, index], at) => {
        it.fails(`a known fault: ${name}`, async () => {
          expect(await contract(`Shop/Fault${at}.cs`, lines, index)).toEqual([]);
        });
      });
    });

    // The rule's known fault, met in no repository of the census: a sentence that begins with a statement's verb, as a
    // statement would, is read as one ("Execute the stored procedures for the model" names `the`).
    it.fails("a known fault: a sentence beginning with a statement's verb keeps a word of it as a name", async () => {
      await write("Shop/Imperative.cs", ["namespace Shop { class Imperative { void Show() { Notify(\"Execute the stored procedures for the model\"); } void Notify(string text) { } } }"]);
      const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Shop/Imperative.cs"), workspaceRoot, fileIndex: written, symbolIndex: new Map() });
      expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
    });

    // The by-name rule, in one sentence: a C# file is joined to a stored procedure when the procedure's name stands as a
    // plain string where a command's text is set, or is the whole value of a string constant.
    it("joins a procedure's name standing as a plain string where a command's text is set, or as a string constant's whole value", async () => {
      await write("Orders.cs", [
        "using System.Data;",
        "using System.Data.SqlClient;",
        "namespace Shop {",
        "  class Orders {",
        "    const string Ship = \"ShipOrder\";",
        "    const string Caption = \"Orders\";",
        "    void Get(SqlConnection c) { var command = new SqlCommand(\"GetOrder\", c) { CommandType = CommandType.StoredProcedure }; }",
        "    void Raw(SqlConnection c) { var command = new SqlCommand(c) { CommandText = \"\"\"RawOrder\"\"\", CommandType = CommandType.StoredProcedure }; }",
        "    void Twice(SqlConnection c) { var command = new SqlCommand(\"Twice\", c) { CommandType = CommandType.StoredProcedure }; }",
        "    void Text(SqlConnection c) { var command = new SqlCommand(\"TextOnly\", c); }",
        "    void Built(SqlConnection c, string s) { var command = new SqlCommand(\"Built\" + s, c) { CommandType = CommandType.StoredProcedure }; }",
        "  }",
        "}"
      ]);
      const located = (name: string, file: string, kind = "procedure"): [string, ResolvedSymbolLocation[]] => [name, [{ sourcePath: file, anchor: `symbol-${name.toLowerCase()}`, kind }]];
      const symbolIndex = new Map<string, ResolvedSymbolLocation[]>([
        located("GetOrder", "Database/GetOrder.sql"), located("ShipOrder", "Database/ShipOrder.sql"), located("RawOrder", "Database/RawOrder.sql"),
        located("TextOnly", "Database/TextOnly.sql"), located("Built", "Database/Built.sql"),
        located("Twice", "Database/dbo.Twice.sql"), located("dbo.Twice", "Database/other.sql"), located("Orders", "Database/Orders.sql", "table")
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Orders.cs"), workspaceRoot, fileIndex: written, symbolIndex });

      // One procedure two scripts create (`Twice` and `dbo.Twice`) joins neither, as every reader joins a SQL name since
      // 2026-12-04 (`soleCreator`), and keeps no name, the scan creating it. A command of type text, a name built at run
      // time, a constant naming a table: nothing, and no name is kept with no wire.
      expect(result?.dependencies.filter((entry) => entry.basis === "contract").map((entry) => entry.specifier).sort()).toEqual([
        "Database/GetOrder.sql", "Database/RawOrder.sql", "Database/ShipOrder.sql"
      ].sort());
      // And says so, as the SQL reader says it, for the run to count at its end.
      expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Twice" }]);
    });

    // A name several scripts create, where a SQL Server database project lists one of them (the eighth milestone of the
    // sql-database-bounds record, 2026-12-04): the ways it must not be joined, each written before the rule.
    describe("a name several scripts create, where a database project lists some of them", () => {
      const procedure = (name: string, file: string): [string, ResolvedSymbolLocation[]] => [name, [{ sourcePath: file, anchor: `symbol-${name.toLowerCase()}`, kind: "procedure" }]];
      const caller = (name: string): string[] => [
        "using System.Data;",
        "using System.Data.SqlClient;",
        "namespace Shop {",
        "  class Orders {",
        `    void Run(SqlConnection c) { var command = new SqlCommand("${name}", c) { CommandType = CommandType.StoredProcedure }; }`,
        "  }",
        "}"
      ];
      const sqlProject = ["<Project Sdk=\"Microsoft.Build.Sql/0.1.12-preview\">", "  <PropertyGroup><Name>Db</Name></PropertyGroup>", "</Project>"];
      const solution = (projects: string[]): string[] => [
        "Microsoft Visual Studio Solution File, Format Version 12.00",
        ...projects.flatMap((project, index) => [`Project("{00000000-0000-0000-0000-000000000000}") = "P${index}", "${project}", "{00000000-0000-0000-0000-00000000000${index}}"`, "EndProject"])
      ];

      it("joins none when two database projects list a creator and no solution tells them apart", async () => {
        await write("Db1/Db1.sqlproj", sqlProject);
        await write("Db1/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 1;"]);
        await write("Db2/Db2.sqlproj", sqlProject);
        await write("Db2/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 2;"]);
        const callerPath = await write("App/Orders.cs", caller("Ship"));
        const symbolIndex = new Map([procedure("Ship", "Db1/Ship.sql")]);
        symbolIndex.set("Ship", [...symbolIndex.get("Ship")!, ...procedure("Ship", "Db2/Ship.sql")[1]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Ship" }]);
      });

      it("joins none to another product's database project when the caller's own product creates the name outside a project", async () => {
        await write("ProductA/A.sln", solution(["Db\\Db.sqlproj"]));
        await write("ProductA/Db/Db.sqlproj", sqlProject);
        await write("ProductA/Db/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 1;"]);
        await write("ProductB/B.sln", solution(["App\\App.csproj"]));
        await write("ProductB/App/App.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
        await write("ProductB/Database/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 2;"]);
        const callerPath = await write("ProductB/App/Orders.cs", caller("Ship"));
        const symbolIndex = new Map([procedure("Ship", "ProductA/Db/Ship.sql")]);
        symbolIndex.set("Ship", [...symbolIndex.get("Ship")!, ...procedure("Ship", "ProductB/Database/Ship.sql")[1]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Ship" }]);
      });

      // The independent review of the rule tried on 2026-12-04 (kept on the branch sql-trial-project-creator): a fallback
      // to every creator, where none shared the caller's solution, joined each of these to another product's project.
      it.each([
        ["the caller's product has no solution", ["ProductB/App/App.csproj"], "ProductB/Database/Ship.sql"],
        ["no solution stands anywhere", [], "ProductB/install.sql"]
      ])("joins none to another product's database project when %s", async (_title, extra, ownScript) => {
        if (extra.length > 0) await write("ProductA/A.sln", solution(["Db\\Db.sqlproj"]));
        for (const file of extra) await write(file, ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
        await write("ProductA/Db/Db.sqlproj", sqlProject);
        await write("ProductA/Db/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 1;"]);
        await write(ownScript, ["CREATE PROCEDURE dbo.Ship AS SELECT 2;"]);
        const callerPath = await write(extra.length > 0 ? "ProductB/App/Orders.cs" : "ProductB/Orders.cs", caller("Ship"));
        const symbolIndex = new Map([["Ship", [...procedure("Ship", "ProductA/Db/Ship.sql")[1], ...procedure("Ship", ownScript)[1]]]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Ship" }]);
      });

      // The same review's second round, against the trial mended: a solution over both products, or an unrelated one above
      // the caller's product, made another product's project "share a solution" with the caller.
      it.each([
        ["one solution lists both products and the caller's own script stands outside its project", ["All.sln", ["ProductA\\Db\\Db.sqlproj", "ProductB\\App\\App.csproj"]], "ProductB/db/Ship.sql", "ProductB/App/Orders.cs"],
        ["an unrelated solution stands above both products", ["Tools.sln", ["Tools\\Tools.csproj"]], "ProductB/install.sql", "ProductB/Orders.cs"]
      ] as Array<[string, [string, string[]], string, string]>)("joins none to another product's database project when %s", async (_title, [solutionFile, listed], ownScript, callerFile) => {
        await write(solutionFile, solution(listed));
        for (const project of listed.filter((item) => item.endsWith(".csproj"))) await write(project.replace(/\\/gu, "/"), ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
        await write("ProductA/Db/Db.sqlproj", sqlProject);
        await write("ProductA/Db/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 1;"]);
        await write(ownScript, ["CREATE PROCEDURE dbo.Ship AS SELECT 2;"]);
        const callerPath = await write(callerFile, caller("Ship"));
        const symbolIndex = new Map([["Ship", [...procedure("Ship", "ProductA/Db/Ship.sql")[1], ...procedure("Ship", ownScript)[1]]]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Ship" }]);
      });

      it("joins none when one solution holds another product's project and the caller's own project creates the name", async () => {
        await write("All.sln", solution(["ProductA\\Db\\Db.sqlproj", "ProductB\\App\\App.csproj"]));
        await write("ProductA/Db/Db.sqlproj", sqlProject);
        await write("ProductA/Db/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 1;"]);
        await write("ProductB/App/App.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
        await write("ProductB/App/Sql/Ship.sql", ["CREATE PROCEDURE dbo.Ship AS SELECT 2;"]);
        const callerPath = await write("ProductB/App/Orders.cs", caller("Ship"));
        const symbolIndex = new Map([["Ship", [...procedure("Ship", "ProductA/Db/Ship.sql")[1], ...procedure("Ship", "ProductB/App/Sql/Ship.sql")[1]]]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Ship" }]);
      });

      it("joins no table a database project lists beside a migration, a table's name standing in every engine's database", async () => {
        // Bitwarden's Entity Framework migrations for MySQL, PostgreSQL and SQLite name the same tables as its SQL Server
        // project: 28 false lines on the whole repository when tables were joined too (the eighth milestone's measurement).
        await write("Product.sln", solution(["Db\\Db.sqlproj", "Migrations\\Migrations.csproj"]));
        await write("Db/Db.sqlproj", sqlProject);
        await write("Db/Tables/Send.sql", ["CREATE TABLE dbo.Send (Id INT);"]);
        await write("Migrator/DbScripts/2020-10-06_00_Send.sql", ["CREATE TABLE dbo.Send (Id INT);"]);
        await write("Migrations/Migrations.csproj", ["<Project Sdk=\"Microsoft.NET.Sdk\"></Project>"]);
        const callerPath = await write("Migrations/SendKeyNotNull.cs", [
          "namespace Migrations {",
          "  class SendKeyNotNull {",
          "    void Up(MigrationBuilder migrationBuilder) { migrationBuilder.Sql(\"UPDATE \\\"Send\\\" SET \\\"Key\\\" = '' WHERE \\\"Key\\\" IS NULL;\"); }",
          "  }",
          "}"
        ]);
        const table = (file: string): ResolvedSymbolLocation => ({ sourcePath: file, anchor: "symbol-send", kind: "table" });
        const symbolIndex = new Map([["Send", [table("Db/Tables/Send.sql"), table("Migrator/DbScripts/2020-10-06_00_Send.sql")]]]);

        const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

        expect(result?.dependencies.filter((entry) => entry.basis === "contract")).toEqual([]);
        expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "Send" }]);
      });
    });

    // The second review's means of folding, tried on the rule of a string of SQL with a verb: since the night of 2026-12-03 no
    // constant is folded into a string of SQL, so none draws a line (the csharp-to-procedures record, section 14).
    // The one place the reader reads a name, ruled on 2026-12-03 (the csharp-to-procedures record, section 14): inside a
    // string of SQL, a constant the same class declares is read with its value. Each case names a table, so that no
    // by-name line can stand in for the reading; the estate's shape names a procedure no scan of its own holds.
    describe("inside a string of SQL, a constant the same class declares is read with its value", () => {
      const tables = new Map<string, ResolvedSymbolLocation[]>([["Ledger", [{ sourcePath: "Database/dbo.Ledger.sql", anchor: "symbol-ledger", kind: "table" }]]]);
      const lines = async (file: string, index: Map<string, ResolvedSymbolLocation[]> = tables) => (await analyze(file, index)).dependencies.map((entry) => entry.specifier);
      const own = (body: string[]) => ["namespace Shop {", "  class Books {", "    const string Table = \"Ledger\";", ...body, "  }", "}"];

      it("reads the class's own constant, as the estate's data context names its procedure, kept as a name when no scan of its own holds it", async () => {
        await write("Payments.cs", [
          "namespace Shop {",
          "  class Payments {",
          "    public const string PostPaymentProcedure = \"dbo.usp_PostPayment\";",
          "    void Post() { Database.SqlQuery<int>(\"EXEC \" + PostPaymentProcedure + \" @AccountNumber, @Amount\"); }",
          "  }",
          "}"
        ]);
        expect(await lines("Payments.cs", new Map())).toContain("dbo.usp_PostPayment");
        await write("Books.cs", own(["    void Read() { Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }"]));
        expect(await lines("Books.cs")).toContain("Database/dbo.Ledger.sql");
      });

      it("reads nothing where a parameter, a local or a lambda's parameter bears the constant's name", async () => {
        await write("Parameter.cs", own(["    void Read(string Table) { Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }"]));
        await write("Local.cs", own(["    void Read() { var Table = \"Other\"; Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }"]));
        await write("Lambda.cs", own(["    void Read() { System.Func<string, int> run = Table => Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }"]));
        for (const file of ["Parameter.cs", "Local.cs", "Lambda.cs"]) expect(await lines(file), file).not.toContain("Database/dbo.Ledger.sql");
      });

      it("reads nothing from an outer type's constant, from a nested type that inherits a member of that name, or through a qualified name", async () => {
        await write("Nested.cs", own(["    class Reader { void Read() { Database.SqlQuery<int>(\"SELECT * FROM \" + Table); } }"]));
        await write("Inherits.cs", [
          "namespace Shop {",
          "  class Base { protected string Table => \"Other\"; }",
          "  class Books : Base {",
          "    const string Table = \"Ledger\";",
          "    void Read() { Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }",
          "  }",
          "}"
        ]);
        await write("Qualified.cs", own(["    void Read() { Database.SqlQuery<int>(\"SELECT * FROM \" + Books.Table); }"]));
        for (const file of ["Nested.cs", "Inherits.cs", "Qualified.cs"]) expect(await lines(file), file).not.toContain("Database/dbo.Ledger.sql");
      });

      it("reads nothing from a constant declared twice, under #if and under #else", async () => {
        await write("Twice.cs", [
          "namespace Shop {",
          "  class Books {",
          "#if LEGACY",
          "    const string Table = \"Ledger\";",
          "#else",
          "    const string Table = \"Ledger\";",
          "#endif",
          "    void Read() { Database.SqlQuery<int>(\"SELECT * FROM \" + Table); }",
          "  }",
          "}"
        ]);
        expect(await lines("Twice.cs")).not.toContain("Database/dbo.Ledger.sql");
      });
    });

    describe("a constant folded into a string of SQL, where the compiler reads another name", () => {
      const decoy = new Map([
        ["DecoyTable", [{ sourcePath: "Database/dbo.DecoyTable.sql", anchor: "symbol-decoytable", kind: "table" }]]
      ]);
      const joined = async (file: string) => (await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: written, symbolIndex: decoy }))?.dependencies.map((entry) => entry.specifier);

      it("draws no line through a field of the enclosing type named as a type of its name, since no constant is folded", async () => {
        await write("Procs.cs", ["namespace Shop { static class Procs { public const string Load = \"DecoyTable\"; } }"]);
        await write("Reader.cs", [
          "namespace Shop {",
          "  class Names { public string Load = \"SELECT 1\"; }",
          "  class Reader { Names Procs = new Names(); void Run() { Database.SqlQuery<int>(\"SELECT * FROM \" + Procs.Load); } }",
          "}"
        ]);
        expect(await joined("Reader.cs")).not.toContain("Database/dbo.DecoyTable.sql");
      });

      it("draws no line through an outer constant an inherited member hides, since no constant is folded", async () => {
        await write("Outer.cs", [
          "namespace Shop {",
          "  class Outer {",
          "    const string Message = \"DecoyTable\";",
          "    class Failure : System.Exception { void Run() { Database.SqlQuery<int>(\"SELECT * FROM \" + Message); } }",
          "  }",
          "}"
        ]);
        expect(await joined("Outer.cs")).not.toContain("Database/dbo.DecoyTable.sql");
      });

      it("draws no line through a non-generic namesake's constant, since no constant is folded", async () => {
        await write("LedgerA.cs", ["namespace Shop { class Ledger { const string Name = \"DecoyTable\"; } }"]);
        await write("LedgerB.cs", ["namespace Shop { class Ledger<T> { const string Name = \"Kept\"; void Run() { Database.SqlQuery<int>(\"SELECT * FROM \" + Name); } } }"]);
        expect(await joined("LedgerB.cs")).not.toContain("Database/dbo.DecoyTable.sql");
      });
    });

    describe("SQL provider scoping and 3-part names (Wave 3 counterfactuals)", () => {
      it("scopes SQL strings by command/connection provider (never file-level using), emitting a typed ghost on mismatch", async () => {
        await write("Database/install_db.sql", [
          "CREATE TABLE [dbo].[Domains] ([Id] int IDENTITY(1,1), [name] nvarchar(80));",
          "GO"
        ]);
        await write("LookupMySql.cs", [
          "using System.Data.SqlClient;",
          "using MySql.Data.MySqlClient;",
          "public class LookupMySql {",
          "  public object Read(string address) {",
          "    using var connection = new MySqlConnection(address);",
          "    using var command = new MySqlCommand(\"SELECT name FROM Domains\", connection);",
          "    return command.ExecuteScalar();",
          "  }",
          "}"
        ]);
        await write("LookupSql.cs", [
          "using System.Data.SqlClient;",
          "using MySql.Data.MySqlClient;",
          "public class LookupSql {",
          "  public object Read(string address) {",
          "    using var connection = new SqlConnection(address);",
          "    using var command = new SqlCommand(\"SELECT name FROM Domains\", connection);",
          "    return command.ExecuteScalar();",
          "  }",
          "}"
        ]);
        await write("MixedMethod.cs", [
          "using System.Data.SqlClient;",
          "using MySql.Data.MySqlClient;",
          "public class MixedMethod {",
          "  public void Run(SqlConnection sqlConn, MySqlConnection myConn) {",
          "    var a = new SqlCommand(\"SELECT name FROM Domains\", sqlConn);",
          "    var b = new MySqlCommand(\"SELECT name FROM Domains\", myConn);",
          "  }",
          "}"
        ]);
        const { symbols: symbolIndex } = await buildWorkspaceIndexes({
          targetFiles: [path.join(workspaceRoot, "Database/install_db.sql")],
          workspaceRoot,
          fileIndex: written
        });

        const mysqlRes = await analyze("LookupMySql.cs", symbolIndex);
        expect(mysqlRes.dependencies.filter((d) => d.basis === "contract")).toEqual([
          { specifier: "Domains", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
        ]);

        const sqlRes = await analyze("LookupSql.cs", symbolIndex);
        expect(sqlRes.dependencies.filter((d) => d.basis === "contract")).toEqual([
          { specifier: "Database/install_db.sql", resolvedPath: "Database/install_db.sql", symbols: ["dbo.Domains"], kind: "import", basis: "contract" }
        ]);

        const mixedRes = await analyze("MixedMethod.cs", symbolIndex);
        expect(mixedRes.dependencies.filter((d) => d.basis === "contract")).toEqual([
          { specifier: "Database/install_db.sql", resolvedPath: "Database/install_db.sql", symbols: ["dbo.Domains"], kind: "import", basis: "contract" },
          { specifier: "Domains", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
        ]);
      });

      it("scopes SQL strings passed to a same-class helper (PowerDNS pattern) and refuses conflicting overloads", async () => {
        await write("Database/install_db.sql", [
          "CREATE TABLE [dbo].[Domains] ([Id] int IDENTITY(1,1), [name] nvarchar(80));",
          "GO"
        ]);
        await write("PowerDNS.cs", [
          "using System.Data;",
          "using MySql.Data.MySqlClient;",
          "public class PowerDNS {",
          "  public void GetZones() { var r = ExecuteReader(\"SELECT name FROM domains\"); }",
          "  public IDataReader ExecuteReader(string sql, params MySqlParameter[] parameters) {",
          "    var conn = new MySqlConnection(\"\");",
          "    var cmd = new MySqlCommand(sql, conn);",
          "    return cmd.ExecuteReader();",
          "  }",
          "}"
        ]);
        await write("AmbiguousHelper.cs", [
          "using System.Data;",
          "using System.Data.SqlClient;",
          "using MySql.Data.MySqlClient;",
          "public class AmbiguousHelper {",
          "  public void GetZones() { var r = ExecuteReader(\"SELECT name FROM domains\"); }",
          "  public IDataReader ExecuteReader(string sql) { return new SqlCommand(sql).ExecuteReader(); }",
          "  public IDataReader ExecuteReader(string sql, MySqlParameter p) { return new MySqlCommand(sql).ExecuteReader(); }",
          "}"
        ]);
        const { symbols: symbolIndex } = await buildWorkspaceIndexes({
          targetFiles: [path.join(workspaceRoot, "Database/install_db.sql")],
          workspaceRoot,
          fileIndex: written
        });

        const pdns = await analyze("PowerDNS.cs", symbolIndex);
        expect(pdns.dependencies.filter((d) => d.basis === "contract")).toEqual([
          { specifier: "domains", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
        ]);

        // Conflicting overloads leave provider ambiguous (undefined), so single-creator link still holds.
        const ambig = await analyze("AmbiguousHelper.cs", symbolIndex);
        expect(ambig.dependencies.filter((d) => d.basis === "contract").map((d) => d.resolvedPath)).toEqual(["Database/install_db.sql"]);
      });

      it("selects the positively marked engine creator (DBTag pattern) and never lets an unmarked creator win by elimination", async () => {
        await write("Db/SqlServer/Create.sql", ["CREATE TABLE [dbo].[mp_Sites] ([SiteID] int IDENTITY(1,1));", "GO"]);
        await write("Db/MySql/Create.sql", ["CREATE TABLE `mp_Sites` (`SiteID` int(11) NOT NULL AUTO_INCREMENT) ENGINE=MyISAM;"]);
        await write("Db/Unmarked/Create.sql", ["CREATE TABLE mp_Sites (SiteID int NOT NULL);"]);
        await write("Db/SqlServer/OnlyOther.sql", ["CREATE TABLE [dbo].[mp_Only] ([Id] int IDENTITY(1,1));", "GO"]);
        await write("Db/Unmarked/OnlyOther.sql", ["CREATE TABLE mp_Only (Id int NOT NULL);"]);
        await write("DBTag.cs", [
          "using System.Data;",
          "using MySql.Data.MySqlClient;",
          "public static class DBTag {",
          "  public static IDataReader GetBySite(int siteId) {",
          "    const string sqlCommand = \"SELECT SiteGuid FROM mp_Sites WHERE SiteID = ?ID\";",
          "    return MySqlHelper.ExecuteReader(\"\", sqlCommand);",
          "  }",
          "  public static IDataReader GetOnly() {",
          "    return MySqlHelper.ExecuteReader(\"\", \"SELECT Id FROM mp_Only\");",
          "  }",
          "}"
        ]);

        // Case 1: marked SQL Server + marked MySQL (no unmarked creator) -> MySQL positively matches MySql/Create.sql.
        const { symbols: markedOnly } = await buildWorkspaceIndexes({
          targetFiles: [
            path.join(workspaceRoot, "Db/SqlServer/Create.sql"),
            path.join(workspaceRoot, "Db/MySql/Create.sql")
          ],
          workspaceRoot,
          fileIndex: written
        });
        const resMarked = await analyze("DBTag.cs", markedOnly);
        expect(resMarked.dependencies.filter((d) => d.resolvedPath).map((d) => d.resolvedPath)).toEqual(["Db/MySql/Create.sql"]);

        // Case 2: marked SQL Server + unmarked script -> unmarked script MUST NOT win by elimination!
        const { symbols: withUnmarked } = await buildWorkspaceIndexes({
          targetFiles: [
            path.join(workspaceRoot, "Db/SqlServer/OnlyOther.sql"),
            path.join(workspaceRoot, "Db/Unmarked/OnlyOther.sql")
          ],
          workspaceRoot,
          fileIndex: written
        });
        const resUnmarked = await analyze("DBTag.cs", withUnmarked);
        expect(resUnmarked.dependencies.filter((d) => d.resolvedPath)).toEqual([]);
        expect(resUnmarked.notices).toContainEqual({ reason: "names several scripts create, left unlinked", subject: "mp_Only" });
      });

      it("never binds a 3-part cross-database SQL name to a local single-scan object", async () => {
        await write("Database/dbo.Orders.sql", ["CREATE TABLE dbo.Orders (Id INT);", "GO"]);
        await write("Database/dbo.usp_Run.sql", ["CREATE PROCEDURE dbo.usp_Run AS SELECT 1;", "GO"]);
        await write("Reader.cs", [
          "public class Reader {",
          "  public void Run(System.Data.SqlClient.SqlConnection c) {",
          "    var cmd = new System.Data.SqlClient.SqlCommand(\"SELECT * FROM OtherDb.dbo.Orders; EXEC OtherDb.dbo.usp_Run;\", c);",
          "  }",
          "}"
        ]);
        const { symbols: symbolIndex } = await buildWorkspaceIndexes({
          targetFiles: [
            path.join(workspaceRoot, "Database/dbo.Orders.sql"),
            path.join(workspaceRoot, "Database/dbo.usp_Run.sql")
          ],
          workspaceRoot,
          fileIndex: written
        });
        const res = await analyze("Reader.cs", symbolIndex);
        expect(res.dependencies.filter((d) => d.resolvedPath)).toEqual([]);
        expect(res.dependencies.filter((d) => d.basis === "contract")).toEqual([
          { specifier: "OtherDb.dbo.Orders", symbols: [], kind: "import", basis: "contract", opening: "database-object" },
          { specifier: "OtherDb.dbo.usp_Run", symbols: [], kind: "import", basis: "contract", opening: "procedure" }
        ]);
      });
    });
  });

  describe("program", () => {
    const repoRoot = path.resolve(__dirname, "../../../../..");

    it("reports a static Main as the program's entry, whatever its accessibility and return type", async () => {
      await write("Program.cs", [
        "namespace Shop",
        "{",
        "    class Program",
        "    {",
        "        static void Main(string[] args) { }",
        "    }",
        "}"
      ]);
      await write("Host.cs", [
        "using System.Threading.Tasks;",
        "namespace Shop;",
        "public class Host",
        "{",
        "    private static async Task<int> Main() => 0;",
        "}"
      ]);

      expect((await analyze("Program.cs")).program).toMatchObject({ symbol: "Main" });
      expect((await analyze("Host.cs")).program).toMatchObject({ symbol: "Main" });
    });

    it("reports top-level statements as the program's entry, naming no symbol", async () => {
      await write("Program.cs", [
        "using System;",
        "Console.WriteLine(\"hi\");"
      ]);

      expect((await analyze("Program.cs")).program).toStrictEqual({});
    });

    it("leaves program absent for a type named Main, and for a Main that is not static", async () => {
      await write("Tool.cs", [
        "namespace Shop;",
        "public class Tool",
        "{",
        "    public void Main() { }",
        "    public static void Run() { }",
        "}"
      ]);
      const rosetta = path.join(repoRoot, "tests", "integration", "programs", "csharp", "rosetta");

      expect(await analyze("Tool.cs")).not.toHaveProperty("program");
      const main = await csharpAdapter.analyze({ absolutePath: path.join(rosetta, "src", "App", "Main.cs"), workspaceRoot: rosetta });
      expect(main).not.toBeNull();
      expect(main).not.toHaveProperty("program");
    });
  });
});
