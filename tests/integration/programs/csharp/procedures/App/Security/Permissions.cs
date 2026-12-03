using System.Data;
using System.Data.SqlClient;

namespace Procedures.App.Security
{
    /// <summary>Asks the database whether a role may act, through one wrapper that runs the procedure it is given.</summary>
    public partial class Permissions : PermissionsBase
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Orders;Integrated Security=true");

        public bool CanAudit(int orderId)
        {
            return Has(orderId, "AuditOrder");
        }

        private bool Has(int orderId, string procedure)
        {
            using (var command = new SqlCommand(procedure, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.Parameters.AddWithValue("@OrderId", orderId);
                return command.ExecuteScalar() != null;
            }
        }
    }
}
