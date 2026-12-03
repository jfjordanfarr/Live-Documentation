using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>An interpolation with an alignment pads its value: the text is <c>"Review Aligned"</c>, which names no procedure.</summary>
    public class InterpolationAlignment
    {
        private const string Kind = "Aligned";

        public int Run(SqlConnection connection)
        {
            var command = new SqlCommand($"Review{Kind,8}", connection);
            command.CommandType = CommandType.StoredProcedure;
            return command.ExecuteNonQuery();
        }
    }
}
