using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A command's text given and then given again before the command runs: only the second is ever sent.</summary>
    public class OverwrittenText
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("FirstTextOverwritten", connection);
            command.CommandType = CommandType.StoredProcedure;
            command.CommandText = "SecondTextRun";
            return command.ExecuteNonQuery();
        }
    }
}
