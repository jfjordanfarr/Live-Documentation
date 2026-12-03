using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>The non-generic <c>Ledger</c>: its constant and its helper are its own, and no <c>Ledger&lt;T&gt;</c> sees them.</summary>
    public class Ledger
    {
        public const string Name = "LedgerPlain";

        protected int Run(CommandType type, string text)
        {
            SqlCommand command = new SqlCommand();
            command.CommandType = type;
            command.CommandText = text;
            return command.ExecuteNonQuery();
        }
    }
}
