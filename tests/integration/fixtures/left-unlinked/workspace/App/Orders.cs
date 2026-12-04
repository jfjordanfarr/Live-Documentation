using System.Data;
using System.Data.SqlClient;

namespace Shop
{
    public class Orders
    {
        public void Purge(SqlConnection connection)
        {
            var command = new SqlCommand("dbo.usp_Purge", connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }

        public int Count(SqlConnection connection)
        {
            var command = new SqlCommand("dbo.usp_Count", connection) { CommandType = CommandType.StoredProcedure };
            return (int)command.ExecuteScalar();
        }
    }
}
