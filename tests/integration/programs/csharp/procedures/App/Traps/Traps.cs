using System.Collections.Generic;
using System.Data;
using System.Data.SqlClient;
using System.Resources;
using Procedures.App.Logging;

namespace Procedures.App.Traps
{
    /// <summary>Strings that equal a procedure's name and name none, and commands that are not a procedure's.</summary>
    public class Traps
    {
        private readonly Dictionary<string, object> viewState = new Dictionary<string, object>();
        private readonly ResourceManager resources = new ResourceManager("Procedures.Strings", typeof(Traps).Assembly);
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Orders;Integrated Security=true");
        private SqlCommand shared = new SqlCommand();

        /// <summary>A state key, a log's text and a resource's key.</summary>
        public string Keys()
        {
            viewState["OrderState"] = 1;
            Logger.Info("OrderSaved");
            return resources.GetString("ORDERTITLE");
        }

        /// <summary>A command of type text whose text is a bare name.</summary>
        public void Text()
        {
            var command = new SqlCommand("TextOnly", connection);
            command.CommandType = CommandType.Text;
            command.ExecuteNonQuery();
        }

        /// <summary>The text set here, the type in another method.</summary>
        public void SetText()
        {
            shared.CommandText = "OtherMethod";
        }

        public void SetType()
        {
            shared.CommandType = CommandType.StoredProcedure;
        }

        /// <summary>A second command put in the variable between the text and the type.</summary>
        public void Swap()
        {
            var command = new SqlCommand("Swapped", connection);
            command = new SqlCommand();
            command.CommandType = CommandType.StoredProcedure;
            command.ExecuteNonQuery();
        }

        /// <summary>Two commands in one method: the first a procedure, the second text.</summary>
        public void Two()
        {
            var procedure = new SqlCommand("TwoCommandsProc", connection);
            var text = new SqlCommand("TwoCommandsText", connection);
            procedure.CommandType = CommandType.StoredProcedure;
            text.CommandType = CommandType.Text;
            procedure.ExecuteNonQuery();
            text.ExecuteNonQuery();
        }

        /// <summary>A name built at run time.</summary>
        public void Built(string suffix)
        {
            var command = new SqlCommand("Built" + suffix, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
