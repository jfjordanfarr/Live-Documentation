using System.Data;
using System.Diagnostics;

// A namespace of its own, so that no other file of the fixture finds this SqlHelper before Microsoft's.
namespace ProceduresReview.App.Calls.Tracing
{
    /// <summary>
    /// The workspace's own class named <c>SqlHelper</c>, not Microsoft's: its third parameter is a trace's category, and
    /// its body runs nothing.
    /// </summary>
    public static class SqlHelper
    {
        public static void ExecuteNonQuery(string connectionName, CommandType commandType, string category)
        {
            Trace.WriteLine(connectionName + " " + commandType, category);
        }
    }

    /// <summary>Calls the workspace's own <c>SqlHelper</c>, as it would Microsoft's.</summary>
    public class OwnSqlHelperCaller
    {
        public void Report()
        {
            SqlHelper.ExecuteNonQuery("Reporting", CommandType.StoredProcedure, "RvOwnHelper");
        }
    }
}
