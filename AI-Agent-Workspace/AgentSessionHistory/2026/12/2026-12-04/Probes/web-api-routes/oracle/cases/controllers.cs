// The cases of csharp.test.ts "reads no class Web API 2 would not take for a controller" and "serves nothing from a
// name two controllers of it share".
using System.Web.Http;

namespace Case
{
    public static class Registration
    {
        public static bool ReplacesSelector => false;
        public static void Register(HttpConfiguration config)
        {
            config.Routes.MapHttpRoute("DefaultApi", "api/{controller}");
        }
    }

    class HiddenController : ApiController { public string Get() => ""; }
    public abstract class AbstractController : ApiController { public string Get() => ""; }
    public class GenericController<T> : ApiController { public string Get() => ""; }
    public class OwnBaseController : BaseApiController { public string Get() => ""; }
    public class BaseApiController : ApiController { }
    public class Controller : ApiController { public string Get() => ""; }
    public class NotAControllerName : ApiController { public string Get() => ""; }
    public class lowercasecontroller : ApiController { public string Get() => ""; }
    public class Outer { public class NestedController : ApiController { public string Get() => ""; } }

    public class OnlyController : ApiController { public string Get() => ""; }
}

namespace Case.V1 { public class ValuesController : ApiController { public string Get() => ""; } }
namespace Case.V2 { public class ValuesController : ApiController { public string Get() => ""; } }
