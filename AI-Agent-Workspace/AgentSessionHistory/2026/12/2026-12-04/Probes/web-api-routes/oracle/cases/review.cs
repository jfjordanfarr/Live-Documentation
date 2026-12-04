// The shapes the independent review of 2026-12-04 broke the first rules with, as csharp.test.ts now holds them:
// "puts Web API 2's prefix before the class's route...", "needs a [FromUri] or [ModelBinder] value...", and "leaves a
// path another registration of the project, or an attribute route, could take" (its MapRoute and IgnoreRoute, which
// are MVC's and not in this oracle, left out).
using System.Web.Http;
using System.Web.Http.ModelBinding;

namespace Case
{
    public static class Registration
    {
        public static bool ReplacesSelector => false;
        public static void Register(HttpConfiguration config)
        {
            config.MapHttpAttributeRoutes();
            config.Routes.MapHttpRoute("DefaultApi", "api/{controller}/{id}", new { id = RouteParameter.Optional });
            config.Routes.MapHttpRoute("Admin", "api/admin/{controller}");
            config.Routes.MapHttpRoute("WithAction", "api/{controller}/{action}/{id}", new { id = RouteParameter.Optional });
        }
    }

    [RoutePrefix("api/orders")] [Route("{id?}")]
    public class OrdersController : ApiController
    {
        public string GetOrders() => "";
        [Route("{id}/details")] public string GetDetails(int id) => "";
        [Route("~/api/all-orders")] public string Everything() => "";
    }

    [Route("api")] public class CatalogController2 : ApiController { [HttpGet] public string Index() => ""; }

    public class FromUriController : ApiController
    {
        public string Get([FromUri] int id) => "";
        public string Post([ModelBinder] int id) => "";
    }

    public class ValuesController : ApiController
    {
        public string Get() => "";
        public string GetById(int id) => "";
    }

    public class ElsewhereController : ApiController
    {
        [HttpGet] [Route("api/values/{id}/{page?}")] public string Page(int id) => "";
    }
}
