using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Folding
{
    /// <summary>A name written with an escape: <c>E</c> is <c>E</c>, so the text is <c>RvEscaped</c>.</summary>
    public class Escaped
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Run()
        {
            var command = new SqlCommand("RvEscaped", connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
