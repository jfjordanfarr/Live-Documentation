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
            Run("RvCommentedOut");
            Run("RvBlockCommented");
            Run("RvPrinted");
        }

        /// <summary>A table of this name in dbo, and a procedure of this name in another schema only.</summary>
        public void TableNotProcedure()
        {
            Run("RvSameName");
        }

        /// <summary>A name that differs from a procedure's by case alone, which SQL Server's default collation runs.</summary>
        public void CaseOnly()
        {
            Run("rvcaseonly");
        }

        /// <summary>SQL Server's own procedure, run as one.</summary>
        public void Builtin()
        {
            Run("sp_helptext");
        }

        private void Run(string procedure)
        {
            using (var command = new SqlCommand(procedure, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
        }
    }
}
