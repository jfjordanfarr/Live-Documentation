// The case of csharp.test.ts "serves each template the controller's project registers, by verb, by action name where
// the template names one, and without each optional parameter".
using System.Threading;
using System.Web.Http;

namespace Case
{
    public static class Registration
    {
        public static bool ReplacesSelector => false;
        public static void Register(HttpConfiguration config)
        {
            config.Routes.MapHttpRoute(name: "DefaultApi", routeTemplate: "api/{controller}/{id}", defaults: new { id = RouteParameter.Optional });
            config.Routes.MapHttpRoute("WithAction", "api/{controller}/{action}/{id}");
        }
    }

    public class ShelvesController : ApiController
    {
        public string Get() => "";
        [HttpPut]
        public bool Update(string item) => true;
        public string Header() => "";
        public string Archive() => "";
        [ActionName("renamed")] public string Original(string id) => "";
        [NonAction] public string Hidden() => "";
        public static string GetStatic() => "";
        public override string ToString() => "";
        internal string GetInternal() => "";
        public T Generic<T>() => default;
        public string Put(int[] ids, CancellationToken token, string note = null) => "";
        public string Delete(int? id) => "";
        public string Patch(ShelfKind kind) => "";
    }

    public class Shelf { public string Name { get; set; } }
    public enum ShelfKind { Wall, Floor }
}
