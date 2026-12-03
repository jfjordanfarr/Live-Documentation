using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The workspace's own helper, which writes every call into an audit procedure of another schema.</summary>
    public class AuditHelper
    {
        public SqlDataReader ExecuteReader(SqlConnection connection, CommandType commandType, string commandText)
        {
            var command = new SqlCommand("audit.Log", connection);
            command.CommandType = commandType;
            command.Parameters.AddWithValue("@name", commandText);
            return command.ExecuteReader();
        }
    }

    /// <summary>
    /// <c>SqlHelper</c> here is a field of the workspace's <c>AuditHelper</c>, not the Data Access Application Block's
    /// type: a member of the enclosing type is found before any type of that name.
    /// </summary>
    public class HelperField
    {
        private readonly AuditHelper SqlHelper = new AuditHelper();

        public SqlDataReader Read(SqlConnection connection)
        {
            return SqlHelper.ExecuteReader(connection, CommandType.StoredProcedure, "HelperFieldNeverRun");
        }
    }
}
