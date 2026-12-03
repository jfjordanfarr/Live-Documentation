using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Folding
{
    /// <summary>
    /// A local variable with the name of a <c>const</c> of the class: inside the method the name is the local's, whose value
    /// is known only at run time, and never the constant's.
    /// </summary>
    public class LocalShadowsConst
    {
        private const string Report = "RvShadowedConst";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Run(bool monthly)
        {
            string Report = Choose(monthly);
            using (var command = new SqlCommand(Report, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
        }

        private static string Choose(bool monthly)
        {
            return monthly ? "Monthly" + "Report" : "Weekly" + "Report";
        }
    }
}
