using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Wrappers
{
    /// <summary>
    /// Two wrappers that hand the name to each other unchanged, one of which runs it: a call to either runs the procedure
    /// it is given, whichever of them is asked about first.
    /// </summary>
    public class MutualRecursion
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Start()
        {
            Pong("RvRecursionPong", 1);
            Ping("RvRecursionPing", 1);
        }

        private void Ping(string name, int left)
        {
            Pong(name, left - 1);
        }

        private void Pong(string name, int left)
        {
            if (left > 0)
            {
                Ping(name, left);
                return;
            }
            Execute(name);
        }

        private void Execute(string procedure)
        {
            var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
