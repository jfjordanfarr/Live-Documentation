using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Commands
{
    /// <summary>
    /// A command set to a stored procedure, run, then set back to text and given a new text: by the rules' own contract a
    /// command of type text names no procedure.
    /// </summary>
    public class SetBack
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Run()
        {
            var command = new SqlCommand("RvSetBackFirst", connection);
            command.CommandType = CommandType.StoredProcedure;
            command.ExecuteNonQuery();
            command.CommandType = CommandType.Text;
            command.CommandText = "RvSetBackText";
            command.ExecuteNonQuery();
        }
    }
}
