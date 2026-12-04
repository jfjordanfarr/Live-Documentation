/**
 * A generated SOAP proxy joined to the service it was made from, by the contract's name in its namespace: the rule in
 * three sentences of the probe of 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
 * service-proxies/README.md). The cases are shaped on what was read by hand there: WebsitePanel's ASMX proxies and
 * services, eShopModernizing's two copies of one WCF service, and Microsoft's WCF samples.
 */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ResolvedSymbolLocation } from "../coreTypes";
import { aspNetMarkupAdapter } from "./aspnet";
import { ASMX_REASONS, csharpAdapter, SERVICE_CONTRACT_REASONS } from "./csharp";

describe("csharpAdapter: SOAP service contracts", () => {
  let workspaceRoot: string;
  let written: Set<string>;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "csharp-contracts-"));
    written = new Set();
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  async function write(relativePath: string, lines: string[]): Promise<void> {
    const absolutePath = path.join(workspaceRoot, relativePath);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, `${lines.join("\n")}\n`, "utf8");
    written.add(relativePath);
  }

  async function analyze(relativePath: string, symbolIndex?: Map<string, ResolvedSymbolLocation[]>) {
    const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, relativePath), workspaceRoot, fileIndex: written, symbolIndex });
    if (!result) throw new Error("adapter returned null");
    return result;
  }

  /** The contracts each file declares, as the first pass gives them, `name @line`. */
  async function declared(relativePath: string): Promise<string[]> {
    return (await analyze(relativePath)).symbols.filter((symbol) => symbol.kind === "service-contract").map((symbol) => `${symbol.name} @${symbol.location?.line}`);
  }

  /** The symbol index of every file written, as the generator's first pass builds it. */
  async function symbolIndex(): Promise<Map<string, ResolvedSymbolLocation[]>> {
    const index = new Map<string, ResolvedSymbolLocation[]>();
    for (const file of written) {
      if (!file.endsWith(".cs")) continue;
      for (const symbol of (await analyze(file)).symbols) {
        index.set(symbol.name, [...(index.get(symbol.name) ?? []), { liveDocPath: `${file}.md`, sourcePath: file, anchor: `symbol-${symbol.name}`, kind: symbol.kind }]);
      }
    }
    return index;
  }

  /** The lines a file draws observed from a contract, and what it says it left unlinked. */
  async function joined(relativePath: string) {
    const result = await analyze(relativePath, await symbolIndex());
    return {
      lines: result.dependencies.filter((entry) => entry.basis === "contract").map((entry) => ({ specifier: entry.specifier, symbols: entry.symbols })),
      notices: result.notices ?? []
    };
  }

  const ES = "http://smbsaas/websitepanel/enterpriseserver";

  /** An ASMX service as WebsitePanel's enterprise server writes one. */
  function asmxService(className: string, attribute: string, extra: string[] = []): string[] {
    return [
      "using System.Web.Services;",
      "namespace WebsitePanel.EnterpriseServer",
      "{",
      `    ${attribute}`,
      "    [WebServiceBinding(ConformsTo = WsiProfiles.BasicProfile1_1)]",
      `    public class ${className} : System.Web.Services.WebService`,
      "    {",
      ...extra,
      "        [WebMethod]",
      "        public int GetMyPackages(int userId) { return userId; }",
      "    }",
      "}"
    ];
  }

  /** An ASMX service as a site holds one: its code-behind, and the `.asmx` whose directive names the class and the file. */
  async function service(codeBehind: string, className: string, attribute: string): Promise<void> {
    await write(codeBehind, asmxService(className, attribute));
    await asmxFile(codeBehind, `WebsitePanel.EnterpriseServer.${className}`);
  }

  /** The `.asmx` beside a code-behind, naming the class (`Class=`) and the code-behind (`CodeBehind=`, left out when `codeBehind` is false). */
  async function asmxFile(codeBehindPath: string, qualifiedClass: string, codeBehind = true): Promise<void> {
    const file = codeBehindPath.replace(/\.cs$/u, "");
    const behind = codeBehind ? ` CodeBehind="${file.slice(file.lastIndexOf("/") + 1)}.cs"` : "";
    await write(file, [`<%@ WebService Language="C#"${behind} Class="${qualifiedClass}" %>`]);
  }

  /** An ASMX proxy as `wsdl.exe` writes one, over WSE 3's base. */
  function asmxProxy(className: string, binding: string, base = "Microsoft.Web.Services3.WebServicesClientProtocol"): string[] {
    return [
      "namespace WebsitePanel.EnterpriseServer {",
      "    [System.CodeDom.Compiler.GeneratedCodeAttribute(\"wsdl\", \"2.0.50727.42\")]",
      "    [System.Diagnostics.DebuggerStepThroughAttribute()]",
      `    ${binding}`,
      "    [System.Xml.Serialization.XmlIncludeAttribute(typeof(object[]))]",
      `    public partial class ${className} : ${base} {`,
      `        [System.Web.Services.Protocols.SoapDocumentMethodAttribute("${ES}/GetMyPackages", RequestNamespace="${ES}", ResponseNamespace="${ES}")]`,
      "        public int GetMyPackages(int userId) { object[] results = this.Invoke(\"GetMyPackages\", new object[] { userId }); return (int)results[0]; }",
      "    }",
      "}"
    ];
  }

  /** A WCF service contract written by hand. */
  function wcfContract(name: string, attribute = "[ServiceContract]"): string[] {
    return [
      "using System.ServiceModel;",
      "namespace eShopWCFService",
      "{",
      `    ${attribute}`,
      `    public interface ${name}`,
      "    {",
      "        [OperationContract]",
      "        string GetCatalogItems(int pageIndex);",
      "    }",
      "}"
    ];
  }

  /** A WCF service reference's contract and client, as Visual Studio's "Add Service Reference" writes them. */
  function wcfReference(name: string, contractAttribute: string, generator = "System.ServiceModel"): string[] {
    return [
      "namespace eShopWinForms.eShopServiceReference {",
      `    [System.CodeDom.Compiler.GeneratedCodeAttribute("${generator}", "4.0.0.0")]`,
      `    ${contractAttribute}`,
      `    public interface ${name} {`,
      `        [System.ServiceModel.OperationContractAttribute(Action="http://tempuri.org/${name}/GetCatalogItems", ReplyAction="http://tempuri.org/${name}/GetCatalogItemsResponse")]`,
      "        string GetCatalogItems(int pageIndex);",
      "    }",
      `    [System.CodeDom.Compiler.GeneratedCodeAttribute("${generator}", "4.0.0.0")]`,
      `    public partial class CatalogServiceClient : System.ServiceModel.ClientBase<eShopWinForms.eShopServiceReference.${name}>, eShopWinForms.eShopServiceReference.${name} {`,
      "        public string GetCatalogItems(int pageIndex) { return base.Channel.GetCatalogItems(pageIndex); }",
      "    }",
      "}"
    ];
  }

  describe("what a service declares", () => {
    it("an ASMX service declares its name followed by Soap in its namespace, at its WebService attribute; a WCF contract its name in its namespace", async () => {
      await service("EnterpriseServer/esPackages.asmx.cs", "esPackages", `[WebService(Namespace = "${ES}")]`);
      await service("EnterpriseServer/esOCS.asmx.cs", "esOCS", "[WebService(Namespace = \"http://tempuri.org/\", Name = \"OCS\")]");
      await write("Service/ICatalogService.cs", wcfContract("ICatalogService"));
      await write("Hub/IPaymentHub.cs", wcfContract("IPaymentHub", "[ServiceContract(Namespace = \"http://estate.example/payments/hub\", Name = \"PaymentHub\")]"));

      expect(await declared("EnterpriseServer/esPackages.asmx.cs")).toEqual([`{${ES}}esPackagesSoap @4`]);
      expect(await declared("EnterpriseServer/esOCS.asmx.cs")).toEqual(["{http://tempuri.org/}OCSSoap @4"]);
      expect(await declared("Service/ICatalogService.cs")).toEqual(["{http://tempuri.org/}ICatalogService @4"]);
      expect(await declared("Hub/IPaymentHub.cs")).toEqual(["{http://estate.example/payments/hub}PaymentHub @4"]);
    });

    it("an ASMX service with no WebService attribute declares its class's name in the default namespace, at its name", async () => {
      await asmxFile("Service/Plain.asmx.cs", "Plain");
      await write("Service/Plain.asmx.cs", [
        "public class Plain : HostingServiceProviderWebService",
        "{",
        "    [System.Web.Services.WebMethod]",
        "    public int Ping() { return 1; }",
        "}"
      ]);
      expect(await declared("Service/Plain.asmx.cs")).toEqual(["{http://tempuri.org/}PlainSoap @1"]);
    });

    it("declares nothing for a class without a WebMethod of its own, a contract the generator wrote, a generic contract without a name, or a name or namespace written as a constant", async () => {
      // mojoPortal's handlers carry Visual Studio's template attributes and serve no SOAP operation.
      await write("Web/SiteMap.ashx.cs", [
        "using System.Web.Services;",
        "[WebService(Namespace = \"http://tempuri.org/\")]",
        "[WebServiceBinding(ConformsTo = WsiProfiles.BasicProfile1_1)]",
        "public class SiteMap : IHttpHandler { public void ProcessRequest(HttpContext context) { } }"
      ]);
      await write("Client/Reference.cs", wcfReference("ICatalogService", "[System.ServiceModel.ServiceContractAttribute(ConfigurationName=\"eShopServiceReference.ICatalogService\")]"));
      await write("Service/IRepository.cs", ["[System.ServiceModel.ServiceContract]", "public interface IRepository<T> { [OperationContract] T Get(int id); }"]);
      await write("Service/Named.cs", ["[ServiceContract(Namespace = Namespaces.Hub)]", "public interface INamed { }"]);
      await service("Service/Named.asmx.cs", "Named", "[WebService(Namespace = Namespaces.Hub)]");
      for (const file of ["Web/SiteMap.ashx.cs", "Client/Reference.cs", "Service/IRepository.cs", "Service/Named.cs", "Service/Named.asmx.cs"]) {
        expect(await declared(file)).toEqual([]);
      }
    });

    describe("what the first review of 2026-12-04 found claimed falsely: a class no `.asmx` names serves no SOAP, whatever it marks", () => {
      it("a Web Forms page method serves no SOAP: the page declares nothing", async () => {
        await write("Default.aspx.cs", ["public partial class Checkout : Page { [WebMethod] public static string GetPrice(int id) { return \"1\"; } }"]);
        await write("Checkout.cs", ["public class Checkout : System.Web.UI.Page { [System.Web.Services.WebMethod] public static string GetPrice(int id) { return \"1\"; } }"]);
        expect(await declared("Default.aspx.cs")).toEqual([]);
        expect(await declared("Checkout.cs")).toEqual([]);
      });

      it("an abstract base, or a half of a partial class, that no `.asmx` names declares nothing", async () => {
        await write("ServiceBase.cs", ["[WebService(Namespace = \"urn:billing\")]", "public abstract class ServiceBase : WebService { [WebMethod] public string Ping() { return \"\"; } }"]);
        await write("Orders.Methods.cs", ["public partial class Orders { [WebMethod] public int Count() { return 0; } }"]);
        expect(await declared("ServiceBase.cs")).toEqual([]);
        expect(await declared("Orders.Methods.cs")).toEqual([]);
      });

    });

    describe("what the second review of 2026-12-04 found, and the simpler rule it left", () => {
      it("a contract svcutil wrote with its marks taken off reads as a second declaration, and joins nothing", async () => {
        // The WCF samples' UserNamePasswordValidator: the first review's sign of a copy (a ClientBase of the same file) was
        // taken out when the second read a service's own contract as a copy by it; the copy now suppresses, it draws no line.
        await write("Service/service.cs", wcfContract("ICalculator", "[ServiceContract(Namespace = \"http://Microsoft.Samples.UserNamePasswordValidator\")]"));
        await write("client/generatedProxy.cs", [
          "[System.ServiceModel.ServiceContractAttribute(Namespace=\"http://Microsoft.Samples.UserNamePasswordValidator\", ConfigurationName=\"ICalculator\")]",
          "public interface ICalculator { [System.ServiceModel.OperationContractAttribute] double Add(double n1, double n2); }",
          "public partial class CalculatorClient : System.ServiceModel.ClientBase<ICalculator>, ICalculator { public double Add(double n1, double n2) { return base.Channel.Add(n1, n2); } }"
        ]);
        await write("client/Reference.cs", wcfReference("ICalculator", "[System.ServiceModel.ServiceContractAttribute(Namespace=\"http://Microsoft.Samples.UserNamePasswordValidator\")]"));
        expect(await declared("client/generatedProxy.cs")).toEqual(["{http://Microsoft.Samples.UserNamePasswordValidator}ICalculator @1"]);
        expect((await joined("client/Reference.cs")).lines).toEqual([]);
      });

      it("a service's contract beside a ClientBase over another interface of the same last name keeps its door (the review's c16)", async () => {
        await write("App/Both.cs", [
          "using System.ServiceModel;",
          "namespace c16.Server { [ServiceContract(Namespace = \"urn:c16\")] public interface IStatus { [OperationContract] string Ping(); } }",
          "namespace c16.Upstream { public class StatusClient : ClientBase<Vendor.IStatus> { } }"
        ]);
        expect(await declared("App/Both.cs")).toEqual(["{urn:c16}IStatus @2"]);
        expect(await joined("App/Both.cs")).toEqual({ lines: [], notices: [] });
      });

      it("a contract no file declares is kept by its name, its line saying it names a service contract, for a join of several scans to match like to like (the review's e03, e04)", async () => {
        await write("Gateways.PayPal/Reference.cs", asmxProxy("PayPalAPISoapBinding", "[System.Web.Services.WebServiceBindingAttribute(Name=\"PayPalAPISoapBinding\", Namespace=\"urn:ebay:api:PayPalAPI\")]", "System.Web.Services.Protocols.SoapHttpClientProtocol"));
        const result = await analyze("Gateways.PayPal/Reference.cs", await symbolIndex());
        expect(result.dependencies.filter((entry) => entry.basis === "contract")).toEqual([{ specifier: "{urn:ebay:api:PayPalAPI}PayPalAPISoapBinding", symbols: [], kind: "import", basis: "contract", opening: "service-contract" }]);
      });

      // The three false doors of the rule "a class with a non-static [WebMethod] of its own is an ASMX service", held as
      // known failing cases until the third milestone of 2026-12-04 read the class an `.asmx` file's directive names.
      it("a non-static [WebMethod] on a page no `.asmx` names declares nothing (the review's a13)", async () => {
        await write("Web/Default.aspx.cs", ["public class DefaultPage : System.Web.UI.Page { [WebMethod] public string Hello() { return \"x\"; } }"]);
        expect(await declared("Web/Default.aspx.cs")).toEqual([]);
      });

      it("a service whose [WebMethod]s are all inherited is the class its `.asmx` names, and its base declares nothing (the review's a14)", async () => {
        await write("Web/Base.cs", ["public class A14Base : WebService { [WebMethod] public int Op() { return 1; } }"]);
        await write("Web/A14Svc.asmx.cs", ["[WebService(Namespace = \"urn:a14\")] public class A14Svc : A14Base { }"]);
        await asmxFile("Web/A14Svc.asmx.cs", "A14Svc");
        expect([...(await declared("Web/Base.cs")), ...(await declared("Web/A14Svc.asmx.cs"))]).toEqual(["{urn:a14}A14SvcSoap @1"]);
      });

      it.fails("a known false door: a [WebService] attribute inside a conditional section is not read, so the default namespace is claimed (the review's p13)", async () => {
        await asmxFile("Web/Svc.asmx.cs", "Svc");
        await write("Web/Svc.asmx.cs", ["#if DEBUG", "[WebService(Namespace = \"urn:p13-debug\")]", "#else", "[WebService(Namespace = \"urn:p13\")]", "#endif", "public class Svc : WebService { [WebMethod] public int Op() { return 1; } }"]);
        expect(await declared("Web/Svc.asmx.cs")).not.toContain("{http://tempuri.org/}SvcSoap @6");
      });
    });

    it("writes a name as XML does, and reads a raw string and a contract on a class", async () => {
      await write("Service/Spaced.asmx", ["<%@ WebService Language=\"C#\" Class=\"Spaced\" %>"]);
      await write("Service/Names.cs", [
        "[ServiceContract(Namespace = \"urn:d8\")] public interface @IEight { }",
        "[WebService(Name = \"My Service\", Namespace = \"urn:d10\")] public class Spaced : WebService { [WebMethod] public int A() { return 1; } }",
        "[ServiceContract(Namespace = \"\"\"urn:d3\"\"\")] public class Ajax { [OperationContract] public int B() { return 1; } }"
      ]);
      expect(await declared("Service/Names.cs")).toEqual(["{urn:d8}IEight @1", "{urn:d10}My_x0020_ServiceSoap @2", "{urn:d3}Ajax @3"]);
    });

    it("gives the door to the half of a partial class the `.asmx` names as its code-behind, and to a class an `.asmx` names with no code-behind by the project they share", async () => {
      await write("Web/Orders.asmx.cs", ["[WebService(Namespace = \"urn:shop\")] public partial class Orders : WebService { }"]);
      await write("Web/Orders.Methods.cs", ["public partial class Orders { [WebMethod] public int Count() { return 0; } }"]);
      await asmxFile("Web/Orders.asmx.cs", "Orders");
      await write("Site/Site.csproj", ["<Project />"]);
      await write("Site/App_Code/Billing.cs", ["namespace Shop { [WebService(Namespace = \"urn:shop\")] public class Billing : WebService { } }"]);
      await write("Site/Billing.asmx", ["<%@ WebService Language=\"C#\" Class=\"Shop.Billing, Shop\" %>"]);
      expect(await declared("Web/Orders.asmx.cs")).toEqual(["{urn:shop}OrdersSoap @1"]);
      expect(await declared("Web/Orders.Methods.cs")).toEqual([]);
      expect(await declared("Site/App_Code/Billing.cs")).toEqual(["{urn:shop}BillingSoap @1"]);
    });

    it("draws the `.asmx` file to the class that gives its door wherever it stands, and keeps by name, and says, a class that gives none", async () => {
      await write("Web/Web.csproj", ["<Project />"]);
      await write("Web/Orders.asmx", ["<%@ WebService Language=\"C#\" Class=\"Shop.Services.Orders, Shop.Services\" %>"]);
      await write("Services/Services.csproj", ["<Project />"]);
      await write("Services/Orders.cs", ["namespace Shop.Services { [WebService(Namespace = \"urn:shop\")] public class Orders : WebService { } }"]);
      await write("Web/Gone.asmx", ["<%@ WebService Language=\"C#\" Class=\"Shop.Gone\" %>"]);
      await write("Web/Twice.asmx", ["<%@ WebService Language=\"C#\" Class=\"Twice\" %>"]);
      await write("a/Twice.cs", ["public class Twice : WebService { }"]);
      await write("b/Twice.cs", ["public class Twice : WebService { }"]);
      await write("Web/Konst.asmx", ["<%@ WebService Language=\"C#\" Class=\"Konst\" %>"]);
      await write("Web/Konst.cs", ["[WebService(Namespace = Names.Shop)] public class Konst : WebService { }"]);
      const read = async (file: string) => {
        const result = await aspNetMarkupAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: written });
        return { lines: result?.dependencies.map((entry) => entry.resolvedPath ?? `kept ${entry.specifier}`), notices: result?.notices ?? [] };
      };
      expect(await read("Web/Orders.asmx")).toEqual({ lines: ["Services/Orders.cs"], notices: [] });
      expect(await read("Web/Gone.asmx")).toEqual({ lines: ["kept Shop.Gone"], notices: [{ reason: ASMX_REASONS.none, subject: "Shop.Gone" }] });
      expect(await read("Web/Twice.asmx")).toEqual({ lines: ["kept Twice"], notices: [{ reason: ASMX_REASONS.several, subject: "Twice" }] });
      expect(await read("Web/Konst.asmx")).toEqual({ lines: ["kept Konst"], notices: [{ reason: ASMX_REASONS.unread, subject: "Konst" }] });
    });

    describe("what the third review of 2026-12-04 found lost or claimed falsely, and now holds", () => {
      it("a partial class's door stands on the half that carries [WebService], with its name, whichever half the `.asmx` names", async () => {
        await write("Web/P.asmx.cs", ["public partial class P : WebService { [WebMethod] public int X() { return 1; } }"]);
        await write("Web/P.Meta.cs", ["[WebService(Namespace = \"urn:partial\", Name = \"Pee\")] public partial class P { }"]);
        await asmxFile("Web/P.asmx.cs", "P");
        await write("Web/Q.a.cs", ["public partial class Q : WebService { [WebMethod] public int X() { return 1; } }"]);
        await write("Web/Q.b.cs", ["[WebService(Namespace = \"urn:q\")] public partial class Q { }"]);
        await write("Web/Q.asmx", ["<%@ WebService Language=\"C#\" Class=\"Q\" %>"]);
        expect([await declared("Web/P.asmx.cs"), await declared("Web/P.Meta.cs")]).toEqual([[], ["{urn:partial}PeeSoap @1"]]);
        expect([await declared("Web/Q.a.cs"), await declared("Web/Q.b.cs")]).toEqual([[], ["{urn:q}QSoap @1"]]);
      });

      it("finds the class an `.asmx` names in another project, as an assembly-qualified `Class` means, and a nested one written `Outer+Inner`", async () => {
        await write("Web/Web.csproj", ["<Project />"]);
        await write("Web/Orders.asmx", ["<%@ WebService Language=\"C#\" Class=\"Shop.Services.Orders, Shop.Services\" %>"]);
        await write("Web/N.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"N.asmx.cs\" Class=\"Ns.Outer+Inner\" %>"]);
        await write("Web/N.asmx.cs", ["namespace Ns { public class Outer { [WebService(Namespace = \"urn:n\")] public class Inner : WebService { } } }"]);
        await write("Services/Services.csproj", ["<Project />"]);
        await write("Services/Orders.cs", ["namespace Shop.Services { [WebService(Namespace = \"urn:shop\")] public class Orders : WebService { } }"]);
        expect(await declared("Services/Orders.cs")).toEqual(["{urn:shop}OrdersSoap @1"]);
        expect(await declared("Web/N.asmx.cs")).toEqual(["{urn:n}InnerSoap @1"]);
      });

      it("looks past a code-behind that does not declare the class, and gives no door where two classes of the name stand apart", async () => {
        await write("Web/Web.csproj", ["<Project />"]);
        await write("Web/S.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"S.asmx.cs\" Class=\"Ns.S\" %>"]);
        await write("Web/S.asmx.cs", ["namespace Ns { public class Helper { } }"]);
        await write("Web/Real/S.cs", ["namespace Ns { [WebService(Namespace = \"urn:s\")] public class S : WebService { } }"]);
        await write("site/Svc.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"~/App_Code/Svc.cs\" Class=\"Svc\" %>"]);
        await write("site/App_Code/Svc.cs", ["[WebService(Namespace = \"urn:site\")] public class Svc : WebService { }"]);
        await write("tools/Tool.cs", ["[WebService(Namespace = \"urn:tool\")] public class Svc : WebService { }"]);
        expect(await declared("Web/Real/S.cs")).toEqual(["{urn:s}SSoap @1"]);
        expect([await declared("site/App_Code/Svc.cs"), await declared("tools/Tool.cs")]).toEqual([[], []]);
      });

      it("reads a binding's arguments in their places when one names its parameter in place (`name: \"…\", \"urn:…\"`)", async () => {
        await service("EnterpriseServer/esPackages.asmx.cs", "esPackages", `[WebService(Namespace = "${ES}")]`);
        await write("Client/NonTrailing.cs", asmxProxy("NonTrailing", `[WebServiceBinding(name: "esPackagesSoap", "${ES}")]`, "SoapHttpClientProtocol"));
        expect((await joined("Client/NonTrailing.cs")).lines).toEqual([{ specifier: "EnterpriseServer/esPackages.asmx.cs", symbols: [`{${ES}}esPackagesSoap`] }]);
      });
    });

    it("reads no attribute inside a comment or a section the compiler leaves out", async () => {
      await write("Service/Commented.cs", [
        "// [ServiceContract(Namespace = \"http://example/\")]",
        "/* [WebService(Namespace = \"http://example/\")] */",
        "public interface ICommented { }",
        "#if false",
        "[ServiceContract]",
        "public interface IHidden { }",
        "#endif"
      ]);
      expect(await declared("Service/Commented.cs")).toEqual([]);
    });
  });

  describe("the join", () => {
    it("joins an ASMX proxy to the one service that declares the binding it names, and not to another of the same namespace", async () => {
      // WebsitePanel: the enterprise server's esOrganizations and the server's Organizations, both of the default namespace.
      await service("EnterpriseServer/esOrganizations.asmx.cs", "esOrganizations", "[WebService(Namespace = \"http://tempuri.org/\")]");
      await service("Server/Organizations.asmx.cs", "Organizations", "[WebService(Namespace = \"http://tempuri.org/\")]");
      await write("EnterpriseServer.Client/OrganizationProxy.cs", asmxProxy("esOrganizations", "[System.Web.Services.WebServiceBindingAttribute(Name=\"esOrganizationsSoap\", Namespace=\"http://tempuri.org/\")]"));
      await write("Server.Client/OrganizationProxy.cs", asmxProxy("Organizations", "[System.Web.Services.WebServiceBindingAttribute(Name = \"OrganizationsSoap\", Namespace = \"http://tempuri.org/\")]", "System.Web.Services.Protocols.SoapHttpClientProtocol"));

      // The proxy's class has the service's qualified name, as WebsitePanel's do; the `.asmx` names the service's file alone.
      expect(await declared("EnterpriseServer.Client/OrganizationProxy.cs")).toEqual([]);
      expect(await joined("EnterpriseServer.Client/OrganizationProxy.cs")).toEqual({ lines: [{ specifier: "EnterpriseServer/esOrganizations.asmx.cs", symbols: ["{http://tempuri.org/}esOrganizationsSoap"] }], notices: [] });
      expect(await joined("Server.Client/OrganizationProxy.cs")).toEqual({ lines: [{ specifier: "Server/Organizations.asmx.cs", symbols: ["{http://tempuri.org/}OrganizationsSoap"] }], notices: [] });
    });

    it("reads a binding's name and namespace by the constructor's parameters they are given to (the second review's A5)", async () => {
      await service("EnterpriseServer/esPackages.asmx.cs", "esPackages", `[WebService(Namespace = "${ES}")]`);
      await write("Client/PackagesProxy.cs", asmxProxy("esPackages", `[WebServiceBinding(ns: "${ES}", name: "esPackagesSoap")]`, "SoapHttpClientProtocol"));
      expect((await joined("Client/PackagesProxy.cs")).lines).toEqual([{ specifier: "EnterpriseServer/esPackages.asmx.cs", symbols: [`{${ES}}esPackagesSoap`] }]);
    });

    it("reads a binding's name and namespace given by position", async () => {
      await service("EnterpriseServer/esPackages.asmx.cs", "esPackages", `[WebService(Namespace = "${ES}")]`);
      await write("Client/PackagesProxy.cs", asmxProxy("esPackages", `[WebServiceBinding("esPackagesSoap", "${ES}")]`, "SoapHttpClientProtocol"));
      expect((await joined("Client/PackagesProxy.cs")).lines).toEqual([{ specifier: "EnterpriseServer/esPackages.asmx.cs", symbols: [`{${ES}}esPackagesSoap`] }]);
    });

    it("joins a generated WCF client contract to the one service contract of its name and namespace, whatever the generator", async () => {
      await write("Service/ICatalogService.cs", wcfContract("ICatalogService"));
      await write("Client/Reference.cs", wcfReference("ICatalogService", "[System.ServiceModel.ServiceContractAttribute(ConfigurationName=\"eShopServiceReference.ICatalogService\")]"));
      await write("Core/Reference.cs", wcfReference("ICatalogService", "[System.ServiceModel.ServiceContractAttribute(Namespace=\"http://tempuri.org/\", ConfigurationName=\"Core.ICatalogService\")]", "Microsoft.Tools.ServiceModel.Svcutil"));
      for (const file of ["Client/Reference.cs", "Core/Reference.cs"]) {
        expect((await joined(file)).lines).toEqual([{ specifier: "Service/ICatalogService.cs", symbols: ["{http://tempuri.org/}ICatalogService"] }]);
      }
    });

    it("joins a WCF client of an ASMX service, which names the service's port type", async () => {
      // The WCF samples' Basic/Client/Interop/ASMX: an ASMX CalculatorService, and its WCF client contract CalculatorServiceSoap.
      await service("service/service.asmx.cs", "CalculatorService", "[WebService(Namespace = \"http://Microsoft.Samples.WCFClientInteropASMX\")]");
      await write("client/generatedClient.cs", wcfReference("CalculatorServiceSoap", "[System.ServiceModel.ServiceContractAttribute(Namespace=\"http://Microsoft.Samples.WCFClientInteropASMX\", ConfigurationName=\"CalculatorServiceSoap\")]", "System.ServiceModel"));
      expect((await joined("client/generatedClient.cs")).lines).toEqual([{ specifier: "service/service.asmx.cs", symbols: ["{http://Microsoft.Samples.WCFClientInteropASMX}CalculatorServiceSoap"] }]);
    });

    describe("bound by the solution: among the declarers, those in a project a solution shares with the proxy's; where none, every declarer", () => {
      const sln = (...projects: string[]) => projects.flatMap((project) => [`Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "x", "${project}", "{00000000-0000-0000-0000-000000000000}"`, "EndProject"]);
      const reference = wcfReference("ICatalogService", "[System.ServiceModel.ServiceContractAttribute(ConfigurationName=\"eShopServiceReference.ICatalogService\")]");

      it("joins each copy's client to its own copy's service, as eShopModernizing's two solutions list them", async () => {
        for (const copy of ["Legacy", "Modernized"]) {
          await write(`${copy}/${copy}.sln`, sln("src\\eShopWinForms\\eShopWinForms.csproj", "src\\eShopWCFService\\eShopWCFService.csproj"));
          await write(`${copy}/src/eShopWinForms/eShopWinForms.csproj`, ["<Project />"]);
          await write(`${copy}/src/eShopWinForms/Connected Services/eShopServiceReference/Reference.cs`, reference);
          await write(`${copy}/src/eShopWCFService/eShopWCFService.csproj`, ["<Project />"]);
          await write(`${copy}/src/eShopWCFService/ICatalogService.cs`, wcfContract("ICatalogService"));
        }
        for (const copy of ["Legacy", "Modernized"]) {
          expect(await joined(`${copy}/src/eShopWinForms/Connected Services/eShopServiceReference/Reference.cs`)).toEqual({ lines: [{ specifier: `${copy}/src/eShopWCFService/ICatalogService.cs`, symbols: ["{http://tempuri.org/}ICatalogService"] }], notices: [] });
        }
      });

      it("joins none, and says so, where no solution holds the proxy, or one holds two declarers; and keeps a sole declarer outside the proxy's solution", async () => {
        // No solution holds the client: every declarer of the scan stands, two of them.
        await write("Loose/Reference.cs", reference);
        // One solution holds the client and both services: the bound leaves two.
        await write("Both/Both.sln", sln("Client\\Client.csproj", "A\\A.csproj", "B\\B.csproj"));
        await write("Both/Client/Client.csproj", ["<Project />"]);
        await write("Both/Client/Reference.cs", reference);
        await write("Both/A/A.csproj", ["<Project />"]);
        await write("Both/A/ICatalogService.cs", wcfContract("ICatalogService"));
        await write("Both/B/B.csproj", ["<Project />"]);
        await write("Both/B/ICatalogService.cs", wcfContract("ICatalogService"));
        // A gateway's solution holds no hub; the hub's contract is declared once, elsewhere: it is joined, as before the bound.
        await write("Gateway/Gateway.sln", sln("Gateway.csproj"));
        await write("Gateway/Gateway.csproj", ["<Project />"]);
        await write("Gateway/HubReference.cs", wcfReference("IPaymentHub", "[System.ServiceModel.ServiceContractAttribute(Namespace=\"urn:hub\", ConfigurationName=\"Hub.IPaymentHub\")]"));
        await write("Hub/Hub.sln", sln("Hub.csproj"));
        await write("Hub/Hub.csproj", ["<Project />"]);
        await write("Hub/IPaymentHub.cs", wcfContract("IPaymentHub", "[ServiceContract(Namespace = \"urn:hub\")]"));

        const several = [{ reason: SERVICE_CONTRACT_REASONS.several, subject: "{http://tempuri.org/}ICatalogService" }];
        const contractsOnly = async (file: string) => { const result = await joined(file); return { lines: result.lines, notices: result.notices.filter((notice) => notice.reason.startsWith("service contracts")) }; };
        expect(await contractsOnly("Loose/Reference.cs")).toEqual({ lines: [], notices: several });
        expect(await contractsOnly("Both/Client/Reference.cs")).toEqual({ lines: [], notices: several });
        expect((await joined("Gateway/HubReference.cs")).lines).toEqual([{ specifier: "Hub/IPaymentHub.cs", symbols: ["{urn:hub}IPaymentHub"] }]);
      });
    });

    it("joins none when two files declare the contract, and says so", async () => {
      // eShopModernizing: the legacy and the modernized solution each hold the service and a client of it.
      await write("Legacy/eShopWCFService/ICatalogService.cs", wcfContract("ICatalogService"));
      await write("Modernized/eShopWCFService/ICatalogService.cs", wcfContract("ICatalogService"));
      await write("Legacy/eShopWinForms/Reference.cs", wcfReference("ICatalogService", "[System.ServiceModel.ServiceContractAttribute(ConfigurationName=\"eShopServiceReference.ICatalogService\")]"));
      expect(await joined("Legacy/eShopWinForms/Reference.cs")).toEqual({ lines: [], notices: [{ reason: SERVICE_CONTRACT_REASONS.several, subject: "{http://tempuri.org/}ICatalogService" }] });
    });

    it("names nothing from a WebServiceBinding on a class that is no SOAP client, nor from a binding whose name is a constant", async () => {
      await service("EnterpriseServer/esPackages.asmx.cs", "esPackages", `[WebService(Namespace = "${ES}")]`);
      await write("Client/Lookalike.cs", [`[WebServiceBinding(Name = "esPackagesSoap", Namespace = "${ES}")]`, "public class Lookalike : Helper { }"]);
      await write("Client/Constant.cs", asmxProxy("Constant", `[WebServiceBinding(Name = Bindings.Packages, Namespace = "${ES}")]`, "SoapHttpClientProtocol"));
      expect((await joined("Client/Lookalike.cs")).lines).toEqual([]);
      expect((await joined("Client/Constant.cs")).lines).toEqual([]);
    });
  });
});
