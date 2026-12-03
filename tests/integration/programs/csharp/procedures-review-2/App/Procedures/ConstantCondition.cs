using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A conditional on a constant: the compiler folds it to its one live branch, <c>"CurrentRun"</c>.</summary>
    public class ConstantCondition
    {
        private const bool UseLegacy = false;

        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand(UseLegacy ? "LegacyNeverRun" : "CurrentRun", connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
