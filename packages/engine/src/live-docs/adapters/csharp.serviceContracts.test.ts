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

  /**
   * The service-contract bindings each file's real symbols carry (ASMX doors in `openings`, WCF contracts in
   * `contracts`), `name @symbolLine`. Under the "third way" (2026-12-06) no duplicate sibling `service-contract` symbol
   * is emitted beside the class or interface.
   */
  async function declared(relativePath: string): Promise<string[]> {
    const result = await analyze(relativePath);
    expect(result.symbols.some((symbol) => symbol.kind === "service-contract")).toBe(false);
    const bindings: string[] = [];
    for (const symbol of result.symbols) {
      for (const b of [...(symbol.openings ?? []), ...(symbol.contracts ?? [])]) {
        if (b.kind === "service-contract") bindings.push(`${b.name} @${symbol.location?.line}`);
      }
    }
    return bindings;
  }

  /** The symbol index of every file written, as the generator's first pass builds it (including symbol bindings). */
  async function symbolIndex(): Promise<Map<string, ResolvedSymbolLocation[]>> {
    const index = new Map<string, ResolvedSymbolLocation[]>();
    const add = (name: string, loc: ResolvedSymbolLocation) => index.set(name, [...(index.get(name) ?? []), loc]);
    for (const file of written) {
      if (!file.endsWith(".cs")) continue;
      for (const symbol of (await analyze(file)).symbols) {
        const anchor = `symbol-${symbol.name}`;
        add(symbol.name, { sourcePath: file, anchor, kind: symbol.kind });
        for (const o of symbol.openings ?? []) add(o.name, { sourcePath: file, anchor, kind: o.kind, binding: "opening" });
        for (const c of symbol.contracts ?? []) add(c.name, { sourcePath: file, anchor, kind: c.kind, binding: "contract" });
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

      expect(await declared("EnterpriseServer/esPackages.asmx.cs")).toEqual([`{${ES}}esPackagesSoap @6`]);
      expect(await declared("EnterpriseServer/esOCS.asmx.cs")).toEqual(["{http://tempuri.org/}OCSSoap @6"]);
      expect(await declared("Service/ICatalogService.cs")).toEqual(["{http://tempuri.org/}ICatalogService @5"]);
      expect(await declared("Hub/IPaymentHub.cs")).toEqual(["{http://estate.example/payments/hub}PaymentHub @5"]);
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
        expect(await declared("client/generatedProxy.cs")).toEqual(["{http://Microsoft.Samples.UserNamePasswordValidator}ICalculator @2"]);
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

    it("reads a raw string, a contract on a class and an empty name as none, and declares nothing for a name XML would have to escape", async () => {
      await write("Service/Spaced.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"Names.cs\" Class=\"Spaced\" %>"]);
      await write("Service/Empty.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"Names.cs\" Class=\"Empty\" %>"]);
      await write("Service/Names.cs", [
        "[ServiceContract(Namespace = \"urn:d8\")] public interface @IEight { }",
        "[WebService(Name = \"My Service\", Namespace = \"urn:d10\")] public class Spaced : WebService { [WebMethod] public int A() { return 1; } }",
        "[ServiceContract(Namespace = \"\"\"urn:d3\"\"\")] public class Ajax { [OperationContract] public int B() { return 1; } }",
        "[WebService(Name = \"\", Namespace = \"urn:c01\")] public class Empty : WebService { }",
        "[ServiceContract(Name = \"A_x0020_B\", Namespace = \"urn:c03\")] public interface IEscaped { }"
      ]);
      expect(await declared("Service/Names.cs")).toEqual(["{urn:d8}IEight @1", "{urn:d3}Ajax @3", "{urn:c01}EmptySoap @4"]);
    });

    describe("the class an `.asmx` names, in the code-behind it names, and nowhere else (the stop rule, after the ASMX rule's second review)", () => {
      const read = async (file: string) => {
        const result = await aspNetMarkupAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: written });
        return { lines: result?.dependencies.map((entry) => entry.resolvedPath ?? `kept ${entry.specifier}`), notices: result?.notices ?? [] };
      };

      it("gives a door to the class in the code-behind, nested ones written `Outer+Inner`, and keeps by name and says every other", async () => {
        await write("Web/Web.csproj", ["<Project />"]);
        await write("Web/N.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"N.asmx.cs\" Class=\"Ns.Outer+Inner\" %>"]);
        await write("Web/N.asmx.cs", ["namespace Ns { public class Outer { [WebService(Namespace = \"urn:n\")] public class Inner : WebService { } } }"]);
        // An assembly-qualified class with no code-behind, the class in another project: the third milestone joined it; no longer.
        await write("Web/Orders.asmx", ["<%@ WebService Language=\"C#\" Class=\"Shop.Services.Orders, Shop.Services\" %>"]);
        await write("Services/Services.csproj", ["<Project />"]);
        await write("Services/Orders.cs", ["namespace Shop.Services { [WebService(Namespace = \"urn:shop\")] public class Orders : WebService { } }"]);
        // A code-behind that declares no such class (a stale copy declares it elsewhere in the project).
        await write("Web/S.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"S.asmx.cs\" Class=\"Ns.S\" %>"]);
        await write("Web/S.asmx.cs", ["namespace Ns { public class Helper { } }"]);
        await write("Web/Real/S.cs", ["namespace Ns { [WebService(Namespace = \"urn:s\")] public class S : WebService { } }"]);
        // A contract written as a constant.
        await write("Web/Konst.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"Konst.cs\" Class=\"Konst\" %>"]);
        await write("Web/Konst.cs", ["[WebService(Namespace = Names.Shop)] public class Konst : WebService { }"]);

        expect(await declared("Web/N.asmx.cs")).toEqual(["{urn:n}InnerSoap @1"]);
        expect(await read("Web/N.asmx")).toEqual({ lines: ["Web/N.asmx.cs"], notices: [] });
        expect([await declared("Services/Orders.cs"), await declared("Web/Real/S.cs")]).toEqual([[], []]);
        expect(await read("Web/Orders.asmx")).toEqual({ lines: ["kept Shop.Services.Orders"], notices: [{ reason: ASMX_REASONS.noCodeBehind, subject: "Shop.Services.Orders" }] });
        expect(await read("Web/S.asmx")).toEqual({ lines: ["Web/S.asmx.cs", "kept Ns.S"], notices: [{ reason: ASMX_REASONS.none, subject: "Ns.S" }] });
        expect(await read("Web/Konst.asmx")).toEqual({ lines: ["Web/Konst.cs", "kept Konst"], notices: [{ reason: ASMX_REASONS.unread, subject: "Konst" }] });
      });

      it("gives no door to a partial class whose code-behind half carries no [WebService], or whose other half is a proxy or a WCF contract (the second review's a01, f06, f07)", async () => {
        await write("Web/P.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"P.asmx.cs\" Class=\"P\" %>"]);
        await write("Web/P.asmx.cs", ["public partial class P : WebService { [WebMethod] public int X() { return 1; } }"]);
        await write("Web/P.Attr.cs", ["[WebService(Name = K.N, Namespace = \"http://a01/\")] public partial class P { }"]);
        await write("Web/F.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"F.asmx.cs\" Class=\"F\" %>"]);
        await write("Web/F.asmx.cs", ["public partial class F { }"]);
        await write("Web/F.More.cs", ["public partial class F : System.Web.Services.Protocols.SoapHttpClientProtocol { }"]);
        await write("Web/H.asmx", ["<%@ WebService Language=\"C#\" CodeBehind=\"H.asmx.cs\" Class=\"H\" %>"]);
        await write("Web/H.asmx.cs", ["[WebService(Namespace = \"urn:h\")] public partial class H : WebService { }"]);
        await write("Web/H.More.cs", ["public partial class H { [WebMethod] public int X() { return 1; } }"]);
        for (const file of ["Web/P.asmx.cs", "Web/P.Attr.cs", "Web/F.asmx.cs", "Web/F.More.cs"]) expect(await declared(file)).toEqual([]);
        expect((await read("Web/P.asmx")).notices).toEqual([{ reason: ASMX_REASONS.partial, subject: "P" }]);
        expect([await declared("Web/H.asmx.cs"), await declared("Web/H.More.cs")]).toEqual([["{urn:h}HSoap @1"], []]);
      });

      it("draws no `.asmx` written in VB, or holding its own class, to a C# class of the name elsewhere (the second review's e02, e03)", async () => {
        await write("vb/vb.vbproj", ["<Project />"]);
        await write("vb/Svc.asmx", ["<%@ WebService Language=\"VB\" CodeBehind=\"Svc.asmx.vb\" Class=\"E02.Svc\" %>"]);
        await write("vb/Svc.asmx.vb", ["Namespace E02", "Public Class Svc", "End Class", "End Namespace"]);
        await write("inline/Svc.asmx", ["<%@ WebService Language=\"C#\" Class=\"E02.Svc\" %>", "namespace E02 { public class Svc : System.Web.Services.WebService { } }"]);
        await write("cs/cs.csproj", ["<Project />"]);
        await write("cs/Svc.cs", ["namespace E02 { [WebService(Namespace = \"http://e02/\")] public class Svc : WebService { } }"]);
        expect(await declared("cs/Svc.cs")).toEqual([]);
        expect((await read("vb/Svc.asmx")).lines).toEqual(["vb/Svc.asmx.vb", "kept E02.Svc"]);
        expect((await read("inline/Svc.asmx")).lines).toEqual(["kept E02.Svc"]);
      });
    });

    describe("what the third review of 2026-12-04 found, as the rule now stands", () => {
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

  describe("WCF hosting decoupled from [ServiceContract] declaration (the third way)", () => {
    it("gives a bare [ServiceContract] interface only contract identity, while .svc Service=\"…\" without CodeBehind grants server openings on the hosted class and .svc file", async () => {
      await write("Contracts/Contracts.csproj", ["<Project />"]);
      await write("Contracts/ICalculator.cs", [
        "using System.ServiceModel;",
        "namespace Samples.Contracts;",
        "[ServiceContract(Namespace = \"http://samples.example/\")]",
        "public interface ICalculator { [OperationContract] double Add(double a, double b); }"
      ]);
      await write("Service/Service.csproj", [
        "<Project><ItemGroup><ProjectReference Include=\"..\\Contracts\\Contracts.csproj\" /></ItemGroup></Project>"
      ]);
      await write("Service/CalculatorService.cs", [
        "using Samples.Contracts;",
        "namespace Samples.Service;",
        "public class CalculatorService : ICalculator { public double Add(double a, double b) => a + b; }"
      ]);
      // 89% of real .svc files omit CodeBehind and write only Service="Namespace.Type".
      await write("Service/Calculator.svc", [
        "<%@ ServiceHost Language=\"C#\" Debug=\"true\" Service=\"Samples.Service.CalculatorService\" %>"
      ]);
      await write("Client/Client.csproj", ["<Project />"]);
      await write("Client/ClientCopy.cs", [
        "using System.ServiceModel;",
        "namespace Samples.Client;",
        "[ServiceContract(Namespace = \"http://samples.example/\")]",
        "public interface ICalculator { [OperationContract] double Add(double a, double b); }"
      ]);

      // Shared library interface: contract identity ONLY (not a server opening).
      const contractRes = await analyze("Contracts/ICalculator.cs");
      expect(contractRes.symbols.find((s) => s.name === "ICalculator")?.contracts).toEqual([
        { name: "{http://samples.example/}ICalculator", kind: "service-contract" }
      ]);
      expect(contractRes.symbols.find((s) => s.name === "ICalculator")?.openings).toBeUndefined();

      // Client-side hand-written copy: contract identity ONLY (never a false server opening).
      const clientRes = await analyze("Client/ClientCopy.cs");
      expect(clientRes.symbols.find((s) => s.name === "ICalculator")?.openings).toBeUndefined();

      // Hosted service class: receives the opening because Calculator.svc names it.
      const svcClassRes = await analyze("Service/CalculatorService.cs");
      expect(svcClassRes.symbols.find((s) => s.name === "CalculatorService")?.openings).toEqual([
        { name: "{http://samples.example/}ICalculator", kind: "service-contract" }
      ]);

      // The .svc file itself links to CalculatorService.cs and declares the hosted opening without needing CodeBehind.
      const svcMarkup = await aspNetMarkupAdapter.analyze({
        absolutePath: path.join(workspaceRoot, "Service/Calculator.svc"),
        workspaceRoot,
        fileIndex: written
      });
      expect(svcMarkup?.dependencies.map((d) => d.resolvedPath)).toEqual(["Service/CalculatorService.cs"]);
      expect(svcMarkup?.symbols).toEqual([
        {
          name: "Samples.Service.CalculatorService",
          kind: "service",
          location: { line: 1, character: 1 },
          openings: [{ name: "{http://samples.example/}ICalculator", kind: "service-contract" }]
        }
      ]);
    });

    it("resolves Factory-only .svc directives to the custom ServiceHostFactory class and emits an IIS endpoint door", async () => {
      await write("Service/Service.csproj", ["<Project />"]);
      await write("Service/EchoHostFactory.cs", [
        "namespace Samples.Custom;",
        "public class EchoServiceHostFactory { }"
      ]);
      await write("Service/Echo.svc", [
        "<%@ ServiceHost Language=\"C#\" Factory=\"Samples.Custom.EchoServiceHostFactory\" %>"
      ]);

      const svcMarkup = await aspNetMarkupAdapter.analyze({
        absolutePath: path.join(workspaceRoot, "Service/Echo.svc"),
        workspaceRoot,
        fileIndex: written
      });
      expect(svcMarkup?.dependencies.map((d) => d.resolvedPath)).toEqual(["Service/EchoHostFactory.cs"]);
      expect(svcMarkup?.symbols).toEqual([
        { name: "Echo.svc", kind: "address", location: { line: 1, character: 1 } }
      ]);
    });

    it("extracts inline C# .svc services and openings without self-dependency, and ignores VB, omitted Language, server-commented, and unhosted inline contracts", async () => {
      await write("Service/Service.csproj", ["<Project />"]);
      await write("Service/CustomHostFactory.cs", [
        "namespace Samples.Custom {",
        "  public class CustomHostFactory { }",
        "}"
      ]);
      await write("Service/Inline.svc", [
        "<%@ ServiceHost language=\"c#\" Debug=\"true\" Service=\"Samples.Inline.CalculatorService\" %>",
        "using System.ServiceModel;",
        "namespace Samples.Inline {",
        "  [ServiceContract(Namespace = \"http://samples.inline/\")]",
        "  public interface ICalculator { [OperationContract] double Add(double a, double b); }",
        "  public class CalculatorService : ICalculator { public double Add(double a, double b) => a + b; }",
        "  [ServiceContract(Namespace = \"http://samples.inline/\")]",
        "  public class UnhostedHelper { }",
        "}"
      ]);
      await write("Service/CustomInline.svc", [
        "<%@ ServiceHost Service=\"Samples.Custom.CalculatorService\" Factory=\"Samples.Custom.CustomHostFactory\" Language=\"C#\" %>",
        "using System.ServiceModel;",
        "namespace Samples.Custom {",
        "  [ServiceContract(Namespace = \"http://samples.custom/\")]",
        "  public interface ICalc { }",
        "  public class CalculatorService : ICalc { }",
        "}"
      ]);
      // Counterfactual 1: VB inline .svc must NEVER be fed to C# parser or emit doors.
      await write("Service/VbInline.svc", [
        "<%@ ServiceHost Language=\"VB\" Service=\"Samples.Vb.CalcService\" %>",
        "Namespace Samples.Vb",
        "  <ServiceContract()> Public Interface ICalc",
        "  End Interface",
        "  Public Class CalcService : Implements ICalc",
        "  End Class",
        "End Namespace"
      ]);
      // Counterfactual 2: omitted Language must NOT assume C#.
      await write("Service/NoLang.svc", [
        "<%@ ServiceHost Service=\"Samples.NoLang.CalcService\" %>",
        "namespace Samples.NoLang {",
        "  [System.ServiceModel.ServiceContract] public class CalcService { }",
        "}"
      ]);
      // Counterfactual 3: inline class inside <%-- ... --%> server comment must produce zero doors.
      await write("Service/Commented.svc", [
        "<%@ ServiceHost Language=\"C#\" Service=\"Samples.Commented.CalcService\" %>",
        "<%--",
        "namespace Samples.Commented {",
        "  [System.ServiceModel.ServiceContract] public class CalcService { }",
        "}",
        "--%>"
      ]);
      // Counterfactual 4: inline [ServiceContract] class NOT named in Service="..." must produce zero doors.
      await write("Service/OtherNamed.svc", [
        "<%@ ServiceHost Language=\"C#\" Service=\"Samples.Other.MissingService\" %>",
        "namespace Samples.Other {",
        "  [System.ServiceModel.ServiceContract] public class UnhostedService { }",
        "}"
      ]);

      const readSvc = (file: string) => aspNetMarkupAdapter.analyze({
        absolutePath: path.join(workspaceRoot, file),
        workspaceRoot,
        fileIndex: written
      });

      const inline = await readSvc("Service/Inline.svc");
      // Must NOT emit a self-dependency loop, and must emit ONLY the hosted service's contract (not UnhostedHelper).
      expect(inline?.dependencies).toEqual([]);
      expect(inline?.symbols).toEqual([
        {
          name: "Samples.Inline.CalculatorService",
          kind: "service",
          location: { line: 6, character: 1 },
          openings: [{ name: "{http://samples.inline/}ICalculator", kind: "service-contract" }]
        }
      ]);

      const customInline = await readSvc("Service/CustomInline.svc");
      expect(customInline?.dependencies.map((d) => d.resolvedPath)).toEqual(["Service/CustomHostFactory.cs"]);
      expect(customInline?.symbols).toEqual([
        {
          name: "Samples.Custom.CalculatorService",
          kind: "service",
          location: { line: 6, character: 1 },
          openings: [{ name: "{http://samples.custom/}ICalc", kind: "service-contract" }]
        }
      ]);

      for (const negative of ["Service/VbInline.svc", "Service/NoLang.svc", "Service/Commented.svc", "Service/OtherNamed.svc"]) {
        const result = await readSvc(negative);
        expect(result?.symbols, negative).toEqual([]);
      }
    });
  });
});
