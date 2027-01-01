import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { buildWorkspaceIndexes } from "../discovery";
import { dotnetConfigAdapter } from "./dotnetConfig";

describe("dotnetConfigAdapter", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "dotnet-config-"));
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  const HUB_CONFIG = [
    "<?xml version=\"1.0\"?>",
    "<configuration>",
    "  <appSettings>",
    "    <add key=\"Hub.Workload\" value=\"Consumer\" />",
    "  </appSettings>",
    "  <connectionStrings>",
    "    <add name=\"PaymentsDb\" connectionString=\"Server=x\" providerName=\"System.Data.SqlClient\" />",
    "  </connectionStrings>",
    "  <system.serviceModel>",
    "    <services>",
    "      <service name=\"Estate.Hub.PaymentHub\">",
    "        <endpoint address=\"net.tcp://hub:8731/PaymentHub\" binding=\"netTcpBinding\" contract=\"Estate.Contracts.IPaymentHub\" />",
    "      </service>",
    "    </services>",
    "    <client>",
    "      <endpoint name=\"PaymentService.Consumer.Production\" address=\"net.tcp://payments:8732/PaymentService\" contract=\"Estate.Contracts.IPaymentService\" />",
    "    </client>",
    "  </system.serviceModel>",
    "</configuration>"
  ].join("\n");

  it("publishes settings, connection strings, services, listening addresses and client endpoints, and links contracts and services to their types", async () => {
    await fs.mkdir(path.join(workspaceRoot, "Hub"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "Hub", "IPaymentHub.cs"), "namespace Estate.Contracts { public interface IPaymentHub { } }\n", "utf8");
    await fs.writeFile(path.join(workspaceRoot, "Hub", "PaymentHub.cs"),  "namespace Estate.Hub { public class PaymentHub : Estate.Contracts.IPaymentHub { } }\n", "utf8");
    const configPath = path.join(workspaceRoot, "Hub", "App.config");
    await fs.writeFile(configPath, HUB_CONFIG, "utf8");

    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });

    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual([
      "setting Hub.Workload",
      "connection-string PaymentsDb",
      "service Estate.Hub.PaymentHub",
      "address net.tcp://hub:8731/PaymentHub",
      "endpoint PaymentService.Consumer.Production"
    ]);
    expect(result?.dependencies).toEqual([
      { specifier: "Hub/IPaymentHub.cs", resolvedPath: "Hub/IPaymentHub.cs", symbols: ["IPaymentHub"], kind: "import" },
      { specifier: "Hub/PaymentHub.cs",  resolvedPath: "Hub/PaymentHub.cs",  symbols: ["PaymentHub"],  kind: "import" },
      { specifier: "net.tcp://payments:8732/PaymentService", symbols: [], kind: "import", basis: "configuration",
        fromSymbol: { kind: "endpoint", name: "PaymentService.Consumer.Production" } }
    ]);
  });

  it("links the classes that providers, modules, handlers and section readers are named by", async () => {
    const write = async (file: string, text: string): Promise<void> => {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
    };
    await write("Site/Providers/SqlProvider.cs", "namespace Shop.Providers { public class SqlProvider { } }\n");
    await write("Site/Web/Download.cs", "namespace Shop.Web { public class Download { public class Cache { } } }\n");
    await write("Site/Web/Store.cs", "namespace Shop.Web { public class Store<T> { } }\n");
    await write("Site/Web/Text.cs", "public class Text { }\n");
    const config = path.join(workspaceRoot, "Site", "Web.config");
    await fs.writeFile(config, [
      "<configuration>",
      "  <configSections><section name=\"shop\" type=\"Shop.Web.Download+Cache\" /></configSections>",
      "  <shop><providers><add name=\"sql\" type=\"Shop.Providers.SqlProvider\" kind=\"Shop.Web.Nothing\" /><add name=\"note\" type=\"Text\" /></providers></shop>",
      "  <system.webServer><handlers>",
      "    <add name=\"get\" path=\"Get.axd\" verb=\"*\" type=\"Shop.Web.Download\" />",
      "    <add name=\"many\" type=\"Shop.Web.Store`1[[System.String, mscorlib]]\" />",
      "    <add name=\"theirs\" type=\"System.Web.Handlers.TraceHandler, System.Web\" />",
      "    <!-- <add name=\"old\" type=\"Shop.Web.Old\" /> -->",
      "  </handlers></system.webServer>",
      "</configuration>"
    ].join("\n"), "utf8");

    const result = await dotnetConfigAdapter.analyze({ absolutePath: config, workspaceRoot });

    expect(result?.dependencies).toEqual([
      { specifier: "Site/Providers/SqlProvider.cs", resolvedPath: "Site/Providers/SqlProvider.cs", symbols: ["SqlProvider"], kind: "import" },
      { specifier: "Site/Web/Download.cs", resolvedPath: "Site/Web/Download.cs", symbols: ["Cache", "Download"], kind: "import" },
      { specifier: "Site/Web/Store.cs", resolvedPath: "Site/Web/Store.cs", symbols: ["Store"], kind: "import" }
    ]);
    expect(result?.notices).toBeUndefined();
  });

  it("links a client endpoint to the configuration that listens on its address, observed from configuration", async () => {
    await fs.mkdir(path.join(workspaceRoot, "Hub"), { recursive: true });
    const configPath = path.join(workspaceRoot, "Hub", "App.config");
    await fs.writeFile(configPath, HUB_CONFIG, "utf8");
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["net.tcp://payments:8732/PaymentService", [
        { sourcePath: "PaymentService/App.config", anchor: "symbol-nettcppayments8732paymentservice", kind: "address" }
      ]]
    ]);

    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot, symbolIndex });

    expect(result?.dependencies).toEqual([
      { specifier: "PaymentService/App.config", resolvedPath: "PaymentService/App.config", symbols: ["net.tcp://payments:8732/PaymentService"], kind: "import", basis: "configuration",
        fromSymbol: { kind: "endpoint", name: "PaymentService.Consumer.Production" }, opening: "address" }
    ]);
  });

  it("keeps no password and no key that stands in an address", async () => {
    const configPath = path.join(workspaceRoot, "Web.config");
    await fs.writeFile(configPath, [
      "<configuration><system.serviceModel><client>",
      "  <endpoint name=\"Hub\" address=\"https://caller:secret-one@hub.example.test/Hub.svc?code=secret-two#secret-three\" contract=\"IHub\" />",
      "</client><services><service name=\"Own\"><host><baseAddresses><add baseAddress=\"http://own:secret-four@own.example.test:8080/\" /></baseAddresses></host>",
      "  <endpoint address=\"Own.svc\" binding=\"basicHttpBinding\" contract=\"IOwn\" /></service></services></system.serviceModel></configuration>"
    ].join("\n"), "utf8");
    const all = JSON.stringify(await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot }));
    expect(all).not.toContain("secret"); expect(all).toContain("https://hub.example.test/Hub.svc"); expect(all).toContain("http://own.example.test:8080/Own.svc");
  });

  it("joins a relative service address to the host's base address", async () => {
    const configPath = path.join(workspaceRoot, "App.config");
    await fs.writeFile(configPath, [
      "<configuration><system.serviceModel><services>",
      "  <service name=\"Estate.Hub.PaymentHub\">",
      "    <host><baseAddresses><add baseAddress=\"net.tcp://hub:8731/\" /></baseAddresses></host>",
      "    <endpoint address=\"PaymentHub\" binding=\"netTcpBinding\" contract=\"IPaymentHub\" />",
      "    <endpoint address=\"\" binding=\"mexTcpBinding\" contract=\"IMetadataExchange\" />",
      "  </service>",
      "</services></system.serviceModel></configuration>"
    ].join("\n"), "utf8");

    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });

    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual([
      "service Estate.Hub.PaymentHub",
      "address net.tcp://hub:8731/PaymentHub",
      "address net.tcp://hub:8731"
    ]);
  });

  it("reads single-quoted attribute values, which XML allows", async () => {
    const configPath = path.join(workspaceRoot, "Web.config");
    await fs.writeFile(configPath, "<configuration><appSettings><add key='ClientConfig' value='{ \"refreshInterval\": 5000 }' /></appSettings></configuration>\n", "utf8");

    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });

    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual(["setting ClientConfig"]);
  });

  it("lists the packages a packages.config names as external dependencies", async () => {
    const configPath = path.join(workspaceRoot, "packages.config");
    await fs.writeFile(configPath, "<packages><package id=\"EntityFramework\" version=\"6.5.1\" /><package id=\"Newtonsoft.Json\" /></packages>\n", "utf8");

    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });

    expect(result).toEqual({ symbols: [], dependencies: [
      { specifier: "EntityFramework@6.5.1", symbols: [], kind: "import" },
      { specifier: "Newtonsoft.Json",       symbols: [], kind: "import" }
    ] });
  });

  // An XML comment is no element, as .NET's configuration system reads a file (2026-11-21).
  it("reads no setting, connection, endpoint or package a comment holds, and keeps the lines of what it reads", async () => {
    const configPath = path.join(workspaceRoot, "Web.config");
    await fs.writeFile(configPath, [
      "<configuration>",
      "  <appSettings>",
      "    <!-- <add key=\"Old.Setting\" value=\"x\" /> -->",
      "    <!--",
      "    <add key=\"Older.Setting\" value=\"y\" />",
      "    -->",
      "    <add key=\"Live.Setting\" value=\"z\" />",
      "  </appSettings>",
      "  <connectionStrings><!-- <add name=\"OldDb\" connectionString=\"x\" /> --></connectionStrings>",
      "</configuration>"
    ].join("\n"), "utf8");
    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });
    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name} ${symbol.location?.line ?? ""}`)).toEqual(["setting Live.Setting 7"]);

    const packagesPath = path.join(workspaceRoot, "packages.config");
    await fs.writeFile(packagesPath, "<packages><!-- <package id=\"EntityFramework\" version=\"6.5.1\" /> --><package id=\"Newtonsoft.Json\" /></packages>\n", "utf8");
    expect((await dotnetConfigAdapter.analyze({ absolutePath: packagesPath, workspaceRoot }))?.dependencies.map((entry) => entry.specifier)).toEqual(["Newtonsoft.Json"]);
  });

  // What the configuration reader's own walker got wrong until 2026-12-04, when it took the .NET readers' one walker.
  it("reads a > inside a value as the value's, no tag a CDATA section holds, and a value's entities decoded", async () => {
    const configPath = path.join(workspaceRoot, "Web.config");
    await fs.writeFile(configPath, [
      "<configuration>",
      "  <appSettings>",
      "    <add key=\"Rule\" value=\"a > b\" />",
      "    <add key=\"After.Rule\" value=\"c\" />",
      "    <add key=\"Script\" value=\"x\"><![CDATA[ <add key=\"Hidden\" value=\"y\" /> ]]></add>",
      "    <x:add key=\"Prefixed\" value=\"1\" />",
      "  </appSettings>",
      "  <system.serviceModel><client>",
      "    <endpoint name=\"Search\" address=\"http://search.example/find/a&amp;b\" contract=\"ISearch\" />",
      "  </client></system.serviceModel>",
      "</configuration>"
    ].join("\n"), "utf8");
    const result = await dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });
    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual(["setting Rule", "setting After.Rule", "setting Script", "endpoint Search"]);
    expect(result?.dependencies.map((entry) => entry.specifier)).toEqual(["http://search.example/find/a&b"]);
  });

  // Microsoft's WCF samples: each sample's configuration names `Microsoft.ServiceModel.Samples.ICalculator`, which 24
  // samples declare; until 2026-12-04 each was linked to every one (Probes/what-a-file-sees). Where else a program
  // loads a contract from is not in the text past its own assemblies: one only another program declares is said.
  it("links a contract or type a configuration names to its project's or its output's declaration, and says one only another project declares", async () => {
    const files: Record<string, string> = {
      "One/client/client.csproj": "<Project><ItemGroup><ProjectReference Include=\"..\\shared\\shared.csproj\" /></ItemGroup></Project>",
      "One/client/App.config": "<configuration><system.serviceModel><client><endpoint address=\"http://localhost/one\" contract=\"Samples.ICalculator\" /><endpoint address=\"http://localhost/x\" contract=\"Samples.IShared\" /><endpoint address=\"http://localhost/y\" contract=\"Samples.ITwice\" /></client></system.serviceModel></configuration>",
      "One/client/generatedClient.cs": "namespace Samples { public interface ICalculator { } }",
      "One/shared/shared.csproj": "<Project></Project>",
      "One/shared/IShared.cs": "namespace Samples { public interface IShared { } }",
      "Two/client/client.csproj": "<Project></Project>",
      "Two/client/generatedClient.cs": "namespace Samples { public interface ICalculator { } public interface IShared { } }",
      "Left/Left.csproj": "<Project></Project>",
      "Left/ITwice.cs": "namespace Samples { public interface ITwice { } }",
      "Right/Right.csproj": "<Project></Project>",
      "Right/ITwice.cs": "namespace Samples { public interface ITwice { } }"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "One/client/App.config"), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
    expect(result?.dependencies.filter((entry) => entry.resolvedPath).map((entry) => entry.resolvedPath)).toEqual(["One/client/generatedClient.cs", "One/shared/IShared.cs"]);
    expect(result?.notices).toEqual([{ reason: "type names declared only outside the project's reach, left unlinked", subject: "Samples.ITwice" }]);
  });

  // The third review: a VB sample's configuration was linked to its C# twin, the program's own declaration being in a
  // `.vb` file no reader reads; and a service whose contract its `.svc` holds itself.
  it("says, and does not draw, a name its project may declare in code no reader reads, rather than take one from elsewhere", async () => {
    const files: Record<string, string> = {
      "VB/service/service.vbproj": "<Project></Project>",
      "VB/service/App.config": "<configuration><system.serviceModel><services><service name=\"Samples.CalculatorService\" /></services></system.serviceModel></configuration>",
      "VB/service/service.vb": "Namespace Samples\nPublic Class CalculatorService\nEnd Class\nEnd Namespace",
      "Host/Host.csproj": "<Project></Project>",
      "Host/Web.config": "<configuration><system.serviceModel><client><endpoint address=\"http://localhost/x\" contract=\"Samples.ICalculator\" /></client></system.serviceModel></configuration>",
      "Host/service.svc": "<%@ ServiceHost Language=\"C#\" Service=\"Samples.CalculatorService\" %>\nnamespace Samples { public interface ICalculator { } }",
      "CS/service/service.csproj": "<Project></Project>",
      "CS/service/service.cs": "namespace Samples { public class CalculatorService { } public interface ICalculator { } }"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    for (const config of ["VB/service/App.config", "Host/Web.config"]) {
      const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, config), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
      expect(result?.dependencies.filter((entry) => entry.resolvedPath)).toEqual([]);
      expect(result?.notices?.map((notice) => notice.reason)).toEqual(["type names declared only outside the project's reach, left unlinked"]);
    }
  });

  it("matches a WCF contract by its ServiceContract ConfigurationName while still matching a service by its CLR type name", async () => {
    const files: Record<string, string> = {
      "App/App.csproj": "<Project></Project>",
      "App/Reference.cs": "namespace App.Proxy { [System.ServiceModel.ServiceContract(ConfigurationName = \"ServiceReference.ISocialNetwork\")] public interface ISocialNetwork { } }",
      "App/CalcService.cs": "namespace App.Svc { [System.ServiceModel.ServiceContract(ConfigurationName = \"ICalc\")] public class CalcService { } }",
      "App/App.config": [
        "<configuration><system.serviceModel>",
        "  <services><service name=\"App.Svc.CalcService\"><endpoint address=\"http://localhost/calc\" contract=\"ICalc\" /></service></services>",
        "  <client><endpoint address=\"http://localhost/social\" contract=\"ServiceReference.ISocialNetwork\" /><endpoint address=\"http://localhost/wrong\" contract=\"App.Proxy.ISocialNetwork\" /></client>",
        "</system.serviceModel></configuration>"
      ].join("\n")
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.config"), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
    expect(result?.dependencies.filter((entry) => entry.resolvedPath).map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual([
      "App/CalcService.cs:CalcService",
      "App/Reference.cs:ISocialNetwork"
    ]);
    expect(result?.notices).toBeUndefined();
  });

  // Independent adversarial review (2026-12-05): partial ServiceContract ConfigurationName, ServiceBehavior ConfigurationName,
  // endpoints outside system.serviceModel, endpoint-before-host baseAddresses & multi-scheme baseAddresses, and $(MSBuildProjectName) for EF.
  it("respects partial ConfigurationName, ServiceBehavior ConfigurationName, system.serviceModel scoping, endpoint/baseAddress order and scheme, and $(MSBuildProjectName) for EF models", async () => {
    const files: Record<string, string> = {
      "App/App.csproj": "<Project><ItemGroup><ProjectReference Include=\"..\\Data\\Data.csproj\" /></ItemGroup></Project>",
      "App/ISvc.Part1.cs": "namespace App { [System.ServiceModel.ServiceContract(ConfigurationName = \"MyRef.ISvc\")] public partial interface ISvc { void A(); } }",
      "App/ISvc.Part2.cs": "namespace App { public partial interface ISvc { void B(); } }",
      "App/CustomSvc.cs": "namespace App { [System.ServiceModel.ServiceBehavior(ConfigurationName = \"CustomCalc\")] public class CustomSvc { } }",
      "App/Foo.cs": "namespace App { public class Foo { } }",
      "App/App.config": [
        "<configuration>",
        "  <customSection><endpoint contract=\"App.Foo\" /></customSection>",
        "  <connectionStrings><add name=\"Shop\" connectionString=\"metadata=res://Data/Shop.csdl;provider=System.Data.SqlClient\" /></connectionStrings>",
        "  <system.serviceModel>",
        "    <services>",
        "      <service name=\"CustomCalc\">",
        "        <endpoint address=\"httpEp\" binding=\"basicHttpBinding\" contract=\"MyRef.ISvc\" />",
        "        <endpoint address=\"tcpEp\" binding=\"netTcpBinding\" contract=\"MyRef.ISvc\" />",
        "        <host><baseAddresses><add baseAddress=\"http://localhost:8000/svc\" /><add baseAddress=\"net.tcp://localhost:9000/svc\" /></baseAddresses></host>",
        "      </service>",
        "    </services>",
        "    <client>",
        "      <endpoint address=\"http://localhost/old\" contract=\"App.ISvc\" />",
        "    </client>",
        "  </system.serviceModel>",
        "</configuration>"
      ].join("\n"),
      "App/WrongSvc.config": "<configuration><system.serviceModel><services><service name=\"App.CustomSvc\" /></services></system.serviceModel></configuration>",
      "Data/Data.csproj": "<Project><PropertyGroup><AssemblyName>$(MSBuildProjectName)</AssemblyName></PropertyGroup></Project>",
      "Data/Shop.edmx": "<edmx:Edmx />"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const fileIndex = new Set(Object.keys(files));
    const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.config"), workspaceRoot, fileIndex });
    expect(result?.dependencies.filter((entry) => entry.resolvedPath).map((entry) => `${entry.resolvedPath}:${entry.symbols.join(",")}`)).toEqual([
      "App/CustomSvc.cs:CustomSvc",
      "App/ISvc.Part1.cs:ISvc",
      "Data/Shop.edmx:"
    ]);
    expect(result?.symbols.filter((symbol) => symbol.kind === "address").map((symbol) => symbol.name)).toEqual([
      "http://localhost:8000/svc/httpEp",
      "net.tcp://localhost:9000/svc/tcpEp"
    ]);
    const wrongSvc = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/WrongSvc.config"), workspaceRoot, fileIndex });
    expect(wrongSvc?.dependencies.filter((entry) => entry.resolvedPath)).toEqual([]);
  });

  it("never borrows a base from the first choice, another service or an unrelated binding", async () => {
    const absolutePath = path.join(workspaceRoot, "App.config");
    await fs.writeFile(absolutePath, `<configuration xmlns:x="urn:other">
      <customSection><bindings><customBinding><binding name="Other"><tcpTransport/></binding></customBinding></bindings></customSection>
      <system.serviceModel>
        <services>
          <service name="A">
            <host><baseAddresses>
              <add baseAddress="http://a"/><add baseAddress="net.tcp://a"/><add baseAddress="net.tcp://b"/>
            </baseAddresses></host>
            <endpoint address="ok" binding="customBinding" bindingConfiguration="Http"/>
            <endpoint address="repeated" binding="customBinding" bindingConfiguration="Repeated"/>
            <endpoint address="many" binding="customBinding" bindingConfiguration="Many"/>
            <endpoint address="ambiguous" binding="customBinding" bindingConfiguration="Tcp"/>
            <endpoint address="standard" binding="netTcpBinding"/>
            <endpoint address="mixed" binding="customBinding" bindingConfiguration="Foreign"/>
            <endpoint address="unknown" binding="customBinding" bindingConfiguration="Unknown"/>
            <endpoint address="absent" binding="netNamedPipeBinding"/>
            <endpoint address="net.pipe://absolute" binding="customBinding" bindingConfiguration="Other"/>
          </service>
          <service name="B">
            <host><baseAddresses><add baseAddress="net.tcp://c"/></baseAddresses></host>
            <endpoint address="mismatch" binding="customBinding" bindingConfiguration="Http"/>
            <endpoint address="other" binding="customBinding" bindingConfiguration="Other"/>
            <endpoint address="ok" binding="customBinding" bindingConfiguration="Tcp"/>
          </service>
        </services>
        <bindings><customBinding>
          <binding name="Http"><httpTransport/></binding>
          <binding name="Tcp"><tcpTransport/></binding>
          <binding name="Foreign"><x:httpTransport/></binding>
          <binding name="Repeated"><httpTransport/></binding>
          <binding name="Repeated"><tcpTransport/></binding>
          <binding name="Many"><httpTransport/><tcpTransport/></binding>
        </customBinding></bindings>
      </system.serviceModel>
    </configuration>`);
    const result = await dotnetConfigAdapter.analyze({ absolutePath, workspaceRoot });
    expect(result?.symbols.filter(s => s.kind === "address").map(s => s.name)).toEqual([
      "http://a/ok", "net.pipe://absolute", "net.tcp://c/ok"
    ]);
    expect(result?.notices?.map(notice => notice.subject)).toEqual([
      "repeated", "many", "ambiguous", "standard", "mixed", "unknown", "absent", "mismatch", "other"
    ]);
  });

  describe("an Entity Framework connection string's model", () => {
    const connection = (metadata: string) =>
      `<configuration><connectionStrings><add name="ShopEntities" connectionString="metadata=${metadata};provider=System.Data.SqlClient;provider connection string=&quot;data source=.;initial catalog=Shop&quot;" providerName="System.Data.EntityClient" /></connectionStrings></configuration>`;
    const files = async (entries: Record<string, string>) => {
      for (const [relative, content] of Object.entries(entries)) {
        await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
        await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
      }
      return new Set(Object.keys(entries));
    };
    const project = (references: string[] = []) => `<Project><ItemGroup>${references.map((reference) => `<ProjectReference Include="${reference}" />`).join("")}</ItemGroup></Project>`;

    it("is joined where exactly one .edmx in the configuration's project or a project it references answers the name, and not to a same-named model out of reach", async () => {
      const fileIndex = await files({
        "App/App.csproj": project(["..\\Models\\Models.csproj"]),
        "App/App.config": connection("res://*/Model.csdl|res://*/Model.ssdl|res://*/Model.msl"),
        "Models/Models.csproj": project(),
        "Models/Model.edmx": "<edmx:Edmx />",
        "Other/Other.csproj": project(),
        "Other/Model.edmx": "<edmx:Edmx />"
      });
      const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.config"), workspaceRoot, fileIndex });
      expect(result?.dependencies).toEqual([{ specifier: "Models/Model.edmx", resolvedPath: "Models/Model.edmx", symbols: [], kind: "import", basis: "configuration" }]);
      expect(result?.notices).toBeUndefined();
    });

    // A tier's DLL in a shared Bin folder stands in the output beside the configuration's own (Probes/shared-bin).
    it("searches the project the configuration's project references as a built file, by a HintPath to the file it builds", async () => {
      const fileIndex = await files({
        "Web/Web.csproj": "<Project><ItemGroup><Reference Include=\"Models\"><HintPath>..\\Bin\\Models.dll</HintPath></Reference></ItemGroup></Project>",
        "Web/Web.config": connection("res://*/Model.csdl|res://*/Model.ssdl|res://*/Model.msl"),
        "Models/Models.csproj": "<Project><PropertyGroup><OutputPath>..\\Bin\\</OutputPath></PropertyGroup></Project>",
        "Models/Model.edmx": "<edmx:Edmx />"
      });
      const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Web/Web.config"), workspaceRoot, fileIndex });
      expect(result?.dependencies).toEqual([{ specifier: "Models/Model.edmx", resolvedPath: "Models/Model.edmx", symbols: [], kind: "import", basis: "configuration" }]);
    });

    it("reads an embedded resource's name as the model's path in its project, folders joined by dots", async () => {
      const fileIndex = await files({
        "Web/Web.csproj": project(),
        "Web/Web.config": connection("res://*/Data.Shop.csdl|res://*/Data.Shop.ssdl|res://*/Data.Shop.msl"),
        "Web/Data/Shop.edmx": "<edmx:Edmx />",
        "Web/Shop.edmx": "<edmx:Edmx />"
      });
      const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Web/Web.config"), workspaceRoot, fileIndex });
      expect(result?.dependencies.map((entry) => entry.specifier)).toEqual(["Web/Data/Shop.edmx"]);
    });

    // The second review of 2026-12-04, each case as it gave it.
    it("searches a named assembly alone, reads a quoted metadata as ADO.NET does, and the last of a keyword written twice", async () => {
      const fileIndex = await files({
        "App/App.csproj": project(["..\\DataA\\DataA.csproj", "..\\DataB\\DataB.csproj"]),
        "App/Named.config": connection("res://DataB/Model.csdl|res://DataB/Model.ssdl|res://DataB/Model.msl"),
        "App/Quoted.config": connection("&quot;res://*/M.csdl|res://*/M.ssdl|res://*/M.msl&quot;"),
        "App/Twice.config": "<configuration><connectionStrings><add name=\"Plain\" connectionString=\"Application Name=&quot;x;metadata=res://*/Model.csdl;y&quot;;Server=.\" /><add name=\"Twice\" connectionString=\"metadata=res://*/Model.csdl;metadata=res://*/Sub.M.csdl;provider=System.Data.SqlClient\" /></connectionStrings></configuration>",
        "App/Sub/M.edmx": "<edmx:Edmx />",
        "DataA/DataA.csproj": project(),
        "DataA/Model.edmx": "<edmx:Edmx />",
        "DataB/DataB.csproj": project(),
        "DataB/Model.edmx": "<edmx:Edmx />"
      });
      const analyze = (file: string) => dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex });
      expect((await analyze("App/Named.config"))?.dependencies.map((entry) => entry.specifier)).toEqual(["DataB/Model.edmx"]);
      expect((await analyze("App/Quoted.config"))?.dependencies).toEqual([]);
      expect((await analyze("App/Twice.config"))?.dependencies.map((entry) => entry.specifier)).toEqual(["App/Sub/M.edmx"]);
    });

    it("finds a model in a project the configuration's project reaches only through another, as the output folder holds it", async () => {
      const fileIndex = await files({
        "Web/Web.csproj": project(["..\\Biz\\Biz.csproj"]),
        "Web/Web.config": connection("res://*/Shop.csdl|res://*/Shop.ssdl|res://*/Shop.msl"),
        "Biz/Biz.csproj": project(["..\\Data\\Data.csproj"]),
        "Data/Data.csproj": project(),
        "Data/Shop.edmx": "<edmx:Edmx />"
      });
      const result = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Web/Web.config"), workspaceRoot, fileIndex });
      expect(result?.dependencies.map((entry) => entry.specifier)).toEqual(["Data/Shop.edmx"]);
    });

    it("draws nothing and says so where several models answer, or none", async () => {
      const fileIndex = await files({
        "Web/Web.csproj": project(),
        "Web/Web.config": connection("res://*/"),
        "Web/A.edmx": "<edmx:Edmx />",
        "Web/B.edmx": "<edmx:Edmx />",
        "Lone/Lone.csproj": project(),
        "Lone/App.config": connection("res://*/Missing.csdl|res://*/Missing.ssdl|res://*/Missing.msl")
      });
      const several = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Web/Web.config"), workspaceRoot, fileIndex });
      expect(several?.dependencies).toEqual([]);
      expect(several?.notices).toEqual([{ reason: "Entity Framework models several .edmx files in reach answer, left unlinked", subject: "res://*/" }]);
      const none = await dotnetConfigAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Lone/App.config"), workspaceRoot, fileIndex });
      expect(none?.dependencies).toEqual([]);
      expect(none?.notices).toEqual([{ reason: "Entity Framework models no .edmx file in reach answers, left unlinked", subject: "res://*/Missing" }]);
    });
  });

  describe("a .config that is no .NET configuration (2026-12-04)", () => {
    // Measured on the corpora that day: mojoPortal's SQL scripts and help pages named .config, log4net's own, NuGet's
    // repositories list and a JSON file each held nothing this reader reads, and were called read.
    const read = async (name: string, text: string) => {
      const configPath = path.join(workspaceRoot, name);
      await fs.writeFile(configPath, text, "utf8");
      return dotnetConfigAdapter.analyze({ absolutePath: configPath, workspaceRoot });
    };

    it("is none of this reader's files: another root, no element at all, or a prefixed root", async () => {
      for (const [name, text] of [
        ["log4net.config", "<?xml version=\"1.0\"?>\n<log4net>\n  <appender name=\"File\" />\n</log4net>\n"],
        ["0.0.2.7.config", "CREATE TABLE [dbo].[mp_Items] (\n  [ItemID] int NOT NULL\n)\nGO\n"],
        ["help.config", "<p>Choose the <strong>feature</strong> to add.</p>\n"],
        ["Serilog.default.config", "{ \"Serilog\": { \"MinimumLevel\": \"Error\" } }\n"],
        ["prefixed.config", "<x:configuration xmlns:x=\"urn:x\"><x:appSettings /></x:configuration>\n"]
      ]) {
        expect(await read(name, text), name).toEqual({ symbols: [], dependencies: [], unsupported: true });
      }
    });

    it("reads a configuration, a packages list and a section kept in a file of its own, even one that holds nothing it names", async () => {
      expect((await read("Web.config", HUB_CONFIG))?.unsupported).toBeUndefined();
      expect((await read("NuGet.config", "<configuration>\n  <packageSources />\n</configuration>\n"))?.unsupported).toBeUndefined();
      expect((await read("packages.config", "<packages>\n  <package id=\"Dapper\" version=\"2.0.0\" />\n</packages>\n"))?.unsupported).toBeUndefined();
      const settings = await read("Appleseed.config", "<appSettings>\n  <add key=\"Portal.Name\" value=\"x\" />\n</appSettings>\n");
      expect(settings?.unsupported).toBeUndefined();
      expect(settings?.symbols.map((symbol) => symbol.name)).toEqual(["Portal.Name"]);
      const clients = await read("client.config", "<client>\n  <endpoint name=\"Payments\" address=\"net.tcp://p:1/P\" contract=\"I\" />\n</client>\n");
      expect(clients?.symbols.map((symbol) => symbol.name)).toEqual(["Payments"]);
    });
  });

  it("attaches IIS empty-address WCF <endpoint address=\"\"> contracts as service-contract openings on the <service> symbol (skipping IMetadataExchange)", async () => {
    const files: Record<string, string> = {
      "eShopWCFService/eShopWCFService.csproj": "<Project></Project>",
      "eShopWCFService/ICatalogService.cs": "using System.ServiceModel;\nnamespace eShopWCFService { [ServiceContract] public interface ICatalogService { [OperationContract] string List(); } }",
      "eShopWCFService/CatalogService.svc.cs": "namespace eShopWCFService { public class CatalogService : ICatalogService { public string List() => \"\"; } }",
      "eShopWCFService/Web.config": [
        "<configuration>",
        "  <system.serviceModel>",
        "    <services>",
        "      <service name=\"eShopWCFService.CatalogService\">",
        "        <endpoint address=\"\" binding=\"basicHttpBinding\" contract=\"eShopWCFService.ICatalogService\" />",
        "        <endpoint address=\"mex\" binding=\"mexHttpBinding\" contract=\"IMetadataExchange\" />",
        "      </service>",
        "    </services>",
        "  </system.serviceModel>",
        "</configuration>"
      ].join("\n")
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await dotnetConfigAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "eShopWCFService/Web.config"),
      workspaceRoot,
      fileIndex: new Set(Object.keys(files))
    });
    const serviceSym = result?.symbols.find((s) => s.kind === "service" && s.name === "eShopWCFService.CatalogService");
    expect(serviceSym?.openings).toEqual([{ name: "{http://tempuri.org/}ICatalogService", kind: "service-contract" }]);
  });

  describe("WCF binding compatibility and multi-match honesty (Wave 3)", () => {
    it("refuses to wire incompatible bindings (wsHttpBinding vs basicHttpBinding) and preserves fromSymbol on the ghost", async () => {
      const files: Record<string, string> = {
        "Svc/App.config": [
          "<configuration><system.serviceModel><services>",
          "  <service name=\"Samples.Calc\">",
          "    <endpoint address=\"http://localhost:8000/calc\" binding=\"basicHttpBinding\" contract=\"Samples.ICalc\" />",
          "  </service>",
          "</services></system.serviceModel></configuration>"
        ].join("\n"),
        "ClientMismatch/App.config": [
          "<configuration><system.serviceModel><client>",
          "  <endpoint name=\"CalcWs\" address=\"http://localhost:8000/calc\" binding=\"wsHttpBinding\" contract=\"Samples.ICalc\" />",
          "</client></system.serviceModel></configuration>"
        ].join("\n"),
        "ClientMatch/App.config": [
          "<configuration><system.serviceModel><client>",
          "  <endpoint name=\"CalcBasic\" address=\"http://localhost:8000/calc\" binding=\"basicHttpBinding\" contract=\"Samples.ICalc\" />",
          "</client></system.serviceModel></configuration>"
        ].join("\n")
      };
      for (const [rel, content] of Object.entries(files)) {
        await fs.mkdir(path.dirname(path.join(workspaceRoot, rel)), { recursive: true });
        await fs.writeFile(path.join(workspaceRoot, rel), content, "utf8");
      }
      const fileIndex = new Set(Object.keys(files));
      const { symbols: symbolIndex } = await buildWorkspaceIndexes({
        targetFiles: Object.keys(files).map((f) => path.join(workspaceRoot, f)),
        workspaceRoot,
        fileIndex
      });

      const mismatch = await dotnetConfigAdapter.analyze({
        absolutePath: path.join(workspaceRoot, "ClientMismatch/App.config"),
        workspaceRoot,
        fileIndex,
        symbolIndex
      });
      expect(mismatch?.dependencies).toEqual([
        {
          specifier: "http://localhost:8000/calc",
          symbols: [],
          kind: "import",
          basis: "configuration",
          fromSymbol: { kind: "endpoint", name: "CalcWs" }
        }
      ]);

      const match = await dotnetConfigAdapter.analyze({
        absolutePath: path.join(workspaceRoot, "ClientMatch/App.config"),
        workspaceRoot,
        fileIndex,
        symbolIndex
      });
      expect(match?.dependencies).toEqual([
        {
          specifier: "Svc/App.config",
          resolvedPath: "Svc/App.config",
          symbols: ["http://localhost:8000/calc"],
          kind: "import",
          basis: "configuration",
          opening: "address",
          fromSymbol: { kind: "endpoint", name: "CalcBasic" }
        }
      ]);
    });

    it("leaves multi-match WCF addresses unlinked (preserving fromSymbol) with a Left Unlinked notice when 2+ configs listen", async () => {
      const files: Record<string, string> = {
        "SampleA/App.config": "<configuration><system.serviceModel><services><service name=\"A\"><endpoint address=\"http://localhost:8000/svc\" binding=\"basicHttpBinding\" contract=\"IA\" /></service></services></system.serviceModel></configuration>",
        "SampleB/App.config": "<configuration><system.serviceModel><services><service name=\"B\"><endpoint address=\"http://localhost:8000/svc\" binding=\"basicHttpBinding\" contract=\"IB\" /></service></services></system.serviceModel></configuration>",
        "Client/App.config": "<configuration><system.serviceModel><client><endpoint name=\"SharedEp\" address=\"http://localhost:8000/svc\" binding=\"basicHttpBinding\" contract=\"IA\" /></client></system.serviceModel></configuration>"
      };
      for (const [rel, content] of Object.entries(files)) {
        await fs.mkdir(path.dirname(path.join(workspaceRoot, rel)), { recursive: true });
        await fs.writeFile(path.join(workspaceRoot, rel), content, "utf8");
      }
      const fileIndex = new Set(Object.keys(files));
      const { symbols: symbolIndex } = await buildWorkspaceIndexes({
        targetFiles: Object.keys(files).map((f) => path.join(workspaceRoot, f)),
        workspaceRoot,
        fileIndex
      });

      const client = await dotnetConfigAdapter.analyze({
        absolutePath: path.join(workspaceRoot, "Client/App.config"),
        workspaceRoot,
        fileIndex,
        symbolIndex
      });
      expect(client?.dependencies).toEqual([
        {
          specifier: "http://localhost:8000/svc",
          symbols: [],
          kind: "import",
          basis: "configuration",
          fromSymbol: { kind: "endpoint", name: "SharedEp" }
        }
      ]);
      expect(client?.notices).toContainEqual({
        reason: "WCF addresses two or more configurations listen on, left unlinked",
        subject: "http://localhost:8000/svc"
      });
    });
  });
});
