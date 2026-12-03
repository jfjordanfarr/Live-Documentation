using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>
    /// A data adapter made with a text, whose select command is then replaced by a new command: the type set afterwards
    /// is the new command's, and the first text is never run.
    /// </summary>
    public class ReplacedSelectCommand
    {
        public int Fill(SqlConnection connection, DataTable table)
        {
            var adapter = new SqlDataAdapter("AdapterTextReplaced", connection);
            adapter.SelectCommand = new SqlCommand("AdapterNewCommand", connection);
            adapter.SelectCommand.CommandType = CommandType.StoredProcedure;
            return adapter.Fill(table);
        }
    }
}
