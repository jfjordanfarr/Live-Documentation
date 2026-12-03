using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A no-break space (Unicode class Zs) before the directive's hash: C# counts it as whitespace, so the section is skipped.</summary>
    public class NoBreakSpaceDirective
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("NoBreakSpaceRun", connection);
            command.CommandType = CommandType.StoredProcedure;
 #if false
            command.CommandText = "NoBreakSpaceProc";
 #endif
            return command.ExecuteNonQuery();
        }
    }
}
