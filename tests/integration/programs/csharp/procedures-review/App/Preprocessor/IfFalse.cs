using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Preprocessor
{
    /// <summary>A command written inside <c>#if false</c>: the compiler never sees it, so it calls nothing.</summary>
    public class IfFalse
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Retired()
        {
#if false
            using (var command = new SqlCommand("RvIfFalse", connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
#endif
        }
    }
}
