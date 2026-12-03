using System.Collections.Generic;
using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Folding
{
    /// <summary>A loop's variable with the name of a <c>const</c>: each turn runs a name from the list, never the constant.</summary>
    public class LoopVariableShadowsConst
    {
        private const string Step = "RvLoopShadowedConst";
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void RunAll(IEnumerable<string> steps)
        {
            foreach (var Step in steps)
            {
                var command = new SqlCommand { CommandText = Step, CommandType = CommandType.StoredProcedure, Connection = connection };
                command.ExecuteNonQuery();
            }
        }
    }
}
