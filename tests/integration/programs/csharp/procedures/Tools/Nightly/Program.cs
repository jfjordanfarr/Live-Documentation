using System.Data;
using System.Data.SqlClient;

// Top-level statements, the program's entry: one method, whose command is set to run a stored procedure.
using var connection = new SqlConnection(args[0]);
connection.Open();

using (var command = new SqlCommand("RunNightly", connection))
{
    command.CommandType = CommandType.StoredProcedure;
    command.ExecuteNonQuery();
}
