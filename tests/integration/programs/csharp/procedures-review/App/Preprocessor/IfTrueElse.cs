using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Preprocessor
{
    /// <summary>
    /// Sections that no configuration compiles, though their condition is not written <c>false</c>: the <c>#else</c> of
    /// <c>#if true</c>, and <c>#if !true</c>.
    /// </summary>
    public class IfTrueElse
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Run()
        {
#if true
            var command = new SqlCommand("RvLiveBranch", connection) { CommandType = CommandType.StoredProcedure };
#else
            var command = new SqlCommand("RvDeadBranch", connection) { CommandType = CommandType.StoredProcedure };
#endif
            command.ExecuteNonQuery();
        }

        public void Retired()
        {
#if !true
            var command = new SqlCommand("RvNotTrue", connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
#endif
        }
    }
}
