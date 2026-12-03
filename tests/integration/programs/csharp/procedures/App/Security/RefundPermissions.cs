using System.Data.SqlClient;

namespace Procedures.App.Security
{
    /// <summary>A derived class that calls its base's wrapper.</summary>
    public class RefundPermissions : PermissionsBase
    {
        public int Refund(SqlConnection connection)
        {
            return Run(connection, "RefundOrder");
        }
    }
}
