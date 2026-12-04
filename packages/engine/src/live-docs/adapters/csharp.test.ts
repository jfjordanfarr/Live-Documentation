import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ResolvedSymbolLocation } from "../coreTypes";
import { inferRouteDependencies } from "../heuristics/routes";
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
        ["Portal.Url",  [{ liveDocPath: "d", sourcePath: "Web.config", anchor: "symbol-portalurl",  kind: "setting" }]],
        ["Portal.Flag", [{ liveDocPath: "d", sourcePath: "Web.config", anchor: "symbol-portalflag", kind: "setting" }]]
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
      const { dependencies } = await analyze("Proxy.cs", new Map([["Hub", [{ liveDocPath: "d", sourcePath: "Web.config", anchor: "symbol-hub", kind: "endpoint" }]]]));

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

      expect(symbols.filter((symbol) => symbol.kind === "route").map((symbol) => `${symbol.name} @${symbol.location?.line}`)).toEqual([
        "POST api/payments @7",
        "GET api/payments/{paymentId} @10",
        "GET api/health @13",
        "PATCH api/payments/{paymentId} @15",
        "PUT api/payments/{paymentId} @15"
      ]);
    });

    // Web API 2's convention routes. Each expectation below was asked of Web API 2 itself (System.Web.Http 5.3, in
    // memory) on the same code: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/web-api-routes/.
    describe("Web API 2 convention routes", () => {
      const routesOf = async (file: string) => (await analyze(file)).symbols.filter((symbol) => symbol.kind === "route").map((symbol) => `${symbol.name} @${symbol.location?.line}`);
      const registration = (project: string, ...calls: string[]) => write(`${project}/App_Start/WebApiConfig.cs`, [
        "using System.Web.Http;",
        "public static class WebApiConfig",
        "{",
        "    public static void Register(HttpConfiguration config)",
        "    {",
        ...calls.map((call) => `        ${call}`),
        "    }",
        "}"
      ]);

      beforeEach(async () => {
        await write("Site/Site.csproj", ["<Project ToolsVersion=\"15.0\"><ItemGroup><Compile Include=\"**\\*.cs\" /></ItemGroup></Project>"]);
      });

      it("serves each template the controller's project registers, by verb, by action name where the template names one, and without each optional parameter", async () => {
        await registration("Site",
          "config.Routes.MapHttpRoute(name: \"DefaultApi\", routeTemplate: \"api/{controller}/{id}\", defaults: new { id = RouteParameter.Optional });",
          "config.Routes.MapHttpRoute(\"WithAction\", \"api/{controller}/{action}/{id}\");");
        await write("Site/Api/ShelvesController.cs", [
          "using System.Web.Http;",
          "public class ShelvesController : ApiController",
          "{",
          "    public string Get() => \"\";",
          "    [HttpPut]",
          "    public bool Update(string item) => true;",
          "    public string Header() => \"\";",
          "    public string Archive() => \"\";",
          "    [ActionName(\"renamed\")] public string Original(string id) => \"\";",
          "    [NonAction] public string Hidden() => \"\";",
          "    public static string GetStatic() => \"\";",
          "    public override string ToString() => \"\";",
          "    internal string GetInternal() => \"\";",
          "    public T Generic<T>() => default;",
          "    public string Put(int[] ids, CancellationToken token, string note = null) => \"\";",
          "    public string Delete(int? id) => \"\";",
          "    public string Patch(ShelfKind kind) => \"\";",
          "}"
        ]);

        // `Update(string item)` needs a route value `item` that no path gives, so it answers nothing; `Delete(int? id)`
        // answers only where the path gives `id`; `Patch(ShelfKind kind)` takes a type of the project's own, which may be
        // an enum bound from the URI, and is not read.
        expect(await routesOf("Site/Api/ShelvesController.cs")).toEqual([
          "GET api/Shelves @4",
          "GET api/Shelves/Get/{id} @4",
          "GET api/Shelves/{id} @4",
          "HEAD api/Shelves @7",
          "HEAD api/Shelves/Header/{id} @7",
          "HEAD api/Shelves/{id} @7",
          "POST api/Shelves @8",
          "POST api/Shelves/Archive/{id} @8",
          "POST api/Shelves/{id} @8",
          "POST api/Shelves/renamed/{id} @9",
          "PUT api/Shelves @15",
          "PUT api/Shelves/Put/{id} @15",
          "PUT api/Shelves/{id} @15",
          "DELETE api/Shelves/Delete/{id} @16",
          "DELETE api/Shelves/{id} @16"
        ]);
      });

      it("gives a bare verb attribute no route of its own, under a prefix or none: the action is reached by convention", async () => {
        await registration("Site", "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}/{id}\", new { id = RouteParameter.Optional });");
        await write("Site/Api/PrefixedController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/other\")]",
          "public class PrefixedController : ApiController",
          "{",
          "    [HttpPut] public string Update() => \"\";",
          "    [HttpGet] [Route(\"listed\")] public string Listed() => \"\";",
          "}"
        ]);
        await write("Site/Api/BareController.cs", [
          "using System.Web.Http;",
          "public class BareController : ApiController",
          "{",
          "    [HttpPut] public bool Update() => true;",
          "}"
        ]);

        expect(await routesOf("Site/Api/PrefixedController.cs")).toEqual(["PUT api/Prefixed @5", "PUT api/Prefixed/{id} @5", "GET api/other/listed @6"]);
        expect(await routesOf("Site/Api/BareController.cs")).toEqual(["PUT api/Bare @4", "PUT api/Bare/{id} @4"]);
      });

      it("gives every action of a class-level route that route, at the action, and no convention route", async () => {
        await registration("Site", "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}/{id}\", new { id = RouteParameter.Optional });");
        await write("Site/Api/ClassedController.cs", [
          "using System.Web.Http;",
          "[Route(\"api/classed/{id?}\")]",
          "public class ClassedController : ApiController",
          "{",
          "    public string Get() => \"\";",
          "    public string Delete(string id) => \"\";",
          "    protected string GetProtected() => \"\";",
          "}"
        ]);

        expect(await routesOf("Site/Api/ClassedController.cs")).toEqual(["GET api/classed/{id} @5", "DELETE api/classed/{id} @6"]);
      });

      // The independent review of 2026-12-04 found the class's `Route` joined as ASP.NET Core joins it.
      it("puts Web API 2's prefix before the class's route, lets an action's own route replace it, and takes no class for a controller without the name", async () => {
        await write("Site/Api/OrdersController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/orders\")] [Route(\"{id?}\")]",
          "public class OrdersController : ApiController",
          "{",
          "    public string GetOrders() => \"\";",
          "    [Route(\"{id}/details\")] public string GetDetails(int id) => \"\";",
          "    [Route(\"~/api/all-orders\")] public string Everything() => \"\";",
          "}",
          "[Route(\"api\")] public class CatalogController2 : ApiController { [HttpGet] public string Index() => \"\"; }"
        ]);

        expect(await routesOf("Site/Api/OrdersController.cs")).toEqual(["GET api/orders/{id} @5", "GET api/orders/{id}/details @6", "POST api/all-orders @7"]);
      });

      it("puts MVC 5's area prefix before the route prefix, and answers any method where no attribute names one", async () => {
        await write("Site/Areas/Admin/RolesController.cs", [
          "using System.Web.Mvc;",
          "[RouteArea(\"Administration\", AreaPrefix = \"Admin\")] [RoutePrefix(\"Roles\")] [Route(\"{action=Index}\")]",
          "public class RolesController : Controller",
          "{",
          "    public ActionResult Index() => null;",
          "    [HttpPost] [Route(\"save/{id}\")] public ActionResult Save(int id) => null;",
          "}",
          "[RouteArea(AreaName)] public class AboutController : Controller { [Route(\"about\")] public ActionResult Get() => null; }"
        ]);

        expect(await routesOf("Site/Areas/Admin/RolesController.cs")).toEqual(["Admin/Roles/Index @5", "POST Admin/Roles/save/{id} @6"]);
      });

      it("reads no route whose path is not a plain string, and no prefix as a path of its own", async () => {
        await write("Site/Api/UnwrittenController.cs", [
          "using System.Web.Http;",
          "[RoutePrefix(\"api/unwritten\")]",
          "public class UnwrittenController : ApiController",
          "{",
          "    public const string Path = \"items\";",
          "    [Route(Path)] public string Get() => \"\";",
          "    [Route(\"\")] public string Post() => \"\";",
          "}"
        ]);

        expect(await routesOf("Site/Api/UnwrittenController.cs")).toEqual(["POST api/unwritten @7"]);
      });

      it("reads a registration only where its text settles what it serves, and none in a comment", async () => {
        await registration("Site",
          "config.Routes.MapHttpRoute(\"Named\", \"api/named/{id}\", new { controller = \"Things\", id = RouteParameter.Optional });",
          "config.Routes.MapHttpRoute(\"Constrained\", \"api/{controller}/c/{id}\", new { id = RouteParameter.Optional }, new { id = @\"\\d+\" });",
          "config.Routes.MapHttpRoute(name: \"Handled\", routeTemplate: \"api/{controller}/h\", defaults: null, constraints: null, handler: new Handler());",
          "config.Routes.MapHttpRoute(\"Valued\", \"api/{controller}/v/{id}\", new { id = 1 });",
          "config.Routes.MapHttpRoute(\"NoController\", \"api/plain/{id}\");",
          "// config.Routes.MapHttpRoute(\"Commented\", \"api/{controller}/commented\");",
          "/* config.Routes.MapHttpRoute(\"Blocked\", \"api/{controller}/blocked\"); */",
          "config.Routes.MapHttpRoute(\"Read\", \"api/{controller}/read\", null, null);");
        await write("Site/Api/ThingsController.cs", ["using System.Web.Http;", "public class ThingsController : ApiController", "{", "    public string Get() => \"\";", "}"]);

        expect(await routesOf("Site/Api/ThingsController.cs")).toEqual(["GET api/Things/read @4"]);
      });

      // Web API 2 takes a URL by the first registration that matches it, and the order across files is not in the text.
      it("leaves a path another registration of the project, or an attribute route, could take; and all of them beside a template it cannot read", async () => {
        await registration("Site",
          "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}/{id}\", new { id = RouteParameter.Optional });",
          "config.Routes.MapHttpRoute(\"Admin\", \"api/admin/{controller}\");",
          "config.Routes.MapHttpRoute(\"WithAction\", \"api/{controller}/{action}/{id}\", new { id = RouteParameter.Optional });");
        await write("Site/App_Start/RouteConfig.cs", ["public static class RouteConfig { public static void Register(System.Web.Routing.RouteCollection routes) { routes.IgnoreRoute(\"{resource}.axd/{*pathInfo}\"); routes.MapRoute(\"Default\", \"x/{controller}/{action}/{id}\", new { action = \"Index\", id = UrlParameter.Optional }); } }"]);
        await write("Site/Api/ValuesController.cs", ["using System.Web.Http;", "public class ValuesController : ApiController", "{", "    public string Get() => \"\";", "    public string GetById(int id) => \"\";", "}"]);
        await write("Site/Api/ElsewhereController.cs", ["using System.Web.Http;", "public class ElsewhereController : ApiController", "{", "    [HttpGet] [Route(\"api/values/{id}/{page?}\")] public string Page(int id) => \"\";", "}"]);

        // `api/Values` alone: `api/admin/{controller}` needs three segments and `{resource}.axd` takes no `api`. Every
        // three-segment path the two `api/` registrations share; `api/Values/{action}/{id}` the attribute route may take.
        expect(await routesOf("Site/Api/ValuesController.cs")).toEqual(["GET api/Values @4"]);
      });

      it("needs a `[FromUri]` or `[ModelBinder]` value of a simple type among the route's values, as a plain one", async () => {
        await registration("Site", "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}/{id}\", new { id = RouteParameter.Optional });");
        await write("Site/Api/FromUriController.cs", ["using System.Web.Http;", "public class FromUriController : ApiController", "{", "    public string Get([FromUri] int id) => \"\";", "    public string Post([ModelBinder] int id) => \"\";", "}"]);

        expect(await routesOf("Site/Api/FromUriController.cs")).toEqual(["GET api/FromUri/{id} @4", "POST api/FromUri/{id} @5"]);
      });

      it("serves no convention route beside a registration whose template it cannot read, which may take any URL first", async () => {
        await registration("Site",
          "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}/{id}\", new { id = RouteParameter.Optional });",
          "config.Routes.MapHttpRoute(\"Built\", Prefix + \"/{controller}\");");
        await write("Site/Api/ValuesController.cs", ["using System.Web.Http;", "public class ValuesController : ApiController", "{", "    public string Get() => \"\";", "}"]);

        expect(await routesOf("Site/Api/ValuesController.cs")).toEqual([]);
      });

      it("reads no class Web API 2 would not take for a controller", async () => {
        await registration("Site", "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}\");");
        await write("Site/Api/Others.cs", [
          "using System.Web.Http;",
          "class HiddenController : ApiController { public string Get() => \"\"; }",
          "public abstract class AbstractController : ApiController { public string Get() => \"\"; }",
          "public class GenericController<T> : ApiController { public string Get() => \"\"; }",
          "public class OwnBaseController : BaseApiController { public string Get() => \"\"; }",
          "public class BaseApiController : ApiController { }",
          "public class Controller : ApiController { public string Get() => \"\"; }",
          "public class NotAControllerName : ApiController { public string Get() => \"\"; }",
          "public class lowercasecontroller : ApiController { public string Get() => \"\"; }",
          "public class Outer { public class NestedController : ApiController { public string Get() => \"\"; } }"
        ]);

        // A nested controller is visible to Web API 2 only if every type around it is public, and a partial one may be made
        // abstract by another part: neither is read.
        expect(await routesOf("Site/Api/Others.cs")).toEqual(["GET api/lowercase @9"]);
      });

      it("joins a page's script and a client's call to the controller that answers it, by the routes it serves", async () => {
        await registration("Site", "config.Routes.MapHttpRoute(name: \"DefaultApi\", routeTemplate: \"api/{controller}/{id}\", defaults: new { id = RouteParameter.Optional });");
        await write("Site/Api/LookupsController.cs", [
          "using System.Web.Http;",
          "public class LookupsController : ApiController",
          "{",
          "    public string Get() => \"\";",
          "    [HttpPut] public bool Update([FromBody] Options item) => true;",
          "}"
        ]);
        const { symbols } = await analyze("Site/Api/LookupsController.cs");
        const symbolIndex = new Map(symbols.filter((symbol) => symbol.kind === "route").map((symbol) => [symbol.name, [{ liveDocPath: "d", sourcePath: "Site/Api/LookupsController.cs", anchor: "a", kind: "route" }]]));
        const script = ts.createSourceFile("lookups.js", [
          "fetch(\"api/lookups\");",
          "fetch(\"/api/lookups/\" + id, { method: \"PUT\" });",
          "fetch(\"api/lookups\", { method: \"POST\" });",
          "fetch(root + \"api/lookups\");"
        ].join("\n"), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

        // A POST nothing answers stays a door by its name; a URL after a computed base names no route of this site.
        expect(inferRouteDependencies({ sourceFile: script, sourcePath: "Site/Scripts/lookups.js", fileIndex: written, symbolIndex })).toEqual([
          { specifier: "Site/Api/LookupsController.cs", resolvedPath: "Site/Api/LookupsController.cs", symbols: ["GET api/Lookups", "PUT api/Lookups/{id}"], kind: "import", basis: "contract" },
          { specifier: "GET {}api/lookups", symbols: [], kind: "import", basis: "contract" },
          { specifier: "POST api/lookups", symbols: [], kind: "import", basis: "contract" }
        ]);
      });

      it("reads only the controller's own project's registrations, and serves nothing from a name two controllers of it share", async () => {
        await write("Tests/Tests.csproj", ["<Project ToolsVersion=\"15.0\"><ItemGroup><ProjectReference Include=\"..\\Site\\Site.csproj\" /></ItemGroup></Project>"]);
        await registration("Tests", "config.Routes.MapHttpRoute(\"InTests\", \"tests/{controller}\");");
        await registration("Site", "config.Routes.MapHttpRoute(\"DefaultApi\", \"api/{controller}\");");
        await write("Site/Api/V1/ValuesController.cs", ["using System.Web.Http;", "namespace V1 { public class ValuesController : ApiController { public string Get() => \"\"; } }"]);
        await write("Site/Api/V2/ValuesController.cs", ["using System.Web.Http;", "namespace V2 { public class ValuesController : ApiController { public string Get() => \"\"; } }"]);
        await write("Site/Api/OnlyController.cs", ["using System.Web.Http;", "public class OnlyController : ApiController { public string Get() => \"\"; }"]);

        expect(await routesOf("Site/Api/V1/ValuesController.cs")).toEqual([]);
        expect(await routesOf("Site/Api/OnlyController.cs")).toEqual(["GET api/Only @2"]);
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
      expect(symbols.filter((symbol) => symbol.kind === "route").map((symbol) => symbol.name)).toEqual(INHERITED.map((_, index) => `POST api/odd/${index}`));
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
      const route   = (sourcePath: string, anchor: string) => ({ liveDocPath: "d", sourcePath, anchor, kind: "route" });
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
        { specifier: "DELETE api/nothing/1", symbols: [], kind: "import", basis: "contract" }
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
      const symbolIndex = new Map([["GET api/receipts/{id}", [{ liveDocPath: "d", sourcePath: "Gateway/Controllers/PaymentsController.cs", anchor: "symbol-get-apireceiptsid", kind: "route" }]]]);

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
        ["dbo.usp_PostPayment", [{ liveDocPath: "d", sourcePath: "Database/dbo.usp_PostPayment.sql", anchor: "symbol-dbousp_postpayment", kind: "procedure" }]],
        ["dbo.Payment",         [{ liveDocPath: "d", sourcePath: "Database/dbo.Payment.sql",         anchor: "symbol-dbopayment",         kind: "table" }]],
        ["PaymentsDb",          [{ liveDocPath: "d", sourcePath: "PaymentService/App.config",         anchor: "symbol-paymentsdb",         kind: "connection-string" }]]
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: contextPath, workspaceRoot, fileIndex: written, symbolIndex });

      expect(result?.dependencies).toEqual([
        { specifier: "PaymentService/App.config",       resolvedPath: "PaymentService/App.config",       symbols: ["PaymentsDb"],          kind: "import" },
        { specifier: "Database/dbo.Payment.sql",         resolvedPath: "Database/dbo.Payment.sql",         symbols: ["dbo.Payment"],         kind: "import", basis: "contract" },
        { specifier: "Database/dbo.usp_PostPayment.sql", resolvedPath: "Database/dbo.usp_PostPayment.sql", symbols: ["dbo.usp_PostPayment"], kind: "import", basis: "contract" },
        { specifier: "dbo.Audit",                        symbols: [], kind: "import", basis: "contract" }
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
        ["CountOrders",         [{ liveDocPath: "d", sourcePath: "Database/procs.sql",   anchor: "symbol-countorders",         kind: "procedure" }]],
        ["archive.CountOrders", [{ liveDocPath: "d", sourcePath: "Database/archive.sql", anchor: "symbol-archivecountorders",  kind: "procedure" }]],
        ["archive.OrdersKept",  [{ liveDocPath: "d", sourcePath: "Database/archive.sql", anchor: "symbol-archiveorderskept",   kind: "table" }]],
        ["archive.PurgeOrders", [{ liveDocPath: "d", sourcePath: "Database/archive.sql", anchor: "symbol-archivepurgeorders",  kind: "procedure" }]]
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: callerPath, workspaceRoot, fileIndex: written, symbolIndex });

      expect(result?.dependencies).toEqual([
        { specifier: "Database/archive.sql", resolvedPath: "Database/archive.sql", symbols: ["archive.OrdersKept"], kind: "import", basis: "contract" },
        { specifier: "Database/procs.sql",   resolvedPath: "Database/procs.sql",   symbols: ["CountOrders"],        kind: "import", basis: "contract" },
        { specifier: "PurgeOrders",          symbols: [], kind: "import", basis: "contract" }
      ]);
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
      const located = (name: string, file: string, kind = "procedure"): [string, ResolvedSymbolLocation[]] => [name, [{ liveDocPath: "d", sourcePath: file, anchor: `symbol-${name.toLowerCase()}`, kind }]];
      const symbolIndex = new Map<string, ResolvedSymbolLocation[]>([
        located("GetOrder", "Database/GetOrder.sql"), located("ShipOrder", "Database/ShipOrder.sql"), located("RawOrder", "Database/RawOrder.sql"),
        located("TextOnly", "Database/TextOnly.sql"), located("Built", "Database/Built.sql"),
        located("Twice", "Database/dbo.Twice.sql"), located("dbo.Twice", "Database/other.sql"), located("Orders", "Database/Orders.sql", "table")
      ]);

      const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Orders.cs"), workspaceRoot, fileIndex: written, symbolIndex });

      // One procedure two scripts create (`Twice` and `dbo.Twice`) joins both. A command of type text, a name built at run
      // time, a constant naming a table: nothing,
      // and no name is kept with no wire.
      expect(result?.dependencies.filter((entry) => entry.basis === "contract").map((entry) => entry.specifier).sort()).toEqual([
        "Database/GetOrder.sql", "Database/RawOrder.sql", "Database/ShipOrder.sql", "Database/dbo.Twice.sql", "Database/other.sql"
      ].sort());
    });

    // The second review's means of folding, tried on the rule of a string of SQL with a verb: since the night of 2026-12-03 no
    // constant is folded into a string of SQL, so none draws a line (the csharp-to-procedures record, section 14).
    // The one place the reader reads a name, ruled on 2026-12-03 (the csharp-to-procedures record, section 14): inside a
    // string of SQL, a constant the same class declares is read with its value. Each case names a table, so that no
    // by-name line can stand in for the reading; the estate's shape names a procedure no scan of its own holds.
    describe("inside a string of SQL, a constant the same class declares is read with its value", () => {
      const tables = new Map<string, ResolvedSymbolLocation[]>([["Ledger", [{ liveDocPath: "d", sourcePath: "Database/dbo.Ledger.sql", anchor: "symbol-ledger", kind: "table" }]]]);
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
        ["DecoyTable", [{ liveDocPath: "d", sourcePath: "Database/dbo.DecoyTable.sql", anchor: "symbol-decoytable", kind: "table" }]]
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
