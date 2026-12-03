using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A journal whose <c>Run</c> writes a log line and runs nothing.</summary>
    public class Journal
    {
        protected int Run(CommandType type, string text)
        {
            System.Console.WriteLine(type + " " + text);
            return 0;
        }
    }

    /// <summary>
    /// <c>Ledger&lt;T&gt;</c>, another type than <c>Ledger</c>: <c>Name</c> here is its own constant, and <c>Run</c> the
    /// one it inherits from <c>Journal</c>.
    /// </summary>
    public class Ledger<T> : Journal
    {
        public const string Name = "LedgerGeneric";

        public int Read(SqlConnection connection)
        {
            var command = new SqlCommand(Name, connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }

        public int Log()
        {
            return Run(CommandType.StoredProcedure, "LedgerLogNeverRun");
        }
    }
}
