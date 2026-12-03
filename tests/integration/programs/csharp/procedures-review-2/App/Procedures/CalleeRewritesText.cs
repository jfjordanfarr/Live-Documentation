using System.Data;
using System.Data.SqlClient;

namespace Review2.Procedures
{
    /// <summary>
    /// A helper that sets a command's type and text from its parameters, then puts a schema before the text: the call's
    /// name runs as <c>archive.SaveViaArchive</c>, never as <c>dbo.SaveViaArchive</c>.
    /// </summary>
    public class CalleeRewritesText
    {
        private readonly SqlConnection connection = new SqlConnection();

        protected int Run(CommandType type, string text)
        {
            SqlCommand command = new SqlCommand();
            command.Connection = connection;
            command.CommandType = type;
            command.CommandText = text;
            command.CommandText = "archive." + text;
            return command.ExecuteNonQuery();
        }

        public int Save()
        {
            return Run(CommandType.StoredProcedure, "SaveViaArchive");
        }
    }
}
