using System.Data;
using System.Diagnostics;

namespace ProceduresReview.App.Commands
{
    /// <summary>
    /// Takes ADO.NET's <c>CommandType</c> in a public signature: it uses nothing of the scheduler's private, nested enum of
    /// the same simple name in another namespace.
    /// </summary>
    public static class Audit
    {
        public static void Record(CommandType type, string text)
        {
            Trace.WriteLine(type + ": " + text);
        }
    }
}
