#if false
using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The whole file stands under an #if false on its first line, after a byte-order mark: nothing here is compiled.</summary>
    public class ByteOrderMarkDirective
    {
        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand("ByteOrderMarkProc", connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
#endif
