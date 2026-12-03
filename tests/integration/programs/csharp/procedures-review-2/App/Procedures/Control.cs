using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The control: a command's own text on a command set to a stored procedure, which every rule joins.</summary>
    public class Control
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("ControlProc", connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
