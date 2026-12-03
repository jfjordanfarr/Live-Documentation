using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A form feed before the directive's hash: C# counts it as whitespace, so the section is skipped.</summary>
    public class FormFeedDirective
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("FormFeedRun", connection);
            command.CommandType = CommandType.StoredProcedure;
#if false
            command.CommandText = "FormFeedProc";
#endif
            return command.ExecuteNonQuery();
        }
    }
}
