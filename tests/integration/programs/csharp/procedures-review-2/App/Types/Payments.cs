namespace Review2.Types
{
    /// <summary>Its base writes one type argument, so it is <c>Batch&lt;T&gt;</c> of <c>BatchGeneric.cs</c>, never the <c>Batch</c> of <c>Batch.cs</c>.</summary>
    public class Payments : Batch<Entity>
    {
    }
}
