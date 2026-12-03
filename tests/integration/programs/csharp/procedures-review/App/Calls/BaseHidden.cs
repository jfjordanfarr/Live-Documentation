using System.Data;
using System.Data.SqlClient;
using System.Diagnostics;

namespace ProceduresReview.App.Calls
{
    /// <summary>A journal whose <c>Exec</c> only writes a trace.</summary>
    public class Journal
    {
        protected void Exec(string message)
        {
            Trace.WriteLine(message);
        }
    }

    /// <summary>
    /// A class that hides the base's <c>Exec</c> with a wrapper of its own: <c>base.Exec</c> reaches the base's, which
    /// runs nothing.
    /// </summary>
    public class BaseHidden : Journal
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Note()
        {
            base.Exec("RvBaseCall");
        }

        protected new void Exec(string procedure)
        {
            var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
