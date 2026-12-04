// The cases of csharp.test.ts "gives a bare verb attribute no route of its own, under a prefix or none", "gives every
// action of a class-level route that route", and "reads no route whose path is not a plain string".
using System.Web.Http;

namespace Case
{
    public static class Registration
    {
        public static bool ReplacesSelector => false;
        public static void Register(HttpConfiguration config)
        {
            config.MapHttpAttributeRoutes();
            config.Routes.MapHttpRoute("DefaultApi", "api/{controller}/{id}", new { id = RouteParameter.Optional });
        }
    }

    [RoutePrefix("api/other")]
    public class PrefixedController : ApiController
    {
        [HttpPut] public string Update() => "";
        [HttpGet] [Route("listed")] public string Listed() => "";
    }

    public class BareController : ApiController
    {
        [HttpPut] public bool Update() => true;
    }

    [Route("api/classed/{id?}")]
    public class ClassedController : ApiController
    {
        public string Get() => "";
        public string Delete(string id) => "";
        protected string GetProtected() => "";
    }

    [RoutePrefix("api/unwritten")]
    public class UnwrittenController : ApiController
    {
        public const string Path = "items";
        [Route(Path)] public string Get() => "";
        [Route("")] public string Post() => "";
    }
}
