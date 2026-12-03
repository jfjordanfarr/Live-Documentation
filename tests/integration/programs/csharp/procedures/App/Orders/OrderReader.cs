using System.Data;
using System.Data.SqlClient;

namespace Procedures.App.Orders
{
    /// <summary>Reads and writes orders through stored procedures, each named as the command's own text.</summary>
    public class OrderReader
    {
        private const string ShipProcedure = "[dbo].[ShipOrder]";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Orders;Integrated Security=true");

        /// <summary>The name as the constructor's first argument, the type set on the command after it.</summary>
        public void Get(int orderId)
        {
            using (var command = new SqlCommand("GetOrder", connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.Parameters.AddWithValue("@OrderId", orderId);
                command.ExecuteNonQuery();
            }
        }

        /// <summary>The name and the type set on the command as statements.</summary>
        public void Save(int orderId, decimal total)
        {
            var command = new SqlCommand();
            command.Connection = connection;
            command.CommandText = "SaveOrder";
            command.CommandType = CommandType.StoredProcedure;
            command.ExecuteNonQuery();
        }

        /// <summary>The name and the type in the command's initializer.</summary>
        public void List()
        {
            var command = new SqlCommand
            {
                CommandText = "ListParcels",
                CommandType = CommandType.StoredProcedure,
                Connection = connection
            };
            command.ExecuteReader();
        }

        /// <summary>A data adapter, its select command's type set in a nested initializer.</summary>
        public DataTable Cancel()
        {
            var adapter = new SqlDataAdapter("CancelOrder", connection)
            {
                SelectCommand =
                {
                    CommandType = CommandType.StoredProcedure
                }
            };
            var table = new DataTable();
            adapter.Fill(table);
            return table;
        }

        /// <summary>One of two names, chosen by a condition.</summary>
        public void Archive(bool archive)
        {
            using (var command = new SqlCommand())
            {
                command.CommandText = archive ? "ArchiveOrder" : "RestoreOrder";
                command.CommandType = CommandType.StoredProcedure;
                command.Connection = connection;
                command.ExecuteNonQuery();
            }
        }

        /// <summary>The name held in a constant, written with its schema and in brackets.</summary>
        public void Ship()
        {
            var command = new SqlCommand(ShipProcedure, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }

        /// <summary>A procedure no script of the workspace creates: kept as a name, with no wire.</summary>
        public void Missing()
        {
            var command = new SqlCommand("MissingOrder", connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
