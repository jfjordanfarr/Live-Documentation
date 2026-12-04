using System.Collections.Generic;
using System.Data;
using Dapper;

namespace Procedures.App.Orders
{
    /// <summary>Dapper's calls, given a procedure's name and the command's type in the same call.</summary>
    public class DapperReader
    {
        private readonly IDbConnection connection;

        public DapperReader(IDbConnection connection)
        {
            this.connection = connection;
        }

        /// <summary>The type given by name, `commandType:`.</summary>
        public IEnumerable<int> Page(int page)
        {
            return connection.Query<int>("PageOrders", new { Page = page }, commandType: CommandType.StoredProcedure);
        }

        /// <summary>The type given in its place, after the parameters, transaction, buffering and timeout.</summary>
        public int Count()
        {
            return connection.Query<int>("CountOrders", null, null, false, 0, CommandType.StoredProcedure).Single();
        }

        /// <summary>A bare name run as text names no procedure.</summary>
        public int Text()
        {
            return connection.Execute("TextOnly", commandType: CommandType.Text);
        }

        /// <summary>A name inside the parameters' object is no argument of the call.</summary>
        public int Nested()
        {
            return connection.Execute("CountOrders", new { Note = "OrderSaved" }, commandType: CommandType.StoredProcedure);
        }
    }
}
