using System.Data;
using System.Data.Common;
using Microsoft.Practices.EnterpriseLibrary.Data;

namespace Procedures.App.Orders
{
    /// <summary>Enterprise Library's Data Access Block, whose GetStoredProcCommand takes a procedure's name.</summary>
    public class EnterpriseReader
    {
        private readonly Database database;

        public EnterpriseReader(Database database)
        {
            this.database = database;
        }

        public IDataReader Lines(int orderId)
        {
            DbCommand command = database.GetStoredProcCommand("ListOrderLines");
            database.AddInParameter(command, "OrderId", DbType.Int32, orderId);
            return database.ExecuteReader(command);
        }

        /// <summary>A bare name given for SQL text names no procedure.</summary>
        public IDataReader Text()
        {
            return database.ExecuteReader(database.GetSqlStringCommand("TextOnly"));
        }
    }
}
