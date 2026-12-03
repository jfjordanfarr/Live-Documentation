using System.Data;
using System.Data.SqlClient;

namespace ProceduresReview.App.Wrappers
{
    /// <summary>Wrappers that change the name they are given before they run it, each in another way: no call names a procedure it can be sure of.</summary>
    public class ChangedParameters
    {
        private readonly SqlConnection connection = new SqlConnection("Server=.;Database=Review;Integrated Security=true");

        public void Calls()
        {
            Compound("RvCompound");
            Coalesced(null);
            Coalesced("RvCoalesced");
            ThroughRef("RvThroughRef");
            ThroughLambda("RvThroughLambda");
        }

        private void Compound(string procedure)
        {
            procedure += "_v2";
            Execute(procedure);
        }

        private void Coalesced(string procedure)
        {
            procedure ??= "Default";
            procedure = procedure.Length > 0 ? procedure + "_v2" : procedure;
            Execute(procedure);
        }

        private void ThroughRef(string procedure)
        {
            Version(ref procedure);
            Execute(procedure);
        }

        private void ThroughLambda(string procedure)
        {
            System.Action bump = () => procedure = procedure + "_v2";
            bump();
            Execute(procedure);
        }

        private static void Version(ref string name)
        {
            name = name + "_v2";
        }

        private void Execute(string procedure)
        {
            var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
            command.ExecuteNonQuery();
        }
    }
}
