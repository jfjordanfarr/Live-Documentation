/**
 * Unit tests for ASP.NET Core Minimal API and SignalR registration reading and route composition.
 *
 * Real-world cases are copied as minimal snippets from the cached Bitwarden server repository
 * (`~/.cache/live-documentation/real-repositories/bitwarden-whole`), citing each source file path.
 */
import { describe, expect, it } from "vitest";

import {
  composeEndpoints,
  readEndpointFacts,
  type EndpointFacts
} from "./csharp.minimalApis";
import { readTree } from "./treeSitter";

async function readFacts(source: string): Promise<EndpointFacts> {
  return readTree("c-sharp", source, readEndpointFacts);
}

async function composeSources(sources: Record<string, string>) {
  const files = new Map<string, EndpointFacts>();
  for (const [filePath, source] of Object.entries(sources)) {
    files.set(filePath, await readFacts(source));
  }
  return composeEndpoints(files);
}

describe("csharp.minimalApis", () => {
  describe("real Bitwarden Minimal API and SignalR patterns", () => {
    it("composes PAM LeaseEndpoints through PamEndpointsExtensions and Startup.UseEndpoints", async () => {
      // Minimal snippets from bitwarden-whole:
      // - src/Api/Startup.cs (lines 322-332)
      // - bitwarden_license/src/Services/Pam/Api/Endpoints/PamEndpointsExtensions.cs (lines 18-85)
      // - bitwarden_license/src/Services/Pam/Api/Endpoints/LeaseEndpoints.cs (lines 11-37)
      const startup = `
public class Startup
{
    public void Configure(IApplicationBuilder app)
    {
        app.UseEndpoints(endpoints =>
        {
#if !OSS
            endpoints.MapPamEndpoints();
#endif
        });
    }
}`;

      const pamExtensions = `
public static class PamEndpointsExtensions
{
    public static void MapPamEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGroup("/leases").WithPamDefaults().MapLeaseEndpoints();
    }

    private static RouteGroupBuilder WithPamDefaults(this RouteGroupBuilder group) =>
        group.WithPamDefaults("Application", "pam");

    private static RouteGroupBuilder WithPamDefaults(this RouteGroupBuilder group, string policy, string featureFlagKey)
    {
        group.RequireAuthorization(policy);
        return group;
    }
}`;

      const leaseEndpoints = `
internal static class LeaseEndpoints
{
    public static RouteGroupBuilder MapLeaseEndpoints(this RouteGroupBuilder group)
    {
        group.WithTags("Leases");

        group.MapGet("active", (LeaseEndpointsHandler handler) => handler.GetActive())
            .WithName("Pam_Leases_GetActive");

        group.MapGet("mine", (LeaseEndpointsHandler handler) => handler.GetMine())
            .WithName("Pam_Leases_GetMine");

        group.MapPost("{id:guid}/revoke",
            async (Guid id, LeaseEndpointsHandler handler) => await handler.Revoke(id))
            .WithName("Pam_Leases_Revoke");

        group.MapPost("{id:guid}/extend",
            (Guid id, LeaseEndpointsHandler handler) => handler.Extend(id))
            .WithName("Pam_Leases_Extend");

        return group;
    }
}`;

      const composed = await composeSources({
        "src/Api/Startup.cs": startup,
        "bitwarden_license/src/Services/Pam/Api/Endpoints/PamEndpointsExtensions.cs": pamExtensions,
        "bitwarden_license/src/Services/Pam/Api/Endpoints/LeaseEndpoints.cs": leaseEndpoints
      });

      expect(composed.size).toBe(1);
      const lease = composed.get("bitwarden_license/src/Services/Pam/Api/Endpoints/LeaseEndpoints.cs");
      expect(lease?.hubs).toEqual([]);
      expect(lease?.endpoints.map((endpoint) => endpoint.name)).toEqual([
        "GET leases/active",
        "GET leases/mine",
        "POST leases/{id}/revoke",
        "POST leases/{id}/extend"
      ]);
      expect(lease?.endpoints.every((endpoint) => endpoint.handler === undefined)).toBe(true);
    });

    it("composes nested connectorAdmin and connector local var groups and #if !OSS non-extension mount", async () => {
      // Minimal snippets from bitwarden-whole:
      // - src/Api/Startup.cs (lines 322-335, 443-451)
      // - bitwarden_license/src/Services/Pam/Api/Endpoints/PamEndpointsExtensions.cs (lines 20-40)
      // - bitwarden_license/src/Services/Pam/AccessConnector/Api/Endpoints/AccessConnectorEndpoints.cs (lines 11-26)
      // - bitwarden_license/src/Services/Pam/AccessConnector/Rotation/Api/Endpoints/TargetSystemEndpoints.cs (lines 11-23)
      // - bitwarden_license/src/Services/Pam/AccessConnector/Rotation/Api/Endpoints/RotationJobEndpoints.cs (lines 8-25)
      // - src/Api/Pam/AccessConnector/RotationAttemptCipherEndpoints.cs (lines 22-40)
      const startup = `
public class Startup
{
    public void Configure(IApplicationBuilder app)
    {
        app.UseEndpoints(endpoints =>
        {
#if !OSS
            endpoints.MapPamEndpoints();
            MapPamRotationAttemptCipherEndpoints(endpoints);
#endif
        });
    }

#if !OSS
    private static void MapPamRotationAttemptCipherEndpoints(IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGroup("/access-connectors/rotation/attempts")
            .WithPamAccessConnectorMachineDefaults()
            .MapRotationAttemptCipherEndpoints();
    }
#endif
}`;

      const pamExtensions = `
public static class PamEndpointsExtensions
{
    public static void MapPamEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var connectorAdmin = endpoints.MapGroup("/organizations/{orgId:guid}/access-connectors")
            .WithPamAccessConnectorAdminDefaults();
        connectorAdmin.MapAccessConnectorEndpoints();
        connectorAdmin.MapGroup("/rotation/target-systems").MapTargetSystemEndpoints();

        var connector = endpoints.MapGroup("/access-connectors").WithPamAccessConnectorMachineDefaults();
        connector.MapGroup("/rotation/jobs").MapRotationJobEndpoints();
    }

    private static RouteGroupBuilder WithPamAccessConnectorAdminDefaults(this RouteGroupBuilder group) => group;
    public static RouteGroupBuilder WithPamAccessConnectorMachineDefaults(this RouteGroupBuilder group) => group;
}`;

      const accessConnectors = `
internal static class AccessConnectorEndpoints
{
    public static RouteGroupBuilder MapAccessConnectorEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("", (Guid orgId) => orgId);
        group.MapGet("{id:guid}", (Guid orgId, Guid id) => id);
        group.MapPost("", (Guid orgId) => orgId);
        return group;
    }
}`;

      const targetSystems = `
internal static class TargetSystemEndpoints
{
    public static RouteGroupBuilder MapTargetSystemEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("", (Guid orgId) => orgId);
        group.MapPost("{id:guid}/enable", (Guid orgId, Guid id) => id);
        return group;
    }
}`;

      const rotationJobs = `
internal static class RotationJobEndpoints
{
    public static RouteGroupBuilder MapRotationJobEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("", () => "jobs");
        group.MapPost("{id:guid}/claim", (Guid id) => id);
        return group;
    }
}`;

      const attemptCiphers = `
public static class RotationAttemptCipherEndpoints
{
    public static RouteGroupBuilder MapRotationAttemptCipherEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("{id:guid}/cipher", GetCipherAsync);
        group.MapPut("{id:guid}/cipher", PutCipherAsync);
        return group;
    }
}`;

      const composed = await composeSources({
        "src/Api/Startup.cs": startup,
        "bitwarden_license/src/Services/Pam/Api/Endpoints/PamEndpointsExtensions.cs": pamExtensions,
        "AccessConnectorEndpoints.cs": accessConnectors,
        "TargetSystemEndpoints.cs": targetSystems,
        "RotationJobEndpoints.cs": rotationJobs,
        "RotationAttemptCipherEndpoints.cs": attemptCiphers
      });

      expect(composed.get("AccessConnectorEndpoints.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET organizations/{orgId}/access-connectors",
        "GET organizations/{orgId}/access-connectors/{id}",
        "POST organizations/{orgId}/access-connectors"
      ]);
      expect(composed.get("TargetSystemEndpoints.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET organizations/{orgId}/access-connectors/rotation/target-systems",
        "POST organizations/{orgId}/access-connectors/rotation/target-systems/{id}/enable"
      ]);
      expect(composed.get("RotationJobEndpoints.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET access-connectors/rotation/jobs",
        "POST access-connectors/rotation/jobs/{id}/claim"
      ]);
      expect(composed.get("RotationAttemptCipherEndpoints.cs")?.endpoints).toEqual([
        { name: "GET access-connectors/rotation/attempts/{id}/cipher", line: 6, character: 15, handler: "GetCipherAsync" },
        { name: "PUT access-connectors/rotation/attempts/{id}/cipher", line: 7, character: 15, handler: "PutCipherAsync" }
      ]);
    });

    it("composes Notifications InfoEndpoints with method-group handler and Startup MapHub<T>", async () => {
      // Minimal snippets from bitwarden-whole:
      // - src/Notifications/InfoEndpoints.cs (lines 1-16)
      // - src/Notifications/Startup.cs (lines 118-138)
      const infoEndpoints = `
namespace Bit.Notifications;

internal static class InfoEndpoints
{
    public static IEndpointRouteBuilder MapInfoEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/alive", GetNow);
        endpoints.MapGet("/now", GetNow);
        return endpoints;
    }

    private static DateTime GetNow(TimeProvider timeProvider) => timeProvider.GetUtcNow().UtcDateTime;
}`;

      const startup = `
public class Startup
{
    public void Configure(IApplicationBuilder app)
    {
        app.UseEndpoints(endpoints =>
        {
            endpoints.MapHub<NotificationsHub>("/hub", options =>
            {
                options.ApplicationMaxBufferSize = 2048;
                options.TransportMaxBufferSize = 4096;
            });
            endpoints.MapHub<AnonymousNotificationsHub>("/anonymous-hub", options =>
            {
                options.ApplicationMaxBufferSize = 2048;
                options.TransportMaxBufferSize = 4096;
            });
            endpoints.MapInfoEndpoints();
            endpoints.MapVersionEndpoint();
        });
    }
}`;

      const composed = await composeSources({
        "src/Notifications/InfoEndpoints.cs": infoEndpoints,
        "src/Notifications/Startup.cs": startup
      });

      expect(composed.get("src/Notifications/InfoEndpoints.cs")).toEqual({
        endpoints: [
          { name: "GET alive", line: 8, character: 19, handler: "GetNow" },
          { name: "GET now", line: 9, character: 19, handler: "GetNow" }
        ],
        hubs: []
      });
      expect(composed.get("src/Notifications/Startup.cs")).toEqual({
        endpoints: [],
        hubs: [
          { hubType: ["NotificationsHub"], name: "hub", line: 8, character: 23 },
          { hubType: ["AnonymousNotificationsHub"], name: "anonymous-hub", line: 13, character: 23 }
        ]
      });
    });

    it("composes OrganizationKeys MapGroup(\"\") and OrganizationScopedEndpointGroup passthrough", async () => {
      // Minimal snippets from bitwarden-whole:
      // - src/Api/Startup.cs (lines 453-468)
      // - src/Libraries/OrganizationKeys/OrganizationKeysEndpointsExtensions.cs (lines 22-45)
      // - src/Libraries/Subscriptions.Organization/OrganizationScopedEndpointGroup.cs (lines 14-20)
      // - src/Libraries/Subscriptions.Organization/OrganizationPrivilegedControlsEndpointsExtensions.cs (lines 20-45)
      const startup = `
public class Startup
{
    private static void MapOrganizationKeysEndpoints(IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGroup("/organizations/{orgId:guid}/keys")
            .MapOrganizationKeysEndpoints();
    }

    private static void MapSubscriptionEndpoints(IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGroup("/organizations/{organizationId:guid}/billing/subscription")
            .MapOrganizationPrivilegedControlsEndpoints();
    }
}`;

      const orgKeys = `
public static class OrganizationKeysEndpointsExtensions
{
    public static RouteGroupBuilder MapOrganizationKeysEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("");
        group.WithTags("OrganizationKeys");
        group.MapPost("organization-key-id", () => Results.Ok())
            .WithName("SetOrganizationKeyId");
        return group;
    }
}`;

      const scopedGroup = `
internal static class OrganizationScopedEndpointGroup
{
    public static RouteGroupBuilder MapOrganizationScopedGroup(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("");
        group.WithTags("OrganizationSubscriptions");
        return group;
    }
}`;

      const privilegedControls = `
public static class OrganizationPrivilegedControlsEndpointsExtensions
{
    public static RouteGroupBuilder MapOrganizationPrivilegedControlsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapOrganizationScopedGroup();
        group.MapPut("privileged-controls", () => Results.NoContent());
        group.MapDelete("privileged-controls", () => Results.NoContent());
        return group;
    }
}`;

      const composed = await composeSources({
        "src/Api/Startup.cs": startup,
        "src/Libraries/OrganizationKeys/OrganizationKeysEndpointsExtensions.cs": orgKeys,
        "src/Libraries/Subscriptions.Organization/OrganizationScopedEndpointGroup.cs": scopedGroup,
        "src/Libraries/Subscriptions.Organization/OrganizationPrivilegedControlsEndpointsExtensions.cs": privilegedControls
      });

      // The private non-extension `Startup.MapOrganizationKeysEndpoints` must not collide with the extension method.
      expect(composed.get("src/Libraries/OrganizationKeys/OrganizationKeysEndpointsExtensions.cs")?.endpoints).toEqual([
        { name: "POST organizations/{orgId}/keys/organization-key-id", line: 8, character: 15 }
      ]);
      expect(
        composed.get("src/Libraries/Subscriptions.Organization/OrganizationPrivilegedControlsEndpointsExtensions.cs")
          ?.endpoints.map((e) => e.name)
      ).toEqual([
        "PUT organizations/{organizationId}/billing/subscription/privileged-controls",
        "DELETE organizations/{organizationId}/billing/subscription/privileged-controls"
      ]);
    });
  });

  describe("negatives and strict zero-false-positive guards", () => {
    it("drops MapGet with non-literal templates, non-literal MapGroup prefixes, app.Map, and unrelated dictionary.MapGet", async () => {
      const src = `
public class Negatives
{
    public void Configure(WebApplication app, string dynamicPath, string groupPrefix, Dictionary<string, int> typedDict)
    {
        // Non-literal MapGet templates
        app.MapGet(dynamicPath, Handle);
        app.MapGet($"/items/{dynamicPath}", Handle);
        app.MapGet("/items/" + dynamicPath, Handle);
        app.MapGet(Routes.Active, Handle);

        // Non-literal MapGroup prefixes (inline and via local var)
        app.MapGroup(groupPrefix).MapGet("/hidden", Handle);
        app.MapGroup($"/v{1}").WithTags("v").MapPost("create", Handle);
        var unknownGroup = app.MapGroup(groupPrefix);
        unknownGroup.MapGet("one", Handle);
        unknownGroup.MapGroup("/nested").MapDelete("two", Handle);
        unknownGroup.MapSubEndpoints();

        // app.Map middleware/unverbed route is not read
        app.Map("/x", branch => branch.UseRouting());
        app.Map("/y", Handle);

        // Unrelated dictionary.MapGet calls
        dictionary.MapGet(dynamicPath);
        typedDict.MapGet("key", Handle);

        // Non-literal or non-generic MapHub calls
        app.MapHub<MyHub>(dynamicPath);
        app.MapHub("/not-generic");

        // MapMethods with non-literal, empty or non-HTTP verbs
        app.MapMethods("/a", new[] { "GET", dynamicPath }, Handle);
        app.MapMethods("/b", new string[0], Handle);
        app.MapMethods("/c", new[] { "NOT_A_VERB" }, Handle);
        app.MapMethods("/d", ["GET", ..otherVerbs], Handle);
    }

    private static string Handle() => "ok";
}`;

      const sub = `
public static class SubEndpoints
{
    public static RouteGroupBuilder MapSubEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("child", () => "ok");
        return group;
    }
}`;

      const facts = await readFacts(src);
      expect(facts.maps).toEqual([]);
      expect(facts.hubs).toEqual([]);
      expect(facts.mounts.some((m) => m.method === "MapSubEndpoints")).toBe(false);

      const composed = await composeSources({ "Negatives.cs": src, "SubEndpoints.cs": sub });
      expect(composed.size).toBe(0);
    });

    it("omits parameter-rooted registrations when no mount exists or when the group method name is declared more than once", async () => {
      const unmounted = `
public static class UnmountedEndpoints
{
    public static RouteGroupBuilder MapOrphanEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("orphan", () => "ok");
        return group;
    }
}`;

      const dupA = `
public static class DupA
{
    public static RouteGroupBuilder MapShared(this RouteGroupBuilder group)
    {
        group.MapGet("from-a", () => "a");
        return group;
    }
}`;

      const dupB = `
public static class DupB
{
    public static RouteGroupBuilder MapShared(this RouteGroupBuilder group)
    {
        group.MapGet("from-b", () => "b");
        return group;
    }
}`;

      const overloaded = `
public static class Overloaded
{
    public static RouteGroupBuilder MapOverloaded(this RouteGroupBuilder group)
    {
        group.MapGet("one", () => "1");
        return group;
    }
    public static RouteGroupBuilder MapOverloaded(this RouteGroupBuilder group, bool extra)
    {
        group.MapGet("two", () => "2");
        return group;
    }
}`;

      const host = `
public class Host
{
    public void Configure(WebApplication app)
    {
        app.MapGroup("/shared").MapShared();
        app.MapGroup("/overloaded").MapOverloaded();
    }
}`;

      const composed = await composeSources({
        "Unmounted.cs": unmounted,
        "DupA.cs": dupA,
        "DupB.cs": dupB,
        "Overloaded.cs": overloaded,
        "Host.cs": host
      });
      expect(composed.size).toBe(0);
    });

    it("marks a group variable unknown after conditional reassignment", async () => {
      const src = `
public class ConditionalGroup
{
    public void Configure(WebApplication app, bool beta)
    {
        var g = app.MapGroup("/v1");
        g.MapGet("before", () => "ok");
        if (beta)
        {
            g = g.MapGroup("/beta");
        }
        g.MapGet("after", () => "ok");
    }
}`;

      const composed = await composeSources({ "ConditionalGroup.cs": src });
      expect(composed.get("ConditionalGroup.cs")?.endpoints.map((e) => e.name)).toEqual(["GET v1/before"]);
    });

    it("ignores unrelated LINQ or options lambdas that share a group method's name", async () => {
      const groupFile = `
public static class AdminGroup
{
    public static RouteGroupBuilder Configure(this RouteGroupBuilder group)
    {
        group.MapGet("status", () => "ok");
        return group;
    }
}`;
      const unrelated = `
public class Unrelated
{
    public void Wire(IServiceCollection services)
    {
        services.AddOptions(opts => opts.Configure());
    }
}`;
      const host = `
public class Host
{
    public void Setup(WebApplication app)
    {
        app.MapGroup("/admin").Configure();
    }
}`;

      const composed = await composeSources({
        "AdminGroup.cs": groupFile,
        "Unrelated.cs": unrelated,
        "Host.cs": host
      });
      expect(composed.get("AdminGroup.cs")?.endpoints.map((e) => e.name)).toEqual(["GET admin/status"]);
    });
  });

  describe("route joining, MapMethods, handlers, hubs, multi-mounts and cycles", () => {
    it("joins group prefixes and leaves like RoutePatternFactory.Combine without resetting on leading / or ~/", async () => {
      const src = `
public class JoinRules
{
    public void Configure(WebApplication app)
    {
        var g = app.MapGroup("/api/v1/");
        g.MapGet("/users/{id:guid}", () => "a");
        g.MapGet("~/health", () => "b");
        g.MapGet("", () => "c");
        g.MapGroup("///nested/").MapPost("/items/{*rest}", () => "d");
        app.MapGroup("/{orgId:guid}").MapGet("/__probe", () => "e");
    }
}`;

      const composed = await composeSources({ "JoinRules.cs": src });
      expect(composed.get("JoinRules.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET api/v1/users/{id}",
        "GET api/v1/health",
        "GET api/v1",
        "POST api/v1/nested/items/{*}",
        "GET {orgId}/__probe"
      ]);
    });

    it("reads MapMethods with all-literal arrays and C# 12 collection expressions, plus verbatim/raw strings and named args", async () => {
      const src = `
public class MultiVerb
{
    public void Configure(WebApplication app)
    {
        app.MapGroup(@"/docs").MapMethods("readme", new[] { "GET", "HEAD" }, this.GetReadme);
        app.MapMethods("""/items/{id:int}""", new string[] { "put", "PATCH" }, Handlers.Update);
        app.MapMethods(handler: Bit.Api.Handlers.Check, httpMethods: ["OPTIONS", "GET"], pattern: "/check");
        app.MapPatch("/part", PatchPart);
        app.MapDelete("/gone", () => Results.NoContent());
    }
}`;

      const composed = await composeSources({ "MultiVerb.cs": src });
      expect(composed.get("MultiVerb.cs")?.endpoints).toEqual([
        { name: "GET docs/readme", line: 6, character: 32, handler: "GetReadme" },
        { name: "HEAD docs/readme", line: 6, character: 32, handler: "GetReadme" },
        { name: "PUT items/{id}", line: 7, character: 13, handler: "Update" },
        { name: "PATCH items/{id}", line: 7, character: 13, handler: "Update" },
        { name: "OPTIONS check", line: 8, character: 13, handler: "Check" },
        { name: "GET check", line: 8, character: 13, handler: "Check" },
        { name: "PATCH part", line: 9, character: 13, handler: "PatchPart" },
        { name: "DELETE gone", line: 10, character: 13 }
      ]);
    });

    it("reads qualified MapHub<T> types including grouped hubs and extension-method hubs", async () => {
      const hubsExt = `
public static class RealtimeExtensions
{
    public static RouteGroupBuilder MapRealtime(this RouteGroupBuilder group)
    {
        group.MapHub<global::Bit.Realtime.ChatHub>("/chat");
        return group;
    }
}`;
      const host = `
var builder = WebApplication.CreateSlimBuilder(args);
using var app = builder.Build();
app.MapGroup("/rt").MapRealtime();
app.MapHub<Bit.Notifications.AlertsHub>("/alerts");
`;

      const composed = await composeSources({ "Realtime.cs": hubsExt, "Program.cs": host });
      expect(composed.get("Realtime.cs")?.hubs).toEqual([
        { hubType: ["Bit", "Realtime", "ChatHub"], name: "rt/chat", line: 6, character: 15 }
      ]);
      expect(composed.get("Program.cs")?.hubs).toEqual([
        { hubType: ["Bit", "Notifications", "AlertsHub"], name: "alerts", line: 5, character: 5 }
      ]);
    });

    it("composes 1..N routes for multi-mounted groups and deduplicates identical mounts", async () => {
      const items = `
public static class ItemEndpoints
{
    public static RouteGroupBuilder MapItems(this RouteGroupBuilder group)
    {
        group.MapGet("list", ListItems);
        return group;
    }
}`;
      const host = `
public class Host
{
    public void Configure(WebApplication app)
    {
        app.MapGroup("/v1").MapItems();
        app.MapGroup("/v2").MapItems();
        app.MapGroup("v1/").MapItems();
    }
}`;

      const composed = await composeSources({ "Items.cs": items, "Host.cs": host });
      expect(composed.get("Items.cs")?.endpoints).toEqual([
        { name: "GET v1/list", line: 6, character: 15, handler: "ListItems" },
        { name: "GET v2/list", line: 6, character: 15, handler: "ListItems" }
      ]);
    });

    it("guards cycles in recursive group mounts while still resolving acyclic root paths", async () => {
      const pureCycle = `
public static class PureCycle
{
    public static RouteGroupBuilder MapCycleA(this RouteGroupBuilder g)
    {
        g.MapGroup("/a").MapCycleB();
        g.MapGet("x", () => "x");
        return g;
    }
    public static RouteGroupBuilder MapCycleB(this RouteGroupBuilder g)
    {
        g.MapGroup("/b").MapCycleA();
        g.MapGet("y", () => "y");
        return g;
    }
}`;

      const rootedCycle = `
public static class RootedCycle
{
    public static RouteGroupBuilder MapLoopA(this RouteGroupBuilder g)
    {
        g.MapGroup("/a").MapLoopB();
        g.MapGet("x", () => "x");
        return g;
    }
    public static RouteGroupBuilder MapLoopB(this RouteGroupBuilder g)
    {
        g.MapGroup("/b").MapLoopA();
        g.MapGet("y", () => "y");
        return g;
    }
}`;

      const host = `
public class Host
{
    public void Configure(WebApplication app)
    {
        app.MapGroup("/root").MapLoopA();
    }
}`;

      const composed = await composeSources({
        "PureCycle.cs": pureCycle,
        "RootedCycle.cs": rootedCycle,
        "Host.cs": host
      });

      expect(composed.get("PureCycle.cs")).toBeUndefined();
      expect(composed.get("RootedCycle.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET root/x",
        "GET root/a/y"
      ]);
    });

    it("follows sequential local variable chains, reassignments and Action<IEndpointRouteBuilder> lambdas", async () => {
      const src = `
public class Chains
{
    public void Configure(WebApplication app)
    {
        var a = app.MapGroup("/a");
        var b = a.MapGroup("/b");
        b.MapGet("one", () => "1");
        b = b.MapGroup("/c");
        b.MapGet("two", () => "2");

        Action<IEndpointRouteBuilder> map = routeBuilder =>
            routeBuilder.MapGet("widgets/{id}", (string id) => id).WithName("Widgets_Get");
    }
}`;

      const composed = await composeSources({ "Chains.cs": src });
      expect(composed.get("Chains.cs")?.endpoints.map((e) => e.name)).toEqual([
        "GET a/b/one",
        "GET a/b/c/two",
        "GET widgets/{id}"
      ]);
    });
  });
});
