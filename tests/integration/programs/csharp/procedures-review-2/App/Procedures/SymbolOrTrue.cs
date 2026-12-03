using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary><c>DEBUG || true</c> is true whatever a build defines, so its <c>#else</c> is compiled by no configuration.</summary>
    public class SymbolOrTrue
    {
        public int Run(SqlConnection connection)
        {
#if DEBUG || true
            var command = new SqlCommand("SymbolOrTrueIf", connection);
#else
            var command = new SqlCommand("SymbolOrTrueElse", connection);
#endif
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
