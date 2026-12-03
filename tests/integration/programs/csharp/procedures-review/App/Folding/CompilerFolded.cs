using System.Data;
using System.Data.SqlClient;
using Microsoft.ApplicationBlocks.Data;
using static ProceduresReview.App.Folding.ReviewProcedures;

namespace ProceduresReview.App.Folding
{
    /// <summary>Procedure names as constants, imported by <c>using static</c>.</summary>
    public static class ReviewProcedures
    {
        public const string Imported = "RvUsingStatic";
    }

    /// <summary>A base class whose constant its derived class names unqualified.</summary>
    public class CompilerFoldedBase
    {
        protected const string Inherited = "RvInheritedConst";
    }

    /// <summary>
    /// Names the compiler folds to a constant string, each a procedure's name: a <c>const</c> made of a concatenation, a
    /// <c>const</c> a base class declares, and a local <c>const</c>.
    /// </summary>
    public class CompilerFolded : CompilerFoldedBase
    {
        private const string Schema = "dbo.";
        private const string Concatenated = Schema + "RvConcatenatedConst";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");
        private readonly string connectionString = "Server=.;Database=Review;Integrated Security=true";

        public void FromConcatenation()
        {
            var command = new SqlCommand(Concatenated, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }

        public void FromBase()
        {
            var command = new SqlCommand(Inherited, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }

        public void FromUsingStatic()
        {
            var command = new SqlCommand(Imported, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }

        public void FromLocal()
        {
            const string local = "RvLocalConst";
            SqlHelper.ExecuteNonQuery(connectionString, CommandType.StoredProcedure, local);
        }
    }
}
