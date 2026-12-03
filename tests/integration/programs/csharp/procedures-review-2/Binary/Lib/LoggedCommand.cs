using System.Data;

namespace Lib.Data
{
    /// <summary>A command of the workspace's own that bears ADO.NET's name: it writes its text to a log and runs nothing.</summary>
    public class SqlCommand
    {
        public SqlCommand(string commandText) { CommandText = commandText; }

        public string CommandText { get; set; }

        public CommandType CommandType { get; set; }

        public int ExecuteNonQuery()
        {
            System.Console.WriteLine(CommandType + " " + CommandText);
            return 0;
        }
    }
}
