using System;
using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Strings
{
    /// <summary>The forms the rules join, held as text in strings that are only printed.</summary>
    public class InStrings
    {
        private const string Example = "new SqlCommand(\"RvStringHeld\") { CommandType = CommandType.StoredProcedure }";

        public void Explain(string reader)
        {
            Console.WriteLine("var command = new SqlCommand(\"RvStringHeld\", connection) { CommandType = CommandType.StoredProcedure };");
            Console.WriteLine(@"command.CommandText = ""RvStringHeld""; command.CommandType = CommandType.StoredProcedure;");
            Console.WriteLine($"{reader}: SqlHelper.ExecuteNonQuery(cs, CommandType.StoredProcedure, \"RvStringHeld\")");
            Console.WriteLine(Example);
        }
    }
}
