using System.Data;
using Microsoft.ApplicationBlocks.Data;
using Procedures.App.Logging;

namespace Procedures.App.Orders
{
    /// <summary>Microsoft's SqlHelper, given the name right after the command's type.</summary>
    public class PriceClient
    {
        private readonly string connectionString;

        public PriceClient(string connectionString)
        {
            this.connectionString = connectionString;
        }

        public object Price(int orderId)
        {
            return SqlHelper.ExecuteScalar(connectionString, CommandType.StoredProcedure, "PriceOrder", orderId);
        }

        /// <summary>A bare name run as text names no procedure.</summary>
        public void Text()
        {
            SqlHelper.ExecuteNonQuery(connectionString, CommandType.Text, "TextOnly");
        }

        /// <summary>A logger given the type and a string: its body sets no command's text.</summary>
        public void Log()
        {
            Logger.Write(CommandType.StoredProcedure, "Saving");
        }
    }
}
