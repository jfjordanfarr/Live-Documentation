// Asks ASP.NET Web API 2 itself (System.Web.Http 5.3, in memory) which controller and action answer each request.
// The case's controllers and its route registration are compiled in from Case/; requests are read from stdin, one
// "METHOD path" a line; one JSON line is written for each: the controller type and action method that answered, or
// the status when none did.
using System;
using System.Linq;
using System.Net.Http;
using System.Web.Http;
using System.Web.Http.Controllers;
using System.Web.Http.Dispatcher;
using System.Web.Http.Filters;
using System.Threading;
using System.Threading.Tasks;

public sealed class Recorder : ActionFilterAttribute
{
    public static string Last;
    public override void OnActionExecuting(HttpActionContext context)
    {
        var descriptor = context.ActionDescriptor as ReflectedHttpActionDescriptor;
        Last = context.ControllerContext.ControllerDescriptor.ControllerType.FullName + "." + (descriptor?.MethodInfo.Name ?? context.ActionDescriptor.ActionName);
        context.Response = new HttpResponseMessage(System.Net.HttpStatusCode.OK);
    }
}

/** Web API's own controller selector, recording the controller it chose before any action is. */
public sealed class RecordingSelector : DefaultHttpControllerSelector
{
    public static string Chosen;
    public RecordingSelector(HttpConfiguration config) : base(config) { }
    public override HttpControllerDescriptor SelectController(HttpRequestMessage request)
    {
        var descriptor = base.SelectController(request);
        Chosen = descriptor?.ControllerType.FullName;
        return descriptor;
    }
}

/** Only the case's own assembly: the controllers it declares, and nothing of the test host's. */
public sealed class OwnAssembly : IAssembliesResolver
{
    public System.Collections.Generic.ICollection<System.Reflection.Assembly> GetAssemblies() => new[] { typeof(Recorder).Assembly };
}

public static class Program
{
    public static void Main()
    {
        var config = new HttpConfiguration();
        config.Services.Replace(typeof(IAssembliesResolver), new OwnAssembly());
        if (!Case.Registration.ReplacesSelector) config.Services.Replace(typeof(IHttpControllerSelector), new RecordingSelector(config));
        config.Filters.Add(new Recorder());
        config.IncludeErrorDetailPolicy = IncludeErrorDetailPolicy.Always;
        Case.Registration.Register(config);
        config.EnsureInitialized();
        using var server = new HttpServer(config);
        using var client = new HttpClient(server);
        string line;
        while ((line = Console.ReadLine()) != null)
        {
            line = line.Trim();
            if (line.Length == 0 || line.StartsWith("#")) continue;
            var space = line.IndexOf(' ');
            var method = line.Substring(0, space);
            var path = line.Substring(space + 1);
            Recorder.Last = null;
            RecordingSelector.Chosen = null;
            var request = new HttpRequestMessage(new HttpMethod(method), "http://site/" + path.TrimStart('/'));
            if (method != "GET" && method != "HEAD" && method != "OPTIONS" && method != "DELETE") request.Content = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
            var response = client.SendAsync(request).GetAwaiter().GetResult();
            var detail = Recorder.Last == null ? response.Content?.ReadAsStringAsync().GetAwaiter().GetResult() ?? "" : "";
            detail = detail.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ");
            if (detail.Length > 200) detail = detail.Substring(0, 200);
            Console.WriteLine("{\"request\":\"" + method + " " + path + "\",\"status\":" + (int)response.StatusCode + ",\"controller\":" + (RecordingSelector.Chosen == null ? "null" : "\"" + RecordingSelector.Chosen + "\"") + ",\"answeredBy\":" + (Recorder.Last == null ? "null" : "\"" + Recorder.Last + "\"") + ",\"detail\":\"" + detail + "\"}");
        }
    }
}
