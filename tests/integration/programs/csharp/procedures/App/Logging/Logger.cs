using System;
using System.Data;

namespace Procedures.App.Logging
{
    /// <summary>Writes a line about a command; it runs nothing.</summary>
    public static class Logger
    {
        public static void Write(CommandType type, string message)
        {
            Console.WriteLine(type + ": " + message);
        }

        public static void Info(string message)
        {
            Console.WriteLine(message);
        }
    }
}
