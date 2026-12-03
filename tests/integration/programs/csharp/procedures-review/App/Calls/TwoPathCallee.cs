using System.Data;
using System.Diagnostics;

namespace ProceduresReview.App.Calls
{
    /// <summary>
    /// A helper that gives its text to the command only when the type is text, and otherwise writes it to a trace: given
    /// <c>CommandType.StoredProcedure</c>, the name never reaches a command.
    /// </summary>
    public class TwoPathCallee
    {
        public void Prepare(IDbCommand command)
        {
            Configure(command, CommandType.StoredProcedure, "RvTwoPath");
        }

        private static void Configure(IDbCommand command, CommandType type, string text)
        {
            if (type == CommandType.Text)
            {
                command.CommandText = text;
            }
            else
            {
                Trace.WriteLine(text);
            }
        }
    }
}
