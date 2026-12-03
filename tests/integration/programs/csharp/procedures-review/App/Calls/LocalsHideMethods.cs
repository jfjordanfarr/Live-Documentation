using System;
using System.Data;
using System.Data.SqlClient;
using System.Diagnostics;

namespace ProceduresReview.App.Calls
{
    /// <summary>
    /// A local function, and a local delegate, with the name of the class's wrapper: a call with no receiver reaches the
    /// local one, which only writes a trace, and not the wrapper.
    /// </summary>
    public class LocalsHideMethods
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Started()
        {
            Run("RvLocalFunction");

            void Run(string message)
            {
                Trace.WriteLine(message);
            }
        }

        public void Stopped()
        {
            Action<string> Execute = message => Trace.WriteLine(message);
            Execute("RvLocalDelegate");
        }

        private void Run(string procedure)
        {
            using (var command = new SqlCommand(procedure, connection))
            {
                command.CommandType = CommandType.StoredProcedure;
                command.ExecuteNonQuery();
            }
        }

        private void Execute(string procedure)
        {
            var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
