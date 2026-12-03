using System.Data;
using System.Data.SqlClient;

namespace Procedures.App.Orders
{
    /// <summary>A provider that sets each command through its own helper, the name held in a constant.</summary>
    public partial class TaxProvider
    {
        private const string TaxProcedure = "TaxOrder";

        public void Tax(SqlConnection connection)
        {
            using (var command = new SqlCommand())
            {
                command.Connection = connection;
                SetCommandType(command, CommandType.StoredProcedure, TaxProcedure);
                command.ExecuteNonQuery();
            }
        }

        /// <summary>A helper given the name before the type: its body sets the command's text and type from the two, so the call runs the procedure.</summary>
        public void Run(SqlConnection connection)
        {
            using (var command = new SqlCommand())
            {
                command.Connection = connection;
                Prepare(command, "NameFirst", CommandType.StoredProcedure);
                command.ExecuteNonQuery();
            }
        }

        private static void Prepare(IDbCommand command, string text, CommandType type)
        {
            command.CommandText = text;
            command.CommandType = type;
        }
    }
}
