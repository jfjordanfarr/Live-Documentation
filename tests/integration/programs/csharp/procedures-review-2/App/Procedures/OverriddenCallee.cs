using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>
    /// An abstract store whose only concrete kind overrides the helper and never calls the base's: the base's body, which
    /// would run the name <c>Save</c> passes, is never reached.
    /// </summary>
    internal abstract class StoreBase
    {
        protected virtual int Run(CommandType type, string text)
        {
            SqlCommand command = new SqlCommand();
            command.CommandType = type;
            command.CommandText = text;
            return command.ExecuteNonQuery();
        }

        public int Save()
        {
            return Run(CommandType.StoredProcedure, "BaseRunNeverReached");
        }
    }

    internal sealed class AuditedStore : StoreBase
    {
        protected override int Run(CommandType type, string text)
        {
            var command = new SqlCommand("AuditedRun");
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
