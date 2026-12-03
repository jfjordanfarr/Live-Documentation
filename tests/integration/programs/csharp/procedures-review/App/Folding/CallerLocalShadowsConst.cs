using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Folding
{
    /// <summary>A wrapper's caller hands it a local variable that has the name of a <c>const</c> of the class.</summary>
    public class CallerLocalShadowsConst
    {
        private const string Export = "RvCallerShadowedConst";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void ExportFor(string region)
        {
            string Export = "Export" + region;
            Run(Export);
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
