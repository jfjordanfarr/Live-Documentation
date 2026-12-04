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

        /// <summary>A string constant says nothing of what it is: one naming no object the scan creates is not kept.</summary>
        private const string Unused = "NoSuchProcedure";

        /// <summary>A procedure no script of the scan creates, named where the code says it is one: kept as a name.</summary>
        public IDataReader Archived()
        {
            return database.ExecuteReader(database.GetStoredProcCommand("ListArchivedLines"));
        }

        /// <summary>A bare name given for SQL text names no procedure.</summary>
        public IDataReader Text()
        {
            return database.ExecuteReader(database.GetSqlStringCommand("TextOnly"));
        }
    }
}
