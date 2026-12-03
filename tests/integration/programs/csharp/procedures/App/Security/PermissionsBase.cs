using System.Data;
using System.Data.SqlClient;

namespace Procedures.App.Security
{
    /// <summary>A base class whose wrapper sets the command's text from its parameter and the type itself.</summary>
    public abstract class PermissionsBase
    {
        protected int Run(SqlConnection connection, string procedure)
        {
            var command = new SqlCommand { Connection = connection };
            command.CommandText = procedure;
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
