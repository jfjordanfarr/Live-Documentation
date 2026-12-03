using System.Data;
using System.Data.SqlClient;

namespace Procedures.App.Orders
{
    /// <summary>A name written with its schema binds to that schema's procedure, not to dbo's namesake.</summary>
    public class SalesReader
    {
        public void Get(SqlConnection connection)
        {
            using (var command = new SqlCommand("sales.GetOrder", connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
        }
    }
}
