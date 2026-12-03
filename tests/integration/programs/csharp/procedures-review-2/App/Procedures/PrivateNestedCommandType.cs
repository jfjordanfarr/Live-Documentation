using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>
    /// <c>CommandType</c> here is <c>System.Data.CommandType</c>: the base's nested one is private, so C#'s lookup passes it
    /// by. The command is a stored procedure's, and the parameter's type is ADO.NET's.
    /// </summary>
    public class CustomerRepository : RepositoryBase
    {
        public int Run(SqlConnection connection, CommandType kind)
        {
            var command = new SqlCommand("PrivateNestedMiss", connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
