using System.Configuration;
using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Folding
{
    /// <summary>A <c>static readonly</c> field is not a constant: its static constructor may give it another value.</summary>
    public class StaticReadonly
    {
        private static readonly string Purge = "RvStaticReadonly";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        static StaticReadonly()
        {
            Purge = ConfigurationManager.AppSettings["PurgeProcedure"];
        }

        public void Run()
        {
            var command = new SqlCommand(Purge, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
