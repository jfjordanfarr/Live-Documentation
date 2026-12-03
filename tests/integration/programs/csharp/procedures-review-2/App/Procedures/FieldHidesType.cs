using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>A class of constants, whose name a field of another class also bears.</summary>
    public static class Procs
    {
        public const string Load = "HiddenByField";
    }

    /// <summary>The field's type: its <c>Load</c> is a value set at run time, not a constant.</summary>
    public class Names
    {
        public string Load = "RealLoadByField";
    }

    /// <summary>
    /// <c>Procs.Load</c> here is the field <c>Procs</c>'s <c>Load</c>: C# finds a member of the enclosing type before a
    /// type of the namespace, so the constant <c>Procs.Load</c> is not read.
    /// </summary>
    public class FieldHidesType
    {
        private readonly Names Procs = new Names();

        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand(Procs.Load, connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
