#undef DEBUG
using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The file undefines <c>DEBUG</c> before its first token, so no configuration compiles its <c>#if DEBUG</c> section.</summary>
    public class UndefinedSymbol
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("UndefinedSymbolRun", connection);
            command.CommandType = CommandType.StoredProcedure;
#if DEBUG
            command.CommandText = "UndefinedSymbolProc";
#endif
            return command.ExecuteNonQuery();
        }
    }
}
