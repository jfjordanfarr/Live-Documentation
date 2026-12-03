namespace Procedures.App.Security
{
    /// <summary>A partial peer that calls the wrapper its other half declares.</summary>
    public partial class Permissions
    {
        public bool CanNote(int orderId)
        {
            return Has(orderId, "NoteOrder");
        }
    }
}
