using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The directives stand after a line separator (U+2028), which C# counts as a line's end, so the section is skipped.</summary>
    public class LineSeparatorDirective
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("LineSeparatorRun", connection);
            command.CommandType = CommandType.StoredProcedure; #if false             command.CommandText = "LineSeparatorProc"; #endif
            return command.ExecuteNonQuery();
        }
    }
}
