using System.Data;
using System.Data.SqlClient;
using Microsoft.ApplicationBlocks.Data;

namespace ProceduresReview.App.Calls
{
    /// <summary>Named arguments, which the compiler matches to parameters by name and not by where they are written.</summary>
    public class NamedArguments
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");
        private readonly string connectionString = "Server=.;Database=Review;Integrated Security=true";

        /// <summary>The note written first, the procedure second: <c>Run</c> runs <c>RvNamedReal</c>.</summary>
        public void Reordered()
        {
            Run(note: "RvNamedNote", procedure: "RvNamedReal");
        }

        /// <summary>A wrapper that hands its parameter on as the note, by name: it runs <c>RvForwardFixed</c> whatever it is given.</summary>
        public void Audit(string reason)
        {
            Run(note: reason, procedure: "RvForwardFixed");
        }

        public void AuditNow()
        {
            Audit("RvForwardNote");
        }

        /// <summary>Microsoft's SqlHelper with every argument named, the text before the type.</summary>
        public void Helper()
        {
            SqlHelper.ExecuteNonQuery(connectionString: connectionString, commandText: "RvHelperNamed", commandType: CommandType.StoredProcedure);
        }

        private void Run(string procedure, string note)
        {
            using (var command = new SqlCommand(procedure, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.Parameters.AddWithValue("@Note", note);
                command.ExecuteNonQuery();
            }
        }
    }
}
