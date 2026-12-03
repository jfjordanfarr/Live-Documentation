using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A vertical tab before the directive's hash: C# counts it as whitespace, so the section is skipped.</summary>
    public class VerticalTabDirective
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("VerticalTabRun", connection);
            command.CommandType = CommandType.StoredProcedure;
#if false
            command.CommandText = "VerticalTabProc";
#endif
            return command.ExecuteNonQuery();
        }
    }
}
