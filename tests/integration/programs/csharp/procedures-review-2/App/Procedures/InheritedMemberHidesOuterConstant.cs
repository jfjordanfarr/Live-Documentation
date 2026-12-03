using System;
using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>An outer type's constant, hidden in a nested type by a member that type inherits from a framework base.</summary>
    public class Outer
    {
        public const string Message = "OuterConstant";

        /// <summary><c>Message</c> here is <see cref="Exception.Message"/>, inherited: C# looks in the nested type and its bases before the outer type.</summary>
        public class Failure : Exception
        {
            public Failure() : base("RealFromException") { }

            public int Run(SqlConnection connection)
            {
                var command = new SqlCommand(Message, connection) { CommandType = CommandType.StoredProcedure };
                return command.ExecuteNonQuery();
            }
        }
    }
}
