using System.Data;
using System.Data.SqlClient;
using Microsoft.ApplicationBlocks.Data;

namespace ProceduresReview.App.Comments
{
    /// <summary>
    /// Every form the rules join, written only in comments.
    /// <code>
    /// var command = new SqlCommand("RvCommented", connection) { CommandType = CommandType.StoredProcedure };
    /// SqlHelper.ExecuteNonQuery(connectionString, CommandType.StoredProcedure, "RvCommented");
    /// Run("RvCommented");
    /// </code>
    /// </summary>
    public class Commented
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");
        private readonly string connectionString = "Server=.;Database=Review;Integrated Security=true";

        public void Retired()
        {
            // var command = new SqlCommand("RvCommented", connection) { CommandType = CommandType.StoredProcedure };
            // SqlHelper.ExecuteNonQuery(connectionString, CommandType.StoredProcedure, "RvCommented");
            /* Run("RvCommented");
               var other = new SqlCommand();
               other.CommandText = "RvCommented";
               other.CommandType = CommandType.StoredProcedure; */
            var command = new SqlCommand(/* "RvCommented" */ "SELECT 1", connection);
            command.ExecuteNonQuery();
        }

        private void Run(string procedure)
        {
            using (var command = new SqlCommand(procedure, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
        }
    }
}
