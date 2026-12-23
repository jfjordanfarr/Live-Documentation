using System.Collections.Generic;
namespace Billing.Models;
/// <summary>What a customer owes, line by line.</summary>
public class Invoice
{
    /// <summary>Printed on the letter.</summary>
    public string Number { get; set; }
    public decimal Total { get; set; }
    public Address BillTo { get; set; }
    public List<InvoiceLine> Lines { get; set; }
    private string _checksum;
    internal void Seal() { _checksum = Compute(); }
    private string Compute() => Number + Total;
}
