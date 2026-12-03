using System.Data;
using System.Data.SqlClient;
using Microsoft.ApplicationBlocks.Data;

namespace ProceduresReview.App.Preprocessor
{
    /// <summary>A wrapper that is compiled, and calls to it and to SqlHelper inside <c>#if false</c>, which are not.</summary>
    public class IfFalseWrapperCall
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");
        private readonly string connectionString = "Server=.;Database=Review;Integrated Security=true";

        public void Retired()
        {
#if false
            Run("RvIfFalseWrapper");
            SqlHelper.ExecuteNonQuery(connectionString, CommandType.StoredProcedure, "RvIfFalseHelper");
#endif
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
