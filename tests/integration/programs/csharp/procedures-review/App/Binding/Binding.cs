using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Binding
{
    /// <summary>Names whose binding to a script is in question, each run as a stored procedure.</summary>
    public class Binding
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        /// <summary>Created only in a comment, a block comment and a printed string of a script: no script creates them.</summary>
        public void CreatedNowhere()
        {
            Run(new SqlCommand("RvCommentedOut", connection) { CommandType = CommandType.StoredProcedure });
            Run(new SqlCommand("RvBlockCommented", connection) { CommandType = CommandType.StoredProcedure });
            Run(new SqlCommand("RvPrinted", connection) { CommandType = CommandType.StoredProcedure });
        }

        /// <summary>A table of this name in dbo, and a procedure of this name in another schema only.</summary>
        public void TableNotProcedure()
        {
            Run(new SqlCommand("RvSameName", connection) { CommandType = CommandType.StoredProcedure });
        }

        /// <summary>A name that differs from a procedure's by case alone, which SQL Server's default collation runs.</summary>
        public void CaseOnly()
        {
            Run(new SqlCommand("rvcaseonly", connection) { CommandType = CommandType.StoredProcedure });
        }

        /// <summary>SQL Server's own procedure, run as one.</summary>
        public void Builtin()
        {
            Run(new SqlCommand("sp_helptext", connection) { CommandType = CommandType.StoredProcedure });
        }

        // Each name is given to its command inline, not through a wrapper: since 2026-12-03 no rule follows a wrapper,
        // and these cases are about how a name binds, not how it arrives.
        private static void Run(SqlCommand command)
        {
            using (command)
            {
                command.ExecuteNonQuery();
            }
        }
    }
}
