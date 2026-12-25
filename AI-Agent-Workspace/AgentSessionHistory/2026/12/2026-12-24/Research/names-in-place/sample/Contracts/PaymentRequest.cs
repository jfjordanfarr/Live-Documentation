using System.Collections.Generic;
using Payments.Contracts.Methods;

namespace Payments.Contracts;

/// <summary>Everything a shop sends when a customer pays.</summary>
public class PaymentRequest
{
    public string RequestId { get; set; }
    public Payer Payer { get; set; }
    public List<LineItem> Items { get; set; }
    public PaymentMethod Method { get; set; }
    public Money Total { get; set; }
}
