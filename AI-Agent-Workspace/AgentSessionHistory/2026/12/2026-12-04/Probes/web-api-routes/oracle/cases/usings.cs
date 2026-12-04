// The Web API 2 cases of csharp.test.ts for the third milestone: "takes the framework from the file's using directives,
// whatever the base, and leaves the method of an attribute written as another's", and "draws no route from a part of a
// partial class whose route attributes another part writes". The MVC 5 `HttpGet` is a stand-in of the same name and
// namespace, since MVC 5 is not loaded here.
using System.Web.Http;

namespace System.Web.Mvc { public sealed class HttpGetAttribute : System.Attribute { } }

namespace Case
{
    public static class Registration
    {
        public static bool ReplacesSelector => false;
        public static void Register(HttpConfiguration config) { config.MapHttpAttributeRoutes(); }
    }

    public abstract class BaseApi : ApiController { }

    [Route("api/orders")]
    public class OrdersController : BaseApi
    {
        public string Get() => "";
        [Route("api/orders/{id}/lines")] public string GetLines(int id) => "";
        [System.Web.Mvc.HttpGet] [Route("api/orders/lookup")] public string Lookup() => "";
        [Route("api/orders/run")] public string Run() => "";
    }

    [Route("api/items")] public class ItemsController : ApiController { [Route("api/items/{id}")] public string GetItem(int id) => ""; }

    [RoutePrefix("api/parts")]
    public partial class PartsController : ApiController { [Route("recent")] public string GetRecent() => ""; }
    public partial class PartsController { [Route("{id}")] public string GetPart(int id) => ""; }
}
