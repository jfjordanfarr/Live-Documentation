using System.Data;

namespace Procedures.App.Orders
{
    /// <summary>The provider's helpers, in a partial peer of the class that calls them.</summary>
    public partial class TaxProvider
    {
        private static void SetCommandType(IDbCommand command, CommandType type, string text)
        {
            command.CommandType = type;
            command.CommandText = text;
        }

        /// <summary>The helper given a type of text and a bare name: no procedure.</summary>
        public void Describe(IDbCommand command)
        {
            SetCommandType(command, CommandType.Text, "HelperText");
        }
    }
}
