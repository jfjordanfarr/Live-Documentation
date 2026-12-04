// The case of csharp.test.ts "reads a registration only where its text settles what it serves, and none in a comment".
// The reader reads only the registration "Read"; the others are asked of Web API 2 to show what each serves.
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Http;

namespace Case
{
    public sealed class Handler : DelegatingHandler
    {
        public Handler() { InnerHandler = new HttpControllerDispatcherStandIn(); }
    }

    public sealed class HttpControllerDispatcherStandIn : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token) => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.Accepted));
    }

    public static class Registration
    {
        public static bool ReplacesSelector => false;
        private const string Prefix = "built";
        public static void Register(HttpConfiguration config)
        {
            config.Routes.MapHttpRoute("Named", "api/named/{id}", new { controller = "Things", id = RouteParameter.Optional });
            config.Routes.MapHttpRoute("Constrained", "api/{controller}/c/{id}", new { id = RouteParameter.Optional }, new { id = @"\d+" });
            config.Routes.MapHttpRoute(name: "Handled", routeTemplate: "api/{controller}/h", defaults: null, constraints: null, handler: new Handler());
            config.Routes.MapHttpRoute("Built", Prefix + "/{controller}");
            config.Routes.MapHttpRoute("Valued", "api/{controller}/v/{id}", new { id = 1 });
            config.Routes.MapHttpRoute("NoController", "api/plain/{id}");
            // config.Routes.MapHttpRoute("Commented", "api/{controller}/commented");
            /* config.Routes.MapHttpRoute("Blocked", "api/{controller}/blocked"); */
            config.Routes.MapHttpRoute("Read", "api/{controller}/read", null, null);
        }
    }

    public class ThingsController : ApiController
    {
        public string Get() => "";
    }
}
